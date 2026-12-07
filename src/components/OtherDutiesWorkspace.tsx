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
} from 'lucide-react';
import XLSX from 'xlsx-js-style';
import { PeriodStatus, TeachingRecord, UserAccount } from '../types';
import { useConfirmDelete } from '../context/ConfirmDialogContext';
import { INITIAL_JOB_DUTIES, JobDutyItem } from '../data/jobDutyCatalog';
import { EffectiveUserScope } from '../utils/rolePermissions';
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
  stripAcademicTitle,
  TemplateColumn,
  TemplateLiveData,
} from '../utils/excelTemplateGenerator';

interface OtherDutiesWorkspaceProps {
  mode: 'tong_quan' | 'mau_import' | 'xem_chi_tiet';
  onChangeMode: (tab: 'tong_quan' | 'mau_import' | 'xem_chi_tiet') => void;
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
  dienGiai1?: string;
  dienGiai2?: string;
  dienGiai3?: string;
  ghiChu?: string;
}

interface UploadLogEntry {
  id: number;
  maCV: string;
  maGV: string;
  hoTen: string;
  email: string;
  donVi: string;
  tenFile: string;
  soDong: number;
  activeCount: number;
  isDeleted: boolean;
  tongGioQC: number;
  noiDung: string;
  thoiGian: string;
  chiTiet: UploadLogDetailItem[];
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

  // Bộ lọc Tổng quan: Mã CV + Tên công việc
  const [filterMaCV, setFilterMaCV] = useState<string>('ALL');
  const [filterTenCV, setFilterTenCV] = useState<string>('');
  const [detailDuty, setDetailDuty] = useState<JobDutyItem | null>(null);
  const [detailSource, setDetailSource] = useState<'tong_quan' | 'mau_import'>('tong_quan');

  // Trạng thái Mẫu import & Nhật ký upload
  const [templateSearch, setTemplateSearch] = useState<string>('');
  const [exportingCode, setExportingCode] = useState<string | null>(null);
  const [previewDuty, setPreviewDuty] = useState<JobDutyItem | null>(null);
  const [previewLiveData, setPreviewLiveData] = useState<TemplateLiveData | undefined>(undefined);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);
  const [uploadLogs, setUploadLogs] = useState<UploadLogEntry[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [logDuty, setLogDuty] = useState<JobDutyItem | null>(null);
  const [selectedLogEntry, setSelectedLogEntry] = useState<UploadLogEntry | null>(null);
  const [selectedUploadedIds, setSelectedUploadedIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const canDeleteUploaded = !scope.isGiangVien && periodStatus !== 'locked';

  useEffect(() => {
    if (mode !== 'mau_import') {
      setPreviewDuty(null);
      setDetailDuty(null);
      setLogDuty(null);
      setSelectedLogEntry(null);
      setSelectedUploadedIds([]);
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

  useEffect(() => {
    if (mode === 'mau_import') {
      fetchUploadLogs();
    }
  }, [mode, records.length]);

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

  // Các bản ghi hợp lệ trong phạm vi công tác khác được phép xem
  const scopedRecords = useMemo(() => {
    return records.filter((r) => {
      const code = String(r.maCV || '').trim().toUpperCase();
      if (code && allowedCodeSet.has(code)) return true;
      if (scope.canViewOtherTongQuat) return true;
      if (scope.canViewOtherKhaoThi && r.phongBanQuanLy === 'khao_thi') return true;
      if (scope.canViewOtherTuyenSinh && r.phongBanQuanLy === 'tuyen_sinh') return true;
      if (
        scope.canViewOtherKhoaQuanLy &&
        ['cong_tac_khac', 'do_an', 'co_van_hoc_tap'].includes(r.phongBanQuanLy) &&
        !['RDTL', 'RDTN', 'CTHK', 'CTHK_SDH', 'CBHK', 'CTTS'].includes(code)
      ) {
        return true;
      }
      return false;
    });
  }, [records, allowedCodeSet, scope]);

  // Tính báo cáo hoàn thiện theo từng công việc (số Khoa đã hoàn thiện / tổng số Khoa)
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
      if (nameQuery && !String(d.tenCV || '').toLowerCase().includes(nameQuery)) {
        return false;
      }
      return true;
    });

    return filteredDuties.map((duty) => {
      const code = String(duty.maCV || '').trim().toUpperCase();
      const dutyRecords = recordsByCode.get(code) || [];

      const completedFacultyIds = new Set<string>();
      let totalQC = 0;
      dutyRecords.forEach((r) => {
        totalQC += Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? 0) || 0;
        const matchedFaculty = resolveFacultyForRecord(r.khoaBoMon || '');
        if (matchedFaculty) {
          completedFacultyIds.add(matchedFaculty.id);
        }
      });

      const completedFaculties = faculties.filter((f) => completedFacultyIds.has(f.id));
      const pendingFaculties = faculties.filter((f) => !completedFacultyIds.has(f.id));

      return {
        duty,
        code,
        dutyRecords,
        completedCount: completedFaculties.length,
        totalFaculties: faculties.length,
        completedFaculties,
        pendingFaculties,
        recordCount: dutyRecords.length,
        totalQC,
      };
    });
  }, [visibleDuties, scopedRecords, filterMaCV, filterTenCV, faculties, resolveFacultyForRecord]);

  const handleExportOverviewProgressExcel = () => {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã CV', key: 'ma_cv', width: 12, align: 'center' },
      { header: 'Tên công việc', key: 'ten_cv', width: 38, align: 'left' },
      { header: 'Số khoa hoàn thiện', key: 'so_khoa', width: 20, align: 'center' },
      { header: 'Các khoa đã hoàn thiện', key: 'khoa_xong', width: 42, align: 'left' },
      { header: 'Các khoa chưa hoàn thiện', key: 'khoa_chua', width: 42, align: 'left' },
      { header: 'Số bản ghi', key: 'so_ban_ghi', width: 14, align: 'right' },
      { header: 'Tổng giờ QC', key: 'tong_gio_qc', width: 16, align: 'right' },
    ];

    const rows = dutyProgressList.map((item, idx) => [
      idx + 1,
      item.code,
      item.duty.tenCV,
      `${item.completedCount}/${item.totalFaculties} Khoa`,
      item.completedFaculties.map((f) => f.shortName).join(', ') || '—',
      item.pendingFaculties.map((f) => f.shortName).join(', ') || 'Đã đủ',
      item.recordCount,
      Number(item.totalQC.toFixed(2)),
    ]);

    const wb = XLSX.utils.book_new();
    const ws = createStyledWorksheet(
      'BÁO CÁO TỔNG QUAN TIẾN ĐỘ HOÀN THIỆN CÔNG TÁC KHÁC THEO KHOA',
      columns,
      rows.length > 0 ? rows : [['', '', 'Không có dữ liệu phù hợp', '', '', '', 0, 0]],
      undefined,
      {
        subTitle: `${currentPeriodName} | Tổng số công việc: ${dutyProgressList.length} · Tổng số Khoa theo dõi: ${faculties.length}`,
        unitName: 'CÔNG TÁC KHÁC TDU',
      }
    );
    XLSX.utils.book_append_sheet(wb, ws, 'BaoCao_TienDo_Khoa');
    saveWorkbookToFile(
      wb,
      `Bao_Cao_Tien_Do_Khoa_Cong_Tac_Khac_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  // Lọc cho Mẫu import
  const filteredTemplateDuties = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    if (!q) return visibleDuties;
    return visibleDuties.filter(
      (d) =>
        String(d.maCV || '').toLowerCase().includes(q) ||
        String(d.tenCV || '').toLowerCase().includes(q)
    );
  }, [visibleDuties, templateSearch]);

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

  const accountScopedRecords = useMemo(() => {
    if (!currentAccount) return scopedRecords;
    if (scope.isSuperAdmin || scope.isTaiChinh || scope.isDaoTao) {
      return scopedRecords;
    }

    const accEmail = (currentAccount.email || '').trim().toLowerCase();
    const accMaGV = (currentAccount.maGV || '').trim().toUpperCase();
    const accDept = currentAccount.departmentName || '';
    const accUnit = findOrganizationUnit(accDept);
    const accNormUnit = normalizeOrgString(accDept);

    return scopedRecords.filter((r) => {
      if (accEmail && (r.importerEmail || '').trim().toLowerCase() === accEmail) {
        return true;
      }
      if (scope.isGiangVien) {
        return Boolean(accMaGV && (r.maGV || '').trim().toUpperCase() === accMaGV);
      }
      if (scope.isChuyenVienKhoa && accDept) {
        const recUnit = findOrganizationUnit(r.khoaBoMon || '');
        if (accUnit && recUnit && accUnit.id === recUnit.id) return true;
        const recNorm = normalizeOrgString(r.khoaBoMon || '');
        if (accNormUnit && recNorm && (recNorm.includes(accNormUnit) || accNormUnit.includes(recNorm))) {
          return true;
        }
        return false;
      }
      return true;
    });
  }, [scopedRecords, currentAccount, scope]);

  const accountScopedLogs = useMemo(() => {
    if (!currentAccount || scope.isSuperAdmin || scope.isTaiChinh || scope.isDaoTao) {
      return uploadLogs;
    }
    const accEmail = (currentAccount.email || '').trim().toLowerCase();
    const accMaGV = (currentAccount.maGV || '').trim().toUpperCase();
    const accDept = currentAccount.departmentName || '';
    const accUnit = findOrganizationUnit(accDept);
    const accNormUnit = normalizeOrgString(accDept);

    return uploadLogs.filter((log) => {
      if (accEmail && (log.email || '').trim().toLowerCase() === accEmail) return true;
      if (scope.isGiangVien) {
        return Boolean(
          (accMaGV && (log.maGV || '').trim().toUpperCase() === accMaGV) ||
            log.chiTiet.some((d) => (d.maGV || '').trim().toUpperCase() === accMaGV)
        );
      }
      if (scope.isChuyenVienKhoa && accDept) {
        const logUnit = findOrganizationUnit(log.donVi || '');
        if (accUnit && logUnit && accUnit.id === logUnit.id) return true;
        const logNorm = normalizeOrgString(log.donVi || '');
        if (accNormUnit && logNorm && (logNorm.includes(accNormUnit) || accNormUnit.includes(logNorm))) {
          return true;
        }
        return log.chiTiet.some((d) => {
          const du = findOrganizationUnit(d.donVi || '');
          if (accUnit && du && accUnit.id === du.id) return true;
          const dn = normalizeOrgString(d.donVi || '');
          return Boolean(accNormUnit && dn && (dn.includes(accNormUnit) || accNormUnit.includes(dn)));
        });
      }
      return true;
    });
  }, [uploadLogs, currentAccount, scope]);

  const uploadedCodeSet = useMemo(() => {
    const set = new Set<string>();
    accountScopedRecords.forEach((r) => {
      const c = String(r.maCV || '').trim().toUpperCase();
      if (c) set.add(c);
    });
    return set;
  }, [accountScopedRecords]);

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 5000);
  };

  const handleDeleteSelectedUploaded = async () => {
    if (!canDeleteUploaded || selectedUploadedIds.length === 0 || isDeleting) return;
    const ok = await confirmDelete({
      title: 'Xác nhận xóa dữ liệu đã upload',
      targetName: `${selectedUploadedIds.length} dòng (${detailDuty?.maCV || ''})`,
      targetType: detailDuty ? `Dữ liệu đã upload — ${detailDuty.tenCV}` : 'Công tác khác',
      message: `Bạn có chắc chắn muốn xóa ${selectedUploadedIds.length} bản ghi đã tick chọn khỏi hệ thống không?`,
      dangerNotice: 'Các bản ghi đã duyệt thanh toán (nếu có) sẽ được bảo vệ và không bị xóa.',
    });
    if (!ok) return;

    setIsDeleting(true);
    try {
      const dbIds = selectedUploadedIds.filter((id) => id.startsWith('other-duty-'));
      if (dbIds.length > 0) {
        const res = await fetch('/api/other-duties/delete-records', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recordIds: dbIds }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          showNotice(json.message || 'Không thể xóa dữ liệu trên MySQL.');
          return;
        }
        showNotice(json.message || `Đã xóa ${json.deleted ?? dbIds.length} bản ghi.`);
      }
      onLocalDeleteRecordIds?.(selectedUploadedIds);
      setSelectedUploadedIds([]);
      await onRefreshOtherDuties?.();
      await fetchUploadLogs();
    } catch {
      onLocalDeleteRecordIds?.(selectedUploadedIds);
      setSelectedUploadedIds([]);
      showNotice(`Đã xóa ${selectedUploadedIds.length} bản ghi trên giao diện.`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteUploadLogBatch = async (log: UploadLogEntry) => {
    if (!canDeleteUploaded || log.activeCount <= 0 || isDeleting) return;
    const ok = await confirmDelete({
      title: 'Thu hồi & xóa lượt upload',
      targetName: `${log.tenFile} (${log.activeCount} dòng)`,
      targetType: `Nhật ký upload mã ${log.maCV}`,
      message: `Xóa toàn bộ ${log.activeCount} bản ghi dữ liệu thuộc lượt upload này khỏi hệ thống?`,
      dangerNotice: 'Dòng lịch sử trong Nhật ký vẫn được giữ lại kèm trạng thái đã xóa để phục vụ đối soát.',
      confirmText: 'Xóa lượt này',
    });
    if (!ok) return;

    setIsDeleting(true);
    try {
      const deleter = encodeURIComponent(currentAccount?.fullName || '');
      const res = await fetch(`/api/other-duties/import-log/${log.id}?deleter=${deleter}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        showNotice(json.message || 'Không thể xóa lượt upload này.');
        return;
      }
      showNotice(json.message || `Đã xóa ${json.deleted ?? 0} bản ghi thuộc lượt upload.`);
      await onRefreshOtherDuties?.();
      await fetchUploadLogs();
    } catch {
      showNotice('Chưa kết nối được API khi xóa lượt upload.');
    } finally {
      setIsDeleting(false);
    }
  };

  const dutyLogs = useMemo(() => {
    if (!logDuty) return [];
    const targetCode = String(logDuty.maCV || '').trim().toUpperCase();
    return accountScopedLogs.filter((l) =>
      String(l.maCV || '')
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .includes(targetCode)
    );
  }, [logDuty, accountScopedLogs]);

  const formatUploadTime = (raw: string) => {
    if (!raw) return '—';
    const dt = new Date(raw);
    if (isNaN(dt.getTime())) return raw;
    return dt.toLocaleString('vi-VN');
  };

  const uploadLogModal = logDuty && (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={() => {
        setLogDuty(null);
        setSelectedLogEntry(null);
      }}
    >
      <div
        className="bg-white w-full max-w-6xl max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {selectedLogEntry && (
              <button
                type="button"
                onClick={() => setSelectedLogEntry(null)}
                className="h-[30px] px-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại nhật ký</span>
              </button>
            )}
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-slate-900 truncate">
                {selectedLogEntry
                  ? `Chi tiết nội dung upload: ${selectedLogEntry.tenFile} (${selectedLogEntry.chiTiet.length} dòng)`
                  : `Nhật ký upload: ${logDuty.maCV} — ${logDuty.tenCV} (${dutyLogs.length} lượt)`}
              </h3>
              {selectedLogEntry && (
                <p className="text-[12px] text-slate-500 mt-0.5 truncate">
                  Người upload: <span className="font-semibold text-slate-700">{selectedLogEntry.hoTen}</span> ({selectedLogEntry.maGV}) · Thời gian: {formatUploadTime(selectedLogEntry.thoiGian)}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setLogDuty(null);
              setSelectedLogEntry(null);
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 cursor-pointer"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          {selectedLogEntry ? (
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
                {selectedLogEntry.chiTiet.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-500">
                      Không có dữ liệu chi tiết cho lượt upload này.
                    </td>
                  </tr>
                ) : (
                  selectedLogEntry.chiTiet.map((row, idx) => (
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
                        {Number(row.tongTietQC ?? 0).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{row.dienGiai1 || '—'}</td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{row.dienGiai2 || '—'}</td>
                      <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">{row.dienGiai3 || '—'}</td>
                      <td className="py-2 px-3 whitespace-nowrap">{row.ghiChu || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[12px]">
                <tr>
                  <th className="py-2.5 px-3 text-center border-r border-slate-200 w-14">STT</th>
                  <th className="py-2.5 px-3 text-center border-r border-slate-200 w-32">Mã GV</th>
                  <th className="py-2.5 px-3 border-r border-slate-200 min-w-[170px]">Tên</th>
                  <th className="py-2.5 px-3 border-r border-slate-200 min-w-[240px]">Nội dung</th>
                  <th className="py-2.5 px-3 text-center border-r border-slate-200 w-44">Thời gian</th>
                  <th className="py-2.5 px-3 text-center border-slate-200 min-w-[190px]">Chi tiết nội dung upload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoadingLogs ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      Đang tải nhật ký upload...
                    </td>
                  </tr>
                ) : dutyLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      Chưa có nhật ký upload nào cho biểu mẫu {logDuty.maCV}.
                    </td>
                  </tr>
                ) : (
                  dutyLogs.map((log, idx) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 text-center font-mono text-slate-500 border-r border-slate-100 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800 border-r border-slate-100 whitespace-nowrap">
                        {log.maGV || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 border-r border-slate-100 whitespace-nowrap">
                        {stripAcademicTitle(log.hoTen || '') || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 border-r border-slate-100">
                        <div className="font-medium text-slate-800">{log.noiDung}</div>
                        <div className="flex items-center gap-2 flex-wrap mt-1">
                          {log.tenFile && (
                            <span className="keep-btn-text text-[11.5px] font-mono text-slate-500">{log.tenFile}</span>
                          )}
                          {log.activeCount > 0 ? (
                            <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                              Đang có {log.activeCount} dòng
                            </span>
                          ) : log.isDeleted ? (
                            <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                              Đã xóa dữ liệu
                            </span>
                          ) : (
                            <span className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[11px] font-medium">
                              Đã thay thế (0 dòng)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-[12px] text-slate-600 border-r border-slate-100 whitespace-nowrap tabular-nums">
                        {formatUploadTime(log.thoiGian)}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedLogEntry(log)}
                            className="keep-btn inline-flex items-center justify-center gap-1.5 h-[28px] px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[12px] font-medium cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span className="keep-btn-text">
                              Xem chi tiết ({log.chiTiet.length || log.soDong} dòng)
                            </span>
                          </button>
                          {canDeleteUploaded && log.activeCount > 0 && (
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
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setLogDuty(null);
              setSelectedLogEntry(null);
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
    if (!detailDuty) return [];
    const targetCode = String(detailDuty.maCV || '').trim().toUpperCase();
    const sourceList = detailSource === 'mau_import' ? accountScopedRecords : scopedRecords;
    return sourceList.filter(
      (r) => String(r.maCV || '').trim().toUpperCase() === targetCode
    );
  }, [detailDuty, detailSource, accountScopedRecords, scopedRecords]);

  const detailModal = detailDuty && (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={() => setDetailDuty(null)}
    >
      <div
        className="bg-white w-full max-w-6xl max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold text-slate-900 truncate">
              {detailSource === 'mau_import'
                ? `Dữ liệu đã upload: ${detailDuty.maCV} — ${detailDuty.tenCV} (${detailRecords.length} bản ghi)`
                : `Chi tiết kê khai: ${detailDuty.maCV} — ${detailDuty.tenCV} (${detailRecords.length} bản ghi)`}
            </h3>
            {detailSource === 'mau_import' && currentAccount && (
              <p className="text-[12px] text-slate-500 mt-0.5 truncate">
                Tài khoản: <span className="font-semibold text-slate-700">{currentAccount.fullName}</span> ({currentAccount.departmentName})
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setDetailDuty(null)}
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
                <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 1</th>
                <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 2</th>
                <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 3</th>
                <th className="py-2.5 px-3">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {detailRecords.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-500">
                    {detailSource === 'mau_import'
                      ? `Tài khoản hiện tại chưa có dữ liệu đã upload cho mã ${detailDuty.maCV}.`
                      : `Chưa có bản ghi nào được nhập cho mã ${detailDuty.maCV}.`}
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
                        {duty.tenCV || r.tenCongViec || r.tenHocPhan}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono font-semibold border-r border-slate-100 tabular-nums">
                        {qty.toLocaleString('vi-VN')}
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
          </table>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={() => setDetailDuty(null)}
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
                <button
                  type="button"
                  disabled={exportingCode === detailDuty.maCV}
                  onClick={() => handleExportRowTemplate(detailDuty)}
                  className="h-[32px] px-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 hover:border-slate-300 text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>{exportingCode === detailDuty.maCV ? 'Đang tải...' : 'Tải mẫu'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenImportForDuty(detailDuty)}
                  className="h-[32px] px-3.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#005325] border border-emerald-200 hover:border-emerald-300 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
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
                      <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 1</th>
                      <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 2</th>
                      <th className="py-2.5 px-3 border-r border-slate-200">Diễn giải 3</th>
                      <th className="py-2.5 px-3">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailRecords.length === 0 ? (
                      <tr>
                        <td colSpan={canDeleteUploaded ? 14 : 13} className="py-12 text-center text-slate-500">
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
                                  disabled={isApproved}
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
                </table>
              </div>
              {canDeleteUploaded && detailRecords.length > 0 && (
                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[12px] text-slate-500">
                  Tick chọn các dòng cần xóa ở cột đầu tiên rồi bấm <strong>Xóa đã chọn</strong> ở góc trên bên phải.
                </div>
              )}
            </div>
          </div>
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
                  className="h-[32px] px-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 hover:border-slate-300 text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>{exportingCode === previewDuty.maCV ? 'Đang tải...' : 'Tải mẫu'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenImportForDuty(previewDuty)}
                  className="h-[32px] px-3.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#005325] border border-emerald-200 hover:border-emerald-300 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import</span>
                </button>
              </div>
            </div>

            {/* Bảng xem cấu trúc mẫu dạng 1 trang đầy đủ */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs shrink-0">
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
                                ? 'bg-[#FFFF99] text-slate-900'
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
                            const alignClass =
                              previewModel.columns[cIdx]?.align === 'center'
                                ? 'text-center'
                                : previewModel.columns[cIdx]?.align === 'right'
                                ? 'text-right'
                                : 'text-left';
                            return (
                              <td
                                key={cIdx}
                                className={`py-2.5 px-3 border-r border-slate-100 whitespace-nowrap text-slate-700 ${alignClass}`}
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
                Hiển thị dòng giảng viên mẫu đầu tiên theo phạm vi; khi bấm <strong>Tải mẫu</strong> hệ thống xuất toàn bộ danh sách giảng viên kèm công thức Excel.
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex-1 min-w-0 min-h-0 bg-slate-50/50 overflow-y-auto p-4 sm:p-6">
        <div className="space-y-4">
          {/* Header bar */}
          <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#005325] shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-[16px] font-bold text-slate-900">
                  Mẫu import — Công tác khác
                </h2>
                <span className="text-[12px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 tabular-nums">
                  {filteredTemplateDuties.length}/{visibleDuties.length} mẫu
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="search"
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder="Tìm mã CV hoặc tên biểu mẫu..."
                className="h-[34px] px-3 rounded-lg border border-slate-300 bg-white text-[12.5px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#005325] w-56"
              />
              <button
                type="button"
                onClick={() => onChangeMode('tong_quan')}
                className="h-[34px] px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Layers className="w-4 h-4" />
                <span>Xem Thống kê</span>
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

          {/* Template List Table: STT, Mã CV, Tên biểu mẫu, Trạng thái, Thao tác */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs shrink-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-bold text-slate-700 uppercase tracking-wide">
                    <th className="py-3 px-4 w-16 text-center">STT</th>
                    <th className="py-3 px-4 w-32 text-center">Mã CV</th>
                    <th className="py-3 px-4">Tên biểu mẫu</th>
                    <th className="py-3 px-4 w-36 text-center">Trạng thái</th>
                    <th className="py-3 px-4 w-72 text-center">Thao tác</th>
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
                      const isUploaded = uploadedCodeSet.has(codeUpper);
                      return (
                        <tr key={duty.maCV} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-4 text-center font-mono font-semibold text-slate-600 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span className="keep-btn-text inline-flex items-center px-2.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[12px] font-bold text-slate-800">
                              {duty.maCV}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-900">
                            Mẫu import {duty.tenCV}
                          </td>
                          <td className="py-2.5 px-4 text-center whitespace-nowrap">
                            {isUploaded ? (
                              <span className="keep-btn-text inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11.5px] font-semibold">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Đã upload</span>
                              </span>
                            ) : (
                              <span className="keep-btn-text inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[11.5px] font-medium">
                                Chưa upload
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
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
                                disabled={exportingCode === duty.maCV}
                                onClick={() => handleExportRowTemplate(duty)}
                                className="keep-btn inline-flex items-center justify-center gap-1.5 h-[30px] px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 hover:border-slate-300 text-[12px] font-medium cursor-pointer transition-colors disabled:opacity-60 shrink-0"
                                title={`Tải file Excel mẫu cho ${duty.tenCV} (${duty.maCV})`}
                              >
                                <Download className="w-3.5 h-3.5 text-slate-500" />
                                <span className="keep-btn-text">{exportingCode === duty.maCV ? 'Đang tải...' : 'Tải mẫu'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenImportForDuty(duty)}
                                className="keep-btn inline-flex items-center justify-center gap-1.5 h-[30px] px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#005325] border border-emerald-200 hover:border-emerald-300 text-[12px] font-semibold cursor-pointer transition-colors shrink-0"
                                title={`Import Excel cho ${duty.tenCV} (${duty.maCV})`}
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span className="keep-btn-text">Import</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedLogEntry(null);
                                  setLogDuty(duty);
                                  fetchUploadLogs();
                                }}
                                className="keep-btn inline-flex items-center justify-center gap-1.5 h-[30px] px-2.5 rounded-lg bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 hover:border-indigo-200 text-[12px] font-medium cursor-pointer transition-colors shrink-0"
                                title={`Xem nhật ký upload của ${duty.tenCV} (${duty.maCV})`}
                              >
                                <History className="w-3.5 h-3.5 text-slate-500" />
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

  // =========================================================
  // CHẾ ĐỘ 1: TỔNG QUAN (Bộ lọc Mã CV & Tên công việc + Báo cáo số Khoa hoàn thiện)
  // =========================================================
  const completedJobsCount = dutyProgressList.filter((item) => item.completedCount > 0).length;

  return (
    <div className="flex-1 min-w-0 min-h-0 bg-slate-50/50 overflow-y-auto p-4 sm:p-6">
      <div className="space-y-4">
        {/* 1. Thanh Bộ lọc theo Mã CV và Tên công việc */}
        <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-2xs shrink-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#1a73e8] shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-slate-900">
                  Thống kê tiến độ hoàn thiện theo công việc
                </h2>
                <p className="text-[12px] text-slate-500">
                  Theo dõi số lượng Khoa đã hoàn thiện nhập liệu ({faculties.length} Khoa trực thuộc) · Đã phát sinh dữ liệu ở{' '}
                  <span className="font-semibold text-[#005325]">{completedJobsCount}/{dutyProgressList.length}</span> công việc
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportOverviewProgressExcel}
                className="h-[34px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 border border-amber-500 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileDown className="w-4 h-4" />
                <span>Xuất Excel</span>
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

          {/* Bộ lọc Mã CV + Tên công việc */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
            <div className="sm:col-span-4">
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                Lọc theo Mã CV
              </label>
              <select
                value={filterMaCV}
                onChange={(e) => setFilterMaCV(e.target.value)}
                className="w-full h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-800 focus:outline-none focus:border-[#1a73e8]"
              >
                <option value="ALL">Tất cả Mã CV ({visibleDuties.length})</option>
                {visibleDuties.map((d) => (
                  <option key={d.maCV} value={String(d.maCV).trim().toUpperCase()}>
                    {d.maCV} — {d.tenCV}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-6">
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                Lọc theo Tên công việc
              </label>
              <input
                type="search"
                value={filterTenCV}
                onChange={(e) => setFilterTenCV(e.target.value)}
                placeholder="Nhập tên công việc cần lọc (VD: Đồ án, Coi thi, Tuyển sinh, Cố vấn...)"
                className="w-full h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1a73e8]"
              />
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="button"
                onClick={() => {
                  setFilterMaCV('ALL');
                  setFilterTenCV('');
                }}
                disabled={filterMaCV === 'ALL' && !filterTenCV}
                className="w-full h-[36px] px-3 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Bảng báo cáo tiến độ hoàn thiện theo từng công việc */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs shrink-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-bold text-slate-700 uppercase tracking-wide">
                  <th className="py-3 px-3 text-center w-14">STT</th>
                  <th className="py-3 px-3 text-center w-28">Mã CV</th>
                  <th className="py-3 px-3 min-w-[220px]">Tên công việc</th>
                  <th className="py-3 px-3 text-center w-44">Khoa đã hoàn thiện</th>
                  <th className="py-3 px-3 min-w-[220px]">Danh sách Khoa đã hoàn thiện</th>
                  <th className="py-3 px-3 min-w-[220px]">Khoa chưa có dữ liệu</th>
                  <th className="py-3 px-3 text-right w-28">Số dòng / Giờ QC</th>
                  <th className="py-3 px-3 text-center w-24">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dutyProgressList.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      Không tìm thấy công việc nào khớp điều kiện lọc.
                    </td>
                  </tr>
                ) : (
                  dutyProgressList.map((item, idx) => {
                    const ratio =
                      item.totalFaculties > 0
                        ? Math.round((item.completedCount / item.totalFaculties) * 100)
                        : 0;
                    const isAllDone =
                      item.totalFaculties > 0 && item.completedCount === item.totalFaculties;

                    return (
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
                          <div className="flex flex-col items-center gap-1">
                            <span
                              className={`keep-btn-text inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-bold tabular-nums border ${
                                isAllDone
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : item.completedCount > 0
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {isAllDone && <CheckCircle2 className="w-3.5 h-3.5" />}
                              <span>
                                {item.completedCount} / {item.totalFaculties} Khoa
                              </span>
                            </span>
                            <div className="w-28 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isAllDone
                                    ? 'bg-emerald-600'
                                    : item.completedCount > 0
                                    ? 'bg-[#1a73e8]'
                                    : 'bg-slate-300'
                                }`}
                                style={{ width: `${ratio}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {item.completedFaculties.length === 0 ? (
                            <span className="text-[12px] text-slate-400 italic">Chưa có Khoa nào</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {item.completedFaculties.map((f) => (
                                <span
                                  key={f.id}
                                  className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[11.5px] font-medium text-emerald-800"
                                >
                                  {f.shortName}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {item.pendingFaculties.length === 0 ? (
                            <span className="text-[12px] font-semibold text-emerald-700">
                              Đã hoàn thiện đủ
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {item.pendingFaculties.map((f) => (
                                <span
                                  key={f.id}
                                  className="keep-btn-text inline-flex items-center px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11.5px] text-slate-600"
                                >
                                  {f.shortName}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{item.recordCount} dòng</div>
                          <div className="text-[11.5px] text-[#005325] font-semibold">
                            {item.totalQC.toFixed(1)} giờ QC
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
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
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal xem chi tiết danh sách bản ghi của 1 công việc */}
      {detailModal}
    </div>
  );
};
