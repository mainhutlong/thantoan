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

export interface SheetEditableRange {
  sheetIndex: number; // 1-based sheet index
  startRow: number;   // 1-based Excel row (e.g. 10)
  endRow: number;     // 1-based Excel row (e.g. 109)
  colIndices: number[]; // 0-based column indices allowed to edit when sheet protection is active
}

export interface SheetFreezePane {
  sheetIndex: number; // 1-based sheet index
  ySplit: number;     // Số hàng cố định phía trên (VD: 9 để giữ từ dòng 1..9)
  xSplit?: number;    // Số cột cố định bên trái (VD: 4 để giữ từ cột A..D)
}

export interface WorkbookDefinedName {
  name: string;
  formula: string;
}

const decodeCellCoord = (cellRef: string): { col: number; row: number } | null => {
  const m = /^([A-Z]+)(\d+)$/.exec(cellRef);
  if (!m) return null;
  let col = 0;
  for (let i = 0; i < m[1].length; i++) {
    col = col * 26 + (m[1].charCodeAt(i) - 64);
  }
  return { col: col - 1, row: parseInt(m[2], 10) };
};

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
 * Chèn trực tiếp thẻ OOXML <sheetProtection>, <conditionalFormatting>, <dataValidations>
 * vào worksheet XML, mở khóa (locked="0") cho các ô nhập liệu trong editableRanges để
 * người dùng vẫn nhập liệu được nhưng không thể xóa bất kỳ hàng nào, và bật fullCalcOnLoad.
 */
export const injectDataValidationsIntoXlsx = (
  rawXlsxBytes: Uint8Array,
  validations: SheetDataValidation[],
  conditionalFormats: SheetConditionalFormat[] = [],
  editableRanges: SheetEditableRange[] = [],
  freezePanes: SheetFreezePane[] = [],
  definedNames: WorkbookDefinedName[] = []
): Uint8Array => {
  const files = unzipSync(rawXlsxBytes);

  // Bật tự động tính công thức khi mở Excel & chèn Named Ranges (cần cho dropdown cross-sheet mọi bản Excel)
  const workbookXmlPath = 'xl/workbook.xml';
  if (files[workbookXmlPath]) {
    let wbXml = strFromU8(files[workbookXmlPath]);
    if (definedNames.length > 0) {
      const dnTags = definedNames
        .map(
          (dn) =>
            `<definedName name="${escapeXmlAttr(dn.name)}">${escapeXmlText(dn.formula)}</definedName>`
        )
        .join('');
      if (/<definedNames\b[^>]*>[\s\S]*?<\/definedNames>/.test(wbXml)) {
        wbXml = wbXml.replace(/<\/definedNames>/, `${dnTags}</definedNames>`);
      } else if (wbXml.includes('<calcPr')) {
        wbXml = wbXml.replace('<calcPr', `<definedNames>${dnTags}</definedNames><calcPr`);
      } else {
        wbXml = wbXml.replace('</workbook>', `<definedNames>${dnTags}</definedNames></workbook>`);
      }
    }
    if (!wbXml.includes('<calcPr')) {
      wbXml = wbXml.replace('</workbook>', '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
    } else if (!wbXml.includes('fullCalcOnLoad=')) {
      wbXml = wbXml.replace('<calcPr ', '<calcPr fullCalcOnLoad="1" ');
    }
    files[workbookXmlPath] = strToU8(wbXml);
  }

  // Đọc xl/styles.xml để hỗ trợ DXF (Conditional Formatting) và nhân bản XF mở khóa (locked="0")
  const cfStyleBaseId = { locked_gray: 0, active_yellow: 1 };
  let stylesXml = files['xl/styles.xml'] ? strFromU8(files['xl/styles.xml']) : '';

  if (conditionalFormats.length > 0 && stylesXml) {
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
  }

  // Phân tích <cellXfs> để tạo bản sao style locked="0" cho các ô được phép nhập liệu
  const xfList: string[] = [];
  const unlockedXfMap = new Map<number, number>();
  let cellXfsOpenTag = '';
  let hasCellXfs = false;
  if (editableRanges.length > 0 && stylesXml) {
    const cellXfsMatch = /(<cellXfs\b[^>]*>)([\s\S]*?)<\/cellXfs>/.exec(stylesXml);
    if (cellXfsMatch) {
      hasCellXfs = true;
      cellXfsOpenTag = cellXfsMatch[1];
      const xfRegex = /<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g;
      let m: RegExpExecArray | null;
      while ((m = xfRegex.exec(cellXfsMatch[2])) !== null) {
        xfList.push(m[0]);
      }
    }
  }

  const getUnlockedXfIdx = (oldIdx: number): number => {
    if (!hasCellXfs || xfList.length === 0) return oldIdx;
    const cached = unlockedXfMap.get(oldIdx);
    if (cached !== undefined) return cached;
    const baseXf = xfList[oldIdx] || xfList[0];
    let newXf = baseXf;
    if (!/\bapplyProtection=/.test(newXf)) {
      newXf = newXf.replace(/^<xf\b/, '<xf applyProtection="1"');
    } else {
      newXf = newXf.replace(/\bapplyProtection="[^"]*"/, 'applyProtection="1"');
    }
    if (newXf.endsWith('/>')) {
      newXf = newXf.slice(0, -2) + '><protection locked="0"/></xf>';
    } else if (!/<protection\b/.test(newXf)) {
      newXf = newXf.replace(/<\/xf>$/, '<protection locked="0"/></xf>');
    } else {
      newXf = newXf.replace(/<protection\b[^>]*\/>/, '<protection locked="0"/>');
    }
    const newIdx = xfList.length;
    xfList.push(newXf);
    unlockedXfMap.set(oldIdx, newIdx);
    return newIdx;
  };

  // Nhóm validations, conditionalFormats, editableRanges theo sheetIndex (1-based)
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

  const editBySheet = new Map<number, Array<{ startRow: number; endRow: number; colSet: Set<number> }>>();
  editableRanges.forEach((er) => {
    if (!er.colIndices || er.colIndices.length === 0) return;
    const list = editBySheet.get(er.sheetIndex) || [];
    list.push({ startRow: er.startRow, endRow: er.endRow, colSet: new Set(er.colIndices) });
    editBySheet.set(er.sheetIndex, list);
  });

  // Thứ tự thẻ chuẩn theo ECMA-376 worksheet.xsd:
  // sheetData -> sheetProtection -> protectedRanges -> ... -> autoFilter -> mergeCells -> conditionalFormatting -> dataValidations -> hyperlinks
  const protectionAnchorTags = [
    '<protectedRanges',
    '<scenarios',
    '<autoFilter',
    '<sortState',
    '<dataConsolidate',
    '<customSheetViews',
    '<mergeCells',
    '<phoneticPr',
    '<conditionalFormatting',
    '<dataValidations',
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

  const validationAnchorTags = [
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

  const findFirstTagIndex = (xml: string, tags: string[]): number => {
    let insertAt = -1;
    for (const tag of tags) {
      const idx = xml.indexOf(tag);
      if (idx !== -1 && (insertAt === -1 || idx < insertAt)) {
        insertAt = idx;
      }
    }
    return insertAt;
  };

  // Áp dụng bảo vệ không cho xóa hàng cho TẤT CẢ các sheet trong workbook
  const sheetFiles = Object.keys(files).filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/.test(p));
  sheetFiles.forEach((sheetPath) => {
    const numMatch = /sheet(\d+)\.xml$/.exec(sheetPath);
    if (!numMatch) return;
    const sheetIdx = parseInt(numMatch[1], 10);
    const sheetBytes = files[sheetPath];
    if (!sheetBytes) return;

    let xml = strFromU8(sheetBytes);

    const freezeCfg = freezePanes.find((f) => f.sheetIndex === sheetIdx);
    if (freezeCfg && (freezeCfg.ySplit > 0 || (freezeCfg.xSplit || 0) > 0)) {
      const xSplit = freezeCfg.xSplit || 0;
      const ySplit = freezeCfg.ySplit || 0;
      const colLetters = (idx: number): string => {
        let s = '';
        let n = idx;
        while (n >= 0) {
          s = String.fromCharCode((n % 26) + 65) + s;
          n = Math.floor(n / 26) - 1;
        }
        return s;
      };
      const topLeftCell = `${colLetters(xSplit)}${ySplit + 1}`;
      const activePane = xSplit > 0 && ySplit > 0 ? 'bottomRight' : ySplit > 0 ? 'bottomLeft' : 'topRight';
      const paneXml = `<pane${xSplit > 0 ? ` xSplit="${xSplit}"` : ''}${ySplit > 0 ? ` ySplit="${ySplit}"` : ''} topLeftCell="${topLeftCell}" activePane="${activePane}" state="frozen"/>`;
      xml = xml.replace(/<pane\b[^>]*\/?>/g, '');
      if (/<sheetView\b[^>]*\/>/.test(xml)) {
        xml = xml.replace(/<sheetView\b([^>]*?)\/>/, `<sheetView$1>${paneXml}</sheetView>`);
      } else if (/<sheetView\b[^>]*>/.test(xml)) {
        xml = xml.replace(/(<sheetView\b[^>]*>)/, `$1${paneXml}`);
      } else if (xml.includes('<sheetData')) {
        xml = xml.replace('<sheetData', `<sheetViews><sheetView workbookViewId="0">${paneXml}</sheetView></sheetViews><sheetData`);
      }
    }

    // 1. Mở khóa các ô nhập liệu được phép chỉnh sửa (nếu có)
    const sheetEditRanges = editBySheet.get(sheetIdx) || [];
    if (sheetEditRanges.length > 0 && hasCellXfs) {
      xml = xml.replace(/<c\b([^>]*?)(\/?>)/g, (full, attrs: string, close: string) => {
        const rMatch = /\br="([A-Z]+\d+)"/.exec(attrs);
        if (!rMatch) return full;
        const coord = decodeCellCoord(rMatch[1]);
        if (!coord) return full;
        const isEditable = sheetEditRanges.some(
          (er) => coord.row >= er.startRow && coord.row <= er.endRow && er.colSet.has(coord.col)
        );
        if (!isEditable) return full;
        const sMatch = /\bs="(\d+)"/.exec(attrs);
        const oldIdx = sMatch ? parseInt(sMatch[1], 10) : 0;
        const newIdx = getUnlockedXfIdx(oldIdx);
        const newAttrs = sMatch
          ? attrs.replace(/\bs="\d+"/, `s="${newIdx}"`)
          : `${attrs} s="${newIdx}"`;
        return `<c${newAttrs}${close}`;
      });
    }

    // 2. Bật SheetProtection cấm xóa hàng (deleteRows="1"), cấm xóa cột, cấm chèn hàng/cột
    xml = xml.replace(/<sheetProtection\b[^>]*\/?>/g, '');
    xml = xml.replace(/<\/sheetProtection>/g, '');
    const protectionTag =
      '<sheetProtection sheet="1" objects="1" scenarios="1" formatCells="0" formatColumns="0" formatRows="0" insertColumns="1" insertRows="1" deleteColumns="1" deleteRows="1" sort="0" autoFilter="0"/>';
    const protInsertAt = findFirstTagIndex(xml, protectionAnchorTags);
    if (protInsertAt !== -1) {
      xml = xml.slice(0, protInsertAt) + protectionTag + xml.slice(protInsertAt);
    }

    // 3. Conditional Formatting & Data Validations (nếu có)
    const cfList = cfBySheet.get(sheetIdx) || [];
    const dvList = bySheet.get(sheetIdx) || [];
    if (cfList.length > 0 || dvList.length > 0) {
      xml = xml.replace(/<conditionalFormatting\b[\s\S]*?<\/conditionalFormatting>/g, '');
      xml = xml.replace(/<dataValidations\b[\s\S]*?<\/dataValidations>/g, '');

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

      let dvBlockXml = '';
      if (dvList.length > 0) {
        const dvItemsXml = dvList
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
        dvBlockXml = `<dataValidations count="${dvList.length}">${dvItemsXml}</dataValidations>`;
      }

      const combinedXml = `${cfBlockXml}${dvBlockXml}`;
      const dvInsertAt = findFirstTagIndex(xml, validationAnchorTags);
      if (dvInsertAt !== -1) {
        xml = xml.slice(0, dvInsertAt) + combinedXml + xml.slice(dvInsertAt);
      }
    }

    files[sheetPath] = strToU8(xml);
  });

  if (unlockedXfMap.size > 0 && hasCellXfs && stylesXml) {
    const updatedOpenTag = cellXfsOpenTag.replace(/\bcount="\d+"/, `count="${xfList.length}"`);
    stylesXml = stylesXml.replace(
      /<cellXfs\b[^>]*>[\s\S]*?<\/cellXfs>/,
      `${updatedOpenTag}${xfList.join('')}</cellXfs>`
    );
  }
  if (stylesXml && files['xl/styles.xml']) {
    files['xl/styles.xml'] = strToU8(stylesXml);
  }

  return zipSync(files, { level: 6 });
};
