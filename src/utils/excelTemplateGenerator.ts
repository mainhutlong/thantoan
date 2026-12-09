import XLSX from 'xlsx-js-style';
import { DepartmentUnit, TeachingRecord, LecturerPaymentSummary } from '../types/index';
import { INITIAL_JOB_DUTIES, JobDutyItem } from '../data/jobDutyCatalog';
import {
  TDU_PERSONNEL_DIRECTORY,
  findOrganizationUnit,
  normalizeOrgString,
} from '../data/personnelCatalog';
import {
  injectDataValidationsIntoXlsx,
  SheetConditionalFormat,
  SheetDataValidation,
  SheetEditableRange,
  SheetFreezePane,
  WorkbookDefinedName,
} from './excelDataValidation';

/**
 * Loại bỏ học hàm / học vị / chức danh viết tắt phía trước họ tên giảng viên
 * Ví dụ: 'TS. Mai Như Long' -> 'Mai Như Long', 'PGS.TS. Trần Thanh Dũng' -> 'Trần Thanh Dũng'
 */
export const stripAcademicTitle = (name: string): string => {
  if (!name) return '';
  return name
    .replace(/^(PGS\.TS\.|GS\.TS\.|TS\.|ThS\.|PGS\.|GS\.|BSCKII\.|BSCKI\.|BS\.|CN\.)\s*/i, '')
    .replace(/^(PGS\.TS|GS\.TS|TS|ThS|PGS|GS|BSCKII|BSCKI|BS|CN)\s+/i, '')
    .trim();
};

/**
 * Biểu mẫu Excel chuẩn hóa cho Trường Đại học Tây Đô (TDU)
 * Thiết kế hiện đại, chuyên nghiệp, đồng nhất font chữ Times New Roman:
 * - Hàng 1: Khoảng trống đệm
 * - Hàng 2: Tiêu đề biểu mẫu (In hoa, in đậm, căn giữa, merge toàn bộ cột)
 * - Hàng 3: Khoảng trống đệm
 * - Hàng 4: Tiêu đề cột tiếng Việt (Các cột bắt buộc có nền vàng nhạt #FFFF99 giống ảnh mẫu)
 * - Hàng 5: Mã trường dữ liệu hệ thống (In nghiêng, màu xám thanh lịch)
 * - Hàng 6 trở đi: Dữ liệu mẫu thực tế của giảng viên TDU, viền ô mỏng sắc nét (thin border)
 */

export interface TemplateColumn {
  header: string; // Tên hiển thị (Dòng 8), ví dụ: 'Họ tên giảng viên'
  key: string;    // Mã trường dữ liệu (Dòng 9), ví dụ: 'ho_va_ten'
  width: number;  // Độ rộng cột wch
  isYellow?: boolean; // Cột bắt buộc nhập liệu (nền vàng kem dịu #FEF08A)
  isOptionalInput?: boolean; // Cột bổ sung / ghi chú mở (nền xanh rêu #14532D)
  align?: 'left' | 'center' | 'right';
  editable?: boolean; // Cho phép nhập liệu khi bảo vệ sheet (không cho xóa hàng)
}

const worksheetEditableMeta = new WeakMap<
  XLSX.WorkSheet,
  { startRow: number; endRow: number; colIndices: number[]; freezeTopRow?: number; freezeLeftCols?: number }
>();

const workbookDefinedNamesMeta = new WeakMap<XLSX.WorkBook, WorkbookDefinedName[]>();

const registerWorkbookDefinedName = (wb: XLSX.WorkBook, name: string, formula: string) => {
  const existing = workbookDefinedNamesMeta.get(wb) || [];
  if (!existing.some((d) => d.name === name)) {
    workbookDefinedNamesMeta.set(wb, [...existing, { name, formula }]);
  }
};

const EXPLANATION_COLUMNS: TemplateColumn[] = [
  { header: 'Diễn giải 1', key: 'dien_giai_1', width: 26, align: 'left', isOptionalInput: true, editable: true },
  { header: 'Diễn giải 2', key: 'dien_giai_2', width: 26, align: 'left', isOptionalInput: true, editable: true },
  { header: 'Diễn giải 3', key: 'dien_giai_3', width: 26, align: 'left', isOptionalInput: true, editable: true },
];

export interface StyledWorksheetOptions {
  subTitle?: string;
  guideText?: string;
  unitName?: string;
  documentNo?: string;
  locationDate?: string;
  hasSignatures?: boolean;
  groupByColIndex?: number; // Tô màu nền xám/trắng xen kẽ theo nhóm giá trị cột (VD: 1 = Mã giảng viên)
  showFieldKeysRow?: boolean; // Mặc định false: ẩn dòng 9 (hàng biến kỹ thuật) để bảng đẹp, vẫn giữ trong XML để gán cố định cột khi import
  freezeTopRow?: number; // Số hàng cố định phía trên khi cuộn
  freezeLeftCols?: number; // Số cột cố định bên trái khi cuộn
}

const thinBorder = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const headerBorder = {
  top: { style: 'thin', color: { rgb: '003314' } },
  bottom: { style: 'medium', color: { rgb: '003314' } },
  left: { style: 'thin', color: { rgb: '00401C' } },
  right: { style: 'thin', color: { rgb: '00401C' } },
};

const summaryBorder = {
  top: { style: 'thin', color: { rgb: '005325' } },
  bottom: { style: 'double', color: { rgb: '005325' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

export const createStyledWorksheet = (
  title: string,
  columns: TemplateColumn[],
  sampleRows: any[][],
  summaryRow?: any[],
  options?: StyledWorksheetOptions
): XLSX.WorkSheet => {
  const colCount = columns.length;
  const splitCol = Math.max(3, Math.floor(colCount / 2));
  const subTitle = options?.subTitle || 'Học kỳ II - Năm học 2026 - 2027';
  const unitName = options?.unitName || 'PHÒNG QUẢN LÝ ĐÀO TẠO';
  const docNo = options?.documentNo || 'Số: ...... /TDU-TTTL';
  const dateStr = options?.locationDate || 'Cần Thơ, ngày ..... tháng ..... năm 2026';
  const withSignatures = options?.hasSignatures !== false;

  // 1. Tạo mảng dữ liệu AOA
  const row0 = new Array(colCount).fill('');
  row0[0] = 'TRƯỜNG ĐẠI HỌC TÂY ĐÔ';
  row0[splitCol] = 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM';

  const row1 = new Array(colCount).fill('');
  row1[0] = `ĐƠN VỊ: ${unitName.toUpperCase()}`;
  row1[splitCol] = 'Độc lập - Tự do - Hạnh phúc';

  const row2 = new Array(colCount).fill('');
  row2[0] = docNo;
  row2[splitCol] = dateStr;

  const row3 = new Array(colCount).fill(''); // Khoảng trống đệm

  const row4 = new Array(colCount).fill('');
  row4[0] = title.toUpperCase(); // Tiêu đề chính

  const row5 = new Array(colCount).fill('');
  row5[0] = subTitle; // Phụ đề học kỳ / năm học

  const row6 = new Array(colCount).fill(''); // Dòng hướng dẫn nhập liệu ngắn (hoặc đệm)
  if (options?.guideText) {
    row6[0] = options.guideText;
  }

  const row7 = columns.map((c) => c.header); // Headers tiếng Việt
  const row8 = columns.map((c) => c.key);    // System field keys

  const sheetData: any[][] = [
    row0,
    row1,
    row2,
    row3,
    row4,
    row5,
    row6,
    row7,
    row8,
    ...sampleRows,
  ];

  if (summaryRow && summaryRow.length > 0) {
    sheetData.push(summaryRow);
  }

  // Khối chữ ký hành chính 4 cột
  let sigStartRow = 0;
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = colCount;
  if (withSignatures) {
    b1 = Math.max(1, Math.floor(colCount * 0.25));
    b2 = Math.max(b1 + 1, Math.floor(colCount * 0.50));
    b3 = Math.max(b2 + 1, Math.floor(colCount * 0.75));
    b4 = colCount;

    sheetData.push(new Array(colCount).fill('')); // Buffer 1
    sheetData.push(new Array(colCount).fill('')); // Buffer 2

    // Dòng ngày tháng phía trên cột Ban Giám hiệu
    const sigDateRow = new Array(colCount).fill('');
    sigDateRow[b3] = dateStr;
    sheetData.push(sigDateRow);

    sigStartRow = sheetData.length;

    // Dòng chức danh
    const sigTitlesRow = new Array(colCount).fill('');
    sigTitlesRow[b0] = 'NGƯỜI LẬP BẢNG';
    sigTitlesRow[b1] = 'TRƯỞNG KHOA / ĐƠN VỊ';
    sigTitlesRow[b2] = 'PHÒNG QUẢN LÝ ĐÀO TẠO';
    sigTitlesRow[b3] = 'BAN GIÁM HIỆU PHÊ DUYỆT';
    sheetData.push(sigTitlesRow);

    // Dòng ghi chú ký
    const sigNotesRow = new Array(colCount).fill('');
    sigNotesRow[b0] = '(Ký, ghi rõ họ tên)';
    sigNotesRow[b1] = '(Ký, ghi rõ họ tên)';
    sigNotesRow[b2] = '(Ký, ghi rõ họ tên)';
    sigNotesRow[b3] = '(Ký, đóng dấu)';
    sheetData.push(sigNotesRow);

    // 2 dòng trống tạo khoảng ký
    sheetData.push(new Array(colCount).fill(''));
    sheetData.push(new Array(colCount).fill(''));
  }

  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  // 2. Thiết lập Merges
  const merges: XLSX.Range[] = [
    // Header trái
    { s: { r: 0, c: 0 }, e: { r: 0, c: splitCol - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: splitCol - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: splitCol - 1 } },
    // Header phải (Quốc hiệu)
    { s: { r: 0, c: splitCol }, e: { r: 0, c: colCount - 1 } },
    { s: { r: 1, c: splitCol }, e: { r: 1, c: colCount - 1 } },
    { s: { r: 2, c: splitCol }, e: { r: 2, c: colCount - 1 } },
    // Tiêu đề & phụ đề & hướng dẫn (nếu có)
    { s: { r: 4, c: 0 }, e: { r: 4, c: colCount - 1 } },
    { s: { r: 5, c: 0 }, e: { r: 5, c: colCount - 1 } },
    ...(options?.guideText ? [{ s: { r: 6, c: 0 }, e: { r: 6, c: colCount - 1 } }] : []),
  ];

  if (withSignatures && sigStartRow > 0) {
    const dateRowIdx = sigStartRow - 1;
    merges.push({ s: { r: dateRowIdx, c: b3 }, e: { r: dateRowIdx, c: b4 - 1 } });

    // 4 chức danh ký
    merges.push({ s: { r: sigStartRow, c: b0 }, e: { r: sigStartRow, c: b1 - 1 } });
    merges.push({ s: { r: sigStartRow, c: b1 }, e: { r: sigStartRow, c: b2 - 1 } });
    merges.push({ s: { r: sigStartRow, c: b2 }, e: { r: sigStartRow, c: b3 - 1 } });
    merges.push({ s: { r: sigStartRow, c: b3 }, e: { r: sigStartRow, c: b4 - 1 } });

    // 4 dòng hướng dẫn ký
    merges.push({ s: { r: sigStartRow + 1, c: b0 }, e: { r: sigStartRow + 1, c: b1 - 1 } });
    merges.push({ s: { r: sigStartRow + 1, c: b1 }, e: { r: sigStartRow + 1, c: b2 - 1 } });
    merges.push({ s: { r: sigStartRow + 1, c: b2 }, e: { r: sigStartRow + 1, c: b3 - 1 } });
    merges.push({ s: { r: sigStartRow + 1, c: b3 }, e: { r: sigStartRow + 1, c: b4 - 1 } });
  }

  ws['!merges'] = merges;

  // 3. Chiều cao các hàng (Rows height)
  const rowsHeights: { hpx: number; hidden?: boolean }[] = [
    { hpx: 24 }, // R0: ĐH Tây Đô / Quốc hiệu
    { hpx: 22 }, // R1: Đơn vị / Độc lập
    { hpx: 20 }, // R2: Số / Cần Thơ
    { hpx: 10 }, // R3: Đệm
    { hpx: 36 }, // R4: Tiêu đề chính
    { hpx: 22 }, // R5: Phụ đề
    { hpx: options?.guideText ? 21 : 10 }, // R6: Hướng dẫn ngắn hoặc đệm
    { hpx: 34 }, // R7: Headers tiếng Việt
    { hpx: 20, hidden: !options?.showFieldKeysRow }, // R8 (Dòng 9): Hàng biến kỹ thuật (ẩn mặc định khi mở Excel, vẫn giữ nguyên để gán cứng cột khi import)
    ...sampleRows.map(() => ({ hpx: 24 })), // Data rows
    ...(summaryRow ? [{ hpx: 28 }] : []), // Summary row
  ];

  if (withSignatures) {
    rowsHeights.push({ hpx: 16 }); // Buffer 1
    rowsHeights.push({ hpx: 12 }); // Buffer 2
    rowsHeights.push({ hpx: 22 }); // Date row
    rowsHeights.push({ hpx: 24 }); // Sig titles
    rowsHeights.push({ hpx: 18 }); // Sig notes
    rowsHeights.push({ hpx: 65 }); // Sig space
    rowsHeights.push({ hpx: 20 }); // Bottom buffer
  }

  ws['!rows'] = rowsHeights;
  ws['!cols'] = columns.map((c) => ({ wch: c.width }));

  // Autofilter trên dòng 8 (headers)
  const lastColLetter = XLSX.utils.encode_col(columns.length - 1);
  const dataEndRow = 9 + sampleRows.length;
  ws['!autofilter'] = { ref: `A8:${lastColLetter}${dataEndRow}` };

  // 4. Style: Letterhead & Title
  const cellA1 = ws['A1'];
  if (cellA1) {
    cellA1.s = {
      font: { name: 'Times New Roman', sz: 11, bold: true, color: { rgb: '005325' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    };
  }
  const splitColLetter = XLSX.utils.encode_col(splitCol);
  const cellQG1 = ws[`${splitColLetter}1`];
  if (cellQG1) {
    cellQG1.s = {
      font: { name: 'Times New Roman', sz: 11, bold: true, color: { rgb: '000000' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    };
  }

  const cellA2 = ws['A2'];
  if (cellA2) {
    cellA2.s = {
      font: { name: 'Times New Roman', sz: 10.5, bold: true, color: { rgb: '1E3A8A' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    };
  }
  const cellQG2 = ws[`${splitColLetter}2`];
  if (cellQG2) {
    cellQG2.s = {
      font: { name: 'Times New Roman', sz: 11, bold: true, underline: true, color: { rgb: '000000' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    };
  }

  const cellA3 = ws['A3'];
  if (cellA3) {
    cellA3.s = {
      font: { name: 'Times New Roman', sz: 9.5, italic: true, color: { rgb: '64748B' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    };
  }
  const cellQG3 = ws[`${splitColLetter}3`];
  if (cellQG3) {
    cellQG3.s = {
      font: { name: 'Times New Roman', sz: 10, italic: true, color: { rgb: '334155' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    };
  }

  // Tiêu đề chính (Dòng 5 -> A5)
  const cellA5 = ws['A5'];
  if (cellA5) {
    cellA5.s = {
      font: { name: 'Times New Roman', sz: 15, bold: true, color: { rgb: '005325' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    };
  }

  // Phụ đề (Dòng 6 -> A6) & Hướng dẫn (Dòng 7 -> A7 nếu có)
  const cellA6 = ws['A6'];
  if (cellA6) {
    cellA6.s = {
      font: { name: 'Times New Roman', sz: 11, italic: true, bold: true, color: { rgb: '475569' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    };
  }
  const cellA7 = ws['A7'];
  if (cellA7 && options?.guideText) {
    cellA7.s = {
      font: { name: 'Times New Roman', sz: 10, italic: true, bold: false, color: { rgb: '0F5132' } },
      fill: { fgColor: { rgb: 'ECFDF5' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    };
  }

  // Tính màu nền xen kẽ (nếu groupByColIndex được bật thì các dòng cùng Mã GV cùng 1 màu: Xám #E9ECEF <-> Trắng #FFFFFF)
  const groupColIdx = options?.groupByColIndex;
  const rowUseGrayBand: boolean[] = [];
  if (groupColIdx !== undefined && groupColIdx >= 0) {
    let currentGray = true; // Nhóm người đầu tiên: màu xám nhẹ dễ nhìn -> nhóm 2: trắng -> nhóm 3: xám
    let prevKey: string | null = null;
    for (let r = 0; r < sampleRows.length; r++) {
      const rawCell = sampleRows[r]?.[groupColIdx];
      const cellKey = String(
        rawCell && typeof rawCell === 'object' && 'v' in rawCell ? rawCell.v : rawCell ?? ''
      ).trim();
      if (cellKey) {
        if (prevKey !== null && cellKey !== prevKey) {
          currentGray = !currentGray;
        }
        prevKey = cellKey;
        rowUseGrayBand.push(currentGray);
      } else {
        // Các dòng trống dự phòng cuối bảng chuyển xen kẽ nhẹ từng dòng
        currentGray = r === 0 ? false : !rowUseGrayBand[r - 1];
        prevKey = null;
        rowUseGrayBand.push(currentGray);
      }
    }
  } else {
    for (let r = 0; r < sampleRows.length; r++) {
      rowUseGrayBand.push(r % 2 === 1);
    }
  }

  // 5. Style: Headers (Dòng 8), System Keys (Dòng 9), Dữ liệu (Dòng 10+) và Dòng Tổng cộng
  for (let c = 0; c < columns.length; c++) {
    const colLetter = XLSX.utils.encode_col(c);
    const colDef = columns[c];

    // Dòng 8: Header chính tiếng Việt (Vàng kem #FEF08A cho cột bắt buộc nhập, Xanh rêu #14532D cho cột mở, TDU Green #005325 cho cột tự động)
    const cellR8 = ws[`${colLetter}8`];
    if (cellR8) {
      cellR8.s = {
        font: {
          name: 'Times New Roman',
          sz: 10.5,
          bold: true,
          color: colDef.isYellow ? { rgb: '1E293B' } : { rgb: 'FFFFFF' },
        },
        fill: colDef.isYellow
          ? { fgColor: { rgb: 'FEF08A' } }
          : colDef.isOptionalInput
          ? { fgColor: { rgb: '14532D' } }
          : { fgColor: { rgb: '005325' } },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: headerBorder,
      };
    }

    // Dòng 9: Mã trường hệ thống
    const cellR9 = ws[`${colLetter}9`];
    if (cellR9) {
      cellR9.s = {
        font: { name: 'Times New Roman', sz: 9, bold: false, italic: false, color: { rgb: '64748B' } },
        fill: { fgColor: { rgb: 'F1F5F9' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: thinBorder,
      };
    }

    // Dòng 10+: Dữ liệu thực tế / mẫu kèm màu xám/trắng xen kẽ theo nhóm GV (hỗ trợ cả ô công thức VLOOKUP/IFERROR)
    for (let r = 0; r < sampleRows.length; r++) {
      const cellData = ws[`${colLetter}${10 + r}`];
      if (cellData) {
        const isNum = typeof cellData.v === 'number' || cellData.t === 'n';
        const isGray = rowUseGrayBand[r];
        const isGroupBoundary =
          groupColIdx !== undefined && r < sampleRows.length - 1 && rowUseGrayBand[r] !== rowUseGrayBand[r + 1];
        cellData.s = {
          font: {
            name: 'Times New Roman',
            sz: 10,
            bold: Boolean(colDef.isYellow && (colDef.key === 'so_luong' || colDef.key === 'so_sinh_vien')),
            color: { rgb: colDef.editable ? '0F172A' : '334155' },
          },
          fill: {
            fgColor: {
              rgb: colDef.isYellow
                ? isGray
                  ? 'FEF9C3'
                  : 'FFFDF2'
                : groupColIdx !== undefined
                ? isGray
                  ? 'F1F5F9'
                  : 'FFFFFF'
                : isGray
                ? 'F8FAFC'
                : 'FFFFFF',
            },
          },
          alignment: {
            vertical: 'center',
            horizontal: colDef.align || (c === 0 ? 'center' : 'left'),
            wrapText: ['don_vi', 'ten_cv', 'ghi_chu', 'dien_giai_1', 'dien_giai_2', 'dien_giai_3'].includes(colDef.key),
          },
          border: isGroupBoundary
            ? {
                ...thinBorder,
                bottom: { style: 'thin', color: { rgb: '94A3B8' } },
              }
            : thinBorder,
        };
        // Định dạng số hiển thị cho cột số liệu căn phải
        if (colDef.align === 'right' && (isNum || cellData.f)) {
          cellData.z = typeof cellData.v === 'number' && Number.isInteger(cellData.v) ? '#,##0' : '#,##0.##';
        }
      }
    }

    // Dòng Tổng cộng (nếu có)
    if (summaryRow) {
      const summaryRowNum = 10 + sampleRows.length;
      const cellSum = ws[`${colLetter}${summaryRowNum}`];
      if (cellSum) {
        const isNum = typeof cellSum.v === 'number';
        cellSum.s = {
          font: { name: 'Times New Roman', sz: 11, bold: true, color: { rgb: '005325' } },
          fill: { fgColor: { rgb: 'FEF3C7' } },
          alignment: {
            vertical: 'center',
            horizontal: colDef.align || (c === 0 ? 'center' : 'left'),
          },
          border: summaryBorder,
        };
        if (isNum && colDef.align === 'right') {
          cellSum.z = Number.isInteger(cellSum.v) ? '#,##0' : '#,##0.0';
        }
      }
    }
  }

  // 6. Style: Khối chữ ký hành chính 4 cột
  if (withSignatures && sigStartRow > 0) {
    // Dòng ngày tháng trên chữ ký
    const dateCellLetter = XLSX.utils.encode_col(b3);
    const dateCell = ws[`${dateCellLetter}${sigStartRow}`];
    if (dateCell) {
      dateCell.s = {
        font: { name: 'Times New Roman', sz: 10, italic: true, color: { rgb: '334155' } },
        alignment: { horizontal: 'center', vertical: 'center' },
      };
    }

    // 4 Tiêu đề chức danh
    const sigColStarts = [b0, b1, b2, b3];
    sigColStarts.forEach((colIdx) => {
      const cLetter = XLSX.utils.encode_col(colIdx);
      const titleCell = ws[`${cLetter}${sigStartRow + 1}`];
      if (titleCell) {
        titleCell.s = {
          font: { name: 'Times New Roman', sz: 11, bold: true, color: { rgb: '005325' } },
          alignment: { horizontal: 'center', vertical: 'center' },
        };
      }

      const noteCell = ws[`${cLetter}${sigStartRow + 2}`];
      if (noteCell) {
        noteCell.s = {
          font: { name: 'Times New Roman', sz: 9.5, italic: true, color: { rgb: '64748B' } },
          alignment: { horizontal: 'center', vertical: 'center' },
        };
      }
    });
  }

  const editableColIndices = columns
    .map((col, idx) => (col.editable ? idx : -1))
    .filter((idx) => idx !== -1);
  if ((editableColIndices.length > 0 && sampleRows.length > 0) || options?.freezeTopRow || options?.freezeLeftCols) {
    worksheetEditableMeta.set(ws, {
      startRow: 10,
      endRow: 9 + Math.max(1, sampleRows.length),
      colIndices: editableColIndices,
      freezeTopRow: options?.freezeTopRow,
      freezeLeftCols: options?.freezeLeftCols,
    });
  }

  return ws;
};

export interface OtherDutyTemplateOption {
  id: DepartmentUnit;
  title: string;
  unitLabel: string;
  description: string;
  fileName: string;
  badgeColor: string;
}

export const OTHER_DUTIES_IMPORT_TEMPLATES: OtherDutyTemplateOption[] = [
  {
    id: 'khao_thi',
    title: '1. Mẫu Trung tâm Khảo thí & ĐBCL',
    unitLabel: 'Ra đề, Coi thi, Chấm bài',
    description: 'Mã CV: RDTL, RDTN, CTHK, CTHK_SDH, CBHK',
    fileName: 'Mau_Khao_Thi_Coi_Cham_Thi_TDU_2026_2027.xlsx',
    badgeColor: 'text-violet-700 bg-violet-50 border-violet-200',
  },
  {
    id: 'tuyen_sinh',
    title: '2. Mẫu Phòng Tuyển sinh & Truyền thông',
    unitLabel: 'Công tác tuyển sinh',
    description: 'Mã CV: CTTS (nhập số ngày công tác)',
    fileName: 'Mau_Tuyen_Sinh_Truyen_Thong_TDU_2026_2027.xlsx',
    badgeColor: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  {
    id: 'cong_tac_khac',
    title: '3. Mẫu Khoa quản lý (Đồ án, CVHT, PTN, ĐBCL)',
    unitLabel: 'Thực tập, Đồ án, KLTN, CVHT, PTN, Dự giờ, Hội giảng',
    description: '20 Mã CV Khoa quản lý & Cố vấn học tập (mở Số TC cho DAC1/DAC2; mở Lớp/Xếp loại/Số HK cho CVHT)',
    fileName: 'Mau_Cong_Tac_Khac_TDU_2026_2027.xlsx',
    badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
];

export const getDepartmentTemplateFileName = (
  dept: DepartmentUnit,
  nckhTab?: 'all' | 'bai_bao' | 'seminar' | 'de_tai'
): string => {
  switch (dept) {
    case 'khao_thi':
      return 'Mau_Khao_Thi_Coi_Cham_Thi_TDU_2026_2027.xlsx';
    case 'nckh':
      if (nckhTab === 'bai_bao') return 'Mau_NCKH_Bai_Bao_Khoa_Hoc_TDU_2026_2027.xlsx';
      if (nckhTab === 'seminar') return 'Mau_NCKH_Seminar_Chuyen_De_TDU_2026_2027.xlsx';
      return 'Mau_NCKH_De_Tai_Nghien_Cuu_TDU_2026_2027.xlsx';
    case 'do_an':
      return 'Mau_Do_An_Khoa_Luan_Tot_Nghiep_TDU_2026_2027.xlsx';
    case 'co_van_hoc_tap':
      return 'Mau_Co_Van_Hoc_Tap_TDU_2026_2027.xlsx';
    case 'tuyen_sinh':
      return 'Mau_Tuyen_Sinh_Truyen_Thong_TDU_2026_2027.xlsx';
    case 'cong_tac_khac':
      return 'Mau_Cong_Tac_Khac_TDU_2026_2027.xlsx';
    default:
      return 'Mau_Thanh_Toan_Gio_Giang_TDU_2026_2027.xlsx';
  }
};

function s2ab(s: string): ArrayBuffer {
  const buf = new ArrayBuffer(s.length);
  const view = new Uint8Array(buf);
  for (let i = 0; i !== s.length; ++i) {
    view[i] = s.charCodeAt(i) & 0xff;
  }
  return buf;
}

export const workbookToXlsxBytes = (
  wb: XLSX.WorkBook,
  validations?: SheetDataValidation[],
  conditionalFormats?: SheetConditionalFormat[]
): Uint8Array => {
  const rawArrayBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer | Uint8Array;
  const rawBytes = rawArrayBuf instanceof Uint8Array ? rawArrayBuf : new Uint8Array(rawArrayBuf);
  const editableRanges: SheetEditableRange[] = [];
  const freezePanes: SheetFreezePane[] = [];
  wb.SheetNames.forEach((name, idx) => {
    const ws = wb.Sheets[name];
    const meta = ws ? worksheetEditableMeta.get(ws) : undefined;
    if (meta) {
      if (meta.colIndices.length > 0) {
        editableRanges.push({
          sheetIndex: idx + 1,
          startRow: meta.startRow,
          endRow: meta.endRow,
          colIndices: meta.colIndices,
        });
      }
      if (meta.freezeTopRow || meta.freezeLeftCols) {
        freezePanes.push({
          sheetIndex: idx + 1,
          ySplit: meta.freezeTopRow || 0,
          xSplit: meta.freezeLeftCols || 0,
        });
      }
    }
  });
  return injectDataValidationsIntoXlsx(
    rawBytes,
    validations || [],
    conditionalFormats || [],
    editableRanges,
    freezePanes,
    workbookDefinedNamesMeta.get(wb) || []
  );
};

export const saveXlsxBytesToFile = (bytes: Uint8Array, fileName: string) => {
  if (typeof window === 'undefined') return;
  const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const blob = new Blob([bytes as unknown as BlobPart], { type: mimeType });

  if ((window.navigator as any)?.msSaveBlob) {
    (window.navigator as any).msSaveBlob(blob, fileName);
    return;
  }

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.position = 'fixed';
  link.style.top = '-9999px';
  link.style.left = '-9999px';
  link.style.opacity = '0';
  document.body.appendChild(link);
  link.click();

  setTimeout(() => {
    try {
      if (link.parentNode) link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (e) {}
  }, 60000);
};

export const saveWorkbookToFile = (
  wb: XLSX.WorkBook,
  fileName: string,
  validations?: SheetDataValidation[]
) => {
  if (typeof window === 'undefined') return;

  try {
    const finalBytes = workbookToXlsxBytes(wb, validations);
    saveXlsxBytesToFile(finalBytes, fileName);
    return;
  } catch (err) {
    console.warn('Phương án xuất XLSX với Data Validation thất bại, fallback XLSX cơ bản:', err);
  }

  // Fallback qua type: 'binary'
  try {
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'binary' });
    const blob = new Blob([s2ab(wbout)], { type: 'application/octet-stream' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.position = 'fixed';
    link.style.top = '-9999px';
    link.style.left = '-9999px';
    link.style.opacity = '0';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      try {
        if (link.parentNode) link.parentNode.removeChild(link);
        window.URL.revokeObjectURL(url);
      } catch (e) {}
    }, 60000);
  } catch (err2) {
    console.error('Tất cả phương án xuất Excel đều thất bại:', err2);
    alert('Không thể lưu file Excel về máy: ' + (err2 as any)?.message);
  }
};

export interface TemplatePersonnelItem {
  maNhanSu: string;
  hoTen: string;
  hocVi: string;
  donVi: string;
}

export interface TemplatePeriodInfo {
  id: number;
  hocKy: string;
  namHoc: string;
}

export interface TemplateLiveData {
  personnelList?: TemplatePersonnelItem[];
  jobDuties?: JobDutyItem[];
  targetFaculty?: string;
  periodInfo?: TemplatePeriodInfo;
}

const TEMPLATE_DATA_ROW_COUNT = 100; // Dòng trống tối thiểu khi không nhân theo danh sách GV
const EXTRA_DROPDOWN_BUFFER_ROWS = 20;

const filterPersonnelByFaculty = (
  allStaff: TemplatePersonnelItem[],
  faculty?: string
): { scoped: TemplatePersonnelItem[]; scopeLabel: string; isFacultyFiltered: boolean } => {
  const cleanTarget = (faculty || '').trim();
  if (!cleanTarget || cleanTarget === 'all') {
    return { scoped: allStaff, scopeLabel: 'Toàn trường TDU', isFacultyFiltered: false };
  }
  const targetUnit = findOrganizationUnit(cleanTarget);
  const normTarget = normalizeOrgString(cleanTarget);
  const matched = allStaff.filter((p) => {
    const u = findOrganizationUnit(p.donVi);
    if (targetUnit && u) return targetUnit.id === u.id;
    const normP = normalizeOrgString(p.donVi);
    return normP === normTarget || normP.includes(normTarget) || normTarget.includes(normP);
  });
  if (matched.length > 0) {
    return {
      scoped: matched,
      scopeLabel: targetUnit?.name || cleanTarget,
      isFacultyFiltered: true,
    };
  }
  return { scoped: allStaff, scopeLabel: 'Toàn trường TDU', isFacultyFiltered: false };
};

const normalizeShortDegree = (hocHam?: string, hocVi?: string): string => {
  const combined = `${hocHam || ''} ${hocVi || ''}`.trim();
  const lower = combined.toLowerCase();
  if (!lower) return 'ThS';
  if (lower.includes('gs.ts') || (lower.includes('giáo sư') && !lower.includes('phó'))) return 'GS.TS';
  if (lower.includes('pgs') || lower.includes('phó giáo sư')) return 'PGS.TS';
  if (lower === 'ts' || lower.includes('tiến sĩ')) return 'TS';
  if (lower === 'ths' || lower.includes('thạc sĩ')) return 'ThS';
  if (lower === 'cn' || lower.includes('cử nhân')) return 'CN';
  if (lower === 'ks' || lower.includes('kỹ sư')) return 'KS';
  return (hocVi || hocHam || 'ThS').trim();
};

export const resolvePersonnelList = (custom?: TemplatePersonnelItem[]): TemplatePersonnelItem[] => {
  const source =
    custom && custom.length > 0
      ? custom
      : TDU_PERSONNEL_DIRECTORY.map((p) => ({
          maNhanSu: p.maNhanSu,
          hoTen: stripAcademicTitle(p.hoTen),
          hocVi: normalizeShortDegree('', p.hocVi),
          donVi: p.donVi,
        }));

  const seen = new Set<string>();
  const list: TemplatePersonnelItem[] = [];
  for (const p of source) {
    const code = String(p.maNhanSu || '').trim();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    list.push({
      maNhanSu: code,
      hoTen: stripAcademicTitle(String(p.hoTen || '').trim()),
      hocVi: normalizeShortDegree('', p.hocVi),
      donVi: String(p.donVi || '').trim() || 'Trường ĐH Tây Đô',
    });
  }
  return list;
};

const buildFormulaCell = (formula: string, cached?: string | number) => {
  if (cached !== undefined && cached !== '') {
    return { t: typeof cached === 'number' ? 'n' : 's', f: formula, v: cached };
  }
  return { f: formula };
};

const UNIT_DISPLAY_MAP: Record<string, string> = {
  khoa: 'Khoa chuyên môn',
  khao_thi: 'Trung tâm Khảo thí',
  tuyen_sinh: 'Phòng Tuyển sinh',
  ctsv: 'P. CTSV / Khoa',
  phong_thi_nghiem: 'Phòng Thí nghiệm',
  dbcl: 'Ban ĐBCL',
  khac: 'Đơn vị khác',
};

export const buildPersonnelLookupSheet = (wb: XLSX.WorkBook, personnel: TemplatePersonnelItem[]) => {
  const cols: TemplateColumn[] = [
    { header: 'STT', key: 'stt', width: 6, align: 'center' },
    { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 18, isYellow: true, align: 'center' },
    { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 30, align: 'left' },
    { header: 'Học vị', key: 'hoc_vi', width: 12, align: 'center' },
    { header: 'Đơn vị công tác', key: 'don_vi', width: 34, align: 'left' },
  ];
  const rows = personnel.map((p, i) => [i + 1, p.maNhanSu, p.hoTen, p.hocVi, p.donVi]);
  const ws = createStyledWorksheet(
    'DANH SÁCH CÁN BỘ / GIẢNG VIÊN TDU (NGUỒN CHỌN MÃ & VLOOKUP)',
    cols,
    rows,
    undefined,
    { hasSignatures: false, unitName: 'PHÒNG TỔ CHỨC - HÀNH CHÍNH' }
  );
  XLSX.utils.book_append_sheet(wb, ws, 'DanhMuc_GiangVien');
  const endRow = 9 + Math.max(1, rows.length);
  registerWorkbookDefinedName(wb, 'DS_MaGV', `'DanhMuc_GiangVien'!$B$10:$B$${endRow}`);
  return {
    listFormula: '=DS_MaGV',
    vlookupRange: `DanhMuc_GiangVien!$B$10:$E$${endRow}`,
  };
};

const buildDutyLookupSheet = (
  wb: XLSX.WorkBook,
  duties: JobDutyItem[],
  sheetName: string,
  title: string,
  unitName: string
) => {
  const cols: TemplateColumn[] = [
    { header: 'STT', key: 'stt', width: 6, align: 'center' },
    { header: 'Mã công việc (*)', key: 'ma_cv', width: 16, isYellow: true, align: 'center' },
    { header: 'Tên nhiệm vụ / Hoạt động', key: 'ten_cv', width: 45, align: 'left' },
    { header: 'Nhóm công tác', key: 'nhom_cv', width: 22, align: 'center' },
    { header: 'Định mức / Điều kiện tính', key: 'dieu_kien', width: 24, align: 'center' },
    { header: 'Hệ số giờ quy đổi', key: 'he_so_gio', width: 18, isYellow: true, align: 'right' },
    { header: 'Đơn vị quản lý', key: 'don_vi_quan_ly', width: 20, align: 'center' },
    { header: 'Ghi chú áp dụng', key: 'ghi_chu', width: 35, align: 'left' },
  ];
  const rows = duties.map((d, i) => [
    i + 1,
    d.maCV,
    d.tenCV,
    d.nhomCV,
    d.dieuKien,
    d.heSoQuyDoi,
    UNIT_DISPLAY_MAP[d.donViQuanLy] || 'Đơn vị khác',
    d.ghiChu || '',
  ]);
  const ws = createStyledWorksheet(title, cols, rows, undefined, { hasSignatures: false, unitName });
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const endRow = 9 + Math.max(1, rows.length);
  const defName = `DS_${sheetName}`;
  registerWorkbookDefinedName(wb, defName, `'${sheetName}'!$B$10:$B$${endRow}`);
  return {
    listFormula: `=${defName}`,
    vlookupRange: `${sheetName}!$B$10:$F$${endRow}`,
  };
};

const pickSamplePersonnel = (personnel: TemplatePersonnelItem[], preferredCodes: string[]): TemplatePersonnelItem[] => {
  const byCode = new Map(personnel.map((p) => [p.maNhanSu.toUpperCase(), p]));
  return preferredCodes.map((code, idx) => byCode.get(code.toUpperCase()) || personnel[idx % personnel.length]);
};

export const buildDepartmentExcelTemplateBytes = (
  dept: DepartmentUnit,
  currentPeriodName: string = 'Học kỳ 1 2026-2027',
  nckhTab?: 'all' | 'bai_bao' | 'seminar' | 'de_tai',
  liveData?: TemplateLiveData
): { fileName: string; bytes: Uint8Array } => {
  const periodLabel = currentPeriodName || 'Học kỳ 1 2026-2027';
  const wb = XLSX.utils.book_new();
  const personnel = resolvePersonnelList(liveData?.personnelList);
  const allDuties = (
    liveData?.jobDuties && liveData.jobDuties.length > 0 ? liveData.jobDuties : INITIAL_JOB_DUTIES
  ).filter((d) => d.trangThai !== 'inactive');
  const dutyByCode = new Map(allDuties.map((d) => [d.maCV.toUpperCase(), d]));
  const lastInputRowDefault = 9 + TEMPLATE_DATA_ROW_COUNT; // Dòng 109 mặc định
  const personnelSheetRef = `DanhMuc_GiangVien!$B$10:$E$${9 + Math.max(1, personnel.length)}`;
  const personnelListFormula = '=DS_MaGV';
  const { scoped: scopedPersonnel, scopeLabel } = filterPersonnelByFaculty(
    personnel,
    liveData?.targetFaculty
  );

  const conditionalFormats: SheetConditionalFormat[] = [];
  const isPrefilledOtherDutyDept = ['khao_thi', 'co_van_hoc_tap', 'tuyen_sinh', 'cong_tac_khac'].includes(dept);
  const validations: SheetDataValidation[] = isPrefilledOtherDutyDept
    ? []
    : [
        {
          sheetIndex: 1,
          sqref: `B10:B${lastInputRowDefault}`,
          formula1: personnelListFormula,
          promptTitle: 'Chọn Mã giảng viên',
          prompt: 'Chọn mã từ danh sách người dùng; Họ tên, Học vị & Đơn vị sẽ tự động điền.',
        },
      ];
  const syncPrimaryEndRow = (rowCount: number) => {
    const endRow = 9 + Math.max(1, rowCount);
    if (validations.length > 0 && validations[0].sqref.startsWith('B10:')) {
      validations[0].sqref = `B10:B${endRow}`;
    }
    return endRow;
  };
  let outputFileName = getDepartmentTemplateFileName(dept, nckhTab);

  const makeSttCell = (rowNum: number, cachedStt?: number) =>
    buildFormulaCell(`IF(B${rowNum}="","",ROW()-9)`, cachedStt);
  const makeNameCell = (rowNum: number, cachedName?: string) =>
    buildFormulaCell(`IFERROR(VLOOKUP(B${rowNum},${personnelSheetRef},2,FALSE),"")`, cachedName);
  const makeDegreeCell = (rowNum: number, cachedDegree?: string) =>
    buildFormulaCell(`IFERROR(VLOOKUP(B${rowNum},${personnelSheetRef},3,FALSE),"")`, cachedDegree);
  const makeUnitCell = (rowNum: number, cachedUnit?: string) =>
    buildFormulaCell(`IFERROR(VLOOKUP(B${rowNum},${personnelSheetRef},4,FALSE),"")`, cachedUnit);

  const buildRows = (builder: (rowNum: number, idx: number) => any[]) =>
    Array.from({ length: TEMPLATE_DATA_ROW_COUNT }, (_, idx) => builder(10 + idx, idx));

  // Lưu ý escape dấu ngoặc kép trong chuỗi công thức Excel nếu periodLabel có ký tự đặc biệt
  const safePeriodFormulaStr = periodLabel.replace(/"/g, '""');

  if (dept === 'khao_thi') {
    // 1. TRUNG TÂM KHẢO THÍ & ĐBCL: Mẫu 8 cột (bỏ Học vị & Đợt thi) — Điền sẵn (Số GV × 5 mã CV), chỉ nhập Số lượng
    const examDuties = allDuties.filter((d) => d.donViQuanLy === 'khao_thi');
    const examCatalogRef = `DanhMuc_MaCV_KhaoThi!$B$10:$F$${9 + Math.max(1, examDuties.length)}`;

    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên', key: 'ma_giang_vien', width: 15, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Mã công việc (*)', key: 'ma_cv', width: 16, isYellow: true, align: 'center', editable: true },
      { header: 'Tên công tác / Học phần thi (*)', key: 'ten_nhiem_vu', width: 42, isYellow: true, align: 'left' },
      { header: 'Số lượng (Đề/Ca/Bài) (*)', key: 'so_luong', width: 22, isYellow: true, align: 'center', editable: true },
      ...EXPLANATION_COLUMNS,
      { header: 'Ghi chú', key: 'ghi_chu', width: 32, align: 'left', editable: true },
    ];

    const prefilledPairs: Array<{ staff: TemplatePersonnelItem; duty: JobDutyItem }> = [];
    for (const staff of scopedPersonnel) {
      for (const duty of examDuties) {
        prefilledPairs.push({ staff, duty });
      }
    }
    const totalRows = Math.max(TEMPLATE_DATA_ROW_COUNT, prefilledPairs.length + EXTRA_DROPDOWN_BUFFER_ROWS);
    const dynamicEndRow = syncPrimaryEndRow(totalRows);
    validations.push({
      sheetIndex: 1,
      sqref: `E10:E${dynamicEndRow}`,
      formula1: '=DS_DanhMuc_MaCV_KhaoThi',
      promptTitle: 'Chọn Mã công việc Khảo thí',
      prompt: 'Chọn mã công việc (RDTL, RDTN, CTHK, CTHK_SDH, CBHK); Tên công tác sẽ tự động điền.',
    });

    const rows = Array.from({ length: totalRows }, (_, idx) => {
      const rowNum = 10 + idx;
      const pair = idx < prefilledPairs.length ? prefilledPairs[idx] : undefined;
      return [
        makeSttCell(rowNum, pair ? idx + 1 : undefined),
        pair ? pair.staff.maNhanSu : '',
        makeNameCell(rowNum, pair?.staff.hoTen),
        makeUnitCell(rowNum, pair?.staff.donVi),
        pair ? pair.duty.maCV : '',
        buildFormulaCell(`IFERROR(VLOOKUP(E${rowNum},${examCatalogRef},2,FALSE),"")`, pair?.duty.tenCV),
        pair ? 0 : '', // Chỉ điền mặc định 0 cho dòng có dữ liệu; dòng trống để trống
        '',
        '',
        '',
        pair ? `${pair.duty.heSoQuyDoi} giờ / ${pair.duty.dieuKien}` : '',
      ];
    });

    const ws = createStyledWorksheet(
      `MẪU IMPORT CÔNG TÁC KHẢO THÍ (RA ĐỀ, COI THI, CHẤM BÀI) (${periodLabel.toUpperCase()})`,
      columns,
      rows,
      undefined,
      {
        subTitle: `${periodLabel} | ${scopeLabel}: ${scopedPersonnel.length} GV × ${examDuties.length} mã CV = ${prefilledPairs.length} dòng sẵn (chỉ điền Số lượng, dòng trống tự bỏ qua khi Import)`,
        unitName: 'TRUNG TÂM KHẢO THÍ & ĐBCL',
        groupByColIndex: 1,
      }
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Mau_Khao_Thi');
    buildDutyLookupSheet(
      wb,
      examDuties,
      'DanhMuc_MaCV_KhaoThi',
      'BẢNG TRA CỨU MÃ CÔNG VIỆC TRUNG TÂM KHẢO THÍ & ĐBCL',
      'TRUNG TÂM KHẢO THÍ & ĐBCL'
    );
    buildPersonnelLookupSheet(wb, personnel);
    outputFileName = 'Mau_Khao_Thi_Coi_Cham_Thi_TDU_2026_2027.xlsx';
  } else if (dept === 'nckh') {
    // 2. PHÒNG QL NCKH & SAU ĐẠI HỌC (3 biểu mẫu rút gọn: Bài báo, Seminar, Đề tài NCKH)
    const sampleStaff = pickSamplePersonnel(personnel, ['TDU00089', 'TDU00128', 'TDU00318']);
    if (nckhTab === 'bai_bao') {
      const columns: TemplateColumn[] = [
        { header: 'STT', key: 'stt', width: 6, align: 'center' },
        { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 16, isYellow: true, align: 'center', editable: true },
        { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
        { header: 'Học vị (*)', key: 'hoc_vi', width: 14, isYellow: true, align: 'center' },
        { header: 'Đơn vị (*)', key: 'don_vi', width: 28, isYellow: true, align: 'left' },
        { header: 'Tên bài báo khoa học (*)', key: 'ten_bai_bao', width: 52, isYellow: true, align: 'left', editable: true },
        { header: 'Số giờ quy đổi (*)', key: 'so_gio_quy_doi', width: 18, isYellow: true, align: 'center', editable: true },
        ...EXPLANATION_COLUMNS,
        { header: 'Ghi chú', key: 'ghi_chu', width: 34, align: 'left', editable: true },
      ];
      const sampleSpecs = [
        { title: 'Bioactive compounds from Mekong Delta medicinal plants (Scopus Q1)', hours: 180, note: 'Tác giả chính (First Author)' },
        { title: 'AI and Cloud Architectures in Modern University Management (ISI Q1)', hours: 180, note: 'Tác giả chính (Q1)' },
        { title: 'Nghiên cứu các yếu tố ảnh hưởng đến quyết định mua sắm trực tuyến của Gen Z', hours: 60, note: 'Tác giả liên hệ' },
      ];
      const rows = buildRows((rowNum, idx) => {
        const s = idx < sampleSpecs.length ? sampleSpecs[idx] : undefined;
        const sp = s ? sampleStaff[idx] : undefined;
        return [
          makeSttCell(rowNum, s ? idx + 1 : undefined),
          sp ? sp.maNhanSu : '',
          makeNameCell(rowNum, sp?.hoTen),
          makeDegreeCell(rowNum, sp?.hocVi),
          makeUnitCell(rowNum, sp?.donVi),
          s ? s.title : '',
          s ? s.hours : 0,
          '',
          '',
          '',
          s ? s.note : '',
        ];
      });

      const ws = createStyledWorksheet(
        `MẪU NHẬP LIỆU BÀI BÁO KHOA HỌC (SCOPUS/ISI/TẠP CHÍ) (${periodLabel.toUpperCase()})`,
        columns,
        rows
      );
      XLSX.utils.book_append_sheet(wb, ws, 'Mau_Bai_Bao_NCKH');
      buildPersonnelLookupSheet(wb, personnel);
      outputFileName = 'Mau_NCKH_Bai_Bao_Khoa_Hoc_TDU_2026_2027.xlsx';
    } else if (nckhTab === 'seminar') {
      const columns: TemplateColumn[] = [
        { header: 'STT', key: 'stt', width: 6, align: 'center' },
        { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 16, isYellow: true, align: 'center', editable: true },
        { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
        { header: 'Học vị (*)', key: 'hoc_vi', width: 14, isYellow: true, align: 'center' },
        { header: 'Đơn vị (*)', key: 'don_vi', width: 28, isYellow: true, align: 'left' },
        { header: 'Tên bài báo cáo Seminar (*)', key: 'ten_bai_seminar', width: 52, isYellow: true, align: 'left', editable: true },
        { header: 'Số giờ quy đổi (*)', key: 'so_gio_quy_doi', width: 18, isYellow: true, align: 'center', editable: true },
        ...EXPLANATION_COLUMNS,
        { header: 'Ghi chú', key: 'ghi_chu', width: 34, align: 'left', editable: true },
      ];
      const sampleSpecs = [
        { title: 'Ứng dụng Trí tuệ Nhân tạo và Dữ liệu lớn trong Giáo dục đại học', hours: 30, note: 'Báo cáo viên chính cấp Khoa' },
        { title: 'Phương pháp nghiên cứu phát triển thuốc mới từ dược liệu Tây Nam Bộ', hours: 30, note: 'Báo cáo viên chuyên đề' },
        { title: 'Xu hướng phát triển ứng dụng di động đa nền tảng với Flutter & React Native', hours: 20, note: 'Báo cáo viên Seminar' },
      ];
      const rows = buildRows((rowNum, idx) => {
        const s = idx < sampleSpecs.length ? sampleSpecs[idx] : undefined;
        const sp = s ? sampleStaff[idx] : undefined;
        return [
          makeSttCell(rowNum, s ? idx + 1 : undefined),
          sp ? sp.maNhanSu : '',
          makeNameCell(rowNum, sp?.hoTen),
          makeDegreeCell(rowNum, sp?.hocVi),
          makeUnitCell(rowNum, sp?.donVi),
          s ? s.title : '',
          s ? s.hours : 0,
          '',
          '',
          '',
          s ? s.note : '',
        ];
      });

      const ws = createStyledWorksheet(
        `MẪU NHẬP LIỆU BÁO CÁO SEMINAR & HỘI THẢO CHUYÊN ĐỀ (${periodLabel.toUpperCase()})`,
        columns,
        rows
      );
      XLSX.utils.book_append_sheet(wb, ws, 'Mau_Seminar_NCKH');
      buildPersonnelLookupSheet(wb, personnel);
      outputFileName = 'Mau_NCKH_Seminar_Chuyen_De_TDU_2026_2027.xlsx';
    } else {
      const columns: TemplateColumn[] = [
        { header: 'STT', key: 'stt', width: 6, align: 'center' },
        { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 16, isYellow: true, align: 'center', editable: true },
        { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
        { header: 'Học vị (*)', key: 'hoc_vi', width: 14, isYellow: true, align: 'center' },
        { header: 'Đơn vị (*)', key: 'don_vi', width: 28, isYellow: true, align: 'left' },
        { header: 'Tên đề tài NCKH (*)', key: 'ten_de_tai_nckh', width: 52, isYellow: true, align: 'left', editable: true },
        { header: 'Số giờ quy đổi (*)', key: 'so_gio_quy_doi', width: 18, isYellow: true, align: 'center', editable: true },
        ...EXPLANATION_COLUMNS,
        { header: 'Ghi chú', key: 'ghi_chu', width: 34, align: 'left', editable: true },
      ];
      const sampleSpecs = [
        { title: 'Khảo sát và chiết xuất hoạt chất thảo dược phòng chống oxy hóa tại ĐBSCL', hours: 220, note: 'Chủ nhiệm đề tài cấp Bộ (Nghiệm thu Đạt)' },
        { title: 'Xây dựng hệ thống quản lý đào tạo và đối soát thanh toán thù lao TDU', hours: 160, note: 'Chủ nhiệm đề tài cấp Trường' },
        { title: 'Hướng dẫn 02 Học viên cao học bảo vệ thành công Luận văn Thạc sĩ ngành HTTT', hours: 40, note: 'Cán bộ hướng dẫn chính (20 giờ/HV)' },
      ];
      const rows = buildRows((rowNum, idx) => {
        const s = idx < sampleSpecs.length ? sampleSpecs[idx] : undefined;
        const sp = s ? sampleStaff[idx] : undefined;
        return [
          makeSttCell(rowNum, s ? idx + 1 : undefined),
          sp ? sp.maNhanSu : '',
          makeNameCell(rowNum, sp?.hoTen),
          makeDegreeCell(rowNum, sp?.hocVi),
          makeUnitCell(rowNum, sp?.donVi),
          s ? s.title : '',
          s ? s.hours : 0,
          '',
          '',
          '',
          s ? s.note : '',
        ];
      });

      const ws = createStyledWorksheet(
        `MẪU NHẬP LIỆU ĐỀ TÀI NGHIÊN CỨU KHOA HỌC & CÔNG TRÌNH (${periodLabel.toUpperCase()})`,
        columns,
        rows
      );
      XLSX.utils.book_append_sheet(wb, ws, 'Mau_De_Tai_NCKH');
      buildPersonnelLookupSheet(wb, personnel);
      outputFileName = 'Mau_NCKH_De_Tai_Nghien_Cuu_TDU_2026_2027.xlsx';
    }
  } else if (dept === 'do_an') {
    // 3. ĐỒ ÁN & KHÓA LUẬN
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên', key: 'ma_giang_vien', width: 15, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Nhiệm vụ / Học phần (*)', key: 'nhiem_vu_hoc_phan', width: 42, isYellow: true, align: 'left', editable: true },
      { header: 'Mã học phần / Lớp', key: 'ma_hoc_phan_lop', width: 18, align: 'center', editable: true },
      { header: 'Số sinh viên / Đề tài', key: 'so_sinh_vien', width: 18, align: 'center', editable: true },
      { header: 'Số lượt chấm / HĐ', key: 'so_luot_cham', width: 16, align: 'center', editable: true },
      { header: 'Vai trò (HD, PB, CTHD, TKHD)', key: 'vai_tro', width: 24, align: 'center', editable: true },
      { header: 'Số giờ quy chuẩn (*)', key: 'so_gio_quy_chuan', width: 18, isYellow: true, align: 'center', editable: true },
      ...EXPLANATION_COLUMNS,
      { header: 'Ghi chú', key: 'ghi_chu', width: 30, align: 'left', editable: true },
    ];

    const sampleStaff = pickSamplePersonnel(personnel, ['TDU00128', 'TDU00128', 'TDU00089']);
    const sampleSpecs = [
      { task: 'Hướng dẫn Khóa luận tốt nghiệp đại học ngành HTTT', cls: 'KLTN_HTTT_K14', sv: 2, luot: 0, role: 'Hướng dẫn chính', qc: 24, note: '12 giờ quy đổi / 1 SV' },
      { task: 'Phản biện Khóa luận tốt nghiệp đại học K14', cls: 'PB_KLTN_K14', sv: 0, luot: 3, role: 'Cán bộ phản biện', qc: 9, note: '3 giờ quy đổi / 1 SV' },
      { task: 'Chủ tịch Hội đồng khóa luận tốt nghiệp Dược sĩ', cls: 'HD_KLTN_DUOC', sv: 0, luot: 4, role: 'Chủ tịch hội đồng', qc: 6, note: '1.5 giờ quy đổi / 1 SV' },
    ];

    const rows = buildRows((rowNum, idx) => {
      const s = idx < sampleSpecs.length ? sampleSpecs[idx] : undefined;
      const sp = s ? sampleStaff[idx] : undefined;
      return [
        makeSttCell(rowNum, s ? idx + 1 : undefined),
        sp ? sp.maNhanSu : '',
        makeNameCell(rowNum, sp?.hoTen),
        makeDegreeCell(rowNum, sp?.hocVi),
        makeUnitCell(rowNum, sp?.donVi),
        s ? s.task : '',
        s ? s.cls : '',
        s ? s.sv : 0,
        s ? s.luot : 0,
        s ? s.role : '',
        s ? s.qc : 0,
        '',
        '',
        '',
        s ? s.note : '',
      ];
    });

    const ws = createStyledWorksheet(
      `MẪU THÊM HƯỚNG DẪN & CHẤM ĐỒ ÁN, KHÓA LUẬN TỐT NGHIỆP (${periodLabel.toUpperCase()})`,
      columns,
      rows
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Mau_Do_An_Khoa_Luan');
    buildPersonnelLookupSheet(wb, personnel);
    outputFileName = 'Mau_Do_An_Khoa_Luan_Tot_Nghiep_TDU_2026_2027.xlsx';
  } else if (dept === 'co_van_hoc_tap') {
    // 4. CỐ VẤN HỌC TẬP: Điền sẵn 1 dòng/GV (CVHT); dòng nào GV kiêm nhiều lớp thì nhân bản dòng
    const cvhtDuties = allDuties.filter((d) => d.maCV === 'CVHT' || d.donViQuanLy === 'ctsv');
    const cvhtDuty = cvhtDuties[0];
    const totalRows = Math.max(TEMPLATE_DATA_ROW_COUNT, scopedPersonnel.length + EXTRA_DROPDOWN_BUFFER_ROWS);
    const dynamicEndRow = syncPrimaryEndRow(totalRows);
    validations.push(
      {
        sheetIndex: 1,
        sqref: `F10:F${dynamicEndRow}`,
        formula1: '=DS_DanhMuc_MaCV_CVHT',
        promptTitle: 'Chọn Mã công việc CVHT',
        prompt: 'Chọn mã CVHT từ danh mục.',
      },
      {
        sheetIndex: 1,
        sqref: `H10:H${dynamicEndRow}`,
        formula1: '"A,B"',
        promptTitle: 'Chọn Xếp loại CVHT',
        prompt: 'Chọn A hoặc B để tự động tính số tiết định mức.',
      },
      {
        sheetIndex: 1,
        sqref: `J10:J${dynamicEndRow}`,
        formula1: '"1,2,3"',
        promptTitle: 'Chọn Số học kỳ (1-3)',
        prompt: 'Số học kỳ thực hiện cố vấn trong năm (1, 2 hoặc 3).',
      }
    );

    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên', key: 'ma_giang_vien', width: 15, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Mã công việc (*)', key: 'ma_cv', width: 14, isYellow: true, align: 'center', editable: true },
      { header: 'Lớp phụ trách CVHT (*)', key: 'lop_phu_trach_cvht', width: 20, isYellow: true, align: 'center', editable: true },
      { header: 'Xếp loại (A/B) (*)', key: 'xep_loai', width: 16, isYellow: true, align: 'center', editable: true },
      { header: 'Số sinh viên lớp (*)', key: 'so_sinh_vien', width: 18, isYellow: true, align: 'center', editable: true },
      { header: 'Số học kỳ (1-3) (*)', key: 'so_hk', width: 18, isYellow: true, align: 'center', editable: true },
      { header: 'Thời gian cố vấn', key: 'thoi_gian_co_van', width: 24, align: 'center' },
      { header: 'Số tiết QC (tự tính)', key: 'so_tiet_dinh_muc_qc', width: 20, align: 'right' },
      ...EXPLANATION_COLUMNS,
      { header: 'Ghi chú', key: 'ghi_chu', width: 34, align: 'left', editable: true },
    ];

    const rows = Array.from({ length: totalRows }, (_, idx) => {
      const rowNum = 10 + idx;
      const sp = idx < scopedPersonnel.length ? scopedPersonnel[idx] : undefined;
      const cvhtFormula = `IF(OR(H${rowNum}="",I${rowNum}="",I${rowNum}=0,J${rowNum}=""),"",ROUND(IF(UPPER(H${rowNum})="A",IF(I${rowNum}<=50,30,IF(I${rowNum}<=80,35,IF(I${rowNum}<=110,40,45))),IF(I${rowNum}<=50,20,IF(I${rowNum}<=80,25,IF(I${rowNum}<=110,30,35))))*J${rowNum}/3,2))`;
      return [
        makeSttCell(rowNum, sp ? idx + 1 : undefined),
        sp ? sp.maNhanSu : '',
        makeNameCell(rowNum, sp?.hoTen),
        makeDegreeCell(rowNum, sp?.hocVi),
        makeUnitCell(rowNum, sp?.donVi),
        sp ? cvhtDuty?.maCV || 'CVHT' : '',
        '',
        '',
        sp ? 0 : '',
        '',
        buildFormulaCell(`IF(B${rowNum}="","","${safePeriodFormulaStr}")`, sp ? periodLabel : undefined),
        buildFormulaCell(cvhtFormula),
        '',
        '',
        '',
        '',
      ];
    });

    const ws = createStyledWorksheet(
      `MẪU THÊM CÔNG TÁC CỐ VẤN HỌC TẬP (${periodLabel.toUpperCase()})`,
      columns,
      rows,
      undefined,
      {
        subTitle: `${periodLabel} | ${scopeLabel}: Đã điền sẵn ${scopedPersonnel.length} GV — Điền Lớp, Xếp loại (A/B), Sĩ số, Số HK (dòng trống tự bỏ qua)`,
        unitName: 'PHÒNG CTCT - QLSV',
        groupByColIndex: 1,
      }
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Mau_Co_Van_Hoc_Tap');
    buildDutyLookupSheet(
      wb,
      cvhtDuties,
      'DanhMuc_MaCV_CVHT',
      'BẢNG TRA CỨU MÃ CÔNG VIỆC CỐ VẤN HỌC TẬP',
      'PHÒNG CTCT - QLSV'
    );
    buildPersonnelLookupSheet(wb, personnel);
    outputFileName = 'Mau_Co_Van_Hoc_Tap_TDU_2026_2027.xlsx';
  } else if (dept === 'tuyen_sinh') {
    // 5. TUYỂN SINH: Mẫu rút gọn 6 cột — Điền sẵn danh sách GV theo phạm vi, chỉ nhập Số ngày công tác
    const tsDuties = allDuties.filter((d) => d.donViQuanLy === 'tuyen_sinh' || d.maCV === 'CTTS');
    const cttsDuty = tsDuties[0];
    const cttsRate = cttsDuty?.heSoQuyDoi ?? 2.5;
    const totalRows = Math.max(TEMPLATE_DATA_ROW_COUNT, scopedPersonnel.length + EXTRA_DROPDOWN_BUFFER_ROWS);
    syncPrimaryEndRow(totalRows);

    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên', key: 'ma_giang_vien', width: 16, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 30, isYellow: true, align: 'left' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 28, isYellow: true, align: 'left' },
      { header: 'Số ngày công tác (*)', key: 'so_ngay_cong_tac', width: 20, isYellow: true, align: 'center', editable: true },
      ...EXPLANATION_COLUMNS,
      { header: 'Ghi chú', key: 'ghi_chu', width: 34, align: 'left', editable: true },
    ];

    const rows = Array.from({ length: totalRows }, (_, idx) => {
      const rowNum = 10 + idx;
      const staff = idx < scopedPersonnel.length ? scopedPersonnel[idx] : undefined;
      return [
        makeSttCell(rowNum, staff ? idx + 1 : undefined),
        staff ? staff.maNhanSu : '',
        makeNameCell(rowNum, staff?.hoTen),
        makeUnitCell(rowNum, staff?.donVi),
        staff ? 0 : '', // Chỉ điền mặc định 0 cho dòng có dữ liệu; dòng trống để trống
        '',
        '',
        '',
        '',
      ];
    });

    const ws = createStyledWorksheet(
      `MẪU IMPORT CÔNG TÁC TUYỂN SINH & HƯỚNG NGHIỆP (${periodLabel.toUpperCase()})`,
      columns,
      rows,
      undefined,
      {
        subTitle: `${periodLabel} | ${scopeLabel}: ${scopedPersonnel.length} GV điền sẵn — Chỉ nhập Số ngày công tác (Mặc định mã CTTS: ${cttsRate} giờ/ngày; dòng trống tự bỏ qua)`,
        unitName: 'PHÒNG TUYỂN SINH & TRUYỀN THÔNG',
        groupByColIndex: 1,
      }
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Mau_Tuyen_Sinh');
    buildDutyLookupSheet(
      wb,
      tsDuties,
      'DanhMuc_MaCV_TuyenSinh',
      'BẢNG TRA CỨU ĐỊNH MỨC CÔNG TÁC TUYỂN SINH',
      'PHÒNG TUYỂN SINH & TRUYỀN THÔNG'
    );
    buildPersonnelLookupSheet(wb, personnel);
    outputFileName = 'Mau_Tuyen_Sinh_Truyen_Thong_TDU_2026_2027.xlsx';
  } else if (dept === 'cong_tac_khac') {
    // 6. KHOA QUẢN LÝ (bao gồm Đồ án, Thực tập, PTN, ĐBCL & Cố vấn học tập CVHT; loại trừ Khảo thí & Tuyển sinh)
    const khoaDuties = allDuties.filter(
      (d) => d.donViQuanLy !== 'khao_thi' && d.donViQuanLy !== 'tuyen_sinh'
    );
    const dutyCatalogRef = `DanhMuc_TraCuu_MaCV!$B$10:$F$${9 + Math.max(1, khoaDuties.length)}`;
    const totalRows = Math.max(TEMPLATE_DATA_ROW_COUNT, scopedPersonnel.length + EXTRA_DROPDOWN_BUFFER_ROWS);
    const dynamicEndRow = syncPrimaryEndRow(totalRows);
    const courseProjectCodes = Array.from(
      new Set([
        'DAC1',
        'DAC2',
        ...khoaDuties
          .filter((d) => d.kieuTinh === 'CREDIT_MULTIPLIER')
          .map((d) => String(d.maCV || '').trim().toUpperCase()),
      ])
    ).filter(Boolean);
    const courseOrExpr = courseProjectCodes.map((c) => `F10="${c}"`).join(',');
    const courseAndNotExpr = courseProjectCodes.map((c) => `F10<>"${c}"`).join(',');

    validations.push(
      {
        sheetIndex: 1,
        sqref: `F10:F${dynamicEndRow}`,
        formula1: '=DS_DanhMuc_TraCuu_MaCV',
        promptTitle: 'Chọn Mã công việc Khoa quản lý',
        prompt: 'Chọn Mã CV Khoa/PTN hoặc CVHT; Tên nhiệm vụ, Định mức & Số tiết QC tự động tính.',
      },
      {
        sheetIndex: 1,
        type: 'custom',
        sqref: `H10:H${dynamicEndRow}`,
        formula1: '=AND(F10<>"",ISNUMBER(H10),H10>=0)',
        allowBlank: true,
        errorStyle: 'stop',
        promptTitle: 'Số lượng / Sĩ số SV (*)',
        prompt: 'Chọn Mã công việc ở cột F trước, sau đó nhập Số lượng hoặc Sĩ số SV (>= 0).',
        errorTitle: 'Chưa thể nhập Số lượng / Sĩ số',
        error: 'Vui lòng chọn Mã công việc ở cột F trước và nhập số không âm (>= 0)!',
      },
      {
        sheetIndex: 1,
        type: 'custom',
        sqref: `I10:I${dynamicEndRow}`,
        formula1: `=AND(OR(${courseOrExpr}),ISNUMBER(I10),I10>0)`,
        allowBlank: true,
        errorStyle: 'stop',
        promptTitle: 'Số TC (Chỉ áp dụng ĐAMH)',
        prompt: `Chỉ nhập Số TC (> 0) khi Mã CV là ${courseProjectCodes.join(', ')} (Đồ án môn học).`,
        errorTitle: 'Ô Số TC đã bị khóa',
        error: `Số TC chỉ áp dụng cho Đồ án môn học (${courseProjectCodes.join(', ')}). Vui lòng để trống ô này ở các mã công việc khác!`,
      },
      {
        sheetIndex: 1,
        type: 'custom',
        sqref: `J10:J${dynamicEndRow}`,
        formula1: '=F10="CVHT"',
        allowBlank: true,
        errorStyle: 'stop',
        promptTitle: 'Lớp phụ trách (Chỉ áp dụng CVHT)',
        prompt: 'Chỉ nhập Tên lớp sinh viên khi Mã CV là CVHT (VD: ĐHCNTT24A).',
        errorTitle: 'Ô Lớp CVHT đã bị khóa',
        error: 'Lớp phụ trách CVHT chỉ áp dụng khi Mã công việc là CVHT!',
      },
      {
        sheetIndex: 1,
        sqref: `K10:K${dynamicEndRow}`,
        formula1: '=IF(F10="CVHT",DanhMuc_TraCuu_MaCV!$J$10:$J$11,DanhMuc_TraCuu_MaCV!$L$10:$L$10)',
        allowBlank: true,
        errorStyle: 'stop',
        promptTitle: 'Xếp loại CVHT (A/B)',
        prompt: 'Chỉ chọn A hoặc B khi Mã CV là CVHT (bị khóa với các mã khác).',
        errorTitle: 'Ô Xếp loại CVHT đã bị khóa',
        error: 'Xếp loại CVHT (A hoặc B) chỉ áp dụng khi Mã công việc là CVHT!',
      },
      {
        sheetIndex: 1,
        sqref: `L10:L${dynamicEndRow}`,
        formula1: '=IF(F10="CVHT",DanhMuc_TraCuu_MaCV!$K$10:$K$12,DanhMuc_TraCuu_MaCV!$L$10:$L$10)',
        allowBlank: true,
        errorStyle: 'stop',
        promptTitle: 'Số học kỳ CVHT (1-3)',
        prompt: 'Chỉ chọn 1, 2 hoặc 3 khi Mã CV là CVHT (bị khóa với các mã khác).',
        errorTitle: 'Ô Số học kỳ CVHT đã bị khóa',
        error: 'Số học kỳ (1, 2 hoặc 3) chỉ áp dụng khi Mã công việc là CVHT!',
      }
    );

    conditionalFormats.push(
      {
        sheetIndex: 1,
        sqref: `H10:H${dynamicEndRow}`,
        formula: 'F10<>""',
        style: 'active_yellow',
        priority: 1,
      },
      {
        sheetIndex: 1,
        sqref: `H10:H${dynamicEndRow}`,
        formula: 'F10=""',
        style: 'locked_gray',
        priority: 2,
      },
      {
        sheetIndex: 1,
        sqref: `I10:I${dynamicEndRow}`,
        formula: `OR(${courseOrExpr})`,
        style: 'active_yellow',
        priority: 3,
      },
      {
        sheetIndex: 1,
        sqref: `I10:I${dynamicEndRow}`,
        formula: `AND(${courseAndNotExpr})`,
        style: 'locked_gray',
        priority: 4,
      },
      {
        sheetIndex: 1,
        sqref: `J10:L${dynamicEndRow}`,
        formula: 'F10="CVHT"',
        style: 'active_yellow',
        priority: 5,
      },
      {
        sheetIndex: 1,
        sqref: `J10:L${dynamicEndRow}`,
        formula: 'F10<>"CVHT"',
        style: 'locked_gray',
        priority: 6,
      }
    );

    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên', key: 'ma_giang_vien', width: 15, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Mã công việc (*)', key: 'ma_cv', width: 16, isYellow: true, align: 'center', editable: true },
      { header: 'Tên nhiệm vụ / Công tác (*)', key: 'ten_nhiem_vu', width: 40, isYellow: true, align: 'left' },
      { header: 'Số lượng / Sĩ số SV (*)', key: 'so_luong', width: 20, isYellow: true, align: 'center', editable: true },
      { header: 'Số TC (ĐAMH)', key: 'so_tin_chi', width: 14, align: 'center', editable: true },
      { header: 'Lớp phụ trách CVHT', key: 'lop_phu_trach_cvht', width: 20, align: 'center', editable: true },
      { header: 'Xếp loại CVHT (A/B)', key: 'xep_loai', width: 18, align: 'center', editable: true },
      { header: 'Số học kỳ (1-3)', key: 'so_hk', width: 15, align: 'center', editable: true },
      { header: 'Đơn vị tính / Định mức', key: 'dieu_kien', width: 24, align: 'center' },
      { header: 'Số tiết QC quy đổi (*)', key: 'so_tiet_qc_quy_doi', width: 20, isYellow: true, align: 'right' },
      ...EXPLANATION_COLUMNS,
      { header: 'Ghi chú', key: 'ghi_chu', width: 30, align: 'left', editable: true },
    ];

    const rows = Array.from({ length: totalRows }, (_, idx) => {
      const rowNum = 10 + idx;
      const sp = idx < scopedPersonnel.length ? scopedPersonnel[idx] : undefined;
      const rowCourseOrExpr = courseProjectCodes.map((c) => `F${rowNum}="${c}"`).join(',');
      const cvhtRowExpr = `ROUND(IF(UPPER(K${rowNum})="A",IF(H${rowNum}<=50,30,IF(H${rowNum}<=80,35,IF(H${rowNum}<=110,40,45))),IF(H${rowNum}<=50,20,IF(H${rowNum}<=80,25,IF(H${rowNum}<=110,30,35))))*IF(L${rowNum}="",1,L${rowNum})/3,2)`;
      const qcFormula = `IF(OR(F${rowNum}="",H${rowNum}="",H${rowNum}=0),"",IF(F${rowNum}="CVHT",IF(K${rowNum}="","",${cvhtRowExpr}),IF(OR(${rowCourseOrExpr}),ROUND(H${rowNum}*IF(I${rowNum}="",1,I${rowNum})*IFERROR(VLOOKUP(F${rowNum},${dutyCatalogRef},5,FALSE),0),2),ROUND(H${rowNum}*IFERROR(VLOOKUP(F${rowNum},${dutyCatalogRef},5,FALSE),0),2))))`;
      return [
        makeSttCell(rowNum, sp ? idx + 1 : undefined),
        sp ? sp.maNhanSu : '',
        makeNameCell(rowNum, sp?.hoTen),
        makeDegreeCell(rowNum, sp?.hocVi),
        makeUnitCell(rowNum, sp?.donVi),
        '', // Chọn Mã CV theo thực tế phát sinh (chèn thêm dòng nếu 1 GV có nhiều công việc)
        buildFormulaCell(`IFERROR(VLOOKUP(F${rowNum},${dutyCatalogRef},2,FALSE),"")`),
        sp ? 0 : '',
        '',
        '',
        '',
        '',
        buildFormulaCell(`IFERROR(VLOOKUP(F${rowNum},${dutyCatalogRef},4,FALSE),"")`),
        buildFormulaCell(qcFormula),
        '',
        '',
        '',
        '',
      ];
    });

    const ws = createStyledWorksheet(
      `MẪU THÊM CÔNG TÁC KHOA QUẢN LÝ & CỐ VẤN HỌC TẬP (${periodLabel.toUpperCase()})`,
      columns,
      rows,
      undefined,
      {
        subTitle: `${periodLabel} | ${scopeLabel}: Đã điền sẵn ${scopedPersonnel.length} GV — Chọn Mã CV + nhập Số lượng/Sĩ số (hỗ trợ cả Đồ án DAC1/DAC2 & Cố vấn học tập CVHT)`,
        unitName: 'KHOA CHUYÊN MÔN / QUẢN LÝ ĐÀO TẠO',
        groupByColIndex: 1,
      }
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Mau_Kekhai_Cong_Tac_Khac');
    buildDutyLookupSheet(
      wb,
      khoaDuties,
      'DanhMuc_TraCuu_MaCV',
      'BẢNG TRA CỨU MÃ CÔNG VIỆC KHOA QUẢN LÝ & CVHT - TRƯỜNG ĐH TÂY ĐÔ',
      'KHOA CHUYÊN MÔN'
    );
    // Bổ sung danh sách lựa chọn CVHT (A/B, 1-3) & ô trống khóa nhập trên sheet DanhMuc_TraCuu_MaCV
    const dmWs = wb.Sheets['DanhMuc_TraCuu_MaCV'];
    if (dmWs) {
      dmWs['J9'] = { t: 's', v: 'Xếp loại CVHT' };
      dmWs['J10'] = { t: 's', v: 'A' };
      dmWs['J11'] = { t: 's', v: 'B' };
      dmWs['K9'] = { t: 's', v: 'Số học kỳ CVHT' };
      dmWs['K10'] = { t: 'n', v: 1 };
      dmWs['K11'] = { t: 'n', v: 2 };
      dmWs['K12'] = { t: 'n', v: 3 };
      const curRange = XLSX.utils.decode_range(dmWs['!ref'] || 'A1:H30');
      curRange.e.c = Math.max(curRange.e.c, 11); // Cột L (index 11)
      curRange.e.r = Math.max(curRange.e.r, 11); // Hàng 12 (index 11)
      dmWs['!ref'] = XLSX.utils.encode_range(curRange);
    }
    buildPersonnelLookupSheet(wb, personnel);
    outputFileName = 'Mau_Cong_Tac_Khac_TDU_2026_2027.xlsx';
  } else {
    // 7. DEFAULT: PHÒNG ĐÀO TẠO - THANH TOÁN GIỜ GIẢNG
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên', key: 'ma_giang_vien', width: 15, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Môn giảng dạy (*)', key: 'mon_giang_day', width: 40, isYellow: true, align: 'left', editable: true },
      { header: 'Lớp học phần (*)', key: 'ma_lop_hoc_phan', width: 18, isYellow: true, align: 'center', editable: true },
      { header: 'Số SV', key: 'so_sinh_vien', width: 10, align: 'center', editable: true },
      { header: 'Số nhóm', key: 'so_nhom', width: 10, align: 'center', editable: true },
      { header: 'Số giờ MH', key: 'so_gio_mon_hoc', width: 14, align: 'center', editable: true },
      { header: 'Số giờ thực giảng (*)', key: 'so_gio_thuc_giang', width: 20, isYellow: true, align: 'center', editable: true },
      { header: 'Hệ số lớp', key: 'he_so_lop', width: 12, align: 'center', editable: true },
      { header: 'Hệ số TC', key: 'he_so_tin_chi', width: 12, align: 'center', editable: true },
      { header: 'Phân loại giảng dạy', key: 'phan_loai_giang_day', width: 22, align: 'center', editable: true },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 28, isYellow: true, align: 'left' },
      { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center', editable: true },
      { header: 'Ngân hàng', key: 'ngan_hang', width: 24, align: 'left', editable: true },
      { header: 'Đợt thanh toán', key: 'dot_thanh_toan', width: 22, align: 'center' },
      ...EXPLANATION_COLUMNS,
      { header: 'Ghi chú', key: 'ghi_chu', width: 32, align: 'left', editable: true },
    ];

    const sampleStaff = pickSamplePersonnel(personnel, ['TDU00128', 'TDU00128', 'TDU00089', 'TDU00318', 'TDU00215']);
    const sampleSpecs = [
      { mon: 'Phát triển Hệ thống Thông tin Doanh nghiệp', lop: 'CNTT14A', sv: 65, nhom: 1, gmh: 45, tg: 30, hsl: 1.25, hstc: 1.0, loai: 'Lý thuyết', stk: '102874639912', bank: 'VietinBank CN Cần Thơ', note: 'Giảng dạy lý thuyết chính khóa' },
      { mon: 'Phát triển Hệ thống Thông tin Doanh nghiệp (Lab)', lop: 'CNTT14A_LAB', sv: 65, nhom: 2, gmh: 30, tg: 30, hsl: 1.35, hstc: 1.1, loai: 'Thực hành', stk: '102874639912', bank: 'VietinBank CN Cần Thơ', note: 'Thực hành phòng máy 2 nhóm' },
      { mon: 'Dược lý học đại cương', lop: 'DUOC12A', sv: 80, nhom: 1, gmh: 60, tg: 45, hsl: 1.30, hstc: 1.0, loai: 'Lý thuyết', stk: '101994827110', bank: 'Vietcombank CN Cần Thơ', note: 'Giảng dạy chính khóa' },
      { mon: 'Quản trị Chiến lược Doanh nghiệp', lop: 'QTKD15B', sv: 55, nhom: 1, gmh: 45, tg: 45, hsl: 1.15, hstc: 1.0, loai: 'Lý thuyết', stk: '190334812903', bank: 'Techcombank CN Cần Thơ', note: 'Giảng dạy chính khóa' },
      { mon: 'Lập trình Ứng dụng Di động Flutter', lop: 'CNTT15A', sv: 50, nhom: 1, gmh: 45, tg: 45, hsl: 1.15, hstc: 1.0, loai: 'Lý thuyết', stk: '103847291048', bank: 'BIDV CN Tây Đô', note: 'Giảng dạy chính khóa' },
    ];

    const rows = buildRows((rowNum, idx) => {
      const s = idx < sampleSpecs.length ? sampleSpecs[idx] : undefined;
      const sp = s ? sampleStaff[idx] : undefined;
      return [
        makeSttCell(rowNum, s ? idx + 1 : undefined),
        sp ? sp.maNhanSu : '',
        makeNameCell(rowNum, sp?.hoTen),
        s ? s.mon : '',
        s ? s.lop : '',
        s ? s.sv : 0,
        s ? s.nhom : 0,
        s ? s.gmh : 0,
        s ? s.tg : 0,
        s ? s.hsl : '',
        s ? s.hstc : '',
        s ? s.loai : '',
        makeDegreeCell(rowNum, sp?.hocVi),
        makeUnitCell(rowNum, sp?.donVi),
        s ? s.stk : '',
        s ? s.bank : '',
        buildFormulaCell(`IF(B${rowNum}="","","${safePeriodFormulaStr}")`, s ? periodLabel : undefined),
        '',
        '',
        '',
        s ? s.note : '',
      ];
    });

    const ws = createStyledWorksheet(
      `MẪU THÊM KHỐI LƯỢNG GIẢNG DẠY & THÙ LAO (${periodLabel.toUpperCase()})`,
      columns,
      rows
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Mau_Thanh_Toan_Gio_Giang');
    buildPersonnelLookupSheet(wb, personnel);
    outputFileName = 'Mau_Thanh_Toan_Gio_Giang_TDU_2026_2027.xlsx';
  }

  return {
    fileName: outputFileName,
    bytes: workbookToXlsxBytes(wb, validations, conditionalFormats),
  };
};

export interface JobDutyTemplateModel {
  fileName: string;
  sheetName: string;
  title: string;
  subTitle: string;
  unitName: string;
  scopeLabel: string;
  columns: TemplateColumn[];
  previewRows: (string | number)[][];
  buildBytes: () => Uint8Array;
}

/**
 * Xây dựng cấu trúc bảng & file Excel mẫu chuyên biệt cho từng Mã công việc (1 công việc = 1 mẫu riêng).
 */
export const buildJobDutyTemplateModel = (
  duty: JobDutyItem,
  currentPeriodName: string = 'Học kỳ 1 2026-2027',
  liveData?: TemplateLiveData
): JobDutyTemplateModel => {
  const periodLabel = currentPeriodName || 'Học kỳ 1 2026-2027';
  const personnel = resolvePersonnelList(liveData?.personnelList);
  const { scoped: scopedPersonnel, scopeLabel } = filterPersonnelByFaculty(
    personnel,
    liveData?.targetFaculty
  );

  const code = String(duty.maCV || '').trim().toUpperCase();
  const isAdmission = code === 'CTTS' || duty.donViQuanLy === 'tuyen_sinh';
  const isExam = duty.donViQuanLy === 'khao_thi';
  const isCvht = code === 'CVHT' || duty.kieuTinh === 'CVHT_FORMULA';
  const isCredit = !isCvht && (duty.kieuTinh === 'CREDIT_MULTIPLIER' || code === 'DAC1' || code === 'DAC2');

  const hocKyFallbackMatch = periodLabel.match(/(Học kỳ\s*\d+|HK\s*\d+)/i);
  const namHocFallbackMatch = periodLabel.match(/(\d{4}\s*-\s*\d{4})/);
  const periodId = liveData?.periodInfo?.id ?? 1;
  const hocKyStr = (liveData?.periodInfo?.hocKy || (hocKyFallbackMatch ? hocKyFallbackMatch[1].trim() : 'Học kỳ 1')).trim();
  const namHocStr = (
    liveData?.periodInfo?.namHoc ||
    (namHocFallbackMatch ? namHocFallbackMatch[1].replace(/\s*-\s*/, ' - ').trim() : '2026 - 2027')
  ).trim();
  const escFormula = (val: string) => val.replace(/"/g, '""');

  const fileName = isAdmission
    ? 'Mau_Import_CTTS_Tuyen_Sinh_TDU_2026_2027.xlsx'
    : `Mau_Import_${code}_TDU_2026_2027.xlsx`;

  const unitName = isAdmission
    ? 'PHÒNG TUYỂN SINH & TRUYỀN THÔNG'
    : isExam
      ? 'TRUNG TÂM KHẢO THÍ & ĐBCL'
      : isCvht
        ? 'KHOA CHUYÊN MÔN / PHÒNG CTCT-QLSV'
        : 'KHOA CHUYÊN MÔN / QUẢN LÝ ĐÀO TẠO';
  const sheetName = isAdmission ? 'Mau_Tuyen_Sinh' : `Mau_${code}`.slice(0, 31);
  const title = `MẪU IMPORT ${duty.tenCV.toUpperCase()} (${code}) — ${periodLabel.toUpperCase()}`;
  let subTitle = `${periodLabel} | ${scopeLabel}: ${scopedPersonnel.length} GV điền sẵn — Nhập Số lượng (người import nhập)`;

  const baseColumns: TemplateColumn[] = [
    { header: 'STT', key: 'stt', width: 6, align: 'center' },
    { header: 'Id kỳ', key: 'id_ky', width: 8, align: 'center' },
    { header: 'Mã GV', key: 'ma_giang_vien', width: 15, align: 'center' },
    { header: 'Họ và tên giảng viên', key: 'ho_va_ten', width: 28, align: 'left' },
    { header: 'Học kỳ', key: 'hoc_ky', width: 12, align: 'center' },
    { header: 'Năm học', key: 'nam_hoc', width: 14, align: 'center' },
    { header: 'Đơn vị công tác', key: 'don_vi', width: 30, align: 'left' },
    { header: 'Mã CV', key: 'ma_cv', width: 12, align: 'center' },
    { header: 'Tên công việc quy đổi', key: 'ten_cv', width: 42, align: 'left' },
  ];

  let extraColumns: TemplateColumn[] = [];
  if (isCvht) {
    subTitle = `${periodLabel} · ${scopeLabel}: ${scopedPersonnel.length} GV (tối đa 3 lớp/GV)`;
    extraColumns = [
      { header: 'Tên lớp (*)', key: 'lop_phu_trach_cvht', width: 20, isYellow: true, align: 'center', editable: true },
      { header: 'Xếp loại (*)', key: 'xep_loai', width: 16, isYellow: true, align: 'center', editable: true },
      { header: 'Sĩ số lớp (*)', key: 'so_sinh_vien', width: 15, isYellow: true, align: 'center', editable: true },
      { header: 'Số học kỳ (*)', key: 'so_hk', width: 16, isYellow: true, align: 'center', editable: true },
      ...EXPLANATION_COLUMNS,
      { header: 'Ghi chú', key: 'ghi_chu', width: 28, isOptionalInput: true, align: 'left', editable: true },
    ];
  } else if (isCredit) {
    subTitle = `${periodLabel} · ${scopeLabel}: ${scopedPersonnel.length} GV`;
    extraColumns = [
      { header: 'Số lượng (*)', key: 'so_luong', width: 15, isYellow: true, align: 'center', editable: true },
      { header: 'Số TC (*)', key: 'so_tin_chi', width: 13, isYellow: true, align: 'center', editable: true },
      ...EXPLANATION_COLUMNS,
      { header: 'Ghi chú', key: 'ghi_chu', width: 28, isOptionalInput: true, align: 'left', editable: true },
    ];
  } else {
    subTitle = `${periodLabel} · ${scopeLabel}: ${scopedPersonnel.length} GV`;
    extraColumns = [
      { header: 'Số lượng (*)', key: 'so_luong', width: 15, isYellow: true, align: 'center', editable: true },
      ...EXPLANATION_COLUMNS,
      { header: 'Ghi chú', key: 'ghi_chu', width: 28, isOptionalInput: true, align: 'left', editable: true },
    ];
  }

  const columns: TemplateColumn[] = [...baseColumns, ...extraColumns];

  const previewRows: (string | number)[][] = isCvht
    ? scopedPersonnel.slice(0, 3).flatMap((staff, sIdx) =>
        [0, 1, 2].map((slot) => [
          sIdx * 3 + slot + 1,
          periodId,
          staff.maNhanSu,
          staff.hoTen,
          hocKyStr,
          namHocStr,
          staff.donVi,
          code,
          duty.tenCV,
          '',
          '',
          0,
          '',
          '',
          '',
          '',
          '',
        ])
      )
    : scopedPersonnel.slice(0, 8).map((staff, idx) => {
        const baseVals: (string | number)[] = [
          idx + 1,
          periodId,
          staff.maNhanSu,
          staff.hoTen,
          hocKyStr,
          namHocStr,
          staff.donVi,
          code,
          duty.tenCV,
        ];
        if (isCredit) {
          return [...baseVals, 0, 0, '', '', '', ''];
        }
        return [...baseVals, 0, '', '', '', ''];
      });

  const buildBytes = (): Uint8Array => {
    const wb = XLSX.utils.book_new();
    const rowPersonnel = isCvht
      ? scopedPersonnel.flatMap((staff) => [staff, staff, staff])
      : scopedPersonnel;
    const totalRows = rowPersonnel.length > 0 ? rowPersonnel.length : TEMPLATE_DATA_ROW_COUNT;
    const dynamicEndRow = 9 + Math.max(1, totalRows);
    const personnelSheetRef = `DanhMuc_GiangVien!$B$10:$E$${9 + Math.max(1, personnel.length)}`;
    const dutyCatalogRef = `DanhMuc_MaCV_ApDung!$B$10:$F$10`;

    const makeSttCell = (rowNum: number, cachedStt?: number) =>
      buildFormulaCell(`IF(C${rowNum}="","",ROW()-9)`, cachedStt);
    const makePeriodIdCell = (rowNum: number, cachedPeriodId?: number) =>
      buildFormulaCell(`IF(C${rowNum}="","",${periodId})`, cachedPeriodId);
    const makeNameCell = (rowNum: number, cachedName?: string) =>
      buildFormulaCell(`IFERROR(VLOOKUP(C${rowNum},${personnelSheetRef},2,FALSE),"")`, cachedName);
    const makeHocKyCell = (rowNum: number, cachedHocKy?: string) =>
      buildFormulaCell(`IF(C${rowNum}="","","${escFormula(hocKyStr)}")`, cachedHocKy);
    const makeNamHocCell = (rowNum: number, cachedNamHoc?: string) =>
      buildFormulaCell(`IF(C${rowNum}="","","${escFormula(namHocStr)}")`, cachedNamHoc);
    const makeUnitCell = (rowNum: number, cachedUnit?: string) =>
      buildFormulaCell(`IFERROR(VLOOKUP(C${rowNum},${personnelSheetRef},4,FALSE),"")`, cachedUnit);
    const makeDutyNameCell = (rowNum: number, cachedDutyName?: string) =>
      buildFormulaCell(`IFERROR(VLOOKUP(H${rowNum},${dutyCatalogRef},2,FALSE),"")`, cachedDutyName);

    const validations: SheetDataValidation[] = [];

    if (isCvht) {
      validations.push(
        {
          sheetIndex: 1,
          sqref: `K10:K${dynamicEndRow}`,
          formula1: '"A,B"',
          promptTitle: 'Xếp loại Cố vấn (A/B)',
          prompt: 'Chọn A hoặc B.',
        },
        {
          sheetIndex: 1,
          type: 'custom',
          sqref: `L10:L${dynamicEndRow}`,
          formula1: '=AND(ISNUMBER(L10),L10>=0)',
          allowBlank: true,
          errorStyle: 'stop',
          promptTitle: 'Sĩ số lớp (*)',
          prompt: 'Nhập sĩ số sinh viên của lớp (>= 0; mặc định 0 nếu không có).',
          errorTitle: 'Sĩ số không hợp lệ',
          error: 'Sĩ số lớp phải là số không âm (>= 0)!',
        },
        {
          sheetIndex: 1,
          sqref: `M10:M${dynamicEndRow}`,
          formula1: '"1,2,3"',
          promptTitle: 'Số học kỳ cố vấn (1-3)',
          prompt: 'Chọn số học kỳ cố vấn (1, 2 hoặc 3).',
        }
      );
    } else if (isCredit) {
      validations.push(
        {
          sheetIndex: 1,
          type: 'custom',
          sqref: `J10:J${dynamicEndRow}`,
          formula1: '=AND(ISNUMBER(J10),J10>=0)',
          allowBlank: true,
          errorStyle: 'stop',
          promptTitle: 'Số lượng (*)',
          prompt: 'Nhập số lượng đồ án / sinh viên (>= 0; mặc định 0 nếu không có).',
          errorTitle: 'Số lượng không hợp lệ',
          error: 'Số lượng phải là số không âm (>= 0)!',
        },
        {
          sheetIndex: 1,
          type: 'custom',
          sqref: `K10:K${dynamicEndRow}`,
          formula1: '=AND(ISNUMBER(K10),K10>=0)',
          allowBlank: true,
          errorStyle: 'stop',
          promptTitle: 'Số TC (*)',
          prompt: 'Nhập số tín chỉ >= 0 (VD: 2 hoặc 3).',
          errorTitle: 'Số tín chỉ không hợp lệ',
          error: 'Số TC phải là số không âm (>= 0)!',
        }
      );
    } else {
      validations.push({
        sheetIndex: 1,
        type: 'custom',
        sqref: `J10:J${dynamicEndRow}`,
        formula1: '=AND(ISNUMBER(J10),J10>=0)',
        allowBlank: true,
        errorStyle: 'stop',
        promptTitle: 'Số lượng (*)',
        prompt: 'Nhập số lượng >= 0 (mặc định 0 nếu không có).',
        errorTitle: 'Số lượng không hợp lệ',
        error: 'Số lượng phải là số không âm (>= 0)!',
      });
    }

    const rows = Array.from({ length: totalRows }, (_, idx) => {
      const rowNum = 10 + idx;
      const staff = idx < rowPersonnel.length ? rowPersonnel[idx] : undefined;
      const baseCells = [
        makeSttCell(rowNum, staff ? idx + 1 : undefined),
        makePeriodIdCell(rowNum, staff ? periodId : undefined),
        staff ? staff.maNhanSu : '',
        makeNameCell(rowNum, staff?.hoTen),
        makeHocKyCell(rowNum, staff ? hocKyStr : undefined),
        makeNamHocCell(rowNum, staff ? namHocStr : undefined),
        makeUnitCell(rowNum, staff?.donVi),
        buildFormulaCell(`IF(C${rowNum}="","","${escFormula(code)}")`, staff ? code : undefined),
        makeDutyNameCell(rowNum, staff ? duty.tenCV : undefined),
      ];
      if (isCvht) {
        return [...baseCells, '', '', staff ? 0 : '', '', '', '', '', ''];
      }
      if (isCredit) {
        return [...baseCells, staff ? 0 : '', staff ? 0 : '', '', '', '', ''];
      }
      return [...baseCells, staff ? 0 : '', '', '', '', ''];
    });

    const ws = createStyledWorksheet(title, columns, rows, undefined, {
      subTitle,
      guideText:
        'Hướng dẫn: Cột Mã GV cố định theo danh sách giảng viên. Chỉ nhập số liệu vào các cột nền VÀNG; cột XANH RÊU là Diễn giải & Ghi chú (dòng Số lượng = 0 tự bỏ qua khi Import).',
      unitName,
      hasSignatures: false,
      groupByColIndex: 2,
      freezeTopRow: 9,
      freezeLeftCols: 4,
    });
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    buildDutyLookupSheet(wb, [duty], 'DanhMuc_MaCV_ApDung', `ĐỊNH MỨC CÔNG VIỆC ${code}`, unitName);
    buildPersonnelLookupSheet(wb, personnel);
    return workbookToXlsxBytes(wb, validations, []);
  };

  return {
    fileName,
    sheetName,
    title,
    subTitle,
    unitName,
    scopeLabel,
    columns,
    previewRows,
    buildBytes,
  };
};

export const fetchLiveTemplateData = async (
  targetFaculty?: string,
  periodName?: string
): Promise<TemplateLiveData> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  const liveData: TemplateLiveData = { targetFaculty };

  try {
    const [usersRes, dutiesRes, periodsRes] = await Promise.allSettled([
      fetch('/api/users', { signal: controller.signal }).then((r) => r.json()),
      fetch('/api/job-duties', { signal: controller.signal }).then((r) => r.json()),
      fetch('/api/other-duties/periods', { signal: controller.signal }).then((r) => r.json()),
    ]);

    if (usersRes.status === 'fulfilled' && usersRes.value?.success && Array.isArray(usersRes.value.data)) {
      const mappedUsers: TemplatePersonnelItem[] = usersRes.value.data
        .filter((u: any) => u?.maNhanSu && u?.hoTen)
        .map((u: any) => ({
          maNhanSu: String(u.maNhanSu).trim(),
          hoTen: stripAcademicTitle(String(u.hoTen)),
          hocVi: normalizeShortDegree(u.hocHam, u.hocVi),
          donVi: String(u.donVi || '').trim() || 'Trường ĐH Tây Đô',
        }));
      if (mappedUsers.length > 0) {
        liveData.personnelList = mappedUsers;
      }
    }

    if (dutiesRes.status === 'fulfilled' && dutiesRes.value?.success && Array.isArray(dutiesRes.value.data)) {
      if (dutiesRes.value.data.length > 0) {
        liveData.jobDuties = dutiesRes.value.data;
      }
    }

    if (periodsRes.status === 'fulfilled' && periodsRes.value?.success && Array.isArray(periodsRes.value.data) && periodsRes.value.data.length > 0) {
      const periods = periodsRes.value.data;
      const normPeriod = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
      const targetNorm = periodName ? normPeriod(periodName) : '';
      const matched =
        (targetNorm
          ? periods.find((p: any) => {
              const label1 = normPeriod(String(p.ten_dot || ''));
              const label2 = normPeriod(`${p.hoc_ky || ''} ${p.nam_hoc || ''}`);
              return label1 === targetNorm || label2 === targetNorm || label1.includes(targetNorm) || targetNorm.includes(label2);
            })
          : undefined) ||
        periods.find((p: any) => String(p.trang_thai || '').toUpperCase() === 'DANG_MO') ||
        periods[0];
      if (matched) {
        liveData.periodInfo = {
          id: Number(matched.id) || 1,
          hocKy: String(matched.hoc_ky || 'Học kỳ 1').trim(),
          namHoc: String(matched.nam_hoc || '2026 - 2027').trim(),
        };
      }
    }
  } catch {
    // Fallback tự động về TDU_PERSONNEL_DIRECTORY & INITIAL_JOB_DUTIES
  } finally {
    clearTimeout(timer);
  }

  return liveData;
};

export const downloadJobDutyExcelTemplateLive = async (
  duty: JobDutyItem,
  currentPeriodName: string = 'Học kỳ 1 2026-2027',
  targetFaculty?: string
) => {
  const liveData = await fetchLiveTemplateData(targetFaculty, currentPeriodName);
  const model = buildJobDutyTemplateModel(duty, currentPeriodName, liveData);
  saveXlsxBytesToFile(model.buildBytes(), model.fileName);
};

export const generateDepartmentExcelTemplate = (
  dept: DepartmentUnit,
  currentPeriodName: string = 'Học kỳ 1 2026-2027',
  nckhTab?: 'all' | 'bai_bao' | 'seminar' | 'de_tai',
  liveData?: TemplateLiveData
) => {
  const { fileName, bytes } = buildDepartmentExcelTemplateBytes(dept, currentPeriodName, nckhTab, liveData);
  saveXlsxBytesToFile(bytes, fileName);
};

/**
 * Tải mẫu Excel động lấy trực tiếp danh sách người dùng (/api/users) và danh mục Mã CV (/api/job-duties) từ MySQL.
 * Tự động fallback về danh bạ chuẩn TDU nếu API chưa chạy.
 */
export const downloadDepartmentExcelTemplateLive = async (
  dept: DepartmentUnit,
  currentPeriodName: string = 'Học kỳ 1 2026-2027',
  nckhTab?: 'all' | 'bai_bao' | 'seminar' | 'de_tai',
  targetFaculty?: string
) => {
  const liveData = await fetchLiveTemplateData(targetFaculty);
  generateDepartmentExcelTemplate(dept, currentPeriodName, nckhTab, liveData);
};

/**
 * XUẤT FILE EXCEL DỮ LIỆU THỰC TẾ THEO ĐÚNG BIỂU MẪU CHUẨN TDU:
 * - Font chữ Times New Roman đồng nhất
 * - Hàng 2: Tiêu đề In hoa, In đậm, merge toàn bộ cột
 * - Hàng 4: Tiêu đề tiếng Việt, viền mỏng đen, nền màu vàng nhạt/trắng
 * - Hàng 5: Mã trường hệ thống in thẳng
 * - Hàng 6+: Dữ liệu thực tế được định dạng số / tiền tệ / căn lề chuẩn mực
 * - Hàng cuối: Dòng TỔNG CỘNG kế toán (viền dưới đôi, in đậm, tổng QC, tổng thù lao, thuế, thực nhận)
 */
export const exportDepartmentDataExcel = (
  dept: DepartmentUnit,
  rawRecords: TeachingRecord[],
  currentPeriodName: string = 'Học kỳ 1 2026-2027'
) => {
  const periodLabel = currentPeriodName || 'Học kỳ 1 2026-2027';
  const records = Array.isArray(rawRecords) ? rawRecords : [];
  const wb = XLSX.utils.book_new();

  if (dept === 'khao_thi') {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 15, isYellow: true, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Ngày sinh', key: 'ngay_sinh', width: 14, align: 'center' },
      { header: 'Số CCCD (*)', key: 'so_cccd', width: 18, isYellow: true, align: 'center' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Tên học phần thi (*)', key: 'ten_hoc_phan_thi', width: 38, isYellow: true, align: 'left' },
      { header: 'Số ca coi thi', key: 'so_ca_coi_thi', width: 14, align: 'center' },
      { header: 'Số bài chấm thi', key: 'so_bai_cham_thi', width: 16, align: 'center' },
      { header: 'Số đề thi ra', key: 'so_de_thi_ra', width: 14, align: 'center' },
      { header: 'Tổng tiết QC (*)', key: 'tong_tiet_qc', width: 18, isYellow: true, align: 'right' },
      { header: 'Đơn giá / tiết (VNĐ)', key: 'don_gia_tiet', width: 18, align: 'right' },
      { header: 'Tổng thù lao (VNĐ) (*)', key: 'tong_thu_lao', width: 20, isYellow: true, align: 'right' },
      { header: 'Thuế TNCN 10% (VNĐ)', key: 'thue_tncn', width: 18, align: 'right' },
      { header: 'Thực nhận (VNĐ) (*)', key: 'thuc_nhan', width: 20, isYellow: true, align: 'right' },
      { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center' },
      { header: 'Ngân hàng', key: 'ngan_hang', width: 22, align: 'left' },
      { header: 'Đợt thi (*)', key: 'dot_thi', width: 22, isYellow: true, align: 'center' },
      { header: 'Ghi chú', key: 'ghi_chu', width: 30, align: 'left' },
    ];

    const dataRows = records.map((r, idx) => [
      idx + 1,
      r.maGV || '',
      stripAcademicTitle(r.hoTen || ''),
      r.ngaySinh || '—',
      r.soCCCD || '—',
      r.hocHamHocVi || '',
      r.khoaBoMon || '',
      r.tenHocPhan || r.tenCongViec || '—',
      Number(r.soLuong) || 0,
      Number(r.soTietTH) || 0,
      Number(r.soTietLT) || 0,
      Number(r.tongTietQC) || 0,
      Number(r.donGiaTiet) || 150000,
      Number(r.tongTienThuLao) || 0,
      Number(r.thueTNCN) || 0,
      Number(r.thucNhan) || 0,
      r.soTaiKhoan || '—',
      r.nganHang || '—',
      r.dotThanhToan || periodLabel,
      r.ghiChu || r.ghiChuThongTin || '',
    ]);

    const sumCoi = records.reduce((s, r) => s + (Number(r.soLuong) || 0), 0);
    const sumCham = records.reduce((s, r) => s + (Number(r.soTietTH) || 0), 0);
    const sumDe = records.reduce((s, r) => s + (Number(r.soTietLT) || 0), 0);
    const sumQC = records.reduce((s, r) => s + (Number(r.tongTietQC) || 0), 0);
    const sumThuLao = records.reduce((s, r) => s + (Number(r.tongTienThuLao) || 0), 0);
    const sumThue = records.reduce((s, r) => s + (Number(r.thueTNCN) || 0), 0);
    const sumThucNhan = records.reduce((s, r) => s + (Number(r.thucNhan) || 0), 0);

    const summaryRow = [
      `TỔNG CỘNG (${records.length} bản ghi)`,
      '', '', '', '', '', '', '',
      sumCoi, sumCham, sumDe, sumQC, '', sumThuLao, sumThue, sumThucNhan,
      '', '', '', ''
    ];

    const ws = createStyledWorksheet(
      `BẢNG KÊ CHI TIẾT THANH TOÁN THÙ LAO KHẢO THÍ & ĐBCL (${periodLabel.toUpperCase()})`,
      columns,
      dataRows.length > 0 ? dataRows : [['Chưa có bản ghi nào']],
      dataRows.length > 0 ? summaryRow : undefined
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Bang_Ke_Khao_Thi');
    saveWorkbookToFile(wb, `Bang_Ke_Chi_Tiet_Khao_Thi_Coi_Cham_Thi_TDU_2026_2027.xlsx`);
  } else if (dept === 'nckh') {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 15, isYellow: true, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Tên đề tài / Bài báo ISI / Luận văn (*)', key: 'ten_de_tai_bai_bao', width: 46, isYellow: true, align: 'left' },
      { header: 'Thể loại NCKH', key: 'the_loai_nckh', width: 26, align: 'left' },
      { header: 'Mã đề tài / Số ISSN', key: 'ma_de_tai_issn', width: 20, align: 'center' },
      { header: 'Số giờ quy đổi (*)', key: 'so_gio_quy_doi', width: 18, isYellow: true, align: 'right' },
      { header: 'Định mức NCKH', key: 'dinh_muc_nckh', width: 16, align: 'center' },
      { header: 'Mức độ hoàn thành (*)', key: 'muc_do_hoan_thanh', width: 20, isYellow: true, align: 'center' },
      { header: 'Đơn giá / tiết (VNĐ)', key: 'don_gia_tiet', width: 18, align: 'right' },
      { header: 'Tổng thù lao (VNĐ) (*)', key: 'tong_thu_lao', width: 20, isYellow: true, align: 'right' },
      { header: 'Thuế TNCN 10% (VNĐ)', key: 'thue_tncn', width: 18, align: 'right' },
      { header: 'Thực nhận (VNĐ) (*)', key: 'thuc_nhan', width: 20, isYellow: true, align: 'right' },
      { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center' },
      { header: 'Ngân hàng', key: 'ngan_hang', width: 22, align: 'left' },
      { header: 'Đợt thanh toán', key: 'dot_thanh_toan', width: 22, align: 'center' },
      { header: 'Ghi chú / Vai trò', key: 'ghi_chu_vai_tro', width: 32, align: 'left' },
    ];

    const dataRows = records.map((r, idx) => [
      idx + 1,
      r.maGV || '',
      stripAcademicTitle(r.hoTen || ''),
      r.hocHamHocVi || '',
      r.khoaBoMon || '',
      r.tenHocPhan || r.noiDungNCKH || '—',
      r.theLoaiNCKH || 'Bài báo khoa học',
      r.maLopHocPhan || '—',
      Number(r.soGioQCNCKH || r.tongTietQC) || 0,
      Number(r.dinhMucNCKH) || 150,
      r.mucDoHoanThanhNCKH === 'hoan_thanh' ? 'Hoàn thành' : 'Chưa hoàn thành',
      Number(r.donGiaTiet) || 180000,
      Number(r.tongTienThuLao) || 0,
      Number(r.thueTNCN) || 0,
      Number(r.thucNhan) || 0,
      r.soTaiKhoan || '—',
      r.nganHang || '—',
      r.dotThanhToan || periodLabel,
      r.ghiChu || 'Chủ nhiệm / Tác giả',
    ]);

    const sumQC = records.reduce((s, r) => s + (Number(r.soGioQCNCKH || r.tongTietQC) || 0), 0);
    const sumThuLao = records.reduce((s, r) => s + (Number(r.tongTienThuLao) || 0), 0);
    const sumThue = records.reduce((s, r) => s + (Number(r.thueTNCN) || 0), 0);
    const sumThucNhan = records.reduce((s, r) => s + (Number(r.thucNhan) || 0), 0);

    const summaryRow = [
      `TỔNG CỘNG (${records.length} bản ghi NCKH)`,
      '', '', '', '', '', '', '',
      sumQC, '', '', '', sumThuLao, sumThue, sumThucNhan,
      '', '', '', ''
    ];

    const ws = createStyledWorksheet(
      `BẢNG KÊ CHI TIẾT THANH TOÁN THÙ LAO NGHIÊN CỨU KHOA HỌC (${periodLabel.toUpperCase()})`,
      columns,
      dataRows.length > 0 ? dataRows : [['Chưa có bản ghi nào']],
      dataRows.length > 0 ? summaryRow : undefined
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Bang_Ke_NCKH');
    saveWorkbookToFile(wb, `Bang_Ke_Chi_Tiet_NCKH_Sau_Dai_Hoc_TDU_2026_2027.xlsx`);
  } else if (dept === 'do_an') {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 15, isYellow: true, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Nhiệm vụ / Học phần (*)', key: 'nhiem_vu_hoc_phan', width: 42, isYellow: true, align: 'left' },
      { header: 'Mã học phần / Lớp', key: 'ma_hoc_phan_lop', width: 18, align: 'center' },
      { header: 'Số sinh viên / Đề tài', key: 'so_sinh_vien', width: 18, align: 'center' },
      { header: 'Số lượt chấm / HĐ', key: 'so_luot_cham', width: 16, align: 'center' },
      { header: 'Vai trò', key: 'vai_tro', width: 20, align: 'center' },
      { header: 'Số giờ quy chuẩn (*)', key: 'so_gio_quy_chuan', width: 18, isYellow: true, align: 'right' },
      { header: 'Đơn giá / tiết (VNĐ)', key: 'don_gia_tiet', width: 18, align: 'right' },
      { header: 'Tổng thù lao (VNĐ) (*)', key: 'tong_thu_lao', width: 20, isYellow: true, align: 'right' },
      { header: 'Thuế TNCN 10% (VNĐ)', key: 'thue_tncn', width: 18, align: 'right' },
      { header: 'Thực nhận (VNĐ) (*)', key: 'thuc_nhan', width: 20, isYellow: true, align: 'right' },
      { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center' },
      { header: 'Ngân hàng', key: 'ngan_hang', width: 22, align: 'left' },
      { header: 'Ghi chú', key: 'ghi_chu', width: 30, align: 'left' },
    ];

    const dataRows = records.map((r, idx) => [
      idx + 1,
      r.maGV || '',
      stripAcademicTitle(r.hoTen || ''),
      r.hocHamHocVi || '',
      r.khoaBoMon || '',
      r.tenHocPhan || 'Hướng dẫn KLTN / Đồ án',
      r.maLopHocPhan || '—',
      Number(r.soDeTaiHuongDan || r.soSinhVien) || 0,
      Number(r.soLuotChamHoiDong) || 0,
      r.vaiTroDoAn || 'Hướng dẫn chính',
      Number(r.tongTietQC) || 0,
      Number(r.donGiaTiet) || 160000,
      Number(r.tongTienThuLao) || 0,
      Number(r.thueTNCN) || 0,
      Number(r.thucNhan) || 0,
      r.soTaiKhoan || '—',
      r.nganHang || '—',
      r.ghiChu || '',
    ]);

    const sumSV = records.reduce((s, r) => s + (Number(r.soDeTaiHuongDan || r.soSinhVien) || 0), 0);
    const sumHD = records.reduce((s, r) => s + (Number(r.soLuotChamHoiDong) || 0), 0);
    const sumQC = records.reduce((s, r) => s + (Number(r.tongTietQC) || 0), 0);
    const sumThuLao = records.reduce((s, r) => s + (Number(r.tongTienThuLao) || 0), 0);
    const sumThue = records.reduce((s, r) => s + (Number(r.thueTNCN) || 0), 0);
    const sumThucNhan = records.reduce((s, r) => s + (Number(r.thucNhan) || 0), 0);

    const summaryRow = [
      `TỔNG CỘNG (${records.length} bản ghi đồ án)`,
      '', '', '', '', '', '',
      sumSV, sumHD, '', sumQC, '', sumThuLao, sumThue, sumThucNhan,
      '', '', ''
    ];

    const ws = createStyledWorksheet(
      `BẢNG KÊ CHI TIẾT THANH TOÁN THÙ LAO ĐỒ ÁN & KHÓA LUẬN (${periodLabel.toUpperCase()})`,
      columns,
      dataRows.length > 0 ? dataRows : [['Chưa có bản ghi nào']],
      dataRows.length > 0 ? summaryRow : undefined
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Bang_Ke_Do_An');
    saveWorkbookToFile(wb, `Bang_Ke_Chi_Tiet_Do_An_Khoa_Luan_Tot_Nghiep_TDU_2026_2027.xlsx`);
  } else if (dept === 'co_van_hoc_tap') {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 15, isYellow: true, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Lớp phụ trách CVHT (*)', key: 'lop_phu_trach_cvht', width: 20, isYellow: true, align: 'center' },
      { header: 'Số sinh viên lớp', key: 'so_sinh_vien', width: 16, align: 'center' },
      { header: 'Xếp loại CVHT', key: 'xep_loai_cvht', width: 18, align: 'center' },
      { header: 'Số tiết định mức QC (*)', key: 'so_tiet_dinh_muc_qc', width: 20, isYellow: true, align: 'right' },
      { header: 'Đơn giá tiết (VNĐ)', key: 'don_gia_tiet', width: 18, align: 'right' },
      { header: 'Tổng thù lao (VNĐ) (*)', key: 'tong_thu_lao', width: 20, isYellow: true, align: 'right' },
      { header: 'Thuế TNCN 10% (VNĐ)', key: 'thue_tncn', width: 18, align: 'right' },
      { header: 'Thực nhận (VNĐ) (*)', key: 'thuc_nhan', width: 20, isYellow: true, align: 'right' },
      { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center' },
      { header: 'Ngân hàng', key: 'ngan_hang', width: 22, align: 'left' },
      { header: 'Đợt thanh toán', key: 'dot_thanh_toan', width: 22, align: 'center' },
      { header: 'Ghi chú', key: 'ghi_chu', width: 34, align: 'left' },
    ];

    const dataRows = records.map((r, idx) => [
      idx + 1,
      r.maGV || '',
      stripAcademicTitle(r.hoTen || ''),
      r.hocHamHocVi || '',
      r.khoaBoMon || '',
      r.lopCVHT || r.maLopHocPhan || '—',
      Number(r.soSinhVien) || 0,
      r.xepLoaiCVHT || 'Hoàn thành tốt',
      Number(r.tongTietQC) || 0,
      Number(r.donGiaTiet) || 150000,
      Number(r.tongTienThuLao) || 0,
      Number(r.thueTNCN) || 0,
      Number(r.thucNhan) || 0,
      r.soTaiKhoan || '—',
      r.nganHang || '—',
      r.dotThanhToan || periodLabel,
      r.ghiChu || 'Theo Quyết định phân công Cố vấn học tập TDU',
    ]);

    const sumSV = records.reduce((s, r) => s + (Number(r.soSinhVien) || 0), 0);
    const sumQC = records.reduce((s, r) => s + (Number(r.tongTietQC) || 0), 0);
    const sumThuLao = records.reduce((s, r) => s + (Number(r.tongTienThuLao) || 0), 0);
    const sumThue = records.reduce((s, r) => s + (Number(r.thueTNCN) || 0), 0);
    const sumThucNhan = records.reduce((s, r) => s + (Number(r.thucNhan) || 0), 0);

    const summaryRow = [
      `TỔNG CỘNG (${records.length} giảng viên CVHT)`,
      '', '', '', '', '',
      sumSV, '', sumQC, '', sumThuLao, sumThue, sumThucNhan,
      '', '', '', ''
    ];

    const ws = createStyledWorksheet(
      `BẢNG KÊ CHI TIẾT THANH TOÁN THÙ LAO CỐ VẤN HỌC TẬP (${periodLabel.toUpperCase()})`,
      columns,
      dataRows.length > 0 ? dataRows : [['Chưa có bản ghi nào']],
      dataRows.length > 0 ? summaryRow : undefined
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Bang_Ke_CVHT');
    saveWorkbookToFile(wb, `Bang_Ke_Chi_Tiet_Co_Van_Hoc_Tap_TDU_2026_2027.xlsx`);
  } else if (dept === 'tuyen_sinh') {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 15, isYellow: true, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Ngày sinh', key: 'ngay_sinh', width: 14, align: 'center' },
      { header: 'Số CCCD (*)', key: 'so_cccd', width: 18, isYellow: true, align: 'center' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Nhiệm vụ tuyển sinh (*)', key: 'nhiem_vu_tuyen_sinh', width: 36, isYellow: true, align: 'left' },
      { header: 'Số ngày công tác (*)', key: 'so_ngay_cong_tac', width: 18, isYellow: true, align: 'center' },
      { header: 'Địa bàn / Trường THPT', key: 'dia_ban_truong_thpt', width: 36, align: 'left' },
      { header: 'Tổng tiết QC (*)', key: 'tong_tiet_qc', width: 18, isYellow: true, align: 'right' },
      { header: 'Đơn giá tiết (VNĐ)', key: 'don_gia_tiet', width: 18, align: 'right' },
      { header: 'Tổng thù lao (VNĐ) (*)', key: 'tong_thu_lao', width: 20, isYellow: true, align: 'right' },
      { header: 'Thuế TNCN 10% (VNĐ)', key: 'thue_tncn', width: 18, align: 'right' },
      { header: 'Thực nhận (VNĐ) (*)', key: 'thuc_nhan', width: 20, isYellow: true, align: 'right' },
      { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center' },
      { header: 'Ngân hàng', key: 'ngan_hang', width: 22, align: 'left' },
      { header: 'Đợt tuyển sinh (*)', key: 'dot_tuyen_sinh', width: 22, isYellow: true, align: 'center' },
      { header: 'Ghi chú', key: 'ghi_chu', width: 30, align: 'left' },
    ];

    const dataRows = records.map((r, idx) => [
      idx + 1,
      r.maGV || '',
      stripAcademicTitle(r.hoTen || ''),
      r.ngaySinh || '—',
      r.soCCCD || '—',
      r.hocHamHocVi || '',
      r.khoaBoMon || '',
      r.tenHocPhan || 'Tư vấn hướng nghiệp tuyển sinh ĐBSCL',
      Number(r.soNgayCongTac ?? 0) || 0,
      r.diaBanTuyenSinh || '—',
      Number(r.tongTietQC) || 0,
      Number(r.donGiaTiet) || 160000,
      Number(r.tongTienThuLao) || 0,
      Number(r.thueTNCN) || 0,
      Number(r.thucNhan) || 0,
      r.soTaiKhoan || '—',
      r.nganHang || '—',
      r.dotThanhToan || periodLabel,
      r.ghiChu || '',
    ]);

    const sumNgay = records.reduce((s, r) => s + (Number(r.soNgayCongTac) || 0), 0);
    const sumQC = records.reduce((s, r) => s + (Number(r.tongTietQC) || 0), 0);
    const sumThuLao = records.reduce((s, r) => s + (Number(r.tongTienThuLao) || 0), 0);
    const sumThue = records.reduce((s, r) => s + (Number(r.thueTNCN) || 0), 0);
    const sumThucNhan = records.reduce((s, r) => s + (Number(r.thucNhan) || 0), 0);

    const summaryRow = [
      `TỔNG CỘNG (${records.length} lượt công tác)`,
      '', '', '', '', '', '', '',
      sumNgay, '', sumQC, '', sumThuLao, sumThue, sumThucNhan,
      '', '', '', ''
    ];

    const ws = createStyledWorksheet(
      `BẢNG KÊ CHI TIẾT THANH TOÁN THÙ LAO CÔNG TÁC TUYỂN SINH (${periodLabel.toUpperCase()})`,
      columns,
      dataRows.length > 0 ? dataRows : [['Chưa có bản ghi nào']],
      dataRows.length > 0 ? summaryRow : undefined
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Bang_Ke_Tuyen_Sinh');
    saveWorkbookToFile(wb, `Bang_Ke_Chi_Tiet_Tuyen_Sinh_Truyen_Thong_TDU_2026_2027.xlsx`);
  } else if (dept === 'cong_tac_khac') {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 15, isYellow: true, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Mã công việc (*)', key: 'ma_cv', width: 16, isYellow: true, align: 'center' },
      { header: 'Tên nhiệm vụ / Hoạt động (*)', key: 'ten_nhiem_vu', width: 44, isYellow: true, align: 'left' },
      { header: 'Số lượng (SV/Lượt/Ngày)', key: 'so_luong', width: 20, align: 'center' },
      { header: 'Thời gian / Căn cứ phân công', key: 'thoi_gian_phan_cong', width: 30, align: 'left' },
      { header: 'Số tiết QC quy đổi (*)', key: 'so_tiet_qc_quy_doi', width: 20, isYellow: true, align: 'right' },
      { header: 'Đơn giá tiết (VNĐ)', key: 'don_gia_tiet', width: 18, align: 'right' },
      { header: 'Tổng thù lao (VNĐ) (*)', key: 'tong_thu_lao', width: 20, isYellow: true, align: 'right' },
      { header: 'Thuế TNCN 10% (VNĐ)', key: 'thue_tncn', width: 18, align: 'right' },
      { header: 'Thực nhận (VNĐ) (*)', key: 'thuc_nhan', width: 20, isYellow: true, align: 'right' },
      { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center' },
      { header: 'Ngân hàng', key: 'ngan_hang', width: 22, align: 'left' },
      { header: 'Đợt thanh toán', key: 'dot_thanh_toan', width: 22, align: 'center' },
      { header: 'Ghi chú', key: 'ghi_chu', width: 32, align: 'left' },
    ];

    const dataRows = records.map((r, idx) => [
      idx + 1,
      r.maGV || '',
      stripAcademicTitle(r.hoTen || ''),
      r.hocHamHocVi || '',
      r.khoaBoMon || '',
      r.maCV || r.maLopHocPhan || 'HDTT',
      r.tenHocPhan || r.tenCongViec || r.nhiemVuKiemNhiem || 'Công tác khác & ĐBCL',
      Number(r.soLuong ?? r.soSinhVien ?? r.soDeTaiHuongDan ?? 0) || 0,
      r.ghiChu || 'Cả năm học',
      Number(r.tongTietQC) || 0,
      Number(r.donGiaTiet) || 150000,
      Number(r.tongTienThuLao) || 0,
      Number(r.thueTNCN) || 0,
      Number(r.thucNhan) || 0,
      r.soTaiKhoan || '—',
      r.nganHang || '—',
      r.dotThanhToan || periodLabel,
      r.ghiChu || '',
    ]);

    const sumSL = records.reduce((s, r) => s + (Number(r.soLuong ?? r.soSinhVien ?? r.soDeTaiHuongDan ?? 0) || 0), 0);
    const sumQC = records.reduce((s, r) => s + (Number(r.tongTietQC) || 0), 0);
    const sumThuLao = records.reduce((s, r) => s + (Number(r.tongTienThuLao) || 0), 0);
    const sumThue = records.reduce((s, r) => s + (Number(r.thueTNCN) || 0), 0);
    const sumThucNhan = records.reduce((s, r) => s + (Number(r.thucNhan) || 0), 0);

    const summaryRow = [
      `TỔNG CỘNG (${records.length} nhiệm vụ)`,
      '', '', '', '', '', '',
      sumSL, '', sumQC, '', sumThuLao, sumThue, sumThucNhan,
      '', '', '', ''
    ];

    const ws = createStyledWorksheet(
      `BẢNG KÊ CHI TIẾT THANH TOÁN THÙ LAO CÔNG TÁC KHÁC (${periodLabel.toUpperCase()})`,
      columns,
      dataRows.length > 0 ? dataRows : [['Chưa có bản ghi nào']],
      dataRows.length > 0 ? summaryRow : undefined
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Bang_Ke_Cong_Tac_Khac');
    saveWorkbookToFile(wb, `Bang_Ke_Chi_Tiet_Cong_Tac_Khac_TDU_2026_2027.xlsx`);
  } else if (dept === 'dao_tao') {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 15, isYellow: true, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Môn giảng dạy (*)', key: 'mon_giang_day', width: 38, isYellow: true, align: 'left' },
      { header: 'Lớp học phần (*)', key: 'ma_lop_hoc_phan', width: 18, isYellow: true, align: 'center' },
      { header: 'Phân loại GD', key: 'phan_loai_giang_day', width: 16, align: 'center' },
      { header: 'Số SV', key: 'so_sinh_vien', width: 10, align: 'center' },
      { header: 'Số nhóm', key: 'so_nhom', width: 10, align: 'center' },
      { header: 'Số giờ MH', key: 'so_gio_mon_hoc', width: 12, align: 'center' },
      { header: 'Số giờ thực giảng (*)', key: 'so_gio_thuc_giang', width: 20, isYellow: true, align: 'center' },
      { header: 'Hệ số lớp', key: 'he_so_lop', width: 12, align: 'center' },
      { header: 'Hệ số TC', key: 'he_so_tin_chi', width: 12, align: 'center' },
      { header: 'Tổng tiết QC (*)', key: 'tong_tiet_qc', width: 16, isYellow: true, align: 'right' },
      { header: 'Đơn giá tiết (VNĐ)', key: 'don_gia_tiet', width: 18, align: 'right' },
      { header: 'Tổng thù lao (VNĐ) (*)', key: 'tong_thu_lao', width: 20, isYellow: true, align: 'right' },
      { header: 'Thuế TNCN 10% (VNĐ)', key: 'thue_tncn', width: 18, align: 'right' },
      { header: 'Thực nhận (VNĐ) (*)', key: 'thuc_nhan', width: 20, isYellow: true, align: 'right' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center' },
      { header: 'Ngân hàng', key: 'ngan_hang', width: 22, align: 'left' },
      { header: 'Đợt thanh toán', key: 'dot_thanh_toan', width: 22, align: 'center' },
      { header: 'Trạng thái', key: 'trang_thai', width: 16, align: 'center' },
      { header: 'Ghi chú', key: 'ghi_chu', width: 30, align: 'left' },
    ];

    const dataRows = records.map((r, idx) => [
      idx + 1,
      r.maGV || '',
      stripAcademicTitle(r.hoTen || ''),
      r.tenHocPhan || '',
      r.maLopHocPhan || '',
      r.phanLoaiGiangDay === 'thuc_hanh_thuc_tap' ? 'Thực hành' : 'Lý thuyết',
      Number(r.soSinhVien) || 0,
      Number(r.soNhom ?? 0) || 0,
      Number(r.soGioMonHoc) || 0,
      Number(r.soGioThucGiang || r.tongTietQC) || 0,
      Number(r.heSoLop || r.heSoLopNhom) || 1.0,
      Number(r.heSoTinChi) || 1.0,
      Number(r.tongTietQC) || 0,
      Number(r.donGiaTiet) || 150000,
      Number(r.tongTienThuLao) || 0,
      Number(r.thueTNCN) || 0,
      Number(r.thucNhan) || 0,
      r.hocHamHocVi || '',
      r.khoaBoMon || '',
      r.soTaiKhoan || '—',
      r.nganHang || '—',
      r.dotThanhToan || periodLabel,
      r.trangThai === 'hop_le' ? 'Hợp lệ' : r.trangThai === 'da_so_hoa' ? 'Đã duyệt chi' : r.trangThai === 'trung_lap' ? 'Trùng lịch' : 'Cần đối soát',
      r.ghiChu || '',
    ]);

    const sumSV = records.reduce((s, r) => s + (Number(r.soSinhVien) || 0), 0);
    const sumThucGiang = records.reduce((s, r) => s + (Number(r.soGioThucGiang || r.tongTietQC) || 0), 0);
    const sumQC = records.reduce((s, r) => s + (Number(r.tongTietQC) || 0), 0);
    const sumThuLao = records.reduce((s, r) => s + (Number(r.tongTienThuLao) || 0), 0);
    const sumThue = records.reduce((s, r) => s + (Number(r.thueTNCN) || 0), 0);
    const sumThucNhan = records.reduce((s, r) => s + (Number(r.thucNhan) || 0), 0);

    const summaryRow = [
      `TỔNG CỘNG (${records.length} lớp học phần)`,
      '', '', '', '', '',
      sumSV, '', '', sumThucGiang, '', '', sumQC, '', sumThuLao, sumThue, sumThucNhan,
      '', '', '', '', '', '', ''
    ];

    const ws = createStyledWorksheet(
      `BẢNG KÊ CHI TIẾT THANH TOÁN THÙ LAO GIỜ GIẢNG (${periodLabel.toUpperCase()})`,
      columns,
      dataRows.length > 0 ? dataRows : [['Chưa có bản ghi nào']],
      dataRows.length > 0 ? summaryRow : undefined
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Bang_Ke_Gio_Giang');
    saveWorkbookToFile(wb, `Bang_Ke_Chi_Tiet_Thanh_Toan_Gio_Giang_TDU_2026_2027.xlsx`);
  } else {
    // all
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã giảng viên (*)', key: 'ma_giang_vien', width: 15, isYellow: true, align: 'center' },
      { header: 'Họ tên giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
      { header: 'Học vị (*)', key: 'hoc_vi', width: 12, isYellow: true, align: 'center' },
      { header: 'Khoa / Bộ môn (*)', key: 'khoa_bo_mon', width: 26, isYellow: true, align: 'left' },
      { header: 'Đơn vị kê khai', key: 'don_vi_ke_khai', width: 22, align: 'left' },
      { header: 'Học phần / Hoạt động (*)', key: 'hoc_phan_hoat_dong', width: 36, isYellow: true, align: 'left' },
      { header: 'Lớp HP / Mã đợt', key: 'ma_lop_hp', width: 18, align: 'center' },
      { header: 'Tổng tiết QC (*)', key: 'tong_tiet_qc', width: 16, isYellow: true, align: 'right' },
      { header: 'Đơn giá / tiết (VNĐ)', key: 'don_gia_tiet', width: 18, align: 'right' },
      { header: 'Tổng thù lao (VNĐ) (*)', key: 'tong_thu_lao', width: 20, isYellow: true, align: 'right' },
      { header: 'Thuế TNCN 10% (VNĐ)', key: 'thue_tncn', width: 18, align: 'right' },
      { header: 'Thực nhận (VNĐ) (*)', key: 'thuc_nhan', width: 20, isYellow: true, align: 'right' },
      { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center' },
      { header: 'Ngân hàng', key: 'ngan_hang', width: 22, align: 'left' },
      { header: 'Đợt thanh toán', key: 'dot_thanh_toan', width: 22, align: 'center' },
      { header: 'Trạng thái', key: 'trang_thai', width: 16, align: 'center' },
    ];

    const dataRows = records.map((r, idx) => [
      idx + 1,
      r.maGV || '',
      stripAcademicTitle(r.hoTen || ''),
      r.hocHamHocVi || '',
      r.khoaBoMon || '',
      r.phongBanQuanLy === 'dao_tao' ? 'Phòng Đào tạo' : r.phongBanQuanLy === 'khao_thi' ? 'TT Khảo thí' : r.phongBanQuanLy === 'tuyen_sinh' ? 'Phòng Tuyển sinh' : r.phongBanQuanLy === 'nckh' ? 'Phòng QL NCKH' : r.phongBanQuanLy === 'do_an' ? 'Bộ phận Đồ án' : r.phongBanQuanLy === 'co_van_hoc_tap' ? 'Phòng CTSV' : 'Ban Thanh tra',
      r.tenHocPhan || '',
      r.maLopHocPhan || '—',
      Number(r.tongTietQC) || 0,
      Number(r.donGiaTiet) || 150000,
      Number(r.tongTienThuLao) || 0,
      Number(r.thueTNCN) || 0,
      Number(r.thucNhan) || 0,
      r.soTaiKhoan || '—',
      r.nganHang || '—',
      r.dotThanhToan || periodLabel,
      r.trangThai === 'hop_le' ? 'Hợp lệ' : r.trangThai === 'da_so_hoa' ? 'Đã duyệt chi' : r.trangThai === 'trung_lap' ? 'Trùng lịch' : 'Cần đối soát',
    ]);

    const sumQC = records.reduce((s, r) => s + (Number(r.tongTietQC) || 0), 0);
    const sumThuLao = records.reduce((s, r) => s + (Number(r.tongTienThuLao) || 0), 0);
    const sumThue = records.reduce((s, r) => s + (Number(r.thueTNCN) || 0), 0);
    const sumThucNhan = records.reduce((s, r) => s + (Number(r.thucNhan) || 0), 0);

    const summaryRow = [
      `TỔNG CỘNG (${records.length} bản ghi)`,
      '', '', '', '', '', '', '',
      sumQC, '', sumThuLao, sumThue, sumThucNhan,
      '', '', '', ''
    ];

    const ws = createStyledWorksheet(
      `BẢNG KÊ TỔNG HỢP THANH TOÁN THÙ LAO TOÀN TRƯỜNG (${periodLabel.toUpperCase()})`,
      columns,
      dataRows.length > 0 ? dataRows : [['Chưa có bản ghi nào']],
      dataRows.length > 0 ? summaryRow : undefined
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Bang_Ke_Tong_Hop');
    saveWorkbookToFile(wb, `Bang_Ke_Tong_Hop_Thanh_Toan_Toan_Truong_TDU_2026_2027.xlsx`);
  }
};

/**
 * XUẤT FILE EXCEL BẢNG TỔNG HỢP THANH TOÁN 6 CHUYÊN MỤC TOÀN TRƯỜNG:
 * 1. Giờ giảng | 2. NCKH | 3. Tuyển sinh | 4. Coi/chấm/ra đề thi | 5. Cố vấn HT | 6. Công tác khác
 */
export const exportTotalPaymentDataExcel = (
  rawSummaries: LecturerPaymentSummary[],
  currentPeriodName: string = 'Học kỳ 1 2026-2027'
) => {
  const periodLabel = currentPeriodName || 'Học kỳ 1 2026-2027';
  const summaries = Array.isArray(rawSummaries) ? rawSummaries : [];
  const wb = XLSX.utils.book_new();

  const columns: TemplateColumn[] = [
    { header: 'STT', key: 'stt', width: 6, align: 'center' },
    { header: 'Mã GV (*)', key: 'ma_gv', width: 14, isYellow: true, align: 'center' },
    { header: 'Họ và tên Giảng viên (*)', key: 'ho_va_ten', width: 28, isYellow: true, align: 'left' },
    { header: 'Học hàm / Học vị (*)', key: 'hoc_ham_hoc_vi', width: 16, isYellow: true, align: 'center' },
    { header: 'Khoa / Đơn vị (*)', key: 'khoa_don_vi', width: 26, isYellow: true, align: 'left' },
    { header: 'Số CCCD', key: 'so_cccd', width: 18, align: 'center' },
    { header: 'Số tài khoản', key: 'so_tai_khoan', width: 18, align: 'center' },
    { header: 'Ngân hàng', key: 'ngan_hang', width: 22, align: 'left' },
    { header: '1. Giờ giảng (VNĐ)', key: 'gio_giang_vnd', width: 18, align: 'right' },
    { header: '2. NCKH (VNĐ)', key: 'nckh_vnd', width: 18, align: 'right' },
    { header: '3. Tuyển sinh (VNĐ)', key: 'tuyen_sinh_vnd', width: 18, align: 'right' },
    { header: '4. Coi/chấm/ra đề (VNĐ)', key: 'khao_thi_vnd', width: 18, align: 'right' },
    { header: '5. Cố vấn HT (VNĐ)', key: 'co_van_vnd', width: 18, align: 'right' },
    { header: '6. Công tác khác (VNĐ)', key: 'cong_tac_khac_vnd', width: 20, align: 'right' },
    { header: 'Tổng tiết QC (*)', key: 'tong_tiet_qc', width: 16, isYellow: true, align: 'right' },
    { header: 'Tổng thù lao gộp (VNĐ) (*)', key: 'tong_thu_lao_gop', width: 22, isYellow: true, align: 'right' },
    { header: 'Thuế TNCN 10% (VNĐ)', key: 'thue_tncn_10', width: 18, align: 'right' },
    { header: 'Tổng thực nhận (VNĐ) (*)', key: 'tong_thuc_nhan', width: 22, isYellow: true, align: 'right' },
    { header: 'Xác nhận của GV', key: 'xac_nhan_gv', width: 20, align: 'center' },
    { header: 'Tình trạng thanh toán', key: 'tinh_trang_thanh_toan', width: 22, align: 'center' },
  ];

  const dataRows = summaries.map((s, idx) => [
    idx + 1,
    s.maGV,
    stripAcademicTitle(s.hoTen),
    s.hocHamHocVi,
    s.khoaBoMon,
    s.soCCCD || '',
    s.soTaiKhoan || '',
    s.nganHang || '',
    s.daoTaoAmount,
    s.nckhAmount,
    s.tuyenSinhAmount,
    s.khaoThiAmount,
    s.coVanHocTapAmount,
    (s.congTacKhacAmount || 0) + (s.doAnAmount || 0),
    s.tongQC,
    s.tongThuLao,
    s.thueTNCN,
    s.thucNhan,
    s.confirmationStatus === 'confirmed' ? 'Đã đồng ý xác nhận' : s.confirmationStatus === 'disputed' ? 'Có khiếu nại' : 'Chờ GV kiểm tra',
    s.paymentStatus === 'paid' ? 'Đã thanh toán (UNC)' : 'Chờ chi trả'
  ]);

  const sumDaoTao = summaries.reduce((s, r) => s + (r.daoTaoAmount || 0), 0);
  const sumNCKH = summaries.reduce((s, r) => s + (r.nckhAmount || 0), 0);
  const sumTS = summaries.reduce((s, r) => s + (r.tuyenSinhAmount || 0), 0);
  const sumKhaoThi = summaries.reduce((s, r) => s + (r.khaoThiAmount || 0), 0);
  const sumCVHT = summaries.reduce((s, r) => s + (r.coVanHocTapAmount || 0), 0);
  const sumKhac = summaries.reduce((s, r) => s + ((r.congTacKhacAmount || 0) + (r.doAnAmount || 0)), 0);
  const sumQC = summaries.reduce((s, r) => s + (r.tongQC || 0), 0);
  const sumGop = summaries.reduce((s, r) => s + (r.tongThuLao || 0), 0);
  const sumThue = summaries.reduce((s, r) => s + (r.thueTNCN || 0), 0);
  const sumThucNhan = summaries.reduce((s, r) => s + (r.thucNhan || 0), 0);

  const summaryRow = [
    `TỔNG CỘNG TOÀN TRƯỜNG (${summaries.length} giảng viên)`,
    '', '', '', '', '', '', '',
    sumDaoTao, sumNCKH, sumTS, sumKhaoThi, sumCVHT, sumKhac,
    sumQC, sumGop, sumThue, sumThucNhan,
    '', ''
  ];

  const ws = createStyledWorksheet(
    `BẢNG TỔNG HỢP THANH TOÁN THÙ LAO 6 CHUYÊN MỤC - TRƯỜNG ĐẠI HỌC TÂY ĐÔ (${periodLabel.toUpperCase()})`,
    columns,
    dataRows.length > 0 ? dataRows : [['Chưa có dữ liệu']],
    dataRows.length > 0 ? summaryRow : undefined
  );

  XLSX.utils.book_append_sheet(wb, ws, 'Tong_Hop_Thanh_Toan');
  saveWorkbookToFile(wb, `Bang_Tong_Hop_Thanh_Toan_6_Chuyen_Muc_TDU_2026_2027.xlsx`);
};
