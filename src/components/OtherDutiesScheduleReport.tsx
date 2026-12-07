import React, { useState, useMemo, useEffect } from 'react';
import { TeachingRecord, FeedbackRowInfo } from '../types';
import {
  Printer,
  Download,
  Save,
  CheckCircle2,
  FileSpreadsheet,
  X,
  Edit3,
  MoreVertical
} from 'lucide-react';
import XLSX from 'xlsx-js-style';
import { saveWorkbookToFile, stripAcademicTitle } from '../utils/excelTemplateGenerator';
import { OtherDutiesSection, DEFAULT_OTHER_DUTIES_DATA, OtherDutyRow } from './OtherDutiesSection';

interface OtherDutiesScheduleReportProps {
  maGV?: string | null;
  records?: TeachingRecord[];
  allLecturers?: { maGV: string; hoTen: string; khoa: string }[];
  onSelectLecturer?: (maGV: string) => void;
  onClose?: () => void;
  academicYear?: string;
  selectedRowIds?: string[];
  onToggleSelectRow?: (row: FeedbackRowInfo) => void;
  onSelectAllRows?: (rows: FeedbackRowInfo[], selectAll: boolean) => void;
  readOnly?: boolean;
}

export const OtherDutiesScheduleReport: React.FC<OtherDutiesScheduleReportProps> = ({
  maGV = 'TDU00128',
  records = [],
  allLecturers = [],
  onSelectLecturer,
  onClose,
  academicYear = '2025 - 2026',
  selectedRowIds = [],
  onToggleSelectRow,
  onSelectAllRows,
  readOnly = false,
}) => {
  const lecturerRecords = useMemo(() => {
    if (!maGV) return [];
    return records.filter((r) => r.maGV === maGV);
  }, [records, maGV]);

  const firstRec = useMemo(() => {
    return lecturerRecords[0] || {
      hoTen: 'Mai Như Long',
      khoaBoMon: 'Khoa Công nghệ thông tin',
      hocHamHocVi: 'TS',
    };
  }, [lecturerRecords]);

  const [donVi, setDonVi] = useState(firstRec.khoaBoMon || 'Khoa Công nghệ thông tin');
  const [hoTen, setHoTen] = useState(stripAcademicTitle(firstRec.hoTen) || 'Mai Như Long');

  useEffect(() => {
    if (firstRec.hoTen) {
      setDonVi(firstRec.khoaBoMon || 'Khoa Công nghệ thông tin');
      setHoTen(stripAcademicTitle(firstRec.hoTen));
    }
  }, [firstRec]);
  const [namHoc] = useState(academicYear);
  const [isEditable, setIsEditable] = useState(!readOnly);
  const effectiveEditable = readOnly ? false : isEditable;
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);
  const [totalHours, setTotalHours] = useState(0);
  const [liveRows, setLiveRows] = useState<OtherDutyRow[]>(DEFAULT_OTHER_DUTIES_DATA);

  const handlePrint = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const rows: any[][] = [
      ['TRƯỜNG ĐẠI HỌC TÂY ĐÔ'],
      ['PHÒNG ĐÀO TẠO - BAN THANH TRA'],
      [],
      ['BẢNG THỐNG KÊ CÔNG TÁC KHÁC'],
      [`NĂM HỌC ${namHoc}`],
      [],
      ['Giảng viên:', `${hoTen} (${maGV}) - ${donVi}`],
      [],
      [
        'STT',
        'Nhóm công việc',
        'Mã CV',
        'Tên công việc',
        'Điều kiện',
        'Quy đổi số giờ',
        'Số Lượng',
        'Số TC (ĐAMH)',
        'Tổng số giờ theo công việc',
        'Ghi chú thông tin',
      ],
    ];

    liveRows.forEach((r) => {
      rows.push([
        r.stt,
        r.nhom,
        r.maCV,
        r.tenCV,
        r.dieuKien,
        r.quyDoi > 0 ? r.quyDoi : '',
        r.soLuong !== '' ? r.soLuong : '',
        r.isCourseProjectRow ? (r.soTinChi !== '' && r.soTinChi !== undefined ? r.soTinChi : '') : '-',
        r.tongGio !== null ? r.tongGio : '-',
        r.ghiChu || '',
      ]);
    });

    rows.push([
      'Tổng số giờ công tác khác',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      totalHours > 0 ? totalHours : '-',
      '',
    ]);

    const ws = XLSX.utils.aoa_to_sheet(rows);

    // Merge tiêu đề dòng 1, 2, 4, 5
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 9 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 9 } },
      { s: { r: 3, c: 0 }, e: { r: 3, c: 9 } },
      { s: { r: 4, c: 0 }, e: { r: 4, c: 9 } },
      { s: { r: 6, c: 0 }, e: { r: 6, c: 9 } },
    ];

    ws['!cols'] = [
      { wch: 6 },
      { wch: 28 },
      { wch: 12 },
      { wch: 30 },
      { wch: 22 },
      { wch: 14 },
      { wch: 12 },
      { wch: 14 },
      { wch: 18 },
      { wch: 28 },
    ];

    const thinBorder = {
      top: { style: 'thin', color: { rgb: '000000' } },
      bottom: { style: 'thin', color: { rgb: '000000' } },
      left: { style: 'thin', color: { rgb: '000000' } },
      right: { style: 'thin', color: { rgb: '000000' } },
    };

    // Định dạng font Times New Roman và viền ô chuẩn TDU
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:J50');
    for (let R = range.s.r; R <= range.e.r; ++R) {
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellRef = XLSX.utils.encode_cell({ r: R, c: C });
        const cell = ws[cellRef];
        if (!cell) continue;

        if (R === 0 || R === 1) {
          cell.s = {
            font: { name: 'Times New Roman', sz: 11, bold: true, color: { rgb: '555555' } },
            alignment: { horizontal: 'center', vertical: 'center' },
          };
        } else if (R === 3 || R === 4) {
          cell.s = {
            font: { name: 'Times New Roman', sz: 14, bold: true, color: { rgb: '000000' } },
            alignment: { horizontal: 'center', vertical: 'center' },
          };
        } else if (R === 6) {
          cell.s = {
            font: { name: 'Times New Roman', sz: 11, bold: true, color: { rgb: '005325' } },
            alignment: { horizontal: 'left', vertical: 'center' },
          };
        } else if (R === 8) {
          // Table header
          cell.s = {
            font: { name: 'Times New Roman', sz: 10.5, bold: true, color: { rgb: '000000' } },
            fill: { fgColor: { rgb: 'FFFF99' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border: thinBorder,
          };
        } else if (R === rows.length - 1) {
          // Summary row
          cell.s = {
            font: { name: 'Times New Roman', sz: 11, bold: true, color: { rgb: '005325' } },
            fill: { fgColor: { rgb: 'F1F5F9' } },
            alignment: { vertical: 'center', horizontal: C === 8 ? 'right' : 'left' },
            border: {
              top: { style: 'thin', color: { rgb: '000000' } },
              bottom: { style: 'double', color: { rgb: '000000' } },
              left: { style: 'thin', color: { rgb: '000000' } },
              right: { style: 'thin', color: { rgb: '000000' } },
            },
          };
        } else if (R > 8) {
          cell.s = {
            font: { name: 'Times New Roman', sz: 10, color: { rgb: '000000' } },
            alignment: {
              vertical: 'center',
              horizontal: C === 0 || C === 2 || C === 7 ? 'center' : C === 5 || C === 6 || C === 8 ? 'right' : 'left',
            },
            border: thinBorder,
          };
        }
      }
    }

    XLSX.utils.book_append_sheet(wb, ws, 'CongTacKhac');
    saveWorkbookToFile(wb, `Bang_Thong_Ke_Cong_Tac_Khac_${hoTen.replace(/\s+/g, '_')}_${namHoc.replace(/\s+/g, '')}.xlsx`);
  };

  const handleSave = () => {
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="w-full max-w-full min-w-0 flex flex-col bg-white p-3 sm:p-4">
      {/* 1. TOP ACTION TOOLBAR (Sticky so it stays visible when scrolling) */}
      <div className="print:hidden w-full max-w-full min-w-0 bg-white/95 backdrop-blur-xs border border-slate-300 rounded-xl p-2.5 mb-3 flex items-center justify-between gap-2 sticky top-0 z-10 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <FileSpreadsheet className="w-4 h-4 text-[#005325] shrink-0" />
            <span>Biểu mẫu: Bảng thống kê công tác khác (34 mục)</span>
          </div>

          {allLecturers && allLecturers.length > 0 && onSelectLecturer && (
            <div className="flex items-center gap-1.5 ml-1">
              <span className="text-xs text-slate-500">Giảng viên:</span>
              <select
                value={maGV || ''}
                onChange={(e) => onSelectLecturer(e.target.value)}
                className="text-xs border border-slate-300 rounded px-2 py-0.5 bg-white font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#005325]"
              >
                {allLecturers.map((lec) => (
                  <option key={lec.maGV} value={lec.maGV}>
                    {lec.hoTen} ({lec.maGV})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {saveSuccess && (
            <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-300 px-2 py-1 rounded flex items-center gap-1 animate-pulse">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Đã lưu thành công!</span>
            </span>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsActionMenuOpen(!isActionMenuOpen)}
              className="w-8 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer flex items-center justify-center transition-colors shadow-2xs"
              title="Tùy chọn thao tác"
            >
              <MoreVertical className="w-4 h-4 text-slate-700" />
            </button>
            {isActionMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setIsActionMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-1.5 w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-40 flex flex-col">
                  {!readOnly && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditable(!isEditable);
                          setIsActionMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 text-xs text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer transition-colors text-slate-700"
                      >
                        <Edit3 className={`w-3.5 h-3.5 ${isEditable ? 'text-amber-600' : 'text-slate-500'}`} />
                        <span className={isEditable ? 'font-medium text-amber-800' : ''}>
                          {isEditable ? 'Đang bật nhập liệu' : 'Chế độ xem'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleSave();
                          setIsActionMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 text-xs text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer transition-colors text-slate-700"
                      >
                        <Save className="w-3.5 h-3.5 text-[#005325]" />
                        <span>Lưu bảng</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      handleExportExcel();
                      setIsActionMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-xs text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer transition-colors text-slate-700"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Xuất Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handlePrint();
                      setIsActionMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-xs text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer transition-colors text-slate-700"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-600" />
                    <span>In biểu mẫu</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-200 cursor-pointer transition-colors ml-1"
              title="Đóng cửa sổ"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. SPREADSHEET SHEET */}
      <div className="w-full max-w-full min-w-0 bg-white print:p-0 print:overflow-visible">
        <div className="w-full min-w-[760px] mx-auto p-3 sm:p-5 bg-white font-sans text-black border border-slate-300 shadow-xs print:border-none print:shadow-none">
          {/* TITLE CENTERED */}
          <div className="text-center mb-4 pb-2.5 border-b border-slate-200">
            <h1 className="text-[18px] sm:text-[20px] font-bold tracking-wide uppercase text-slate-900 font-sans">
              BẢNG THỐNG KÊ CÔNG TÁC KHÁC
            </h1>
            <h2 className="text-[13.5px] sm:text-[14px] font-semibold text-slate-700 font-sans mt-0.5">
              NĂM HỌC {namHoc}
            </h2>
            <div className="text-[12px] text-slate-600 font-sans mt-1">
              Giảng viên: <strong className="text-slate-900 font-semibold">{hoTen}</strong> ({maGV}) — {donVi}
            </div>
          </div>

          {/* INSTRUCTION NOTE */}
          <div className="flex items-center gap-2 px-3 py-2 mb-3 bg-amber-50/90 border border-amber-200/80 rounded text-[12px] text-amber-900 print:hidden">
            <span className="font-bold text-amber-800 shrink-0">Lưu ý:</span>
            <span>
              {readOnly
                ? 'Chế độ chỉ hiển thị và kiểm tra lại số liệu Công tác khác (không chọn hoặc điều chỉnh tại đây).'
                : 'Quý thầy cô nhập số lượng tại các ô màu vàng nhạt; khi hoàn tất ô sẽ tự động đổi màu và hệ thống tính quy chuẩn số giờ.'}
            </span>
          </div>

          {/* 34-ROW TABLE */}
          <OtherDutiesSection
            isEditable={effectiveEditable}
            lecturerRecords={lecturerRecords}
            onTotalHoursChange={(tot) => setTotalHours(tot)}
            onRowsChange={(updated) => setLiveRows(updated)}
            selectedRowIds={readOnly ? [] : selectedRowIds}
            onToggleSelectRow={readOnly ? undefined : onToggleSelectRow}
            onSelectAllRows={readOnly ? undefined : onSelectAllRows}
          />

          {/* SIGNATURE SECTION */}
          <div className="hidden print:grid grid-cols-3 gap-4 mt-8 text-center text-[12px] text-black">
            <div>
              <p className="font-bold">GIẢNG VIÊN KÊ KHAI</p>
              <p className="italic text-[11px]">(Ký và ghi rõ họ tên)</p>
              <div className="h-16"></div>
              <p className="font-bold">{hoTen}</p>
            </div>
            <div>
              <p className="font-bold">TRƯỞNG KHOA / ĐƠN VỊ</p>
              <p className="italic text-[11px]">(Xác nhận & Ký duyệt)</p>
              <div className="h-16"></div>
              <p className="font-bold">Ban Chủ nhiệm Khoa</p>
            </div>
            <div>
              <p className="font-bold">BAN THANH TRA / ĐBCL</p>
              <p className="italic text-[11px]">(Đối soát khối lượng)</p>
              <div className="h-16"></div>
              <p className="font-bold">Trưởng ban</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
