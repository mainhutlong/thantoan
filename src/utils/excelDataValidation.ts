import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';

export interface SheetDataValidation {
  sheetIndex: number; // 1-based sheet index (sheet1.xml, sheet2.xml...)
  type?: 'list' | 'custom'; // Mặc định 'list'; 'custom' dùng công thức khóa/cho phép nhập động theo ô khác
  sqref: string;      // e.g. 'B10:B109'
  formula1: string;   // e.g. '=DanhMuc_GiangVien!$B$10:$B$254' hoặc '=OR(F10="DAC1",F10="DAC2")'
  allowBlank?: boolean;
  errorStyle?: 'stop' | 'warning' | 'information';
  promptTitle?: string;
  prompt?: string;
  errorTitle?: string;
  error?: string;
}

export interface SheetConditionalFormat {
  sheetIndex: number; // 1-based sheet index
  sqref: string;      // e.g. 'I10:I109'
  formula: string;    // Công thức điều kiện, VD: 'OR(F10="DAC1",F10="DAC2")'
  style: 'locked_gray' | 'active_yellow';
  priority?: number;
}

const escapeXmlAttr = (val: string): string =>
  String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const escapeXmlText = (val: string): string =>
  String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * Chèn trực tiếp thẻ OOXML <dataValidations> vào worksheet XML (sau mergeCells / sheetData,
 * trước hyperlinks / pageMargins / ignoredErrors / </worksheet>) và bật fullCalcOnLoad
 * để Excel mở file là tự động tính toàn bộ VLOOKUP / IFERROR.
 */
export const injectDataValidationsIntoXlsx = (
  rawXlsxBytes: Uint8Array,
  validations: SheetDataValidation[],
  conditionalFormats: SheetConditionalFormat[] = []
): Uint8Array => {
  const files = unzipSync(rawXlsxBytes);

  // Bật tự động tính công thức khi mở Excel
  const workbookXmlPath = 'xl/workbook.xml';
  if (files[workbookXmlPath]) {
    let wbXml = strFromU8(files[workbookXmlPath]);
    if (!wbXml.includes('<calcPr')) {
      wbXml = wbXml.replace('</workbook>', '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
    } else if (!wbXml.includes('fullCalcOnLoad=')) {
      wbXml = wbXml.replace('<calcPr ', '<calcPr fullCalcOnLoad="1" ');
    }
    files[workbookXmlPath] = strToU8(wbXml);
  }

  // Nếu có Conditional Formatting, bổ sung 2 style DXF vào xl/styles.xml:
  // dxfId="0": nền xám khóa (#CBD5E1), chữ xám (#64748B)
  // dxfId="1": nền vàng mở nhập (#FFFF99), chữ đen đậm (#000000)
  const cfStyleBaseId = { locked_gray: 0, active_yellow: 1 };
  if (conditionalFormats.length > 0 && files['xl/styles.xml']) {
    let stylesXml = strFromU8(files['xl/styles.xml']);
    const dxfLocked =
      '<dxf><font><color rgb="FF64748B"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFCBD5E1"/><bgColor rgb="FFCBD5E1"/></patternFill></fill></dxf>';
    const dxfYellow =
      '<dxf><font><b/><color rgb="FF000000"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF99"/><bgColor rgb="FFFFFF99"/></patternFill></fill></dxf>';

    if (stylesXml.includes('<dxfs count="0"/>')) {
      stylesXml = stylesXml.replace('<dxfs count="0"/>', `<dxfs count="2">${dxfLocked}${dxfYellow}</dxfs>`);
    } else if (stylesXml.includes('<dxfs count="0"></dxfs>')) {
      stylesXml = stylesXml.replace('<dxfs count="0"></dxfs>', `<dxfs count="2">${dxfLocked}${dxfYellow}</dxfs>`);
    } else if (!stylesXml.includes('<dxfs')) {
      const insertDxfsBefore = stylesXml.includes('<tableStyles') ? '<tableStyles' : '</styleSheet>';
      stylesXml = stylesXml.replace(
        insertDxfsBefore,
        `<dxfs count="2">${dxfLocked}${dxfYellow}</dxfs>${insertDxfsBefore}`
      );
    }
    files['xl/styles.xml'] = strToU8(stylesXml);
  }

  // Nhóm validations và conditionalFormats theo sheetIndex (1-based)
  const bySheet = new Map<number, SheetDataValidation[]>();
  validations.forEach((v) => {
    if (!v.sqref || !v.formula1) return;
    const list = bySheet.get(v.sheetIndex) || [];
    list.push(v);
    bySheet.set(v.sheetIndex, list);
  });

  const cfBySheet = new Map<number, SheetConditionalFormat[]>();
  conditionalFormats.forEach((cf) => {
    if (!cf.sqref || !cf.formula) return;
    const list = cfBySheet.get(cf.sheetIndex) || [];
    list.push(cf);
    cfBySheet.set(cf.sheetIndex, list);
  });

  // Thứ tự thẻ chuẩn theo ECMA-376 worksheet.xsd:
  // mergeCells -> conditionalFormatting -> dataValidations -> hyperlinks -> ... -> ignoredErrors
  const anchorTags = [
    '<hyperlinks',
    '<printOptions',
    '<pageMargins',
    '<pageSetup',
    '<headerFooter',
    '<rowBreaks',
    '<colBreaks',
    '<ignoredErrors',
    '</worksheet>',
  ];

  const allSheetIndices = new Set<number>([...bySheet.keys(), ...cfBySheet.keys()]);
  allSheetIndices.forEach((sheetIdx) => {
    const sheetPath = `xl/worksheets/sheet${sheetIdx}.xml`;
    const sheetBytes = files[sheetPath];
    if (!sheetBytes) return;

    let xml = strFromU8(sheetBytes);
    // Loại bỏ block cũ nếu có
    xml = xml.replace(/<conditionalFormatting\b[\s\S]*?<\/conditionalFormatting>/g, '');
    xml = xml.replace(/<dataValidations\b[\s\S]*?<\/dataValidations>/g, '');

    const cfList = cfBySheet.get(sheetIdx) || [];
    let cfBlockXml = '';
    if (cfList.length > 0) {
      const cfBySqref = new Map<string, SheetConditionalFormat[]>();
      cfList.forEach((cf) => {
        const arr = cfBySqref.get(cf.sqref) || [];
        arr.push(cf);
        cfBySqref.set(cf.sqref, arr);
      });
      let autoPriority = 1;
      cfBySqref.forEach((rules, sqref) => {
        const rulesXml = rules
          .map((rule) => {
            const p = rule.priority ?? autoPriority++;
            const dxfId = cfStyleBaseId[rule.style] ?? 0;
            return `<cfRule type="expression" dxfId="${dxfId}" priority="${p}" stopIfTrue="1"><formula>${escapeXmlText(
              rule.formula
            )}</formula></cfRule>`;
          })
          .join('');
        cfBlockXml += `<conditionalFormatting sqref="${escapeXmlAttr(sqref)}">${rulesXml}</conditionalFormatting>`;
      });
    }

    const list = bySheet.get(sheetIdx) || [];
    let dvBlockXml = '';
    if (list.length > 0) {
      const dvItemsXml = list
        .map((dv) => {
          const dvType = dv.type || 'list';
          const attrs = [
            `type="${dvType}"`,
            `allowBlank="${dv.allowBlank === false ? '0' : '1'}"`,
            ...(dv.errorStyle ? [`errorStyle="${dv.errorStyle}"`] : []),
            ...(dv.promptTitle || dv.prompt ? ['showInputMessage="1"'] : []),
            ...(dv.errorTitle || dv.error ? ['showErrorMessage="1"'] : []),
            ...(dv.promptTitle ? [`promptTitle="${escapeXmlAttr(dv.promptTitle)}"`] : []),
            ...(dv.prompt ? [`prompt="${escapeXmlAttr(dv.prompt)}"`] : []),
            ...(dv.errorTitle ? [`errorTitle="${escapeXmlAttr(dv.errorTitle)}"`] : []),
            ...(dv.error ? [`error="${escapeXmlAttr(dv.error)}"`] : []),
            `sqref="${escapeXmlAttr(dv.sqref)}"`,
          ].join(' ');
          return `<dataValidation ${attrs}><formula1>${escapeXmlText(dv.formula1)}</formula1></dataValidation>`;
        })
        .join('');
      dvBlockXml = `<dataValidations count="${list.length}">${dvItemsXml}</dataValidations>`;
    }

    const combinedXml = `${cfBlockXml}${dvBlockXml}`;
    if (!combinedXml) return;

    let insertAt = -1;
    for (const tag of anchorTags) {
      const idx = xml.indexOf(tag);
      if (idx !== -1 && (insertAt === -1 || idx < insertAt)) {
        insertAt = idx;
      }
    }

    if (insertAt !== -1) {
      xml = xml.slice(0, insertAt) + combinedXml + xml.slice(insertAt);
      files[sheetPath] = strToU8(xml);
    }
  });

  return zipSync(files, { level: 6 });
};
