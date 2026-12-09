import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Trash2,
  Building2,
  FileWarning,
  Check,
  ShieldCheck,
  GitCompare,
  Lock,
  History,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { TeachingRecord, AppMode, PaymentRuleConfig, DepartmentUnit, PeriodStatus } from '../types';
import { useConfirmDelete } from '../context/ConfirmDialogContext';
import { downloadDepartmentExcelTemplateLive, downloadJobDutyExcelTemplateLive, saveWorkbookToFile, stripAcademicTitle } from '../utils/excelTemplateGenerator';
import {
  INITIAL_JOB_DUTIES,
  JobDutyItem,
  findJobDutyByCode,
  calculateDutyHours,
  calculateAdvisorHours,
} from '../data/jobDutyCatalog';
import {
  TDU_ORGANIZATION_UNITS,
  findOrganizationUnit,
  findPersonnelByCode,
  validatePersonnelBySelectedUnit,
  PersonnelRowValidationResult,
  OrganizationUnit,
  UnitBlockCategory,
} from '../data/personnelCatalog';

interface ValidationError {
  row: number;
  col: string;
  message: string;
  type: 'error' | 'warning' | 'duplicate';
}

interface OtherDutyRowError {
  rowNumber: number;
  maGV: string;
  hoTen: string;
  maCV: string;
  reason: string;
  note: string;
}

const OTHER_DUTY_DEPTS: DepartmentUnit[] = [
  'khao_thi',
  'tuyen_sinh',
  'co_van_hoc_tap',
  'cong_tac_khac',
  'do_an',
];

const KNOWN_TEMPLATE_VARIABLE_KEYS = new Set([
  'stt',
  'id_ky',
  'dot_id',
  'ma_giang_vien',
  'ma_gv',
  'ma_nhan_su',
  'ho_va_ten',
  'ho_ten',
  'ten_gv',
  'hoc_vi',
  'hoc_ky',
  'nam_hoc',
  'don_vi',
  'khoa_bo_mon',
  'ma_cv',
  'ten_cv',
  'ten_nhiem_vu',
  'so_luong',
  'so_tin_chi',
  'lop_phu_trach_cvht',
  'lop_cvht',
  'xep_loai',
  'so_sinh_vien',
  'so_hk',
  'dia_ban',
  'so_ngay_cong_tac',
  'dien_giai_1',
  'dien_giai_2',
  'dien_giai_3',
  'ghi_chu',
  'so_gio_quy_doi',
  'dot_thanh_toan',
]);

const normalizeFieldKey = (val: any): string =>
  String(val ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');

const normalizeHeaderStr = (val: any): string =>
  String(val ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

/** Kiểm tra xem 1 hàng có phải là "hàng biến kỹ thuật" (VD: stt | ma_giang_vien | ho_va_ten | so_luong...) hay không */
const isSystemKeyRow = (row: any): boolean => {
  if (!Array.isArray(row)) return false;
  let knownHits = 0;
  let snakeHits = 0;
  for (const cell of row) {
    const k = normalizeFieldKey(cell);
    if (!k) continue;
    if (KNOWN_TEMPLATE_VARIABLE_KEYS.has(k)) {
      knownHits++;
      if (k.includes('_')) snakeHits++;
    }
  }
  return knownHits >= 3 && snakeHits >= 2;
};

/** Tìm vị trí cột: ưu tiên khớp CHÍNH XÁC biến ở hàng biến kỹ thuật trước, sau đó mới fallback theo tiêu đề tiếng Việt */
const bindExcelColumn = (
  headers: any[],
  fieldKeys: any[] | undefined,
  exactKeys: string[],
  headerKeywords: string[],
  fallback = -1,
  exactHeaderOnly = false
): number => {
  if (Array.isArray(fieldKeys) && fieldKeys.length > 0 && exactKeys.length > 0) {
    const normKeys = fieldKeys.map((k) => normalizeFieldKey(k));
    for (const ek of exactKeys) {
      const target = normalizeFieldKey(ek);
      const foundKeyIdx = normKeys.findIndex((k) => k === target);
      if (foundKeyIdx !== -1) return foundKeyIdx;
    }
  }
  const normHeaders = (headers || []).map((h) => normalizeHeaderStr(h));
  for (const kw of headerKeywords) {
    const foundIdx = normHeaders.findIndex((h) => (exactHeaderOnly ? h === kw : h === kw || h.includes(kw)));
    if (foundIdx !== -1) return foundIdx;
  }
  return fallback;
};

const resolveImportColumns = (
  headers: any[],
  fieldKeys: any[] | undefined,
  mappedDepartmentUnit: DepartmentUnit
) => {
  const bind = (
    exactKeys: string[],
    headerKeywords: string[],
    fallback = -1,
    exactHeaderOnly = false
  ) => bindExcelColumn(headers, fieldKeys, exactKeys, headerKeywords, fallback, exactHeaderOnly);

  const colMaGV = bind(
    ['ma_giang_vien', 'ma_gv', 'ma_nhan_su', 'ma_can_bo'],
    ['magv', 'manhansu', 'magiangvien', 'ma', 'manhanvien', 'macanbo'],
    1
  );
  const colHoTen = bind(
    ['ho_va_ten', 'ho_ten', 'ten_gv', 'ten_giang_vien'],
    ['hoten', 'hovaten', 'tengv', 'giangvien', 'tengiangvien', 'hotengiangvien'],
    2
  );
  const colHocVi = bind(
    ['hoc_vi', 'hoc_ham', 'chuc_danh'],
    ['hocvi', 'hocham', 'chucdanh', 'hochocvi', 'hochamhocvi'],
    mappedDepartmentUnit === 'nckh' ? 3 : mappedDepartmentUnit === 'dao_tao' ? 12 : -1
  );
  const colKhoa = bind(
    ['don_vi', 'khoa_bo_mon', 'khoa', 'bo_mon', 'phong_ban'],
    ['donvi', 'khoabomon', 'khoa', 'bomon', 'phongban'],
    mappedDepartmentUnit === 'nckh' ? 4 : mappedDepartmentUnit === 'dao_tao' ? 13 : -1
  );
  const colHocPhan = bind(
    [
      'ten_cv',
      'ten_nhiem_vu',
      'ten_cong_viec',
      'noi_dung',
      'noi_dung_cong_tac',
      'ten_bai_bao',
      'ten_bai_seminar',
      'ten_de_tai',
      'ten_hoc_phan',
    ],
    [
      'tenbaibaokhoahoc',
      'tenbaibao',
      'tenbaibaocaoseminar',
      'tenbaiseminar',
      'tendetainckh',
      'tendetai',
      'tenbai',
      'baibao',
      'seminar',
      'detai',
      'tencongtrinh',
      'mongiangday',
      'tenhocphan',
      'hocphan',
      'tenmon',
      'monhoc',
      'nhiemvu',
      'tencongviec',
      'tencv',
      'luanvan',
      'noidungnckh',
      'noidung',
    ],
    mappedDepartmentUnit === 'nckh' ? 5 : mappedDepartmentUnit === 'dao_tao' ? 3 : -1
  );
  const colNoiDung = bind(
    ['ten_cv', 'ten_nhiem_vu', 'ten_cong_viec', 'noi_dung', 'noi_dung_cong_tac'],
    ['nhiemvu', 'tencongviec', 'tencv', 'noidung', 'congviec'],
    -1
  );
  const colMaLop = bind(
    ['ma_lop', 'ma_lop_hp', 'ma_de_tai', 'lop_phu_trach_cvht', 'lop'],
    ['lop', 'malophocphan', 'malop', 'lophp', 'madetai', 'soissn', 'mabaibao', 'maseminar'],
    -1
  );
  const colTheLoaiNCKH = bind(
    ['the_loai_nckh', 'the_loai'],
    ['theloainckh', 'theloai', 'loaihinhnckh', 'loaihoatdong', 'loai'],
    -1
  );
  const colGioQCNCKH = bind(
    ['so_gio_quy_doi', 'gio_quy_chuan', 'so_tiet_qc'],
    ['sogioquydoi', 'gioquydoi', 'sotietquydoi', 'tietquydoi', 'sogioqcnckh', 'soqc', 'sotietqcquydoi', 'sogio', 'sotiet'],
    mappedDepartmentUnit === 'nckh' ? 6 : -1
  );
  const colDienGiai1 = bind(['dien_giai_1'], ['diengiai1', 'diengia1'], -1);
  const colDienGiai2 = bind(['dien_giai_2'], ['diengiai2', 'diengia2'], -1);
  const colDienGiai3 = bind(['dien_giai_3'], ['diengiai3', 'diengia3'], -1);
  const colGhiChu = bind(
    ['ghi_chu', 'ghi_chu_ap_dung'],
    ['ghichu', 'ghichuvaitro', 'vaitro', 'note', 'chuthich'],
    mappedDepartmentUnit === 'nckh' ? 10 : -1
  );
  const colMucDoHoanThanh = bind(['muc_do_hoan_thanh'], ['mucdohoanthanh', 'hoanthanh', 'mucdo'], -1);
  const colMaCV = bind(['ma_cv', 'ma_cong_viec', 'ma_nhiem_vu'], ['macv', 'macongviec', 'manhiemvu', 'macongtac'], -1);
  const colSoLuong = bind(
    ['so_luong', 'so_luot', 'so_bai', 'so_de'],
    ['soluong', 'soluongsv', 'sosinhvienlop', 'sosinhvien', 'sisosinhvien', 'sisolop', 'siso', 'sosv', 'songay', 'soluot', 'sobai', 'sode', 'sl'],
    -1
  );
  const colSinhVien = bind(
    ['so_sinh_vien', 'si_so', 'so_sv'],
    ['sosinhvienlop', 'sosinhvien', 'sosv', 'sisosinhvien', 'sisolop', 'siso', 'tongsv', 'tongsinhvien'],
    mappedDepartmentUnit === 'dao_tao' ? 5 : -1
  );
  const colSiSoCVHT = colSinhVien !== -1 ? colSinhVien : colSoLuong;
  const colDieuKien = bind(['dieu_kien', 'don_vi_tinh', 'dinh_muc'], ['dieukien', 'donvitinh', 'dinhmuc', 'dvt'], -1);
  const colCanCu = bind(['can_cu', 'quyet_dinh'], ['cancu', 'thoigian', 'quyetdinh', 'soqd', 'thoigianphancong'], -1);
  const colNhom = bind(['so_nhom'], ['sonhom', 'nhom'], mappedDepartmentUnit === 'dao_tao' ? 6 : -1);
  const colGioMH = bind(['so_gio_mh'], ['sogiomonhoc', 'giomonhoc', 'giomh'], mappedDepartmentUnit === 'dao_tao' ? 7 : -1);
  const colThucGiang = bind(
    ['thuc_giang', 'so_gio_thuc_giang', 'so_gio_quy_doi', 'gio_quy_chuan', 'so_tiet_qc'],
    ['sogiothucgiang', 'thucgiang', 'giothucgiang', 'sogioquydoi', 'gioquydoi', 'tietquydoi', 'sogio', 'sotietqcquydoi', 'sotietqctutinh', 'sotietdinhmucqc', 'sotietqc', 'gioqc'],
    mappedDepartmentUnit === 'dao_tao' ? 8 : -1
  );
  const colHsLop = bind(['hs_lop'], ['hesolopnhom', 'hesolop', 'hesonhom', 'hslop'], mappedDepartmentUnit === 'dao_tao' ? 9 : -1);
  const colHsTC = bind(['hs_tc'], ['hesotinchi', 'hesotc', 'hstc'], mappedDepartmentUnit === 'dao_tao' ? 10 : -1);
  const colPhanLoai = bind(['phan_loai'], ['phanloaigiangday', 'phanloai', 'loaihinh', 'hinhthuc'], mappedDepartmentUnit === 'dao_tao' ? 11 : -1);
  const colSTK = bind(['so_tk', 'stk'], ['sotaikhoan', 'sotk', 'stk', 'taikhoan'], mappedDepartmentUnit === 'dao_tao' ? 14 : -1);
  const colNganHang = bind(['ngan_hang'], ['nganhang'], mappedDepartmentUnit === 'dao_tao' ? 15 : -1);
  const colDot = bind(['dot_thanh_toan'], ['dotthanhtoan', 'dot'], mappedDepartmentUnit === 'dao_tao' ? 16 : -1);
  const colIdKy = bind(['id_ky', 'dot_id'], ['idky', 'dotid', 'idkythanhtoan'], -1);
  const colHocKy = bind(['hoc_ky'], ['hocky', 'hk'], -1, true);
  const colNamHoc = bind(['nam_hoc'], ['namhoc'], -1);
  const colNgaySinh = bind(['ngay_sinh'], ['ngaysinh', 'sinh'], -1);
  const colCCCD = bind(['so_cccd', 'cccd'], ['socccd', 'cccd', 'cmnd', 'cancuoc'], -1);
  const colLT = bind(['tiet_lt', 'so_tiet_lt'], ['tietlythuyet', 'tietlt', 'lythuyet', 'lt'], -1);
  const colTH = bind(['tiet_th', 'so_tiet_th'], ['tietthuchanh', 'tietth', 'thuchanh', 'th'], -1);
  const colTinChi = bind(['so_tin_chi', 'tin_chi', 'so_tc'], ['sotinchi', 'tinchi', 'sotc', 'tc'], -1);
  const colXepLoai = bind(['xep_loai', 'xep_loai_cvht'], ['xeploaicovan', 'xeploai', 'loaicv', 'loaicvht', 'danhgia', 'ketqua'], -1);
  const colSoHK = bind(['so_hk', 'so_hoc_ky', 'so_hoc_ky_cvht'], ['sohockycovan', 'sohocky', 'sohk', 'thoigiancovan'], -1);
  const colLopCVHT = bind(
    ['lop_phu_trach_cvht', 'lop_cvht', 'lop_co_van'],
    ['lopphutrachcvht', 'lopphutrach', 'lopcvht', 'lopcovan', 'lopsinhvien', 'tenlop', 'malop', 'lophoc', 'dslop', 'lop'],
    -1
  );
  const colSoNgay = bind(['so_ngay_cong_tac', 'so_ngay'], ['songaycongtac', 'songay'], -1);
  const colDiaBan = bind(['dia_ban', 'dia_ban_tuyen_sinh'], ['diaban', 'truongthpt'], -1);

  return {
    colMaGV,
    colHoTen,
    colHocVi,
    colKhoa,
    colHocPhan,
    colNoiDung,
    colMaLop,
    colTheLoaiNCKH,
    colGioQCNCKH,
    colDienGiai1,
    colDienGiai2,
    colDienGiai3,
    colGhiChu,
    colMucDoHoanThanh,
    colMaCV,
    colSoLuong,
    colSinhVien,
    colSiSoCVHT,
    colDieuKien,
    colCanCu,
    colNhom,
    colGioMH,
    colThucGiang,
    colHsLop,
    colHsTC,
    colPhanLoai,
    colSTK,
    colNganHang,
    colDot,
    colIdKy,
    colHocKy,
    colNamHoc,
    colNgaySinh,
    colCCCD,
    colLT,
    colTH,
    colTinChi,
    colXepLoai,
    colSoHK,
    colLopCVHT,
    colSoNgay,
    colDiaBan,
    pinnedKeyCount: Array.isArray(fieldKeys)
      ? fieldKeys.filter((k) => KNOWN_TEMPLATE_VARIABLE_KEYS.has(normalizeFieldKey(k))).length
      : 0,
  };
};

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportTeaching: (
    records: TeachingRecord[],
    isAppend: boolean,
    fileName?: string,
    appendStrategy?: 'skip_existing' | 'upsert_existing' | 'insert_all',
    replaceScope?: 'matched' | 'unit'
  ) => void | Promise<{ success: boolean; inserted?: number; message?: string } | void>;
  isAppendMode: boolean;
  appMode: AppMode;
  currentRecords: TeachingRecord[];
  config: PaymentRuleConfig;
  departmentUnit: DepartmentUnit;
  onDepartmentChange: (dept: DepartmentUnit) => void;
  currentPeriodName?: string;
  onDownloadTemplate?: () => void;
  nckhTab?: 'all' | 'bai_bao' | 'seminar' | 'de_tai';
  targetFaculty?: string;
  targetJobDuty?: JobDutyItem | null;
  periodStatus?: PeriodStatus;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  isOpen,
  onClose,
  onImportTeaching,
  isAppendMode,
  currentRecords,
  config,
  departmentUnit,
  onDepartmentChange,
  currentPeriodName = 'Học kỳ 1 2026-2027',
  onDownloadTemplate,
  nckhTab = 'all',
  targetFaculty = 'all',
  targetJobDuty = null,
  periodStatus = 'draft',
}) => {
  const { confirmDelete } = useConfirmDelete();
  // 1. Quản lý Đơn vị đang stick chọn theo 4 Khối
  const [selectedUnitId, setSelectedUnitId] = useState<string>('pb_dao_tao');
  const [selectedBlockTab, setSelectedBlockTab] = useState<UnitBlockCategory>('khoi_phong_ban');

  // 2. Quản lý File và ma trận dữ liệu
  const [file, setFile] = useState<File | null>(null);
  const [rawWorkbookData, setRawWorkbookData] = useState<{
    headers: string[];
    fieldKeys?: string[];
    headerRowIdx: number;
    rows: any[][];
  } | null>(null);

  // 3. Quản lý Lỗi kiểm tra đơn vị và cảnh báo
  const [unitValidationErrors, setUnitValidationErrors] = useState<PersonnelRowValidationResult[]>([]);
  const [otherDutyErrors, setOtherDutyErrors] = useState<OtherDutyRowError[]>([]);
  const [otherDutyWarnings, setOtherDutyWarnings] = useState<OtherDutyRowError[]>([]);
  const [skippedEmptyTemplateCount, setSkippedEmptyTemplateCount] = useState<number>(0);
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [generalValidationErrors, setGeneralValidationErrors] = useState<ValidationError[]>([]);
  const [ignoreUnitErrors, setIgnoreUnitErrors] = useState<boolean>(false);

  const [fileError, setFileError] = useState<string | null>(null);
  const [localAppendMode, setLocalAppendMode] = useState<boolean>(isAppendMode);
  const [replaceModeScope, setReplaceModeScope] = useState<'matched' | 'unit'>('matched');
  const [appendDuplicateStrategy, setAppendDuplicateStrategy] = useState<
    'skip_existing' | 'upsert_existing' | 'insert_all'
  >('skip_existing');
  const [showOverlapPreviewModal, setShowOverlapPreviewModal] = useState<boolean>(false);
  const [overlapPreviewOnlyChanged, setOverlapPreviewOnlyChanged] = useState<boolean>(false);
  const [recentSameFileWarning, setRecentSameFileWarning] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    errorCount: number;
    errors: OtherDutyRowError[];
    warnings: OtherDutyRowError[];
    fileName: string;
    message?: string;
  } | null>(null);

  // 4. Quản lý Ô / Dialog Xác nhận lần cuối trước khi Import & Danh mục Mã CV + Nhân sự từ MySQL
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);
  const [sharedJobDuties, setSharedJobDuties] = useState<JobDutyItem[]>(INITIAL_JOB_DUTIES);
  const [livePersonnelMap, setLivePersonnelMap] = useState<
    Map<string, { maNhanSu: string; hoTen: string; hocVi: string; donVi: string }>
  >(new Map());

  // Chế độ Công tác khác gọn nhẹ: không bắt chọn Khoa/Đơn vị, kiểm tra & báo cáo dòng đúng/sai ngay dưới nút Import
  const isOtherDutyMode = OTHER_DUTY_DEPTS.includes(departmentUnit);

  // Đồng bộ danh mục Mã CV & Nhân sự dùng chung từ MySQL khi mở Import
  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/job-duties')
      .then((res) => res.json())
      .then((res) => {
        if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
          setSharedJobDuties(res.data);
        }
      })
      .catch(() => {});

    fetch('/api/users')
      .then((res) => res.json())
      .then((res) => {
        if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
          const map = new Map<string, { maNhanSu: string; hoTen: string; hocVi: string; donVi: string }>();
          res.data.forEach((u: any) => {
            const code = String(u?.maNhanSu || '').trim().toUpperCase();
            if (code) {
              map.set(code, {
                maNhanSu: String(u.maNhanSu).trim(),
                hoTen: stripAcademicTitle(String(u.hoTen || '')),
                hocVi: String(u.hocVi || u.hocHam || 'ThS').trim(),
                donVi: String(u.donVi || 'Trường ĐH Tây Đô').trim(),
              });
            }
          });
          setLivePersonnelMap(map);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  // Đồng bộ props append mode
  useEffect(() => {
    setLocalAppendMode(isAppendMode);
    setReplaceModeScope('matched');
    setAppendDuplicateStrategy('skip_existing');
  }, [isAppendMode, isOpen]);

  // Đồng bộ selectedUnitId khi props departmentUnit thay đổi
  useEffect(() => {
    if (departmentUnit) {
      if (departmentUnit === 'dao_tao') setSelectedUnitId('pb_dao_tao');
      else if (departmentUnit === 'khao_thi') setSelectedUnitId('tt_khao_thi_dbcl');
      else if (departmentUnit === 'nckh') setSelectedUnitId('pb_qlkh_htqt');
      else if (departmentUnit === 'tuyen_sinh') setSelectedUnitId('pb_tuyen_sinh_truyen_thong');
      else if (departmentUnit === 'co_van_hoc_tap') setSelectedUnitId('pb_ctct_qlsv');
      else if (departmentUnit === 'cong_tac_khac') setSelectedUnitId('pb_quan_tri_thiet_bi');
      else if (departmentUnit === 'all') setSelectedUnitId('all');
    }
  }, [departmentUnit]);

  // Reset toàn bộ state khi đóng/mở modal
  useEffect(() => {
    if (isOpen) {
      setFile(null);
      setRawWorkbookData(null);
      setParsedRows([]);
      setUnitValidationErrors([]);
      setOtherDutyErrors([]);
      setOtherDutyWarnings([]);
      setSkippedEmptyTemplateCount(0);
      setGeneralValidationErrors([]);
      setIgnoreUnitErrors(false);
      setFileError(null);
      setIsConfirmOpen(false);
      setIsImporting(false);
      setImportResult(null);
      setShowOverlapPreviewModal(false);
      setOverlapPreviewOnlyChanged(false);
      setRecentSameFileWarning(null);
    }
  }, [isOpen]);

  // Thông tin đơn vị hiện tại đang stick chọn
  const currentSelectedUnit = useMemo<OrganizationUnit>(() => {
    return findOrganizationUnit(selectedUnitId) || TDU_ORGANIZATION_UNITS[0];
  }, [selectedUnitId]);

  // Chuẩn hóa chuỗi tìm kiếm không dấu
  const normalizeStr = (s: any) =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');

  // Map đơn vị stick chọn sang DepartmentUnit tương ứng cho việc tính thù lao & tải file mẫu
  const mappedDepartmentUnit: DepartmentUnit = useMemo(() => {
    if (isOtherDutyMode) return departmentUnit;
    return currentSelectedUnit.mappedDeptUnit || 'dao_tao';
  }, [isOtherDutyMode, departmentUnit, currentSelectedUnit]);

  // Meta thông tin file mẫu
  const departmentMeta: { [key in DepartmentUnit]: { name: string; task: string; sample: string } } = {
    dao_tao: {
      name: 'Phòng Đào tạo',
      task: 'Giờ giảng dạy lý thuyết, thực hành, bài tập',
      sample: 'Mau_Thanh_Toan_Gio_Giang_TDU.xlsx',
    },
    khao_thi: {
      name: 'Trung tâm Khảo thí và Đảm bảo chất lượng',
      task: 'Coi thi, chấm thi tự luận/trắc nghiệm, ra đề thi',
      sample: 'Mau_Khao_Thi_Coi_Cham_Thi_TDU.xlsx',
    },
    do_an: {
      name: 'Đồ án & Khóa luận tốt nghiệp',
      task: 'Hướng dẫn thực tập, BTL, đồ án môn học, khóa luận tốt nghiệp',
      sample: 'Mau_Do_An_Khoa_Luan_Tot_Nghiep_TDU.xlsx',
    },
    tuyen_sinh: {
      name: 'Phòng Tuyển sinh và Truyền thông',
      task: 'Công tác tư vấn tuyển sinh THPT, ngày hội hướng nghiệp',
      sample: 'Mau_Tuyen_Sinh_Truyen_Thong_TDU.xlsx',
    },
    nckh: {
      name: 'Phòng Quản lý khoa học – Hợp tác quốc tế',
      task: 'Nghiên cứu khoa học, bài báo quốc tế, đề tài khoa học',
      sample:
        nckhTab === 'bai_bao'
          ? 'Mau_NCKH_Bai_Bao_Khoa_Hoc_TDU_2026_2027.xlsx'
          : nckhTab === 'seminar'
          ? 'Mau_NCKH_Seminar_Chuyen_De_TDU_2026_2027.xlsx'
          : 'Mau_NCKH_De_Tai_Nghien_Cuu_TDU_2026_2027.xlsx',
    },
    co_van_hoc_tap: {
      name: 'Phòng Công tác Chính trị - Quản lý Sinh viên',
      task: 'Kê khai công tác cố vấn học tập, quản lý lớp sinh viên',
      sample: 'Mau_Co_Van_Hoc_Tap_TDU.xlsx',
    },
    cong_tac_khac: {
      name: 'Khoa quản lý (Đồ án, CVHT, PTN, ĐBCL...)',
      task: 'Kê khai Khoa quản lý: Hướng dẫn thực tập, đồ án, KLTN, cố vấn học tập, PTN, ĐBCL...',
      sample: 'Mau_Cong_Tac_Khac_TDU_2026_2027.xlsx',
    },
    all: {
      name: 'Toàn trường (Tổng hợp)',
      task: 'Tổng hợp các hoạt động đào tạo toàn trường',
      sample: 'Mau_Ke_Khai_Tong_Hop_TDU.xlsx',
    },
  };

  const currentDeptMeta = departmentMeta[mappedDepartmentUnit] || departmentMeta.dao_tao;

  /**
   * ĐỘNG CƠ PHÂN TÍCH & ĐỐI SOÁT ĐƠN VỊ:
   * Tự động duyệt qua dữ liệu dòng và kiểm tra tính hợp lệ của mã nhân sự so với đơn vị được stick chọn.
   */
  const validateRowsAgainstUnit = useCallback(
    (rows: any[][], headers: string[], headerRowIdx: number, unitId: string, fieldKeys?: string[]) => {
      const {
        colMaGV,
        colHoTen,
        colMaLop,
        colThucGiang,
        colLT,
        colTH,
        colMaCV,
        colSoLuong,
        colSiSoCVHT,
        colTinChi,
        colXepLoai,
        colSoHK,
        colLopCVHT,
        colSoNgay,
        colKhoa,
        colNoiDung,
        colDiaBan,
        colDienGiai1,
        colDienGiai2,
        colDienGiai3,
        colGhiChu,
      } = resolveImportColumns(headers, fieldKeys, mappedDepartmentUnit);

      const unitErrors: PersonnelRowValidationResult[] = [];
      const otherErrors: OtherDutyRowError[] = [];
      const otherWarnings: OtherDutyRowError[] = [];
      const generalErrors: ValidationError[] = [];
      const cvhtCountsByGv: Record<string, number> = {};
      const seenOtherDutyKeys = new Map<string, number>();

      const processed = rows.map((row: any, idx: number) => {
        const rowNum = headerRowIdx + 2 + idx;

        const rawMaGV = String(row[colMaGV] || '').trim();
        const rawHoTen = stripAcademicTitle(String(row[colHoTen] || '').trim());
        const rawKhoa = colKhoa !== -1 && row[colKhoa] ? String(row[colKhoa]).trim() : '';
        const maLop = String(
          (colMaLop !== -1 && row[colMaLop]) ||
            (mappedDepartmentUnit === 'nckh' ? `NCKH_${idx + 1}` : `HP_${idx + 1}`)
        ).trim();
        const thucGiang = colThucGiang !== -1 ? Number(row[colThucGiang]) || 0 : 0;
        const lt = Number(colLT !== -1 ? row[colLT] : 0) || 0;
        const th = Number(colTH !== -1 ? row[colTH] : 0) || 0;
        const rawMaCV = colMaCV !== -1 && row[colMaCV] ? String(row[colMaCV]).trim().toUpperCase() : '';
        const rawSLStr = colSoLuong !== -1 && row[colSoLuong] !== undefined && row[colSoLuong] !== null ? String(row[colSoLuong]).trim() : '';
        const rawSL = rawSLStr !== '' ? Number(rawSLStr) : 0;
        const rawTCStr = colTinChi !== -1 && row[colTinChi] !== undefined && row[colTinChi] !== null ? String(row[colTinChi]).trim() : '';
        const rawTCInput = rawTCStr !== '' ? Number(rawTCStr) : 0;
        const rawXL = colXepLoai !== -1 ? String(row[colXepLoai] || '').trim() : '';
        const rawHK = colSoHK !== -1 ? Number(row[colSoHK]) : 1;
        const effectiveMaCV =
          rawMaCV ||
          (targetJobDuty
            ? String(targetJobDuty.maCV || '').trim().toUpperCase()
            : mappedDepartmentUnit === 'tuyen_sinh'
            ? 'CTTS'
            : mappedDepartmentUnit === 'co_van_hoc_tap'
            ? 'CVHT'
            : '');
        const dutyItem = effectiveMaCV ? findJobDutyByCode(effectiveMaCV, sharedJobDuties) : undefined;
        const isCourseProjectDuty = Boolean(
          dutyItem?.kieuTinh === 'CREDIT_MULTIPLIER' || ['DAC1', 'DAC2'].includes(effectiveMaCV)
        );
        const effectiveTC = mappedDepartmentUnit === 'dao_tao' || isCourseProjectDuty ? rawTCInput || 1 : 0;
        const cvCalc = rawXL && rawSL > 0 ? calculateAdvisorHours(rawXL, rawSL, rawHK || 1).tongGio || 0 : 0;
        const calculatedHours =
          (dutyItem && rawSL > 0 ? calculateDutyHours(effectiveMaCV, rawSL, sharedJobDuties, effectiveTC || 1) : 0) || cvCalc;

        if (mappedDepartmentUnit !== 'dao_tao' && !isCourseProjectDuty && rawTCInput > 0) {
          generalErrors.push({
            row: rowNum,
            col: 'Số TC (ĐAMH)',
            message: `Số TC chỉ áp dụng cho Đồ án môn học (DAC1, DAC2). Giá trị ${rawTCInput} ở mã "${effectiveMaCV || 'trống'}" đã bị khóa và bỏ qua.`,
            type: 'warning',
          });
        }

        // Chế độ Công tác khác: Không ép đối soát Khoa; kiểm tra chi tiết từng dòng để báo dòng đúng/sai + chú thích
        if (isOtherDutyMode) {
          const liveStaff = rawMaGV ? livePersonnelMap.get(rawMaGV.toUpperCase()) : undefined;
          const staticStaff = findPersonnelByCode(rawMaGV);
          const matchedStaff = liveStaff
            ? {
                ...(staticStaff || {}),
                maNhanSu: liveStaff.maNhanSu,
                hoTen: liveStaff.hoTen,
                hocVi: liveStaff.hocVi,
                donVi: liveStaff.donVi,
              }
            : staticStaff;
          const resolvedHoTen = rawHoTen || matchedStaff?.hoTen || '';
          const reasons: string[] = [];
          const notes: string[] = [];

          if (!rawMaGV) {
            reasons.push('Thiếu Mã giảng viên');
            notes.push('Nhập Mã giảng viên hợp lệ (VD: TDU0001).');
          } else if (livePersonnelMap.size > 0 && !liveStaff) {
            otherWarnings.push({
              rowNumber: rowNum,
              maGV: rawMaGV,
              hoTen: resolvedHoTen || '—',
              maCV: effectiveMaCV || '—',
              reason: `Mã GV "${rawMaGV}" chưa có trong bảng Người dùng MySQL`,
              note: 'Nếu là giảng viên cơ hữu, kiểm tra lại mã nhân sự; nếu thỉnh giảng thì vẫn có thể import.',
            });
          }
          if (!resolvedHoTen) {
            reasons.push('Thiếu Họ tên giảng viên');
            notes.push('Điền đầy đủ Họ và tên giảng viên (hoặc chọn Mã GV để tự điền).');
          }

          if (
            targetJobDuty &&
            rawMaCV &&
            rawMaCV !== String(targetJobDuty.maCV || '').trim().toUpperCase() &&
            rawMaCV !== String(targetJobDuty.displayCode || '').trim().toUpperCase()
          ) {
            reasons.push(`File chứa mã "${rawMaCV}" không khớp mẫu "${targetJobDuty.maCV}"`);
            notes.push(`Mẫu này dành riêng cho công việc ${targetJobDuty.maCV} (${targetJobDuty.tenCV}).`);
          }

          if (
            !targetJobDuty &&
            mappedDepartmentUnit === 'cong_tac_khac' &&
            ['RDTL', 'RDTN', 'CTHK', 'CTHK_SDH', 'CBHK', 'CTTS'].includes(effectiveMaCV)
          ) {
            const ownerLabel = effectiveMaCV === 'CTTS' ? 'Tuyển sinh' : 'Khảo thí';
            reasons.push(`Mã "${effectiveMaCV}" thuộc phân hệ ${ownerLabel}`);
            notes.push(`Vui lòng import mã ${effectiveMaCV} tại mục "${ownerLabel}" thay vì Khoa quản lý.`);
          }

          if (mappedDepartmentUnit === 'co_van_hoc_tap' || effectiveMaCV === 'CVHT') {
            const hasLopCol = colLopCVHT !== -1 || colMaLop !== -1;
            const rawLop =
              colLopCVHT !== -1
                ? String(row[colLopCVHT] ?? '').trim()
                : colMaLop !== -1
                ? String(row[colMaLop] ?? '').trim()
                : '';
            const rawSiSoStr =
              colSiSoCVHT !== -1 && row[colSiSoCVHT] !== undefined && row[colSiSoCVHT] !== null
                ? String(row[colSiSoCVHT]).trim()
                : '';
            const rawSiSo = rawSiSoStr !== '' ? Number(rawSiSoStr) : 0;
            const rawHKStr =
              colSoHK !== -1 && row[colSoHK] !== undefined && row[colSoHK] !== null
                ? String(row[colSoHK]).trim()
                : '';
            const rawHKNum = rawHKStr !== '' ? Number(rawHKStr) : 1;
            const explicitHours = colThucGiang !== -1 ? Number(row[colThucGiang]) || 0 : 0;

            if (hasLopCol && !rawLop) {
              reasons.push('Thiếu Lớp phụ trách CVHT');
              notes.push('Nhập tên lớp sinh viên cố vấn (VD: ĐHCNTT24A).');
            }
            if ((rawSiSoStr === '' || isNaN(rawSiSo) || rawSiSo <= 0) && explicitHours <= 0) {
              reasons.push(rawSiSoStr ? `Sĩ số "${rawSiSoStr}" không hợp lệ` : 'Thiếu Sĩ số sinh viên');
              notes.push('Nhập Sĩ số sinh viên là số nguyên dương > 0.');
            }
            if (colXepLoai !== -1 && !rawXL && explicitHours <= 0) {
              reasons.push('Thiếu Xếp loại CVHT');
              notes.push('Chọn Xếp loại hợp lệ: A / B (Loại A / Loại B) hoặc Xuất sắc / Tốt / Khá.');
            }
            if (rawHKStr !== '' && (isNaN(rawHKNum) || rawHKNum <= 0 || rawHKNum > 3)) {
              reasons.push(`Số học kỳ cố vấn "${rawHKStr}" không hợp lệ`);
              notes.push('Nhập Số học kỳ cố vấn là 1, 2 hoặc 3.');
            }
            if (rawMaGV) {
              const gvKey = rawMaGV.toUpperCase();
              cvhtCountsByGv[gvKey] = (cvhtCountsByGv[gvKey] || 0) + 1;
              if (cvhtCountsByGv[gvKey] > 3) {
                otherWarnings.push({
                  rowNumber: rowNum,
                  maGV: rawMaGV,
                  hoTen: rawHoTen || '—',
                  maCV: effectiveMaCV || 'CVHT',
                  reason: `Giảng viên có ${cvhtCountsByGv[gvKey]} lớp CVHT (> 3 lớp)`,
                  note: 'Mỗi giảng viên cố vấn học tập thông thường từ 1 đến 3 lớp; vui lòng kiểm tra lại.',
                });
              }
            }
          } else {
            if (!effectiveMaCV) {
              reasons.push('Thiếu Mã công việc');
              notes.push('Chọn Mã CV từ dropdown trong file mẫu (VD: CTHK, RDTL, CBHK, HDTT, DAC1...).');
            } else if (!dutyItem) {
              reasons.push(`Mã công việc "${effectiveMaCV}" không có trong danh mục`);
              notes.push('Kiểm tra lại cột Mã CV hoặc tra cứu tại sheet DanhMuc_TraCuu_MaCV.');
            }

            const qtyRawStr =
              mappedDepartmentUnit === 'tuyen_sinh' && colSoNgay !== -1
                ? String(row[colSoNgay] ?? '').trim()
                : rawSLStr;
            const qtyVal = qtyRawStr !== '' ? Number(qtyRawStr) : 0;
            const explicitHours = colThucGiang !== -1 ? Number(row[colThucGiang]) || 0 : 0;

            if (qtyRawStr === '' && explicitHours <= 0) {
              reasons.push('Thiếu Số lượng công việc');
              notes.push('Nhập Số lượng > 0 (số ca, số bài, số đề, số ngày hoặc số SV).');
            } else if (qtyRawStr !== '' && (isNaN(qtyVal) || qtyVal <= 0)) {
              reasons.push(`Số lượng "${qtyRawStr}" không hợp lệ`);
              notes.push('Số lượng phải là số dương > 0, không nhập chữ hoặc số <= 0.');
            }

            if (isCourseProjectDuty && colTinChi !== -1) {
              if (rawTCStr === '' || isNaN(rawTCInput) || rawTCInput <= 0) {
                reasons.push(`Mã ${effectiveMaCV} thiếu hoặc sai Số TC`);
                notes.push('Đồ án môn học (DAC1, DAC2) bắt buộc nhập Số TC > 0 (VD: 2 hoặc 3).');
              }
            } else if (!isCourseProjectDuty && rawTCStr !== '' && (isNaN(rawTCInput) || rawTCInput > 0)) {
              otherWarnings.push({
                rowNumber: rowNum,
                maGV: rawMaGV || '—',
                hoTen: rawHoTen || '—',
                maCV: effectiveMaCV || '—',
                reason: `Mã "${effectiveMaCV || 'trống'}" đã khóa Số TC`,
                note: `Số TC (${rawTCStr}) chỉ áp dụng cho Đồ án môn học (DAC1/DAC2), hệ thống tự bỏ qua về 0.`,
              });
            }

            const rawLopNonCvht =
              colLopCVHT !== -1 && row[colLopCVHT] !== undefined && row[colLopCVHT] !== null
                ? String(row[colLopCVHT]).trim()
                : '';
            if (rawLopNonCvht || rawXL) {
              otherWarnings.push({
                rowNumber: rowNum,
                maGV: rawMaGV || '—',
                hoTen: rawHoTen || '—',
                maCV: effectiveMaCV || '—',
                reason: `Mã "${effectiveMaCV || 'trống'}" đã khóa các cột CVHT`,
                note: 'Lớp phụ trách và Xếp loại CVHT chỉ áp dụng cho mã CVHT, hệ thống tự bỏ qua.',
              });
            }
          }

          const isValidRow = reasons.length === 0;
          let isInternalDup = false;
          if (isValidRow && rawMaGV && effectiveMaCV) {
            const rawLopKey =
              effectiveMaCV === 'CVHT' && colLopCVHT !== -1
                ? String(row[colLopCVHT] ?? '').trim().toUpperCase()
                : '';
            const resolvedDonViKey = normalizeStr(rawKhoa || matchedStaff?.donVi || currentDeptMeta.name || '');
            const dupKey = `${rawMaGV.toUpperCase()}|${effectiveMaCV}|${resolvedDonViKey}|${rawLopKey}`;
            const firstRow = seenOtherDutyKeys.get(dupKey);
            if (firstRow !== undefined) {
              isInternalDup = true;
              otherWarnings.push({
                rowNumber: rowNum,
                maGV: rawMaGV,
                hoTen: resolvedHoTen || '—',
                maCV: effectiveMaCV,
                reason: `Dòng trùng lặp với dòng ${firstRow} trong cùng file (${rawMaGV} · ${effectiveMaCV}${rawLopKey ? ` · ${rawLopKey}` : ''})`,
                note: 'Hệ thống sẽ giữ dòng đầu tiên và bỏ qua dòng trùng nội bộ phía sau (trừ khi chọn chèn đợt tách biệt).',
              });
            } else {
              seenOtherDutyKeys.set(dupKey, rowNum);
            }
          }
          if (!isValidRow) {
            otherErrors.push({
              rowNumber: rowNum,
              maGV: rawMaGV || 'Chưa có mã',
              hoTen: rawHoTen || 'Chưa có họ tên',
              maCV: effectiveMaCV || 'Trống',
              reason: reasons.join('; '),
              note: Array.from(new Set(notes)).join(' '),
            });
          }

          const rawLopMeta =
            effectiveMaCV === 'CVHT' && colLopCVHT !== -1 ? String(row[colLopCVHT] ?? '').trim() : '';
          const metaQty =
            effectiveMaCV === 'CVHT'
              ? colSiSoCVHT !== -1
                ? Number(row[colSiSoCVHT] ?? 0) || 0
                : rawSL
              : mappedDepartmentUnit === 'tuyen_sinh' && colSoNgay !== -1
              ? Number(row[colSoNgay] ?? 0) || 0
              : rawSL;
          const rawNoiDungMeta = colNoiDung !== -1 ? String(row[colNoiDung] ?? '').trim() : '';
          const rawDiaBanMeta = colDiaBan !== -1 ? String(row[colDiaBan] ?? '').trim() : '';
          const rawDG1 = colDienGiai1 !== -1 ? String(row[colDienGiai1] ?? '').trim() : '';
          const rawDG2 = colDienGiai2 !== -1 ? String(row[colDienGiai2] ?? '').trim() : '';
          const rawDG3 = colDienGiai3 !== -1 ? String(row[colDienGiai3] ?? '').trim() : '';
          const rawNote = colGhiChu !== -1 ? String(row[colGhiChu] ?? '').trim() : '';
          const resolvedDonViMeta = rawKhoa || matchedStaff?.donVi || currentDeptMeta.name || '';
          const metaGioQC =
            effectiveMaCV === 'CVHT'
              ? calculateAdvisorHours(rawXL || '', metaQty, rawHK || 1).tongGio || thucGiang || 0
              : (dutyItem && metaQty > 0
                  ? calculateDutyHours(effectiveMaCV, metaQty, sharedJobDuties, isCourseProjectDuty ? (rawTCInput || 1) : 1)
                  : 0) ||
                thucGiang ||
                0;

          return {
            idx,
            rowNum,
            values: row,
            headers,
            fieldKeys,
            isDuplicate: isInternalDup,
            otherDutyMeta: {
              maGV: rawMaGV,
              hoTen: resolvedHoTen || rawHoTen || '—',
              donVi: resolvedDonViMeta,
              maCV: effectiveMaCV,
              noiDung: rawNoiDungMeta,
              diaBanTS: rawDiaBanMeta,
              lopCVHT: rawLopMeta,
              xepLoaiCVHT: effectiveMaCV === 'CVHT' ? rawXL : '',
              soHocKyCVHT: effectiveMaCV === 'CVHT' ? rawHK || 1 : 1,
              soLuong: metaQty,
              soTinChi: rawTCInput || 0,
              dienGiai1: rawDG1,
              dienGiai2: rawDG2,
              dienGiai3: rawDG3,
              ghiChu: rawNote || (dutyItem?.ghiChu || ''),
              gioQC: Number(Number(metaGioQC || 0).toFixed(2)),
              isInternalDup,
            },
            unitValidation: {
              isValid: isValidRow,
              rowNumber: rowNum,
              maNhanSu: rawMaGV || 'CHƯA_CÓ_MÃ',
              hoTen: rawHoTen || matchedStaff?.hoTen || 'Chưa có họ tên',
              donViTrongFile: rawKhoa,
              donViThucTe: matchedStaff?.donVi || rawKhoa || 'Trường ĐH Tây Đô',
              selectedUnitName: currentDeptMeta.name,
              reason: isValidRow ? 'Hợp lệ' : reasons.join('; '),
              personnel: matchedStaff,
            },
            isUnitValid: isValidRow,
          };
        }

        // KIỂM TRA ĐƠN VỊ & MÃ NHÂN SỰ THEO ĐƠN VỊ ĐÃ STICK CHỌN
        const unitValidation = validatePersonnelBySelectedUnit(rowNum, rawMaGV, rawHoTen, rawKhoa, unitId);

        if (!unitValidation.isValid) {
          unitErrors.push(unitValidation);
        }

        // Kiểm tra nội dung cơ bản
        if (!rawHoTen) {
          generalErrors.push({
            row: rowNum,
            col: 'Họ và tên',
            message: 'Thiếu họ và tên nhân sự / giảng viên',
            type: 'error',
          });
        }

        if (thucGiang === 0 && lt === 0 && th === 0 && calculatedHours === 0) {
          generalErrors.push({
            row: rowNum,
            col: 'Số giờ / Tiết',
            message: 'Chưa có số giờ thực hiện hoặc số lượng công việc',
            type: 'warning',
          });
        }

        const isDuplicate = mappedDepartmentUnit === 'dao_tao'
          ? currentRecords.some(
              (cr) => cr.maLopHocPhan.toLowerCase() === maLop.toLowerCase() && maLop !== ''
            )
          : false;
        if (isDuplicate) {
          generalErrors.push({
            row: rowNum,
            col: 'Mã lớp / Đợt',
            message: `Mã ${maLop} đã tồn tại trong đợt này`,
            type: 'duplicate',
          });
        }

        return {
          idx,
          rowNum,
          values: row,
          headers,
          isDuplicate,
          unitValidation,
          isUnitValid: unitValidation.isValid,
        };
      });

      setUnitValidationErrors(unitErrors);
      setOtherDutyErrors(otherErrors);
      setOtherDutyWarnings(otherWarnings);
      setGeneralValidationErrors(generalErrors);
      setParsedRows(processed);
    },
    [currentRecords, sharedJobDuties, isOtherDutyMode, mappedDepartmentUnit, currentDeptMeta.name, livePersonnelMap]
  );

  /**
   * Đọc và xử lý file Excel
   */
  const processFile = (selectedFile: File) => {
    setFileError(null);
    setFile(selectedFile);
    setIgnoreUnitErrors(false);
    setImportResult(null);
    setOtherDutyErrors([]);
    setOtherDutyWarnings([]);
    setSkippedEmptyTemplateCount(0);
    setRecentSameFileWarning(null);
    setShowOverlapPreviewModal(false);

    if (isOtherDutyMode) {
      try {
        const rawHist = localStorage.getItem('tdu_recent_other_imports_v1');
        if (rawHist) {
          const items = JSON.parse(rawHist) as Array<{ key: string; timestamp: number; count: number }>;
          const fp = `${currentPeriodName}|${targetJobDuty?.maCV || mappedDepartmentUnit}|${selectedFile.name}|${selectedFile.size}`;
          const recent = items.find((i) => i.key === fp && Date.now() - i.timestamp < 30 * 60 * 1000);
          if (recent) {
            const timeText = new Date(recent.timestamp).toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            });
            setRecentSameFileWarning(
              `File "${selectedFile.name}" (${recent.count} dòng) vừa được bạn import thành công lúc ${timeText} cho kỳ này. Kiểm tra lại để tránh thao tác lặp.`
            );
          }
        }
      } catch {}
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName =
          workbook.SheetNames.find((s) => s.toLowerCase().includes('dulieu_mauimport')) ||
          workbook.SheetNames.find(
            (s) =>
              s.toLowerCase().includes('dulieu') ||
              s.toLowerCase().includes('ke_khai') ||
              s.toLowerCase().includes('gio_giang') ||
              s.toLowerCase().includes('co_van') ||
              s.toLowerCase().includes('covan') ||
              s.toLowerCase().includes('cvht') ||
              s.toLowerCase().includes('khao_thi') ||
              s.toLowerCase().includes('tuyen_sinh') ||
              s.toLowerCase().includes('cong_tac') ||
              s.toLowerCase().includes('danh_sach') ||
              s.toLowerCase().includes('thanh_toan')
          ) ||
          workbook.SheetNames[0];

        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

        if (json.length < 2) {
          setFileError('Tập tin Excel không có dòng dữ liệu hợp lệ.');
          return;
        }

        // Tự động dò dòng tiêu đề cột
        let headerRowIdx = 0;
        for (let i = 0; i < Math.min(json.length, 20); i++) {
          const row = json[i];
          if (!Array.isArray(row)) continue;
          const rowStr = row.map((c) => normalizeStr(c)).join(' ');
          if (
            (rowStr.includes('magv') ||
              rowStr.includes('manhansu') ||
              rowStr.includes('magiangvien') ||
              rowStr.includes('macanbo') ||
              rowStr.includes('hoten') ||
              rowStr.includes('hovaten') ||
              rowStr.includes('tengv') ||
              rowStr.includes('tengiangvien')) &&
            (rowStr.includes('mon') ||
              rowStr.includes('hocphan') ||
              rowStr.includes('thucgiang') ||
              rowStr.includes('quydoi') ||
              rowStr.includes('lop') ||
              rowStr.includes('nckh') ||
              rowStr.includes('nhiemvu') ||
              rowStr.includes('chucdanh') ||
              rowStr.includes('phanloai') ||
              rowStr.includes('sinhvien') ||
              rowStr.includes('siso') ||
              rowStr.includes('xeploai') ||
              rowStr.includes('hocky') ||
              rowStr.includes('cvht') ||
              rowStr.includes('donvi') ||
              rowStr.includes('macv') ||
              rowStr.includes('tencv') ||
              rowStr.includes('macongviec') ||
              rowStr.includes('soluong') ||
              rowStr.includes('songay') ||
              rowStr.includes('khoabomon'))
          ) {
            headerRowIdx = i;
            break;
          }
        }

        const rawHeaders = (json[headerRowIdx] as string[]) || [];
        const potentialKeyRow = json[headerRowIdx + 1];
        const detectedFieldKeys =
          Array.isArray(potentialKeyRow) && isSystemKeyRow(potentialKeyRow)
            ? potentialKeyRow.map((c: any) => String(c ?? '').trim())
            : undefined;
        const {
          colMaGV: hdrMaGV,
          colHoTen: hdrHoTen,
          colMaCV: hdrMaCV,
          colTinChi: hdrSoTC,
          colSoLuong: hdrSoLuong,
          colThucGiang: hdrThucGiang,
          colLopCVHT: hdrLopCVHT,
          colSiSoCVHT: hdrSiSo,
          colXepLoai: hdrXepLoai,
        } = resolveImportColumns(rawHeaders, detectedFieldKeys, mappedDepartmentUnit);

        const dataSliceStart = detectedFieldKeys ? headerRowIdx + 2 : headerRowIdx + 1;
        const candidateRows = json.slice(dataSliceStart).filter((r: any) => {
          if (!r || !Array.isArray(r) || r.length === 0) return false;
          if (isSystemKeyRow(r)) return false;
          const rowStr = r.map((c: any) => normalizeStr(c)).join(' ').trim();
          if (
            (rowStr.includes('magiangvien') && (rowStr.includes('hovaten') || rowStr.includes('hotengiangvien'))) ||
            (rowStr.includes('manhanvien') && rowStr.includes('hovaten')) ||
            (rowStr.includes('mongiangday') && rowStr.includes('malophocphan')) ||
            (rowStr.includes('sosinhvien') && rowStr.includes('sogiomonhoc')) ||
            rowStr.startsWith('tongcong') ||
            rowStr.startsWith('luuy') ||
            rowStr.startsWith('ghichu') ||
            rowStr.startsWith('nguoilap') ||
            rowStr.includes('nguoilapbang') ||
            rowStr.includes('truongkhoadonvi') ||
            rowStr.includes('bangiamhieupheduyet') ||
            rowStr.includes('kyghirohoten') ||
            rowStr.includes('kydongdau') ||
            rowStr.startsWith('canthongay') ||
            rowStr.startsWith('xacnhan')
          ) {
            return false;
          }
          // Bỏ qua các dòng công thức trống (chưa chọn Mã GV và chưa có Họ tên)
          if (hdrMaGV !== -1 || hdrHoTen !== -1) {
            const vMa = hdrMaGV !== -1 ? String(r[hdrMaGV] ?? '').trim() : '';
            const vTen = hdrHoTen !== -1 ? String(r[hdrHoTen] ?? '').trim() : '';
            if (!vMa && !vTen) return false;
          }
          return r.some((c: any) => c !== null && c !== '' && String(c).trim() !== '');
        });

        const isBlankOrZeroForPreFill = (val: any): boolean => {
          const s = String(val ?? '').trim();
          if (s === '') return true;
          const n = Number(s);
          // Chỉ tự bỏ qua dòng 0 hoặc trống trong mẫu điền sẵn; số âm (< 0) hoặc chữ (NaN) giữ lại để báo dòng sai
          return !isNaN(n) && n === 0;
        };

        // Tự động bỏ qua các dòng điền sẵn GV nhưng chưa nhập Số lượng / Mã CV / Lớp CVHT
        const dataRows = candidateRows.filter((r: any) => {
          const rowMaCV = hdrMaCV !== -1 ? String(r[hdrMaCV] ?? '').trim().toUpperCase() : '';
          if (mappedDepartmentUnit === 'co_van_hoc_tap' || rowMaCV === 'CVHT') {
            const hasLop = hdrLopCVHT !== -1 && String(r[hdrLopCVHT] ?? '').trim() !== '';
            const hasSiSo = hdrSiSo !== -1 && !isBlankOrZeroForPreFill(r[hdrSiSo]);
            const hasQty = hdrSoLuong !== -1 && !isBlankOrZeroForPreFill(r[hdrSoLuong]);
            const hasXepLoai = hdrXepLoai !== -1 && String(r[hdrXepLoai] ?? '').trim() !== '';
            const hasHours = hdrThucGiang !== -1 && !isBlankOrZeroForPreFill(r[hdrThucGiang]);
            return hasLop || hasSiSo || hasQty || hasXepLoai || hasHours;
          }
          if (
            (hdrMaCV !== -1 || mappedDepartmentUnit === 'tuyen_sinh' || Boolean(targetJobDuty)) &&
            (hdrSoLuong !== -1 || hdrThucGiang !== -1)
          ) {
            const hasQty = hdrSoLuong !== -1 && !isBlankOrZeroForPreFill(r[hdrSoLuong]);
            const hasTC = hdrSoTC !== -1 && !isBlankOrZeroForPreFill(r[hdrSoTC]);
            const hasHours = hdrThucGiang !== -1 && !isBlankOrZeroForPreFill(r[hdrThucGiang]);
            if (mappedDepartmentUnit === 'cong_tac_khac' && !targetJobDuty) {
              // Ở Khoa quản lý tổng hợp: cột Mã CV bắt đầu trống; nếu người dùng đã chọn Mã CV (khác CVHT) hoặc nhập Số lượng -> giữ lại để kiểm tra
              const hasMaCV = rowMaCV !== '';
              return hasMaCV || hasQty || hasTC || hasHours;
            }
            return hasQty || hasTC || hasHours;
          }
          return true;
        });

        setSkippedEmptyTemplateCount(Math.max(0, candidateRows.length - dataRows.length));

        if (candidateRows.length > 0 && dataRows.length === 0) {
          setFileError(
            `File có ${candidateRows.length} dòng nhân sự điền sẵn nhưng chưa nhập Số lượng / Số giờ (các dòng để trống số lượng được bỏ qua tự động). Vui lòng nhập Số lượng cho các giảng viên có thực hiện công việc.`
          );
          setRawWorkbookData(null);
          setParsedRows([]);
          return;
        }

        setRawWorkbookData({
          headers: rawHeaders,
          fieldKeys: detectedFieldKeys,
          headerRowIdx,
          rows: dataRows,
        });

        validateRowsAgainstUnit(dataRows, rawHeaders, headerRowIdx, selectedUnitId, detectedFieldKeys);
      } catch (err: any) {
        setFileError('Lỗi khi đọc file Excel: ' + (err?.message || 'Định dạng không được hỗ trợ'));
      }
    };

    reader.readAsArrayBuffer(selectedFile);
  };

  /**
   * Khi người dùng click stick chọn Đơn vị mới:
   * Tự động chạy lại kiểm tra toàn bộ file theo đơn vị mới được stick
   */
  const handleSelectUnit = (unitId: string) => {
    setSelectedUnitId(unitId);

    const unit = findOrganizationUnit(unitId);
    if (unit?.mappedDeptUnit) {
      onDepartmentChange(unit.mappedDeptUnit);
    }

    if (rawWorkbookData) {
      validateRowsAgainstUnit(
        rawWorkbookData.rows,
        rawWorkbookData.headers,
        rawWorkbookData.headerRowIdx,
        unitId,
        rawWorkbookData.fieldKeys
      );
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) processFile(selectedFile);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) processFile(droppedFile);
  };

  // Tải file mẫu chuẩn (tự động lấy danh sách người dùng & Mã CV từ MySQL)
  const handleDownloadTemplateClick = async (
    e?: React.MouseEvent,
    specificNckhTab?: 'bai_bao' | 'seminar' | 'de_tai'
  ) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    try {
      if (targetJobDuty) {
        await downloadJobDutyExcelTemplateLive(targetJobDuty, currentPeriodName, targetFaculty);
      } else {
        await downloadDepartmentExcelTemplateLive(
          mappedDepartmentUnit,
          currentPeriodName,
          specificNckhTab || nckhTab,
          targetFaculty
        );
      }
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4000);
    } catch (err) {
      console.error('Lỗi khi tải file mẫu Excel:', err);
    }
  };

  // Xuất danh sách lỗi ra file Excel
  const handleExportErrorList = () => {
    const activeOtherErrors = importResult?.errors ?? otherDutyErrors;
    if (isOtherDutyMode) {
      if (activeOtherErrors.length === 0) return;
      try {
        const errorRows = activeOtherErrors.map((err, i) => ({
          STT: i + 1,
          'Dòng Excel': `Dòng ${err.rowNumber}`,
          'Mã GV': err.maGV,
          'Họ và tên': err.hoTen,
          'Mã CV': err.maCV,
          'Dòng sai / Lỗi': err.reason,
          'Chú thích hướng dẫn sửa': err.note,
        }));
        const ws = XLSX.utils.json_to_sheet(errorRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Danh_Sach_Dong_Sai');
        saveWorkbookToFile(wb, `Danh_Sach_Dong_Sai_${mappedDepartmentUnit}_${Date.now()}.xlsx`);
      } catch (err) {
        console.error('Lỗi khi xuất danh sách dòng sai:', err);
      }
      return;
    }

    if (unitValidationErrors.length === 0) return;

    try {
      const errorRows = unitValidationErrors.map((err, i) => ({
        STT: i + 1,
        'Dòng Excel': `Dòng ${err.rowNumber}`,
        'Mã nhân sự': err.maNhanSu,
        'Họ và tên': err.hoTen,
        'Đơn vị ghi trong file': err.donViTrongFile || '(Không có)',
        'Đơn vị thực tế tại TDU': err.donViThucTe || 'Chưa xác định',
        'Đơn vị chọn import': err.selectedUnitName,
        'Lý do từ chối import': err.reason,
        'Hướng dẫn xử lý': 'Chuyển sang file của đơn vị tương ứng hoặc sửa lại mã nhân sự đúng trong danh bạ TDU.',
      }));

      const ws = XLSX.utils.json_to_sheet(errorRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Danh_Sach_Loi_Don_Vi');

      const fileName = `Bao_Cao_Loi_Import_${normalizeStr(currentSelectedUnit.name)}_${Date.now()}.xlsx`;
      saveWorkbookToFile(wb, fileName);
    } catch (err) {
      console.error('Lỗi khi xuất danh sách lỗi:', err);
    }
  };

  /**
   * Bấm nút "Import dữ liệu":
   * - Ở Công tác khác: import ngay các dòng hợp lệ và cập nhật khung báo cáo kết quả bên dưới (bao nhiêu thành công, bao nhiêu dòng sai + chú thích).
   * - Ở các khối khác: mở ô xác nhận lần cuối.
   */
  const isPeriodLocked = isOtherDutyMode && periodStatus === 'locked';

  // Đối chiếu các dòng hợp lệ với dữ liệu ĐÃ CÓ trên MySQL (cùng kỳ/đợt + đơn vị)
  const existingDbRecordMap = useMemo(() => {
    const fullMap = new Map<string, TeachingRecord>();
    const legacyMap = new Map<string, TeachingRecord>();
    const activeRecordsInPeriod: TeachingRecord[] = [];
    if (!isOtherDutyMode || !Array.isArray(currentRecords)) {
      return { fullMap, legacyMap, activeRecordsInPeriod };
    }

    const extractPeriodTokens = (raw: string) => {
      const norm = normalizeStr(raw);
      const hkMatch = norm.match(/(hocky\d+|hk\d+|he)/);
      const yrMatch = norm.match(/(\d{4}\d{4})/);
      return {
        hk: hkMatch ? hkMatch[1].replace(/^hocky/, 'hk') : '',
        yr: yrMatch ? yrMatch[1] : '',
      };
    };
    const activeTokens = extractPeriodTokens(currentPeriodName);

    currentRecords.forEach((rec) => {
      if (!OTHER_DUTY_DEPTS.includes(rec.phongBanQuanLy)) return;
      if (activeTokens.hk || activeTokens.yr) {
        const recTokens = extractPeriodTokens(
          `${rec.hocKy || ''} ${rec.namHoc || ''} ${rec.dotThanhToan || ''}`
        );
        if (activeTokens.yr && recTokens.yr && recTokens.yr !== activeTokens.yr) return;
        if (activeTokens.hk && recTokens.hk && recTokens.hk !== activeTokens.hk) return;
      }
      const maGV = String(rec.maGV || '').trim().toUpperCase();
      const maCV = String(rec.maCV || '').trim().toUpperCase();
      if (!maGV || !maCV) return;
      activeRecordsInPeriod.push(rec);
      const lopKey = maCV === 'CVHT' ? String(rec.lopCVHT || '').trim().toUpperCase() : '';
      const unitKey = normalizeStr(rec.khoaBoMon || '');
      const fullKey = `${maGV}|${maCV}|${unitKey}|${lopKey}`;
      const legKey = `${maGV}|${maCV}|${lopKey}`;
      if (!fullMap.has(fullKey)) fullMap.set(fullKey, rec);
      if (!legacyMap.has(legKey)) legacyMap.set(legKey, rec);
    });
    return { fullMap, legacyMap, activeRecordsInPeriod };
  }, [isOtherDutyMode, currentRecords, currentPeriodName]);

  const dbOverlapAnalysis = useMemo(() => {
    const newRows: any[] = [];
    const internalDuplicateRows: any[] = [];
    const duplicateRows: Array<{
      item: any;
      existing: TeachingRecord;
      isQtyChanged: boolean;
      isChanged: boolean;
      isLocked: boolean;
      changeLabels: string[];
      diffs: Array<{ label: string; before: string; after: string }>;
    }> = [];
    const overlapWarnings: OtherDutyRowError[] = [];

    if (!isOtherDutyMode || parsedRows.length === 0) {
      return {
        newRows,
        internalDuplicateRows,
        duplicateRows,
        overlapWarnings,
        changedOverlapCount: 0,
        lockedOverlapCount: 0,
        unchangedOverlapCount: 0,
        unitAbsentCount: 0,
      };
    }

    const normTxt = (v?: string | null) => String(v ?? '').trim();
    const matchedDbIds = new Set<string>();
    const fileDutyCodes = new Set<string>();
    const fileUnitsNorm = new Set<string>();

    parsedRows.forEach((item) => {
      if (!item.isUnitValid) return;
      const meta = item.otherDutyMeta;
      if (meta?.maCV) fileDutyCodes.add(String(meta.maCV).trim().toUpperCase());
      if (meta?.donVi) {
        const uNorm = normalizeStr(meta.donVi);
        if (uNorm) fileUnitsNorm.add(uNorm);
      }

      if (meta?.isInternalDup) {
        internalDuplicateRows.push(item);
        return;
      }

      if (!meta?.maGV || !meta?.maCV) {
        newRows.push(item);
        return;
      }
      const lopKey = meta.maCV === 'CVHT' ? String(meta.lopCVHT || '').trim().toUpperCase() : '';
      const unitKey = normalizeStr(meta.donVi || '');
      const fullKey = `${meta.maGV.toUpperCase()}|${meta.maCV.toUpperCase()}|${unitKey}|${lopKey}`;
      const legKey = `${meta.maGV.toUpperCase()}|${meta.maCV.toUpperCase()}|${lopKey}`;
      const exactMatched = existingDbRecordMap.fullMap.get(fullKey);
      const legacyMatched = existingDbRecordMap.legacyMap.get(legKey);
      const existing =
        exactMatched ||
        (legacyMatched && (!normTxt(legacyMatched.khoaBoMon) || !unitKey) ? legacyMatched : undefined);

      if (!existing) {
        newRows.push(item);
        return;
      }
      matchedDbIds.add(existing.id);

      const isLocked = existing.approvalStatus === 'DA_DUYET';
      const existingQty =
        meta.maCV === 'CVHT'
          ? Number(existing.soSinhVien || existing.soLuong || 0)
          : Number(existing.soLuong ?? existing.soNgayCongTac ?? 0);
      const isQtyChanged = Math.abs(existingQty - Number(meta.soLuong || 0)) > 0.001;

      const diffs: Array<{ label: string; before: string; after: string }> = [];
      const changeLabels: string[] = [];
      if (isQtyChanged) {
        changeLabels.push(`SL: ${existingQty} → ${meta.soLuong}`);
        diffs.push({
          label: meta.maCV === 'CVHT' ? 'Sĩ số SV' : 'Số lượng',
          before: String(existingQty),
          after: String(meta.soLuong),
        });
      }
      if (
        (meta.maCV === 'DAC1' || meta.maCV === 'DAC2' || Number(existing.soTinChi || 0) > 0 || Number(meta.soTinChi || 0) > 0) &&
        Math.abs((Number(existing.soTinChi ?? 0) || 0) - Number(meta.soTinChi || 0)) > 0.001
      ) {
        changeLabels.push(`Số TC: ${Number(existing.soTinChi ?? 0)} → ${Number(meta.soTinChi || 0)}`);
        diffs.push({
          label: 'Số tín chỉ',
          before: String(Number(existing.soTinChi ?? 0)),
          after: String(Number(meta.soTinChi || 0)),
        });
      }
      if (meta.maCV === 'CVHT') {
        if (normTxt(existing.xepLoaiCVHT).toLowerCase() !== normTxt(meta.xepLoaiCVHT).toLowerCase()) {
          changeLabels.push(`Xếp loại: ${normTxt(existing.xepLoaiCVHT) || '—'} → ${normTxt(meta.xepLoaiCVHT) || '—'}`);
          diffs.push({
            label: 'Xếp loại CVHT',
            before: normTxt(existing.xepLoaiCVHT) || '—',
            after: normTxt(meta.xepLoaiCVHT) || '—',
          });
        }
        if ((Number(existing.soHocKyCVHT ?? 1) || 1) !== (Number(meta.soHocKyCVHT ?? 1) || 1)) {
          changeLabels.push(`Số HK: ${Number(existing.soHocKyCVHT ?? 1)} → ${Number(meta.soHocKyCVHT ?? 1)}`);
          diffs.push({
            label: 'Số học kỳ CVHT',
            before: String(Number(existing.soHocKyCVHT ?? 1) || 1),
            after: String(Number(meta.soHocKyCVHT ?? 1) || 1),
          });
        }
      }
      if (meta.donVi && normTxt(existing.khoaBoMon) && normalizeStr(existing.khoaBoMon) !== normalizeStr(meta.donVi)) {
        changeLabels.push('Đơn vị');
        diffs.push({
          label: 'Đơn vị',
          before: normTxt(existing.khoaBoMon) || '—',
          after: normTxt(meta.donVi) || '—',
        });
      }
      if (meta.noiDung && normTxt(existing.nhiemVuKiemNhiem) && normTxt(existing.nhiemVuKiemNhiem) !== normTxt(meta.noiDung)) {
        changeLabels.push('Nội dung CV');
        diffs.push({
          label: 'Nội dung CV',
          before: normTxt(existing.nhiemVuKiemNhiem) || '—',
          after: normTxt(meta.noiDung) || '—',
        });
      }
      if (normTxt(existing.diaBanTuyenSinh) !== normTxt(meta.diaBanTS) && (meta.maCV === 'CTTS' || normTxt(existing.diaBanTuyenSinh))) {
        changeLabels.push('Địa bàn TS');
        diffs.push({
          label: 'Địa bàn tuyển sinh',
          before: normTxt(existing.diaBanTuyenSinh) || '—',
          after: normTxt(meta.diaBanTS) || '—',
        });
      }
      if (normTxt(existing.dienGiai1) !== normTxt(meta.dienGiai1)) {
        changeLabels.push('Diễn giải 1');
        diffs.push({ label: 'Diễn giải 1', before: normTxt(existing.dienGiai1) || '—', after: normTxt(meta.dienGiai1) || '—' });
      }
      if (normTxt(existing.dienGiai2) !== normTxt(meta.dienGiai2)) {
        changeLabels.push('Diễn giải 2');
        diffs.push({ label: 'Diễn giải 2', before: normTxt(existing.dienGiai2) || '—', after: normTxt(meta.dienGiai2) || '—' });
      }
      if (normTxt(existing.dienGiai3) !== normTxt(meta.dienGiai3)) {
        changeLabels.push('Diễn giải 3');
        diffs.push({ label: 'Diễn giải 3', before: normTxt(existing.dienGiai3) || '—', after: normTxt(meta.dienGiai3) || '—' });
      }
      if (normTxt(existing.ghiChu) !== normTxt(meta.ghiChu)) {
        changeLabels.push('Ghi chú');
        diffs.push({ label: 'Ghi chú', before: normTxt(existing.ghiChu) || '—', after: normTxt(meta.ghiChu) || '—' });
      }
      const existingQC = Number(existing.tongTietQC ?? existing.tongSoGioTheoCV ?? 0) || 0;
      const newQC = Number(meta.gioQC || 0) || 0;
      if (newQC > 0 && Math.abs(existingQC - newQC) > 0.05) {
        if (!isQtyChanged) changeLabels.push(`Giờ QC: ${existingQC} → ${newQC}`);
        diffs.push({
          label: 'Giờ quy chuẩn',
          before: existingQC.toLocaleString('vi-VN', { maximumFractionDigits: 2 }),
          after: newQC.toLocaleString('vi-VN', { maximumFractionDigits: 2 }),
        });
      }

      const isChanged = diffs.length > 0;
      duplicateRows.push({ item, existing, isQtyChanged, isChanged, isLocked, changeLabels, diffs });

      overlapWarnings.push({
        rowNumber: item.rowNum,
        maGV: meta.maGV,
        hoTen: meta.hoTen,
        maCV: meta.maCV,
        reason: isLocked
          ? 'Đã duyệt thanh toán — được khóa bảo vệ'
          : isChanged
          ? `Trùng dữ liệu cũ (${changeLabels.join(', ')})`
          : `Đã có trên hệ thống (SL: ${existingQty}, giống dữ liệu đang lưu)`,
        note: isLocked
          ? 'Dòng đã duyệt thanh toán (DA_DUYET) luôn được giữ nguyên, không bị ghi đè.'
          : !localAppendMode
          ? replaceModeScope === 'unit'
            ? 'Chế độ Đồng bộ toàn đơn vị: bản ghi này sẽ được thay mới theo file.'
            : isChanged
            ? 'Chế độ Ghi đè: dữ liệu trong file sẽ đè lên dữ liệu hệ thống.'
            : 'Chế độ Ghi đè: dữ liệu giống hệt hệ thống.'
          : appendDuplicateStrategy === 'skip_existing'
          ? isChanged
            ? 'Bạn chọn "Giữ dữ liệu cũ" — dòng này được giữ nguyên trên hệ thống.'
            : 'Dữ liệu không đổi, hệ thống tự bỏ qua để chỉ import dòng mới.'
          : appendDuplicateStrategy === 'upsert_existing'
          ? isChanged
            ? 'Bạn chọn "Đè lên dữ liệu cũ" — sẽ cập nhật và ghi Nhật ký.'
            : 'Giống dữ liệu cũ, sẽ giữ nguyên.'
          : 'Bạn đã chọn "Vẫn chèn tất cả" — dòng này sẽ được thêm mới tách biệt.',
      });
    });

    // Đếm các dòng chưa duyệt thuộc đúng mã CV & đơn vị trong file nhưng vắng mặt khỏi file (phục vụ Đồng bộ toàn đơn vị)
    let unitAbsentCount = 0;
    existingDbRecordMap.activeRecordsInPeriod.forEach((rec) => {
      if (rec.approvalStatus === 'DA_DUYET' || matchedDbIds.has(rec.id)) return;
      const rCode = String(rec.maCV || '').trim().toUpperCase();
      if (fileDutyCodes.size > 0 && !fileDutyCodes.has(rCode)) return;
      if (fileUnitsNorm.size > 0) {
        const rUnit = normalizeStr(rec.khoaBoMon || '');
        if (!fileUnitsNorm.has(rUnit)) return;
      }
      unitAbsentCount++;
    });

    const lockedOverlapCount = duplicateRows.filter((d) => d.isLocked).length;
    const changedOverlapCount = duplicateRows.filter((d) => !d.isLocked && d.isChanged).length;
    const unchangedOverlapCount = duplicateRows.length - lockedOverlapCount - changedOverlapCount;
    return {
      newRows,
      internalDuplicateRows,
      duplicateRows,
      overlapWarnings,
      changedOverlapCount,
      lockedOverlapCount,
      unchangedOverlapCount,
      unitAbsentCount,
    };
  }, [
    isOtherDutyMode,
    parsedRows,
    existingDbRecordMap,
    appendDuplicateStrategy,
    localAppendMode,
    replaceModeScope,
  ]);

  const handleTriggerImport = async () => {
    if (!file || parsedRows.length === 0 || isPeriodLocked) return;

    if (isOtherDutyMode) {
      setFileError(null);
      const validRows = parsedRows.filter((r) => r.isUnitValid);
      if (validRows.length === 0) {
        setFileError('Không có dòng hợp lệ nào để import. Vui lòng kiểm tra các dòng sai bên dưới.');
        return;
      }

      const targetRows =
        localAppendMode && appendDuplicateStrategy === 'skip_existing'
          ? dbOverlapAnalysis.newRows
          : localAppendMode && appendDuplicateStrategy === 'insert_all'
          ? validRows
          : validRows.filter((r) => !r.otherDutyMeta?.isInternalDup);

      if (targetRows.length === 0) {
        setFileError(
          dbOverlapAnalysis.changedOverlapCount > 0
            ? `Toàn bộ ${validRows.length} dòng trong file đã có trên hệ thống (0 dòng mới), trong đó có ${dbOverlapAnalysis.changedOverlapCount} dòng thay đổi dữ liệu. Hãy chọn "Đè lên dữ liệu cũ có thay đổi" nếu muốn cập nhật.`
            : `Toàn bộ ${validRows.length} dòng trong file đã có trên hệ thống và không có dòng mới để bổ sung.`
        );
        return;
      }

      const records = buildRecordsFromRows(targetRows);

      // Chế độ Ghi đè: bật xác nhận theo phạm vi Ghi đè dòng trùng (matched) hay Đồng bộ toàn đơn vị (unit)
      if (!localAppendMode) {
        const dupCount = dbOverlapAnalysis.duplicateRows.length;
        const editableDupCount = dupCount - dbOverlapAnalysis.lockedOverlapCount;
        const changedDupCount = dbOverlapAnalysis.changedOverlapCount;
        const lockedDupCount = dbOverlapAnalysis.lockedOverlapCount;
        const newCount = dbOverlapAnalysis.newRows.length;
        const absentCount = dbOverlapAnalysis.unitAbsentCount;

        if (replaceModeScope === 'unit') {
          if (editableDupCount > 0 || absentCount > 0 || otherDutyErrors.length > 0) {
            const ok = await confirmDelete({
              title: 'Xác nhận đồng bộ toàn danh sách đơn vị theo file',
              targetName: `Thay thế ${editableDupCount + absentCount} dòng hiện có bằng ${records.length} dòng trong file`,
              targetType: `Đồng bộ toàn đơn vị — ${targetJobDuty?.maCV || currentDeptMeta.name}`,
              message: `Bạn đã chọn "Đồng bộ toàn danh sách đơn vị": hệ thống sẽ chuyển ${editableDupCount + absentCount} bản ghi chưa duyệt của đơn vị (gồm ${absentCount} người không có trong file) vào Thùng rác và nạp lại ${records.length} dòng từ file.${
                lockedDupCount > 0 ? ` (${lockedDupCount} dòng đã duyệt thanh toán vẫn được giữ nguyên)` : ''
              }${otherDutyErrors.length > 0 ? ` (${otherDutyErrors.length} dòng lỗi sẽ bỏ qua)` : ''}`,
              dangerNotice:
                absentCount > 0
                  ? `Cảnh báo: Có ${absentCount} bản ghi không xuất hiện trong file sẽ bị gỡ khỏi danh sách chính (có thể khôi phục tại Thùng rác / Nhật ký).`
                  : 'Toàn bộ lịch sử thay đổi và nút Hoàn tác sẽ được lưu tự động trong Nhật ký.',
              confirmText: 'Xác nhận đồng bộ đơn vị',
              cancelText: 'Hủy bỏ',
            });
            if (!ok) return;
          }
        } else if (dupCount > 0 || otherDutyErrors.length > 0) {
          const ok = await confirmDelete({
            title:
              dupCount > 0
                ? 'Thông báo trùng dữ liệu — Xác nhận ghi đè'
                : 'Cảnh báo file còn dòng sai khi Ghi đè',
            targetName:
              dupCount > 0
                ? `${editableDupCount} dòng trùng${changedDupCount > 0 ? ` (${changedDupCount} dòng có thay đổi)` : ''} · ${newCount} dòng mới`
                : `${records.length} dòng hợp lệ (${otherDutyErrors.length} dòng sai sẽ bỏ qua)`,
            targetType: `Ghi đè dữ liệu trùng — ${targetJobDuty?.maCV || currentDeptMeta.name}`,
            message:
              dupCount > 0
                ? `Hệ thống phát hiện ${dupCount} dòng trong file đã tồn tại trên hệ thống${
                    changedDupCount > 0 ? ` (trong đó ${changedDupCount} dòng chưa duyệt có thay đổi số liệu)` : ''
                  }${lockedDupCount > 0 ? ` · ${lockedDupCount} dòng đã duyệt thanh toán sẽ được giữ nguyên` : ''}${
                    newCount > 0 ? ` và ${newCount} dòng mới` : ''
                  }. Bạn có chắc chắn muốn lấy dữ liệu từ file đè lên các dòng trùng chưa duyệt không?${
                    otherDutyErrors.length > 0 ? ` (${otherDutyErrors.length} dòng lỗi sẽ bỏ qua)` : ''
                  }`
                : `File đang có ${otherDutyErrors.length} dòng bị lỗi sẽ bị bỏ qua. Bạn có chắc chắn chỉ import ${records.length} dòng hợp lệ không?`,
            dangerNotice:
              'Các dòng trùng chưa duyệt sẽ được cập nhật theo dữ liệu trong file và có thể Hoàn tác tại Nhật ký. Dữ liệu khác không nằm trong file vẫn giữ nguyên.',
            confirmText: 'Xác nhận ghi đè',
            cancelText: 'Hủy bỏ',
          });
          if (!ok) return;
        }
      } else if (
        appendDuplicateStrategy === 'upsert_existing' &&
        dbOverlapAnalysis.changedOverlapCount > 0
      ) {
        const ok = await confirmDelete({
          title: 'Xác nhận đè lên dữ liệu cũ có thay đổi',
          targetName: `Đè ${dbOverlapAnalysis.changedOverlapCount} dòng đổi + Thêm ${dbOverlapAnalysis.newRows.length} dòng mới`,
          targetType: `Nhập bổ sung — ${targetJobDuty?.maCV || currentDeptMeta.name}`,
          message: `Bạn đã chọn phương án "Đè lên dữ liệu cũ": hệ thống sẽ cập nhật ${dbOverlapAnalysis.changedOverlapCount} dòng chưa duyệt đã thay đổi theo file mới và thêm ${dbOverlapAnalysis.newRows.length} dòng mới.${
            dbOverlapAnalysis.lockedOverlapCount > 0
              ? ` (${dbOverlapAnalysis.lockedOverlapCount} dòng đã duyệt thanh toán được giữ nguyên)`
              : ''
          }`,
          dangerNotice: 'Các thay đổi được lưu chi tiết (Trước → Sau) và hỗ trợ Hoàn tác 1-click trong Nhật ký.',
          confirmText: 'Đè lên & Import',
          cancelText: 'Xem lại',
        });
        if (!ok) return;
      }

      setIsImporting(true);
      try {
        const res = await onImportTeaching(
          records,
          localAppendMode,
          file.name,
          localAppendMode ? appendDuplicateStrategy : undefined,
          !localAppendMode ? replaceModeScope : undefined
        );
        if (res && res.success === false) {
          setFileError(res.message || 'Lỗi khi lưu dữ liệu xuống MySQL.');
        } else {
          const importedCnt = res?.inserted ?? records.length;
          try {
            const rawHist = localStorage.getItem('tdu_recent_other_imports_v1');
            const prevItems = rawHist
              ? (JSON.parse(rawHist) as Array<{ key: string; timestamp: number; count: number }>)
              : [];
            const fp = `${currentPeriodName}|${targetJobDuty?.maCV || mappedDepartmentUnit}|${file.name}|${file.size}`;
            const nextItems = [
              { key: fp, timestamp: Date.now(), count: importedCnt },
              ...prevItems.filter((i) => i.key !== fp && Date.now() - i.timestamp < 24 * 60 * 60 * 1000),
            ].slice(0, 20);
            localStorage.setItem('tdu_recent_other_imports_v1', JSON.stringify(nextItems));
          } catch {}
          setImportResult({
            importedCount: importedCnt,
            errorCount: otherDutyErrors.length,
            errors: otherDutyErrors,
            warnings: [...otherDutyWarnings, ...dbOverlapAnalysis.overlapWarnings],
            fileName: file.name,
            message: res?.message,
          });
        }
      } finally {
        setIsImporting(false);
      }
      return;
    }

    if (unitValidationErrors.length > 0 && !ignoreUnitErrors) {
      alert(
        `Phát hiện ${unitValidationErrors.length} hàng có lỗi đơn vị/mã nhân sự. Vui lòng kiểm tra lại file hoặc tích chọn "Bỏ qua các hàng lỗi này" để tiếp tục import các dòng hợp lệ.`
      );
      return;
    }

    const validCount = parsedRows.filter((r) => r.isUnitValid).length;
    if (ignoreUnitErrors && validCount === 0) {
      alert('Không có dòng dữ liệu hợp lệ nào để import.');
      return;
    }

    // Mở hộp thoại xác nhận lần cuối trước khi nạp dữ liệu
    setIsConfirmOpen(true);
  };

  const buildRecordsFromRows = (rowsToImport: any[]): TeachingRecord[] => {
    const rawHeaders = parsedRows[0]?.headers || rawWorkbookData?.headers || [];
    const fieldKeys = parsedRows[0]?.fieldKeys || rawWorkbookData?.fieldKeys;
    const {
      colMaGV,
      colHoTen,
      colHocVi,
      colKhoa,
      colHocPhan,
      colMaLop,
      colTheLoaiNCKH,
      colGioQCNCKH,
      colDienGiai1,
      colDienGiai2,
      colDienGiai3,
      colGhiChu,
      colMucDoHoanThanh,
      colMaCV,
      colSoLuong,
      colDieuKien,
      colCanCu,
      colSinhVien,
      colNhom,
      colGioMH,
      colThucGiang,
      colHsLop,
      colHsTC,
      colPhanLoai,
      colSTK,
      colNganHang,
      colDot,
      colIdKy,
      colHocKy,
      colNamHoc,
      colNgaySinh,
      colCCCD,
      colLT,
      colTH,
      colTinChi,
      colXepLoai,
      colSoHK,
      colLopCVHT,
      colSoNgay,
      colDiaBan,
    } = resolveImportColumns(rawHeaders, fieldKeys, mappedDepartmentUnit);

    const records: TeachingRecord[] = rowsToImport.map((item, index) => {
      const vals = item.values;
      const maGV = String(vals[colMaGV] || 'TDU' + (1000 + index)).trim();
      const hoTen = stripAcademicTitle(
        String(vals[colHoTen] || item.unitValidation?.personnel?.hoTen || 'Giảng viên TDU ' + (index + 1)).trim()
      );
      const ngaySinh = String((colNgaySinh !== -1 ? vals[colNgaySinh] : '') || '15/08/1985');
      const soCCCD = String((colCCCD !== -1 ? vals[colCCCD] : '') || '09208500' + (1000 + index));
      const hocVi = String((colHocVi !== -1 ? vals[colHocVi] : '') || item.unitValidation?.personnel?.hocVi || 'ThS');
      const khoa = String(
        (colKhoa !== -1 ? vals[colKhoa] : '') ||
          item.unitValidation?.personnel?.donVi ||
          (isOtherDutyMode ? 'Trường ĐH Tây Đô' : currentSelectedUnit.name)
      );

      const rawMaCV =
        (colMaCV !== -1 && vals[colMaCV] ? String(vals[colMaCV]).trim().toUpperCase() : '') ||
        (targetJobDuty
          ? String(targetJobDuty.maCV || '').trim().toUpperCase()
          : mappedDepartmentUnit === 'tuyen_sinh'
          ? 'CTTS'
          : mappedDepartmentUnit === 'co_van_hoc_tap'
          ? 'CVHT'
          : '');
      const rawSoLuong =
        colSoLuong !== -1 && vals[colSoLuong] !== undefined && vals[colSoLuong] !== ''
          ? Number(vals[colSoLuong]) || 0
          : 0;
      const rawDieuKien = colDieuKien !== -1 && vals[colDieuKien] ? String(vals[colDieuKien]).trim() : '';
      const rawCanCu = colCanCu !== -1 && vals[colCanCu] ? String(vals[colCanCu]).trim() : '';

      const dutyCatalogItem = rawMaCV ? findJobDutyByCode(rawMaCV, sharedJobDuties) : undefined;
      const preLopCvht = colLopCVHT !== -1 && vals[colLopCVHT] ? String(vals[colLopCVHT]).trim() : '';
      const isCvhtRow =
        rawMaCV === 'CVHT' ||
        mappedDepartmentUnit === 'co_van_hoc_tap' ||
        (!rawMaCV && Boolean(colXepLoai !== -1 && (vals[colXepLoai] || preLopCvht)));

      let finalTenHocPhan = colHocPhan !== -1 ? String(vals[colHocPhan] || '') : '';
      if (isCvhtRow) {
        finalTenHocPhan = preLopCvht ? `Cố vấn học tập - ${preLopCvht}` : dutyCatalogItem?.tenCV || 'Cố vấn học tập';
      } else if (mappedDepartmentUnit === 'cong_tac_khac') {
        if (!finalTenHocPhan || finalTenHocPhan === currentDeptMeta.task) {
          finalTenHocPhan = dutyCatalogItem?.tenCV || 'Nhiệm vụ công tác khác & ĐBCL';
        }
      } else if (!finalTenHocPhan) {
        finalTenHocPhan = dutyCatalogItem?.tenCV || currentDeptMeta.task;
      }

      const hocPhan = finalTenHocPhan;
      const maLop = String(
        (colMaLop !== -1 && vals[colMaLop]) ||
          (mappedDepartmentUnit === 'nckh'
            ? nckhTab === 'bai_bao'
              ? `BB_${index + 1}`
              : nckhTab === 'seminar'
              ? `SM_${index + 1}`
              : nckhTab === 'de_tai'
              ? `DT_${index + 1}`
              : `NCKH_${index + 1}`
            : rawMaCV
            ? `${rawMaCV}_${index + 1}`
            : `${mappedDepartmentUnit.toUpperCase()}_${100 + index}_TDU`)
      ).trim();

      const rawPhanLoai = normalizeStr(colPhanLoai !== -1 ? vals[colPhanLoai] : '');
      const phanLoaiGiangDay: 'ly_thuyet' | 'thuc_hanh_thuc_tap' =
        rawPhanLoai.includes('thuc') || rawPhanLoai.includes('lab')
          ? 'thuc_hanh_thuc_tap'
          : 'ly_thuyet';

      const isCourseProjectDuty = Boolean(
        dutyCatalogItem?.kieuTinh === 'CREDIT_MULTIPLIER' || ['DAC1', 'DAC2'].includes(rawMaCV)
      );
      const parsedTinChi = colTinChi !== -1 && vals[colTinChi] !== '' ? Number(vals[colTinChi]) || 0 : 0;
      const soTinChi =
        mappedDepartmentUnit === 'dao_tao'
          ? parsedTinChi || 3
          : isCourseProjectDuty
          ? parsedTinChi
          : 0;
      const soSinhVien =
        Number(colSinhVien !== -1 ? vals[colSinhVien] : colSoLuong !== -1 ? vals[colSoLuong] : 0) || 0;
      const soNhom = Number(colNhom !== -1 ? vals[colNhom] : 0) || 0;
      const soGioMonHoc = Number(colGioMH !== -1 ? vals[colGioMH] : 0) || 0;

      let lt = Number(colLT !== -1 ? vals[colLT] : 0) || 0;
      let th = Number(colTH !== -1 ? vals[colTH] : 0) || 0;
      let thucGiang = colThucGiang !== -1 ? Number(vals[colThucGiang]) || 0 : 0;

      if (mappedDepartmentUnit === 'nckh') {
        const nckhHours = Number(colGioQCNCKH !== -1 ? vals[colGioQCNCKH] : (colThucGiang !== -1 ? vals[colThucGiang] : 0)) || thucGiang || 0;
        if (nckhHours > 0) thucGiang = nckhHours;
      } else if (mappedDepartmentUnit === 'cong_tac_khac') {
        const explicitHours = colThucGiang !== -1 ? Number(vals[colThucGiang]) || 0 : 0;
        let dutyHours = explicitHours;
        if (!dutyHours) {
          if (isCvhtRow) {
            const rawXepLoai = colXepLoai !== -1 && vals[colXepLoai] ? String(vals[colXepLoai]).trim() : '';
            const rawSoHK = colSoHK !== -1 && vals[colSoHK] !== undefined && vals[colSoHK] !== '' ? Number(vals[colSoHK]) : 1;
            const advisorSiSo = Number(colSinhVien !== -1 ? vals[colSinhVien] : rawSoLuong) || rawSoLuong || 0;
            dutyHours =
              calculateAdvisorHours(rawXepLoai, advisorSiSo, !isNaN(rawSoHK) && rawSoHK > 0 ? rawSoHK : 1).tongGio || 0;
          } else if (dutyCatalogItem) {
            dutyHours = calculateDutyHours(rawMaCV, rawSoLuong || 0, sharedJobDuties, soTinChi || 1);
          }
        }
        if (dutyHours > 0) thucGiang = dutyHours;
      } else if (mappedDepartmentUnit === 'co_van_hoc_tap') {
        const rawXepLoai = colXepLoai !== -1 && vals[colXepLoai] ? String(vals[colXepLoai]).trim() : '';
        const rawSoHK = colSoHK !== -1 && vals[colSoHK] !== undefined && vals[colSoHK] !== '' ? Number(vals[colSoHK]) : 1;
        const calcCv = calculateAdvisorHours(rawXepLoai, soSinhVien, !isNaN(rawSoHK) && rawSoHK > 0 ? rawSoHK : 1);
        const explicitHours = colThucGiang !== -1 ? Number(vals[colThucGiang]) || 0 : 0;
        const cvHours = explicitHours || calcCv.tongGio || 0;
        if (cvHours > 0) thucGiang = cvHours;
      } else if (mappedDepartmentUnit === 'tuyen_sinh') {
        const rawNgay = colSoNgay !== -1 ? Number(vals[colSoNgay]) : rawSoLuong || 0;
        const cttsRate = findJobDutyByCode('CTTS', sharedJobDuties)?.heSoQuyDoi ?? 2.5;
        const explicitHours = colThucGiang !== -1 ? Number(vals[colThucGiang]) || 0 : 0;
        const tsHours = explicitHours || (rawNgay > 0 ? Number((rawNgay * cttsRate).toFixed(2)) : 0);
        if (tsHours > 0) thucGiang = tsHours;
      } else if (dutyCatalogItem && thucGiang === 0) {
        const dutyHours = calculateDutyHours(rawMaCV, rawSoLuong || 0, sharedJobDuties, soTinChi || 1);
        if (dutyHours > 0) thucGiang = dutyHours;
      }

      if (thucGiang === 0 && (lt > 0 || th > 0)) {
        thucGiang = lt + th;
      } else if (thucGiang > 0 && lt === 0 && th === 0) {
        if (phanLoaiGiangDay === 'thuc_hanh_thuc_tap') th = thucGiang;
        else lt = thucGiang;
      } else if (thucGiang === 0 && !isOtherDutyMode) {
        thucGiang = mappedDepartmentUnit === 'nckh' ? 60 : 30;
        if (phanLoaiGiangDay === 'thuc_hanh_thuc_tap') th = 30;
        else lt = 30;
      }

      const heSoLop = Number(colHsLop !== -1 ? vals[colHsLop] : 1.0) || 1.0;
      const heSoTinChi = Number(colHsTC !== -1 ? vals[colHsTC] : 1.0) || 1.0;
      const donGia = config.rates[hocVi] || (mappedDepartmentUnit === 'nckh' ? 180000 : 150000);
      const qc =
        mappedDepartmentUnit === 'nckh' || isOtherDutyMode
          ? thucGiang
          : Number((thucGiang * heSoLop * heSoTinChi).toFixed(2));
      const tongThuLao = Math.round(qc * donGia);
      const thue = Math.round(tongThuLao * config.taxRate);

      const soTaiKhoan = String((colSTK !== -1 ? vals[colSTK] : '') || '1028746' + (10000 + index));
      const nganHang = String((colNganHang !== -1 ? vals[colNganHang] : '') || 'VietinBank CN Cần Thơ');
      const rawIdKy = colIdKy !== -1 && vals[colIdKy] !== undefined && vals[colIdKy] !== '' ? Number(vals[colIdKy]) : NaN;
      const dotId = !isNaN(rawIdKy) && rawIdKy > 0 ? rawIdKy : undefined;
      const hocKy = colHocKy !== -1 && vals[colHocKy] ? String(vals[colHocKy]).trim() : undefined;
      const namHoc = colNamHoc !== -1 && vals[colNamHoc] ? String(vals[colNamHoc]).trim() : undefined;
      const dotFromRow = colDot !== -1 && vals[colDot] ? String(vals[colDot]).trim() : '';
      const dotFromPeriodCols = [hocKy, namHoc].filter(Boolean).join(' ').trim();
      const dotThanhToan = (dotFromRow || dotFromPeriodCols || currentPeriodName || 'Học kỳ 1 2026-2027').trim();

      const rawTheLoai = colTheLoaiNCKH !== -1 && vals[colTheLoaiNCKH] ? String(vals[colTheLoaiNCKH]).trim() : '';
      let theLoaiNCKH = rawTheLoai;
      if (mappedDepartmentUnit === 'nckh') {
        if (!theLoaiNCKH) {
          const searchContext = (
            (file?.name || '') +
            ' ' +
            (colHocPhan !== -1 ? rawHeaders[colHocPhan] : '')
          ).toLowerCase();
          if (searchContext.includes('seminar') || nckhTab === 'seminar') {
            theLoaiNCKH = 'Báo cáo Seminar';
          } else if (
            searchContext.includes('de_tai') ||
            searchContext.includes('detai') ||
            searchContext.includes('cong_trinh') ||
            searchContext.includes('congtrinh') ||
            searchContext.includes('luanvan') ||
            nckhTab === 'de_tai'
          ) {
            theLoaiNCKH = 'Đề tài NCKH';
          } else {
            theLoaiNCKH = 'Bài báo khoa học';
          }
        }
      }
      const rawDienGiai1 = colDienGiai1 !== -1 && vals[colDienGiai1] !== undefined && vals[colDienGiai1] !== null ? String(vals[colDienGiai1]).trim() : '';
      const rawDienGiai2 = colDienGiai2 !== -1 && vals[colDienGiai2] !== undefined && vals[colDienGiai2] !== null ? String(vals[colDienGiai2]).trim() : '';
      const rawDienGiai3 = colDienGiai3 !== -1 && vals[colDienGiai3] !== undefined && vals[colDienGiai3] !== null ? String(vals[colDienGiai3]).trim() : '';
      const rawGhiChu = colGhiChu !== -1 && vals[colGhiChu] ? String(vals[colGhiChu]).trim() : '';
      const rawXepLoaiCVHT =
        isCvhtRow && colXepLoai !== -1 && vals[colXepLoai] ? String(vals[colXepLoai]).trim() : undefined;
      const rawSoHKCVHT =
        isCvhtRow && colSoHK !== -1 && vals[colSoHK] !== undefined && vals[colSoHK] !== '' && !isNaN(Number(vals[colSoHK]))
          ? Number(vals[colSoHK])
          : isCvhtRow
          ? 1
          : undefined;
      const rawLopCVHT =
        isCvhtRow && colLopCVHT !== -1 && vals[colLopCVHT]
          ? String(vals[colLopCVHT]).trim()
          : isCvhtRow
          ? maLop
          : undefined;
      const rawSoNgayCT =
        colSoNgay !== -1 && vals[colSoNgay] !== undefined && vals[colSoNgay] !== ''
          ? Number(vals[colSoNgay]) || 0
          : mappedDepartmentUnit === 'tuyen_sinh'
          ? rawSoLuong
          : 0;
      const rawDiaBanTS = colDiaBan !== -1 && vals[colDiaBan] ? String(vals[colDiaBan]).trim() : undefined;
      const rawHoanThanh = colMucDoHoanThanh !== -1 && vals[colMucDoHoanThanh] ? String(vals[colMucDoHoanThanh]).toLowerCase() : '';
      const mucDoHoanThanhNCKH =
        mappedDepartmentUnit === 'nckh'
          ? rawHoanThanh.includes('khong') || rawHoanThanh.includes('chua')
            ? 'khong_hoan_thanh'
            : 'hoan_thanh'
          : undefined;

      return {
        id: `tdu-${mappedDepartmentUnit}-${Date.now()}-${index}`,
        tt: index + 1,
        maGV,
        hoTen,
        ngaySinh,
        soCCCD,
        hocHamHocVi: hocVi,
        khoaBoMon: khoa,
        phongBanQuanLy: isCvhtRow ? 'co_van_hoc_tap' : mappedDepartmentUnit,
        loaiHoatDong:
          mappedDepartmentUnit === 'nckh'
            ? theLoaiNCKH || 'Nghiên cứu khoa học'
            : mappedDepartmentUnit === 'cong_tac_khac'
            ? dutyCatalogItem?.nhomCV || 'Công tác khác'
            : currentDeptMeta.task,
        tenHocPhan: hocPhan,
        maLopHocPhan: maLop,
        noiDungNCKH: mappedDepartmentUnit === 'nckh' ? hocPhan : undefined,
        theLoaiNCKH,
        soGioQCNCKH: mappedDepartmentUnit === 'nckh' ? qc : undefined,
        dinhMucNCKH:
          mappedDepartmentUnit === 'nckh'
            ? hocVi.includes('GS') || hocVi.includes('PGS')
              ? 200
              : 150
            : undefined,
        mucDoHoanThanhNCKH,
        phanLoaiGiangDay,
        soTinChi,
        soSinhVien,
        soNhom,
        soGioMonHoc,
        soGioThucGiang: thucGiang,
        soTietLT: lt,
        soTietTH: th,
        heSoLop,
        heSoLopNhom: heSoLop,
        heSoTinChi,
        soGioQuyChuan: qc,
        tongTietQC: qc,
        donGiaTiet: donGia,
        tongTienThuLao: tongThuLao,
        thueTNCN: thue,
        thucNhan: tongThuLao - thue,
        soTaiKhoan,
        nganHang,
        nguoiThucHien: isOtherDutyMode
          ? `${currentDeptMeta.name} import`
          : `${currentSelectedUnit.name} import`,
        trangThai: item.isDuplicate ? 'trung_lap' : 'hop_le',
        dotThanhToan,
        dotId,
        hocKy,
        namHoc,
        nhomCongViec: dutyCatalogItem?.nhomCV,
        maCV: rawMaCV || (mappedDepartmentUnit === 'tuyen_sinh' ? 'CTTS' : mappedDepartmentUnit === 'co_van_hoc_tap' ? 'CVHT' : undefined),
        tenCongViec: dutyCatalogItem?.tenCV,
        quyDoiSoGio: dutyCatalogItem?.heSoQuyDoi,
        soLuong: rawSoLuong ?? rawSoNgayCT ?? 0,
        dienGiai1: rawDienGiai1 || undefined,
        dienGiai2: rawDienGiai2 || undefined,
        dienGiai3: rawDienGiai3 || undefined,
        tongSoGioTheoCV: dutyCatalogItem ? qc : undefined,
        dieuKien: rawDieuKien || dutyCatalogItem?.dieuKien,
        nhiemVuKiemNhiem: mappedDepartmentUnit === 'cong_tac_khac' ? hocPhan : undefined,
        lopCVHT: rawLopCVHT,
        xepLoaiCVHT: rawXepLoaiCVHT,
        soHocKyCVHT: rawSoHKCVHT,
        soNgayCongTac: rawSoNgayCT,
        diaBanTuyenSinh: rawDiaBanTS,
        ghiChu: rawGhiChu || rawCanCu || (mappedDepartmentUnit === 'cong_tac_khac' ? dutyCatalogItem?.ghiChu : undefined),
      };
    });
    return records;
  };

  /**
   * Khi người dùng đã bấm "Xác nhận Import" trong ô xác nhận (cho Đào tạo / NCKH)
   */
  const handleConfirmFinalImport = () => {
    setIsConfirmOpen(false);

    let rowsToImport = parsedRows;
    if (unitValidationErrors.length > 0 && ignoreUnitErrors) {
      rowsToImport = parsedRows.filter((item) => item.isUnitValid);
    }

    if (rowsToImport.length === 0) return;
    const records = buildRecordsFromRows(rowsToImport);
    onImportTeaching(records, localAppendMode, file?.name);
    onClose();
  };

  if (!isOpen) return null;

  // Lọc danh sách đơn vị theo Khối được chọn
  const displayUnits = TDU_ORGANIZATION_UNITS.filter((u) => {
    if (selectedBlockTab === 'toan_truong') return true;
    return u.category === selectedBlockTab;
  });

  const validRowCount = parsedRows.filter((r) => r.isUnitValid).length;
  const errorRowCount = isOtherDutyMode ? otherDutyErrors.length : unitValidationErrors.length;
  const willImportCount = isOtherDutyMode
    ? validRowCount
    : ignoreUnitErrors
    ? validRowCount
    : errorRowCount === 0
    ? validRowCount
    : 0;

  return (
    <>
      {/* POPUP IMPORT CHÍNH: KHÔNG CÓ VIỀN XANH (Border trung tính border-slate-200/slate-300) */}
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <div className="bg-white w-full max-w-2xl max-h-[92vh] rounded-[24px] shadow-2xl overflow-hidden border border-slate-200 relative animate-fadeIn flex flex-col shrink-0">
          {/* Nút đóng X ở góc trên bên phải */}
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer z-20"
            title="Đóng popup"
          >
            <X className="w-4 h-4 stroke-[2]" />
          </button>

          {/* HEADER MODAL - Không dùng viền xanh lá */}
          <div className="px-6 pt-5 pb-3.5 border-b border-slate-100 flex items-center gap-3 bg-slate-50/70">
            <div className="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0 shadow-2xs">
              <UploadCloud className="w-5 h-5 stroke-[1.8]" />
            </div>
            <div className="min-w-0 pr-8">
              <h3 className="text-[17px] font-bold text-slate-900 tracking-tight flex items-center gap-2 flex-wrap">
                <span>
                  {targetJobDuty
                    ? `Import Excel — ${targetJobDuty.tenCV} (${targetJobDuty.maCV})`
                    : isOtherDutyMode
                    ? `Import Excel — ${currentDeptMeta.name}`
                    : 'Import dữ liệu thanh toán & thù lao'}
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  {currentPeriodName}
                </span>
              </h3>
              <p className="text-[12px] text-slate-500 mt-0.5">
                {isOtherDutyMode
                  ? 'Chọn tập tin Excel đã nhập liệu và bấm Import — hệ thống tự động thống kê số dòng thành công, dòng sai và chú thích ở khung bên dưới'
                  : 'Kéo thả file ở trên và chọn Đơn vị/Phòng ban bên dưới để đối soát mã nhân sự'}
              </p>
            </div>
          </div>

          {/* BODY MODAL CÓ CUỘN */}
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
            {/* ======================================================== */}
            {/* 1. Ở TRÊN: Ô KÉO THẢ UPLOAD FILE EXCEL (Theo yêu cầu)    */}
            {/* ======================================================== */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[12.5px] font-bold text-slate-800">
                <span className="flex items-center gap-1.5">
                  <UploadCloud className="w-4 h-4 text-slate-600" />
                  <span>1. Chọn hoặc kéo thả tập tin Excel (.xlsx, .xls)</span>
                  <span className="text-red-500">*</span>
                </span>

                {/* Nút tải file mẫu */}
                {mappedDepartmentUnit === 'nckh' ? (
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">Tải mẫu rút gọn:</span>
                    <button
                      type="button"
                      onClick={(e) => handleDownloadTemplateClick(e, 'bai_bao')}
                      className="text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded inline-flex items-center gap-1 cursor-pointer transition-colors"
                      title="Tải biểu mẫu Bài báo khoa học (8 cột rút gọn)"
                    >
                      <Download className="w-3 h-3" />
                      <span>1. Bài báo</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDownloadTemplateClick(e, 'seminar')}
                      className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded inline-flex items-center gap-1 cursor-pointer transition-colors"
                      title="Tải biểu mẫu Báo cáo Seminar (8 cột rút gọn)"
                    >
                      <Download className="w-3 h-3" />
                      <span>2. Seminar</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDownloadTemplateClick(e, 'de_tai')}
                      className="text-[11px] font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2 py-0.5 rounded inline-flex items-center gap-1 cursor-pointer transition-colors"
                      title="Tải biểu mẫu Đề tài NCKH (8 cột rút gọn)"
                    >
                      <Download className="w-3 h-3" />
                      <span>3. Đề tài NCKH</span>
                    </button>
                  </div>
                ) : (
                  <a
                    href={`/templates/${currentDeptMeta.sample}`}
                    download={currentDeptMeta.sample}
                    onClick={(e) => handleDownloadTemplateClick(e)}
                    className="text-[11.5px] font-semibold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer no-underline"
                    title="Tải biểu mẫu Excel chuẩn"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloadSuccess ? 'Đã tải mẫu xong!' : 'Tải file mẫu chuẩn'}</span>
                  </a>
                )}
              </div>

              {/* Khung kéo thả: Viền nét đứt trung tính (KHÔNG CÓ VIỀN XANH) */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-2xl p-4 text-center transition-all bg-slate-50/40 ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50/30'
                    : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50/70'
                }`}
              >
                <input
                  type="file"
                  accept=".xlsx, .xls"
                  onChange={handleFileUpload}
                  id="excel-file-upload-input"
                  className="hidden"
                />

                <div className="w-9 h-9 rounded-full bg-white border border-slate-200 shadow-2xs flex items-center justify-center text-slate-600 mx-auto mb-1.5">
                  <UploadCloud className="w-4.5 h-4.5 stroke-[1.8]" />
                </div>

                <div className="font-semibold text-slate-800 text-[13px]">
                  Kéo thả file Excel vào đây hoặc bấm nút để chọn file
                </div>

                <div className="text-slate-400 text-[11px] mt-0.5">
                  Định dạng hỗ trợ: XLS, XLSX — Tối đa 20MB
                </div>

                <div className="mt-2.5 flex items-center justify-center gap-2">
                  <label
                    htmlFor="excel-file-upload-input"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11.5px] shadow-2xs cursor-pointer transition-colors"
                  >
                    Chọn file từ máy
                  </label>
                </div>
              </div>

              {/* Thông báo lỗi file */}
              {fileError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl border border-red-200 flex items-center gap-2 text-[12px]">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{fileError}</span>
                </div>
              )}

              {/* Thẻ hiển thị thông tin file đã chọn */}
              {file && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 animate-fadeIn">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-blue-600 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-[12.5px] truncate" title={file.name}>
                        {file.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {(file.size / 1024).toFixed(1)} KB · Đã đọc <strong>{parsedRows.length}</strong> hàng
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                    {rawWorkbookData?.fieldKeys && rawWorkbookData.fieldKeys.length > 0 && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-md font-semibold text-[11px]"
                        title="Hệ thống đã nhận diện hàng biến ẩn để gán cố định chính xác từng cột dữ liệu"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>Gán cứng cột theo biến</span>
                      </span>
                    )}
                    <span className="px-2 py-0.5 bg-emerald-100/90 text-emerald-800 rounded-md font-semibold text-[11px]">
                      {validRowCount} hợp lệ
                    </span>
                    {errorRowCount > 0 && (
                      <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded-md font-semibold text-[11px]">
                        {isOtherDutyMode ? `${errorRowCount} dòng sai` : `${errorRowCount} sai đơn vị`}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setRawWorkbookData(null);
                        setParsedRows([]);
                        setUnitValidationErrors([]);
                        setOtherDutyErrors([]);
                        setOtherDutyWarnings([]);
                        setSkippedEmptyTemplateCount(0);
                        setGeneralValidationErrors([]);
                        setImportResult(null);
                      }}
                      className="p-1 text-slate-400 hover:text-red-600 hover:bg-slate-200/60 rounded-md transition-colors cursor-pointer ml-1"
                      title="Gỡ bỏ file"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ======================================================== */}
            {/* CÔNG TÁC KHÁC: KHỎI CHỌN KHOA — NÚT IMPORT + KHUNG BÁO CÁO DƯỚI */}
            {/* ======================================================== */}
            {isOtherDutyMode && (
              <>
                {isPeriodLocked && (
                  <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-rose-900">
                    <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                    <div>
                      <span className="font-bold">Kỳ thanh toán đã khóa:</span> bạn chỉ có thể kiểm tra trước nội dung file, chức năng import/ghi đè đã được khóa.
                    </div>
                  </div>
                )}

                {recentSameFileWarning && !importResult && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 flex items-center justify-between gap-2 text-[11.5px] text-amber-950">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>{recentSameFileWarning}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecentSameFileWarning(null)}
                      className="p-0.5 text-amber-700 hover:text-amber-950 cursor-pointer shrink-0"
                      title="Ẩn cảnh báo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-2 text-[11.5px]">
                    <span className="text-slate-600 font-medium">Chế độ import:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setLocalAppendMode(false);
                        setImportResult(null);
                        setFileError(null);
                      }}
                      title="Dữ liệu đã có trong hệ thống nếu file có nữa sẽ bị lấy dữ liệu từ file đè lên (có thông báo trùng & xác nhận)"
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer font-medium ${
                        !localAppendMode
                          ? 'bg-slate-900 text-white shadow-2xs font-bold'
                          : 'bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200'
                      }`}
                    >
                      Ghi đè
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLocalAppendMode(true);
                        setImportResult(null);
                        setFileError(null);
                      }}
                      title="Giữ nguyên dữ liệu cũ; chỉ import thêm các dòng mới. Nếu dữ liệu cũ thay đổi sẽ hỏi giữ cũ hay đè lên"
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer font-medium ${
                        localAppendMode
                          ? 'bg-slate-900 text-white shadow-2xs font-bold'
                          : 'bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200'
                      }`}
                    >
                      Nhập bổ sung
                    </button>
                  </div>

                  {(() => {
                    const hasDbOverlapInAppend =
                      localAppendMode && dbOverlapAnalysis.duplicateRows.length > 0;
                    const appendTargetCount =
                      appendDuplicateStrategy === 'skip_existing'
                        ? dbOverlapAnalysis.newRows.length
                        : validRowCount;
                    const effectiveCount = localAppendMode ? appendTargetCount : validRowCount;
                    const isBtnDisabled =
                      isPeriodLocked || !file || effectiveCount === 0 || isImporting || Boolean(importResult);

                    const buttonLabel = isPeriodLocked
                      ? 'Kỳ đã khóa'
                      : isImporting
                      ? 'Đang import...'
                      : importResult
                      ? `Đã import (${importResult.importedCount} dòng)`
                      : !localAppendMode
                      ? replaceModeScope === 'unit'
                        ? `Đồng bộ toàn đơn vị (${validRowCount} dòng)`
                        : dbOverlapAnalysis.duplicateRows.length > 0
                        ? `Ghi đè & Import (${validRowCount} dòng)`
                        : `Import dữ liệu (${validRowCount} dòng)`
                      : !hasDbOverlapInAppend
                      ? `Import bổ sung (${validRowCount} dòng)`
                      : appendDuplicateStrategy === 'skip_existing'
                      ? dbOverlapAnalysis.newRows.length > 0
                        ? `Chỉ import ${dbOverlapAnalysis.newRows.length} dòng mới`
                        : `Không có dòng mới (0/${validRowCount})`
                      : appendDuplicateStrategy === 'upsert_existing'
                      ? `Đè ${dbOverlapAnalysis.changedOverlapCount} dòng đổi + Thêm ${dbOverlapAnalysis.newRows.length} mới`
                      : `Import tất cả (${validRowCount} dòng)`;

                    return (
                      <button
                        type="button"
                        onClick={handleTriggerImport}
                        disabled={isBtnDisabled}
                        className={`h-[36px] px-4 rounded-xl font-bold text-[12.5px] shadow-xs transition-all flex items-center gap-2 ${
                          isBtnDisabled
                            ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-200'
                            : 'bg-[#005325] hover:bg-[#00421d] text-white cursor-pointer border border-[#005325]'
                        }`}
                      >
                        {isPeriodLocked ? <Lock className="w-4 h-4" /> : <UploadCloud className="w-4 h-4" />}
                        <span>{buttonLabel}</span>
                      </button>
                    );
                  })()}
                </div>

                {/* THÔNG BÁO TRÙNG & PHẠM VI KHI Ở CHẾ ĐỘ GHI ĐÈ */}
                {file && !importResult && !localAppendMode && (dbOverlapAnalysis.duplicateRows.length > 0 || dbOverlapAnalysis.unitAbsentCount > 0) && (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-3.5 space-y-2.5 animate-fadeIn">
                    <div className="flex items-start justify-between gap-2.5 flex-wrap">
                      <div className="flex items-start gap-2.5 flex-1 min-w-[260px]">
                        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div className="text-[12px] text-amber-950 leading-relaxed flex-1">
                          <div className="font-bold flex flex-wrap items-center gap-1.5">
                            <span>
                              Thông báo trùng (Ghi đè): {dbOverlapAnalysis.duplicateRows.length} dòng đã có trên hệ thống
                            </span>
                            {dbOverlapAnalysis.changedOverlapCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950 text-[10.5px] font-bold">
                                {dbOverlapAnalysis.changedOverlapCount} dòng có thay đổi
                              </span>
                            )}
                            {dbOverlapAnalysis.lockedOverlapCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 text-[10.5px] font-bold">
                                {dbOverlapAnalysis.lockedOverlapCount} dòng đã duyệt (khóa bảo vệ)
                              </span>
                            )}
                            {dbOverlapAnalysis.newRows.length > 0 && (
                              <span className="text-[#005325] font-bold">
                                · {dbOverlapAnalysis.newRows.length} dòng mới
                              </span>
                            )}
                          </div>
                          <div className="text-[11.5px] text-amber-900 mt-0.5">
                            {replaceModeScope === 'unit' ? (
                              <>
                                Chế độ <b>Đồng bộ toàn đơn vị</b> sẽ thay thế toàn bộ dữ liệu chưa duyệt của đơn vị trong file bằng file này (sẽ xóa mềm <b>{dbOverlapAnalysis.unitAbsentCount}</b> dòng vắng mặt khỏi file).
                              </>
                            ) : (
                              <>
                                Khi bấm <b>Ghi đè &amp; Import</b>, hệ thống lấy dữ liệu trong file <b>đè lên</b> các dòng trùng chưa duyệt và thêm dòng mới (giữ nguyên các dòng không nằm trong file).
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {dbOverlapAnalysis.duplicateRows.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setOverlapPreviewOnlyChanged(dbOverlapAnalysis.changedOverlapCount > 0);
                            setShowOverlapPreviewModal(true);
                          }}
                          className="h-[30px] px-2.5 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                        >
                          <GitCompare className="w-3.5 h-3.5 text-amber-700" />
                          <span>Xem bảng Trước → Sau ({dbOverlapAnalysis.duplicateRows.length})</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] pt-1">
                      <label
                        className={`flex items-start gap-2 p-2 rounded-xl border cursor-pointer transition-colors ${
                          replaceModeScope === 'matched'
                            ? 'bg-white border-[#005325] ring-1 ring-[#005325]/20'
                            : 'bg-white/60 border-amber-200 hover:bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="replaceModeScope"
                          checked={replaceModeScope === 'matched'}
                          onChange={() => setReplaceModeScope('matched')}
                          className="mt-0.5 accent-[#005325] cursor-pointer"
                        />
                        <div>
                          <div className="font-bold text-slate-900">Chỉ đè các dòng trùng (An toàn)</div>
                          <div className="text-slate-600">Giữ nguyên các dòng khác trên hệ thống không nằm trong file.</div>
                        </div>
                      </label>

                      <label
                        className={`flex items-start gap-2 p-2 rounded-xl border cursor-pointer transition-colors ${
                          replaceModeScope === 'unit'
                            ? 'bg-white border-rose-500 ring-1 ring-rose-500/20'
                            : 'bg-white/60 border-amber-200 hover:bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="replaceModeScope"
                          checked={replaceModeScope === 'unit'}
                          onChange={() => setReplaceModeScope('unit')}
                          className="mt-0.5 accent-rose-600 cursor-pointer"
                        />
                        <div>
                          <div className="font-bold text-slate-900">
                            Đồng bộ toàn danh sách đơn vị theo file
                            {dbOverlapAnalysis.unitAbsentCount > 0 && (
                              <span className="ml-1 text-rose-700 font-semibold">
                                (gỡ {dbOverlapAnalysis.unitAbsentCount} dòng vắng mặt)
                              </span>
                            )}
                          </div>
                          <div className="text-slate-600">Dùng khi muốn xóa bớt người thừa bằng cách loại khỏi file rồi import lại.</div>
                        </div>
                      </label>
                    </div>
                  </div>
                )}

                {/* THÔNG BÁO & TÙY CHỌN KHI Ở CHẾ ĐỘ NHẬP BỔ SUNG */}
                {file && !importResult && localAppendMode && dbOverlapAnalysis.duplicateRows.length > 0 && (
                  dbOverlapAnalysis.changedOverlapCount === 0 ? (
                    <div className="rounded-2xl border border-emerald-300 bg-emerald-50/75 p-3.5 space-y-2 animate-fadeIn">
                      <div className="flex items-start justify-between gap-2.5 flex-wrap">
                        <div className="flex items-start gap-2.5 flex-1">
                          <CheckCircle2 className="w-4 h-4 text-[#005325] shrink-0 mt-0.5" />
                          <div className="text-[12px] text-slate-900 leading-relaxed flex-1">
                            <div className="font-bold">
                              Phát hiện {dbOverlapAnalysis.duplicateRows.length} dòng cũ giống hệt hệ thống (không thay đổi) &amp;{' '}
                              <span className="text-[#005325]">{dbOverlapAnalysis.newRows.length} dòng mới</span>
                            </div>
                            <div className="text-[11.5px] text-slate-700 mt-0.5">
                              {dbOverlapAnalysis.newRows.length > 0 ? (
                                <>
                                  Hệ thống tự động giữ nguyên {dbOverlapAnalysis.duplicateRows.length} dòng cũ và{' '}
                                  <b className="text-[#005325]">chỉ import {dbOverlapAnalysis.newRows.length} dòng mới</b>.
                                </>
                              ) : (
                                <>Toàn bộ các dòng trong file đã tồn tại và giống hệt dữ liệu trên hệ thống (0 dòng mới).</>
                              )}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOverlapPreviewOnlyChanged(false);
                            setShowOverlapPreviewModal(true);
                          }}
                          className="h-[28px] px-2.5 rounded-lg bg-white hover:bg-emerald-100 text-[#005325] border border-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <GitCompare className="w-3.5 h-3.5" />
                          <span>Xem {dbOverlapAnalysis.duplicateRows.length} dòng trùng</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-3.5 space-y-2.5 animate-fadeIn">
                      <div className="flex items-start justify-between gap-2.5 flex-wrap">
                        <div className="flex items-start gap-2.5 flex-1 min-w-[260px]">
                          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                          <div className="text-[12px] text-amber-950 leading-relaxed flex-1">
                            <div className="font-bold flex flex-wrap items-center gap-1.5">
                              <span>
                                Phát hiện {dbOverlapAnalysis.changedOverlapCount} dòng dữ liệu cũ có thay đổi so với hệ thống!
                              </span>
                              {dbOverlapAnalysis.lockedOverlapCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 text-[10.5px] font-bold">
                                  {dbOverlapAnalysis.lockedOverlapCount} dòng đã duyệt (khóa)
                                </span>
                              )}
                              {dbOverlapAnalysis.newRows.length > 0 && (
                                <span className="text-[#005325]">
                                  ({dbOverlapAnalysis.newRows.length} dòng mới)
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-amber-800 mt-0.5">
                              Dữ liệu cũ của giảng viên trong file khác với số liệu đang lưu trên hệ thống. Vui lòng chọn <b>Giữ dữ liệu cũ</b> hay <b>Đè lên luôn</b>:
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOverlapPreviewOnlyChanged(true);
                            setShowOverlapPreviewModal(true);
                          }}
                          className="h-[30px] px-2.5 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                        >
                          <GitCompare className="w-3.5 h-3.5 text-amber-700" />
                          <span>Xem toàn bộ thay đổi Trước → Sau ({dbOverlapAnalysis.changedOverlapCount})</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 text-[11.5px]">
                        <label
                          className={`flex items-start gap-2.5 p-2 rounded-xl border cursor-pointer transition-colors ${
                            appendDuplicateStrategy === 'skip_existing'
                              ? 'bg-white border-[#005325] ring-1 ring-[#005325]/25'
                              : 'bg-white/60 border-amber-200 hover:bg-white'
                          }`}
                        >
                          <input
                            type="radio"
                            name="appendDuplicateStrategy"
                            checked={appendDuplicateStrategy === 'skip_existing'}
                            onChange={() => {
                              setAppendDuplicateStrategy('skip_existing');
                              setFileError(null);
                            }}
                            className="mt-0.5 accent-[#005325] cursor-pointer"
                          />
                          <div>
                            <div className="font-bold text-slate-900">
                              Giữ dữ liệu cũ — Chỉ import {dbOverlapAnalysis.newRows.length} dòng mới
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-[#005325] text-[10px] font-bold">
                                Mặc định
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Giữ nguyên toàn bộ {dbOverlapAnalysis.duplicateRows.length} dòng cũ đang có trên hệ thống (bỏ qua thay đổi), chỉ nạp thêm {dbOverlapAnalysis.newRows.length} dòng mới.
                            </div>
                          </div>
                        </label>

                        <label
                          className={`flex items-start gap-2.5 p-2 rounded-xl border cursor-pointer transition-colors ${
                            appendDuplicateStrategy === 'upsert_existing'
                              ? 'bg-white border-blue-600 ring-1 ring-blue-600/20'
                              : 'bg-white/60 border-amber-200 hover:bg-white'
                          }`}
                        >
                          <input
                            type="radio"
                            name="appendDuplicateStrategy"
                            checked={appendDuplicateStrategy === 'upsert_existing'}
                            onChange={() => {
                              setAppendDuplicateStrategy('upsert_existing');
                              setFileError(null);
                            }}
                            className="mt-0.5 accent-blue-600 cursor-pointer"
                          />
                          <div>
                            <div className="font-bold text-slate-900">
                              Đè lên luôn ({dbOverlapAnalysis.changedOverlapCount} dòng thay đổi) + Thêm {dbOverlapAnalysis.newRows.length} dòng mới
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Lấy số liệu mới trong file đè lên {dbOverlapAnalysis.changedOverlapCount} dòng cũ bị thay đổi, thêm {dbOverlapAnalysis.newRows.length} dòng mới và ghi chi tiết Trước → Sau vào Nhật ký.
                            </div>
                          </div>
                        </label>

                        <label
                          className={`flex items-start gap-2.5 p-2 rounded-xl border cursor-pointer transition-colors ${
                            appendDuplicateStrategy === 'insert_all'
                              ? 'bg-white border-slate-700 ring-1 ring-slate-700/20'
                              : 'bg-white/60 border-amber-200 hover:bg-white'
                          }`}
                        >
                          <input
                            type="radio"
                            name="appendDuplicateStrategy"
                            checked={appendDuplicateStrategy === 'insert_all'}
                            onChange={() => {
                              setAppendDuplicateStrategy('insert_all');
                              setFileError(null);
                            }}
                            className="mt-0.5 accent-slate-700 cursor-pointer"
                          />
                          <div>
                            <div className="font-bold text-slate-900">
                              Chèn tất cả {validRowCount} dòng thành đợt bổ sung tách biệt
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Giữ nguyên dữ liệu cũ và cộng thêm một đợt mới hoàn toàn (dành cho đợt công tác phát sinh riêng trong cùng kỳ).
                            </div>
                          </div>
                        </label>
                      </div>
                    </div>
                  )
                )}

                {/* KHUNG THÔNG BÁO KẾT QUẢ & DÒNG SAI + CHÚ THÍCH */}
                {(file || importResult) && (
                  <div
                    className={`rounded-2xl border p-3.5 space-y-3 animate-fadeIn ${
                      importResult
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : otherDutyErrors.length > 0
                        ? 'bg-amber-50/60 border-amber-300'
                        : 'bg-slate-50/80 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {importResult ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        ) : otherDutyErrors.length > 0 ? (
                          <FileWarning className="w-5 h-5 text-amber-600 shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
                        )}
                        <div>
                          <div className="text-[13px] font-bold text-slate-900">
                            {importResult
                              ? 'Kết quả Import dữ liệu Công tác khác'
                              : 'Kết quả kiểm tra file trước khi Import'}
                          </div>
                          {skippedEmptyTemplateCount > 0 && (
                            <div className="text-[11px] text-slate-500">
                              Đã tự động bỏ qua {skippedEmptyTemplateCount} dòng mẫu để trống chưa nhập số lượng.
                            </div>
                          )}
                        </div>
                      </div>

                      {(importResult ? importResult.errors : otherDutyErrors).length > 0 && (
                        <button
                          type="button"
                          onClick={handleExportErrorList}
                          className="h-[28px] px-2.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 font-semibold text-[11px] shadow-2xs flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Download className="w-3 h-3" />
                          <span>Xuất danh sách dòng sai (.xlsx)</span>
                        </button>
                      )}
                    </div>

                    {/* Thống kê số dòng thành công / hợp lệ và số dòng sai */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="bg-white border border-emerald-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-slate-500">
                            {importResult ? 'Số dòng import thành công' : 'Số dòng hợp lệ sẵn sàng import'}
                          </div>
                          <div className="text-[20px] font-extrabold text-emerald-700 leading-tight mt-0.5">
                            {importResult ? importResult.importedCount : validRowCount}{' '}
                            <span className="text-[12px] font-semibold">dòng</span>
                          </div>
                        </div>
                        <CheckCircle2 className="w-6 h-6 text-emerald-500/80" />
                      </div>

                      <div
                        className={`bg-white rounded-xl px-3.5 py-2.5 flex items-center justify-between border ${
                          (importResult ? importResult.errorCount : otherDutyErrors.length) > 0
                            ? 'border-rose-300'
                            : 'border-slate-200'
                        }`}
                      >
                        <div>
                          <div className="text-[11px] font-medium text-slate-500">
                            {importResult ? 'Số dòng sai (đã bỏ qua)' : 'Số dòng sai phát hiện'}
                          </div>
                          <div
                            className={`text-[20px] font-extrabold leading-tight mt-0.5 ${
                              (importResult ? importResult.errorCount : otherDutyErrors.length) > 0
                                ? 'text-rose-600'
                                : 'text-slate-700'
                            }`}
                          >
                            {importResult ? importResult.errorCount : otherDutyErrors.length}{' '}
                            <span className="text-[12px] font-semibold">dòng</span>
                          </div>
                        </div>
                        <AlertCircle
                          className={`w-6 h-6 ${
                            (importResult ? importResult.errorCount : otherDutyErrors.length) > 0
                              ? 'text-rose-500/80'
                              : 'text-slate-300'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Bảng chi tiết: Dòng nào sai + Chú thích */}
                    {(() => {
                      const errList = importResult ? importResult.errors : otherDutyErrors;
                      const warnList = importResult
                        ? importResult.warnings
                        : [...otherDutyWarnings, ...dbOverlapAnalysis.overlapWarnings];
                      const combinedRows = [
                        ...errList.map((e) => ({ ...e, kind: 'error' as const })),
                        ...warnList.map((w) => ({ ...w, kind: 'warning' as const })),
                      ];
                      if (combinedRows.length === 0) {
                        return (
                          <div className="text-[11.5px] text-emerald-800 bg-white border border-emerald-200 rounded-xl px-3 py-2 flex items-center gap-2">
                            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                              {importResult
                                ? importResult.message ||
                                  `Toàn bộ ${importResult.importedCount} dòng trong file "${importResult.fileName}" đều hợp lệ và đã được lưu vào MySQL thành công.`
                                : `Toàn bộ ${validRowCount} dòng đã đọc đều hợp lệ, không có dòng sai. Bấm "Import dữ liệu" để lưu vào hệ thống.`}
                            </span>
                          </div>
                        );
                      }
                      return (
                        <div className="space-y-2">
                          {importResult?.message && (
                            <div className="text-[11.5px] text-emerald-800 bg-white border border-emerald-200 rounded-xl px-3 py-2 flex items-center gap-2">
                              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>{importResult.message}</span>
                            </div>
                          )}
                          <div className="border border-rose-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                          <div className="bg-rose-50/90 px-3 py-1.5 border-b border-rose-200 text-[11.5px] font-bold text-rose-900">
                            Chi tiết dòng sai & chú thích xử lý ({errList.length} lỗi
                            {warnList.length > 0 ? `, ${warnList.length} lưu ý` : ''})
                          </div>
                          <div className="max-h-48 overflow-y-auto">
                            <table className="w-full text-left text-[11px] border-collapse">
                              <thead className="bg-slate-100 text-slate-700 sticky top-0 font-bold border-b border-slate-200">
                                <tr>
                                  <th className="py-1.5 px-2 text-center w-16">Vị trí</th>
                                  <th className="py-1.5 px-2 w-24">Mã GV</th>
                                  <th className="py-1.5 px-2 w-32">Họ và tên</th>
                                  <th className="py-1.5 px-2 w-20 text-center">Mã CV</th>
                                  <th className="py-1.5 px-2">Dòng sai & Chú thích</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-slate-800">
                                {combinedRows.map((item, i) => (
                                  <tr
                                    key={i}
                                    className={item.kind === 'error' ? 'hover:bg-rose-50/40' : 'hover:bg-amber-50/40'}
                                  >
                                    <td
                                      className={`py-1.5 px-2 text-center font-bold ${
                                        item.kind === 'error' ? 'text-rose-700 bg-rose-50/40' : 'text-amber-700 bg-amber-50/40'
                                      }`}
                                    >
                                      Dòng {item.rowNumber}
                                    </td>
                                    <td className="py-1.5 px-2 font-mono font-semibold text-slate-900">
                                      {item.maGV}
                                    </td>
                                    <td className="py-1.5 px-2 truncate max-w-[130px]" title={item.hoTen}>
                                      {item.hoTen}
                                    </td>
                                    <td className="py-1.5 px-2 text-center font-mono text-slate-700">
                                      {item.maCV}
                                    </td>
                                    <td className="py-1.5 px-2">
                                      <div
                                        className={`font-semibold ${
                                          item.kind === 'error' ? 'text-rose-700' : 'text-amber-800'
                                        }`}
                                      >
                                        {item.reason}
                                      </div>
                                      <div className="text-[10.5px] text-slate-500 mt-0.5">
                                        Chú thích: {item.note}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </>
            )}

            {/* ======================================================== */}
            {/* 2. Ở DƯỚI: BOX DẠNG LIST CHỨA DANH SÁCH 4 KHỐI ĐƠN VỊ   */}
            {/* (Chỉ hiện cho Giờ giảng / NCKH, ẩn ở Công tác khác)     */}
            {/* ======================================================== */}
            {!isOtherDutyMode && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[12.5px] font-bold text-slate-800">
                <span className="flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-slate-600" />
                  <span>2. Danh sách Đơn vị tiếp nhận dữ liệu (Chia làm 4 Khối)</span>
                  <span className="text-red-500">*</span>
                </span>
              </div>

              {/* TABS CHUYỂN 4 KHỐI (KHÔNG CÓ VIỀN XANH) */}
              <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[11.5px] font-medium scrollbar-none">
                <button
                  type="button"
                  onClick={() => setSelectedBlockTab('khoi_phong_ban')}
                  className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer shrink-0 ${
                    selectedBlockTab === 'khoi_phong_ban'
                      ? 'bg-slate-900 text-white font-bold shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 border border-slate-200'
                  }`}
                >
                  Khối Phòng ban (8)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBlockTab('khoi_khoa')}
                  className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer shrink-0 ${
                    selectedBlockTab === 'khoi_khoa'
                      ? 'bg-slate-900 text-white font-bold shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 border border-slate-200'
                  }`}
                >
                  Khối Khoa (9)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBlockTab('khoi_tt_ban')}
                  className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer shrink-0 ${
                    selectedBlockTab === 'khoi_tt_ban'
                      ? 'bg-slate-900 text-white font-bold shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 border border-slate-200'
                  }`}
                >
                  Khối Trung tâm / Ban (5)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBlockTab('khoi_dang_doan')}
                  className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer shrink-0 ${
                    selectedBlockTab === 'khoi_dang_doan'
                      ? 'bg-slate-900 text-white font-bold shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 border border-slate-200'
                  }`}
                >
                  Khối Đảng – Đoàn thể (3)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBlockTab('toan_truong')}
                  className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer shrink-0 ${
                    selectedBlockTab === 'toan_truong'
                      ? 'bg-slate-900 text-white font-bold shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 border border-slate-200'
                  }`}
                >
                  Tất cả đơn vị
                </button>
              </div>

              {/* BOX DẠNG LIST CHỨA DANH SÁCH (CHỈ GỒM RADIO + TÊN ĐƠN VỊ, BỎ HẾT BÊN PHẢI VÀ DESCRIPTION) */}
              <div className="border border-slate-200 rounded-2xl bg-white shadow-2xs overflow-hidden">
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {displayUnits.map((unit) => {
                    const isSelected = selectedUnitId === unit.id;
                    return (
                      <div
                        key={unit.id}
                        onClick={() => handleSelectUnit(unit.id)}
                        className={`px-3.5 py-2.5 flex items-center gap-3 cursor-pointer transition-colors select-none ${
                          isSelected
                            ? 'bg-blue-50/70 font-semibold'
                            : 'hover:bg-slate-50/80 bg-white'
                        }`}
                      >
                        {/* Radio Button tròn */}
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'border-blue-600 bg-blue-600'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>

                        {/* Chỉ hiển thị Tên Đơn Vị (Đã bỏ description và bỏ nội dung bên phải) */}
                        <div
                          className={`text-[13px] leading-snug truncate ${
                            isSelected ? 'text-blue-900 font-bold' : 'text-slate-800 font-medium'
                          }`}
                        >
                          {unit.name}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Thông báo đơn vị đã stick chọn hiện tại */}
              <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-[11.5px]">
                <div className="flex items-center gap-1.5 text-slate-700 min-w-0">
                  <span className="text-slate-500">Đơn vị đang stick chọn:</span>
                  <strong className="text-slate-900 truncate">{currentSelectedUnit.name}</strong>
                  <span className="text-[10.5px] text-slate-500">({currentSelectedUnit.blockName})</span>
                </div>
                <span className="text-[11px] text-slate-500 shrink-0">
                  (Mã nhân sự import phải thuộc đơn vị này)
                </span>
              </div>
            </div>
            )}

            {/* ======================================================== */}
            {/* Ô GHI LỖI CHI TIẾT ("mấy hàng hàng nào lí do")          */}
            {/* ======================================================== */}
            {!isOtherDutyMode && errorRowCount > 0 && (
              <div className="border border-rose-300 bg-rose-50/90 rounded-2xl p-3.5 space-y-2.5 animate-fadeIn">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[13px] font-bold text-rose-900 leading-tight">
                        Phát hiện {errorRowCount} hàng lỗi đơn vị & mã nhân sự!
                      </div>
                      <div className="text-[11px] text-rose-700 mt-0.5">
                        Các hàng sau không thuộc <strong>{currentSelectedUnit.name}</strong> đã stick chọn:
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportErrorList}
                    className="h-[26px] px-2 rounded-lg bg-white hover:bg-rose-100 text-rose-800 border border-rose-300 font-semibold text-[11px] shadow-2xs flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                    title="Xuất file danh sách lỗi Excel"
                  >
                    <Download className="w-3 h-3" />
                    <span>Xuất file lỗi (.xlsx)</span>
                  </button>
                </div>

                {/* BẢNG CHI TIẾT CÁC HÀNG LỖI */}
                <div className="border border-rose-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                  <div className="max-h-36 overflow-y-auto">
                    <table className="w-full text-left text-[11px] border-collapse">
                      <thead className="bg-rose-100/70 text-rose-900 sticky top-0 font-bold border-b border-rose-200">
                        <tr>
                          <th className="py-1.5 px-2 text-center w-14">Vị trí</th>
                          <th className="py-1.5 px-2 w-20">Mã NS</th>
                          <th className="py-1.5 px-2 w-28">Họ và tên</th>
                          <th className="py-1.5 px-2 w-28">Đơn vị thực tế</th>
                          <th className="py-1.5 px-2">Lý do lỗi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100 text-slate-800">
                        {unitValidationErrors.map((err, i) => (
                          <tr key={i} className="hover:bg-rose-50/50">
                            <td className="py-1.5 px-2 text-center font-bold text-rose-700 bg-rose-50/30">
                              Dòng {err.rowNumber}
                            </td>
                            <td className="py-1.5 px-2 font-mono font-semibold text-slate-900">
                              {err.maNhanSu}
                            </td>
                            <td className="py-1.5 px-2 font-medium text-slate-800 truncate max-w-[110px]" title={err.hoTen}>
                              {err.hoTen}
                            </td>
                            <td className="py-1.5 px-2 text-slate-600 truncate max-w-[110px]" title={err.donViThucTe}>
                              {err.donViThucTe || '(Không xác định)'}
                            </td>
                            <td className="py-1.5 px-2 text-rose-700 font-medium">
                              {err.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Checkbox bỏ qua dòng lỗi */}
                <div className="pt-1.5 flex items-center justify-between text-[11.5px]">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={ignoreUnitErrors}
                      onChange={(e) => setIgnoreUnitErrors(e.target.checked)}
                      className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                    />
                    <span className="font-semibold text-rose-900">
                      Bỏ qua {errorRowCount} hàng lỗi này và chỉ import {validRowCount} hàng hợp lệ
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* Chế độ nhập liệu: Tạo mới vs Cập nhật bổ sung (chỉ dùng cho luồng ngoài Công tác khác) */}
            {!isOtherDutyMode && (
            <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-[11.5px]">
              <span className="text-slate-600 font-medium">Chế độ import:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLocalAppendMode(false)}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer font-medium ${
                    !localAppendMode
                      ? 'bg-slate-900 text-white shadow-2xs font-bold'
                      : 'bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200'
                  }`}
                >
                  Tạo mới (Ghi đè)
                </button>
                <button
                  type="button"
                  onClick={() => setLocalAppendMode(true)}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer font-medium ${
                    localAppendMode
                      ? 'bg-slate-900 text-white shadow-2xs font-bold'
                      : 'bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200'
                  }`}
                >
                  Cập nhật bổ sung
                </button>
              </div>
            </div>
            )}
          </div>

          {/* ======================================================== */}
          {/* 3. DƯỚI NỮA: NÚT IMPORT & HỦY (Footer popup)            */}
          {/* ======================================================== */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <div className="text-[12px] text-slate-500">
              {isOtherDutyMode ? (
                importResult ? (
                  <span className="text-emerald-700 font-semibold">
                    Hoàn tất: Đã import {importResult.importedCount} dòng ({importResult.errorCount} dòng sai)
                  </span>
                ) : file ? (
                  <span>
                    Hợp lệ: <strong className="text-emerald-700">{validRowCount}</strong> · Sai:{' '}
                    <strong className={otherDutyErrors.length > 0 ? 'text-rose-600' : 'text-slate-700'}>
                      {otherDutyErrors.length}
                    </strong>
                  </span>
                ) : (
                  <span>Chọn file Excel để kiểm tra và import</span>
                )
              ) : (
                file && (
                  <span>
                    Sẵn sàng import: <strong className="text-slate-800">{willImportCount}</strong> / {parsedRows.length} dòng
                  </span>
                )
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-[38px] px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-medium text-[12.5px] cursor-pointer transition-colors"
              >
                {importResult ? 'Hoàn tất & Đóng' : 'Đóng'}
              </button>

              {!isOtherDutyMode && (
                <button
                  type="button"
                  onClick={handleTriggerImport}
                  disabled={
                    !file ||
                    parsedRows.length === 0 ||
                    (errorRowCount > 0 && !ignoreUnitErrors) ||
                    (ignoreUnitErrors && validRowCount === 0)
                  }
                  className={`h-[38px] px-5 rounded-xl font-bold text-[12.5px] shadow-sm transition-all flex items-center gap-2 ${
                    !file ||
                    parsedRows.length === 0 ||
                    (errorRowCount > 0 && !ignoreUnitErrors) ||
                    (ignoreUnitErrors && validRowCount === 0)
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-200'
                      : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer active:scale-[0.99] border border-blue-600'
                  }`}
                >
                  <span>
                    {errorRowCount > 0 && !ignoreUnitErrors
                      ? `Khóa import (${errorRowCount} lỗi)`
                      : ignoreUnitErrors && errorRowCount > 0
                      ? `Import ${validRowCount} dòng (Bỏ ${errorRowCount} lỗi)`
                      : `Import dữ liệu (${validRowCount} dòng)`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4. Ô XÁC NHẬN LẠI LẦN NỮA TRƯỚC KHI IMPORT (Theo yêu cầu) */}
      {/* ======================================================== */}
      {isConfirmOpen && (
        <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden relative p-5 space-y-4">
            {/* Header xác nhận */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 stroke-[2]" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">
                  Xác nhận import dữ liệu lần cuối
                </h4>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  Vui lòng kiểm tra lại thông tin đối soát trước khi ghi vào hệ thống:
                </p>
              </div>
            </div>

            {/* Bảng tóm tắt thông tin xác nhận */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[12px] space-y-2">
              <div className="flex items-center justify-between py-0.5 border-b border-slate-200/60">
                <span className="text-slate-500">Đơn vị tiếp nhận:</span>
                <strong className="text-slate-900">{currentSelectedUnit.name}</strong>
              </div>
              <div className="flex items-center justify-between py-0.5 border-b border-slate-200/60">
                <span className="text-slate-500">Thuộc khối:</span>
                <span className="font-semibold text-slate-800">{currentSelectedUnit.blockName}</span>
              </div>
              <div className="flex items-center justify-between py-0.5 border-b border-slate-200/60">
                <span className="text-slate-500">Tập tin import:</span>
                <span className="font-semibold text-slate-800 truncate max-w-[200px]" title={file?.name}>
                  {file?.name}
                </span>
              </div>
              <div className="flex items-center justify-between py-0.5 border-b border-slate-200/60">
                <span className="text-slate-500">Học kỳ / Đợt:</span>
                <span className="font-medium text-slate-800">{currentPeriodName}</span>
              </div>
              <div className="flex items-center justify-between py-0.5 border-b border-slate-200/60">
                <span className="text-slate-500">Chế độ nhập:</span>
                <span className="font-medium text-slate-800">
                  {localAppendMode ? 'Cập nhật bổ sung' : 'Tạo mới (Ghi đè)'}
                </span>
              </div>
              <div className="flex items-center justify-between py-0.5">
                <span className="text-slate-500">Số dòng sẽ nạp:</span>
                <strong className="text-emerald-700 font-bold text-[13px]">
                  {willImportCount} dòng hợp lệ
                </strong>
              </div>
              {errorRowCount > 0 && ignoreUnitErrors && (
                <div className="flex items-center justify-between py-0.5 text-rose-600 text-[11px]">
                  <span>Đã loại bỏ:</span>
                  <span>{errorRowCount} dòng lỗi đơn vị</span>
                </div>
              )}
            </div>

            <p className="text-[11.5px] text-slate-500 leading-relaxed italic">
              Sau khi xác nhận, dữ liệu sẽ được ghi nhận vào bảng thanh toán của {currentSelectedUnit.name}. Bạn có chắc chắn muốn tiếp tục?
            </p>

            {/* Nút thao tác xác nhận */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsConfirmOpen(false)}
                className="h-[36px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-[12px] cursor-pointer transition-colors"
              >
                Quay lại kiểm tra
              </button>

              <button
                type="button"
                onClick={handleConfirmFinalImport}
                className="h-[36px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-[12px] shadow-sm cursor-pointer transition-colors flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Xác nhận & Import ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BẢNG XEM ĐẦY ĐỦ DÒNG TRÙNG & THAY ĐỔI TRƯỚC → SAU */}
      {isOtherDutyMode && showOverlapPreviewModal && (
        <div
          className="fixed inset-0 z-[140] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setShowOverlapPreviewModal(false)}
        >
          <div
            className="bg-white w-full max-w-5xl max-h-[88vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-bold text-slate-900">
                  Bảng đối chiếu dữ liệu trùng (Hệ thống → File mới)
                </h3>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  Tổng {dbOverlapAnalysis.duplicateRows.length} dòng trùng ·{' '}
                  <span className="font-semibold text-amber-700">
                    {dbOverlapAnalysis.changedOverlapCount} dòng có thay đổi
                  </span>{' '}
                  ·{' '}
                  <span className="font-semibold text-[#005325]">
                    {dbOverlapAnalysis.newRows.length} dòng mới
                  </span>
                  {dbOverlapAnalysis.lockedOverlapCount > 0 && (
                    <span className="ml-1.5 text-slate-700 font-semibold">
                      · {dbOverlapAnalysis.lockedOverlapCount} dòng đã duyệt (khóa bảo vệ)
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={overlapPreviewOnlyChanged}
                    onChange={(e) => setOverlapPreviewOnlyChanged(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#005325] cursor-pointer"
                  />
                  <span>Chỉ hiện dòng có thay đổi</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowOverlapPreviewModal(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 cursor-pointer"
                  title="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto">
              {(() => {
                const visibleRows = overlapPreviewOnlyChanged
                  ? dbOverlapAnalysis.duplicateRows.filter((d) => d.isChanged || d.isLocked)
                  : dbOverlapAnalysis.duplicateRows;
                return (
                  <table className="w-full border-collapse text-left text-[12px]">
                    <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                      <tr>
                        <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-12">Dòng</th>
                        <th className="py-2.5 px-3 text-center border-r border-slate-200 w-28">Mã GV</th>
                        <th className="py-2.5 px-3 border-r border-slate-200 min-w-[150px]">Họ tên</th>
                        <th className="py-2.5 px-3 border-r border-slate-200 min-w-[140px]">Đơn vị</th>
                        <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-32">Trạng thái</th>
                        <th className="py-2.5 px-3 border-r border-slate-200 min-w-[130px]">Trường thay đổi</th>
                        <th className="py-2.5 px-3 border-r border-slate-200 min-w-[150px]">Hệ thống (Trước)</th>
                        <th className="py-2.5 px-3 min-w-[150px]">File mới (Sau)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleRows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-slate-500">
                            Không có dòng thay đổi nào giữa file và dữ liệu đang lưu.
                          </td>
                        </tr>
                      ) : (
                        visibleRows.map((entry, idx) => {
                          const meta = entry.item.otherDutyMeta;
                          const diffs =
                            entry.diffs.length > 0
                              ? entry.diffs
                              : [
                                  {
                                    label: 'Số lượng',
                                    before: String(meta?.soLuong ?? 0),
                                    after: String(meta?.soLuong ?? 0),
                                  },
                                ];
                          const badge = entry.isLocked ? (
                            <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 text-[11px] font-semibold">
                              Đã duyệt (Khóa)
                            </span>
                          ) : entry.isChanged ? (
                            <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                              Có thay đổi
                            </span>
                          ) : (
                            <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                              Giống hệ thống
                            </span>
                          );

                          return diffs.map((f, fIdx) => (
                            <tr key={`${idx}-${fIdx}`} className="hover:bg-slate-50">
                              {fIdx === 0 && (
                                <>
                                  <td
                                    rowSpan={diffs.length}
                                    className="py-2 px-2.5 text-center font-mono text-slate-500 border-r border-slate-100 align-top"
                                  >
                                    #{entry.item.rowNum}
                                  </td>
                                  <td
                                    rowSpan={diffs.length}
                                    className="py-2 px-3 text-center font-mono font-semibold text-slate-800 border-r border-slate-100 align-top whitespace-nowrap"
                                  >
                                    {meta?.maGV || '—'}
                                  </td>
                                  <td
                                    rowSpan={diffs.length}
                                    className="py-2 px-3 font-medium text-slate-900 border-r border-slate-100 align-top whitespace-nowrap"
                                  >
                                    {meta?.hoTen || '—'}
                                  </td>
                                  <td
                                    rowSpan={diffs.length}
                                    className="py-2 px-3 text-slate-700 border-r border-slate-100 align-top whitespace-nowrap"
                                  >
                                    {meta?.donVi || entry.existing.khoaBoMon || '—'}
                                  </td>
                                  <td
                                    rowSpan={diffs.length}
                                    className="py-2 px-2.5 text-center border-r border-slate-100 align-top whitespace-nowrap"
                                  >
                                    {badge}
                                  </td>
                                </>
                              )}
                              <td className="py-1.5 px-3 font-semibold text-slate-700 border-r border-slate-100 whitespace-nowrap">
                                {f.label}
                              </td>
                              <td
                                className={`py-1.5 px-3 border-r border-slate-100 ${
                                  entry.isChanged ? 'text-rose-700 bg-rose-50/40' : 'text-slate-600'
                                }`}
                              >
                                <span className={entry.isChanged && !entry.isLocked ? 'line-through decoration-rose-400/80' : ''}>
                                  {f.before}
                                </span>
                              </td>
                              <td
                                className={`py-1.5 px-3 ${
                                  entry.isChanged
                                    ? 'font-semibold text-emerald-800 bg-emerald-50/40'
                                    : 'text-slate-600'
                                }`}
                              >
                                {f.after}
                              </td>
                            </tr>
                          ));
                        })
                      )}
                    </tbody>
                  </table>
                );
              })()}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowOverlapPreviewModal(false)}
                className="h-[34px] px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[12.5px] font-semibold cursor-pointer transition-colors"
              >
                Đóng bảng đối chiếu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
