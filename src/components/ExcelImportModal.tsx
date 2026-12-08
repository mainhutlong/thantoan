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
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { TeachingRecord, AppMode, PaymentRuleConfig, DepartmentUnit } from '../types';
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

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportTeaching: (
    records: TeachingRecord[],
    isAppend: boolean,
    fileName?: string,
    appendStrategy?: 'skip_existing' | 'upsert_existing' | 'insert_all'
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
}) => {
  const { confirmDelete } = useConfirmDelete();
  // 1. Quản lý Đơn vị đang stick chọn theo 4 Khối
  const [selectedUnitId, setSelectedUnitId] = useState<string>('pb_dao_tao');
  const [selectedBlockTab, setSelectedBlockTab] = useState<UnitBlockCategory>('khoi_phong_ban');

  // 2. Quản lý File và ma trận dữ liệu
  const [file, setFile] = useState<File | null>(null);
  const [rawWorkbookData, setRawWorkbookData] = useState<{
    headers: string[];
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
  const [appendDuplicateStrategy, setAppendDuplicateStrategy] = useState<
    'skip_existing' | 'upsert_existing' | 'insert_all'
  >('skip_existing');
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
    (rows: any[][], headers: string[], headerRowIdx: number, unitId: string) => {
      const normHeaders = headers.map((h) => normalizeStr(h));

      const getCol = (keywords: string[], fallback: number): number => {
        for (const kw of keywords) {
          const foundIdx = normHeaders.findIndex((h) => h === kw || h.includes(kw));
          if (foundIdx !== -1) return foundIdx;
        }
        return fallback;
      };

      const colMaGV = getCol(['magv', 'manhansu', 'magiangvien', 'ma', 'manhanvien'], 1);
      const colHoTen = getCol(['hoten', 'hovaten', 'tengv', 'giangvien', 'tengiangvien'], 2);
      const colMaLop = getCol(['lop', 'malophocphan', 'malop', 'lophp', 'madetai', 'soissn', 'mabaibao', 'maseminar'], -1);
      const colThucGiang = getCol(
        ['sogiothucgiang', 'thucgiang', 'giothucgiang', 'sogioquydoi', 'gioquydoi', 'tietquydoi', 'sogio', 'sotietqcquydoi', 'sotietqctutinh', 'sotietdinhmucqc', 'sotietqc', 'gioqc'],
        mappedDepartmentUnit === 'nckh' ? 6 : mappedDepartmentUnit === 'dao_tao' ? 8 : -1
      );
      const colLT = getCol(['tietlythuyet', 'tietlt', 'lythuyet', 'lt'], -1);
      const colTH = getCol(['tietthuchanh', 'tietth', 'thuchanh', 'th'], -1);
      const colMaCV = getCol(['macv', 'macongviec', 'manhiemvu', 'macongtac'], -1);
      const colSoLuong = getCol(
        ['soluong', 'soluongsv', 'sosinhvienlop', 'sosinhvien', 'sisosinhvien', 'sisolop', 'siso', 'sosv', 'songay', 'soluot', 'sobai', 'sode', 'sl'],
        -1
      );
      const colSiSoCVHT = getCol(
        ['sosinhvienlop', 'sosinhvien', 'sisosinhvien', 'sisolop', 'siso', 'sosv', 'tongsv', 'tongsinhvien'],
        colSoLuong
      );
      const colTinChi = getCol(['sotinchi', 'tinchi', 'sotc', 'tc'], -1);
      const colXepLoai = getCol(['xeploaicovan', 'xeploai', 'loaicv', 'loaicvht', 'danhgia', 'ketqua'], -1);
      const colSoHK = getCol(['sohockycovan', 'sohocky', 'sohk', 'thoigiancovan'], -1);
      const colLopCVHT = getCol(
        ['lopphutrachcvht', 'lopphutrach', 'lopcvht', 'lopcovan', 'lopsinhvien', 'tenlop', 'malop', 'lophoc', 'dslop', 'lop'],
        -1
      );
      const colSoNgay = getCol(['songaycongtac', 'songay'], -1);
      const colKhoa = getCol(
        ['donvi', 'khoabomon', 'khoa', 'bomon', 'phongban'],
        mappedDepartmentUnit === 'nckh' ? 4 : mappedDepartmentUnit === 'dao_tao' ? 13 : -1
      );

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
          if (isValidRow && rawMaGV && effectiveMaCV) {
            const rawLopKey =
              effectiveMaCV === 'CVHT' && colLopCVHT !== -1
                ? String(row[colLopCVHT] ?? '').trim().toUpperCase()
                : '';
            const dupKey = `${rawMaGV.toUpperCase()}|${effectiveMaCV}|${rawLopKey}`;
            const firstRow = seenOtherDutyKeys.get(dupKey);
            if (firstRow !== undefined) {
              otherWarnings.push({
                rowNumber: rowNum,
                maGV: rawMaGV,
                hoTen: resolvedHoTen || '—',
                maCV: effectiveMaCV,
                reason: `Dòng trùng lặp với dòng ${firstRow} (${rawMaGV} · ${effectiveMaCV}${rawLopKey ? ` · ${rawLopKey}` : ''})`,
                note: 'Kiểm tra lại xem có nhập trùng giảng viên/lớp trong cùng file hay không.',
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

          return {
            idx,
            rowNum,
            values: row,
            headers,
            isDuplicate: false,
            otherDutyMeta: {
              maGV: rawMaGV,
              hoTen: resolvedHoTen || rawHoTen || '—',
              maCV: effectiveMaCV,
              lopCVHT: rawLopMeta,
              soLuong: metaQty,
              soTinChi: rawTCInput || 0,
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
        const normHdrs = rawHeaders.map((h) => normalizeStr(h));
        const findHdrCol = (keywords: string[]) => {
          for (const kw of keywords) {
            const idx = normHdrs.findIndex((h) => h === kw || h.includes(kw));
            if (idx !== -1) return idx;
          }
          return -1;
        };
        const hdrMaGV = findHdrCol(['magv', 'manhansu', 'magiangvien', 'manhanvien', 'macanbo']);
        const hdrHoTen = findHdrCol(['hoten', 'hovaten', 'tengv', 'tengiangvien', 'giangvien']);
        const hdrMaCV = findHdrCol(['macv', 'macongviec', 'manhiemvu', 'macongtac']);
        const hdrSoTC = findHdrCol(['sotinchi', 'sotc', 'tinchi']);
        const hdrSoLuong = findHdrCol([
          'soluong',
          'soluongsv',
          'sosinhvienlop',
          'sosinhvien',
          'siso',
          'sosv',
          'songaycongtac',
          'songay',
          'soluot',
          'sobai',
          'sode',
          'sl',
        ]);
        const hdrThucGiang = findHdrCol([
          'sogiothucgiang',
          'thucgiang',
          'sogioquydoi',
          'gioquydoi',
          'sotietqcquydoi',
          'sotietqctutinh',
          'sotietdinhmucqc',
          'sotietqc',
          'sogio',
        ]);
        const hdrLopCVHT = findHdrCol([
          'lopphutrachcvht',
          'lopphutrach',
          'lopcvht',
          'lopcovan',
          'lopsinhvien',
          'tenlop',
          'malop',
          'lophoc',
          'lop',
        ]);
        const hdrSiSo = findHdrCol(['sosinhvienlop', 'sosinhvien', 'sisosinhvien', 'sisolop', 'siso', 'sosv', 'tongsv']);
        const hdrXepLoai = findHdrCol(['xeploaicovan', 'xeploai', 'loaicv', 'loaicvht', 'danhgia', 'ketqua']);

        const candidateRows = json.slice(headerRowIdx + 1).filter((r: any) => {
          if (!r || !Array.isArray(r) || r.length === 0) return false;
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
          headerRowIdx,
          rows: dataRows,
        });

        validateRowsAgainstUnit(dataRows, rawHeaders, headerRowIdx, selectedUnitId);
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
        unitId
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
  // Đối chiếu các dòng hợp lệ với dữ liệu ĐÃ CÓ trên MySQL (cùng kỳ/đợt) để phát hiện trùng khi ở chế độ Nhập bổ sung
  const existingDbRecordMap = useMemo(() => {
    const map = new Map<string, TeachingRecord>();
    if (!isOtherDutyMode || !Array.isArray(currentRecords)) return map;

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
      const lopKey = maCV === 'CVHT' ? String(rec.lopCVHT || '').trim().toUpperCase() : '';
      const key = `${maGV}|${maCV}|${lopKey}`;
      if (!map.has(key)) map.set(key, rec);
    });
    return map;
  }, [isOtherDutyMode, currentRecords, currentPeriodName]);

  const dbOverlapAnalysis = useMemo(() => {
    const newRows: any[] = [];
    const duplicateRows: Array<{ item: any; existing: TeachingRecord; isQtyChanged: boolean }> = [];
    const overlapWarnings: OtherDutyRowError[] = [];

    if (!isOtherDutyMode || parsedRows.length === 0) {
      return { newRows, duplicateRows, overlapWarnings, changedOverlapCount: 0 };
    }

    parsedRows.forEach((item) => {
      if (!item.isUnitValid) return;
      const meta = item.otherDutyMeta;
      if (!meta?.maGV || !meta?.maCV) {
        newRows.push(item);
        return;
      }
      const lopKey = meta.maCV === 'CVHT' ? String(meta.lopCVHT || '').trim().toUpperCase() : '';
      const key = `${meta.maGV.toUpperCase()}|${meta.maCV.toUpperCase()}|${lopKey}`;
      const existing = existingDbRecordMap.get(key);
      if (!existing) {
        newRows.push(item);
        return;
      }
      const existingQty =
        meta.maCV === 'CVHT'
          ? Number(existing.soSinhVien || existing.soLuong || 0)
          : Number(existing.soLuong ?? existing.soNgayCongTac ?? 0);
      const isQtyChanged = Math.abs(existingQty - Number(meta.soLuong || 0)) > 0.001;
      duplicateRows.push({ item, existing, isQtyChanged });

      overlapWarnings.push({
        rowNumber: item.rowNum,
        maGV: meta.maGV,
        hoTen: meta.hoTen,
        maCV: meta.maCV,
        reason: isQtyChanged
          ? `Đã có trên hệ thống (SL cũ: ${existingQty} → file: ${meta.soLuong})`
          : `Đã có trên hệ thống (SL: ${existingQty}, giống dữ liệu đang lưu)`,
        note:
          appendDuplicateStrategy === 'skip_existing'
            ? 'Sẽ được bỏ qua khi Nhập bổ sung để tránh nhân đôi giờ QC.'
            : appendDuplicateStrategy === 'upsert_existing'
            ? existing.approvalStatus === 'DA_DUYET'
              ? 'Dòng cũ đã duyệt thanh toán, sẽ được giữ nguyên.'
              : isQtyChanged
              ? 'Sẽ cập nhật số lượng mới và ghi nhận vào Nhật ký thay đổi.'
              : 'Giống dữ liệu cũ, sẽ giữ nguyên.'
            : 'Bạn đã chọn "Vẫn chèn tất cả" — dòng này sẽ được thêm mới.',
      });
    });

    const changedOverlapCount = duplicateRows.filter((d) => d.isQtyChanged).length;
    return { newRows, duplicateRows, overlapWarnings, changedOverlapCount };
  }, [isOtherDutyMode, parsedRows, existingDbRecordMap, appendDuplicateStrategy]);

  const handleTriggerImport = async () => {
    if (!file || parsedRows.length === 0) return;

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
          : validRows;

      if (targetRows.length === 0) {
        setFileError(
          `Toàn bộ ${validRows.length} dòng trong file đã có trên hệ thống (0 dòng mới). Hãy chọn "Cập nhật dòng trùng + Thêm mới" nếu muốn cập nhật số liệu cũ.`
        );
        return;
      }

      const records = buildRecordsFromRows(targetRows);

      // Xác nhận trước khi Ghi đè nếu thao tác sẽ xóa dữ liệu hiện có trên DB hoặc file còn dòng sai bị bỏ qua
      if (!localAppendMode) {
        const fileCodes = new Set(
          records.map((r) => String(r.maCV || targetJobDuty?.maCV || '').trim().toUpperCase()).filter(Boolean)
        );
        const fileUnits = new Set(
          records.map((r) => normalizeStr(r.khoaBoMon || '')).filter(Boolean)
        );
        let replaceExistingCount = 0;
        existingDbRecordMap.forEach((rec) => {
          const recCode = String(rec.maCV || '').trim().toUpperCase();
          if (fileCodes.size > 0 && !fileCodes.has(recCode)) return;
          if (fileUnits.size > 0) {
            const recUnitNorm = normalizeStr(rec.khoaBoMon || '');
            if (!fileUnits.has(recUnitNorm)) return;
          }
          if (rec.approvalStatus !== 'DA_DUYET') {
            replaceExistingCount++;
          }
        });

        if (replaceExistingCount > 0 || otherDutyErrors.length > 0) {
          const ok = await confirmDelete({
            title:
              otherDutyErrors.length > 0
                ? 'Cảnh báo file còn dòng sai khi Ghi đè'
                : 'Xác nhận xóa dữ liệu cũ để ghi đè',
            targetName: `${records.length} dòng hợp lệ${otherDutyErrors.length > 0 ? ` (${otherDutyErrors.length} dòng sai sẽ bỏ qua)` : ''}`,
            targetType: `Ghi đè theo đơn vị — ${targetJobDuty?.maCV || currentDeptMeta.name}`,
            message:
              otherDutyErrors.length > 0 && replaceExistingCount > 0
                ? `Bạn có chắc chắn muốn xóa ${replaceExistingCount} bản ghi chưa duyệt hiện có trên hệ thống để thay bằng ${records.length} dòng hợp lệ không? Lưu ý: ${otherDutyErrors.length} dòng lỗi sẽ KHÔNG được nhập.`
                : otherDutyErrors.length > 0
                ? `File đang có ${otherDutyErrors.length} dòng bị lỗi sẽ bị bỏ qua. Bạn có chắc chắn chỉ import ${records.length} dòng hợp lệ không?`
                : `Chế độ Ghi đè sẽ xóa ${replaceExistingCount} bản ghi chưa duyệt hiện có thuộc đơn vị trong file để thay bằng ${records.length} dòng mới. Bạn có chắc chắn muốn xóa dữ liệu cũ để ghi đè không?`,
            dangerNotice:
              replaceExistingCount > 0 && records.length < replaceExistingCount
                ? `File mới (${records.length} dòng) ít hơn dữ liệu hiện có (${replaceExistingCount} dòng). Các dòng không có trong file sẽ bị xóa (có thể đối soát lại ở Nhật ký).`
                : 'Bản ghi đã duyệt thanh toán (nếu có) vẫn được giữ nguyên; lịch sử thay đổi sẽ lưu tự động trong Nhật ký.',
            confirmText: 'Xác nhận ghi đè',
            cancelText: 'Hủy bỏ',
          });
          if (!ok) return;
        }
      }

      setIsImporting(true);
      try {
        const res = await onImportTeaching(
          records,
          localAppendMode,
          file.name,
          localAppendMode ? appendDuplicateStrategy : undefined
        );
        if (res && res.success === false) {
          setFileError(res.message || 'Lỗi khi lưu dữ liệu xuống MySQL.');
        } else {
          setImportResult({
            importedCount: res?.inserted ?? records.length,
            errorCount: otherDutyErrors.length,
            errors: otherDutyErrors,
            warnings: localAppendMode
              ? [...otherDutyWarnings, ...dbOverlapAnalysis.overlapWarnings]
              : otherDutyWarnings,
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

    const rawHeaders = parsedRows[0]?.headers || [];
    const normHeaders = rawHeaders.map((h: any) => normalizeStr(h));

    const getCol = (keywords: string[], fallback: number): number => {
      for (const kw of keywords) {
        const foundIdx = normHeaders.findIndex((h: string) => h === kw || h.includes(kw));
        if (foundIdx !== -1) return foundIdx;
      }
      return fallback;
    };

    const colMaGV = getCol(['magv', 'manhansu', 'magiangvien', 'ma', 'manhanvien'], 1);
    const colHoTen = getCol(['hoten', 'hovaten', 'tengv', 'giangvien', 'tengiangvien', 'hotengiangvien'], 2);
    const colHocVi = getCol(
      ['hocvi', 'hocham', 'chucdanh', 'hochocvi', 'hochamhocvi'],
      mappedDepartmentUnit === 'nckh' ? 3 : mappedDepartmentUnit === 'dao_tao' ? 12 : -1
    );
    const colKhoa = getCol(
      ['donvi', 'khoabomon', 'khoa', 'bomon', 'phongban'],
      mappedDepartmentUnit === 'nckh' ? 4 : mappedDepartmentUnit === 'dao_tao' ? 13 : -1
    );
    const colHocPhan = getCol(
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
    const colMaLop = getCol(['lop', 'malophocphan', 'malop', 'lophp', 'madetai', 'soissn', 'mabaibao', 'maseminar'], -1);
    const colTheLoaiNCKH = getCol(['theloainckh', 'theloai', 'loaihinhnckh', 'loaihoatdong', 'loai'], -1);
    const colGioQCNCKH = getCol(
      ['sogioquydoi', 'gioquydoi', 'sotietquydoi', 'tietquydoi', 'sogioqcnckh', 'soqc', 'sotietqcquydoi', 'sogio', 'sotiet'],
      mappedDepartmentUnit === 'nckh' ? 6 : -1
    );
    const colDienGiai1 = getCol(['diengiai1', 'diengia1'], -1);
    const colDienGiai2 = getCol(['diengiai2', 'diengia2'], -1);
    const colDienGiai3 = getCol(['diengiai3', 'diengia3'], -1);
    const colGhiChu = getCol(['ghichu', 'ghichuvaitro', 'vaitro', 'note', 'chuthich'], mappedDepartmentUnit === 'nckh' ? 10 : -1);
    const colMucDoHoanThanh = getCol(['mucdohoanthanh', 'hoanthanh', 'mucdo'], -1);
    const colMaCV = getCol(['macv', 'macongviec', 'manhiemvu', 'macongtac'], -1);
    const colSoLuong = getCol(['soluong', 'soluongsv', 'sosinhvienlop', 'sosinhvien', 'siso', 'sosv', 'songay', 'soluot', 'sobai', 'sode', 'sl'], -1);
    const colDieuKien = getCol(['dieukien', 'donvitinh', 'dinhmuc', 'dvt'], -1);
    const colCanCu = getCol(['cancu', 'thoigian', 'quyetdinh', 'soqd', 'thoigianphancong'], -1);
    const colSinhVien = getCol(['sosinhvienlop', 'sosinhvien', 'sosv', 'sisosinhvien', 'sisolop', 'siso', 'tongsv'], mappedDepartmentUnit === 'dao_tao' ? 5 : -1);
    const colNhom = getCol(['sonhom', 'nhom'], mappedDepartmentUnit === 'dao_tao' ? 6 : -1);
    const colGioMH = getCol(['sogiomonhoc', 'giomonhoc', 'giomh'], mappedDepartmentUnit === 'dao_tao' ? 7 : -1);
    const colThucGiang = getCol(
      ['sogiothucgiang', 'thucgiang', 'giothucgiang', 'sogioquydoi', 'gioquydoi', 'tietquydoi', 'sogio', 'sotietqcquydoi', 'sotietqctutinh', 'sotietdinhmucqc', 'sotietqc', 'gioqc'],
      mappedDepartmentUnit === 'dao_tao' ? 8 : -1
    );
    const colHsLop = getCol(['hesolopnhom', 'hesolop', 'hesonhom', 'hslop'], mappedDepartmentUnit === 'dao_tao' ? 9 : -1);
    const colHsTC = getCol(['hesotinchi', 'hesotc', 'hstc'], mappedDepartmentUnit === 'dao_tao' ? 10 : -1);
    const colPhanLoai = getCol(['phanloaigiangday', 'phanloai', 'loaihinh', 'hinhthuc'], mappedDepartmentUnit === 'dao_tao' ? 11 : -1);
    const colSTK = getCol(['sotaikhoan', 'sotk', 'stk', 'taikhoan'], mappedDepartmentUnit === 'dao_tao' ? 14 : -1);
    const colNganHang = getCol(['nganhang'], mappedDepartmentUnit === 'dao_tao' ? 15 : -1);
    const colDot = getCol(['dotthanhtoan', 'dot'], mappedDepartmentUnit === 'dao_tao' ? 16 : -1);
    const colIdKy = getCol(['idky', 'dotid', 'idkythanhtoan'], -1);
    const colHocKy = normHeaders.findIndex((h: string) => h === 'hocky' || h === 'hk');
    const colNamHoc = getCol(['namhoc'], -1);
    const colNgaySinh = getCol(['ngaysinh', 'sinh'], -1);
    const colCCCD = getCol(['socccd', 'cccd', 'cmnd', 'cancuoc'], -1);
    const colLT = getCol(['tietlythuyet', 'tietlt', 'lythuyet', 'lt'], -1);
    const colTH = getCol(['tietthuchanh', 'tietth', 'thuchanh', 'th'], -1);
    const colTinChi = getCol(['sotinchi', 'tinchi', 'sotc', 'tc'], -1);
    const colXepLoai = getCol(['xeploaicovan', 'xeploai', 'loaicv', 'loaicvht', 'danhgia', 'ketqua'], -1);
    const colSoHK = getCol(['sohockycovan', 'sohocky', 'sohk', 'thoigiancovan'], -1);
    const colLopCVHT = getCol(
      ['lopphutrachcvht', 'lopphutrach', 'lopcvht', 'lopcovan', 'lopsinhvien', 'tenlop', 'malop', 'lophoc', 'lop'],
      -1
    );
    const colSoNgay = getCol(['songaycongtac', 'songay'], -1);
    const colDiaBan = getCol(['diaban', 'truongthpt'], -1);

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

                  <div className="flex items-center gap-1.5 shrink-0">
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
                      title="Chỉ ghi đè dữ liệu chưa duyệt của đúng đơn vị/Khoa có trong file (giữ nguyên dữ liệu của Khoa khác)"
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer font-medium ${
                        !localAppendMode
                          ? 'bg-slate-900 text-white shadow-2xs font-bold'
                          : 'bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200'
                      }`}
                    >
                      Ghi đè theo đơn vị
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLocalAppendMode(true);
                        setImportResult(null);
                        setFileError(null);
                      }}
                      title="Giữ nguyên dữ liệu đã import trước đó và bổ sung thêm dòng mới từ file này"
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
                      !file || effectiveCount === 0 || isImporting || Boolean(importResult);

                    const buttonLabel = isImporting
                      ? 'Đang import...'
                      : importResult
                      ? `Đã import (${importResult.importedCount} dòng)`
                      : !localAppendMode
                      ? `Import dữ liệu (${validRowCount} dòng)`
                      : !hasDbOverlapInAppend
                      ? `Import bổ sung (${validRowCount} dòng)`
                      : appendDuplicateStrategy === 'skip_existing'
                      ? dbOverlapAnalysis.newRows.length > 0
                        ? `Import ${dbOverlapAnalysis.newRows.length} dòng mới`
                        : `Không có dòng mới (0/${validRowCount})`
                      : appendDuplicateStrategy === 'upsert_existing'
                      ? `Cập nhật & Bổ sung (${validRowCount} dòng)`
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
                        <UploadCloud className="w-4 h-4" />
                        <span>{buttonLabel}</span>
                      </button>
                    );
                  })()}
                </div>

                {/* CẢNH BÁO & TÙY CHỌN XỬ LÝ TRÙNG KHI NHẬP BỔ SUNG */}
                {file && !importResult && localAppendMode && dbOverlapAnalysis.duplicateRows.length > 0 && (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50/75 p-3.5 space-y-2.5 animate-fadeIn">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div className="text-[12px] text-amber-950 leading-relaxed">
                        <div className="font-bold">
                          Phát hiện {dbOverlapAnalysis.duplicateRows.length} dòng đã tồn tại trên hệ thống &{' '}
                          <span className="text-[#005325]">{dbOverlapAnalysis.newRows.length} dòng mới</span>
                        </div>
                        <div className="text-[11px] text-amber-800 mt-0.5">
                          Trong kỳ hiện tại đã có sẵn dữ liệu trùng Mã GV + Mã CV{targetJobDuty?.maCV === 'CVHT' ? ' + Lớp CVHT' : ''}. Chọn cách xử lý phù hợp:
                        </div>
                      </div>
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
                            Chỉ thêm {dbOverlapAnalysis.newRows.length} dòng mới (bỏ qua {dbOverlapAnalysis.duplicateRows.length} dòng đã có)
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-[#005325] text-[10px] font-bold">
                              Khuyên dùng
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            An toàn nhất khi bạn mở lại file cũ điền nối thêm giảng viên mới — không bị nhân đôi giờ QC của người cũ.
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
                            Cập nhật {dbOverlapAnalysis.duplicateRows.length} dòng trùng + Thêm {dbOverlapAnalysis.newRows.length} dòng mới
                            {dbOverlapAnalysis.changedOverlapCount > 0 && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                                {dbOverlapAnalysis.changedOverlapCount} dòng có đổi số lượng
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            Cập nhật số liệu mới cho các dòng trùng (không xóa giảng viên khác) và ghi rõ chỗ thay đổi vào Nhật ký.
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
                            Vẫn chèn tất cả {validRowCount} dòng (đợt bổ sung tách biệt)
                          </div>
                          <div className="text-[11px] text-slate-600">
                            Chỉ dùng nếu đây là một đợt công tác khác trong cùng kỳ (VD: coi thi đợt 2) và cần cộng thêm vào người cũ.
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>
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
                        : localAppendMode
                        ? [...otherDutyWarnings, ...dbOverlapAnalysis.overlapWarnings]
                        : otherDutyWarnings;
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
    </>
  );
};
