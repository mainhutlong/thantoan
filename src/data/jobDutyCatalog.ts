/**
 * Danh mục Bảng cấu hình Mã Công việc (Mã CV) & Hệ số giờ quy đổi dùng chung
 * Thiết kế chuẩn hóa dựa trên 34 hàng Công tác khác (Mẫu 04/TTGG - Trường ĐH Tây Đô)
 * - 25 mã đầu tương ứng trực tiếp STT 1 → 25
 * - Mã CVHT tương ứng STT 26 → 34 (3 lớp CVHT × 3 dòng thông số)
 * Dữ liệu được đồng bộ trực tiếp với bảng `dm_cong_tac_khac` trong MySQL.
 */

export type JobDutyUnitType =
  | 'khoa'
  | 'khao_thi'
  | 'tuyen_sinh'
  | 'ctsv'
  | 'phong_thi_nghiem'
  | 'dbcl'
  | 'khac';

export type JobDutyFormulaType = 'STANDARD' | 'CREDIT_MULTIPLIER' | 'CVHT_FORMULA';

export interface JobDutyItem {
  id: string;
  stt: number;
  maCV: string;
  displayCode?: string;
  tenCV: string;
  nhomCV: string;
  nhomCongTacDb?:
    | 'KHAO_THI'
    | 'TUYEN_SINH'
    | 'CO_VAN_HOC_TAP'
    | 'DO_AN_KLTN'
    | 'HOI_DONG_CHUYEN_MON'
    | 'KIEM_NHIEM_KHAC';
  dieuKien: string;
  heSoQuyDoi: number;
  kieuTinh?: JobDutyFormulaType;
  donViQuanLy: JobDutyUnitType;
  trangThai: 'active' | 'inactive';
  ghiChu?: string;
}

export const INITIAL_JOB_DUTIES: JobDutyItem[] = [
  {
    id: 'cv-1',
    stt: 1,
    maCV: 'HDTT',
    displayCode: 'HDTT',
    tenCV: 'Hướng dẫn thực tập',
    nhomCV: 'Hướng dẫn thực tập',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 ngày/1 giáo viên',
    heSoQuyDoi: 2,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa',
  },
  {
    id: 'cv-2',
    stt: 2,
    maCV: 'RDTL',
    displayCode: 'RDTL',
    tenCV: 'Ra đề - Tự luận',
    nhomCV: 'Ra đề',
    nhomCongTacDb: 'KHAO_THI',
    dieuKien: '1 đề + 1 đáp án',
    heSoQuyDoi: 1,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khao_thi',
    trangThai: 'active',
    ghiChu: 'STT 2 (04/TTGG) - Trung tâm Khảo thí quản lý',
  },
  {
    id: 'cv-3',
    stt: 3,
    maCV: 'RDTN',
    displayCode: 'RDTN',
    tenCV: 'Ra đề - Trắc nghiệm',
    nhomCV: 'Ra đề',
    nhomCongTacDb: 'KHAO_THI',
    dieuKien: '1 đề + 1 đáp án',
    heSoQuyDoi: 1.5,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khao_thi',
    trangThai: 'active',
    ghiChu: 'STT 3 (04/TTGG) - Trung tâm Khảo thí quản lý',
  },
  {
    id: 'cv-4',
    stt: 4,
    maCV: 'CTHK',
    displayCode: 'CTHK',
    tenCV: 'Coi thi học kỳ',
    nhomCV: 'Coi thi',
    nhomCongTacDb: 'KHAO_THI',
    dieuKien: '1 ca thi',
    heSoQuyDoi: 0.65,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khao_thi',
    trangThai: 'active',
    ghiChu: 'STT 4 (04/TTGG) - Coi thi kết thúc học phần bậc Đại học',
  },
  {
    id: 'cv-5',
    stt: 5,
    maCV: 'CTHK_SDH',
    displayCode: 'CTHK',
    tenCV: 'Coi thi học kỳ (Khoa sau ĐH)',
    nhomCV: 'Coi thi',
    nhomCongTacDb: 'KHAO_THI',
    dieuKien: '1 ca thi',
    heSoQuyDoi: 1.05,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khao_thi',
    trangThai: 'active',
    ghiChu: 'STT 5 (04/TTGG) - Mã hiển thị CTHK cho Khoa Sau đại học',
  },
  {
    id: 'cv-6',
    stt: 6,
    maCV: 'CBHK',
    displayCode: 'CBHK',
    tenCV: 'Chấm bài học kỳ',
    nhomCV: 'Chấm bài',
    nhomCongTacDb: 'KHAO_THI',
    dieuKien: '1 bài thi',
    heSoQuyDoi: 0.0625,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khao_thi',
    trangThai: 'active',
    ghiChu: 'STT 6 (04/TTGG) - Trung tâm Khảo thí quản lý',
  },
  {
    id: 'cv-7',
    stt: 7,
    maCV: 'HDBT',
    displayCode: 'HDBT',
    tenCV: 'Hướng dẫn bài tập lớn',
    nhomCV: 'Hướng dẫn bài tập lớn',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '3 sinh viên',
    heSoQuyDoi: 1,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 7 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-8',
    stt: 8,
    maCV: 'DAC1',
    displayCode: 'DAC1',
    tenCV: 'Đồ án môn học - Chấm 1',
    nhomCV: 'Đồ án môn học',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 đồ án / 1 SV × Số TC',
    heSoQuyDoi: 1,
    kieuTinh: 'CREDIT_MULTIPLIER',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 8 (04/TTGG) - Công thức: 1 giờ × Số đồ án (SV) × Số TC',
  },
  {
    id: 'cv-9',
    stt: 9,
    maCV: 'DAC2',
    displayCode: 'DAC2',
    tenCV: 'Đồ án môn học - Chấm 2',
    nhomCV: 'Đồ án môn học',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 đồ án / 1 SV × Số TC',
    heSoQuyDoi: 0.5,
    kieuTinh: 'CREDIT_MULTIPLIER',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 9 (04/TTGG) - Công thức: 0.5 giờ × Số đồ án (SV) × Số TC',
  },
  {
    id: 'cv-10',
    stt: 10,
    maCV: 'CDC1',
    displayCode: 'CDC1',
    tenCV: 'Chuyên đề năm 3 - Chấm 1',
    nhomCV: 'Chuyên đề năm 3',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '3 sinh viên',
    heSoQuyDoi: 5,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 10 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-11',
    stt: 11,
    maCV: 'CDC2',
    displayCode: 'CDC2',
    tenCV: 'Chuyên đề năm 3 - Chấm 2',
    nhomCV: 'Chuyên đề năm 3',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '3 sinh viên',
    heSoQuyDoi: 1,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 11 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-12',
    stt: 12,
    maCV: 'NLC1',
    displayCode: 'NLC1',
    tenCV: 'Niên luận - Chấm 1',
    nhomCV: 'Niên luận',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 4,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 12 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-13',
    stt: 13,
    maCV: 'NLC2',
    displayCode: 'NLC2',
    tenCV: 'Niên luận - Chấm 2',
    nhomCV: 'Niên luận',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 1.5,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 13 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-14',
    stt: 14,
    maCV: 'TTC1',
    displayCode: 'TTC1',
    tenCV: 'Thực tập tốt nghiệp - Chấm 1',
    nhomCV: 'Thực tập tốt nghiệp',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 4,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 14 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-15',
    stt: 15,
    maCV: 'TTC2',
    displayCode: 'TTC2',
    tenCV: 'Thực tập tốt nghiệp - Chấm 2',
    nhomCV: 'Thực tập tốt nghiệp',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 1,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 15 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-16',
    stt: 16,
    maCV: 'HDDA',
    displayCode: 'HDDA',
    tenCV: 'Đồ án, khóa luận đại học - Hướng dẫn chấm',
    nhomCV: 'Đồ án, khóa luận đại học',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 12,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 16 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-17',
    stt: 17,
    maCV: 'PBDA',
    displayCode: 'PBDA',
    tenCV: 'Đồ án, khóa luận đại học - Phản biện',
    nhomCV: 'Đồ án, khóa luận đại học',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 3,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 17 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-18',
    stt: 18,
    maCV: 'CTHD',
    displayCode: 'CTHD',
    tenCV: 'Hội đồng đồ án, khóa luận đại học - Chủ tịch hội đồng',
    nhomCV: 'Hội đồng đồ án, khóa luận đại học',
    nhomCongTacDb: 'HOI_DONG_CHUYEN_MON',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 1.5,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 18 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-19',
    stt: 19,
    maCV: 'TKHD',
    displayCode: 'TKHD',
    tenCV: 'Hội đồng đồ án, khóa luận đại học - Thư ký hội đồng',
    nhomCV: 'Hội đồng đồ án, khóa luận đại học',
    nhomCongTacDb: 'HOI_DONG_CHUYEN_MON',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 1,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 19 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-20',
    stt: 20,
    maCV: 'HTL1',
    displayCode: 'HTL1',
    tenCV: 'Hướng dẫn chấm tiểu luận - Chấm 1',
    nhomCV: 'Hướng dẫn chấm tiểu luận',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 6,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 20 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-21',
    stt: 21,
    maCV: 'HTL2',
    displayCode: 'HTL2',
    tenCV: 'Hướng dẫn chấm tiểu luận - Chấm 2',
    nhomCV: 'Hướng dẫn chấm tiểu luận',
    nhomCongTacDb: 'DO_AN_KLTN',
    dieuKien: '1 sinh viên',
    heSoQuyDoi: 1.5,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 21 (04/TTGG) - Khoa chuyên môn quản lý',
  },
  {
    id: 'cv-22',
    stt: 22,
    maCV: 'QPTN',
    displayCode: 'QPTN',
    tenCV: 'Quản lý phòng thí nghiệm',
    nhomCV: 'Quản lý phòng thí nghiệm',
    nhomCongTacDb: 'KIEM_NHIEM_KHAC',
    dieuKien: '1 năm',
    heSoQuyDoi: 40,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'phong_thi_nghiem',
    trangThai: 'active',
    ghiChu: 'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm',
  },
  {
    id: 'cv-23',
    stt: 23,
    maCV: 'CTDG',
    displayCode: 'CTDG',
    tenCV: 'Công tác dự giờ',
    nhomCV: 'Công tác dự giờ',
    nhomCongTacDb: 'KIEM_NHIEM_KHAC',
    dieuKien: '1 lần',
    heSoQuyDoi: 1,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 23 (04/TTGG) - Có biên bản dự giờ',
  },
  {
    id: 'cv-24',
    stt: 24,
    maCV: 'TGHG',
    displayCode: 'TGHG',
    tenCV: 'Tham gia hội giảng',
    nhomCV: 'Tham gia hội giảng',
    nhomCongTacDb: 'KIEM_NHIEM_KHAC',
    dieuKien: '1 lần',
    heSoQuyDoi: 1,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'khoa',
    trangThai: 'active',
    ghiChu: 'STT 24 (04/TTGG) - Hội giảng cấp Khoa / Trường',
  },
  {
    id: 'cv-25',
    stt: 25,
    maCV: 'CTTS',
    displayCode: 'CTTS',
    tenCV: 'Công tác tuyển sinh',
    nhomCV: 'Công tác tuyển sinh',
    nhomCongTacDb: 'TUYEN_SINH',
    dieuKien: '1 ngày',
    heSoQuyDoi: 2.5,
    kieuTinh: 'STANDARD',
    donViQuanLy: 'tuyen_sinh',
    trangThai: 'active',
    ghiChu: 'STT 25 (04/TTGG) - Phòng Tuyển sinh và Truyền thông quản lý',
  },
  {
    id: 'cv-26',
    stt: 26,
    maCV: 'CVHT',
    displayCode: 'CVHT',
    tenCV: 'Cố vấn học tập (Loại A/B, Sĩ số lớp, Số học kỳ)',
    nhomCV: 'Cố vấn học tập',
    nhomCongTacDb: 'CO_VAN_HOC_TAP',
    dieuKien: 'Định mức (A:30-45 / B:20-35) × Số HK / 3',
    heSoQuyDoi: 0,
    kieuTinh: 'CVHT_FORMULA',
    donViQuanLy: 'ctsv',
    trangThai: 'active',
    ghiChu: 'STT 26-34 (04/TTGG) - Tính động theo thuật toán Cố vấn học tập (tối đa 3 lớp/GV)',
  },
];

/**
 * Tra cứu thông tin Mã công việc
 */
export function findJobDutyByCode(maCV: string, catalog = INITIAL_JOB_DUTIES): JobDutyItem | undefined {
  const code = maCV.trim().toUpperCase();
  return catalog.find(
    (c) => c.maCV.toUpperCase() === code || (c.displayCode && c.displayCode.toUpperCase() === code)
  );
}

/**
 * Tính số giờ quy chuẩn tự động dựa trên Mã CV, Số lượng (và Số tín chỉ cho Đồ án môn học DAC1/DAC2)
 */
export function calculateDutyHours(
  maCV: string,
  soLuong: number,
  catalog = INITIAL_JOB_DUTIES,
  soTinChi = 1
): number {
  const item = findJobDutyByCode(maCV, catalog);
  if (!item || !soLuong || isNaN(soLuong)) return 0;
  const upper = maCV.trim().toUpperCase();
  const isCreditMultiplier =
    item.kieuTinh === 'CREDIT_MULTIPLIER' || upper === 'DAC1' || upper === 'DAC2';
  const multiplier = isCreditMultiplier && soTinChi > 0 ? soTinChi : 1;
  return Number((item.heSoQuyDoi * soLuong * multiplier).toFixed(2));
}

export interface AdvisorCalculationResult {
  dinhMuc: number;
  tongGio: number | null;
}

/**
 * Thuật toán tính giờ chuẩn Cố vấn học tập TDU:
 * - LoaiCV = "A": SoSV <= 50 -> 30; <= 80 -> 35; <= 110 -> 40; > 110 -> 45
 * - LoaiCV = "B": SoSV <= 50 -> 20; <= 80 -> 25; <= 110 -> 30; > 110 -> 35
 * - TongGioCoVan = DinhMuc * SoHK / 3
 */
export function calculateAdvisorHours(
  loaiCV: string | number | '',
  soSVInput: string | number | '',
  soHKInput: string | number | ''
): AdvisorCalculationResult {
  const normalizedType = String(loaiCV ?? '')
    .trim()
    .toUpperCase()
    .replace(/^LOẠI\s*/i, '')
    .replace(/^LOAI\s*/i, '');

  const isTierA =
    normalizedType === 'A' ||
    normalizedType === 'A+' ||
    normalizedType.includes('XUẤT SẮC') ||
    normalizedType.includes('XUAT SAC');
  const isTierB =
    normalizedType === 'B' ||
    normalizedType.includes('TỐT') ||
    normalizedType.includes('TOT') ||
    normalizedType.includes('KHÁ') ||
    normalizedType.includes('KHA') ||
    normalizedType.includes('HOÀN THÀNH') ||
    normalizedType.includes('HOAN THANH');

  const hasSoSV = soSVInput !== '' && soSVInput !== null && soSVInput !== undefined;
  const soSV = hasSoSV ? Number(soSVInput) : NaN;

  let dinhMuc = 0;
  if (hasSoSV && !isNaN(soSV) && soSV > 0) {
    if (isTierA) {
      if (soSV <= 50) dinhMuc = 30;
      else if (soSV <= 80) dinhMuc = 35;
      else if (soSV <= 110) dinhMuc = 40;
      else dinhMuc = 45;
    } else if (isTierB) {
      if (soSV <= 50) dinhMuc = 20;
      else if (soSV <= 80) dinhMuc = 25;
      else if (soSV <= 110) dinhMuc = 30;
      else dinhMuc = 35;
    }
  }

  const hasSoHK = soHKInput !== '' && soHKInput !== null && soHKInput !== undefined;
  const soHK = hasSoHK ? Number(soHKInput) : NaN;

  if (dinhMuc > 0 && hasSoHK && !isNaN(soHK) && soHK > 0) {
    return {
      dinhMuc,
      tongGio: Number(((dinhMuc * soHK) / 3).toFixed(2)),
    };
  }

  return { dinhMuc, tongGio: null };
}
