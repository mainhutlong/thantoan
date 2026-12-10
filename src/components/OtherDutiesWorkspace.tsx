import React, { useEffect, useMemo, useState } from 'react';
import {
  Upload,
  Download,
  FileSpreadsheet,
  FileDown,
  Layers,
  Eye,
  X,
  RotateCcw,
  CheckCircle2,
  Building2,
  ArrowLeft,
  History,
  Trash2,
  Pencil,
  GitCompare,
  AlertTriangle,
} from 'lucide-react';
import XLSX from 'xlsx-js-style';
import { PeriodStatus, TeachingRecord, UserAccount } from '../types';
import { useConfirmDelete } from '../context/ConfirmDialogContext';
import {
  calculateAdvisorHours,
  calculateDutyHours,
  INITIAL_JOB_DUTIES,
  JobDutyItem,
} from '../data/jobDutyCatalog';
import { EffectiveUserScope, hasPermission, matchesOtherDutyAccountScope } from '../utils/rolePermissions';
import {
  findOrganizationUnit,
  normalizeOrgString,
  TDU_ORGANIZATION_UNITS,
} from '../data/personnelCatalog';
import {
  buildJobDutyTemplateModel,
  createStyledWorksheet,
  fetchLiveTemplateData,
  saveWorkbookToFile,
  saveXlsxBytesToFile,
  stripAcademicTitle,
  TemplateColumn,
  TemplateLiveData,
  workbookToXlsxBytes,
} from '../utils/excelTemplateGenerator';
import { useResizableColumns } from '../hooks/useResizableColumns';

const OVERVIEW_TABLE_DEFAULT_WIDTHS: Record<string, number> = {
  tq_stt: 56,
  tq_macv: 118,
  tq_tencv: 255,
  tq_donvi: 370,
  tq_sogv: 96,
  tq_sodong: 96,
  tq_gioqc: 132,
  tq_chitiet: 88,
};
const OVERVIEW_COL_KEYS = [
  'tq_stt',
  'tq_macv',
  'tq_tencv',
  'tq_donvi',
  'tq_sogv',
  'tq_sodong',
  'tq_gioqc',
  'tq_chitiet',
];

interface OtherDutiesWorkspaceProps {
  mode: 'tong_quan' | 'mau_import' | 'xem_chi_tiet' | 'nhat_ky';
  onChangeMode: (tab: 'tong_quan' | 'mau_import' | 'xem_chi_tiet' | 'nhat_ky') => void;
  records: TeachingRecord[];
  scope: EffectiveUserScope;
  currentAccount?: UserAccount;
  periodStatus?: PeriodStatus;
  currentPeriodName: string;
  resolvedTemplateFaculty: string;
  onRefreshOtherDuties?: () => Promise<void> | void;
  onLocalDeleteRecordIds?: (ids: string[]) => void;
  onOpenImportForDuty: (duty: JobDutyItem) => void;
  onExportTemplateForDuty: (duty: JobDutyItem) => void | Promise<void>;
}

interface UploadLogDetailItem {
  maGV: string;
  hoTen: string;
  donVi: string;
  maCV: string;
  tenCV: string;
  soLuong: number;
  soTinChi?: number;
  lopCVHT?: string;
  xepLoaiCVHT?: string;
  soHocKyCVHT?: number;
  tongTietQC: number;
  dotThanhToan?: string;
  dienGiai1?: string;
  dienGiai2?: string;
  dienGiai3?: string;
  ghiChu?: string;
}

interface LogChangeFieldDiff {
  label: string;
  before: string;
  after: string;
}

interface UploadLogChangeItem {
  action: 'added' | 'updated' | 'deleted';
  maGV: string;
  hoTen: string;
  donVi?: string;
  maCV: string;
  fields: LogChangeFieldDiff[];
}

interface UploadLogEntry {
  id: number;
  dotId?: number;
  tenDot?: string;
  hocKy?: string;
  namHoc?: string;
  maCV: string;
  loaiHanhDong?: 'UPLOAD' | 'REIMPORT_UPDATE' | 'EDIT_ROW' | 'DELETE_ROWS' | 'DELETE_LOG' | 'RESTORE';
  maGV: string;
  hoTen: string;
  email: string;
  donVi: string;
  tenFile: string;
  soDong: number;
  activeCount: number;
  restorableCount?: number;
  isDeleted: boolean;
  canRollback?: boolean;
  isRolledBack?: boolean;
  tongGioQC: number;
  noiDung: string;
  thoiGian: string;
  chiTiet: UploadLogDetailItem[];
  thayDoi?: UploadLogChangeItem[];
}

interface TrashRecordItem {
  id: number;
  dot_id: number;
  import_id: number | null;
  delete_batch_id: number | null;
  ma_cong_viec: string;
  ma_giang_vien: string;
  ho_ten: string;
  don_vi: string;
  noi_dung_cong_tac: string;
  so_luong: number;
  so_tin_chi: number;
  lop_cvht?: string | null;
  xep_loai_cvht?: string | null;
  so_sinh_vien?: number;
  gio_quy_chuan: number;
  dot_thanh_toan?: string;
  dot_hoc_ky?: string;
  dot_nam_hoc?: string;
  deleted_at: string;
  deleted_by_ma?: string | null;
  deleted_by_ten?: string | null;
}

interface FacultyItem {
  id: string;
  code: string;
  name: string;
  shortName: string;
}

const DEFAULT_FACULTIES: FacultyItem[] = TDU_ORGANIZATION_UNITS.filter(
  (u) => u.category === 'khoi_khoa' && u.id !== 'khoa_sau_dai_hoc'
).map((u) => ({
  id: u.id,
  code: u.id.toUpperCase(),
  name: u.name,
  shortName: u.shortName,
}));

const parseSemesterAndYear = (
  record: TeachingRecord,
  fallbackPeriod: string
): { hocKy: string; namHoc: string } => {
  if (record.hocKy || record.namHoc) {
    return {
      hocKy: record.hocKy || '—',
      namHoc: record.namHoc || '—',
    };
  }
  const source = (record.dotThanhToan || fallbackPeriod || '').trim();
  const hkMatch = source.match(/(Học kỳ\s*\d+|Học kỳ\s*Hè|HK\s*\d+|HK\s*Hè)/i);
  const yearMatch = source.match(/(\d{4}\s*-\s*\d{4})/);
  return {
    hocKy: hkMatch ? hkMatch[1].replace(/\s+/g, ' ').trim() : '—',
    namHoc: yearMatch ? yearMatch[1].replace(/\s*-\s*/, ' - ') : '—',
  };
};

const getRecordExplanations = (
  record: TeachingRecord,
  duty?: JobDutyItem
): { dg1: string; dg2: string; dg3: string } => {
  const customDg1 = (record.dienGiai1 || '').trim();
  const customDg2 = (record.dienGiai2 || '').trim();
  const customDg3 = (record.dienGiai3 || '').trim();
  const code = (record.maCV || '').trim().toUpperCase();
  const rate = record.quyDoiSoGio ?? duty?.heSoQuyDoi ?? 0;
  const unitLabel = record.dieuKien || duty?.dieuKien || 'đơn vị';
  const qcHours = Number(record.tongTietQC ?? record.tongSoGioTheoCV ?? 0);

  if (code === 'CVHT' || record.phongBanQuanLy === 'co_van_hoc_tap') {
    return {
      dg1: customDg1 || `Lớp: ${record.lopCVHT || '—'}`,
      dg2: customDg2 || `Xếp loại: ${record.xepLoaiCVHT || '—'}`,
      dg3: customDg3 || `Số HK: ${record.soHocKyCVHT ?? 1} · ${qcHours} giờ QC`,
    };
  }

  if (duty?.kieuTinh === 'CREDIT_MULTIPLIER' || code === 'DAC1' || code === 'DAC2') {
    return {
      dg1: customDg1 || `Số TC: ${record.soTinChi ?? 0}`,
      dg2: customDg2 || `Định mức: ${rate} giờ/${unitLabel}`,
      dg3: customDg3 || `Giờ QC: ${qcHours}`,
    };
  }

  if (code === 'CTTS' || record.phongBanQuanLy === 'tuyen_sinh') {
    return {
      dg1: customDg1 || (record.diaBanTuyenSinh ? `Địa bàn: ${record.diaBanTuyenSinh}` : `ĐVT: ${unitLabel}`),
      dg2: customDg2 || `Định mức: ${rate} giờ/ngày`,
      dg3: customDg3 || `Giờ QC: ${qcHours}`,
    };
  }

  const tenCv = record.tenCongViec || duty?.tenCV || '';
  const noiDung =
    record.tenHocPhan && record.tenHocPhan !== tenCv
      ? record.tenHocPhan
      : `ĐVT: ${unitLabel}`;

  return {
    dg1: customDg1 || noiDung,
    dg2: customDg2 || `Định mức: ${rate} giờ/${unitLabel}`,
    dg3: customDg3 || `Giờ QC: ${qcHours}`,
  };
};

export const OtherDutiesWorkspace: React.FC<OtherDutiesWorkspaceProps> = ({
  mode,
  onChangeMode,
  records,
  scope,
  currentAccount,
  periodStatus = 'draft',
  currentPeriodName,
  resolvedTemplateFaculty,
  onRefreshOtherDuties,
  onLocalDeleteRecordIds,
  onOpenImportForDuty,
  onExportTemplateForDuty,
}) => {
  const { confirmDelete } = useConfirmDelete();
  const [jobDuties, setJobDuties] = useState<JobDutyItem[]>(INITIAL_JOB_DUTIES);
  const [faculties, setFaculties] = useState<FacultyItem[]>(DEFAULT_FACULTIES);
  const [registeredUserCodes, setRegisteredUserCodes] = useState<Set<string>>(new Set());

  // Bộ lọc & Chế độ xem Thống kê: Theo Mã CV / Theo Đơn vị / Rà soát bất thường / Nhật ký hệ thống
  const [statsTab, setStatsTab] = useState<'by_duty' | 'by_unit' | 'anomalies' | 'system_logs'>('by_duty');
  const [onlyActiveDuties, setOnlyActiveDuties] = useState<boolean>(true);
  const [filterMaCV, setFilterMaCV] = useState<string>('ALL');
  const [filterTenCV, setFilterTenCV] = useState<string>('');
  const [sysLogDutyFilter, setSysLogDutyFilter] = useState<string>('ALL');
  const [sysLogActionFilter, setSysLogActionFilter] = useState<
    'ALL' | 'UPLOAD' | 'REIMPORT_UPDATE' | 'EDIT_ROW' | 'DELETE' | 'RESTORE'
  >('ALL');
  const [sysLogSearch, setSysLogSearch] = useState<string>('');
  const [auditSubTab, setAuditSubTab] = useState<'logs' | 'trash'>('logs');
  const [trashItems, setTrashItems] = useState<TrashRecordItem[]>([]);
  const [isLoadingTrash, setIsLoadingTrash] = useState<boolean>(false);
  const [selectedTrashIds, setSelectedTrashIds] = useState<number[]>([]);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const [detailDuty, setDetailDuty] = useState<JobDutyItem | null>(null);
  const [detailUnitName, setDetailUnitName] = useState<string | null>(null);
  const [detailSource, setDetailSource] = useState<'tong_quan' | 'mau_import'>('tong_quan');

  // Trạng thái Mẫu import & Nhật ký upload
  const [templateSearch, setTemplateSearch] = useState<string>('');
  const [templateStatusFilter, setTemplateStatusFilter] = useState<'ALL' | 'UPLOADED' | 'PENDING'>('ALL');
  const [exportingCode, setExportingCode] = useState<string | null>(null);
  const [previewDuty, setPreviewDuty] = useState<JobDutyItem | null>(null);
  const [previewLiveData, setPreviewLiveData] = useState<TemplateLiveData | undefined>(undefined);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);
  const [uploadLogs, setUploadLogs] = useState<UploadLogEntry[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [logDuty, setLogDuty] = useState<JobDutyItem | null>(null);
  const [selectedLogEntry, setSelectedLogEntry] = useState<UploadLogEntry | null>(null);
  const [logDetailTab, setLogDetailTab] = useState<'changes' | 'data'>('data');
  const [logSearchQuery, setLogSearchQuery] = useState<string>('');
  const [logActionFilter, setLogActionFilter] = useState<
    'ALL' | 'UPLOAD' | 'REIMPORT_UPDATE' | 'EDIT_ROW' | 'DELETE' | 'RESTORE'
  >('ALL');
  const [logDetailSearch, setLogDetailSearch] = useState<string>('');
  const [selectedUploadedIds, setSelectedUploadedIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<TeachingRecord | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const {
    getColStyle: getOverviewColStyle,
    getTotalWidth: getOverviewTotalWidth,
    renderResizeHandle: renderOverviewResizeHandle,
  } = useResizableColumns({
    defaultWidths: OVERVIEW_TABLE_DEFAULT_WIDTHS,
    minWidth: 52,
    storageKey: 'tdu_other_overview_col_widths_v2',
  });
  const [editForm, setEditForm] = useState<{
    noiDung: string;
    soLuong: string;
    soTinChi: string;
    lopCVHT: string;
    xepLoaiCVHT: string;
    soSinhVien: string;
    soHocKyCVHT: string;
    diaBanTuyenSinh: string;
    dienGiai1: string;
    dienGiai2: string;
    dienGiai3: string;
    ghiChu: string;
  }>({
    noiDung: '',
    soLuong: '0',
    soTinChi: '0',
    lopCVHT: '',
    xepLoaiCVHT: 'A',
    soSinhVien: '0',
    soHocKyCVHT: '1',
    diaBanTuyenSinh: '',
    dienGiai1: '',
    dienGiai2: '',
    dienGiai3: '',
    ghiChu: '',
  });

  const canDeleteUploaded = !scope.isGiangVien && periodStatus !== 'locked';
  const isPeriodLocked = periodStatus === 'locked';

  const canDutyAction = (
    dutyOrCode: JobDutyItem | string | undefined,
    action: 'view' | 'template' | 'import' | 'edit' | 'delete' | 'export'
  ): boolean => {
    const code =
      typeof dutyOrCode === 'string'
        ? dutyOrCode.trim().toUpperCase()
        : String(dutyOrCode?.maCV || '').trim().toUpperCase();
    const dutyObj = typeof dutyOrCode === 'object' ? dutyOrCode : dutyMap.get(code);
    const unit = dutyObj?.donViQuanLy;

    if (unit === 'khao_thi' || ['RDTL', 'RDTN', 'CTHK', 'CTHK_SDH', 'CBHK'].includes(code)) {
      const map = {
        view: 'ctk_kt_xem_ds',
        template: 'ctk_kt_them_moi',
        import: 'ctk_kt_import',
        edit: 'ctk_kt_sua',
        delete: 'ctk_kt_xoa',
        export: 'ctk_kt_export',
      };
      return hasPermission(scope, map[action]);
    }
    if (unit === 'tuyen_sinh' || code === 'CTTS') {
      const map = {
        view: 'ctk_ts_xem_ds',
        template: 'ctk_ts_them_moi',
        import: 'ctk_ts_import',
        edit: 'ctk_ts_sua',
        delete: 'ctk_ts_xoa',
        export: 'ctk_ts_export',
      };
      return hasPermission(scope, map[action]);
    }
    if (code === 'CVHT' || unit === 'ctsv') {
      const map = {
        view: 'ctk_cvht_xem_ds',
        template: 'ctk_cvht_them_moi',
        import: 'ctk_cvht_import',
        edit: 'ctk_cvht_sua',
        delete: 'ctk_cvht_xoa',
        export: 'ctk_cvht_export',
      };
      return hasPermission(scope, map[action]);
    }
    const map = {
      view: 'ctk_cm_xem_ds',
      template: 'ctk_cm_tai_mau',
      import: 'ctk_cm_import',
      edit: 'ctk_cm_sua',
      delete: 'ctk_cm_xoa',
      export: 'ctk_cm_export',
    };
    return hasPermission(scope, map[action]);
  };

  const canViewDutyLogs = hasPermission(scope, 'ctk_nk_xem');
  const canRestoreTrashPerm = hasPermission(scope, 'ctk_nk_khoi_phuc');
  const canRollbackLogs = hasPermission(scope, 'ctk_nk_hoan_tac');
  const canPurgeTrashPerm = scope.isSuperAdmin && hasPermission(scope, 'ctk_nk_xoa_vinh_vien');

  useEffect(() => {
    if (mode !== 'mau_import') {
      setPreviewDuty(null);
      setDetailDuty(null);
      setDetailUnitName(null);
      setLogDuty(null);
      setSelectedLogEntry(null);
      setSelectedUploadedIds([]);
      setEditingRecord(null);
    }
  }, [mode]);

  useEffect(() => {
    setSelectedUploadedIds([]);
  }, [detailDuty?.maCV, records.length]);

  const fetchUploadLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const res = await fetch('/api/other-duties/upload-logs');
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        setUploadLogs(json.data);
      }
    } catch {
      // Bỏ qua khi offline
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const getAuthHeaders = (includeJson = true): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    let token = '';
    let storedUser: any = null;
    try {
      token = localStorage.getItem('tdu_token') || '';
      const rawUser = localStorage.getItem('tdu_auth_user');
      if (rawUser) storedUser = JSON.parse(rawUser);
    } catch {}
    if (token && !token.startsWith('quick-sso-') && !token.startsWith('token-')) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const actorEmail = (currentAccount?.email || storedUser?.email || '').trim();
    const actorMaGV = (currentAccount?.maGV || storedUser?.maNhanSu || '').trim();
    if (actorEmail) headers['X-Actor-Email'] = actorEmail;
    if (actorMaGV) headers['X-Actor-MaGV'] = actorMaGV;
    return headers;
  };

  const fetchTrashItems = async () => {
    if (scope.isGiangVien) {
      setTrashItems([]);
      return;
    }
    setIsLoadingTrash(true);
    try {
      const res = await fetch('/api/other-duties/trash', {
        headers: getAuthHeaders(false),
      });
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        setTrashItems(json.data);
      }
    } catch {
      // Bỏ qua khi offline
    } finally {
      setIsLoadingTrash(false);
    }
  };

  useEffect(() => {
    if (mode === 'mau_import' || mode === 'nhat_ky' || (mode === 'tong_quan' && statsTab === 'system_logs')) {
      fetchUploadLogs();
      fetchTrashItems();
    }
  }, [mode, statsTab, records]);

  useEffect(() => {
    fetch('/api/job-duties')
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
          setJobDuties(json.data);
        }
      })
      .catch(() => {});

    fetch('/api/other-duties/faculties')
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
          const mapped: FacultyItem[] = json.data.map((f: any) => {
            const matchedUnit = findOrganizationUnit(f.ten_don_vi || '');
            return {
              id: matchedUnit?.id || String(f.ma_don_vi || f.id),
              code: String(f.ma_don_vi || ''),
              name: String(f.ten_don_vi || ''),
              shortName: matchedUnit?.shortName || String(f.ten_don_vi || ''),
            };
          });
          setFaculties(mapped);
        }
      })
      .catch(() => {});

    fetch('/api/users')
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
          setRegisteredUserCodes(
            new Set(
              json.data
                .map((u: any) => String(u?.maNhanSu || '').trim().toUpperCase())
                .filter(Boolean)
            )
          );
        }
      })
      .catch(() => {});
  }, []);

  // Danh sách công việc hiển thị theo phân quyền
  const visibleDuties = useMemo(() => {
    const active = jobDuties.filter((d) => d.trangThai !== 'inactive');
    if (scope.canViewOtherTongQuat) return active;

    return active.filter((d) => {
      const unit = d.donViQuanLy;
      if (scope.canViewOtherKhaoThi && unit === 'khao_thi') return true;
      if (scope.canViewOtherTuyenSinh && (unit === 'tuyen_sinh' || d.maCV === 'CTTS')) return true;
      if (scope.canViewOtherKhoaQuanLy && unit !== 'khao_thi' && unit !== 'tuyen_sinh') return true;
      return false;
    });
  }, [jobDuties, scope]);

  const dutyMap = useMemo(() => {
    const m = new Map<string, JobDutyItem>();
    jobDuties.forEach((d) => {
      m.set(String(d.maCV).trim().toUpperCase(), d);
    });
    return m;
  }, [jobDuties]);

  const allowedCodeSet = useMemo(() => {
    return new Set(visibleDuties.map((d) => String(d.maCV).trim().toUpperCase()));
  }, [visibleDuties]);

  // Chuẩn hóa ánh xạ tên đơn vị trên bản ghi về danh sách Khoa chính thức
  const resolveFacultyForRecord = useMemo(() => {
    const normMap = new Map<string, FacultyItem>();
    faculties.forEach((f) => {
      normMap.set(f.id, f);
      normMap.set(normalizeOrgString(f.name), f);
      normMap.set(normalizeOrgString(f.shortName), f);
    });

    return (rawUnit: string): FacultyItem | undefined => {
      const clean = (rawUnit || '').trim();
      if (!clean) return undefined;
      const org = findOrganizationUnit(clean);
      if (org && normMap.has(org.id)) return normMap.get(org.id);
      const norm = normalizeOrgString(clean);
      if (normMap.has(norm)) return normMap.get(norm);
      return faculties.find((f) => {
        const nf = normalizeOrgString(f.name);
        return norm.includes(nf) || nf.includes(norm);
      });
    };
  }, [faculties]);

  // Các bản ghi hợp lệ trong phạm vi phân quyền & người import được phép xem
  const scopedRecords = useMemo(() => {
    return records.filter((r) => matchesOtherDutyAccountScope(r, currentAccount, scope));
  }, [records, currentAccount, scope]);

  // Thống kê thực tế phát sinh theo từng Mã công việc (không hiển thị cột Khoa chưa làm)
  const dutyProgressList = useMemo(() => {
    const recordsByCode = new Map<string, TeachingRecord[]>();
    scopedRecords.forEach((r) => {
      const code = String(r.maCV || '').trim().toUpperCase();
      if (!code) return;
      const arr = recordsByCode.get(code) || [];
      arr.push(r);
      recordsByCode.set(code, arr);
    });

    const filteredDuties = visibleDuties.filter((d) => {
      const code = String(d.maCV || '').trim().toUpperCase();
      if (filterMaCV !== 'ALL' && code !== filterMaCV) return false;
      const nameQuery = filterTenCV.trim().toLowerCase();
      if (nameQuery) {
        const normQuery = normalizeOrgString(nameQuery);
        const hayRaw = `${d.tenCV || ''} ${d.nhomCV || ''} ${d.maCV || ''}`.toLowerCase();
        const hayNorm = normalizeOrgString(hayRaw);
        if (!hayRaw.includes(nameQuery) && (!normQuery || !hayNorm.includes(normQuery))) {
          return false;
        }
      }
      return true;
    });

    const mapped = filteredDuties.map((duty) => {
      const code = String(duty.maCV || '').trim().toUpperCase();
      const dutyRecords = recordsByCode.get(code) || [];
      const unitMap = new Map<
        string,
        { key: string; name: string; shortName: string; gvSet: Set<string>; recordCount: number; totalQC: number }
      >();
      const gvSet = new Set<string>();
      let totalQC = 0;

      dutyRecords.forEach((r) => {
        const hours = Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0;
        totalQC += hours;
        const gv = String(r.maGV || '').trim().toUpperCase();
        if (gv) gvSet.add(gv);

        const matchedFaculty = resolveFacultyForRecord(r.khoaBoMon || '');
        const unitName = matchedFaculty?.name || (r.khoaBoMon || '').trim() || 'Đơn vị khác';
        const shortName = matchedFaculty?.shortName || unitName;
        const unitKey = matchedFaculty?.id || normalizeOrgString(unitName) || 'khac';

        const cur = unitMap.get(unitKey) || {
          key: unitKey,
          name: unitName,
          shortName,
          gvSet: new Set<string>(),
          recordCount: 0,
          totalQC: 0,
        };
        if (gv) cur.gvSet.add(gv);
        cur.recordCount += 1;
        cur.totalQC += hours;
        unitMap.set(unitKey, cur);
      });

      const activeUnits = Array.from(unitMap.values())
        .map((u) => ({
          key: u.key,
          name: u.name,
          shortName: u.shortName,
          gvCount: u.gvSet.size,
          recordCount: u.recordCount,
          totalQC: u.totalQC,
        }))
        .sort((a, b) => b.totalQC - a.totalQC);

      return {
        duty,
        code,
        dutyRecords,
        activeUnits,
        gvCount: gvSet.size,
        recordCount: dutyRecords.length,
        totalQC,
      };
    });

    return onlyActiveDuties && filterMaCV === 'ALL' && !filterTenCV.trim()
      ? mapped.filter((m) => m.recordCount > 0)
      : mapped;
  }, [visibleDuties, scopedRecords, filterMaCV, filterTenCV, onlyActiveDuties, resolveFacultyForRecord]);

  // Thống kê thực tế phát sinh theo Đơn vị / Khoa
  const unitStatsList = useMemo(() => {
    const unitMap = new Map<
      string,
      {
        unitKey: string;
        unitName: string;
        shortName: string;
        gvSet: Set<string>;
        dutyMapLocal: Map<string, { code: string; tenCV: string; recordCount: number; totalQC: number }>;
        recordCount: number;
        totalQC: number;
      }
    >();

    const nameQuery = filterTenCV.trim().toLowerCase();
    const normQuery = normalizeOrgString(nameQuery);

    scopedRecords.forEach((r) => {
      const code = String(r.maCV || '').trim().toUpperCase();
      if (!code) return;
      if (filterMaCV !== 'ALL' && code !== filterMaCV) return;

      const duty = dutyMap.get(code);
      const matchedFaculty = resolveFacultyForRecord(r.khoaBoMon || '');
      const unitName = matchedFaculty?.name || (r.khoaBoMon || '').trim() || 'Đơn vị khác';
      const shortName = matchedFaculty?.shortName || unitName;

      if (nameQuery) {
        const hayRaw = `${unitName} ${shortName} ${code} ${duty?.tenCV || ''}`.toLowerCase();
        const hayNorm = normalizeOrgString(hayRaw);
        if (!hayRaw.includes(nameQuery) && (!normQuery || !hayNorm.includes(normQuery))) {
          return;
        }
      }

      const unitKey = matchedFaculty?.id || normalizeOrgString(unitName) || 'khac';
      const hours = Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0;
      const gv = String(r.maGV || '').trim().toUpperCase();

      const cur = unitMap.get(unitKey) || {
        unitKey,
        unitName,
        shortName,
        gvSet: new Set<string>(),
        dutyMapLocal: new Map(),
        recordCount: 0,
        totalQC: 0,
      };

      if (gv) cur.gvSet.add(gv);
      cur.recordCount += 1;
      cur.totalQC += hours;

      const dCur = cur.dutyMapLocal.get(code) || {
        code,
        tenCV: duty?.tenCV || r.tenCongViec || code,
        recordCount: 0,
        totalQC: 0,
      };
      dCur.recordCount += 1;
      dCur.totalQC += hours;
      cur.dutyMapLocal.set(code, dCur);

      unitMap.set(unitKey, cur);
    });

    return Array.from(unitMap.values())
      .map((u) => ({
        unitKey: u.unitKey,
        unitName: u.unitName,
        shortName: u.shortName,
        gvCount: u.gvSet.size,
        duties: Array.from(u.dutyMapLocal.values()).sort((a, b) => b.totalQC - a.totalQC),
        recordCount: u.recordCount,
        totalQC: u.totalQC,
      }))
      .sort((a, b) => b.totalQC - a.totalQC);
  }, [scopedRecords, filterMaCV, filterTenCV, dutyMap, resolveFacultyForRecord]);

  const statsKpi = useMemo(() => {
    const dutySet = new Set<string>();
    const gvSet = new Set<string>();
    const unitSet = new Set<string>();
    let totalQC = 0;

    scopedRecords.forEach((r) => {
      const code = String(r.maCV || '').trim().toUpperCase();
      if (code) dutySet.add(code);
      const gv = String(r.maGV || '').trim().toUpperCase();
      if (gv) gvSet.add(gv);
      const matchedFaculty = resolveFacultyForRecord(r.khoaBoMon || '');
      const uKey = matchedFaculty?.id || normalizeOrgString(r.khoaBoMon || '') || 'khac';
      unitSet.add(uKey);
      totalQC += Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0;
    });

    return {
      activeDutyCount: dutySet.size,
      activeUnitCount: unitSet.size,
      uniqueLecturerCount: gvSet.size,
      totalRecordCount: scopedRecords.length,
      totalQC,
    };
  }, [scopedRecords, resolveFacultyForRecord]);

  const handleExportOverviewProgressExcel = () => {
    const dutyCols: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã CV', key: 'ma_cv', width: 12, align: 'center' },
      { header: 'Tên công việc', key: 'ten_cv', width: 38, align: 'left' },
      { header: 'Đơn vị / Khoa phát sinh', key: 'don_vi', width: 46, align: 'left' },
      { header: 'Số GV', key: 'so_gv', width: 12, align: 'right' },
      { header: 'Số dòng', key: 'so_dong', width: 12, align: 'right' },
      { header: 'Tổng giờ QC', key: 'tong_gio_qc', width: 16, align: 'right' },
    ];

    const dutyTotalRows = dutyProgressList.reduce((s, x) => s + x.recordCount, 0);
    const dutyTotalHours = dutyProgressList.reduce((s, x) => s + x.totalQC, 0);

    const dutyRows =
      dutyProgressList.length > 0
        ? [
            ...dutyProgressList.map((item, idx) => [
              idx + 1,
              item.code,
              item.duty.tenCV,
              item.activeUnits.map((u) => `${u.shortName} (${u.recordCount} dòng · ${Number(u.totalQC.toFixed(1))}h)`).join(', ') || '—',
              item.gvCount,
              item.recordCount,
              Number(item.totalQC.toFixed(2)),
            ]),
            ['', 'TỔNG CỘNG', `${dutyProgressList.length} công việc`, '', statsKpi.uniqueLecturerCount, dutyTotalRows, Number(dutyTotalHours.toFixed(2))],
          ]
        : [['', '', 'Không có dữ liệu phát sinh phù hợp', '', 0, 0, 0]];

    const unitCols: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Đơn vị / Khoa', key: 'don_vi', width: 34, align: 'left' },
      { header: 'Các công việc đã phát sinh', key: 'cac_cv', width: 48, align: 'left' },
      { header: 'Số Mã CV', key: 'so_cv', width: 12, align: 'right' },
      { header: 'Số GV', key: 'so_gv', width: 12, align: 'right' },
      { header: 'Số dòng', key: 'so_dong', width: 12, align: 'right' },
      { header: 'Tổng giờ QC', key: 'tong_gio_qc', width: 16, align: 'right' },
    ];

    const unitTotalRows = unitStatsList.reduce((s, x) => s + x.recordCount, 0);
    const unitTotalHours = unitStatsList.reduce((s, x) => s + x.totalQC, 0);

    const unitRows =
      unitStatsList.length > 0
        ? [
            ...unitStatsList.map((u, idx) => [
              idx + 1,
              u.unitName,
              u.duties.map((d) => `${d.code} (${d.recordCount} dòng · ${Number(d.totalQC.toFixed(1))}h)`).join(', '),
              u.duties.length,
              u.gvCount,
              u.recordCount,
              Number(u.totalQC.toFixed(2)),
            ]),
            ['', 'TỔNG CỘNG', `${unitStatsList.length} đơn vị`, '', statsKpi.uniqueLecturerCount, unitTotalRows, Number(unitTotalHours.toFixed(2))],
          ]
        : [['', 'Không có dữ liệu phát sinh phù hợp', '', 0, 0, 0, 0]];

    const wb = XLSX.utils.book_new();
    const ws1 = createStyledWorksheet(
      'THỐNG KÊ CÔNG TÁC KHÁC THEO MÃ CÔNG VIỆC PHÁT SINH',
      dutyCols,
      dutyRows,
      undefined,
      {
        subTitle: `${currentPeriodName} | ${statsKpi.activeDutyCount} công việc phát sinh · ${statsKpi.uniqueLecturerCount} GV · ${Number(statsKpi.totalQC.toFixed(2))} giờ QC`,
        unitName: 'CÔNG TÁC KHÁC TDU',
      }
    );
    const ws2 = createStyledWorksheet(
      'THỐNG KÊ CÔNG TÁC KHÁC THEO ĐƠN VỊ / KHOA',
      unitCols,
      unitRows,
      undefined,
      {
        subTitle: `${currentPeriodName} | ${unitStatsList.length} đơn vị phát sinh · ${statsKpi.uniqueLecturerCount} GV · ${Number(statsKpi.totalQC.toFixed(2))} giờ QC`,
        unitName: 'CÔNG TÁC KHÁC TDU',
      }
    );
    XLSX.utils.book_append_sheet(wb, ws1, 'ThongKe_TheoCongViec');
    XLSX.utils.book_append_sheet(wb, ws2, 'ThongKe_TheoDonVi');
    saveWorkbookToFile(
      wb,
      `Thong_Ke_Cong_Tac_Khac_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  // Rà soát bất thường dữ liệu Công tác khác trong đợt (trùng dòng, giờ = 0, chưa có trong DM nhân sự, CVHT > 3 lớp)
  const anomalyList = useMemo(() => {
    const items: Array<{
      id: string;
      severity: 'high' | 'medium';
      typeLabel: string;
      maGV: string;
      hoTen: string;
      donVi: string;
      maCV: string;
      detail: string;
      gioQC: number;
      record: TeachingRecord;
    }> = [];

    const dupCountMap = new Map<string, number>();
    const cvhtCountMap = new Map<string, number>();
    scopedRecords.forEach((r) => {
      const maGV = String(r.maGV || '').trim().toUpperCase();
      const maCV = String(r.maCV || '').trim().toUpperCase();
      if (!maGV || !maCV) return;
      const lopKey = maCV === 'CVHT' ? String(r.lopCVHT || '').trim().toUpperCase() : '';
      const dk = `${maGV}|${maCV}|${lopKey}`;
      dupCountMap.set(dk, (dupCountMap.get(dk) || 0) + 1);
      if (maCV === 'CVHT') {
        cvhtCountMap.set(maGV, (cvhtCountMap.get(maGV) || 0) + 1);
      }
    });

    scopedRecords.forEach((r) => {
      const maGV = String(r.maGV || '').trim().toUpperCase();
      const maCV = String(r.maCV || '').trim().toUpperCase();
      const hoTen = stripAcademicTitle(r.hoTen || '');
      const donVi = r.khoaBoMon || '—';
      const gioQC = Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0;
      const qty =
        maCV === 'CVHT'
          ? Number(r.soSinhVien || r.soLuong || 0)
          : Number(r.soLuong ?? r.soNgayCongTac ?? 0);
      const lopKey = maCV === 'CVHT' ? String(r.lopCVHT || '').trim().toUpperCase() : '';
      const dk = `${maGV}|${maCV}|${lopKey}`;

      if ((dupCountMap.get(dk) || 0) > 1) {
        items.push({
          id: `${r.id}-dup`,
          severity: 'high',
          typeLabel: 'Nghi vấn trùng lặp',
          maGV,
          hoTen,
          donVi,
          maCV,
          detail: `Xuất hiện ${dupCountMap.get(dk)} lần cho cùng ${maGV} · ${maCV}${lopKey ? ` · Lớp ${lopKey}` : ''}`,
          gioQC,
          record: r,
        });
      }
      if (gioQC <= 0 || qty <= 0) {
        items.push({
          id: `${r.id}-zero`,
          severity: 'high',
          typeLabel: 'Số lượng / Giờ QC = 0',
          maGV,
          hoTen,
          donVi,
          maCV,
          detail: `Số lượng = ${qty}, Giờ QC = ${gioQC} (cần kiểm tra lại định mức hoặc dữ liệu nhập)`,
          gioQC,
          record: r,
        });
      }
      if (registeredUserCodes.size > 0 && maGV && !registeredUserCodes.has(maGV)) {
        items.push({
          id: `${r.id}-nouser`,
          severity: 'medium',
          typeLabel: 'Mã GV ngoài danh mục',
          maGV,
          hoTen,
          donVi,
          maCV,
          detail: `Mã ${maGV} chưa có trong bảng Người dùng MySQL (có thể là thỉnh giảng hoặc gõ nhầm mã)`,
          gioQC,
          record: r,
        });
      }
      if (maCV === 'CVHT' && (cvhtCountMap.get(maGV) || 0) > 3) {
        items.push({
          id: `${r.id}-cvht3`,
          severity: 'medium',
          typeLabel: 'CVHT > 3 lớp',
          maGV,
          hoTen,
          donVi,
          maCV,
          detail: `Giảng viên đang kê khai ${cvhtCountMap.get(maGV)} lớp cố vấn học tập`,
          gioQC,
          record: r,
        });
      }
    });

    const q = filterTenCV.trim().toLowerCase();
    const qNorm = normalizeOrgString(q);
    return items.filter((item) => {
      if (filterMaCV !== 'ALL' && item.maCV !== filterMaCV) return false;
      if (!q) return true;
      const hayRaw = `${item.maGV} ${item.hoTen} ${item.donVi} ${item.maCV} ${item.typeLabel} ${item.detail}`.toLowerCase();
      const hayNorm = normalizeOrgString(hayRaw);
      return hayRaw.includes(q) || Boolean(qNorm && hayNorm.includes(qNorm));
    });
  }, [scopedRecords, registeredUserCodes, filterMaCV, filterTenCV]);

  const uploadedStatsMap = useMemo(() => {
    const map = new Map<string, { count: number; totalHours: number }>();
    scopedRecords.forEach((r) => {
      const c = String(r.maCV || '').trim().toUpperCase();
      if (!c) return;
      const cur = map.get(c) || { count: 0, totalHours: 0 };
      cur.count += 1;
      cur.totalHours += Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0;
      map.set(c, cur);
    });
    return map;
  }, [scopedRecords]);

  // Lọc cho Mẫu import
  const filteredTemplateDuties = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    const qNorm = normalizeOrgString(q);
    return visibleDuties.filter((d) => {
      const codeUpper = String(d.maCV || '').trim().toUpperCase();
      const hasData = (uploadedStatsMap.get(codeUpper)?.count || 0) > 0;
      if (templateStatusFilter === 'UPLOADED' && !hasData) return false;
      if (templateStatusFilter === 'PENDING' && hasData) return false;
      if (!q) return true;
      const hayRaw = `${d.maCV || ''} ${d.tenCV || ''} ${d.nhomCV || ''} ${d.dieuKien || ''}`.toLowerCase();
      const hayNorm = normalizeOrgString(hayRaw);
      return hayRaw.includes(q) || Boolean(qNorm && hayNorm.includes(qNorm));
    });
  }, [visibleDuties, templateSearch, templateStatusFilter, uploadedStatsMap]);

  const handleExportRowTemplate = async (duty: JobDutyItem) => {
    setExportingCode(duty.maCV);
    try {
      await onExportTemplateForDuty(duty);
    } finally {
      setExportingCode(null);
    }
  };

  const handleOpenPreview = async (duty: JobDutyItem) => {
    setPreviewDuty(duty);
    setIsLoadingPreview(true);
    try {
      const live = await fetchLiveTemplateData(resolvedTemplateFaculty, currentPeriodName);
      setPreviewLiveData(live);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const previewModel = useMemo(() => {
    if (!previewDuty) return null;
    return buildJobDutyTemplateModel(
      previewDuty,
      currentPeriodName,
      previewLiveData || { targetFaculty: resolvedTemplateFaculty }
    );
  }, [previewDuty, currentPeriodName, previewLiveData, resolvedTemplateFaculty]);

  const accountScopedRecords = scopedRecords;

  const accountScopedLogs = useMemo(() => {
    if (!currentAccount || scope.canViewOtherTongQuat) {
      return uploadLogs;
    }
    const accEmail = (currentAccount.email || '').trim().toLowerCase();
    const accMaGV = (currentAccount.maGV || '').trim().toUpperCase();

    return uploadLogs.filter((log) => {
      const logEmail = (log.email || '').trim().toLowerCase();
      const logMaGV = (log.maGV || '').trim().toUpperCase();
      if (accEmail && logEmail && logEmail === accEmail) return true;
      if (accMaGV && logMaGV && logMaGV === accMaGV) return true;
      if (scope.isGiangVien && accMaGV) {
        return log.chiTiet.some((d) => (d.maGV || '').trim().toUpperCase() === accMaGV);
      }
      return false;
    });
  }, [uploadLogs, currentAccount, scope]);

  const matchesLogActionFilter = (
    log: UploadLogEntry,
    filter: 'ALL' | 'UPLOAD' | 'REIMPORT_UPDATE' | 'EDIT_ROW' | 'DELETE' | 'RESTORE'
  ) => {
    const action = log.loaiHanhDong || 'UPLOAD';
    if (filter === 'UPLOAD') return action === 'UPLOAD';
    if (filter === 'REIMPORT_UPDATE') return action === 'REIMPORT_UPDATE';
    if (filter === 'EDIT_ROW') return action === 'EDIT_ROW';
    if (filter === 'RESTORE') return action === 'RESTORE';
    if (filter === 'DELETE') return action === 'DELETE_ROWS' || action === 'DELETE_LOG';
    return true;
  };

  // Nhật ký hệ thống tập trung toàn phân hệ Công tác khác
  const systemAuditLogs = useMemo(() => {
    const q = sysLogSearch.trim().toLowerCase();
    const qNorm = normalizeOrgString(q);
    return accountScopedLogs.filter((l) => {
      if (sysLogDutyFilter !== 'ALL') {
        const codes = String(l.maCV || '')
          .split(',')
          .map((c) => c.trim().toUpperCase());
        if (!codes.includes(sysLogDutyFilter)) return false;
      }
      if (!matchesLogActionFilter(l, sysLogActionFilter)) return false;

      if (!q) return true;
      const hayRaw = `${l.id} #${l.id} ${l.maGV || ''} ${l.hoTen || ''} ${l.email || ''} ${l.donVi || ''} ${l.maCV || ''} ${l.tenFile || ''} ${l.noiDung || ''} ${l.tenDot || ''} ${l.hocKy || ''} ${l.namHoc || ''}`.toLowerCase();
      const hayNorm = normalizeOrgString(hayRaw);
      return hayRaw.includes(q) || Boolean(qNorm && hayNorm.includes(qNorm));
    });
  }, [accountScopedLogs, sysLogDutyFilter, sysLogActionFilter, sysLogSearch]);

  const getLogChangeSummary = (log: UploadLogEntry) => {
    const items = Array.isArray(log.thayDoi) ? log.thayDoi : [];
    let added = 0;
    let updated = 0;
    let deleted = 0;
    const codes: string[] = [];
    for (const item of items) {
      if (item.action === 'added') added += 1;
      else if (item.action === 'deleted') deleted += 1;
      else updated += 1;
      const code = String(item.maGV || '').trim();
      if (code && !codes.includes(code)) codes.push(code);
    }
    return {
      added,
      updated,
      deleted,
      total: items.length,
      previewCodes: codes.slice(0, 2),
      extraCount: Math.max(0, codes.length - 2),
    };
  };

  const getLogDataStatusMeta = (log: UploadLogEntry) => {
    const action = log.loaiHanhDong || 'UPLOAD';
    if (log.isRolledBack) {
      return {
        label: 'Đã hoàn tác',
        badgeCls: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    }
    if (action === 'RESTORE') {
      return {
        label: 'Đã khôi phục',
        badgeCls: 'bg-teal-50 text-teal-800 border-teal-200',
      };
    }
    if (action === 'EDIT_ROW') {
      return {
        label: 'Đã cập nhật dòng',
        badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    }
    if (action === 'DELETE_ROWS' || action === 'DELETE_LOG') {
      if ((log.restorableCount || 0) > 0) {
        return {
          label: `Có thể khôi phục (${log.restorableCount})`,
          badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      }
      return {
        label: 'Đã xóa / Đã xử lý',
        badgeCls: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    }
    if (log.activeCount > 0) {
      return {
        label: `Đang hiệu lực (${log.activeCount})`,
        badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    }
    if ((log.restorableCount || 0) > 0) {
      return {
        label: `Chờ khôi phục (${log.restorableCount})`,
        badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    }
    if (log.isDeleted) {
      return {
        label: 'Đã xóa dữ liệu',
        badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    }
    return {
      label: 'Đã thay thế (0 dòng)',
      badgeCls: 'bg-slate-100 text-slate-500 border-slate-200',
    };
  };

  const formatChangeSummaryText = (log: UploadLogEntry) => {
    const s = getLogChangeSummary(log);
    if (s.total === 0) return '—';
    const parts: string[] = [];
    if (s.added > 0) parts.push(`+${s.added} thêm`);
    if (s.updated > 0) parts.push(`~${s.updated} sửa`);
    if (s.deleted > 0) parts.push(`-${s.deleted} xóa`);
    return parts.join(', ');
  };

  const handleExportAllSystemLogsExcel = () => {
    const cols: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã lượt', key: 'log_id', width: 10, align: 'center' },
      { header: 'Thời gian', key: 'time', width: 20, align: 'center' },
      { header: 'Mã người TH', key: 'ma_gv', width: 14, align: 'center' },
      { header: 'Họ tên người TH', key: 'ho_ten', width: 24, align: 'left' },
      { header: 'Email người TH', key: 'email', width: 26, align: 'left' },
      { header: 'Đơn vị TH', key: 'don_vi', width: 26, align: 'left' },
      { header: 'Loại thao tác', key: 'action', width: 18, align: 'center' },
      { header: 'Mã CV', key: 'ma_cv', width: 14, align: 'center' },
      { header: 'Học kỳ / Đợt', key: 'period', width: 22, align: 'left' },
      { header: 'Tên file / Nguồn', key: 'ten_file', width: 28, align: 'left' },
      { header: 'Nội dung ghi nhận', key: 'noi_dung', width: 42, align: 'left' },
      { header: 'Biến động (Thêm/Sửa/Xóa)', key: 'diff', width: 24, align: 'center' },
      { header: 'Số dòng', key: 'so_dong', width: 10, align: 'right' },
      { header: 'Tổng giờ QC', key: 'gio_qc', width: 14, align: 'right' },
      { header: 'Trạng thái dữ liệu', key: 'status', width: 22, align: 'center' },
    ];
    const rows =
      systemAuditLogs.length > 0
        ? systemAuditLogs.map((l, idx) => [
            idx + 1,
            `#${l.id}`,
            formatUploadTime(l.thoiGian),
            l.maGV || '—',
            stripAcademicTitle(l.hoTen || '') || '—',
            l.email || '—',
            l.donVi || '—',
            getLogActionMeta(l).label,
            l.maCV || '—',
            l.tenDot || [l.hocKy, l.namHoc].filter(Boolean).join(' · ') || '—',
            l.tenFile || '—',
            l.noiDung || '—',
            formatChangeSummaryText(l),
            l.soDong || l.chiTiet.length || 0,
            Number((l.tongGioQC || 0).toFixed(2)),
            getLogDataStatusMeta(l).label,
          ])
        : [['', '', '', '', 'Chưa có nhật ký phù hợp', '', '', '', '', '', '', '', '', 0, 0, '']];

    const wb = XLSX.utils.book_new();
    const ws = createStyledWorksheet(
      'NHẬT KÝ HỆ THỐNG — PHÂN HỆ CÔNG TÁC KHÁC',
      cols,
      rows,
      undefined,
      {
        subTitle: `${currentPeriodName} | Tổng cộng ${systemAuditLogs.length} lượt ghi nhận thao tác`,
        unitName: currentAccount?.departmentName || 'CÔNG TÁC KHÁC TDU',
      }
    );
    XLSX.utils.book_append_sheet(wb, ws, 'NhatKy_CongTacKhac');
    saveWorkbookToFile(wb, `NhatKy_HeThong_CongTacKhac_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 5000);
  };

  const activeModalCode = String(editingRecord?.maCV || '').trim().toUpperCase();

  const openEditRecordModal = (record: TeachingRecord) => {
    const code = String(record.maCV || '').trim().toUpperCase();
    const duty = dutyMap.get(code) || detailDuty || undefined;
    setEditingRecord(record);
    setEditForm({
      noiDung: record.tenCongViec || record.tenHocPhan || duty?.tenCV || '',
      soLuong: String(record.soLuong ?? record.soNgayCongTac ?? 0),
      soTinChi: String(record.soTinChi ?? 0),
      lopCVHT: record.lopCVHT || '',
      xepLoaiCVHT: record.xepLoaiCVHT || 'A',
      soSinhVien: String(record.soSinhVien || record.soLuong || 0),
      soHocKyCVHT: String(record.soHocKyCVHT ?? 1),
      diaBanTuyenSinh: record.diaBanTuyenSinh || '',
      dienGiai1: record.dienGiai1 || '',
      dienGiai2: record.dienGiai2 || '',
      dienGiai3: record.dienGiai3 || '',
      ghiChu: record.ghiChuThongTin || record.ghiChu || '',
    });
  };

  const editPreviewHours = useMemo(() => {
    if (!editingRecord) return 0;
    const code = activeModalCode;
    if (code === 'CVHT' || editingRecord.phongBanQuanLy === 'co_van_hoc_tap') {
      const res = calculateAdvisorHours(
        editForm.xepLoaiCVHT,
        Number(editForm.soSinhVien) || 0,
        Number(editForm.soHocKyCVHT) || 1
      );
      return res.tongGio ?? 0;
    }
    return calculateDutyHours(
      code,
      Number(editForm.soLuong) || 0,
      jobDuties,
      Number(editForm.soTinChi) || 1
    );
  }, [editingRecord, activeModalCode, editForm, jobDuties]);

  const handleSaveRecordForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord || isSavingEdit) return;
    const code = activeModalCode;
    const dutyObj = dutyMap.get(code) || detailDuty || undefined;
    const isCvht = code === 'CVHT' || editingRecord.phongBanQuanLy === 'co_van_hoc_tap';
    const isCreditMultiplier =
      dutyObj?.kieuTinh === 'CREDIT_MULTIPLIER' || code === 'DAC1' || code === 'DAC2';

    setIsSavingEdit(true);
    try {
      const payload = {
        noi_dung_cong_tac: editForm.noiDung.trim(),
        so_luong: isCvht ? Number(editForm.soSinhVien) || 0 : Number(editForm.soLuong) || 0,
        so_tin_chi: isCreditMultiplier ? Number(editForm.soTinChi) || 0 : 0,
        lop_cvht: isCvht ? editForm.lopCVHT.trim() : null,
        xep_loai_cvht: isCvht ? editForm.xepLoaiCVHT.trim() : null,
        so_sinh_vien: isCvht ? Number(editForm.soSinhVien) || 0 : 0,
        so_hoc_ky_cvht: isCvht ? Number(editForm.soHocKyCVHT) || 1 : 1,
        dia_ban_tuyen_sinh: code === 'CTTS' ? editForm.diaBanTuyenSinh.trim() : null,
        dien_giai_1: editForm.dienGiai1.trim() || null,
        dien_giai_2: editForm.dienGiai2.trim() || null,
        dien_giai_3: editForm.dienGiai3.trim() || null,
        ghi_chu: editForm.ghiChu.trim() || null,
        actor_ma_gv: currentAccount?.maGV,
        actor_name: currentAccount?.fullName,
        actor_email: currentAccount?.email,
        actor_unit: currentAccount?.departmentName,
      };
      const res = await fetch(`/api/other-duties/${encodeURIComponent(editingRecord.id)}`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        showNotice(json.message || 'Không thể lưu chỉnh sửa vào MySQL.');
        return;
      }
      setEditingRecord(null);
      showNotice(json.message || 'Đã cập nhật bản ghi thành công.');
      await onRefreshOtherDuties?.();
      await fetchUploadLogs();
      await fetchTrashItems();
    } catch {
      showNotice('Chưa kết nối được API khi lưu dữ liệu.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const exportReconcileExcel = (params: {
    duty: JobDutyItem;
    fileName: string;
    sheetTitle: string;
    subTitle: string;
    unitName: string;
    periodId?: number;
    periodName?: string;
    rows: Array<{
      maGV: string;
      hoTen: string;
      hocKy: string;
      namHoc: string;
      donVi: string;
      maCV: string;
      tenCV: string;
      soLuong: number;
      soTinChi?: number;
      lopCVHT?: string;
      xepLoaiCVHT?: string;
      soHocKyCVHT?: number;
      gioQC: number;
      dg1: string;
      dg2: string;
      dg3: string;
      statusLabel?: string;
      ghiChu: string;
    }>;
  }) => {
    const code = String(params.duty.maCV || '').trim().toUpperCase();
    const isCvht = code === 'CVHT';
    const isCredit =
      params.duty.kieuTinh === 'CREDIT_MULTIPLIER' || code === 'DAC1' || code === 'DAC2';
    const pid = params.periodId || 1;

    // Sheet 1: Đúng chuẩn cột của File Mẫu Import để người dùng sửa xong Import lại (Mã GV cố định, không dropdown)
    const importCols: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Id kỳ', key: 'id_ky', width: 8, align: 'center' },
      { header: 'Mã GV', key: 'ma_giang_vien', width: 15, align: 'center' },
      { header: 'Họ và tên giảng viên', key: 'ho_va_ten', width: 28, align: 'left' },
      { header: 'Học kỳ', key: 'hoc_ky', width: 12, align: 'center' },
      { header: 'Năm học', key: 'nam_hoc', width: 14, align: 'center' },
      { header: 'Đơn vị công tác', key: 'don_vi', width: 30, align: 'left' },
      { header: 'Mã CV', key: 'ma_cv', width: 12, align: 'center' },
      { header: 'Tên công việc quy đổi', key: 'ten_cv', width: 42, align: 'left' },
      ...(isCvht
        ? [
            { header: 'Tên lớp (*)', key: 'lop_phu_trach_cvht', width: 20, isYellow: true, align: 'center' as const, editable: true },
            { header: 'Xếp loại (*)', key: 'xep_loai', width: 16, isYellow: true, align: 'center' as const, editable: true },
            { header: 'Sĩ số lớp (*)', key: 'so_sinh_vien', width: 15, isYellow: true, align: 'center' as const, editable: true },
            { header: 'Số học kỳ (*)', key: 'so_hk', width: 16, isYellow: true, align: 'center' as const, editable: true },
          ]
        : isCredit
        ? [
            { header: 'Số lượng (*)', key: 'so_luong', width: 15, isYellow: true, align: 'center' as const, editable: true },
            { header: 'Số TC (*)', key: 'so_tin_chi', width: 13, isYellow: true, align: 'center' as const, editable: true },
          ]
        : [{ header: 'Số lượng (*)', key: 'so_luong', width: 15, isYellow: true, align: 'center' as const, editable: true }]),
      { header: 'Diễn giải 1', key: 'dien_giai_1', width: 26, isOptionalInput: true, align: 'left', editable: true },
      { header: 'Diễn giải 2', key: 'dien_giai_2', width: 26, isOptionalInput: true, align: 'left', editable: true },
      { header: 'Diễn giải 3', key: 'dien_giai_3', width: 26, isOptionalInput: true, align: 'left', editable: true },
      { header: 'Ghi chú', key: 'ghi_chu', width: 28, isOptionalInput: true, align: 'left', editable: true },
    ];

    const importRows = params.rows.map((r, idx) => {
      const base = [
        idx + 1,
        pid,
        r.maGV,
        r.hoTen,
        r.hocKy,
        r.namHoc,
        r.donVi,
        r.maCV,
        r.tenCV,
      ];
      if (isCvht) {
        return [
          ...base,
          r.lopCVHT || '',
          r.xepLoaiCVHT || 'A',
          r.soLuong,
          r.soHocKyCVHT ?? 1,
          r.dg1,
          r.dg2,
          r.dg3,
          r.ghiChu,
        ];
      }
      if (isCredit) {
        return [...base, r.soLuong, r.soTinChi ?? 0, r.dg1, r.dg2, r.dg3, r.ghiChu];
      }
      return [...base, r.soLuong, r.dg1, r.dg2, r.dg3, r.ghiChu];
    });

    // Sheet 2: Bảng đối soát đầy đủ có Giờ QC, Trạng thái & Tổng cộng
    const reconcileCols: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã GV', key: 'mgv', width: 14, align: 'center' },
      { header: 'Tên GV', key: 'ten_gv', width: 26, align: 'left' },
      { header: 'Đơn vị', key: 'don_vi', width: 26, align: 'left' },
      { header: 'Mã CV', key: 'ma_cv', width: 12, align: 'center' },
      { header: 'Tên CV', key: 'ten_cv', width: 32, align: 'left' },
      { header: 'Số lượng / Sĩ số', key: 'sl', width: 15, align: 'center' },
      { header: 'Số TC / Chi tiết CVHT', key: 'extra', width: 22, align: 'center' },
      { header: 'Giờ QC', key: 'gio_qc', width: 14, align: 'right' },
      { header: 'Trạng thái', key: 'status', width: 16, align: 'center' },
      { header: 'Ghi chú', key: 'ghi_chu', width: 28, align: 'left' },
    ];

    const totalQty = params.rows.reduce((s, r) => s + (Number(r.soLuong) || 0), 0);
    const totalHours = params.rows.reduce((s, r) => s + (Number(r.gioQC) || 0), 0);

    const reconcileRows = [
      ...params.rows.map((r, idx) => [
        idx + 1,
        r.maGV,
        r.hoTen,
        r.donVi,
        r.maCV,
        r.tenCV,
        r.soLuong,
        isCvht
          ? `${r.lopCVHT || '—'} · Loại ${r.xepLoaiCVHT || '—'} · ${r.soHocKyCVHT ?? 1} HK`
          : isCredit
          ? `${r.soTinChi ?? 0} TC`
          : '—',
        Number((Number(r.gioQC) || 0).toFixed(2)),
        r.statusLabel || 'Đã ghi nhận',
        r.ghiChu,
      ]),
      [
        '',
        'TỔNG CỘNG',
        `${params.rows.length} dòng`,
        '',
        code,
        '',
        totalQty,
        '',
        Number(totalHours.toFixed(2)),
        '',
        '',
      ],
    ];

    const wb = XLSX.utils.book_new();
    const ws1 = createStyledWorksheet(params.sheetTitle, importCols, importRows, undefined, {
      subTitle: `${params.subTitle} · Sheet 1 dùng để sửa số liệu và Import lại trực tiếp (cột Mã GV cố định)`,
      unitName: params.unitName,
      hasSignatures: false,
      freezeTopRow: 9,
      freezeLeftCols: 4,
    });
    const ws2 = createStyledWorksheet(
      `ĐỐI SOÁT SỐ LIỆU — ${params.sheetTitle}`,
      reconcileCols,
      reconcileRows,
      undefined,
      {
        subTitle: `${params.subTitle} · Tổng: ${params.rows.length} dòng · ${Number(totalHours.toFixed(2))} giờ QC`,
        unitName: params.unitName,
      }
    );
    XLSX.utils.book_append_sheet(wb, ws1, 'DuLieu_MauImport');
    XLSX.utils.book_append_sheet(wb, ws2, 'DoiSoat_ChiTiet');
    const bytes = workbookToXlsxBytes(wb, []);
    saveXlsxBytesToFile(bytes, params.fileName);
  };

  const handleExportUploadedDetailExcel = () => {
    if (!detailDuty || detailRecords.length === 0) return;
    exportReconcileExcel({
      duty: detailDuty,
      fileName: `DuLieu_${detailDuty.maCV}_${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetTitle: `DỮ LIỆU ĐÃ UPLOAD — ${detailDuty.maCV} (${detailDuty.tenCV})`,
      subTitle: `${currentPeriodName} | Tài khoản: ${currentAccount?.fullName || 'TDU'} (${detailRecords.length} bản ghi)`,
      unitName: currentAccount?.departmentName || 'CÔNG TÁC KHÁC TDU',
      rows: detailRecords.map((r) => {
        const code = String(r.maCV || '').trim().toUpperCase();
        const duty = dutyMap.get(code) || detailDuty;
        const { hocKy, namHoc } = parseSemesterAndYear(r, currentPeriodName);
        const { dg1, dg2, dg3 } = getRecordExplanations(r, duty);
        const qty =
          code === 'CVHT'
            ? Number(r.soSinhVien || r.soLuong || 0)
            : Number(r.soLuong ?? r.soNgayCongTac ?? 0);
        return {
          maGV: r.maGV || '',
          hoTen: stripAcademicTitle(r.hoTen || ''),
          hocKy,
          namHoc,
          donVi: r.khoaBoMon || '',
          maCV: code,
          tenCV: duty.tenCV || r.tenCongViec || r.tenHocPhan || '',
          soLuong: qty,
          soTinChi: Number(r.soTinChi ?? 0) || 0,
          lopCVHT: r.lopCVHT,
          xepLoaiCVHT: r.xepLoaiCVHT,
          soHocKyCVHT: r.soHocKyCVHT,
          gioQC: Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0,
          dg1,
          dg2,
          dg3,
          statusLabel: r.approvalStatus === 'DA_DUYET' ? 'Đã duyệt' : 'Đã upload',
          ghiChu: r.ghiChuThongTin || r.ghiChu || '',
        };
      }),
    });
  };

  const resolveDutyForLog = (log: UploadLogEntry): JobDutyItem => {
    if (logDuty) return logDuty;
    const firstCode = String(log.maCV || '')
      .split(',')
      .map((c) => c.trim().toUpperCase())
      .find(Boolean);
    if (firstCode && dutyMap.has(firstCode)) return dutyMap.get(firstCode)!;
    const itemCode = String(log.chiTiet?.[0]?.maCV || '').trim().toUpperCase();
    if (itemCode && dutyMap.has(itemCode)) return dutyMap.get(itemCode)!;
    return (
      visibleDuties[0] ||
      jobDuties[0] || {
        id: 'fallback',
        stt: 0,
        nhomCV: 'Công tác khác',
        maCV: firstCode || 'CTK',
        tenCV: 'Công tác khác',
        donViTinh: 'Lần',
        heSoQuyDoi: 1,
        dieuKien: '1 lần',
        donViQuanLy: 'cong_tac_khac',
      }
    );
  };

  const handleExportUploadLogExcel = (log: UploadLogEntry) => {
    const targetDuty = resolveDutyForLog(log);
    if (log.chiTiet.length === 0) return;
    const periodText = log.tenDot || [log.hocKy, log.namHoc].filter(Boolean).join(' ') || currentPeriodName;
    const fallbackParsed = parseSemesterAndYear(
      { dotThanhToan: periodText } as TeachingRecord,
      currentPeriodName
    );
    const hk = log.hocKy || fallbackParsed.hocKy;
    const nh = log.namHoc || fallbackParsed.namHoc;

    exportReconcileExcel({
      duty: targetDuty,
      fileName: `DoiSoat_Luot_${log.id}_${targetDuty.maCV}_${new Date(log.thoiGian || Date.now()).toISOString().slice(0, 10)}.xlsx`,
      sheetTitle: `BẢN LƯU LƯỢT IMPORT #${log.id} — ${targetDuty.maCV} (${targetDuty.tenCV})`,
      subTitle: `${periodText} | File gốc: ${log.tenFile} | Người nộp: ${log.hoTen} · ${formatUploadTime(log.thoiGian)}`,
      unitName: log.donVi || currentAccount?.departmentName || 'CÔNG TÁC KHÁC TDU',
      periodId: log.dotId || 1,
      periodName: periodText,
      rows: log.chiTiet.map((item) => {
        const code = String(item.maCV || targetDuty.maCV || '').trim().toUpperCase();
        const duty = dutyMap.get(code) || targetDuty;
        return {
          maGV: item.maGV || '',
          hoTen: stripAcademicTitle(item.hoTen || ''),
          hocKy: hk,
          namHoc: nh,
          donVi: item.donVi || '',
          maCV: code,
          tenCV: item.tenCV || duty.tenCV || '',
          soLuong: Number(item.soLuong ?? 0) || 0,
          soTinChi: Number(item.soTinChi ?? 0) || 0,
          lopCVHT: item.lopCVHT,
          xepLoaiCVHT: item.xepLoaiCVHT,
          soHocKyCVHT: item.soHocKyCVHT,
          gioQC: Number(item.tongTietQC ?? 0) || 0,
          dg1: item.dienGiai1 || '',
          dg2: item.dienGiai2 || '',
          dg3: item.dienGiai3 || '',
          statusLabel: getLogDataStatusMeta(log).label,
          ghiChu: item.ghiChu || '',
        };
      }),
    });
  };

  const deleteUploadedRecordIds = async (
    idsToDelete: string[],
    confirmMeta: { title: string; targetName: string; message: string }
  ) => {
    if (!canDeleteUploaded || idsToDelete.length === 0 || isDeleting) return;
    const ok = await confirmDelete({
      title: confirmMeta.title,
      targetName: confirmMeta.targetName,
      targetType: detailDuty ? `Dữ liệu đã upload — ${detailDuty.tenCV}` : 'Công tác khác',
      message: confirmMeta.message,
      dangerNotice: 'Thao tác này sẽ xóa dữ liệu khỏi hệ thống và ghi nhận vào Nhật ký thay đổi.',
      confirmText: 'Xác nhận xóa',
      cancelText: 'Hủy bỏ',
    });
    if (!ok) return;

    setIsDeleting(true);
    try {
      const dbIds = idsToDelete.filter((id) => id.startsWith('other-duty-'));
      if (dbIds.length > 0) {
        const res = await fetch('/api/other-duties/delete-records', {
          method: 'POST',
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            recordIds: dbIds,
            actor_ma_gv: currentAccount?.maGV,
            actor_name: currentAccount?.fullName,
            actor_email: currentAccount?.email,
            actor_unit: currentAccount?.departmentName,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          showNotice(json.message || 'Không thể xóa dữ liệu trên MySQL.');
          return;
        }
        showNotice(json.message || `Đã xóa ${json.deleted ?? dbIds.length} bản ghi.`);
      }
      onLocalDeleteRecordIds?.(idsToDelete);
      setSelectedUploadedIds((prev) => prev.filter((id) => !idsToDelete.includes(id)));
      await onRefreshOtherDuties?.();
      await fetchUploadLogs();
      await fetchTrashItems();
    } catch {
      showNotice('Chưa kết nối được API khi xóa dữ liệu. Vui lòng thử lại.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteSelectedUploaded = () =>
    deleteUploadedRecordIds(selectedUploadedIds, {
      title: 'Xác nhận xóa dữ liệu đã chọn',
      targetName: `${selectedUploadedIds.length} dòng (${detailDuty?.maCV || ''})`,
      message: `Bạn có chắc chắn muốn xóa ${selectedUploadedIds.length} bản ghi đã chọn khỏi hệ thống không?`,
    });

  const handleDeleteSingleUploadedRow = (record: TeachingRecord) =>
    deleteUploadedRecordIds([record.id], {
      title: 'Xác nhận xóa dữ liệu',
      targetName: `${record.maGV} — ${stripAcademicTitle(record.hoTen)}`,
      message: `Bạn có chắc chắn muốn xóa dòng dữ liệu này của giảng viên ${stripAcademicTitle(record.hoTen)} khỏi hệ thống không?`,
    });

  const handleDeleteUploadLogBatch = async (log: UploadLogEntry) => {
    if (!canDeleteUploaded || log.activeCount <= 0 || isDeleting) return;
    const ok = await confirmDelete({
      title: 'Xác nhận xóa lượt upload',
      targetName: `${log.tenFile} (${log.activeCount} dòng)`,
      targetType: `Nhật ký upload mã ${log.maCV}`,
      message: `Bạn có chắc chắn muốn xóa toàn bộ ${log.activeCount} bản ghi dữ liệu thuộc lượt upload này khỏi hệ thống không?`,
      dangerNotice: 'Dòng lịch sử trong Nhật ký vẫn được giữ lại và ghi thêm dòng thu hồi để phục vụ đối soát.',
      confirmText: 'Xác nhận xóa',
      cancelText: 'Hủy bỏ',
    });
    if (!ok) return;

    setIsDeleting(true);
    try {
      const deleter = encodeURIComponent(currentAccount?.fullName || '');
      const actorCode = encodeURIComponent(currentAccount?.maGV || '');
      const actorEmail = encodeURIComponent(currentAccount?.email || '');
      const actorUnit = encodeURIComponent(currentAccount?.departmentName || '');
      const res = await fetch(
        `/api/other-duties/import-log/${log.id}?deleter=${deleter}&actor_ma_gv=${actorCode}&actor_email=${actorEmail}&actor_unit=${actorUnit}`,
        {
          method: 'DELETE',
          headers: getAuthHeaders(false),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        showNotice(json.message || 'Không thể xóa lượt upload này.');
        return;
      }
      showNotice(json.message || `Đã xóa ${json.deleted ?? 0} bản ghi thuộc lượt upload.`);
      await onRefreshOtherDuties?.();
      await fetchUploadLogs();
      await fetchTrashItems();
    } catch {
      showNotice('Chưa kết nối được API khi xóa lượt upload.');
    } finally {
      setIsDeleting(false);
    }
  };

  const executeRestoreWithConflictHandling = async (
    payloadBase: Record<string, any>
  ): Promise<{ ok: boolean; json?: any }> => {
    const res = await fetch('/api/other-duties/restore', {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: JSON.stringify({
        ...payloadBase,
        conflictStrategy: 'block',
        actor_ma_gv: currentAccount?.maGV,
        actor_name: currentAccount?.fullName,
        actor_email: currentAccount?.email,
        actor_unit: currentAccount?.departmentName,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 409 && json?.code === 'RESTORE_CONFLICT' && Array.isArray(json.conflicts)) {
      const conflicts = json.conflicts as Array<{
        maGV: string;
        hoTen: string;
        maCV: string;
        trashSoLuong: number;
        activeSoLuong: number;
        activeApproved?: boolean;
      }>;
      const preview = conflicts
        .slice(0, 3)
        .map(
          (c) =>
            `${c.maGV} (${stripAcademicTitle(c.hoTen)} · ${c.maCV}: Đang có SL ${c.activeSoLuong} ↔ Thùng rác SL ${c.trashSoLuong}${
              c.activeApproved ? ' [Đã duyệt]' : ''
            })`
        )
        .join('; ');
      const suffix = conflicts.length > 3 ? ` và ${conflicts.length - 3} dòng khác` : '';

      if ((json.approvedConflictCount || 0) > 0) {
        showNotice(
          `Không thể khôi phục đè vì có ${json.approvedConflictCount} dòng trùng đang hiệu lực đã duyệt thanh toán (DA_DUYET): ${preview}${suffix}.`
        );
        return { ok: false, json };
      }

      const replaceOk = await confirmDelete({
        title: `Phát hiện ${conflicts.length} dòng trùng khi khôi phục`,
        targetName: `${preview}${suffix}`,
        targetType: 'Cảnh báo trùng dữ liệu đang hiệu lực',
        message: `Trên hệ thống đang có ${conflicts.length} bản ghi trùng (Mã GV, Mã CV, Đơn vị) với dữ liệu sắp khôi phục. Nếu khôi phục thẳng sẽ tạo dòng trùng lặp. Bạn có muốn chuyển các dòng hiện tại vào Thùng rác rồi khôi phục bản cũ đè lên không?`,
        dangerNotice: 'Chỉ đè các dòng trùng chưa duyệt; thao tác được ghi nhận đầy đủ trong Nhật ký hệ thống.',
        confirmText: 'Khôi phục & Đè dòng trùng',
        cancelText: 'Hủy bỏ',
      });
      if (!replaceOk) return { ok: false, json };

      const retryRes = await fetch('/api/other-duties/restore', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          ...payloadBase,
          conflictStrategy: 'replace_active',
          actor_ma_gv: currentAccount?.maGV,
          actor_name: currentAccount?.fullName,
          actor_email: currentAccount?.email,
          actor_unit: currentAccount?.departmentName,
        }),
      });
      const retryJson = await retryRes.json().catch(() => ({}));
      if (!retryRes.ok || !retryJson.success) {
        showNotice(retryJson.message || 'Không thể khôi phục dữ liệu.');
        return { ok: false, json: retryJson };
      }
      return { ok: true, json: retryJson };
    }

    if (!res.ok || !json.success) {
      showNotice(json.message || 'Không thể khôi phục dữ liệu.');
      return { ok: false, json };
    }
    return { ok: true, json };
  };

  const handleRestoreFromLog = async (log: UploadLogEntry) => {
    if (!canDeleteUploaded || (log.restorableCount || 0) <= 0 || isRestoring) return;
    const ok = await confirmDelete({
      title: 'Xác nhận khôi phục dữ liệu đã xóa',
      targetName: `${log.tenFile} (${log.restorableCount} dòng)`,
      targetType: `Nhật ký mã ${log.maCV}`,
      message: `Bạn có chắc chắn muốn khôi phục ${log.restorableCount} dòng dữ liệu đã xóa này trở lại hệ thống không?`,
      dangerNotice: 'Hệ thống sẽ tự kiểm tra trùng khóa với dữ liệu đang hiệu lực trước khi khôi phục.',
      confirmText: 'Xác nhận khôi phục',
      cancelText: 'Hủy bỏ',
    });
    if (!ok) return;

    setIsRestoring(true);
    try {
      const result = await executeRestoreWithConflictHandling({ logId: log.id });
      if (!result.ok) return;
      showNotice(result.json?.message || `Đã khôi phục ${result.json?.restored ?? 0} bản ghi.`);
      await onRefreshOtherDuties?.();
      await fetchUploadLogs();
      await fetchTrashItems();
    } catch {
      showNotice('Chưa kết nối được API khi khôi phục dữ liệu.');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleRollbackLog = async (log: UploadLogEntry) => {
    if (!canDeleteUploaded || !log.canRollback || log.isRolledBack || isRestoring) return;
    const ok = await confirmDelete({
      title: `Xác nhận hoàn tác lượt #${log.id}`,
      targetName: `${log.tenFile} (${log.maCV})`,
      targetType: 'Hoàn tác thao tác Ghi đè / Điều chỉnh',
      message: `Hệ thống sẽ khôi phục lại toàn bộ dữ liệu TRƯỚC khi thực hiện lượt #${log.id} (đưa các dòng bị đè về giá trị cũ, gỡ các dòng mới thêm từ lượt này). Bạn có chắc chắn muốn hoàn tác không?`,
      dangerNotice: 'Các dòng đã duyệt thanh toán (nếu có) vẫn được giữ nguyên. Thao tác hoàn tác sẽ tạo thêm 1 dòng lịch sử Khôi phục.',
      confirmText: 'Xác nhận hoàn tác',
      cancelText: 'Hủy bỏ',
    });
    if (!ok) return;

    setIsRestoring(true);
    try {
      const res = await fetch(`/api/other-duties/rollback-log/${log.id}`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          actor_ma_gv: currentAccount?.maGV,
          actor_name: currentAccount?.fullName,
          actor_email: currentAccount?.email,
          actor_unit: currentAccount?.departmentName,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        showNotice(json.message || `Không thể hoàn tác lượt #${log.id}.`);
        return;
      }
      showNotice(json.message || `Đã hoàn tác thành công lượt #${log.id}.`);
      await onRefreshOtherDuties?.();
      await fetchUploadLogs();
      await fetchTrashItems();
    } catch {
      showNotice('Chưa kết nối được API khi hoàn tác dữ liệu.');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleRestoreTrashRecords = async (idsToRestore: number[]) => {
    if (!canDeleteUploaded || idsToRestore.length === 0 || isRestoring) return;
    const ok = await confirmDelete({
      title: 'Xác nhận khôi phục dữ liệu từ Thùng rác',
      targetName: `${idsToRestore.length} bản ghi đã chọn`,
      targetType: 'Thùng rác Công tác khác',
      message: `Bạn có chắc chắn muốn khôi phục ${idsToRestore.length} bản ghi này trở lại bảng dữ liệu đang hiệu lực không?`,
      dangerNotice: 'Hệ thống sẽ tự kiểm tra trùng khóa trước khi khôi phục để tránh phát sinh dòng trùng.',
      confirmText: 'Xác nhận khôi phục',
      cancelText: 'Hủy bỏ',
    });
    if (!ok) return;

    setIsRestoring(true);
    try {
      const result = await executeRestoreWithConflictHandling({ recordIds: idsToRestore });
      if (!result.ok) return;
      showNotice(result.json?.message || `Đã khôi phục ${result.json?.restored ?? 0} bản ghi.`);
      setSelectedTrashIds((prev) => prev.filter((id) => !idsToRestore.includes(id)));
      await onRefreshOtherDuties?.();
      await fetchUploadLogs();
      await fetchTrashItems();
    } catch {
      showNotice('Chưa kết nối được API khi khôi phục dữ liệu.');
    } finally {
      setIsRestoring(false);
    }
  };

  const handlePurgeTrashRecords = async (idsToPurge: number[]) => {
    if (!scope.isSuperAdmin || idsToPurge.length === 0 || isDeleting) return;
    const ok = await confirmDelete({
      title: 'Xác nhận lưu trữ & dọn khỏi Thùng rác',
      targetName: `${idsToPurge.length} bản ghi trong Thùng rác`,
      targetType: 'Lưu trữ lạnh Archive (Super Admin)',
      message: `Bạn có chắc chắn muốn chuyển ${idsToPurge.length} bản ghi này sang Kho lưu trữ lạnh (Archive) và dọn khỏi Thùng rác đang hiển thị không?`,
      dangerNotice: 'Bản sao lưu trữ vẫn được giữ trong bảng Archive & ghi Nhật ký. Hệ thống tự chặn nếu kỳ thanh toán đã khóa hoặc bản ghi từng được duyệt (DA_DUYET).',
      confirmText: 'Lưu trữ & Dọn Thùng rác',
      cancelText: 'Hủy bỏ',
    });
    if (!ok) return;

    setIsDeleting(true);
    try {
      const res = await fetch('/api/other-duties/purge-trash', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          recordIds: idsToPurge,
          actor_ma_gv: currentAccount?.maGV,
          actor_name: currentAccount?.fullName,
          actor_email: currentAccount?.email,
          actor_unit: currentAccount?.departmentName,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        showNotice(json.message || 'Không thể lưu trữ & dọn Thùng rác.');
        return;
      }
      showNotice(json.message || `Đã lưu trữ & dọn ${json.purged ?? 0} bản ghi.`);
      setSelectedTrashIds((prev) => prev.filter((id) => !idsToPurge.includes(id)));
      await fetchUploadLogs();
      await fetchTrashItems();
    } catch {
      showNotice('Chưa kết nối được API khi dọn Thùng rác.');
    } finally {
      setIsDeleting(false);
    }
  };

  const dutyLogs = useMemo(() => {
    if (!logDuty) return [];
    const targetCode = String(logDuty.maCV || '').trim().toUpperCase();
    const q = logSearchQuery.trim().toLowerCase();
    const qNorm = normalizeOrgString(q);
    return accountScopedLogs.filter((l) => {
      const matchesCode = String(l.maCV || '')
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .includes(targetCode);
      if (!matchesCode) return false;
      if (!matchesLogActionFilter(l, logActionFilter)) return false;
      if (!q) return true;
      const hayRaw = `${l.id} #${l.id} ${l.tenFile || ''} ${l.hoTen || ''} ${l.email || ''} ${l.donVi || ''} ${l.maGV || ''} ${l.noiDung || ''} ${l.tenDot || ''} ${l.hocKy || ''} ${l.namHoc || ''}`.toLowerCase();
      const hayNorm = normalizeOrgString(hayRaw);
      return hayRaw.includes(q) || Boolean(qNorm && hayNorm.includes(qNorm));
    });
  }, [logDuty, accountScopedLogs, logSearchQuery, logActionFilter]);

  const filteredLogDetailItems = useMemo(() => {
    if (!selectedLogEntry) return [];
    const q = logDetailSearch.trim().toLowerCase();
    if (!q) return selectedLogEntry.chiTiet;
    const qNorm = normalizeOrgString(q);
    return selectedLogEntry.chiTiet.filter((row) => {
      const hayRaw = `${row.maGV || ''} ${row.hoTen || ''} ${row.donVi || ''} ${row.lopCVHT || ''} ${row.ghiChu || ''}`.toLowerCase();
      const hayNorm = normalizeOrgString(hayRaw);
      return hayRaw.includes(q) || Boolean(qNorm && hayNorm.includes(qNorm));
    });
  }, [selectedLogEntry, logDetailSearch]);

  const filteredLogChangeItems = useMemo(() => {
    if (!selectedLogEntry || !Array.isArray(selectedLogEntry.thayDoi)) return [];
    const q = logDetailSearch.trim().toLowerCase();
    if (!q) return selectedLogEntry.thayDoi;
    const qNorm = normalizeOrgString(q);
    return selectedLogEntry.thayDoi.filter((item) => {
      const fieldsTxt = item.fields.map((f) => `${f.label} ${f.before} ${f.after}`).join(' ');
      const hayRaw = `${item.maGV || ''} ${item.hoTen || ''} ${item.donVi || ''} ${fieldsTxt}`.toLowerCase();
      const hayNorm = normalizeOrgString(hayRaw);
      return hayRaw.includes(q) || Boolean(qNorm && hayNorm.includes(qNorm));
    });
  }, [selectedLogEntry, logDetailSearch]);

  const getLogActionMeta = (log: UploadLogEntry) => {
    switch (log.loaiHanhDong) {
      case 'REIMPORT_UPDATE':
        return {
          label: 'Import điều chỉnh',
          badgeCls: 'bg-blue-50 text-blue-700 border-blue-200',
        };
      case 'EDIT_ROW':
        return {
          label: 'Điều chỉnh dòng',
          badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
        };
      case 'DELETE_ROWS':
      case 'DELETE_LOG':
        return {
          label: 'Xóa dữ liệu',
          badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      case 'RESTORE':
        return {
          label: 'Khôi phục',
          badgeCls: 'bg-teal-50 text-teal-800 border-teal-200',
        };
      default:
        return {
          label: 'Upload file',
          badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
    }
  };

  const formatUploadTime = (raw: string) => {
    if (!raw) return '—';
    const dt = new Date(raw);
    if (isNaN(dt.getTime())) return raw;
    return dt.toLocaleString('vi-VN');
  };

  const formatUploadTimeParts = (raw: string) => {
    if (!raw) return { dateStr: '—', timeStr: '' };
    const dt = new Date(raw);
    if (isNaN(dt.getTime())) return { dateStr: raw, timeStr: '' };
    return {
      dateStr: dt.toLocaleDateString('vi-VN'),
      timeStr: dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };
  };

  /** Bảng nhật ký chung với đầy đủ cột tách bạch cho cả Nhật ký hệ thống và Nhật ký trong Mẫu import. */
  const renderAuditLogTable = ({
    logs,
    loading,
    emptyText,
    loadingText,
    stickyBgClass = 'bg-slate-50',
  }: {
    logs: UploadLogEntry[];
    loading: boolean;
    emptyText: string;
    loadingText: string;
    stickyBgClass?: string;
  }) => {
    const colCount = 16;
    return (
      <table className="w-full border-collapse text-left text-[12.5px]">
        <thead className={`sticky top-0 z-10 ${stickyBgClass} border-b border-slate-200 text-slate-700 font-bold text-[12px] uppercase tracking-wide`}>
          <tr>
            <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-12 whitespace-nowrap">STT</th>
            <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-20 whitespace-nowrap">Mã lượt</th>
            <th className="py-2.5 px-3 text-center border-r border-slate-200 w-28 whitespace-nowrap">Thời gian</th>
            <th className="py-2.5 px-3 text-center border-r border-slate-200 w-28 whitespace-nowrap">Mã người TH</th>
            <th className="py-2.5 px-3 border-r border-slate-200 min-w-[165px] whitespace-nowrap">Họ tên người TH</th>
            <th className="py-2.5 px-3 border-r border-slate-200 min-w-[165px] whitespace-nowrap">Đơn vị TH</th>
            <th className="py-2.5 px-3 text-center border-r border-slate-200 w-36 whitespace-nowrap">Loại thao tác</th>
            <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-24 whitespace-nowrap">Mã CV</th>
            <th className="py-2.5 px-3 border-r border-slate-200 min-w-[145px] whitespace-nowrap">Học kỳ / Đợt</th>
            <th className="py-2.5 px-3 border-r border-slate-200 min-w-[180px] whitespace-nowrap">Tên file / Nguồn</th>
            <th className="py-2.5 px-3 border-r border-slate-200 min-w-[240px] whitespace-nowrap">Nội dung ghi nhận</th>
            <th className="py-2.5 px-3 border-r border-slate-200 min-w-[165px] whitespace-nowrap">Biến động</th>
            <th className="py-2.5 px-3 text-right border-r border-slate-200 w-24 whitespace-nowrap">Số dòng</th>
            <th className="py-2.5 px-3 text-right border-r border-slate-200 w-28 whitespace-nowrap">Tổng giờ QC</th>
            <th className="py-2.5 px-3 text-center border-r border-slate-200 min-w-[165px] whitespace-nowrap">Trạng thái dữ liệu</th>
            <th className="py-2.5 px-3 text-center min-w-[300px] whitespace-nowrap">Thao tác &amp; Đối soát</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading && logs.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="py-12 text-center text-slate-500">
                {loadingText}
              </td>
            </tr>
          ) : logs.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="py-12 text-center text-slate-500">
                {emptyText}
              </td>
            </tr>
          ) : (
            logs.map((log, idx) => {
              const actionMeta = getLogActionMeta(log);
              const statusMeta = getLogDataStatusMeta(log);
              const diffSummary = getLogChangeSummary(log);
              const { dateStr, timeStr } = formatUploadTimeParts(log.thoiGian);
              const hasChanges = diffSummary.total > 0;
              const isAdjustmentRow =
                log.loaiHanhDong === 'EDIT_ROW' ||
                log.loaiHanhDong === 'DELETE_ROWS' ||
                log.loaiHanhDong === 'DELETE_LOG' ||
                log.loaiHanhDong === 'RESTORE';
              const semesterLabel = [log.hocKy, log.namHoc].filter(Boolean).join(' · ');
              const rowCountDisplay = log.soDong || log.chiTiet.length || 0;

              return (
                <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-2.5 text-center font-mono text-slate-500 border-r border-slate-100 tabular-nums align-top">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-2.5 text-center border-r border-slate-100 whitespace-nowrap align-top">
                    <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11.5px] font-bold text-slate-700">
                      #{log.id}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-[12px] text-slate-700 border-r border-slate-100 whitespace-nowrap tabular-nums align-top">
                    <div className="font-medium text-slate-800">{dateStr}</div>
                    {timeStr && <div className="text-[11px] text-slate-500">{timeStr}</div>}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono border-r border-slate-100 whitespace-nowrap align-top">
                    <span className="keep-btn-text font-semibold text-slate-800">{log.maGV || '—'}</span>
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-100 whitespace-nowrap align-top">
                    <div className="font-medium text-slate-900">{stripAcademicTitle(log.hoTen || '') || '—'}</div>
                    {log.email && <div className="text-[11px] text-slate-500">{log.email}</div>}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 border-r border-slate-100 whitespace-nowrap align-top">
                    {log.donVi || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center border-r border-slate-100 whitespace-nowrap align-top">
                    <span
                      className={`keep-btn-text inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${actionMeta.badgeCls}`}
                    >
                      {actionMeta.label}
                    </span>
                  </td>
                  <td className="py-2.5 px-2.5 text-center border-r border-slate-100 whitespace-nowrap align-top">
                    <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11.5px] font-bold text-slate-800">
                      {log.maCV || '—'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-100 whitespace-nowrap align-top">
                    {semesterLabel ? (
                      <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium">
                        {semesterLabel}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                    {log.tenDot && log.tenDot !== semesterLabel && (
                      <div className="text-[11px] text-slate-500 mt-0.5">{log.tenDot}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-100 max-w-[240px] align-top">
                    <span
                      className="keep-btn-text block truncate font-mono text-[11.5px] text-slate-700"
                      title={log.tenFile || '—'}
                    >
                      {log.tenFile || '—'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-800 border-r border-slate-100 max-w-[330px] align-top">
                    <div className="leading-snug">{log.noiDung || '—'}</div>
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-100 align-top whitespace-nowrap">
                    {hasChanges ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-1 flex-wrap">
                          {diffSummary.added > 0 && (
                            <span className="keep-btn-text inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                              +{diffSummary.added} thêm
                            </span>
                          )}
                          {diffSummary.updated > 0 && (
                            <span className="keep-btn-text inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                              ~{diffSummary.updated} sửa
                            </span>
                          )}
                          {diffSummary.deleted > 0 && (
                            <span className="keep-btn-text inline-flex items-center px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                              -{diffSummary.deleted} xóa
                            </span>
                          )}
                        </div>
                        {diffSummary.previewCodes.length > 0 && (
                          <div className="text-[11px] font-mono text-slate-500">
                            {diffSummary.previewCodes.join(', ')}
                            {diffSummary.extraCount > 0 ? ` +${diffSummary.extraCount} GV` : ''}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono border-r border-slate-100 whitespace-nowrap tabular-nums align-top">
                    <span className="keep-btn-text font-semibold text-slate-800">
                      {rowCountDisplay.toLocaleString('vi-VN')}
                    </span>{' '}
                    <span className="text-[11px] text-slate-500">dòng</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold border-r border-slate-100 whitespace-nowrap tabular-nums align-top">
                    <span className="keep-btn-text font-semibold text-[#005325]">
                      {Number(log.tongGioQC || 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center border-r border-slate-100 whitespace-nowrap align-top">
                    <span
                      className={`keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${statusMeta.badgeCls}`}
                    >
                      {statusMeta.label}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center whitespace-nowrap align-top">
                    <div className="inline-flex items-center justify-center gap-1.5 flex-wrap">
                      {canDeleteUploaded && canRollbackLogs && log.canRollback && !log.isRolledBack && (
                        <button
                          type="button"
                          disabled={isRestoring}
                          onClick={() => handleRollbackLog(log)}
                          className="keep-btn inline-flex items-center justify-center gap-1 h-[28px] px-2.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[12px] font-semibold cursor-pointer transition-colors disabled:opacity-50"
                          title="Hoàn tác lượt ghi đè/điều chỉnh này về trạng thái Trước đó"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-indigo-700" />
                          <span className="keep-btn-text">Hoàn tác</span>
                        </button>
                      )}
                      {canDeleteUploaded && canRestoreTrashPerm && (log.restorableCount || 0) > 0 && (
                        <button
                          type="button"
                          disabled={isRestoring}
                          onClick={() => handleRestoreFromLog(log)}
                          className="keep-btn inline-flex items-center justify-center gap-1 h-[28px] px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#005325] border border-emerald-200 text-[12px] font-semibold cursor-pointer transition-colors disabled:opacity-50"
                          title="Khôi phục lại các bản ghi đã xóa thuộc lượt này"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span className="keep-btn-text">Khôi phục ({log.restorableCount})</span>
                        </button>
                      )}
                      {hasChanges && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!logDuty) setLogDuty(resolveDutyForLog(log));
                            setLogDetailSearch('');
                            setLogDetailTab('changes');
                            setSelectedLogEntry(log);
                          }}
                          className="keep-btn inline-flex items-center justify-center gap-1 h-[28px] px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[12px] font-semibold cursor-pointer transition-colors"
                          title="Xem chi tiết chỗ đã thay đổi (Trước → Sau)"
                        >
                          <GitCompare className="w-3.5 h-3.5 text-amber-700" />
                          <span className="keep-btn-text">Chỗ thay đổi ({diffSummary.total})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!logDuty) setLogDuty(resolveDutyForLog(log));
                          setLogDetailSearch('');
                          setLogDetailTab(hasChanges && isAdjustmentRow ? 'changes' : 'data');
                          setSelectedLogEntry(log);
                        }}
                        className="keep-btn inline-flex items-center justify-center gap-1.5 h-[28px] px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[12px] font-medium cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span className="keep-btn-text">Xem ({log.chiTiet.length || log.soDong})</span>
                      </button>
                      {log.chiTiet.length > 0 && !isAdjustmentRow && (
                        <button
                          type="button"
                          onClick={() => handleExportUploadLogExcel(log)}
                          className="keep-btn inline-flex items-center justify-center gap-1 h-[28px] px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-[12px] font-medium cursor-pointer transition-colors"
                          title="Tải file Excel lượt upload này để đối soát hoặc import lại"
                        >
                          <FileDown className="w-3.5 h-3.5 text-slate-600" />
                          <span className="keep-btn-text">Xuất Excel</span>
                        </button>
                      )}
                      {canDeleteUploaded && canDutyAction(String(log.maCV || '').split(',')[0], 'delete') && log.activeCount > 0 && !isAdjustmentRow && (
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDeleteUploadLogBatch(log)}
                          className="keep-btn inline-flex items-center justify-center gap-1 h-[28px] px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[12px] font-semibold cursor-pointer transition-colors disabled:opacity-50"
                          title="Xóa toàn bộ dữ liệu đã upload của lượt này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span className="keep-btn-text">Xóa lượt này</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    );
  };

  const uploadLogModal = logDuty && (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={() => {
        setLogDuty(null);
        setSelectedLogEntry(null);
        setLogSearchQuery('');
        setLogActionFilter('ALL');
        setLogDetailSearch('');
      }}
    >
      <div
        className="bg-white w-full max-w-[96vw] xl:max-w-[1440px] max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {selectedLogEntry && (
              <button
                type="button"
                onClick={() => {
                  setSelectedLogEntry(null);
                  setLogDetailSearch('');
                }}
                className="h-[30px] px-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại nhật ký</span>
              </button>
            )}
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-slate-900 truncate">
                {selectedLogEntry
                  ? `Chi tiết lượt #${selectedLogEntry.id}: ${selectedLogEntry.tenFile}`
                  : `Nhật ký upload & điều chỉnh: ${logDuty.maCV} — ${logDuty.tenCV} (${dutyLogs.length} dòng)`}
              </h3>
              {selectedLogEntry && (
                <p className="text-[12px] text-slate-500 mt-0.5 truncate">
                  Người thực hiện: <span className="font-semibold text-slate-700">{selectedLogEntry.hoTen}</span> (Mã: <span className="font-mono font-semibold text-slate-700">{selectedLogEntry.maGV}</span>) · {formatUploadTime(selectedLogEntry.thoiGian)}
                  {selectedLogEntry.tenDot ? ` · ${selectedLogEntry.tenDot}` : ''}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {selectedLogEntry ? (
              <>
                {selectedLogEntry.thayDoi && selectedLogEntry.thayDoi.length > 0 && (
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 border border-slate-300 text-[12px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setLogDetailTab('changes')}
                      className={`h-[26px] px-2.5 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        logDetailTab === 'changes'
                          ? 'bg-white text-amber-800 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      <span>Chỗ thay đổi ({selectedLogEntry.thayDoi.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogDetailTab('data')}
                      className={`h-[26px] px-2.5 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        logDetailTab === 'data'
                          ? 'bg-white text-[#005325] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Dữ liệu ({selectedLogEntry.chiTiet.length})</span>
                    </button>
                  </div>
                )}
                <input
                  type="search"
                  value={logDetailSearch}
                  onChange={(e) => setLogDetailSearch(e.target.value)}
                  placeholder="Tìm Mã GV, Tên GV, Nội dung..."
                  className="h-[32px] px-2.5 rounded-lg border border-slate-300 bg-white text-[12px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#005325] w-48"
                />
                {selectedLogEntry.chiTiet.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleExportUploadLogExcel(selectedLogEntry)}
                    className="h-[32px] px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 hover:border-blue-300 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    title="Xuất file Excel của lượt này (đủ 2 sheet: Mẫu Import lại & Đối soát giờ QC)"
                  >
                    <FileDown className="w-3.5 h-3.5 text-blue-600" />
                    <span>Xuất Excel đối soát</span>
                  </button>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={logActionFilter}
                  onChange={(e) => setLogActionFilter(e.target.value as typeof logActionFilter)}
                  className="h-[32px] px-2.5 rounded-lg border border-slate-300 bg-white text-[12px] text-slate-800 focus:outline-none focus:border-[#005325] cursor-pointer"
                  aria-label="Lọc theo loại thao tác"
                >
                  <option value="ALL">Tất cả thao tác</option>
                  <option value="UPLOAD">Upload file mới</option>
                  <option value="REIMPORT_UPDATE">Import điều chỉnh</option>
                  <option value="EDIT_ROW">Điều chỉnh dòng</option>
                  <option value="DELETE">Xóa dữ liệu</option>
                  <option value="RESTORE">Khôi phục</option>
                </select>
                <input
                  type="search"
                  value={logSearchQuery}
                  onChange={(e) => setLogSearchQuery(e.target.value)}
                  placeholder="Tìm lượt #ID, tên file, người TH, đơn vị..."
                  className="h-[32px] px-2.5 rounded-lg border border-slate-300 bg-white text-[12px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#005325] w-64"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setLogDuty(null);
                setSelectedLogEntry(null);
                setLogSearchQuery('');
                setLogActionFilter('ALL');
                setLogDetailSearch('');
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 cursor-pointer"
              title="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          {selectedLogEntry ? (
            logDetailTab === 'changes' && selectedLogEntry.thayDoi && selectedLogEntry.thayDoi.length > 0 ? (
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[12px]">
                  <tr>
                    <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-12">STT</th>
                    <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-28">Loại</th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-200 w-28">Mã GV</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 min-w-[150px]">Tên GV</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 min-w-[150px]">Đơn vị</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 min-w-[130px]">Trường thay đổi</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 min-w-[160px]">Giá trị cũ (Trước)</th>
                    <th className="py-2.5 px-3 min-w-[160px]">Giá trị mới (Sau)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredLogChangeItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        Không tìm thấy dòng thay đổi phù hợp.
                      </td>
                    </tr>
                  ) : (
                    filteredLogChangeItems.map((item, idx) => {
                      const fields = item.fields.length > 0 ? item.fields : [{ label: 'Thay đổi', before: '—', after: '—' }];
                      const actionBadge =
                        item.action === 'added' ? (
                          <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                            Thêm mới
                          </span>
                        ) : item.action === 'deleted' ? (
                          <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                            Đã xóa
                          </span>
                        ) : (
                          <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                            Sửa đổi
                          </span>
                        );

                      return fields.map((f, fIdx) => (
                        <tr key={`${idx}-${fIdx}`} className="hover:bg-slate-50/80">
                          {fIdx === 0 && (
                            <>
                              <td
                                rowSpan={fields.length}
                                className="py-2 px-2.5 text-center font-mono text-slate-500 border-r border-slate-100 align-top tabular-nums"
                              >
                                {idx + 1}
                              </td>
                              <td
                                rowSpan={fields.length}
                                className="py-2 px-2.5 text-center border-r border-slate-100 align-top whitespace-nowrap"
                              >
                                {actionBadge}
                              </td>
                              <td
                                rowSpan={fields.length}
                                className="py-2 px-3 text-center font-mono font-semibold border-r border-slate-100 align-top whitespace-nowrap"
                              >
                                {item.maGV || '—'}
                              </td>
                              <td
                                rowSpan={fields.length}
                                className="py-2 px-3 font-medium border-r border-slate-100 align-top whitespace-nowrap"
                              >
                                {stripAcademicTitle(item.hoTen || '') || '—'}
                              </td>
                              <td
                                rowSpan={fields.length}
                                className="py-2 px-3 border-r border-slate-100 align-top whitespace-nowrap"
                              >
                                {item.donVi || '—'}
                              </td>
                            </>
                          )}
                          <td className="py-1.5 px-3 font-semibold text-slate-700 border-r border-slate-100 whitespace-nowrap">
                            {f.label}
                          </td>
                          <td className="py-1.5 px-3 text-rose-700 bg-rose-50/40 border-r border-slate-100">
                            <span className={item.action === 'updated' ? 'line-through decoration-rose-400/80' : ''}>
                              {f.before}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 font-semibold text-emerald-800 bg-emerald-50/40">
                            {f.after}
                          </td>
                        </tr>
                      ));
                    })
                  )}
                </tbody>
              </table>
            ) : (
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[12px]">
                <tr>
                  <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-12">STT</th>
                  <th className="py-2.5 px-3 text-center border-r border-slate-200">Mã GV</th>
                  <th className="py-2.5 px-3 border-r border-slate-200 min-w-[160px]">Tên GV</th>
                  <th className="py-2.5 px-3 border-r border-slate-200 min-w-[160px]">Đơn vị</th>
                  <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Mã CV</th>
                  <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Số lượng</th>
                  <th className="py-2.5 px-2.5 text-right border-r border-slate-200">Giờ QC</th>
                  <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 1</th>
                  <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 2</th>
                  <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 3</th>
                  <th className="py-2.5 px-3">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogDetailItems.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-500">
                      {selectedLogEntry.chiTiet.length === 0
                        ? 'Không có dữ liệu chi tiết cho lượt upload này.'
                        : 'Không tìm thấy giảng viên/dòng phù hợp trong lượt upload này.'}
                    </td>
                  </tr>
                ) : (
                  filteredLogDetailItems.map((row, idx) => (
                    <tr key={idx} className="hover:bg-blue-50/40">
                      <td className="py-2 px-2.5 text-center font-mono text-slate-500 border-r border-slate-100 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-semibold border-r border-slate-100 whitespace-nowrap">
                        {row.maGV || '—'}
                      </td>
                      <td className="py-2 px-3 font-medium border-r border-slate-100 whitespace-nowrap">
                        {stripAcademicTitle(row.hoTen || '') || '—'}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">
                        {row.donVi || '—'}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono border-r border-slate-100 whitespace-nowrap">
                        {row.maCV || logDuty.maCV}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono font-semibold border-r border-slate-100 tabular-nums">
                        {Number(row.soLuong ?? 0).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-semibold border-r border-slate-100 tabular-nums">
                        <span className="keep-btn-text font-semibold text-[#005325]">
                          {Number(row.tongTietQC ?? 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{row.dienGiai1 || '—'}</td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{row.dienGiai2 || '—'}</td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{row.dienGiai3 || '—'}</td>
                      <td className="py-2 px-3 whitespace-nowrap">{row.ghiChu || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
              {filteredLogDetailItems.length > 0 && (
                <tfoot className="sticky bottom-0 z-10 bg-slate-50 border-t-2 border-slate-200 text-[12px] font-bold text-slate-800">
                  <tr>
                    <td colSpan={5} className="py-2.5 px-3 text-left border-r border-slate-200">
                      TỔNG CỘNG ({filteredLogDetailItems.length} dòng)
                    </td>
                    <td className="py-2.5 px-2.5 text-center font-mono border-r border-slate-200 tabular-nums">
                      {filteredLogDetailItems
                        .reduce((s, r) => s + (Number(r.soLuong ?? 0) || 0), 0)
                        .toLocaleString('vi-VN')}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-[#005325] border-r border-slate-200 tabular-nums">
                      {filteredLogDetailItems
                        .reduce((s, r) => s + (Number(r.tongTietQC ?? 0) || 0), 0)
                        .toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                    </td>
                    <td colSpan={4} className="py-2.5 px-3" />
                  </tr>
                </tfoot>
              )}
            </table>
            )
          ) : (
            renderAuditLogTable({
              logs: dutyLogs,
              loading: isLoadingLogs,
              loadingText: 'Đang tải nhật ký upload...',
              emptyText: `Chưa có nhật ký upload hoặc điều chỉnh nào phù hợp cho biểu mẫu ${logDuty.maCV}.`,
              stickyBgClass: 'bg-slate-100',
            })
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setLogDuty(null);
              setSelectedLogEntry(null);
              setLogSearchQuery('');
              setLogDetailSearch('');
            }}
            className="h-[34px] px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[12.5px] font-semibold cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );

  const detailRecords = useMemo(() => {
    const sourceList = detailSource === 'mau_import' ? accountScopedRecords : scopedRecords;
    if (detailDuty) {
      const targetCode = String(detailDuty.maCV || '').trim().toUpperCase();
      return sourceList.filter(
        (r) => String(r.maCV || '').trim().toUpperCase() === targetCode
      );
    }
    if (detailUnitName) {
      return sourceList.filter((r) => {
        const matched = resolveFacultyForRecord(r.khoaBoMon || '');
        const uName = matched?.name || (r.khoaBoMon || '').trim() || 'Đơn vị khác';
        return uName === detailUnitName;
      });
    }
    return [];
  }, [detailDuty, detailUnitName, detailSource, accountScopedRecords, scopedRecords, resolveFacultyForRecord]);

  const closeDetailModal = () => {
    setDetailDuty(null);
    setDetailUnitName(null);
  };

  const detailModal = (detailDuty || detailUnitName) && (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={closeDetailModal}
    >
      <div
        className="bg-white w-full max-w-6xl max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold text-slate-900 truncate">
              {detailDuty
                ? detailSource === 'mau_import'
                  ? `Dữ liệu đã upload: ${detailDuty.maCV} — ${detailDuty.tenCV} (${detailRecords.length} bản ghi)`
                  : `Chi tiết kê khai: ${detailDuty.maCV} — ${detailDuty.tenCV} (${detailRecords.length} bản ghi)`
                : `Chi tiết phát sinh: ${detailUnitName} (${detailRecords.length} bản ghi)`}
            </h3>
            {detailSource === 'mau_import' && currentAccount && (
              <p className="text-[12px] text-slate-500 mt-0.5 truncate">
                Tài khoản: <span className="font-semibold text-slate-700">{currentAccount.fullName}</span> ({currentAccount.departmentName})
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={closeDetailModal}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 cursor-pointer"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[12px]">
              <tr>
                <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-12">STT</th>
                <th className="py-2.5 px-3 text-center border-r border-slate-200">MGV</th>
                <th className="py-2.5 px-3 border-r border-slate-200 min-w-[160px]">Tên GV</th>
                <th className="py-2.5 px-2.5 text-center border-r border-slate-200">HK</th>
                <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Năm học</th>
                <th className="py-2.5 px-3 border-r border-slate-200 min-w-[170px]">Đơn vị</th>
                <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Mã CV</th>
                <th className="py-2.5 px-3 border-r border-slate-200 min-w-[180px]">Tên CV</th>
                <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Số lượng</th>
                <th className="py-2.5 px-3 text-right border-r border-slate-200">Giờ QC</th>
                <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 1</th>
                <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 2</th>
                <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 3</th>
                <th className="py-2.5 px-3">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {detailRecords.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-slate-500">
                    {detailDuty
                      ? detailSource === 'mau_import'
                        ? `Tài khoản hiện tại chưa có dữ liệu đã upload cho mã ${detailDuty.maCV}.`
                        : `Chưa có bản ghi nào được nhập cho mã ${detailDuty.maCV}.`
                      : `Chưa có bản ghi nào cho đơn vị ${detailUnitName}.`}
                  </td>
                </tr>
              ) : (
                detailRecords.map((r, idx) => {
                  const code = String(r.maCV || '').trim().toUpperCase();
                  const duty = dutyMap.get(code) || detailDuty || undefined;
                  const { hocKy, namHoc } = parseSemesterAndYear(r, currentPeriodName);
                  const { dg1, dg2, dg3 } = getRecordExplanations(r, duty);
                  const qty =
                    code === 'CVHT'
                      ? Number(r.soSinhVien || r.soLuong || 0)
                      : Number(r.soLuong ?? r.soNgayCongTac ?? 0);
                  const rowHours = Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0;

                  return (
                    <tr key={r.id} className="hover:bg-blue-50/40">
                      <td className="py-2 px-2.5 text-center font-mono text-slate-500 border-r border-slate-100 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-semibold border-r border-slate-100 whitespace-nowrap">
                        {r.maGV}
                      </td>
                      <td className="py-2 px-3 font-medium border-r border-slate-100 whitespace-nowrap">
                        {stripAcademicTitle(r.hoTen)}
                      </td>
                      <td className="py-2 px-2.5 text-center border-r border-slate-100 whitespace-nowrap">
                        {hocKy}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono border-r border-slate-100 whitespace-nowrap tabular-nums">
                        {namHoc}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">
                        {r.khoaBoMon || '—'}
                      </td>
                      <td className="py-2 px-2.5 text-center border-r border-slate-100 whitespace-nowrap">
                        {code || '—'}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">
                        {duty?.tenCV || r.tenCongViec || r.tenHocPhan}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono font-semibold border-r border-slate-100 tabular-nums">
                        {qty.toLocaleString('vi-VN')}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold border-r border-slate-100 whitespace-nowrap tabular-nums">
                        <span className="keep-btn-text font-semibold text-[#005325]">
                          {rowHours.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{dg1}</td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{dg2}</td>
                      <td className="py-2 px-3 font-mono border-r border-slate-100 whitespace-nowrap">{dg3}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {r.ghiChuThongTin || r.ghiChu || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {detailRecords.length > 0 && (
              <tfoot className="sticky bottom-0 z-10 bg-slate-50 border-t-2 border-slate-200 text-[12px] font-bold text-slate-800">
                <tr>
                  <td colSpan={8} className="py-2.5 px-4 text-left border-r border-slate-200">
                    TỔNG CỘNG ({detailRecords.length} dòng)
                  </td>
                  <td className="py-2.5 px-2.5 text-center font-mono border-r border-slate-200 tabular-nums">
                    {detailRecords
                      .reduce((s, r) => {
                        const c = String(r.maCV || '').trim().toUpperCase();
                        return s + (c === 'CVHT' ? Number(r.soSinhVien || r.soLuong || 0) : Number(r.soLuong ?? r.soNgayCongTac ?? 0));
                      }, 0)
                      .toLocaleString('vi-VN')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-[#005325] border-r border-slate-200 tabular-nums">
                    {detailRecords
                      .reduce((s, r) => s + (Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0), 0)
                      .toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                  </td>
                  <td colSpan={4} className="py-2.5 px-3" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={closeDetailModal}
            className="h-[34px] px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[12.5px] font-semibold cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );

  // =========================================================
  // CHẾ ĐỘ 2: MẪU IMPORT (STT, Mã CV, Tên biểu mẫu, Trạng thái, Thao tác)
  // =========================================================
  if (mode === 'mau_import') {
    if (detailDuty && detailSource === 'mau_import') {
      const selectableIds = detailRecords
        .filter((r) => r.approvalStatus !== 'DA_DUYET')
        .map((r) => r.id);
      const allSelectableChecked =
        selectableIds.length > 0 && selectableIds.every((id) => selectedUploadedIds.includes(id));

      return (
        <div className="flex-1 min-w-0 min-h-0 bg-slate-50/50 overflow-y-auto p-4 sm:p-6">
          <div className="space-y-4">
            {/* Thanh tiêu đề trang dữ liệu đã upload */}
            <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setDetailDuty(null);
      setDetailUnitName(null);
                    setSelectedUploadedIds([]);
                  }}
                  className="h-[34px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại</span>
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[12px] font-bold text-slate-800">
                      {detailDuty.maCV}
                    </span>
                    <h2 className="text-[15.5px] font-bold text-slate-900 truncate">
                      Dữ liệu đã upload — {detailDuty.tenCV}
                    </h2>
                    <span className="text-[11.5px] font-mono px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 tabular-nums">
                      {detailRecords.length} bản ghi
                    </span>
                  </div>
                  {currentAccount && (
                    <div className="text-[12px] text-slate-500 mt-0.5 truncate">
                      Tài khoản: <span className="font-semibold text-slate-700">{currentAccount.fullName}</span> ({currentAccount.departmentName})
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                {canDeleteUploaded && selectedUploadedIds.length > 0 && (
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleDeleteSelectedUploaded}
                    className="h-[32px] px-3 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 hover:border-rose-300 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isDeleting ? 'Đang xóa...' : `Xóa đã chọn (${selectedUploadedIds.length})`}</span>
                  </button>
                )}
                {detailRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportUploadedDetailExcel}
                    className="h-[32px] px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 hover:border-blue-300 text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    title="Xuất dữ liệu đã upload ra Excel để đối soát hoặc chỉnh sửa"
                  >
                    <FileDown className="w-3.5 h-3.5 text-blue-600" />
                    <span>Xuất dữ liệu</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={exportingCode === detailDuty.maCV}
                  onClick={() => handleExportRowTemplate(detailDuty)}
                  className="h-[32px] px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 hover:border-amber-300 text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5 text-amber-600" />
                  <span>{exportingCode === detailDuty.maCV ? 'Đang tải...' : 'Tải mẫu'}</span>
                </button>
                <button
                  type="button"
                  disabled={isPeriodLocked}
                  onClick={() => onOpenImportForDuty(detailDuty)}
                  className="h-[32px] px-3.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#005325] border border-emerald-200 hover:border-emerald-300 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  title={isPeriodLocked ? 'Kỳ thanh toán đã khóa' : `Import Excel cho ${detailDuty.tenCV}`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import</span>
                </button>
              </div>
            </div>

            {actionNotice && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#005325] text-[12.5px] font-medium flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{actionNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActionNotice(null)}
                  className="text-emerald-700 hover:text-emerald-900 font-bold cursor-pointer"
                >
                  ×
                </button>
              </div>
            )}

            {/* Bảng dữ liệu đã upload dạng trang đầy đủ (có checkbox chọn để xóa) */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs shrink-0">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[12px]">
                    <tr>
                      {canDeleteUploaded && (
                        <th className="py-2.5 px-3 text-center border-r border-slate-200 w-10">
                          <input
                            type="checkbox"
                            checked={allSelectableChecked}
                            disabled={selectableIds.length === 0}
                            onChange={(e) => {
                              setSelectedUploadedIds(e.target.checked ? selectableIds : []);
                            }}
                            className="w-3.5 h-3.5 accent-[#005325] cursor-pointer disabled:cursor-not-allowed"
                            title="Chọn tất cả dòng có thể xóa"
                          />
                        </th>
                      )}
                      <th className="py-2.5 px-2.5 text-center border-r border-slate-200 w-12">STT</th>
                      <th className="py-2.5 px-3 text-center border-r border-slate-200">MGV</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 min-w-[160px]">Tên GV</th>
                      <th className="py-2.5 px-2.5 text-center border-r border-slate-200">HK</th>
                      <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Năm học</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 min-w-[170px]">Đơn vị</th>
                      <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Mã CV</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 min-w-[180px]">Tên CV</th>
                      <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Số lượng</th>
                      <th className="py-2.5 px-3 text-right border-r border-slate-200">Giờ QC</th>
                      <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 1</th>
                      <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 2</th>
                      <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 3</th>
                      <th className="py-2.5 px-3 border-r border-slate-200">Ghi chú</th>
                      {canDeleteUploaded && (
                        <th className="py-2.5 px-2.5 text-center w-24">Thao tác</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailRecords.length === 0 ? (
                      <tr>
                        <td colSpan={canDeleteUploaded ? 16 : 14} className="py-12 text-center text-slate-500">
                          Tài khoản hiện tại chưa có dữ liệu đã upload cho mã {detailDuty.maCV}.
                        </td>
                      </tr>
                    ) : (
                      detailRecords.map((r, idx) => {
                        const code = String(r.maCV || '').trim().toUpperCase();
                        const duty = dutyMap.get(code) || detailDuty;
                        const { hocKy, namHoc } = parseSemesterAndYear(r, currentPeriodName);
                        const { dg1, dg2, dg3 } = getRecordExplanations(r, duty);
                        const qty =
                          code === 'CVHT'
                            ? Number(r.soSinhVien || r.soLuong || 0)
                            : Number(r.soLuong ?? r.soNgayCongTac ?? 0);
                        const rowHours = Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0;
                        const isApproved = r.approvalStatus === 'DA_DUYET';
                        const isChecked = selectedUploadedIds.includes(r.id);

                        return (
                          <tr
                            key={r.id}
                            className={`transition-colors ${
                              isChecked ? 'bg-rose-50/40' : 'hover:bg-blue-50/40'
                            }`}
                          >
                            {canDeleteUploaded && (
                              <td className="py-2 px-3 text-center border-r border-slate-100">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={isApproved || !canDutyAction(code, 'delete')}
                                  onChange={(e) => {
                                    setSelectedUploadedIds((prev) =>
                                      e.target.checked
                                        ? [...prev, r.id]
                                        : prev.filter((id) => id !== r.id)
                                    );
                                  }}
                                  className="w-3.5 h-3.5 accent-[#005325] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                                  title={
                                    isApproved
                                      ? 'Bản ghi đã duyệt thanh toán, không thể xóa'
                                      : 'Chọn dòng này để xóa'
                                  }
                                />
                              </td>
                            )}
                            <td className="py-2 px-2.5 text-center font-mono text-slate-500 border-r border-slate-100 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3 text-center font-mono font-semibold border-r border-slate-100 whitespace-nowrap">
                              {r.maGV}
                            </td>
                            <td className="py-2 px-3 font-medium border-r border-slate-100 whitespace-nowrap">
                              {stripAcademicTitle(r.hoTen)}
                            </td>
                            <td className="py-2 px-2.5 text-center border-r border-slate-100 whitespace-nowrap">
                              {hocKy}
                            </td>
                            <td className="py-2 px-2.5 text-center font-mono border-r border-slate-100 whitespace-nowrap tabular-nums">
                              {namHoc}
                            </td>
                            <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">
                              {r.khoaBoMon || '—'}
                            </td>
                            <td className="py-2 px-2.5 text-center border-r border-slate-100 whitespace-nowrap">
                              {code || '—'}
                            </td>
                            <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">
                              {duty.tenCV || r.tenCongViec || r.tenHocPhan}
                            </td>
                            <td className="py-2 px-2.5 text-center font-mono font-semibold border-r border-slate-100 tabular-nums">
                              {qty.toLocaleString('vi-VN')}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-semibold border-r border-slate-100 whitespace-nowrap tabular-nums">
                              <span className="keep-btn-text font-semibold text-[#005325]">
                                {rowHours.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                              </span>
                            </td>
                            <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{dg1}</td>
                            <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{dg2}</td>
                            <td className="py-2 px-3 font-mono border-r border-slate-100 whitespace-nowrap">{dg3}</td>
                            <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">
                              {r.ghiChuThongTin || r.ghiChu || '—'}
                            </td>
                            {canDeleteUploaded && (
                              <td className="py-2 px-2.5 text-center whitespace-nowrap">
                                <div className="inline-flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isApproved || !canDutyAction(code, 'edit')}
                                    onClick={() => openEditRecordModal(r)}
                                    className="keep-btn inline-flex items-center justify-center w-[28px] h-[28px] rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 hover:border-amber-300 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                    title={
                                      isApproved
                                        ? 'Bản ghi đã duyệt thanh toán, không thể sửa'
                                        : !canDutyAction(code, 'edit')
                                        ? 'Vai trò hiện tại không có quyền sửa dòng này'
                                        : 'Sửa dòng này'
                                    }
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isApproved || isDeleting || !canDutyAction(code, 'delete')}
                                    onClick={() => handleDeleteSingleUploadedRow(r)}
                                    className="keep-btn inline-flex items-center justify-center w-[28px] h-[28px] rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 hover:border-rose-300 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                    title={
                                      isApproved
                                        ? 'Bản ghi đã duyệt thanh toán, không thể xóa'
                                        : !canDutyAction(code, 'delete')
                                        ? 'Vai trò hiện tại không có quyền xóa dòng này'
                                        : 'Xóa dòng này'
                                    }
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {detailRecords.length > 0 && (
                    <tfoot className="bg-slate-50 border-t-2 border-slate-200 text-[12px] font-bold text-slate-800">
                      <tr>
                        <td colSpan={canDeleteUploaded ? 9 : 8} className="py-2.5 px-4 text-left border-r border-slate-200">
                          TỔNG CỘNG ({detailRecords.length} dòng)
                        </td>
                        <td className="py-2.5 px-2.5 text-center font-mono border-r border-slate-200 tabular-nums">
                          {detailRecords
                            .reduce((s, r) => {
                              const c = String(r.maCV || '').trim().toUpperCase();
                              return (
                                s +
                                (c === 'CVHT'
                                  ? Number(r.soSinhVien || r.soLuong || 0)
                                  : Number(r.soLuong ?? r.soNgayCongTac ?? 0))
                              );
                            }, 0)
                            .toLocaleString('vi-VN')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[#005325] border-r border-slate-200 tabular-nums">
                          {detailRecords
                            .reduce((s, r) => s + (Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0), 0)
                            .toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                        </td>
                        <td colSpan={canDeleteUploaded ? 5 : 4} className="py-2.5 px-3" />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
              {canDeleteUploaded && detailRecords.length > 0 && (
                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[12px] text-slate-500">
                  Bấm biểu tượng bút chì để <strong>Sửa</strong>, biểu tượng thùng rác để <strong>Xóa dòng</strong>, hoặc tick nhiều dòng rồi bấm <strong>Xóa đã chọn</strong> (đều có bảng xác nhận trước khi xóa).
                </div>
              )}
            </div>
          </div>

          {editingRecord && (
            <div
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
              onClick={() => !isSavingEdit && setEditingRecord(null)}
            >
              <form
                onSubmit={handleSaveRecordForm}
                onClick={(e) => e.stopPropagation()}
                className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
              >
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-bold text-slate-900 truncate">
                      Chỉnh sửa dòng công tác khác ({activeModalCode})
                    </h3>
                    <p className="text-[12px] text-slate-500 truncate mt-0.5">
                      {editingRecord.maGV} — {stripAcademicTitle(editingRecord.hoTen)} · {editingRecord.khoaBoMon}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSavingEdit}
                    onClick={() => setEditingRecord(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 space-y-3.5 text-[13px] overflow-y-auto max-h-[70vh]">

                  <div>
                    <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                      Tên / Nội dung công việc
                    </label>
                    <input
                      type="text"
                      value={editForm.noiDung}
                      onChange={(e) => setEditForm((p) => ({ ...p, noiDung: e.target.value }))}
                      className="w-full h-[36px] px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-[#005325]"
                      required
                    />
                  </div>

                  {activeModalCode === 'CVHT' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                          Lớp CVHT
                        </label>
                        <input
                          type="text"
                          value={editForm.lopCVHT}
                          onChange={(e) => setEditForm((p) => ({ ...p, lopCVHT: e.target.value }))}
                          className="w-full h-[36px] px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-[#005325]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                          Xếp loại (A / B)
                        </label>
                        <select
                          value={editForm.xepLoaiCVHT}
                          onChange={(e) => setEditForm((p) => ({ ...p, xepLoaiCVHT: e.target.value }))}
                          className="w-full h-[36px] px-3 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#005325]"
                        >
                          <option value="A">Loại A</option>
                          <option value="B">Loại B</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                          Sĩ số (SV)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editForm.soSinhVien}
                          onChange={(e) => setEditForm((p) => ({ ...p, soSinhVien: e.target.value }))}
                          className="w-full h-[36px] px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-[#005325]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                          Số học kỳ
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={3}
                          value={editForm.soHocKyCVHT}
                          onChange={(e) => setEditForm((p) => ({ ...p, soHocKyCVHT: e.target.value }))}
                          className="w-full h-[36px] px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-[#005325]"
                          required
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                          Số lượng
                        </label>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={editForm.soLuong}
                          onChange={(e) => setEditForm((p) => ({ ...p, soLuong: e.target.value }))}
                          className="w-full h-[36px] px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-[#005325]"
                          required
                        />
                      </div>
                      {(dutyMap.get(activeModalCode)?.kieuTinh === 'CREDIT_MULTIPLIER' ||
                        ['DAC1', 'DAC2'].includes(activeModalCode)) && (
                        <div>
                          <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                            Số tín chỉ
                          </label>
                          <input
                            type="number"
                            step="any"
                            min={0}
                            value={editForm.soTinChi}
                            onChange={(e) => setEditForm((p) => ({ ...p, soTinChi: e.target.value }))}
                            className="w-full h-[36px] px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-[#005325]"
                          />
                        </div>
                      )}
                      {activeModalCode === 'CTTS' && (
                        <div>
                          <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                            Địa bàn tuyển sinh
                          </label>
                          <input
                            type="text"
                            value={editForm.diaBanTuyenSinh}
                            onChange={(e) => setEditForm((p) => ({ ...p, diaBanTuyenSinh: e.target.value }))}
                            className="w-full h-[36px] px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-[#005325]"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-slate-700 mb-1">Diễn giải 1</label>
                      <input
                        type="text"
                        value={editForm.dienGiai1}
                        onChange={(e) => setEditForm((p) => ({ ...p, dienGiai1: e.target.value }))}
                        className="w-full h-[34px] px-2.5 rounded-lg border border-slate-300 text-[12.5px] focus:outline-none focus:border-[#005325]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-slate-700 mb-1">Diễn giải 2</label>
                      <input
                        type="text"
                        value={editForm.dienGiai2}
                        onChange={(e) => setEditForm((p) => ({ ...p, dienGiai2: e.target.value }))}
                        className="w-full h-[34px] px-2.5 rounded-lg border border-slate-300 text-[12.5px] focus:outline-none focus:border-[#005325]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-slate-700 mb-1">Diễn giải 3</label>
                      <input
                        type="text"
                        value={editForm.dienGiai3}
                        onChange={(e) => setEditForm((p) => ({ ...p, dienGiai3: e.target.value }))}
                        className="w-full h-[34px] px-2.5 rounded-lg border border-slate-300 text-[12.5px] focus:outline-none focus:border-[#005325]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-slate-700 mb-1">Ghi chú</label>
                    <input
                      type="text"
                      value={editForm.ghiChu}
                      onChange={(e) => setEditForm((p) => ({ ...p, ghiChu: e.target.value }))}
                      className="w-full h-[36px] px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-[#005325]"
                    />
                  </div>

                  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-[12.5px]">
                    <span className="text-slate-700 font-medium">Giờ quy chuẩn tính theo định mức:</span>
                    <span className="font-mono font-bold text-[#005325] text-[14px]">
                      {editPreviewHours} giờ QC
                    </span>
                  </div>
                </div>

                <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSavingEdit}
                    onClick={() => setEditingRecord(null)}
                    className="h-[34px] px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[12.5px] font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEdit}
                    className="h-[34px] px-4 rounded-lg bg-[#005325] hover:bg-[#00421e] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {isSavingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      );
    }

    if (previewDuty && previewModel) {
      return (
        <div className="flex-1 min-w-0 min-h-0 bg-slate-50/50 overflow-y-auto p-4 sm:p-6">
          <div className="space-y-4">
            {/* Thanh tiêu đề trang xem mẫu */}
            <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setPreviewDuty(null)}
                  className="h-[34px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại</span>
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[12px] font-bold text-slate-800">
                      {previewDuty.maCV}
                    </span>
                    <h2 className="text-[15.5px] font-bold text-slate-900 truncate">
                      Mẫu import {previewDuty.tenCV}
                    </h2>
                    <span className="text-[11.5px] font-mono px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600">
                      {previewModel.columns.length} cột
                    </span>
                  </div>
                  <div className="text-[12px] text-slate-500 mt-0.5 truncate">
                    File: <span className="font-mono text-slate-700">{previewModel.fileName}</span> · Phạm vi: {previewModel.scopeLabel}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={exportingCode === previewDuty.maCV}
                  onClick={() => handleExportRowTemplate(previewDuty)}
                  className="h-[32px] px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 hover:border-amber-300 text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5 text-amber-600" />
                  <span>{exportingCode === previewDuty.maCV ? 'Đang tải...' : 'Tải mẫu'}</span>
                </button>
                <button
                  type="button"
                  disabled={isPeriodLocked}
                  onClick={() => onOpenImportForDuty(previewDuty)}
                  className="h-[32px] px-3.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#005325] border border-emerald-200 hover:border-emerald-300 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  title={isPeriodLocked ? 'Kỳ thanh toán đã khóa' : `Import Excel cho ${previewDuty.tenCV}`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import</span>
                </button>
              </div>
            </div>

            {/* Bảng xem cấu trúc mẫu dạng 1 trang đầy đủ */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs shrink-0">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <span className="w-3 h-3 rounded bg-[#FEF08A] border border-amber-400 inline-block" />
                    <span>Cột bắt buộc nhập liệu</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <span className="w-3 h-3 rounded bg-[#005325] inline-block" />
                    <span>Cột tự động điền theo Mã GV</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <span className="w-3 h-3 rounded bg-[#14532D] inline-block" />
                    <span>Diễn giải &amp; Ghi chú bổ sung</span>
                  </span>
                </div>
                <span className="text-slate-500">
                  Cố định tiêu đề &amp; 4 cột đầu khi cuộn Excel · Hàng biến ẩn gán cứng cột
                </span>
              </div>
              {isLoadingPreview ? (
                <div className="py-12 text-center text-[13px] text-slate-500">
                  Đang tải dữ liệu xem trước mẫu...
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[12.5px]">
                    <thead>
                      <tr>
                        {previewModel.columns.map((col) => (
                          <th
                            key={col.key}
                            className={`keep-thead-color py-2.5 px-3 border-b border-r border-slate-200 whitespace-nowrap font-bold ${
                              col.isYellow
                                ? 'bg-[#FEF08A] text-slate-900'
                                : col.isOptionalInput
                                ? 'bg-[#14532D] text-white'
                                : 'bg-[#005325] text-white'
                            }`}
                          >
                            {col.header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewModel.previewRows.map((r, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          {r.map((val, cIdx) => {
                            const colMeta = previewModel.columns[cIdx];
                            const alignClass =
                              colMeta?.align === 'center'
                                ? 'text-center'
                                : colMeta?.align === 'right'
                                ? 'text-right'
                                : 'text-left';
                            return (
                              <td
                                key={cIdx}
                                className={`py-2.5 px-3 border-r border-slate-100 whitespace-nowrap text-slate-700 ${alignClass} ${
                                  colMeta?.isYellow ? 'bg-amber-50/45 font-medium text-slate-900' : ''
                                }`}
                              >
                                {val === '' ? <span className="text-slate-400 italic">(nhập liệu)</span> : val}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[12px] text-slate-500">
                Hiển thị trước tối đa 8 giảng viên đầu theo phạm vi; khi bấm <strong>Tải mẫu</strong> hệ thống xuất đủ danh sách giảng viên kèm công thức Excel, khóa xóa hàng và ẩn dòng biến kỹ thuật.
              </div>
            </div>
          </div>
        </div>
      );
    }

    const uploadedDutyCount = visibleDuties.filter(
      (d) => (uploadedStatsMap.get(String(d.maCV || '').trim().toUpperCase())?.count || 0) > 0
    ).length;
    const pendingDutyCount = Math.max(0, visibleDuties.length - uploadedDutyCount);

    return (
      <div className="flex-1 min-w-0 min-h-0 bg-slate-50/50 overflow-y-auto p-4 sm:p-6">
        <div className="space-y-4">
          {/* Header bar */}
          <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-2xs shrink-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#005325] shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-[16px] font-bold text-slate-900">
                      Mẫu import — Công tác khác
                    </h2>
                    <span className="text-[12px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 tabular-nums">
                      {filteredTemplateDuties.length}/{visibleDuties.length} mẫu
                    </span>
                  </div>
                  <p className="text-[12px] text-slate-500 mt-0.5">
                    Kỳ hiện tại: <span className="font-semibold text-slate-700">{currentPeriodName}</span> · Quy trình: <span className="font-medium text-slate-700">1. Tải mẫu Excel</span> → <span className="font-medium text-slate-700">2. Điền cột Vàng</span> → <span className="font-medium text-slate-700">3. Import lên hệ thống</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="search"
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  placeholder="Tìm mã CV, tên biểu mẫu, ĐVT..."
                  className="h-[34px] px-3 rounded-lg border border-slate-300 bg-white text-[12.5px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#005325] w-56"
                />
                <button
                  type="button"
                  onClick={() => onChangeMode('nhat_ky')}
                  className="h-[34px] px-3.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <History className="w-4 h-4 text-rose-600" />
                  <span>Nhật ký hệ thống</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 text-[12px] font-semibold">
                <button
                  type="button"
                  onClick={() => setTemplateStatusFilter('ALL')}
                  className={`h-[28px] px-3 rounded-lg cursor-pointer transition-colors ${
                    templateStatusFilter === 'ALL'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tất cả ({visibleDuties.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTemplateStatusFilter('UPLOADED')}
                  className={`h-[28px] px-3 rounded-lg cursor-pointer transition-colors ${
                    templateStatusFilter === 'UPLOADED'
                      ? 'bg-white text-[#005325] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Đã upload ({uploadedDutyCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTemplateStatusFilter('PENDING')}
                  className={`h-[28px] px-3 rounded-lg cursor-pointer transition-colors ${
                    templateStatusFilter === 'PENDING'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Chưa upload ({pendingDutyCount})
                </button>
              </div>

              <div className="text-[11.5px] text-slate-500">
                File tải xuống đã cố định cột theo biến ẩn và khóa chống xóa nhầm dòng
              </div>
            </div>
          </div>

          {actionNotice && (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#005325] text-[12.5px] font-medium flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{actionNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                className="text-emerald-700 hover:text-emerald-900 font-bold cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          {/* Template List Table: STT, Mã CV, Tên biểu mẫu, Trạng thái, Thao tác */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs shrink-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-bold text-slate-700 uppercase tracking-wide">
                    <th className="py-3 px-3.5 w-14 text-center border-r border-slate-200">STT</th>
                    <th className="py-3 px-3.5 w-28 text-center border-r border-slate-200">Mã CV</th>
                    <th className="py-3 px-4 min-w-[260px] border-r border-slate-200">Tên biểu mẫu &amp; Nhóm công tác</th>
                    <th className="py-3 px-4 w-48 text-center border-r border-slate-200 whitespace-nowrap">Trạng thái dữ liệu</th>
                    <th className="py-3 px-4 w-[1%] whitespace-nowrap text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {filteredTemplateDuties.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500 text-[13px]">
                        {visibleDuties.length === 0
                          ? 'Tài khoản hiện tại chưa được cấp quyền thao tác mẫu import Công tác khác.'
                          : 'Không tìm thấy biểu mẫu phù hợp.'}
                      </td>
                    </tr>
                  ) : (
                    filteredTemplateDuties.map((duty, idx) => {
                      const codeUpper = String(duty.maCV || '').trim().toUpperCase();
                      const dutyStats = uploadedStatsMap.get(codeUpper);
                      const isUploaded = Boolean(dutyStats && dutyStats.count > 0);
                      return (
                        <tr key={duty.maCV} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-3.5 text-center font-mono font-semibold text-slate-500 border-r border-slate-100 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3.5 text-center border-r border-slate-100 whitespace-nowrap">
                            <span className="keep-btn-text inline-flex items-center px-2.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[12px] font-bold text-slate-800">
                              {duty.maCV}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 border-r border-slate-100">
                            <button
                              type="button"
                              onClick={() => handleOpenPreview(duty)}
                              className="keep-btn text-left font-semibold text-slate-900 hover:text-[#005325] hover:underline cursor-pointer transition-colors"
                              title={`Xem cấu trúc mẫu Excel ${duty.maCV}`}
                            >
                              <span className="keep-btn-text">Mẫu import {duty.tenCV}</span>
                            </button>
                            {duty.nhomCV && (
                              <div className="text-[11.5px] text-slate-500 mt-0.5">{duty.nhomCV}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-center border-r border-slate-100 whitespace-nowrap">
                            {isUploaded && dutyStats ? (
                              <span className="keep-btn-text inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11.5px] font-semibold tabular-nums">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>
                                  Đã upload ({dutyStats.count} · {Number(dutyStats.totalHours.toFixed(1))}h)
                                </span>
                              </span>
                            ) : (
                              <span className="keep-btn-text inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[11.5px] font-medium">
                                Chưa upload
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setDetailSource('mau_import');
                                  setDetailDuty(duty);
                                }}
                                className="keep-btn inline-flex items-center justify-center w-[30px] h-[30px] rounded-lg bg-white hover:bg-blue-50 text-slate-500 hover:text-blue-600 border border-slate-200 hover:border-blue-200 cursor-pointer transition-colors shrink-0"
                                title={`Xem dữ liệu đã upload theo tài khoản (${duty.maCV})`}
                                aria-label={`Xem dữ liệu đã upload ${duty.maCV}`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={exportingCode === duty.maCV || !canDutyAction(duty, 'template')}
                                onClick={() => handleExportRowTemplate(duty)}
                                className="keep-btn inline-flex items-center justify-center gap-1.5 h-[30px] px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 hover:border-amber-300 text-[12px] font-medium cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                                title={
                                  !canDutyAction(duty, 'template')
                                    ? 'Vai trò hiện tại không có quyền tải mẫu cho công việc này'
                                    : `Tải file Excel mẫu cho ${duty.tenCV} (${duty.maCV})`
                                }
                              >
                                <Download className="w-3.5 h-3.5 text-amber-600" />
                                <span className="keep-btn-text">{exportingCode === duty.maCV ? 'Đang tải...' : 'Tải mẫu'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isPeriodLocked || !canDutyAction(duty, 'import')}
                                onClick={() => onOpenImportForDuty(duty)}
                                className="keep-btn inline-flex items-center justify-center gap-1.5 h-[30px] px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#005325] border border-emerald-200 hover:border-emerald-300 text-[12px] font-semibold cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                                title={
                                  isPeriodLocked
                                    ? 'Kỳ thanh toán đã khóa'
                                    : !canDutyAction(duty, 'import')
                                    ? 'Vai trò hiện tại không có quyền Import cho công việc này'
                                    : `Import Excel cho ${duty.tenCV} (${duty.maCV})`
                                }
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span className="keep-btn-text">Import</span>
                              </button>
                              <button
                                type="button"
                                disabled={!canViewDutyLogs}
                                onClick={() => {
                                  setSelectedLogEntry(null);
                                  setLogDuty(duty);
                                  fetchUploadLogs();
                                }}
                                className="keep-btn inline-flex items-center justify-center gap-1.5 h-[30px] px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 hover:border-rose-300 text-[12px] font-medium cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                                title={
                                  !canViewDutyLogs
                                    ? 'Vai trò hiện tại không có quyền xem nhật ký Công tác khác'
                                    : `Xem nhật ký upload của ${duty.tenCV} (${duty.maCV})`
                                }
                              >
                                <History className="w-3.5 h-3.5 text-rose-600" />
                                <span className="keep-btn-text">Nhật ký</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        {detailModal}
        {uploadLogModal}
      </div>
    );
  }

  // Shared helper hiển thị Bảng Nhật ký hệ thống tập trung + Thùng rác khôi phục (dùng cả ở mục 4. Nhật ký hệ thống & tab Nhật ký trong Thống kê)
  const renderSystemAuditSection = () => {
    const uploadCount = systemAuditLogs.filter((l) => (l.loaiHanhDong || 'UPLOAD') === 'UPLOAD').length;
    const adjustCount = systemAuditLogs.filter(
      (l) => l.loaiHanhDong === 'REIMPORT_UPDATE' || l.loaiHanhDong === 'EDIT_ROW'
    ).length;
    const deleteCount = systemAuditLogs.filter(
      (l) => l.loaiHanhDong === 'DELETE_ROWS' || l.loaiHanhDong === 'DELETE_LOG'
    ).length;

    const filteredTrash = trashItems.filter((t) => {
      if (sysLogDutyFilter !== 'ALL' && String(t.ma_cong_viec || '').trim().toUpperCase() !== sysLogDutyFilter) {
        return false;
      }
      const q = sysLogSearch.trim().toLowerCase();
      if (!q) return true;
      const qNorm = normalizeOrgString(q);
      const hayRaw = `${t.ma_giang_vien || ''} ${t.ho_ten || ''} ${t.don_vi || ''} ${t.ma_cong_viec || ''} ${t.deleted_by_ma || ''} ${t.deleted_by_ten || ''}`.toLowerCase();
      const hayNorm = normalizeOrgString(hayRaw);
      return hayRaw.includes(q) || Boolean(qNorm && hayNorm.includes(qNorm));
    });
    const allTrashIds = filteredTrash.map((t) => t.id);
    const allTrashChecked = allTrashIds.length > 0 && allTrashIds.every((id) => selectedTrashIds.includes(id));

    return (
      <div className="space-y-4">
        {actionNotice && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#005325] text-[12.5px] font-medium flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{actionNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 font-bold cursor-pointer"
            >
              ×
            </button>
          </div>
        )}

        {/* KPI & Bộ lọc Nhật ký hệ thống */}
        <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-2xs space-y-3.5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div className="text-[11.5px] font-medium text-slate-500">Tổng lượt ghi nhận</div>
              <div className="text-[18px] font-bold text-slate-900 mt-0.5 tabular-nums">
                {systemAuditLogs.length} <span className="text-[12px] font-normal text-slate-500">lượt</span>
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5">
              <div className="text-[11.5px] font-medium text-emerald-800">Upload file mới</div>
              <div className="text-[18px] font-bold text-[#005325] mt-0.5 tabular-nums">{uploadCount}</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5">
              <div className="text-[11.5px] font-medium text-amber-800">Điều chỉnh / Sửa dòng</div>
              <div className="text-[18px] font-bold text-amber-800 mt-0.5 tabular-nums">{adjustCount}</div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2.5">
              <div className="text-[11.5px] font-medium text-rose-800">Trong Thùng rác (có thể khôi phục)</div>
              <div className="text-[18px] font-bold text-rose-700 mt-0.5 tabular-nums">
                {trashItems.length} <span className="text-[12px] font-normal text-rose-700">dòng ({deleteCount} lượt xóa)</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              {/* Chuyển đổi Nhật ký thao tác <-> Thùng rác / Khôi phục */}
              <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 text-[12px] font-semibold">
                <button
                  type="button"
                  onClick={() => setAuditSubTab('logs')}
                  className={`h-[28px] px-2.5 rounded-lg cursor-pointer transition-colors ${
                    auditSubTab === 'logs'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Nhật ký thao tác ({systemAuditLogs.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuditSubTab('trash');
                    fetchTrashItems();
                  }}
                  className={`h-[28px] px-2.5 rounded-lg cursor-pointer transition-colors inline-flex items-center gap-1 ${
                    auditSubTab === 'trash'
                      ? 'bg-white text-rose-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Thùng rác — Khôi phục ({trashItems.length})</span>
                </button>
              </div>

              <select
                value={sysLogDutyFilter}
                onChange={(e) => setSysLogDutyFilter(e.target.value)}
                className="h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-[12.5px] text-slate-800 focus:outline-none focus:border-[#005325] max-w-[200px]"
              >
                <option value="ALL">Tất cả Mã CV</option>
                {visibleDuties.map((d) => (
                  <option key={d.maCV} value={String(d.maCV).trim().toUpperCase()}>
                    {d.maCV} — {d.tenCV}
                  </option>
                ))}
              </select>

              {auditSubTab === 'logs' && (
                <select
                  value={sysLogActionFilter}
                  onChange={(e) =>
                    setSysLogActionFilter(
                      e.target.value as 'ALL' | 'UPLOAD' | 'REIMPORT_UPDATE' | 'EDIT_ROW' | 'DELETE' | 'RESTORE'
                    )
                  }
                  className="h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-[12.5px] text-slate-800 focus:outline-none focus:border-[#005325]"
                >
                  <option value="ALL">Tất cả thao tác</option>
                  <option value="UPLOAD">Upload file mới</option>
                  <option value="REIMPORT_UPDATE">Import điều chỉnh</option>
                  <option value="EDIT_ROW">Điều chỉnh dòng</option>
                  <option value="DELETE">Xóa dữ liệu</option>
                  <option value="RESTORE">Khôi phục</option>
                </select>
              )}

              <input
                type="search"
                value={sysLogSearch}
                onChange={(e) => setSysLogSearch(e.target.value)}
                placeholder="Tìm mã lượt #ID, file, người TH, đơn vị..."
                className="h-[34px] px-3 rounded-lg border border-slate-300 bg-white text-[12.5px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#005325] w-64"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {auditSubTab === 'trash' && canDeleteUploaded && selectedTrashIds.length > 0 && (
                <>
                  {canRestoreTrashPerm && (
                    <button
                      type="button"
                      disabled={isRestoring}
                      onClick={() => handleRestoreTrashRecords(selectedTrashIds)}
                      className="h-[34px] px-3.5 rounded-lg bg-[#005325] hover:bg-[#00421e] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Khôi phục ({selectedTrashIds.length})</span>
                    </button>
                  )}
                  {canPurgeTrashPerm && (
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => handlePurgeTrashRecords(selectedTrashIds)}
                      className="h-[34px] px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa vĩnh viễn</span>
                    </button>
                  )}
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  fetchUploadLogs();
                  fetchTrashItems();
                }}
                disabled={isLoadingLogs || isLoadingTrash}
                className="h-[34px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isLoadingLogs || isLoadingTrash ? 'animate-spin' : ''}`} />
                <span>Làm mới</span>
              </button>
              {auditSubTab === 'logs' && (
                <button
                  type="button"
                  onClick={handleExportAllSystemLogsExcel}
                  className="h-[34px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 border border-amber-500 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <FileDown className="w-4 h-4" />
                  <span>Xuất nhật ký Excel</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {auditSubTab === 'trash' ? (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-bold text-slate-700 uppercase tracking-wide">
                    {canDeleteUploaded && (
                      <th className="py-3 px-3 text-center w-10 border-r border-slate-200">
                        <input
                          type="checkbox"
                          checked={allTrashChecked}
                          disabled={allTrashIds.length === 0}
                          onChange={(e) => setSelectedTrashIds(e.target.checked ? allTrashIds : [])}
                          className="w-3.5 h-3.5 accent-[#005325] cursor-pointer"
                          title="Chọn tất cả bản ghi đã xóa"
                        />
                      </th>
                    )}
                    <th className="py-3 px-3 text-center w-12 border-r border-slate-200">STT</th>
                    <th className="py-3 px-3 text-center w-28 border-r border-slate-200">Mã GV</th>
                    <th className="py-3 px-3 min-w-[155px] border-r border-slate-200">Tên GV</th>
                    <th className="py-3 px-3 min-w-[160px] border-r border-slate-200">Đơn vị</th>
                    <th className="py-3 px-3 text-center w-24 border-r border-slate-200">Mã CV</th>
                    <th className="py-3 px-3 text-center w-24 border-r border-slate-200">Số lượng</th>
                    <th className="py-3 px-3 text-right w-24 border-r border-slate-200">Giờ QC</th>
                    <th className="py-3 px-3 min-w-[165px] border-r border-slate-200">Người xóa & Thời gian</th>
                    {canDeleteUploaded && (
                      <th className="py-3 px-3 text-center w-36">Thao tác</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoadingTrash && filteredTrash.length === 0 ? (
                    <tr>
                      <td colSpan={canDeleteUploaded ? 10 : 8} className="py-12 text-center text-slate-500">
                        Đang tải dữ liệu trong Thùng rác...
                      </td>
                    </tr>
                  ) : filteredTrash.length === 0 ? (
                    <tr>
                      <td colSpan={canDeleteUploaded ? 10 : 8} className="py-12 text-center text-slate-500">
                        Thùng rác trống — chưa có dữ liệu nào bị xóa mềm.
                      </td>
                    </tr>
                  ) : (
                    filteredTrash.map((row, idx) => {
                      const isChecked = selectedTrashIds.includes(row.id);
                      const qty =
                        String(row.ma_cong_viec || '').toUpperCase() === 'CVHT'
                          ? Number(row.so_sinh_vien || row.so_luong || 0)
                          : Number(row.so_luong || 0);
                      return (
                        <tr key={row.id} className={isChecked ? 'bg-emerald-50/40' : 'hover:bg-slate-50/80'}>
                          {canDeleteUploaded && (
                            <td className="py-2.5 px-3 text-center border-r border-slate-100">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) =>
                                  setSelectedTrashIds((prev) =>
                                    e.target.checked ? [...prev, row.id] : prev.filter((id) => id !== row.id)
                                  )
                                }
                                className="w-3.5 h-3.5 accent-[#005325] cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="py-2.5 px-3 text-center font-mono text-slate-500 border-r border-slate-100 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800 border-r border-slate-100 whitespace-nowrap">
                            {row.ma_giang_vien}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900 border-r border-slate-100 whitespace-nowrap">
                            {stripAcademicTitle(row.ho_ten || '')}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 border-r border-slate-100 whitespace-nowrap">
                            {row.don_vi || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center border-r border-slate-100 whitespace-nowrap">
                            <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11.5px] font-bold text-slate-800">
                              {row.ma_cong_viec}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-semibold border-r border-slate-100 tabular-nums">
                            {qty.toLocaleString('vi-VN')}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold border-r border-slate-100 tabular-nums">
                            <span className="keep-btn-text font-semibold text-[#005325]">
                              {Number(row.gio_quy_chuan || 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-100 text-[11.5px] text-slate-600">
                            <div className="font-semibold text-slate-800">
                              {row.deleted_by_ten || 'Hệ thống'} ({row.deleted_by_ma || '—'})
                            </div>
                            <div className="font-mono text-slate-500">{formatUploadTime(row.deleted_at)}</div>
                          </td>
                          {canDeleteUploaded && (
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <div className="inline-flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isRestoring}
                                  onClick={() => handleRestoreTrashRecords([row.id])}
                                  className="keep-btn inline-flex items-center justify-center gap-1 h-[28px] px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#005325] border border-emerald-200 text-[12px] font-semibold cursor-pointer transition-colors disabled:opacity-50"
                                  title="Khôi phục dòng này trở lại bảng dữ liệu"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span className="keep-btn-text">Khôi phục</span>
                                </button>
                                {scope.isSuperAdmin && (
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => handlePurgeTrashRecords([row.id])}
                                    className="keep-btn inline-flex items-center justify-center w-[28px] h-[28px] rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer transition-colors disabled:opacity-50"
                                    title="Xóa vĩnh viễn dòng này khỏi CSDL"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
        /* Bảng nhật ký tập trung */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            {renderAuditLogTable({
              logs: systemAuditLogs,
              loading: isLoadingLogs,
              loadingText: 'Đang tải nhật ký hệ thống Công tác khác...',
              emptyText: 'Chưa có nhật ký thao tác nào khớp điều kiện lọc.',
              stickyBgClass: 'bg-slate-50',
            })}
          </div>
        </div>
        )}
      </div>
    );
  };

  // =========================================================
  // CHẾ ĐỘ 4: NHẬT KÝ HỆ THỐNG (TRONG CÔNG TÁC KHÁC)
  // =========================================================
  if (mode === 'nhat_ky') {
    return (
      <div className="flex-1 min-w-0 min-h-0 bg-slate-50/50 overflow-y-auto p-4 sm:p-6">
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <History className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-slate-900">
                  Nhật ký hệ thống — Công tác khác
                </h2>
                <p className="text-[12px] text-slate-500">
                  Theo dõi tập trung toàn bộ lịch sử upload file, import điều chỉnh, sửa dòng, xóa dữ liệu và đối soát Trước → Sau
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onChangeMode('xem_chi_tiet')}
                className="h-[34px] px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Layers className="w-4 h-4" />
                <span>Tổng quan</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('mau_import')}
                className="h-[34px] px-3.5 rounded-lg bg-[#005325] hover:bg-[#00421e] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Mẫu import</span>
              </button>
            </div>
          </div>

          {renderSystemAuditSection()}
        </div>

        {uploadLogModal}
      </div>
    );
  }

  // =========================================================
  // CHẾ ĐỘ 1: THỐNG KÊ PHÁT SINH THỰC TẾ (Theo Mã CV & Theo Đơn vị/Khoa)
  // =========================================================
  return (
    <div className="flex-1 min-w-0 min-h-0 bg-slate-50/50 overflow-y-auto p-4 sm:p-6">
      <div className="space-y-4">
        {/* 1. Thanh tiêu đề, KPI tổng hợp & Bộ lọc */}
        <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-2xs shrink-0 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#1a73e8] shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-slate-900">
                  Thống kê số liệu Công tác khác phát sinh
                </h2>
                <p className="text-[12px] text-slate-500">
                  Tổng hợp dữ liệu thực tế đã nhập trong kỳ (theo từng Mã công việc hoặc theo Đơn vị / Khoa phát sinh)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportOverviewProgressExcel}
                className="h-[34px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 border border-amber-500 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Xuất báo cáo Excel 2 sheet (Theo công việc & Theo đơn vị)"
              >
                <FileDown className="w-4 h-4" />
                <span>Xuất Excel thống kê</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('mau_import')}
                className="h-[34px] px-3.5 rounded-lg bg-[#005325] hover:bg-[#00421e] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Mẫu import</span>
              </button>
            </div>
          </div>

          {/* 4 Thẻ KPI tổng hợp thực tế */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div className="text-[11.5px] font-medium text-slate-500">Công việc phát sinh</div>
              <div className="text-[18px] font-bold text-slate-900 mt-0.5 tabular-nums">
                {statsKpi.activeDutyCount} <span className="text-[12px] font-normal text-slate-500">mã CV</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div className="text-[11.5px] font-medium text-slate-500">Đơn vị / Khoa phát sinh</div>
              <div className="text-[18px] font-bold text-slate-900 mt-0.5 tabular-nums">
                {statsKpi.activeUnitCount} <span className="text-[12px] font-normal text-slate-500">đơn vị</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div className="text-[11.5px] font-medium text-slate-500">Giảng viên & Số dòng</div>
              <div className="text-[18px] font-bold text-blue-700 mt-0.5 tabular-nums">
                {statsKpi.uniqueLecturerCount} GV{' '}
                <span className="text-[12px] font-semibold text-slate-500">({statsKpi.totalRecordCount} dòng)</span>
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5">
              <div className="text-[11.5px] font-medium text-emerald-800">Tổng giờ quy chuẩn</div>
              <div className="text-[18px] font-bold text-[#005325] mt-0.5 tabular-nums">
                {statsKpi.totalQC.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}{' '}
                <span className="text-[12px] font-semibold">giờ QC</span>
              </div>
            </div>
          </div>

          {/* Chuyển góc nhìn Theo Mã CV / Theo Đơn vị + Bộ lọc */}
          <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="inline-flex items-center flex-wrap p-1 rounded-xl bg-slate-100 border border-slate-200 text-[12.5px] font-semibold shrink-0 gap-0.5">
              <button
                type="button"
                onClick={() => setStatsTab('by_duty')}
                className={`h-[30px] px-3 rounded-lg cursor-pointer transition-colors ${
                  statsTab === 'by_duty'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Theo Mã công việc ({dutyProgressList.length})
              </button>
              <button
                type="button"
                onClick={() => setStatsTab('by_unit')}
                className={`h-[30px] px-3 rounded-lg cursor-pointer transition-colors ${
                  statsTab === 'by_unit'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Theo Đơn vị / Khoa ({unitStatsList.length})
              </button>
              <button
                type="button"
                onClick={() => setStatsTab('anomalies')}
                className={`h-[30px] px-3 rounded-lg cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  statsTab === 'anomalies'
                    ? 'bg-white text-amber-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Rà soát bất thường</span>
                {anomalyList.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                    {anomalyList.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setStatsTab('system_logs')}
                className={`h-[30px] px-3 rounded-lg cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  statsTab === 'system_logs'
                    ? 'bg-white text-rose-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Nhật ký hệ thống</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
              {statsTab === 'by_duty' && (
                <label className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-700 cursor-pointer select-none px-2.5 h-[34px] rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100">
                  <input
                    type="checkbox"
                    checked={onlyActiveDuties}
                    onChange={(e) => setOnlyActiveDuties(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#005325] cursor-pointer"
                  />
                  <span>Chỉ hiện mã có phát sinh</span>
                </label>
              )}

              <select
                value={filterMaCV}
                onChange={(e) => setFilterMaCV(e.target.value)}
                className="h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-[12.5px] text-slate-800 focus:outline-none focus:border-[#1a73e8] max-w-[230px]"
              >
                <option value="ALL">Tất cả Mã CV ({visibleDuties.length})</option>
                {visibleDuties.map((d) => (
                  <option key={d.maCV} value={String(d.maCV).trim().toUpperCase()}>
                    {d.maCV} — {d.tenCV}
                  </option>
                ))}
              </select>

              <input
                type="search"
                value={filterTenCV}
                onChange={(e) => setFilterTenCV(e.target.value)}
                placeholder={statsTab === 'by_duty' ? 'Tìm Mã CV hoặc Tên công việc...' : 'Tìm Đơn vị / Khoa hoặc Mã CV...'}
                className="h-[34px] px-3 rounded-lg border border-slate-300 bg-white text-[12.5px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1a73e8] w-56"
              />

              <button
                type="button"
                onClick={() => {
                  setFilterMaCV('ALL');
                  setFilterTenCV('');
                }}
                disabled={filterMaCV === 'ALL' && !filterTenCV}
                className="h-[34px] px-3 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Bảng Thống kê thực tế phát sinh */}
        {statsTab === 'system_logs' ? (
          renderSystemAuditSection()
        ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs shrink-0">
          <div className="overflow-x-auto">
            {statsTab === 'anomalies' ? (
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-bold text-slate-700 uppercase tracking-wide">
                    <th className="py-3 px-3 text-center w-12">STT</th>
                    <th className="py-3 px-3 text-center w-36">Mức độ / Loại</th>
                    <th className="py-3 px-3 text-center w-28">Mã GV</th>
                    <th className="py-3 px-3 min-w-[160px]">Tên GV</th>
                    <th className="py-3 px-3 min-w-[160px]">Đơn vị</th>
                    <th className="py-3 px-3 text-center w-24">Mã CV</th>
                    <th className="py-3 px-3 min-w-[260px]">Chi tiết cảnh báo</th>
                    <th className="py-3 px-3 text-right w-24">Giờ QC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {anomalyList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-emerald-700 font-medium">
                        Không phát hiện bản ghi bất thường nào (trùng lặp, giờ QC = 0, mã GV ngoài danh mục hay CVHT vượt 3 lớp).
                      </td>
                    </tr>
                  ) : (
                    anomalyList.map((a, idx) => (
                      <tr key={a.id} className="hover:bg-amber-50/30 transition-colors">
                        <td className="py-2.5 px-3 text-center font-mono text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span
                            className={`keep-btn-text inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                              a.severity === 'high'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            <span>{a.typeLabel}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {a.maGV || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">{a.hoTen || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{a.donVi}</td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800 whitespace-nowrap">
                          {a.maCV || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{a.detail}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#005325] tabular-nums">
                          {a.gioQC.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : statsTab === 'by_duty' ? (
              <table
                className="border-collapse text-left text-[13px]"
                style={{
                  tableLayout: 'fixed',
                  width: `${getOverviewTotalWidth(OVERVIEW_COL_KEYS)}px`,
                  minWidth: '100%',
                }}
              >
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-bold text-slate-700 uppercase tracking-wide">
                    <th
                      data-col-key="tq_stt"
                      style={getOverviewColStyle('tq_stt')}
                      className="relative py-3 px-3 text-center overflow-hidden"
                    >
                      <span className="truncate block">STT</span>
                      {renderOverviewResizeHandle('tq_stt')}
                    </th>
                    <th
                      data-col-key="tq_macv"
                      style={getOverviewColStyle('tq_macv')}
                      className="relative py-3 px-3 text-center overflow-hidden"
                    >
                      <span className="truncate block">Mã CV</span>
                      {renderOverviewResizeHandle('tq_macv')}
                    </th>
                    <th
                      data-col-key="tq_tencv"
                      style={getOverviewColStyle('tq_tencv')}
                      className="relative py-3 px-3 overflow-hidden"
                    >
                      <span className="truncate block">Tên công việc</span>
                      {renderOverviewResizeHandle('tq_tencv')}
                    </th>
                    <th
                      data-col-key="tq_donvi"
                      style={getOverviewColStyle('tq_donvi')}
                      className="relative py-3 px-3 overflow-hidden"
                    >
                      <span className="truncate block">Đơn vị / Khoa phát sinh</span>
                      {renderOverviewResizeHandle('tq_donvi')}
                    </th>
                    <th
                      data-col-key="tq_sogv"
                      style={getOverviewColStyle('tq_sogv')}
                      className="relative py-3 px-3 text-right overflow-hidden"
                    >
                      <span className="truncate block">Số GV</span>
                      {renderOverviewResizeHandle('tq_sogv')}
                    </th>
                    <th
                      data-col-key="tq_sodong"
                      style={getOverviewColStyle('tq_sodong')}
                      className="relative py-3 px-3 text-right overflow-hidden"
                    >
                      <span className="truncate block">Số dòng</span>
                      {renderOverviewResizeHandle('tq_sodong')}
                    </th>
                    <th
                      data-col-key="tq_gioqc"
                      style={getOverviewColStyle('tq_gioqc')}
                      className="relative py-3 px-3 text-right overflow-hidden"
                    >
                      <span className="truncate block">Tổng giờ QC</span>
                      {renderOverviewResizeHandle('tq_gioqc')}
                    </th>
                    <th
                      data-col-key="tq_chitiet"
                      style={getOverviewColStyle('tq_chitiet')}
                      className="relative py-3 px-3 text-center overflow-hidden"
                    >
                      <span className="truncate block">Chi tiết</span>
                      {renderOverviewResizeHandle('tq_chitiet')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dutyProgressList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        {onlyActiveDuties
                          ? 'Chưa có công việc nào phát sinh dữ liệu phù hợp trong đợt này.'
                          : 'Không tìm thấy công việc nào khớp điều kiện lọc.'}
                      </td>
                    </tr>
                  ) : (
                    dutyProgressList.map((item, idx) => (
                      <tr key={item.code} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 text-center font-mono text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="keep-btn-text inline-flex items-center px-2.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[12px] font-bold text-slate-800">
                            {item.code}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900">
                          {item.duty.tenCV}
                        </td>
                        <td className="py-3 px-3">
                          {item.activeUnits.length === 0 ? (
                            <span className="text-[12px] text-slate-400 italic">Chưa phát sinh dữ liệu</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {item.activeUnits.map((u) => (
                                <span
                                  key={u.key}
                                  className="keep-btn-text inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11.5px] font-medium text-emerald-900"
                                  title={`${u.name}: ${u.gvCount} GV · ${u.recordCount} dòng · ${Number(u.totalQC.toFixed(2))} giờ QC`}
                                >
                                  <span>{u.shortName}</span>
                                  <span className="text-[10.5px] font-mono text-emerald-700">
                                    ({u.recordCount} · {Number(u.totalQC.toFixed(1))}h)
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                          {item.gvCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                          {item.recordCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                          <span className="keep-btn-text font-semibold text-[#005325]">
                            {item.totalQC.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailUnitName(null);
                              setDetailSource('tong_quan');
                              setDetailDuty(item.duty);
                            }}
                            className="keep-btn inline-flex items-center justify-center w-[32px] h-[32px] rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-300 hover:border-blue-300 cursor-pointer transition-colors"
                            title={`Xem chi tiết danh sách ${item.code}`}
                            aria-label={`Xem chi tiết danh sách ${item.code}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {dutyProgressList.length > 0 && (
                  <tfoot className="bg-slate-50 border-t-2 border-slate-200 text-[12.5px] font-bold text-slate-800">
                    <tr>
                      <td colSpan={4} className="py-2.5 px-4 text-left">
                        TỔNG CỘNG ({dutyProgressList.length} công việc phát sinh)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {statsKpi.uniqueLecturerCount}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {dutyProgressList.reduce((s, x) => s + x.recordCount, 0)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        <span className="font-bold text-[#005325]">
                          {dutyProgressList
                            .reduce((s, x) => s + x.totalQC, 0)
                            .toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-2.5 px-3" />
                    </tr>
                  </tfoot>
                )}
              </table>
            ) : (
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-bold text-slate-700 uppercase tracking-wide">
                    <th className="py-3 px-3 text-center w-14">STT</th>
                    <th className="py-3 px-4 min-w-[210px]">Đơn vị / Khoa</th>
                    <th className="py-3 px-4 min-w-[320px]">Các công việc đã phát sinh</th>
                    <th className="py-3 px-3 text-right w-24">Số Mã CV</th>
                    <th className="py-3 px-3 text-right w-24">Số GV</th>
                    <th className="py-3 px-3 text-right w-24">Số dòng</th>
                    <th className="py-3 px-4 text-right w-32">Tổng giờ QC</th>
                    <th className="py-3 px-3 text-center w-24">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unitStatsList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        Chưa có đơn vị nào phát sinh dữ liệu phù hợp trong đợt này.
                      </td>
                    </tr>
                  ) : (
                    unitStatsList.map((u, idx) => (
                      <tr key={u.unitKey} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 text-center font-mono text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {u.unitName}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1.5">
                            {u.duties.map((d) => (
                              <span
                                key={d.code}
                                className="keep-btn-text inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-[11.5px] font-medium text-blue-900"
                                title={`${d.tenCV}: ${d.recordCount} dòng · ${Number(d.totalQC.toFixed(2))} giờ QC`}
                              >
                                <span className="font-mono font-bold">{d.code}</span>
                                <span className="text-[10.5px] text-blue-700">
                                  ({d.recordCount} · {Number(d.totalQC.toFixed(1))}h)
                                </span>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-700 tabular-nums">
                          {u.duties.length}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                          {u.gvCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                          {u.recordCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                          <span className="keep-btn-text font-semibold text-[#005325]">
                            {u.totalQC.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailDuty(null);
                              setDetailSource('tong_quan');
                              setDetailUnitName(u.unitName);
                            }}
                            className="keep-btn inline-flex items-center justify-center w-[32px] h-[32px] rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-300 hover:border-blue-300 cursor-pointer transition-colors"
                            title={`Xem chi tiết danh sách ${u.unitName}`}
                            aria-label={`Xem chi tiết danh sách ${u.unitName}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {unitStatsList.length > 0 && (
                  <tfoot className="bg-slate-50 border-t-2 border-slate-200 text-[12.5px] font-bold text-slate-800">
                    <tr>
                      <td colSpan={4} className="py-2.5 px-4 text-left">
                        TỔNG CỘNG ({unitStatsList.length} đơn vị phát sinh)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {statsKpi.uniqueLecturerCount}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {unitStatsList.reduce((s, x) => s + x.recordCount, 0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        <span className="font-bold text-[#005325]">
                          {unitStatsList
                            .reduce((s, x) => s + x.totalQC, 0)
                            .toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-2.5 px-3" />
                    </tr>
                  </tfoot>
                )}
              </table>
            )}
          </div>
        </div>
        )}
      </div>

      {/* Modal xem chi tiết danh sách bản ghi theo công việc hoặc theo đơn vị */}
      {detailModal}
      {uploadLogModal}
    </div>
  );
};
