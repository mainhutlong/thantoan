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
} from 'lucide-react';
import XLSX from 'xlsx-js-style';
import { TeachingRecord } from '../types';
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
  mode: 'tong_quan' | 'mau_import';
  onChangeMode: (tab: 'tong_quan' | 'mau_import') => void;
  records: TeachingRecord[];
  scope: EffectiveUserScope;
  currentPeriodName: string;
  resolvedTemplateFaculty: string;
  onOpenImportForDuty: (duty: JobDutyItem) => void;
  onExportTemplateForDuty: (duty: JobDutyItem) => void | Promise<void>;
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
  const code = (record.maCV || '').trim().toUpperCase();
  const rate = record.quyDoiSoGio ?? duty?.heSoQuyDoi ?? 0;
  const unitLabel = record.dieuKien || duty?.dieuKien || 'đơn vị';
  const qcHours = Number(record.tongTietQC ?? record.tongSoGioTheoCV ?? 0);

  if (code === 'CVHT' || record.phongBanQuanLy === 'co_van_hoc_tap') {
    return {
      dg1: `Lớp: ${record.lopCVHT || '—'}`,
      dg2: `Xếp loại: ${record.xepLoaiCVHT || '—'}`,
      dg3: `Số HK: ${record.soHocKyCVHT ?? 1} · ${qcHours} giờ QC`,
    };
  }

  if (duty?.kieuTinh === 'CREDIT_MULTIPLIER' || code === 'DAC1' || code === 'DAC2') {
    return {
      dg1: `Số TC: ${record.soTinChi ?? 0}`,
      dg2: `Định mức: ${rate} giờ/${unitLabel}`,
      dg3: `Giờ QC: ${qcHours}`,
    };
  }

  if (code === 'CTTS' || record.phongBanQuanLy === 'tuyen_sinh') {
    return {
      dg1: record.diaBanTuyenSinh ? `Địa bàn: ${record.diaBanTuyenSinh}` : `ĐVT: ${unitLabel}`,
      dg2: `Định mức: ${rate} giờ/ngày`,
      dg3: `Giờ QC: ${qcHours}`,
    };
  }

  const tenCv = record.tenCongViec || duty?.tenCV || '';
  const noiDung =
    record.tenHocPhan && record.tenHocPhan !== tenCv
      ? record.tenHocPhan
      : `ĐVT: ${unitLabel}`;

  return {
    dg1: noiDung,
    dg2: `Định mức: ${rate} giờ/${unitLabel}`,
    dg3: `Giờ QC: ${qcHours}`,
  };
};

export const OtherDutiesWorkspace: React.FC<OtherDutiesWorkspaceProps> = ({
  mode,
  onChangeMode,
  records,
  scope,
  currentPeriodName,
  resolvedTemplateFaculty,
  onOpenImportForDuty,
  onExportTemplateForDuty,
}) => {
  const [jobDuties, setJobDuties] = useState<JobDutyItem[]>(INITIAL_JOB_DUTIES);
  const [faculties, setFaculties] = useState<FacultyItem[]>(DEFAULT_FACULTIES);

  // Bộ lọc Tổng quan: Mã CV + Tên công việc
  const [filterMaCV, setFilterMaCV] = useState<string>('ALL');
  const [filterTenCV, setFilterTenCV] = useState<string>('');
  const [detailDuty, setDetailDuty] = useState<JobDutyItem | null>(null);

  // Trạng thái Mẫu import
  const [templateSearch, setTemplateSearch] = useState<string>('');
  const [exportingCode, setExportingCode] = useState<string | null>(null);
  const [previewDuty, setPreviewDuty] = useState<JobDutyItem | null>(null);
  const [previewLiveData, setPreviewLiveData] = useState<TemplateLiveData | undefined>(undefined);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);

  useEffect(() => {
    if (mode !== 'mau_import') {
      setPreviewDuty(null);
    }
  }, [mode]);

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

  const detailRecords = useMemo(() => {
    if (!detailDuty) return [];
    const targetCode = String(detailDuty.maCV || '').trim().toUpperCase();
    return scopedRecords.filter(
      (r) => String(r.maCV || '').trim().toUpperCase() === targetCode
    );
  }, [detailDuty, scopedRecords]);

  // =========================================================
  // CHẾ ĐỘ 2: MẪU IMPORT (STT, Mã CV, Tên biểu mẫu, Thao tác)
  // =========================================================
  if (mode === 'mau_import') {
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

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenImportForDuty(previewDuty)}
                  className="h-[34px] px-3.5 rounded-lg bg-[#005325] hover:bg-[#00421e] text-white border border-[#005325] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import</span>
                </button>
                <button
                  type="button"
                  disabled={exportingCode === previewDuty.maCV}
                  onClick={() => handleExportRowTemplate(previewDuty)}
                  className="h-[34px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 border border-amber-500 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exportingCode === previewDuty.maCV ? 'Đang tải...' : 'Tải mẫu import'}</span>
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
                          {r.map((val, cIdx) => (
                            <td
                              key={cIdx}
                              className="py-2.5 px-3 border-r border-slate-100 whitespace-nowrap text-slate-700"
                            >
                              {val === '' ? <span className="text-slate-400 italic">(nhập liệu)</span> : val}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[12px] text-slate-500">
                Hiển thị dòng giảng viên mẫu đầu tiên theo phạm vi; khi bấm <strong>Tải mẫu import</strong> hệ thống xuất toàn bộ danh sách giảng viên kèm công thức Excel.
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
                <span>Xem Tổng quan</span>
              </button>
            </div>
          </div>

          {/* Template List Table: STT, Mã CV, Tên biểu mẫu, Thao tác */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs shrink-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-bold text-slate-700 uppercase tracking-wide">
                    <th className="py-3 px-4 w-16 text-center">STT</th>
                    <th className="py-3 px-4 w-36 text-center">Mã CV</th>
                    <th className="py-3 px-4">Tên biểu mẫu</th>
                    <th className="py-3 px-4 w-72 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {filteredTemplateDuties.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-500 text-[13px]">
                        {visibleDuties.length === 0
                          ? 'Tài khoản hiện tại chưa được cấp quyền thao tác mẫu import Công tác khác.'
                          : 'Không tìm thấy biểu mẫu phù hợp.'}
                      </td>
                    </tr>
                  ) : (
                    filteredTemplateDuties.map((duty, idx) => (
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
                        <td className="py-2.5 px-4">
                          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleOpenPreview(duty)}
                              className="keep-btn inline-flex items-center justify-center w-[32px] h-[32px] rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-300 hover:border-blue-300 cursor-pointer transition-colors shrink-0"
                              title={`Xem cấu trúc mẫu ${duty.maCV}`}
                              aria-label={`Xem cấu trúc mẫu ${duty.maCV}`}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenImportForDuty(duty)}
                              className="keep-btn inline-flex items-center justify-center gap-1 h-[32px] px-3 rounded-lg bg-[#005325] hover:bg-[#00421e] text-white border border-[#005325] text-[12.5px] font-semibold shadow-2xs cursor-pointer transition-colors shrink-0"
                              title={`Import Excel cho ${duty.tenCV} (${duty.maCV})`}
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span className="keep-btn-text">Import</span>
                            </button>
                            <button
                              type="button"
                              disabled={exportingCode === duty.maCV}
                              onClick={() => handleExportRowTemplate(duty)}
                              className="keep-btn inline-flex items-center justify-center gap-1 h-[32px] px-3 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 border border-amber-500 text-[12.5px] font-semibold shadow-2xs cursor-pointer transition-colors disabled:opacity-60 shrink-0"
                              title={`Tải file Excel mẫu cho ${duty.tenCV} (${duty.maCV})`}
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span className="keep-btn-text">{exportingCode === duty.maCV ? 'Đang tải...' : 'Tải mẫu import'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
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
                  Tổng quan tiến độ hoàn thiện theo công việc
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
                            onClick={() => setDetailDuty(item.duty)}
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
      {detailDuty && (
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
                  Chi tiết kê khai: {detailDuty.maCV} — {detailDuty.tenCV} ({detailRecords.length} bản ghi)
                </h3>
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
                    <th className="py-2.5 px-3 border-r border-slate-200">MGV</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 min-w-[160px]">Tên GV</th>
                    <th className="py-2.5 px-2.5 text-center border-r border-slate-200">HK</th>
                    <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Năm học</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 min-w-[170px]">Đơn vị</th>
                    <th className="py-2.5 px-2.5 text-center border-r border-slate-200">Mã CV</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 min-w-[180px]">Tên CV</th>
                    <th className="py-2.5 px-2.5 text-right border-r border-slate-200">Số lượng</th>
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
                        Chưa có bản ghi nào được nhập cho mã {detailDuty.maCV}.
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
                          : Number(r.soLuong ?? r.soNgayCongTac ?? 1);

                      return (
                        <tr key={r.id} className="hover:bg-blue-50/40">
                          <td className="py-2 px-2.5 text-center font-mono text-slate-500 border-r border-slate-100 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold border-r border-slate-100 whitespace-nowrap">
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
                          <td className="py-2 px-2.5 text-right font-mono font-semibold border-r border-slate-100 tabular-nums">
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
      )}
    </div>
  );
};
