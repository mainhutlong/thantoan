import React, { useState, useMemo, useEffect } from 'react';
import { FeedbackRowInfo, TeachingRecord } from '../types';
import { calculateAdvisorHours, INITIAL_JOB_DUTIES, JobDutyItem } from '../data/jobDutyCatalog';

export interface OtherDutyRow {
  stt: number;
  nhom: string;
  maCV: string;
  tenCV: string;
  dieuKien: string;
  quyDoi: number;
  soLuong: number | string;
  soTinChi?: number | '';
  ghiChu: string;
  tongGio: number | null;
  xacNhan: string;
  isCVHTRow?: boolean;
  isCourseProjectRow?: boolean;
}

export const DEFAULT_OTHER_DUTIES_DATA: OtherDutyRow[] = [
  { stt: 1, nhom: 'Hướng dẫn thực tập', maCV: 'HDTT', tenCV: 'Hướng dẫn thực tập', dieuKien: '1 ngày/1 giáo viên', quyDoi: 2, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 2, nhom: 'Ra đề', maCV: 'RDTL', tenCV: 'Tự luận', dieuKien: '1 đề + 1 đáp án', quyDoi: 1, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 3, nhom: 'Ra đề', maCV: 'RDTN', tenCV: 'Trắc nghiệm', dieuKien: '1 đề + 1 đáp án', quyDoi: 1.5, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 4, nhom: 'Coi thi', maCV: 'CTHK', tenCV: 'Coi thi học kỳ', dieuKien: '1 ca thi', quyDoi: 0.65, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 5, nhom: 'Coi thi', maCV: 'CTHK', tenCV: 'Coi thi học kỳ (Khoa sau ĐH)', dieuKien: '1 ca thi', quyDoi: 1.05, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 6, nhom: 'Chấm bài', maCV: 'CBHK', tenCV: 'Chấm bài học kỳ', dieuKien: '1 bài thi', quyDoi: 0.0625, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 7, nhom: 'Hướng dẫn bài tập lớn', maCV: 'HDBT', tenCV: 'Hướng dẫn bài tập lớn', dieuKien: '3 sinh viên', quyDoi: 1, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 8, nhom: 'Đồ án môn học', maCV: 'DAC1', tenCV: 'Chấm 1', dieuKien: '1 đồ án / 1 SV × Số TC', quyDoi: 1, soLuong: '', soTinChi: '', ghiChu: '', tongGio: null, xacNhan: '', isCourseProjectRow: true },
  { stt: 9, nhom: 'Đồ án môn học', maCV: 'DAC2', tenCV: 'Chấm 2', dieuKien: '1 đồ án / 1 SV × Số TC', quyDoi: 0.5, soLuong: '', soTinChi: '', ghiChu: '', tongGio: null, xacNhan: '', isCourseProjectRow: true },
  { stt: 10, nhom: 'Chuyên đề năm 3', maCV: 'CDC1', tenCV: 'Chấm 1', dieuKien: '3 sinh viên', quyDoi: 5, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 11, nhom: 'Chuyên đề năm 3', maCV: 'CDC2', tenCV: 'Chấm 2', dieuKien: '3 sinh viên', quyDoi: 1, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 12, nhom: 'Niên luận', maCV: 'NLC1', tenCV: 'Chấm 1', dieuKien: '1 sinh viên', quyDoi: 4, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 13, nhom: 'Niên luận', maCV: 'NLC2', tenCV: 'Chấm 2', dieuKien: '1 sinh viên', quyDoi: 1.5, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 14, nhom: 'Thực tập tốt nghiệp', maCV: 'TTC1', tenCV: 'Chấm 1', dieuKien: '1 sinh viên', quyDoi: 4, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 15, nhom: 'Thực tập tốt nghiệp', maCV: 'TTC2', tenCV: 'Chấm 2', dieuKien: '1 sinh viên', quyDoi: 1, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 16, nhom: 'Đồ án, khóa luận đại học', maCV: 'HDDA', tenCV: 'Hướng dẫn chấm', dieuKien: '1 sinh viên', quyDoi: 12, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 17, nhom: 'Đồ án, khóa luận đại học', maCV: 'PBDA', tenCV: 'Phản biện', dieuKien: '1 sinh viên', quyDoi: 3, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 18, nhom: 'Hội đồng đồ án, khóa luận đại học', maCV: 'CTHD', tenCV: 'Chủ tịch hội đồng', dieuKien: '1 sinh viên', quyDoi: 1.5, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 19, nhom: 'Hội đồng đồ án, khóa luận đại học', maCV: 'TKHD', tenCV: 'Thư ký hội đồng', dieuKien: '1 sinh viên', quyDoi: 1, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 20, nhom: 'Hướng dẫn chấm tiểu luận', maCV: 'HTL1', tenCV: 'Chấm 1', dieuKien: '1 sinh viên', quyDoi: 6, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 21, nhom: 'Hướng dẫn chấm tiểu luận', maCV: 'HTL2', tenCV: 'Chấm 2', dieuKien: '1 sinh viên', quyDoi: 1.5, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 22, nhom: 'Quản lý phòng thí nghiệm', maCV: 'QPTN', tenCV: 'Quản lý phòng thí nghiệm', dieuKien: '1 năm', quyDoi: 40, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 23, nhom: 'Công tác dự giờ', maCV: 'CTDG', tenCV: 'Công tác dự giờ', dieuKien: '1 lần', quyDoi: 1, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 24, nhom: 'Tham gia hội giảng', maCV: 'TGHG', tenCV: 'Tham gia hội giảng', dieuKien: '1 lần', quyDoi: 1, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 25, nhom: 'Công tác tuyển sinh', maCV: 'CTTS', tenCV: 'Công tác tuyển sinh', dieuKien: '1 ngày', quyDoi: 2.5, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '' },
  { stt: 26, nhom: 'Cố vấn học tập', maCV: 'Lớp thứ nhất', tenCV: 'Xếp loại cố vấn', dieuKien: 'Loại A / B', quyDoi: 0, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '', isCVHTRow: true },
  { stt: 27, nhom: 'Cố vấn học tập', maCV: 'Lớp thứ nhất', tenCV: 'Sĩ số lớp', dieuKien: 'Số sinh viên', quyDoi: 0, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '', isCVHTRow: true },
  { stt: 28, nhom: 'Cố vấn học tập', maCV: 'Lớp thứ nhất', tenCV: 'Số học kỳ cố vấn', dieuKien: 'Định mức × Số HK / 3', quyDoi: 0, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '', isCVHTRow: true },
  { stt: 29, nhom: 'Cố vấn học tập', maCV: 'Lớp thứ hai', tenCV: 'Xếp loại cố vấn', dieuKien: 'Loại A / B', quyDoi: 0, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '', isCVHTRow: true },
  { stt: 30, nhom: 'Cố vấn học tập', maCV: 'Lớp thứ hai', tenCV: 'Sĩ số lớp', dieuKien: 'Số sinh viên', quyDoi: 0, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '', isCVHTRow: true },
  { stt: 31, nhom: 'Cố vấn học tập', maCV: 'Lớp thứ hai', tenCV: 'Số học kỳ cố vấn', dieuKien: 'Định mức × Số HK / 3', quyDoi: 0, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '', isCVHTRow: true },
  { stt: 32, nhom: 'Cố vấn học tập', maCV: 'Lớp thứ ba', tenCV: 'Xếp loại cố vấn', dieuKien: 'Loại A / B', quyDoi: 0, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '', isCVHTRow: true },
  { stt: 33, nhom: 'Cố vấn học tập', maCV: 'Lớp thứ ba', tenCV: 'Sĩ số lớp', dieuKien: 'Số sinh viên', quyDoi: 0, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '', isCVHTRow: true },
  { stt: 34, nhom: 'Cố vấn học tập', maCV: 'Lớp thứ ba', tenCV: 'Số học kỳ cố vấn', dieuKien: 'Định mức × Số HK / 3', quyDoi: 0, soLuong: '', ghiChu: '', tongGio: null, xacNhan: '', isCVHTRow: true },
];

interface OtherDutiesSectionProps {
  isEditable?: boolean;
  lecturerRecords?: TeachingRecord[];
  onTotalHoursChange?: (total: number) => void;
  onRowsChange?: (rows: OtherDutyRow[]) => void;
  selectedRowIds?: string[];
  onToggleSelectRow?: (row: FeedbackRowInfo) => void;
  onSelectAllRows?: (rows: FeedbackRowInfo[], selectAll: boolean) => void;
}

/**
 * Tổng hợp dữ liệu từ các file import nhiều giảng viên (TeachingRecord[])
 * thành bảng 34 mục chuẩn (04/TTGG) cho riêng 1 giảng viên.
 */
export function buildOtherDutiesRowsFromRecords(
  lecturerRecords: TeachingRecord[] = [],
  sharedCatalog: JobDutyItem[] = INITIAL_JOB_DUTIES
): OtherDutyRow[] {
  const base: OtherDutyRow[] = DEFAULT_OTHER_DUTIES_DATA.map((r) => {
    if (r.isCVHTRow) return { ...r };
    const isSdh = r.stt === 5 && r.maCV === 'CTHK';
    const matched = sharedCatalog.find((c) =>
      isSdh
        ? c.maCV.toUpperCase() === 'CTHK_SDH'
        : c.maCV.toUpperCase() === r.maCV.toUpperCase()
    );
    if (matched && matched.trangThai === 'active') {
      return {
        ...r,
        dieuKien: matched.dieuKien || r.dieuKien,
        quyDoi: matched.heSoQuyDoi,
        isCourseProjectRow: matched.kieuTinh === 'CREDIT_MULTIPLIER' || r.isCourseProjectRow,
      };
    }
    return { ...r };
  });
  if (!lecturerRecords || lecturerRecords.length === 0) return base;

  const cvhtClasses: TeachingRecord[] = [];

  const appendNote = (existing: string, incoming?: string) => {
    const clean = (incoming || '').trim();
    if (!clean) return existing;
    if (!existing) return clean;
    if (existing.includes(clean)) return existing;
    return `${existing}; ${clean}`;
  };

  lecturerRecords.forEach((rec) => {
    if (rec.phongBanQuanLy === 'dao_tao' || rec.phongBanQuanLy === 'nckh') return;

    const rawCode = (rec.maCV || '').trim().toUpperCase();

    // 1. Nhóm Cố vấn học tập (STT 26..34)
    if (rec.phongBanQuanLy === 'co_van_hoc_tap' || rawCode === 'CVHT') {
      cvhtClasses.push(rec);
      return;
    }

    // 2. Xác định STT / Mã CV tương ứng trong 25 dòng đầu
    let targetIdx = -1;
    if (rawCode === 'CTHK') {
      const ctx = `${rec.tenHocPhan || ''} ${rec.loaiHoatDong || ''} ${rec.khoaBoMon || ''}`.toLowerCase();
      targetIdx = ctx.includes('sau đại học') || ctx.includes('sau dh') || ctx.includes('sđh') ? 4 : 3;
    } else if (rawCode) {
      targetIdx = base.findIndex((r) => !r.isCVHTRow && r.maCV.toUpperCase() === rawCode);
    } else if (rec.phongBanQuanLy === 'tuyen_sinh') {
      targetIdx = base.findIndex((r) => r.maCV === 'CTTS');
    } else if (rec.phongBanQuanLy === 'do_an') {
      const roleLower = (rec.vaiTroDoAn || rec.loaiHoatDong || '').toLowerCase();
      if (roleLower.includes('phản biện')) targetIdx = base.findIndex((r) => r.maCV === 'PBDA');
      else if (roleLower.includes('chủ tịch')) targetIdx = base.findIndex((r) => r.maCV === 'CTHD');
      else if (roleLower.includes('thư ký')) targetIdx = base.findIndex((r) => r.maCV === 'TKHD');
      else targetIdx = base.findIndex((r) => r.maCV === 'HDDA');
    } else if (rec.phongBanQuanLy === 'khao_thi') {
      targetIdx = base.findIndex((r) => r.maCV === 'CTHK');
    }

    if (targetIdx === -1) return;

    const row = base[targetIdx];
    const qty =
      Number(rec.soLuong ?? rec.soNgayCongTac ?? rec.soDeTaiHuongDan ?? rec.soNhiemVuKiemNhiem ?? 0) ||
      (row.quyDoi > 0 && rec.tongTietQC > 0 ? Number((rec.tongTietQC / row.quyDoi).toFixed(2)) : 1);
    const tc = rec.soTinChi && rec.soTinChi > 0 ? rec.soTinChi : row.soTinChi;

    const prevQty = row.soLuong === '' ? 0 : Number(row.soLuong) || 0;
    const nextQty = Number((prevQty + qty).toFixed(2));
    const recHours =
      Number(rec.tongSoGioTheoCV ?? rec.tongTietQC ?? 0) ||
      (row.isCourseProjectRow && tc ? Number((row.quyDoi * qty * Number(tc)).toFixed(2)) : Number((row.quyDoi * qty).toFixed(2)));
    const prevHours = row.tongGio || 0;

    base[targetIdx] = {
      ...row,
      soLuong: nextQty,
      soTinChi: row.isCourseProjectRow ? tc || '' : row.soTinChi,
      tongGio: Number((prevHours + recHours).toFixed(2)),
      ghiChu: appendNote(row.ghiChu, rec.tenHocPhan || rec.ghiChu),
      xacNhan: appendNote(row.xacNhan, rec.nguoiThucHien),
    };
  });

  // Đổ tối đa 3 lớp CVHT vào STT 26..34
  const classLabels = ['Lớp thứ nhất', 'Lớp thứ hai', 'Lớp thứ ba'];
  cvhtClasses.slice(0, 3).forEach((cvRec, idx) => {
    const classLabel = classLabels[idx];
    const loaiRowIdx = base.findIndex((r) => r.isCVHTRow && r.maCV === classLabel && r.tenCV === 'Xếp loại cố vấn');
    const svRowIdx = base.findIndex((r) => r.isCVHTRow && r.maCV === classLabel && r.tenCV === 'Sĩ số lớp');
    const hkRowIdx = base.findIndex((r) => r.isCVHTRow && r.maCV === classLabel && r.tenCV === 'Số học kỳ cố vấn');
    if (loaiRowIdx === -1 || svRowIdx === -1 || hkRowIdx === -1) return;

    const rawXepLoai = (cvRec.xepLoaiCVHT || '').trim().toUpperCase();
    const loaiCV = rawXepLoai === 'A' || rawXepLoai === 'B' ? rawXepLoai : rawXepLoai.includes('XUẤT SẮC') ? 'A' : rawXepLoai.includes('TỐT') ? 'B' : '';
    const soSV = Number(cvRec.soSinhVien) || '';
    const soHK = Number(cvRec.soHocKyCVHT) || 1;
    const calc = calculateAdvisorHours(loaiCV, soSV, soHK);
    const finalHours = calc.tongGio !== null ? calc.tongGio : Number(cvRec.tongTietQC) || null;

    base[loaiRowIdx] = {
      ...base[loaiRowIdx],
      soLuong: loaiCV || (cvRec.xepLoaiCVHT || ''),
      quyDoi: calc.dinhMuc,
      tongGio: finalHours,
      ghiChu: appendNote(base[loaiRowIdx].ghiChu, cvRec.lopCVHT ? `Lớp ${cvRec.lopCVHT}` : cvRec.tenHocPhan),
    };
    base[svRowIdx] = {
      ...base[svRowIdx],
      soLuong: soSV,
    };
    base[hkRowIdx] = {
      ...base[hkRowIdx],
      soLuong: soHK,
      ghiChu: appendNote(base[hkRowIdx].ghiChu, cvRec.dotThanhToan),
    };
  });

  return base;
}

export const OtherDutiesSection: React.FC<OtherDutiesSectionProps> = ({
  isEditable = true,
  lecturerRecords,
  onTotalHoursChange,
  onRowsChange,
  selectedRowIds = [],
  onToggleSelectRow,
  onSelectAllRows,
}) => {
  const [sharedCatalog, setSharedCatalog] = useState<JobDutyItem[]>(INITIAL_JOB_DUTIES);
  const [rows, setRows] = useState<OtherDutyRow[]>(() =>
    buildOtherDutiesRowsFromRecords(lecturerRecords, INITIAL_JOB_DUTIES)
  );

  useEffect(() => {
    fetch('/api/job-duties')
      .then((res) => res.json())
      .then((res) => {
        if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
          setSharedCatalog(res.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const nextRows = buildOtherDutiesRowsFromRecords(lecturerRecords, sharedCatalog);
    setRows(nextRows);
    const newTotal = nextRows.reduce((sum, r) => sum + (r.tongGio || 0), 0);
    onTotalHoursChange?.(newTotal);
    onRowsChange?.(nextRows);
  }, [lecturerRecords, sharedCatalog]);

  const allSelectableRows = useMemo(() => {
    return rows.map((r) => ({
      rowId: `other-duty-${r.stt}`,
      tt: r.stt,
      title: r.tenCV || r.nhom,
      subtitle: `${r.nhom}${r.maCV ? ` · ${r.maCV}` : ''}`,
      khoiLuong: r.tongGio ? `${r.tongGio} giờ` : r.soLuong ? `${r.soLuong}` : undefined,
    }));
  }, [rows]);

  const areAllSelected =
    allSelectableRows.length > 0 &&
    allSelectableRows.every((r) => selectedRowIds.includes(r.rowId));

  const handleCellChange = (
    index: number,
    field: 'soLuong' | 'soTinChi' | 'ghiChu' | 'xacNhan',
    val: any
  ) => {
    setRows((prev) => {
      const updated = [...prev];
      const target = { ...updated[index] };

      const computeRowTotal = (row: OtherDutyRow): number | null => {
        if (row.quyDoi <= 0 || row.soLuong === '') return null;
        if (row.isCourseProjectRow) {
          if (row.soTinChi === '' || row.soTinChi === undefined) return null;
          return Number((row.quyDoi * Number(row.soLuong) * Number(row.soTinChi)).toFixed(2));
        }
        return Number((row.quyDoi * Number(row.soLuong)).toFixed(2));
      };

      if (field === 'soLuong') {
        if (target.isCVHTRow && target.tenCV === 'Xếp loại cố vấn') {
          target.soLuong = String(val || '');
        } else {
          target.soLuong = val === '' ? '' : Number(val);
        }
        if (!target.isCVHTRow) {
          target.tongGio = computeRowTotal(target);
        }
      } else if (field === 'soTinChi') {
        target.soTinChi = val === '' ? '' : Number(val);
        target.tongGio = computeRowTotal(target);
      } else if (field === 'ghiChu') {
        target.ghiChu = val;
      } else if (field === 'xacNhan') {
        target.xacNhan = val;
      }

      updated[index] = target;

      // Đồng bộ thuật toán Cố vấn học tập cho nhóm 3 hàng của cùng một lớp
      if (target.isCVHTRow && field === 'soLuong') {
        const classRows = updated.filter((r) => r.isCVHTRow && r.maCV === target.maCV);
        const loaiRow = classRows.find((r) => r.tenCV === 'Xếp loại cố vấn');
        const svRow = classRows.find((r) => r.tenCV === 'Sĩ số lớp');
        const hkRow = classRows.find((r) => r.tenCV === 'Số học kỳ cố vấn');

        const { dinhMuc, tongGio } = calculateAdvisorHours(
          loaiRow?.soLuong ?? '',
          svRow?.soLuong ?? '',
          hkRow?.soLuong ?? ''
        );

        updated.forEach((r, idx) => {
          if (r.isCVHTRow && r.maCV === target.maCV) {
            if (r.tenCV === 'Xếp loại cố vấn') {
              updated[idx] = { ...r, quyDoi: dinhMuc, tongGio };
            } else {
              updated[idx] = { ...r, quyDoi: 0, tongGio: null };
            }
          }
        });
      }

      const newTotal = updated.reduce((sum, r) => sum + (r.tongGio || 0), 0);
      if (onTotalHoursChange) {
        onTotalHoursChange(newTotal);
      }
      if (onRowsChange) {
        onRowsChange(updated);
      }

      return updated;
    });
  };

  const totalOtherHours = rows.reduce((sum, r) => sum + (r.tongGio || 0), 0);

  // Group spans for "Nhóm công việc"
  const getGroupSpan = (index: number): { rowSpan: number; isFirst: boolean } => {
    const current = rows[index];
    if (index > 0 && rows[index - 1].nhom === current.nhom) {
      return { rowSpan: 0, isFirst: false };
    }
    let count = 0;
    for (let i = index; i < rows.length; i++) {
      if (rows[i].nhom === current.nhom) count++;
      else break;
    }
    return { rowSpan: count, isFirst: true };
  };

  // Subgroup span for "Cố vấn học tập" -> "Lớp thứ nhất / hai / ba"
  const getSubGroupSpan = (index: number): { rowSpan: number; isFirst: boolean } => {
    const current = rows[index];
    if (!current.isCVHTRow) return { rowSpan: 1, isFirst: true };
    if (index > 0 && rows[index - 1].maCV === current.maCV) {
      return { rowSpan: 0, isFirst: false };
    }
    let count = 0;
    for (let i = index; i < rows.length; i++) {
      if (rows[i].maCV === current.maCV) count++;
      else break;
    }
    return { rowSpan: count, isFirst: true };
  };

  return (
    <div className="w-full mt-6">
      {/* SECTION HEADER: B. CÔNG TÁC KHÁC */}
      <div className="border-t-2 border-black pt-1 mb-0.5">
        <h3 className="text-[13px] font-bold text-red-600 uppercase tracking-wide">
          B. CÔNG TÁC KHÁC
        </h3>
      </div>

      <div className="w-full border-t border-black overflow-x-auto">
        <table className="w-full border-collapse border border-black text-[11px] leading-tight font-sans">
          <thead>
            <tr className="bg-[#bfbfbf] text-black h-[32px] font-bold text-center">
              {Boolean(onToggleSelectRow) && (
                <th className="w-[30px] px-0.5 py-1 border border-black font-semibold text-center bg-[#bfbfbf] print:hidden">
                  <input
                    type="checkbox"
                    checked={areAllSelected}
                    onChange={(e) => onSelectAllRows?.(allSelectableRows, e.target.checked)}
                    className="cursor-pointer accent-[#005325] w-3.5 h-3.5"
                    title="Chọn tất cả để phản hồi"
                  />
                </th>
              )}
              <th className="w-[34px] px-1 py-1 border border-black font-semibold">STT</th>
              <th className="w-[180px] px-1.5 py-1 border border-black font-semibold text-center">Nhóm công việc</th>
              <th className="w-[75px] px-1 py-1 border border-black font-semibold">Mã CV</th>
              <th className="w-[210px] px-2 py-1 border border-black font-semibold text-center">Tên công việc</th>
              <th className="w-[140px] px-1.5 py-1 border border-black font-semibold text-center">Điều kiện</th>
              <th className="w-[65px] px-1 py-1 border border-black font-semibold text-center">
                Quy đổi<br />số giờ
              </th>
              <th className="w-[70px] px-1 py-1 border border-black font-semibold text-center bg-[#ffff99]">
                Số<br />Lượng
              </th>
              <th className="w-[65px] px-1 py-1 border border-black font-semibold text-center bg-[#ffff99]">
                Số TC<br />(ĐAMH)
              </th>
              <th className="w-[130px] px-1.5 py-1 border border-black font-semibold text-center bg-[#ffff99]">
                Ghi chú<br />thông tin
              </th>
              <th className="w-[75px] px-1 py-1 border border-black font-semibold text-center">
                Tổng số giờ<br />theo công việc
              </th>
              <th className="w-[110px] px-1.5 py-1 border border-black font-semibold text-center">
                Xác nhận<br />của các đơn vị
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const group = getGroupSpan(index);
              const subGroup = getSubGroupSpan(index);

              const hasQuantity =
                row.soLuong !== '' &&
                row.soLuong !== null &&
                (typeof row.soLuong === 'string' ? row.soLuong.trim() !== '' : Number(row.soLuong) > 0);
              const hasTinChi = row.soTinChi !== '' && row.soTinChi !== undefined && Number(row.soTinChi) > 0;
              const hasNote = row.ghiChu && row.ghiChu.trim() !== '';

              return (
                <tr key={row.stt} className="hover:bg-slate-50 transition-colors h-[24px]">
                  {/* Checkbox trước STT */}
                  {Boolean(onToggleSelectRow) && (
                    <td className="px-0.5 py-0.5 border border-black text-center print:hidden bg-white">
                      <input
                        type="checkbox"
                        checked={selectedRowIds.includes(`other-duty-${row.stt}`)}
                        onChange={() =>
                          onToggleSelectRow?.({
                            rowId: `other-duty-${row.stt}`,
                            tt: row.stt,
                            title: row.tenCV || row.nhom,
                            subtitle: `${row.nhom}${row.maCV ? ` · ${row.maCV}` : ''}`,
                            khoiLuong: row.tongGio ? `${row.tongGio} giờ` : row.soLuong ? `${row.soLuong}` : undefined,
                          })
                        }
                        className="cursor-pointer accent-[#005325] w-3.5 h-3.5"
                        title={`Chọn dòng ${row.stt} để phản hồi`}
                      />
                    </td>
                  )}

                  {/* STT */}
                  <td className="px-1 py-0.5 border border-black text-center font-normal">
                    {row.stt}
                  </td>

                  {/* Nhóm công việc (Merged by group) */}
                  {group.isFirst && (
                    <td
                      rowSpan={group.rowSpan}
                      className="px-2 py-1 border border-black font-medium text-black align-middle bg-white"
                    >
                      {row.nhom}
                    </td>
                  )}

                  {/* Mã CV (Or Subgroup like Lớp thứ nhất for CVHT) */}
                  {subGroup.isFirst && (
                    <td
                      rowSpan={subGroup.rowSpan}
                      className="px-1 py-0.5 border border-black text-center font-medium text-black align-middle"
                    >
                      {row.maCV}
                    </td>
                  )}

                  {/* Tên công việc */}
                  <td className="px-2 py-0.5 border border-black text-left text-black">
                    {row.tenCV}
                  </td>

                  {/* Điều kiện */}
                  <td className="px-1.5 py-0.5 border border-black text-center text-black">
                    {row.dieuKien || ''}
                  </td>

                  {/* Quy đổi số giờ */}
                  <td className="px-1 py-0.5 border border-black text-center text-black font-medium">
                    {row.quyDoi > 0
                      ? row.quyDoi % 1 === 0
                        ? row.quyDoi
                        : row.quyDoi.toString().replace('.', ',')
                      : row.isCVHTRow && row.tenCV === 'Xếp loại cố vấn'
                      ? '0'
                      : ''}
                  </td>

                  {/* Số Lượng (Yellow highlight input) */}
                  <td
                    className={`px-1 py-0 border border-black text-center ${
                      hasQuantity ? 'bg-white' : 'bg-[#ffff99]'
                    }`}
                  >
                    {row.isCVHTRow && row.tenCV === 'Xếp loại cố vấn' ? (
                      isEditable ? (
                        <select
                          value={String(row.soLuong || '')}
                          onChange={(e) => handleCellChange(index, 'soLuong', e.target.value)}
                          className="w-full bg-transparent border-none outline-none text-[11px] text-center font-medium text-black cursor-pointer"
                          title="Chọn xếp loại cố vấn (A hoặc B)"
                        >
                          <option value="">--</option>
                          <option value="A">Loại A</option>
                          <option value="B">Loại B</option>
                        </select>
                      ) : (
                        <span>{row.soLuong ? `Loại ${row.soLuong}` : '-'}</span>
                      )
                    ) : isEditable ? (
                      <input
                        type="number"
                        min="0"
                        step={row.isCVHTRow && row.tenCV === 'Sĩ số lớp' ? '1' : 'any'}
                        value={row.soLuong}
                        onChange={(e) => handleCellChange(index, 'soLuong', e.target.value)}
                        className="w-full bg-transparent border-none outline-none text-[11px] text-center text-black"
                        placeholder={
                          row.isCVHTRow && row.tenCV === 'Sĩ số lớp'
                            ? 'Sĩ số'
                            : row.isCVHTRow && row.tenCV === 'Số học kỳ cố vấn'
                            ? 'Số HK'
                            : '-'
                        }
                      />
                    ) : (
                      <span>{row.soLuong !== '' ? row.soLuong : '-'}</span>
                    )}
                  </td>

                  {/* Số TC (Chỉ áp dụng cho Đồ án môn học: DAC1, DAC2) */}
                  <td
                    className={`px-1 py-0 border border-black text-center ${
                      row.isCourseProjectRow
                        ? hasTinChi
                          ? 'bg-white'
                          : 'bg-[#ffff99]'
                        : 'bg-slate-50 text-slate-400'
                    }`}
                  >
                    {row.isCourseProjectRow ? (
                      isEditable ? (
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={row.soTinChi ?? ''}
                          onChange={(e) => handleCellChange(index, 'soTinChi', e.target.value)}
                          className="w-full bg-transparent border-none outline-none text-[11px] text-center text-black"
                          placeholder="TC"
                          title="Nhập số tín chỉ cho Đồ án môn học"
                        />
                      ) : (
                        <span>{row.soTinChi !== '' && row.soTinChi !== undefined ? row.soTinChi : '-'}</span>
                      )
                    ) : (
                      <span>-</span>
                    )}
                  </td>

                  {/* Ghi chú thông tin (Yellow highlight input) */}
                  <td
                    className={`px-1.5 py-0 border border-black ${
                      hasNote ? 'bg-white' : 'bg-[#ffff99]'
                    }`}
                  >
                    {isEditable ? (
                      <input
                        type="text"
                        value={row.ghiChu}
                        onChange={(e) => handleCellChange(index, 'ghiChu', e.target.value)}
                        className="w-full bg-transparent border-none outline-none text-[10.5px] text-black"
                        placeholder="..."
                      />
                    ) : (
                      <span>{row.ghiChu || ''}</span>
                    )}
                  </td>

                  {/* Tổng số giờ theo công việc */}
                  {subGroup.isFirst && (
                    <td
                      rowSpan={subGroup.rowSpan}
                      className="px-1 py-0.5 border border-black text-center font-medium text-red-600 bg-white align-middle"
                    >
                      {row.tongGio !== null && row.tongGio > 0
                        ? row.tongGio.toFixed(row.tongGio % 1 === 0 ? 0 : 2).replace('.', ',')
                        : '-'}
                    </td>
                  )}

                  {/* Xác nhận của các đơn vị */}
                  <td className="px-1 py-0 border border-black text-center text-[10px] bg-white">
                    {isEditable ? (
                      <input
                        type="text"
                        value={row.xacNhan}
                        onChange={(e) => handleCellChange(index, 'xacNhan', e.target.value)}
                        className="w-full bg-transparent border-none outline-none text-[10.5px] text-center text-black"
                        placeholder=""
                      />
                    ) : (
                      <span>{row.xacNhan || ''}</span>
                    )}
                  </td>
                </tr>
              );
            })}

            {/* FOOTER ROW: TỔNG SỐ GIỜ CÔNG TÁC KHÁC */}
            <tr className="bg-white font-bold h-[28px]">
              <td colSpan={Boolean(onToggleSelectRow) ? 10 : 9} className="px-2 py-1 text-center font-bold text-blue-700 border border-black text-[12px]">
                Tổng số giờ công tác khác (B)
              </td>
              <td className="px-1 py-1 text-center font-bold text-red-600 border border-black text-[12px]">
                {totalOtherHours > 0
                  ? totalOtherHours.toFixed(totalOtherHours % 1 === 0 ? 0 : 2).replace('.', ',')
                  : '-'}
              </td>
              <td className="px-1 py-1 text-center border border-black bg-white"></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

