import React, { useState, useMemo, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { FilterSection, FilterState } from './components/FilterSection';
import { StatusBar, StatusCounts } from './components/StatusBar';
import { ActionBar } from './components/ActionBar';
import { DataTable, ColumnFilters } from './components/DataTable';
import { AddRecordModal } from './components/AddRecordModal';
import { ExcelImportModal } from './components/ExcelImportModal';
import { MinutesModal } from './components/MinutesModal';
import { ColumnSettingsModal } from './components/ColumnSettingsModal';
import { FeedbackModal } from './components/FeedbackModal';
import { FeedbackListModal } from './components/FeedbackListModal';
import { HomePage } from './components/HomePage';
import { PaymentRulesModal } from './components/PaymentRulesModal';
import { StatisticsDashboard } from './components/StatisticsDashboard';
import { LecturerProfilesPage } from './components/LecturerProfilesPage';
import { FeedbackPageView } from './components/FeedbackPageView';
import { MinutesPageView } from './components/MinutesPageView';
import { TotalPaymentPage } from './components/TotalPaymentPage';
import { LecturerVerificationPage } from './components/LecturerVerificationPage';
import { FinanceDisbursementPage } from './components/FinanceDisbursementPage';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { AccountPermissionPage } from './components/AccountPermissionPage';
import { TeachingScheduleReport } from './components/TeachingScheduleReport';
import { OtherDutiesWorkspace } from './components/OtherDutiesWorkspace';
import { ResearchScheduleReport } from './components/ResearchScheduleReport';
import { ExamScheduleReport } from './components/ExamScheduleReport';
import { ThesisScheduleReport } from './components/ThesisScheduleReport';
import { AdvisorScheduleReport } from './components/AdvisorScheduleReport';
import { AdmissionScheduleReport } from './components/AdmissionScheduleReport';
import { OtherDutiesScheduleReport } from './components/OtherDutiesScheduleReport';
import { downloadDepartmentExcelTemplateLive, downloadJobDutyExcelTemplateLive, exportDepartmentDataExcel, saveWorkbookToFile } from './utils/excelTemplateGenerator';
import { JobDutyItem } from './data/jobDutyCatalog';
import { findOrganizationUnit, normalizeOrgString } from './data/personnelCatalog';
import { matchesOtherDutyAccountScope, resolveEffectiveUserScope } from './utils/rolePermissions';
import { getClientAuthHeaders } from './utils/authHeaders';
import { SystemUsersPage } from './components/SystemUsersPage';
import { SystemRoleGroupPage } from './components/SystemRoleGroupPage';
import { SystemConfigPage, DEFAULT_PERIODS } from './components/SystemConfigPage';
import { SystemAuditLogPage } from './components/SystemAuditLogPage';
import { UserProfileView } from './components/UserProfileView';
import { TduSsoLoginModal } from './components/TduSsoLoginModal';
import { LoginPage } from './components/LoginPage';
import { useConfirmDelete } from './context/ConfirmDialogContext';
import { INITIAL_VBCC_DATA, INITIAL_TEACHING_DATA, INITIAL_ACCOUNTS } from './data/mockData';
import {
  VbccRecord,
  TeachingRecord,
  AppMode,
  DataQuality,
  UserRole,
  PeriodStatus,
  FeedbackItem,
  PaymentRuleConfig,
  DepartmentUnit,
  UserAccount,
  PaymentPeriod,
} from './types';

export default function App() {
  const { confirmDelete } = useConfirmDelete();
  // App Mode & Persona Role
  const appMode: AppMode = 'teaching_payment';
  // Authentication gate state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const userStr = localStorage.getItem('tdu_auth_user');
      const tokenStr = localStorage.getItem('tdu_token');
      return !!(userStr && tokenStr);
    } catch {
      return false;
    }
  });

  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    try {
      const userStr = localStorage.getItem('tdu_auth_user');
      if (userStr) {
        const u = JSON.parse(userStr);
        const roles: string[] = Array.isArray(u.roles) ? u.roles : (u.vaiTroCode ? [u.vaiTroCode] : []);
        const uEmail = (u.email || '').toLowerCase().trim();
        const uCode = (u.maNhanSu || '').toLowerCase().trim();
        const uDonVi = (u.donVi || '').toLowerCase().trim();
        const uChucVu = (u.chucVu || '').toLowerCase().trim();

        let isCustomAdmin = false;
        try {
          const customRoles = JSON.parse(localStorage.getItem('tdu_custom_role_members') || '{}');
          const adminMembers = customRoles['quan_tri_vien_he_thong'] || [];
          if (
            adminMembers.some(
              (m: any) =>
                (m.email && m.email.toLowerCase().trim() === uEmail) ||
                (m.code && m.code.toLowerCase().trim() === uCode)
            )
          ) {
            isCustomAdmin = true;
          }
          const fullRolesCache = JSON.parse(localStorage.getItem('tdu_roles_state_v3') || '[]');
          const adminObj = fullRolesCache.find((r: any) => r.id === 'quan_tri_vien_he_thong' || r.code === 'QUAN_TRI_VIEN_HE_THONG' || r.id === 1);
          if (adminObj && Array.isArray(adminObj.members)) {
            if (
              adminObj.members.some(
                (m: any) =>
                  (m.email && m.email.toLowerCase().trim() === uEmail) ||
                  (m.code && m.code.toLowerCase().trim() === uCode)
              )
            ) {
              isCustomAdmin = true;
            }
          }
        } catch {}

        if (
          uEmail === 'mnlong@tdu.edu.vn' ||
          uEmail === 'cvdanh@tdu.edu.vn' ||
          uCode === '01067017' ||
          roles.includes('QUAN_TRI_VIEN_HE_THONG') ||
          roles.includes('SUPER_ADMIN') ||
          isCustomAdmin
        ) {
          return 'admin';
        }

        if (
          roles.includes('BAN_GIAM_HIEU') ||
          roles.includes('HOI_DONG_TRUONG') ||
          roles.includes('HOI_DONG_CO_VAN') ||
          roles.includes('LANH_DAO_KHOA') ||
          uDonVi.includes('ban giám hiệu') ||
          uDonVi.includes('hội đồng')
        ) {
          return 'approver';
        }

        if (
          roles.some((r) =>
            r.includes('DAO_TAO') ||
            r.includes('TAI_CHINH') ||
            r.includes('KHAO_THI') ||
            r.includes('TUYEN_SINH') ||
            r.includes('UPLOAD_CVHT') ||
            r.includes('CO_VAN_HOC_TAP') ||
            r.includes('CHUYEN_VIEN_KHOA') ||
            r.includes('UPLOAD_KHOA') ||
            r.includes('TO_CHUC') ||
            r.includes('DBCLGD') ||
            r.includes('QTTB') ||
            r.includes('CTCT')
          ) ||
          uDonVi.includes('đào tạo') ||
          uDonVi.includes('tài chính') ||
          uDonVi.includes('khảo thí') ||
          uDonVi.includes('đảm bảo chất lượng') ||
          uDonVi.includes('tuyển sinh') ||
          uDonVi.includes('ctct') ||
          uDonVi.includes('công tác chính trị') ||
          uDonVi.includes('quản lý sinh viên') ||
          uDonVi.includes('tổ chức') ||
          uDonVi.includes('hành chính') ||
          uChucVu.includes('chuyên viên')
        ) {
          return 'accountant_specialist';
        }

        if (
          roles.some((r) => r.includes('QLKH')) ||
          uDonVi.includes('qlkh') ||
          uDonVi.includes('khoa học')
        ) {
          return 'dean_faculty';
        }

        return 'lecturer';
      }
    } catch {}
    return 'lecturer';
  });

  const [periodStatus, setPeriodStatus] = useState<PeriodStatus>('draft');

  // Accounts & Permission management
  const [accounts, setAccounts] = useState<UserAccount[]>(INITIAL_ACCOUNTS);
  const [currentAccount, setCurrentAccount] = useState<UserAccount>(() => {
    try {
      const userStr = localStorage.getItem('tdu_auth_user');
      if (userStr) {
        const u = JSON.parse(userStr);
        const roles: string[] = Array.isArray(u.roles) ? u.roles : (u.vaiTroCode ? [u.vaiTroCode] : []);
        const uEmail = (u.email || '').toLowerCase().trim();
        const uCode = (u.maNhanSu || '').toLowerCase().trim();
        let isCustomAdmin = false;
        try {
          const customRoles = JSON.parse(localStorage.getItem('tdu_custom_role_members') || '{}');
          const adminMembers = customRoles['quan_tri_vien_he_thong'] || [];
          if (
            adminMembers.some(
              (m: any) =>
                m.email?.toLowerCase().trim() === uEmail ||
                m.code?.toLowerCase().trim() === uCode
            )
          ) {
            isCustomAdmin = true;
          }
          const fullRolesCache = JSON.parse(localStorage.getItem('tdu_roles_state_v3') || '[]');
          const adminObj = fullRolesCache.find((r: any) => r.id === 'quan_tri_vien_he_thong' || r.code === 'QUAN_TRI_VIEN_HE_THONG' || r.id === 1);
          if (adminObj && Array.isArray(adminObj.members)) {
            if (
              adminObj.members.some(
                (m: any) =>
                  m.email?.toLowerCase().trim() === uEmail ||
                  m.code?.toLowerCase().trim() === uCode
              )
            ) {
              isCustomAdmin = true;
            }
          }
        } catch {}

        const uDonVi = (u.donVi || '').toLowerCase().trim();
        const uChucVu = (u.chucVu || '').toLowerCase().trim();

        let mappedRole: UserRole = 'lecturer';
        if (
          uEmail === 'mnlong@tdu.edu.vn' ||
          uEmail === 'lvlinh@tdu.edu.vn' ||
          uEmail.includes('lvlinh') ||
          uEmail === 'cvdanh@tdu.edu.vn' ||
          uCode === '01067017' ||
          roles.includes('QUAN_TRI_VIEN_HE_THONG') ||
          roles.includes('SUPER_ADMIN') ||
          isCustomAdmin
        ) {
          mappedRole = 'admin';
        } else if (
          roles.includes('BAN_GIAM_HIEU') ||
          roles.includes('HOI_DONG_TRUONG') ||
          roles.includes('HOI_DONG_CO_VAN') ||
          roles.includes('LANH_DAO_KHOA') ||
          uDonVi.includes('ban giám hiệu') ||
          uDonVi.includes('hội đồng')
        ) {
          mappedRole = 'approver';
        } else if (
          roles.some((r) =>
            r.includes('DAO_TAO') ||
            r.includes('TAI_CHINH') ||
            r.includes('KHAO_THI') ||
            r.includes('TO_CHUC') ||
            r.includes('DBCLGD') ||
            r.includes('QTTB') ||
            r.includes('CTCT') ||
            r.includes('TUYEN_SINH')
          ) ||
          uDonVi.includes('đào tạo') ||
          uDonVi.includes('tài chính') ||
          uDonVi.includes('khảo thí') ||
          uDonVi.includes('tổ chức') ||
          uDonVi.includes('hành chính') ||
          uChucVu.includes('chuyên viên')
        ) {
          mappedRole = 'accountant_specialist';
        } else if (
          roles.some((r) => r.startsWith('KHOA_') || r.includes('QLKH')) ||
          uDonVi.includes('khoa') ||
          uDonVi.includes('qlkh')
        ) {
          mappedRole = 'dean_faculty';
        } else {
          mappedRole = 'lecturer';
        }

        return {
          id: String(u.id || '1'),
          username: (u.email || 'mnlong@tdu.edu.vn').split('@')[0],
          fullName: u.hoTen || u.name || 'Người dùng TDU',
          email: u.email || 'canbo@tdu.edu.vn',
          role: mappedRole as any,
          departmentName: u.donVi || 'Trường Đại học Tây Đô',
          chucVu: u.chucVu || 'Giảng viên',
          assignedModule: u.chucVu || 'Giảng viên',
          maGV: u.maNhanSu || 'TDU00128',
          status: 'active',
          lastLogin: new Date().toLocaleString('vi-VN'),
          roles: mappedRole === 'admin' && !roles.includes('QUAN_TRI_VIEN_HE_THONG') ? [...roles, 'QUAN_TRI_VIEN_HE_THONG'] : roles,
        };
      }
    } catch {}
    return INITIAL_ACCOUNTS[0];
  });
  const [selectedLecturerMa, setSelectedLecturerMa] = useState<string>(() => currentAccount?.maGV || 'TDU00128');

  // Sidebar state - Default: Open on Desktop (>=1024px), Closed on Mobile (<1024px)
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
  });
  const initialUserScope = resolveEffectiveUserScope(currentAccount, currentRole);
  const [activeSidebarItem, setActiveSidebarItem] = useState<string>(() => initialUserScope.defaultSidebarItem);

  // Department Unit Selection ('all' | 'dao_tao' | 'khao_thi' | 'tuyen_sinh' | 'nckh' | 'cong_tac_khac')
  const [selectedDepartment, setSelectedDepartment] = useState<DepartmentUnit>(() => initialUserScope.defaultDepartment);

  // NCKH Sub-Tabs ('all' | 'bai_bao' | 'seminar' | 'de_tai')
  const [nckhTab, setNckhTab] = useState<'all' | 'bai_bao' | 'seminar' | 'de_tai'>('all');

  // Công tác khác Sub-Tabs: 'tong_quan' (Thống kê) | 'mau_import' (Mẫu import) | 'xem_chi_tiet' (Tổng quan) | 'nhat_ky' (Nhật ký hệ thống)
  const [otherDutiesTab, setOtherDutiesTab] = useState<'tong_quan' | 'mau_import' | 'xem_chi_tiet' | 'nhat_ky'>(() => initialUserScope.defaultOtherDutiesTab);
  const [importTargetDepartment, setImportTargetDepartment] = useState<DepartmentUnit | null>(null);
  const [importTargetDuty, setImportTargetDuty] = useState<JobDutyItem | null>(null);

  // Top Filter state - Khoa, Năm học, Học kỳ, Tên giảng viên, Môn giảng dạy
  const [filters, setFilters] = useState<FilterState>({
    department: 'all',
    faculty: 'all',
    academicYear: '2026 - 2027',
    semester: 'Học kỳ 1',
    paymentPhase: 'all',
    degreeLevel: 'all',
    activityType: 'all',
    dataQuality: 'all',
    lecturerName: '',
    subjectName: '',
  });

  // Payment periods management (Lưu trữ và phân loại dữ liệu theo đợt)
  const [periods, setPeriods] = useState<PaymentPeriod[]>(DEFAULT_PERIODS);
  const [currentPeriodId, setCurrentPeriodId] = useState<string>('period-hk1-2026-2027');
  const currentPeriodName = periods.find((p) => p.id === currentPeriodId)?.name || 'Học kỳ 1 2026-2027';

  // Column level filter inputs
  const [columnFilters, setColumnFilters] = useState<ColumnFilters>({
    hoTen: '',
    ngaySinh: '',
    soCCCD: '',
    col5: '',
    col6: '',
    col7: '',
    col8: '',
    nguoiThucHien: '',
  });

  // Khối Công tác khác lưu đồng bộ với bảng thanh_toan_cong_tac_khac trên MySQL
  const isOtherDutyDept = (dept?: string) =>
    Boolean(dept && ['khao_thi', 'tuyen_sinh', 'co_van_hoc_tap', 'do_an', 'cong_tac_khac'].includes(dept));

  // Data lists (xóa sẵn dữ liệu mẫu Công tác khác để người dùng thực hiện quy trình từ dữ liệu sạch)
  const [teachingList, setTeachingList] = useState<TeachingRecord[]>(() =>
    INITIAL_TEACHING_DATA.filter(
      (r) => !['khao_thi', 'tuyen_sinh', 'co_van_hoc_tap', 'do_an', 'cong_tac_khac'].includes(r.phongBanQuanLy)
    )
  );

  const [rolesVersion, setRolesVersion] = useState(0);

  useEffect(() => {
    const onRolesUpdated = () => setRolesVersion((v) => v + 1);
    window.addEventListener('tdu-roles-updated', onRolesUpdated);
    return () => window.removeEventListener('tdu-roles-updated', onRolesUpdated);
  }, []);

  const currentUserScope = useMemo(
    () => resolveEffectiveUserScope(currentAccount, currentRole),
    [currentAccount, currentRole, rolesVersion]
  );

  // Sync Other Duties data from MySQL DB API (thanh_toan_cong_tac_khac)
  const fetchOtherDutiesFromDb = useCallback(async () => {
    try {
      const res = await fetch('/api/other-duties');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const dbRecords: TeachingRecord[] = json.data.map((row: any) => {
          const gioQC = Number(row.gio_quy_chuan) || 0;
          const donGia = Number(row.don_gia) || 150000;
          const thanhTien = Number(row.thanh_tien) || Math.round(gioQC * donGia);
          const noiDung = row.noi_dung_cong_tac || row.dm_ten_cv || 'Công tác khác';
          return {
            id: `other-duty-${row.id}`,
            tt: Number(row.stt_file) || Number(row.id),
            maGV: row.ma_giang_vien || '',
            hoTen: row.ho_ten || '',
            ngaySinh: '',
            soCCCD: '',
            hocHamHocVi: row.hoc_vi || 'ThS',
            khoaBoMon: row.don_vi || 'Trường ĐH Tây Đô',
            phongBanQuanLy: (row.phong_ban_quan_ly || 'cong_tac_khac') as TeachingRecord['phongBanQuanLy'],
            maCV: row.ma_cong_viec || '',
            tenCongViec: noiDung,
            nhomCongViec: row.dm_nhom_hien_thi || '',
            loaiHoatDong: row.dm_nhom_hien_thi || noiDung,
            tenHocPhan: noiDung,
            maLopHocPhan: `CTK_${row.ma_cong_viec || 'KHAC'}_${row.id}`,
            soLuong: Number(row.so_luong ?? 0) || 0,
            soTinChi: Number(row.so_tin_chi) || 0,
            donViTinh: row.don_vi_tinh || 'Lần',
            quyDoiSoGio: Number(row.dm_he_so_gio) || 1,
            soNgayCongTac: Number(row.so_luong ?? 0) || 0,
            dienGiai1: row.dien_giai_1 || undefined,
            dienGiai2: row.dien_giai_2 || undefined,
            dienGiai3: row.dien_giai_3 || undefined,
            lopCVHT: row.lop_cvht || undefined,
            xepLoaiCVHT: row.xep_loai_cvht || undefined,
            soSinhVien: Number(row.so_sinh_vien) || 0,
            soHocKyCVHT: Number(row.so_hoc_ky_cvht) || 1,
            diaBanTuyenSinh: row.dia_ban_tuyen_sinh || undefined,
            tongSoGioTheoCV: gioQC,
            tongTietQC: gioQC,
            donGiaTiet: donGia,
            tongTienThuLao: thanhTien,
            thueTNCN: Math.round(thanhTien * 0.1),
            thucNhan: Math.round(thanhTien * 0.9),
            trangThai: 'da_so_hoa',
            dotId: row.dot_id ? Number(row.dot_id) : undefined,
            dotThanhToan: row.dot_thanh_toan || currentPeriodName,
            hocKy: row.dot_hoc_ky || undefined,
            namHoc: row.dot_nam_hoc || undefined,
            ghiChuThongTin: row.ghi_chu || undefined,
            importerEmail: row.importer_email || undefined,
            importerMaGV: row.importer_ma_gv || undefined,
            importerName: row.importer_name || undefined,
            importFileName: row.import_file_name || undefined,
            importTime: row.import_time || undefined,
            approvalStatus: row.trang_thai_duyet || 'CHO_DUYET',
          };
        });

        setTeachingList((prev) => {
          const nonOtherDuties = prev.filter(
            (r) => !['khao_thi', 'tuyen_sinh', 'co_van_hoc_tap', 'do_an', 'cong_tac_khac'].includes(r.phongBanQuanLy)
          );
          return [...nonOtherDuties, ...dbRecords];
        });
      }
    } catch (err) {
      console.warn('Chưa thể kết nối API /api/other-duties (chế độ offline):', err);
    }
  }, [currentPeriodName]);

  useEffect(() => {
    fetchOtherDutiesFromDb();
  }, [fetchOtherDutiesFromDb]);

  // Đồng bộ phân quyền từ MySQL Database qua API /api/roles
  useEffect(() => {
    fetch('/api/roles')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success && Array.isArray(data.data) && data.data.length > 0) {
          try {
            const cached = localStorage.getItem('tdu_roles_state_v3');
            let parsed: any[] = [];
            if (cached) {
              try {
                parsed = JSON.parse(cached);
              } catch {}
            }
            if (!Array.isArray(parsed)) parsed = [];

            // 1. Cập nhật các vai trò hiện có trong parsed
            const updated = parsed.map((r: any) => {
              const fromApi = data.data.find(
                (d: any) =>
                  d.code?.toLowerCase() === r.code?.toLowerCase() ||
                  d.name?.toLowerCase() === r.name?.toLowerCase() ||
                  String(d.id) === String(r.id)
              );
              if (fromApi) {
                const apiMembers = Array.isArray(fromApi.members) ? fromApi.members : [];
                return {
                  ...r,
                  name: fromApi.name || r.name,
                  members: apiMembers,
                  disabledPermissions: Array.isArray(r.disabledPermissions) ? r.disabledPermissions : [],
                };
              }
              return r;
            });

            // 2. Tự động bổ sung các vai trò từ MySQL nếu chưa có trong parsed
            data.data.forEach((d: any) => {
              const alreadyExists = updated.some(
                (u: any) =>
                  u.code?.toLowerCase() === d.code?.toLowerCase() ||
                  String(u.id) === String(d.id) ||
                  u.name?.toLowerCase() === d.name?.toLowerCase()
              );
              if (!alreadyExists) {
                updated.push({
                  id: String(d.id),
                  name: d.name,
                  code: d.code,
                  description: d.description || `Nhóm vai trò ${d.name} trên hệ thống TDU.`,
                  dotColor: d.dotColor || '#2563eb',
                  badgeBg: d.badgeBg || '#eff6ff',
                  badgeText: d.badgeText || '#2563eb',
                  members: Array.isArray(d.members) ? d.members : [],
                  disabledPermissions: Array.isArray(d.disabledPermissions) ? d.disabledPermissions : [],
                });
              }
            });

            localStorage.setItem('tdu_roles_state_v3', JSON.stringify(updated));
          } catch {}

          const adminRole = data.data.find(
            (r: any) =>
              r.code === 'QUAN_TRI_VIEN_HE_THONG' ||
              r.id === 1 ||
              r.id === 'quan_tri_vien_he_thong'
          );
          if (adminRole && Array.isArray(adminRole.members)) {
            const myEmail = (currentAccount?.email || '').toLowerCase().trim();
            const myCode = (currentAccount?.maGV || '').toLowerCase().trim();
            const isMemberAdmin = adminRole.members.some(
              (m: any) =>
                (m.email && m.email.toLowerCase().trim() === myEmail) ||
                (m.code && m.code.toLowerCase().trim() === myCode) ||
                (m.id && String(m.id) === String(currentAccount?.id))
            );
            if (isMemberAdmin) {
              if (currentRole !== 'admin') {
                setCurrentRole('admin');
              }
              setCurrentAccount((prev) => {
                const existingRoles = (prev as any).roles || [];
                const updatedRoles = existingRoles.includes('QUAN_TRI_VIEN_HE_THONG')
                  ? existingRoles
                  : [...existingRoles, 'QUAN_TRI_VIEN_HE_THONG'];
                return {
                  ...prev,
                  role: 'admin' as any,
                  roles: updatedRoles,
                };
              });

              // Cập nhật tdu_auth_user trong localStorage
              try {
                const authStr = localStorage.getItem('tdu_auth_user');
                if (authStr) {
                  const authUser = JSON.parse(authStr);
                  if (
                    authUser.email?.toLowerCase().trim() === myEmail ||
                    authUser.maNhanSu?.toLowerCase().trim() === myCode
                  ) {
                    const rList = Array.isArray(authUser.roles) ? authUser.roles : [];
                    if (!rList.includes('QUAN_TRI_VIEN_HE_THONG')) {
                      authUser.roles = [...rList, 'QUAN_TRI_VIEN_HE_THONG'];
                      localStorage.setItem('tdu_auth_user', JSON.stringify(authUser));
                    }
                  }
                }
              } catch {}
            }
          }
        }
      })
      .catch((err) => {
        console.warn('Could not sync /api/roles on mount:', err);
      });
  }, [currentAccount?.email, currentAccount?.maGV]);

  // Selected row IDs for bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Pagination
  const [pageSize, setPageSize] = useState<number>(150);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Payment Rules Configuration state (Internal expenditure regulation of Tay Do University)
  const [paymentRules, setPaymentRules] = useState<PaymentRuleConfig>({
    rates: {
      'GS.TS': 260000,
      'PGS.TS': 220000,
      'TS': 180000,
      'ThS': 140000,
      'CN': 120000,
    },
    theoryCoeff: 1.0,
    practiceCoeff: 0.7,
    taxRate: 0.1,
  });

  // Lecturer Feedbacks State
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([
    {
      id: 'fb-1',
      teachingRecordId: 'tdu-tc-1',
      maGV: 'TDU00128',
      hoTen: 'TS. Mai Như Long',
      tenHocPhan: 'Phát triển Hệ thống Thông tin Doanh nghiệp',
      loaiPhanHoi: 'sai_so_tiet',
      noiDung: 'Số tiết thực hành thực tế tại phòng lab máy 30 tiết thay vì 15 tiết. Đã có phiếu xác nhận ký duyệt của Ban chủ nhiệm Khoa CNTT.',
      ngayGui: '12/10/2026 14:30',
      trangThai: 'cho_xu_ly',
    },
    {
      id: 'fb-2',
      teachingRecordId: 'tdu-tc-5',
      maGV: 'TDU00512',
      hoTen: 'ThS. Đặng Thị Hồng Nhung',
      tenHocPhan: 'Tiếng Anh Giao tiếp Chuyên ngành 2',
      loaiPhanHoi: 'sai_he_so',
      noiDung: 'Lớp NNA16B có 75 sinh viên nên hệ số quy mô lớp theo quy chế chi tiêu TDU là 1.2 thay vì 1.1.',
      ngayGui: '11/10/2026 09:15',
      trangThai: 'da_xac_minh',
      phanHoiXuLy: 'Phòng Đào tạo đã đối chiếu danh sách thi thực tế 75 sinh viên và đồng ý áp dụng hệ số 1.2.',
      nguoiXuLy: 'Đại diện Phòng Đào tạo TDU',
      ngayXuLy: '12/10/2026',
    },
  ]);

  // Modal dialog states
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<VbccRecord | TeachingRecord | null>(null);
  const [isAddingInline, setIsAddingInline] = useState<boolean>(false);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [isExcelImportOpen, setIsExcelImportOpen] = useState<boolean>(false);
  const [isSsoModalOpen, setIsSsoModalOpen] = useState<boolean>(false);

  const handleSsoLoginSuccess = (user: any) => {
    if (!user) return;
    const roles: string[] = Array.isArray(user.roles) ? user.roles : (user.vaiTroCode ? [user.vaiTroCode] : []);
    const emailLower = (user.email || '').toLowerCase().trim();
    const uCode = (user.maNhanSu || '').toLowerCase().trim();

    let isCustomAdmin = false;
    try {
      const customRoles = JSON.parse(localStorage.getItem('tdu_custom_role_members') || '{}');
      const adminMembers = customRoles['quan_tri_vien_he_thong'] || [];
      if (
        adminMembers.some(
          (m: any) =>
            m.email?.toLowerCase().trim() === emailLower ||
            m.code?.toLowerCase().trim() === uCode
        )
      ) {
        isCustomAdmin = true;
      }
      const fullRolesCache = JSON.parse(localStorage.getItem('tdu_roles_state_v3') || '[]');
      const adminObj = fullRolesCache.find((r: any) => r.id === 'quan_tri_vien_he_thong' || r.code === 'QUAN_TRI_VIEN_HE_THONG' || r.id === 1);
      if (adminObj && Array.isArray(adminObj.members)) {
        if (
          adminObj.members.some(
            (m: any) =>
              m.email?.toLowerCase().trim() === emailLower ||
              m.code?.toLowerCase().trim() === uCode
          )
        ) {
          isCustomAdmin = true;
        }
      }
    } catch {}

    let mappedRole: UserRole = 'lecturer';
    if (
      emailLower === 'mnlong@tdu.edu.vn' ||
      emailLower === 'cvdanh@tdu.edu.vn' ||
      uCode === '01067017' ||
      roles.includes('QUAN_TRI_VIEN_HE_THONG') ||
      roles.includes('SUPER_ADMIN') ||
      isCustomAdmin
    ) {
      mappedRole = 'admin';
    } else if (roles.includes('BAN_GIAM_HIEU') || roles.includes('LANH_DAO_KHOA') || user.vaiTroCode === 'truong_khoa' || user.vaiTroCode === 'truong_phong') {
      mappedRole = 'approver';
    } else if (
      roles.some((r) =>
        r.includes('DAO_TAO') ||
        r.includes('TAI_CHINH') ||
        r.includes('KHAO_THI') ||
        r.includes('TUYEN_SINH') ||
        r.includes('UPLOAD_CVHT') ||
        r.includes('CO_VAN_HOC_TAP') ||
        r.includes('CHUYEN_VIEN_KHOA') ||
        r.includes('UPLOAD_KHOA') ||
        r.includes('TO_CHUC') ||
        r.includes('DBCLGD')
      ) ||
      (user.donVi || '').toLowerCase().includes('đào tạo') ||
      (user.donVi || '').toLowerCase().includes('tài chính') ||
      (user.donVi || '').toLowerCase().includes('khảo thí') ||
      (user.donVi || '').toLowerCase().includes('đảm bảo chất lượng') ||
      (user.donVi || '').toLowerCase().includes('tuyển sinh') ||
      (user.donVi || '').toLowerCase().includes('ctct') ||
      (user.donVi || '').toLowerCase().includes('công tác chính trị') ||
      (user.donVi || '').toLowerCase().includes('quản lý sinh viên') ||
      (user.chucVu || '').toLowerCase().includes('chuyên viên') ||
      user.vaiTroCode === 'chuyen_vien'
    ) {
      mappedRole = 'accountant_specialist';
    } else if (roles.some((r) => r.includes('PHONG_QLKH')) || user.vaiTroCode === 'tro_ly') {
      mappedRole = 'dean_faculty';
    } else {
      mappedRole = 'lecturer';
    }

    const matchedAccount: UserAccount = {
      id: String(user.id || '1'),
      username: (user.email || 'canbo@tdu.edu.vn').split('@')[0],
      fullName: user.hoTen || user.name || 'Người dùng TDU',
      email: user.email || 'canbo@tdu.edu.vn',
      role: mappedRole as any,
      departmentName: user.donVi || 'Trường Đại học Tây Đô',
      chucVu: user.chucVu || 'Giảng viên',
      assignedModule: user.chucVu || 'Giảng viên',
      maGV: user.maNhanSu || 'TDU00128',
      status: 'active',
      lastLogin: new Date().toLocaleString('vi-VN'),
      roles: mappedRole === 'admin' && !roles.includes('QUAN_TRI_VIEN_HE_THONG') ? [...roles, 'QUAN_TRI_VIEN_HE_THONG'] : roles,
    };
    setCurrentAccount(matchedAccount);
    setCurrentRole(mappedRole);
    if (user.maNhanSu) {
      setSelectedLecturerMa(user.maNhanSu);
    }
    setFilters((prev) => ({ ...prev, faculty: 'all' }));
    setIsAuthenticated(true);

    // Tự động định tuyến ban đầu chuẩn theo đúng phân hệ của tài khoản
    const scope = resolveEffectiveUserScope(matchedAccount, mappedRole);
    setOtherDutiesTab(scope.defaultOtherDutiesTab);
    setSelectedDepartment(scope.defaultDepartment);
    setActiveSidebarItem(scope.defaultSidebarItem);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {}
    try {
      localStorage.removeItem('tdu_auth_user');
      localStorage.removeItem('tdu_token');
    } catch {}
    setIsAuthenticated(false);
  };

  // Xác thực lại phiên đăng nhập thật với Backend (/api/auth/me) khi khởi động
  useEffect(() => {
    let token = '';
    try {
      token = localStorage.getItem('tdu_token') || '';
    } catch {}
    if (token.startsWith('quick-sso-') || token.startsWith('token-')) {
      return;
    }

    fetch('/api/auth/me', {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.success && data?.user) {
          try {
            localStorage.setItem('tdu_auth_user', JSON.stringify(data.user));
          } catch {}
          setCurrentAccount((prev) => ({
            ...prev,
            id: String(data.user.id || prev.id),
            fullName: data.user.hoTen || prev.fullName,
            email: data.user.email || prev.email,
            departmentName: data.user.donVi || prev.departmentName,
            chucVu: data.user.chucVu || prev.chucVu,
            maGV: data.user.maNhanSu || prev.maGV,
            roles: Array.isArray(data.user.roles) ? data.user.roles : prev.roles,
            permissions: Array.isArray(data.user.permissions) ? data.user.permissions : prev.permissions,
          }));
          setIsAuthenticated(true);
        } else if ((res.status === 401 || res.status === 403) && token) {
          try {
            localStorage.removeItem('tdu_auth_user');
            localStorage.removeItem('tdu_token');
          } catch {}
          setIsAuthenticated(false);
        }
      })
      .catch(() => {});
  }, []);
  const [isAppendMode, setIsAppendMode] = useState<boolean>(false);
  const [isMinutesOpen, setIsMinutesOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState<boolean>(false);
  const [targetFeedbackRecord, setTargetFeedbackRecord] = useState<TeachingRecord | null>(null);
  const [isFeedbackListOpen, setIsFeedbackListOpen] = useState<boolean>(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState<boolean>(false);
  const [selectedScheduleMaGV, setSelectedScheduleMaGV] = useState<string | null>(null);
  const [selectedResearchScheduleMaGV, setSelectedResearchScheduleMaGV] = useState<string | null>(null);
  const [selectedExamScheduleMaGV, setSelectedExamScheduleMaGV] = useState<string | null>(null);
  const [selectedThesisScheduleMaGV, setSelectedThesisScheduleMaGV] = useState<string | null>(null);
  const [selectedAdvisorScheduleMaGV, setSelectedAdvisorScheduleMaGV] = useState<string | null>(null);
  const [selectedAdmissionScheduleMaGV, setSelectedAdmissionScheduleMaGV] = useState<string | null>(null);
  const [selectedOtherDutiesScheduleMaGV, setSelectedOtherDutiesScheduleMaGV] = useState<string | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);

  // Role switching
  const handleChangeRole = (role: UserRole) => {
    setCurrentRole(role);
    setIsProfileOpen(false);
    // If switched to lecturer, preset filter to that lecturer for demo ease and open lecturer verification page
    if (role === 'lecturer') {
      setColumnFilters((prev) => ({ ...prev, hoTen: 'Mai Như Long' }));
      setSelectedLecturerMa('TDU00128');
      setActiveSidebarItem('tra_cuu_giang_vien');
    } else {
      setColumnFilters((prev) => ({ ...prev, hoTen: '' }));
    }
  };

  // Switch account user with auto role & view routing
  const handleSwitchUser = (acc: UserAccount) => {
    setCurrentAccount(acc);
    setIsProfileOpen(false);
    if (acc.role === 'admin') {
      setCurrentRole('admin');
    } else if (acc.role === 'tai_chinh') {
      setCurrentRole('accountant_specialist');
      setActiveSidebarItem('chi_tra_tai_chinh');
    } else if (acc.role === 'giang_vien') {
      setCurrentRole('lecturer');
      if (acc.maGV) setSelectedLecturerMa(acc.maGV);
      setActiveSidebarItem('tra_cuu_giang_vien');
    } else if (acc.role.startsWith('upload_')) {
      setCurrentRole('accountant_specialist');
      const dept = acc.role.replace('upload_', '') as DepartmentUnit;
      setActiveSidebarItem('ke_khai_upload');
      setSelectedDepartment(dept);
    }
  };

  // Sidebar item selection with sub-department handling
  const handleSelectSidebarItem = (itemKey: string, department?: DepartmentUnit) => {
    setActiveSidebarItem(itemKey);
    setIsProfileOpen(false);
    setSelectedScheduleMaGV(null);
    setSelectedResearchScheduleMaGV(null);
    setSelectedExamScheduleMaGV(null);
    setSelectedThesisScheduleMaGV(null);
    setSelectedAdvisorScheduleMaGV(null);
    setSelectedAdmissionScheduleMaGV(null);
    setSelectedOtherDutiesScheduleMaGV(null);
    if (department) {
      const normalizedDept: DepartmentUnit =
        ['khao_thi', 'tuyen_sinh', 'co_van_hoc_tap', 'do_an'].includes(department)
          ? 'cong_tac_khac'
          : department;
      setSelectedDepartment(normalizedDept);
    }
    if (itemKey === 'ke_khai_upload') {
      if (department) {
        const normalizedDept: DepartmentUnit =
          ['khao_thi', 'tuyen_sinh', 'co_van_hoc_tap', 'do_an'].includes(department)
            ? 'cong_tac_khac'
            : department;
        setSelectedDepartment(normalizedDept);
      }
    } else if (itemKey === 'nhap_lieu_phu_luc') {
      setSelectedDepartment('all');
    }
  };

  // Toggle period lock / approval
  const handleTogglePeriodLock = () => {
    setPeriodStatus((prev) => {
      if (prev === 'locked') return 'reviewing';
      return 'locked';
    });
  };

  // Helper to match NCKH 3 sub-tabs: Bài báo, Seminar, Nghiên cứu khoa học
  const matchesNckhCategory = (item: TeachingRecord, tab: 'all' | 'bai_bao' | 'seminar' | 'de_tai') => {
    if (tab === 'all') return true;
    const text = `${item.tenHocPhan || ''} ${item.noiDungNCKH || ''} ${item.theLoaiNCKH || ''} ${item.loaiHoatDong || ''} ${item.maLopHocPhan || ''}`.toLowerCase();
    if (tab === 'bai_bao') {
      return text.includes('bài báo') || text.includes('scopus') || text.includes('isi') || text.includes('tạp chí') || text.includes('paper');
    }
    if (tab === 'seminar') {
      return text.includes('seminar') || text.includes('hội thảo') || text.includes('tọa đàm') || text.includes('chuyên đề');
    }
    if (tab === 'de_tai') {
      return text.includes('đề tài') || text.includes('luận văn') || text.includes('thạc sĩ') || text.includes('tiến sĩ') || text.includes('sáng kiến') || (!text.includes('bài báo') && !text.includes('seminar') && !text.includes('hội thảo'));
    }
    return true;
  };

  // Helper dùng chung lọc theo chuyên mục và 5 mục con Công tác khác
  const matchesCurrentSubView = (item: TeachingRecord): boolean => {
    if (selectedDepartment === 'all') return true;
    if (selectedDepartment === 'nckh') {
      if (item.phongBanQuanLy !== 'nckh') return false;
      return nckhTab === 'all' ? true : matchesNckhCategory(item, nckhTab);
    }

    const code = (item.maCV || '').trim().toUpperCase();
    const isExamCode = ['RDTL', 'RDTN', 'CTHK', 'CTHK_SDH', 'CBHK'].includes(code);
    const isAdmissionCode = code === 'CTTS';
    const isAdvisorCode = code === 'CVHT';

    if (selectedDepartment === 'khao_thi') {
      const inDept = item.phongBanQuanLy === 'khao_thi' || (item.phongBanQuanLy === 'cong_tac_khac' && isExamCode);
      return inDept && matchesOtherDutyAccountScope(item, currentAccount, currentUserScope);
    }
    if (selectedDepartment === 'tuyen_sinh') {
      const inDept = item.phongBanQuanLy === 'tuyen_sinh' || (item.phongBanQuanLy === 'cong_tac_khac' && isAdmissionCode);
      return inDept && matchesOtherDutyAccountScope(item, currentAccount, currentUserScope);
    }
    if (selectedDepartment === 'co_van_hoc_tap') {
      const inDept = item.phongBanQuanLy === 'co_van_hoc_tap' || (item.phongBanQuanLy === 'cong_tac_khac' && isAdvisorCode);
      return inDept && matchesOtherDutyAccountScope(item, currentAccount, currentUserScope);
    }
    if (selectedDepartment === 'cong_tac_khac') {
      const inOtherGroup = ['cong_tac_khac', 'khao_thi', 'tuyen_sinh', 'co_van_hoc_tap', 'do_an'].includes(
        item.phongBanQuanLy
      );
      return inOtherGroup && matchesOtherDutyAccountScope(item, currentAccount, currentUserScope);
    }

    return item.phongBanQuanLy === selectedDepartment;
  };

  // Filtered Teaching data
  const filteredTeaching = useMemo(() => {
    return teachingList.filter((item) => {
      // 1. Filter by department & sub-tabs (NCKH 3 tab / Công tác khác 5 mục)
      if (!matchesCurrentSubView(item)) {
        return false;
      }
      // 2. Filter by department in FilterSection (không áp dụng FilterSection phụ khi ở màn hình Công tác khác)
      if (selectedDepartment !== 'cong_tac_khac' && filters.department !== 'all' && item.phongBanQuanLy !== filters.department) {
        return false;
      }
      // 3. Filter by Faculty (Khoa / Bộ môn) — áp dụng cả cho Công tác khác và hỗ trợ đối chiếu tên chuẩn TDU / rút gọn
      if (filters.faculty !== 'all') {
        const selectedUnit = findOrganizationUnit(filters.faculty);
        const itemUnit = findOrganizationUnit(item.khoaBoMon || '');
        const matchesFaculty =
          selectedUnit && itemUnit
            ? selectedUnit.id === itemUnit.id
            : normalizeOrgString(item.khoaBoMon || '') === normalizeOrgString(filters.faculty);
        if (!matchesFaculty) {
          return false;
        }
      }
      // Filter by Academic Year (Năm học)
      if (filters.academicYear !== 'all') {
        const yearNorm = filters.academicYear.replace(/\s+/g, '');
        const itemDot = `${item.dotThanhToan || ''} ${item.namHoc || ''}`.replace(/\s+/g, '');
        if (!itemDot.includes(yearNorm) && !itemDot.includes(filters.academicYear)) {
          return false;
        }
      }
      // Filter by Semester (Học kỳ) — hỗ trợ cả dạng "Học kỳ 1" và "HK1"
      if (filters.semester !== 'all') {
        const semNorm = normalizeOrgString(filters.semester).replace(/\s+/g, '');
        const itemDot = normalizeOrgString(`${item.dotThanhToan || ''} ${item.hocKy || ''}`).replace(/\s+/g, '');
        const semAliases =
          semNorm === 'hocky1'
            ? ['hocky1', 'hk1']
            : semNorm === 'hocky2'
            ? ['hocky2', 'hk2']
            : semNorm === 'hockyhe'
            ? ['hockyhe', 'hkhe']
            : [semNorm];
        if (!semAliases.some((a) => itemDot.includes(a))) {
          return false;
        }
      }
      // Filter by Lecturer Name / Mã GV (Họ tên Giảng viên — hỗ trợ tìm có dấu và không dấu)
      if (filters.lecturerName && filters.lecturerName.trim() !== '') {
        const qRaw = filters.lecturerName.trim().toLowerCase();
        const qNorm = normalizeOrgString(qRaw);
        const hayRaw = `${item.hoTen || ''} ${item.maGV || ''}`.toLowerCase();
        const hayNorm = normalizeOrgString(hayRaw);
        if (!hayRaw.includes(qRaw) && (!qNorm || !hayNorm.includes(qNorm))) {
          return false;
        }
      }
      // Filter by Subject Name / Công việc / Mã CV (hỗ trợ cả Giờ giảng và Công tác khác)
      if (filters.subjectName && filters.subjectName.trim() !== '') {
        const qRaw = filters.subjectName.trim().toLowerCase();
        const qNorm = normalizeOrgString(qRaw);
        const hayRaw = [
          item.tenHocPhan,
          item.tenCongViec,
          item.maCV,
          item.nhomCongViec,
          item.loaiHoatDong,
          item.maLopHocPhan,
          item.nhiemVuKiemNhiem,
          item.lopCVHT,
          item.diaBanTuyenSinh,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        const hayNorm = normalizeOrgString(hayRaw);
        if (!hayRaw.includes(qRaw) && (!qNorm || !hayNorm.includes(qNorm))) {
          return false;
        }
      }
      // 4. Filter by Quality / Status
      if (filters.dataQuality !== 'all' && item.trangThai !== filters.dataQuality) {
        return false;
      }
      // 5. Filter by Activity Type
      if (filters.activityType !== 'all') {
        const act = filters.activityType;
        if (act === 'giang_day' && item.phongBanQuanLy !== 'dao_tao') return false;
        if (act === 'coi_cham_thi' && item.phongBanQuanLy !== 'khao_thi') return false;
        if (act === 'tuyen_sinh' && item.phongBanQuanLy !== 'tuyen_sinh') return false;
        if (act === 'nckh' && item.phongBanQuanLy !== 'nckh') return false;
        if (act === 'co_van_hoc_tap' && item.phongBanQuanLy !== 'co_van_hoc_tap') return false;
      }

      // 6. Column filters
      if (columnFilters.hoTen && !item.hoTen.toLowerCase().includes(columnFilters.hoTen.toLowerCase())) {
        return false;
      }
      if (columnFilters.ngaySinh && !item.ngaySinh.toLowerCase().includes(columnFilters.ngaySinh.toLowerCase())) {
        return false;
      }
      if (columnFilters.soCCCD && !item.soCCCD.includes(columnFilters.soCCCD)) {
        return false;
      }
      if (columnFilters.col5 && !(item.maGV.toLowerCase().includes(columnFilters.col5.toLowerCase()) || item.hocHamHocVi.toLowerCase().includes(columnFilters.col5.toLowerCase()))) {
        return false;
      }
      if (columnFilters.col6 && !(item.tenHocPhan.toLowerCase().includes(columnFilters.col6.toLowerCase()) || item.maLopHocPhan.toLowerCase().includes(columnFilters.col6.toLowerCase()))) {
        return false;
      }
      if (columnFilters.col7 && !String(item.tongTietQC).includes(columnFilters.col7)) {
        return false;
      }
      if (columnFilters.col8 && !String(item.thucNhan).includes(columnFilters.col8)) {
        return false;
      }
      if (columnFilters.nguoiThucHien && !(item.nguoiThucHien || '').toLowerCase().includes(columnFilters.nguoiThucHien.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [teachingList, selectedDepartment, otherDutiesTab, nckhTab, filters, columnFilters, currentAccount, currentUserScope]);

  // Compute summary stats
  const totalQCHours = useMemo(() => {
    return filteredTeaching.reduce((acc, item) => acc + (item.tongTietQC || 0), 0);
  }, [filteredTeaching]);

  const totalPaymentVND = useMemo(() => {
    return filteredTeaching.reduce((acc, item) => acc + (item.thucNhan || 0), 0);
  }, [filteredTeaching]);

  // Compute status counts for StatusBar: Thống kê số lượng Giảng viên và số lượng Khoa
  const statusCounts: StatusCounts = useMemo(() => {
    const lecturerMap = new Map<string, TeachingRecord>();
    const facultySet = new Set<string>();

    teachingList.forEach((r) => {
      const key = (r.maGV || r.hoTen || r.id).trim();
      if (!lecturerMap.has(key)) {
        lecturerMap.set(key, r);
      }
      const fac = (r.khoaBoMon || '').trim();
      if (fac) facultySet.add(fac);
    });

    const uniqueLecturers = Array.from(lecturerMap.values());

    return {
      all: uniqueLecturers.length,
      facultyCount: facultySet.size || (uniqueLecturers.length > 0 ? 8 : 0),
      hop_le: uniqueLecturers.filter((i) => i.trangThai === 'hop_le').length,
      khong_hop_le: uniqueLecturers.filter((i) => i.trangThai === 'khong_hop_le').length,
      trung_lap: uniqueLecturers.filter((i) => i.trangThai === 'trung_lap').length,
      da_so_hoa: uniqueLecturers.filter((i) => i.trangThai === 'da_so_hoa').length,
      chua_day_du: uniqueLecturers.filter((i) => i.trangThai === 'chua_day_du').length,
      chua_so_hoa: uniqueLecturers.filter((i) => i.trangThai === 'chua_so_hoa').length,
    };
  }, [teachingList]);

  // Group by lecturer: Mỗi người chỉ đúng 1 hàng dữ liệu theo yêu cầu
  const lecturerGroups = useMemo(() => {
    const map = new Map<string, TeachingRecord[]>();
    filteredTeaching.forEach((r) => {
      const key = (r.maGV || r.hoTen || r.id).trim();
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    });
    return Array.from(map.entries()).map(([key, recs]) => {
      const primary = recs[0];
      const uniqueSubjects = new Set(
        recs
          .map((r) => (r.tenHocPhan || r.noiDungNCKH || r.tenCongViec || '').trim())
          .filter(Boolean)
      );
      const tongSoMon = uniqueSubjects.size || recs.length;
      const tongSoSinhVien = recs.reduce((sum, r) => sum + (Number(r.soSinhVien) || 0), 0);
      const tongSoTiet = recs.reduce(
        (sum, r) =>
          sum +
          ((Number(r.soTietLT) || 0) + (Number(r.soTietTH) || 0) ||
            Number(r.soGioMonHoc) ||
            Number(r.tongTietQC) ||
            0),
        0
      );
      const tongGioGiangDay = recs.reduce(
        (sum, r) =>
          sum +
          (Number(r.soGioThucGiang) ||
            ((Number(r.soTietLT) || 0) + (Number(r.soTietTH) || 0)) ||
            Number(r.tongTietQC) ||
            0),
        0
      );

      return {
        key,
        maGV: primary.maGV,
        hoTen: primary.hoTen,
        records: recs,
        primaryRecord: primary,
        tongSoMon,
        tongSoSinhVien,
        tongSoTiet,
        tongGioGiangDay,
      };
    });
  }, [filteredTeaching]);

  // Pagination slice of lecturers
  const currentTeachingSlice = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    const slicedLecturers = lecturerGroups.slice(start, start + pageSize);
    return slicedLecturers.flatMap((l) => l.records);
  }, [lecturerGroups, currentPage, pageSize]);

  // Pending feedback count
  const pendingFeedbackCount = useMemo(() => {
    return feedbacks.filter((f) => f.trangThai === 'cho_xu_ly').length;
  }, [feedbacks]);

  // Selection handlers
  const handleToggleSelectAll = () => {
    const currentPageRecordIds = currentTeachingSlice.map((r) => r.id);
    const isAllSelected =
      currentPageRecordIds.length > 0 &&
      currentPageRecordIds.every((id) => selectedIds.includes(id));
    if (isAllSelected) {
      setSelectedIds((prev) => prev.filter((id) => !currentPageRecordIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...currentPageRecordIds])));
    }
  };

  const handleToggleSelectRow = (id: string) => {
    const target = teachingList.find((r) => r.id === id);
    const relatedIds = target?.maGV
      ? teachingList.filter((r) => r.maGV === target.maGV).map((r) => r.id)
      : [id];

    const isSelected = relatedIds.some((rId) => selectedIds.includes(rId));
    if (isSelected) {
      setSelectedIds((prev) => prev.filter((rId) => !relatedIds.includes(rId)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...relatedIds])));
    }
  };

  // CRUD actions
  const handleSaveTeaching = async (record: TeachingRecord) => {
    const currentPeriod = periods.find((p) => p.id === currentPeriodId);
    const withPeriod = {
      ...record,
      dotThanhToan: record.dotThanhToan || currentPeriod?.name || 'Học kỳ 1 2026-2027',
    };
    if (isOtherDutyDept(withPeriod.phongBanQuanLy)) {
      try {
        const res = await fetch('/api/other-duties/batch-import', {
          method: 'POST',
          credentials: 'include',
          headers: getClientAuthHeaders(true, currentAccount),
          body: JSON.stringify({
            department: withPeriod.phongBanQuanLy,
            subgroup: otherDutiesTab,
            replace: false,
            records: [withPeriod],
            file_name: 'Nhap_Thu_Cong_Cong_Tac_Khac',
            dot_name: currentPeriodName,
            importer_email: currentAccount?.email,
            importer_ma_gv: currentAccount?.maGV,
            importer_name: currentAccount?.fullName,
          }),
        });
        const json = await res.json();
        if (json.success) {
          await fetchOtherDutiesFromDb();
          return;
        }
      } catch (err) {
        console.warn('Lỗi lưu Công tác khác đơn lẻ lên DB:', err);
      }
    }
    const exists = teachingList.some((r) => r.id === withPeriod.id);
    if (exists) {
      setTeachingList((prev) => prev.map((r) => (r.id === withPeriod.id ? withPeriod : r)));
    } else {
      setTeachingList((prev) => [withPeriod, ...prev]);
    }
  };

  const handleSaveVbcc = (_record: VbccRecord) => {};

  const handleEditRecord = (record: VbccRecord | TeachingRecord) => {
    setEditingRecord(record);
    setIsAddModalOpen(true);
  };

  const handleDeleteRecord = async (id: string) => {
    const target = teachingList.find((item) => item.id === id);
    if (!target) return;
    const deptName =
      selectedDepartment === 'nckh'
        ? nckhTab === 'bai_bao'
          ? 'Bài báo khoa học'
          : nckhTab === 'seminar'
          ? 'Báo cáo Seminar'
          : nckhTab === 'de_tai'
          ? 'Đề tài NCKH'
          : 'Nghiên cứu khoa học'
        : selectedDepartment === 'khao_thi'
        ? 'Khảo thí'
        : selectedDepartment === 'dao_tao'
        ? 'Giờ giảng'
        : selectedDepartment === 'do_an'
        ? 'Đồ án & Khóa luận'
        : selectedDepartment === 'tuyen_sinh'
        ? 'Tuyển sinh'
        : selectedDepartment === 'co_van_hoc_tap'
        ? 'Cố vấn học tập'
        : selectedDepartment === 'cong_tac_khac'
        ? 'Công tác khác'
        : 'nhiệm vụ này';

    const ok = await confirmDelete({
      title: `Xác nhận xóa dữ liệu [${deptName}]`,
      targetName: `${target.hoTen} (${target.maGV})`,
      targetType: deptName,
      message: `Bạn có chắc chắn muốn xóa bản ghi thù lao ${deptName} của giảng viên này khỏi hệ thống không?`,
      dangerNotice: 'Thao tác này sẽ xóa bản ghi khỏi hệ thống và không thể hoàn tác.',
      confirmText: 'Xóa bản ghi',
    });

    if (!ok) {
      return;
    }

    const maGV = target.maGV;
    const actorQs = new URLSearchParams({
      actor_ma_gv: currentAccount?.maGV || '',
      actor_name: currentAccount?.fullName || '',
      actor_email: currentAccount?.email || '',
      actor_unit: currentAccount?.departmentName || '',
    }).toString();

    if ((isOtherDutyDept(selectedDepartment) || isOtherDutyDept(target.phongBanQuanLy)) && maGV) {
      try {
        const deptForDelete = isOtherDutyDept(selectedDepartment) ? selectedDepartment : target.phongBanQuanLy;
        const res = await fetch(
          `/api/other-duties/lecturer/${encodeURIComponent(maGV)}?department=${deptForDelete}&subgroup=${otherDutiesTab}&${actorQs}`,
          {
            method: 'DELETE',
            credentials: 'include',
            headers: getClientAuthHeaders(false, currentAccount),
          }
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok && json?.message) {
          alert(json.message);
          return;
        }
      } catch (err) {
        console.warn('Lỗi khi xóa dữ liệu Công tác khác của GV trên DB:', err);
      }
    }
    setTeachingList((prev) =>
      prev.filter((item) => {
        if (selectedDepartment === 'nckh' && nckhTab !== 'all') {
          if (item.maGV === maGV && item.phongBanQuanLy === 'nckh') {
            return !matchesNckhCategory(item, nckhTab);
          }
          return true;
        }
        if (selectedDepartment !== 'all') {
          return !(item.maGV === maGV && matchesCurrentSubView(item));
        }
        return maGV ? item.maGV !== maGV : item.id !== id;
      })
    );
    setSelectedIds((prev) =>
      prev.filter((item) => (maGV ? item !== maGV : item !== id))
    );
  };

  const handleRefresh = () => {
    setColumnFilters({
      hoTen: '',
      ngaySinh: '',
      soCCCD: '',
      col5: '',
      col6: '',
      col7: '',
      col8: '',
      nguoiThucHien: '',
    });
    setSelectedDepartment('all');
    setFilters((prev) => ({ ...prev, department: 'all', dataQuality: 'all', faculty: 'all', activityType: 'all' }));
  };

  const handleSaveRules = (newConfig: PaymentRuleConfig) => {
    setPaymentRules(newConfig);
    // Recalculate all records based on updated rates
    setTeachingList((prev) =>
      prev.map((rec) => {
        const rate = newConfig.rates[rec.hocHamHocVi] || 140000;
        const total = Math.round(rec.tongTietQC * rate);
        const tax = Math.round(total * newConfig.taxRate);
        const net = total - tax;
        return {
          ...rec,
          donGiaTiet: rate,
          tongTienThuLao: total,
          thueTNCN: tax,
          thucNhan: net,
        };
      })
    );
  };

  // Feedback Handlers
  const handleSubmitFeedback = (feedback: Omit<FeedbackItem, 'id' | 'ngayGui' | 'trangThai'>) => {
    const newFb: FeedbackItem = {
      ...feedback,
      id: `fb-${Date.now()}`,
      ngayGui: new Date().toLocaleString('vi-VN'),
      trangThai: 'cho_xu_ly',
    };
    setFeedbacks((prev) => [newFb, ...prev]);

    // Mark record with feedback flag
    setTeachingList((prev) =>
      prev.map((rec) =>
        rec.id === feedback.teachingRecordId ? { ...rec, hasFeedback: true, trangThai: 'chua_day_du' } : rec
      )
    );
  };

  const handleUpdateFeedbackStatus = (
    id: string,
    newStatus: FeedbackItem['trangThai'],
    responseNote: string
  ) => {
    setFeedbacks((prev) =>
      prev.map((fb) =>
        fb.id === id
          ? {
              ...fb,
              trangThai: newStatus,
              phanHoiXuLy: responseNote,
              nguoiXuLy: currentRole === 'accountant_specialist' ? 'Phòng Đào tạo TDU' : 'Khoa chuyên môn TDU',
              ngayXuLy: new Date().toLocaleDateString('vi-VN'),
            }
          : fb
      )
    );
  };

  const handleQuickAdjustRecord = (recordId: string) => {
    const rec = teachingList.find((r) => r.id === recordId);
    if (rec) {
      setEditingRecord(rec);
      setIsFeedbackListOpen(false);
      setIsAddModalOpen(true);
    }
  };

  // Load sample data
  const handleLoadSampleData = () => {
    setTeachingList(INITIAL_TEACHING_DATA.filter((r) => !isOtherDutyDept(r.phongBanQuanLy)));
  };

  // Clear data back to empty state
  const handleClearData = async () => {
    if (selectedDepartment !== 'all') {
      const deptName =
        selectedDepartment === 'nckh'
          ? nckhTab === 'bai_bao'
            ? 'Bài báo khoa học'
            : nckhTab === 'seminar'
            ? 'Báo cáo Seminar'
            : nckhTab === 'de_tai'
            ? 'Đề tài NCKH'
            : 'Nghiên cứu khoa học'
          : selectedDepartment === 'khao_thi'
          ? 'Khảo thí'
          : selectedDepartment === 'dao_tao'
          ? 'Đào tạo (Giờ giảng)'
          : selectedDepartment === 'do_an'
          ? 'Đồ án & Khóa luận'
          : selectedDepartment === 'tuyen_sinh'
          ? 'Tuyển sinh'
          : selectedDepartment === 'co_van_hoc_tap'
          ? 'Cố vấn học tập'
          : selectedDepartment === 'cong_tac_khac'
          ? 'Công tác khác'
          : selectedDepartment;
      const ok = await confirmDelete({
        title: `Làm sạch chuyên mục [${deptName}]`,
        targetName: `Chuyên mục: ${deptName}`,
        targetType: 'Toàn bộ chuyên mục',
        message: `Bạn có chắc chắn muốn xóa toàn bộ dữ liệu của chuyên mục [${deptName}] trong đợt này để nhập lại từ đầu không?`,
        dangerNotice: 'CẢNH BÁO: Toàn bộ dữ liệu của chuyên mục này sẽ bị xóa sạch và không thể hoàn tác.',
        confirmText: 'Đồng ý xóa toàn bộ',
      });

      if (!ok) {
        return;
      }

      const actorQs = new URLSearchParams({
        actor_ma_gv: currentAccount?.maGV || '',
        actor_name: currentAccount?.fullName || '',
        actor_email: currentAccount?.email || '',
        actor_unit: currentAccount?.departmentName || '',
      }).toString();

      if (isOtherDutyDept(selectedDepartment)) {
        try {
          const res = await fetch(
            `/api/other-duties/clear?department=${selectedDepartment}&subgroup=${otherDutiesTab}&${actorQs}`,
            {
              method: 'DELETE',
              credentials: 'include',
              headers: getClientAuthHeaders(false, currentAccount),
            }
          );
          const json = await res.json().catch(() => ({}));
          if (!res.ok && json?.message) {
            alert(json.message);
            return;
          }
        } catch (err) {
          console.warn('Lỗi khi xóa bảng Công tác khác DB:', err);
        }
      }
      setTeachingList((prev) => prev.filter((r) => !matchesCurrentSubView(r)));
      setSelectedIds([]);
    } else {
      const ok = await confirmDelete({
        title: 'Làm sạch toàn bộ bảng thanh toán',
        targetName: 'Tất cả các khối / chuyên mục',
        targetType: 'Thao tác nguy hiểm',
        message: 'Bạn có chắc chắn muốn xóa toàn bộ dữ liệu của tất cả các khối để làm lại từ đầu không?',
        dangerNotice: 'CẢNH BÁO: Toàn bộ dữ liệu bảng thanh toán hiện tại sẽ bị chuyển vào Thùng rác (Công tác khác) hoặc xóa khỏi giao diện.',
        confirmText: 'Đồng ý xóa toàn bộ',
      });

      if (!ok) {
        return;
      }
      const actorQs = new URLSearchParams({
        actor_ma_gv: currentAccount?.maGV || '',
        actor_name: currentAccount?.fullName || '',
        actor_email: currentAccount?.email || '',
        actor_unit: currentAccount?.departmentName || '',
      }).toString();
      try {
        const res = await fetch(`/api/other-duties/clear?department=all&${actorQs}`, {
          method: 'DELETE',
          credentials: 'include',
          headers: getClientAuthHeaders(false, currentAccount),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok && json?.message) {
          alert(json.message);
          return;
        }
      } catch (err) {
        console.warn('Lỗi khi xóa toàn bộ bảng Công tác khác DB:', err);
      }
      setTeachingList([]);
      setSelectedIds([]);
    }
  };

  // Xác định phạm vi Khoa để xuất sẵn danh sách GV trong Mẫu import (ưu tiên bộ lọc Khoa đang chọn -> Khoa của tài khoản -> Vai trò Khoa được gán -> Toàn trường)
  const resolvedTemplateFaculty = useMemo(() => {
    if (filters.faculty && filters.faculty !== 'all') {
      return filters.faculty;
    }
    const acctDept = (currentAccount?.departmentName || '').trim();
    const matchedAcctUnit = findOrganizationUnit(acctDept);
    if (matchedAcctUnit?.category === 'khoi_khoa') {
      return matchedAcctUnit.name;
    }
    if (
      acctDept.toLowerCase().startsWith('khoa') ||
      acctDept.toLowerCase().startsWith('bộ môn')
    ) {
      return acctDept;
    }

    const roleHints: string[] = [];
    if (Array.isArray(currentAccount?.roles)) {
      roleHints.push(...currentAccount.roles);
    }
    try {
      const savedRolesRaw = localStorage.getItem('tdu_roles_state_v3');
      const authRaw = localStorage.getItem('tdu_auth_user');
      const authUser = authRaw ? JSON.parse(authRaw) : null;
      const acctEmail = String(currentAccount?.email || authUser?.email || '').trim().toLowerCase();
      const acctCode = String(currentAccount?.maGV || authUser?.maNhanSu || '').trim().toUpperCase();
      if (savedRolesRaw) {
        const parsedRoles = JSON.parse(savedRolesRaw);
        if (Array.isArray(parsedRoles)) {
          for (const roleItem of parsedRoles) {
            const members = Array.isArray(roleItem?.members) ? roleItem.members : [];
            const isMember = members.some(
              (m: any) =>
                (acctEmail && String(m?.email || '').trim().toLowerCase() === acctEmail) ||
                (acctCode && String(m?.code || '').trim().toUpperCase() === acctCode)
            );
            if (isMember) {
              if (roleItem.code) roleHints.push(String(roleItem.code));
              if (roleItem.name) roleHints.push(String(roleItem.name));
            }
          }
        }
      }
    } catch {
      // Bỏ qua lỗi đọc localStorage
    }

    for (const hint of roleHints) {
      const unit = findOrganizationUnit(hint.replace(/_/g, ' '));
      if (unit && unit.category === 'khoi_khoa') {
        return unit.name;
      }
    }

    return 'all';
  }, [filters.faculty, currentAccount, rolesVersion]);

  // Excel Template Download per Department (tự động lấy danh sách người dùng & Mã CV từ MySQL theo Khoa)
  const handleDownloadTemplate = async (templateDept?: DepartmentUnit) => {
    await downloadDepartmentExcelTemplateLive(
      templateDept || selectedDepartment,
      currentPeriodName,
      nckhTab,
      resolvedTemplateFaculty
    );
  };

  const handleExportDataTemplate = () => {
    try {
      exportDepartmentDataExcel(selectedDepartment, filteredTeaching, currentPeriodName);
    } catch (err: any) {
      console.error('Lỗi khi xuất file Excel:', err);
      alert('Không thể xuất file Excel: ' + (err?.message || String(err)));
    }
  };

  const handleImportTeaching = async (
    records: TeachingRecord[],
    isAppend: boolean,
    fileName?: string,
    appendStrategy?: 'skip_existing' | 'upsert_existing' | 'insert_all',
    replaceScope?: 'matched' | 'unit'
  ): Promise<{ success: boolean; inserted?: number; message?: string }> => {
    const effectiveDept = importTargetDepartment || selectedDepartment;
    const effectiveSubgroup = effectiveDept === 'cong_tac_khac' ? 'khoa_quan_ly' : otherDutiesTab;
    const hasOtherDutyRecords = records.some((r) => isOtherDutyDept(r.phongBanQuanLy));
    if (isOtherDutyDept(effectiveDept) || hasOtherDutyRecords) {
      try {
        const res = await fetch('/api/other-duties/batch-import', {
          method: 'POST',
          credentials: 'include',
          headers: getClientAuthHeaders(true, currentAccount),
          body: JSON.stringify({
            department: effectiveDept,
            subgroup: effectiveSubgroup,
            target_ma_cv: importTargetDuty?.maCV,
            replace: !isAppend,
            replace_scope: replaceScope || 'matched',
            append_strategy: isAppend ? appendStrategy || 'skip_existing' : undefined,
            records,
            file_name: fileName || `Import_${importTargetDuty?.maCV || effectiveDept}.xlsx`,
            dot_id: records.find((r) => r.dotId)?.dotId,
            dot_name: currentPeriodName,
            importer_email: currentAccount?.email,
            importer_ma_gv: currentAccount?.maGV,
            importer_name: currentAccount?.fullName,
            importer_unit: currentAccount?.departmentName,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.success) {
          await fetchOtherDutiesFromDb();
          return {
            success: true,
            inserted: json.inserted !== undefined ? Number(json.inserted) : records.length,
            message: json.message,
          };
        }
        return {
          success: false,
          message: json.message || `Lỗi lưu dữ liệu vào MySQL (HTTP ${res.status})`,
        };
      } catch (err: any) {
        console.warn('Lỗi kết nối DB Công tác khác khi import:', err);
        return {
          success: false,
          message: `Không thể kết nối máy chủ Backend/MySQL để lưu dữ liệu (${err?.message || 'Network error'}).`,
        };
      }
    }

    if (isAppend) {
      setTeachingList((prev) => [...prev, ...records]);
    } else {
      if (selectedDepartment !== 'all') {
        // Thay thế chuyên biệt cho chuyên mục/phòng ban (hoặc mục con Công tác khác) đang chọn
        setTeachingList((prev) => {
          const keepOtherDepts = prev.filter((r) => !matchesCurrentSubView(r));
          return [...keepOtherDepts, ...records];
        });
      } else {
        setTeachingList(records);
      }
    }
    return { success: true, inserted: records.length };
  };

  // Bắt buộc đăng nhập bằng SSO: Nếu chưa đăng nhập thì hiển thị giao diện Đăng nhập
  if (!isAuthenticated) {
    return <LoginPage onLoginSuccess={handleSsoLoginSuccess} />;
  }

  return (
    <div className="h-screen h-[100dvh] bg-[#f1f5f9] flex flex-row font-sans text-slate-800 antialiased overflow-hidden min-w-0">
      {/* 1. Left Sidebar: With official TDU logo, title & "Danh mục thống kê" tab */}
      <Sidebar
        isOpen={sidebarOpen}
        activeItem={activeSidebarItem}
        onSelectItem={handleSelectSidebarItem}
        pendingFeedbackCount={pendingFeedbackCount}
        periodStatus={periodStatus}
        currentRole={currentRole}
        selectedDepartment={selectedDepartment}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        currentAccount={currentAccount}
        nckhTab={nckhTab}
        onSelectNckhTab={setNckhTab}
        otherDutiesTab={otherDutiesTab}
        onSelectOtherDutiesTab={setOtherDutiesTab}
      />

      {/* 2. Right Workspace Container: Top Header + Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Header: 1. Icon Thông báo - 2. Icon Chấm hỏi gửi phản hồi - 3. Thông tin cá nhân (Tên và Chức vụ) */}
        <Header
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          currentAccount={currentAccount}
          currentRole={currentRole}
          onChangeRole={handleChangeRole}
          pendingFeedbackCount={pendingFeedbackCount}
          onOpenFeedbacks={() => setIsFeedbackListOpen(true)}
          onSendFeedback={() => setIsFeedbackModalOpen(true)}
          onOpenProfile={() => setIsProfileOpen(true)}
          onOpenSsoModal={() => setIsSsoModalOpen(true)}
          onLogout={handleLogout}
        />

        {/* Main Center Content Zone */}
        <main className="flex-1 flex flex-col min-w-0 bg-white overflow-hidden">
          {activeSidebarItem === 'trang_chu' ? (
            <HomePage
              onNavigate={(itemKey, dept) => handleSelectSidebarItem(itemKey, dept)}
              currentAccount={currentAccount}
              currentRole={currentRole}
            />
          ) : activeSidebarItem === 'nhap_lieu_phu_luc' ? (
            <StatisticsDashboard
              records={teachingList}
              onNavigateToCategory={(dept) => {
                handleSelectSidebarItem('ke_khai_upload', dept);
              }}
            />
          ) : activeSidebarItem === 'tong_thanh_toan' ? (
            <TotalPaymentPage
              records={teachingList}
              currentPeriodName={currentPeriodName}
              onNavigateToLecturerCheck={(maGV) => {
                setSelectedLecturerMa(maGV);
                setActiveSidebarItem('tra_cuu_giang_vien');
              }}
              onNavigateToFinance={() => {
                setActiveSidebarItem('chi_tra_tai_chinh');
              }}
            />
          ) : activeSidebarItem === 'tra_cuu_giang_vien' ? (
            <LecturerVerificationPage
              records={teachingList}
              initialMaGV={selectedLecturerMa}
              currentRole={currentRole}
              currentAccount={currentAccount}
              onSendFeedback={(fb) => {
                const newFb: FeedbackItem = {
                  id: `fb-${Date.now()}`,
                  teachingRecordId: '',
                  maGV: fb.maGV || '',
                  hoTen: fb.hoTen || '',
                  tenHocPhan: fb.tenHocPhan || '',
                  noiDung: fb.noiDung || '',
                  loaiPhanHoi: fb.loaiPhanHoi || 'khac',
                  ngayGui: fb.ngayGui || '',
                  trangThai: 'cho_xu_ly',
                };
                setFeedbacks((prev) => [newFb, ...prev]);
              }}
              onNavigateToFinance={() => {
                setActiveSidebarItem('chi_tra_tai_chinh');
              }}
            />
          ) : activeSidebarItem === 'chi_tra_tai_chinh' ? (
            <FinanceDisbursementPage
              records={teachingList}
              onNavigateToLecturerCheck={(maGV) => {
                setSelectedLecturerMa(maGV);
                setActiveSidebarItem('tra_cuu_giang_vien');
              }}
              onNavigateToTotalPayment={() => {
                setActiveSidebarItem('tong_thanh_toan');
              }}
            />
          ) : activeSidebarItem === 'quan_ly_tai_khoan' || activeSidebarItem === 'ho_so_giang_vien' ? (
            <AccountPermissionPage
              accounts={accounts}
              currentUsername={currentAccount.username}
              onSwitchUser={handleSwitchUser}
              onUpdateAccounts={setAccounts}
            />
          ) : activeSidebarItem === 'he_thong_nguoi_dung' ? (
            <SystemUsersPage scope={currentUserScope} />
          ) : activeSidebarItem === 'he_thong_phan_quyen' ? (
            <SystemRoleGroupPage scope={currentUserScope} />
          ) : activeSidebarItem === 'he_thong_cau_hinh' ? (
            <SystemConfigPage
              periods={periods}
              currentPeriodId={currentPeriodId}
              onSelectPeriod={(id) => {
                setCurrentPeriodId(id);
                setPeriods((prev) =>
                  prev.map((p) => ({ ...p, isCurrent: p.id === id }))
                );
                const found = periods.find((p) => p.id === id);
                if (found) {
                  setFilters((prev) => ({
                    ...prev,
                    academicYear: found.academicYear,
                    semester: found.semester,
                  }));
                }
              }}
              onCreatePeriod={(newPeriod) => {
                setPeriods((prev) => {
                  const updated = newPeriod.isCurrent
                    ? prev.map((p) => ({ ...p, isCurrent: false }))
                    : [...prev];
                  return [newPeriod, ...updated];
                });
                if (newPeriod.isCurrent) {
                  setCurrentPeriodId(newPeriod.id);
                  setFilters((prev) => ({
                    ...prev,
                    academicYear: newPeriod.academicYear,
                    semester: newPeriod.semester,
                  }));
                }
              }}
              onToggleLockPeriod={(id) => {
                setPeriods((prev) =>
                  prev.map((p) =>
                    p.id === id
                      ? { ...p, status: p.status === 'locked' ? 'active' : 'locked' }
                      : p
                  )
                );
              }}
              onDeletePeriod={(id) => {
                setPeriods((prev) => prev.filter((p) => p.id !== id));
              }}
            />
          ) : activeSidebarItem === 'he_thong_nhat_ky' ? (
            <SystemAuditLogPage />
          ) : activeSidebarItem === 'quan_ly_phan_hoi' ? (
            <FeedbackPageView
              feedbacks={feedbacks}
              onUpdateFeedbackStatus={handleUpdateFeedbackStatus}
              onQuickAdjustRecord={handleQuickAdjustRecord}
            />
          ) : activeSidebarItem === 'bien_ban_so_hoa' ? (
            <MinutesPageView
              teachingData={teachingList}
              periodStatus={periodStatus}
              onTogglePeriodLock={handleTogglePeriodLock}
              canManagePeriod={
                currentRole === 'approver' ||
                currentRole === 'accountant_specialist' ||
                currentRole === 'admin'
              }
            />
          ) : selectedResearchScheduleMaGV ? (
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-100">
              <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between shrink-0 sticky top-0 z-40 shadow-xs">
                <button
                  onClick={() => setSelectedResearchScheduleMaGV(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12.5px] font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại danh sách</span>
                </button>
                <span className="text-[12.5px] font-bold text-[#005325]">
                  Chi tiết bảng kê {nckhTab === 'bai_bao' ? 'Bài báo khoa học' : nckhTab === 'seminar' ? 'Báo cáo Seminar & Hội thảo' : nckhTab === 'de_tai' ? 'Đề tài Nghiên cứu khoa học' : 'Nghiên cứu Khoa học'} — Mã GV: {selectedResearchScheduleMaGV}
                </span>
              </div>
              <div className="flex-1 w-full max-w-full min-w-0 overflow-auto p-2">
                <ResearchScheduleReport
                  maGV={selectedResearchScheduleMaGV}
                  records={teachingList}
                  academicYear={filters.academicYear}
                  nckhTab={nckhTab}
                  onSelectNckhTab={setNckhTab}
                  onClose={() => setSelectedResearchScheduleMaGV(null)}
                  onSaveRecords={async (updated) => {
                    if (selectedResearchScheduleMaGV) {
                      try {
                        await fetch('/api/nckh/save-lecturer', {
                          method: 'POST',
                          credentials: 'include',
                          headers: getClientAuthHeaders(true, currentAccount),
                          body: JSON.stringify({
                            ma_giang_vien: selectedResearchScheduleMaGV,
                            records: updated,
                          }),
                        });
                      } catch (err) {
                        console.warn('Lỗi đồng bộ DB ResearchScheduleReport:', err);
                      }
                    }
                    setTeachingList((prev) => {
                      const filtered = prev.filter(
                        (r) => r.maGV !== selectedResearchScheduleMaGV || r.phongBanQuanLy !== 'nckh'
                      );
                      return [...filtered, ...updated];
                    });
                  }}
                />
              </div>
            </div>
          ) : selectedExamScheduleMaGV ? (
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-100">
              <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between shrink-0 sticky top-0 z-40 shadow-xs">
                <button
                  onClick={() => setSelectedExamScheduleMaGV(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12.5px] font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại danh sách</span>
                </button>
                <span className="text-[12.5px] font-bold text-[#005325]">
                  Chi tiết bảng kê Coi thi - Chấm thi - Ra đề — Mã GV: {selectedExamScheduleMaGV}
                </span>
              </div>
              <div className="flex-1 w-full max-w-full min-w-0 overflow-auto p-2">
                <ExamScheduleReport
                  maGV={selectedExamScheduleMaGV}
                  records={teachingList}
                  academicYear={filters.academicYear}
                  onClose={() => setSelectedExamScheduleMaGV(null)}
                  onSaveRecords={(updated) => {
                    setTeachingList((prev) => {
                      const filtered = prev.filter(
                        (r) => r.maGV !== selectedExamScheduleMaGV || r.phongBanQuanLy !== 'khao_thi'
                      );
                      return [...filtered, ...updated];
                    });
                  }}
                />
              </div>
            </div>
          ) : selectedThesisScheduleMaGV ? (
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-100">
              <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between shrink-0 sticky top-0 z-40 shadow-xs">
                <button
                  onClick={() => setSelectedThesisScheduleMaGV(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12.5px] font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại danh sách</span>
                </button>
                <span className="text-[12.5px] font-bold text-[#005325]">
                  Chi tiết bảng kê Hướng dẫn & Chấm Đồ án / KLTN — Mã GV: {selectedThesisScheduleMaGV}
                </span>
              </div>
              <div className="flex-1 w-full max-w-full min-w-0 overflow-auto p-2">
                <ThesisScheduleReport
                  maGV={selectedThesisScheduleMaGV}
                  records={teachingList}
                  academicYear={filters.academicYear}
                  onClose={() => setSelectedThesisScheduleMaGV(null)}
                  onSaveRecords={(updated) => {
                    setTeachingList((prev) => {
                      const filtered = prev.filter(
                        (r) => r.maGV !== selectedThesisScheduleMaGV || r.phongBanQuanLy !== 'do_an'
                      );
                      return [...filtered, ...updated];
                    });
                  }}
                />
              </div>
            </div>
          ) : selectedAdvisorScheduleMaGV ? (
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-100">
              <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between shrink-0 sticky top-0 z-40 shadow-xs">
                <button
                  onClick={() => setSelectedAdvisorScheduleMaGV(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12.5px] font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại danh sách</span>
                </button>
                <span className="text-[12.5px] font-bold text-[#005325]">
                  Chi tiết bảng kê Cố vấn học tập & Quản lý lớp — Mã GV: {selectedAdvisorScheduleMaGV}
                </span>
              </div>
              <div className="flex-1 w-full max-w-full min-w-0 overflow-auto p-2">
                <AdvisorScheduleReport
                  maGV={selectedAdvisorScheduleMaGV}
                  records={teachingList}
                  academicYear={filters.academicYear}
                  onClose={() => setSelectedAdvisorScheduleMaGV(null)}
                  onSaveRecords={(updated) => {
                    setTeachingList((prev) => {
                      const filtered = prev.filter(
                        (r) => r.maGV !== selectedAdvisorScheduleMaGV || r.phongBanQuanLy !== 'co_van_hoc_tap'
                      );
                      return [...filtered, ...updated];
                    });
                  }}
                />
              </div>
            </div>
          ) : selectedAdmissionScheduleMaGV ? (
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-100">
              <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between shrink-0 sticky top-0 z-40 shadow-xs">
                <button
                  onClick={() => setSelectedAdmissionScheduleMaGV(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12.5px] font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại danh sách</span>
                </button>
                <span className="text-[12.5px] font-bold text-[#005325]">
                  Chi tiết bảng kê Tư vấn Tuyển sinh & Hướng nghiệp — Mã GV: {selectedAdmissionScheduleMaGV}
                </span>
              </div>
              <div className="flex-1 w-full max-w-full min-w-0 overflow-auto p-2">
                <AdmissionScheduleReport
                  maGV={selectedAdmissionScheduleMaGV}
                  records={teachingList}
                  academicYear={filters.academicYear}
                  onClose={() => setSelectedAdmissionScheduleMaGV(null)}
                  onSaveRecords={(updated) => {
                    setTeachingList((prev) => {
                      const filtered = prev.filter(
                        (r) => r.maGV !== selectedAdmissionScheduleMaGV || r.phongBanQuanLy !== 'tuyen_sinh'
                      );
                      return [...filtered, ...updated];
                    });
                  }}
                />
              </div>
            </div>
          ) : selectedOtherDutiesScheduleMaGV ? (
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-100">
              <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between shrink-0 sticky top-0 z-40 shadow-xs">
                <button
                  onClick={() => setSelectedOtherDutiesScheduleMaGV(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12.5px] font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại danh sách</span>
                </button>
                <span className="text-[12.5px] font-bold text-[#005325]">
                  Chi tiết bảng kê Công tác khác (34 mục) — Mã GV: {selectedOtherDutiesScheduleMaGV}
                </span>
              </div>
              <div className="flex-1 w-full max-w-full min-w-0 overflow-auto p-2">
                <OtherDutiesScheduleReport
                  maGV={selectedOtherDutiesScheduleMaGV}
                  records={teachingList}
                  allLecturers={lecturerGroups.map((lg) => ({
                    maGV: lg.maGV,
                    hoTen: lg.hoTen,
                    khoa: lg.primaryRecord?.khoaBoMon || '',
                  }))}
                  onSelectLecturer={(ma) => setSelectedOtherDutiesScheduleMaGV(ma)}
                  academicYear={filters.academicYear}
                  onClose={() => setSelectedOtherDutiesScheduleMaGV(null)}
                  readOnly={selectedDepartment === 'cong_tac_khac' && otherDutiesTab === 'xem_chi_tiet'}
                />
              </div>
            </div>
          ) : selectedScheduleMaGV ? (
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-100">
              <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between shrink-0 sticky top-0 z-40 shadow-xs">
                <button
                  onClick={() => setSelectedScheduleMaGV(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12.5px] font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại danh sách</span>
                </button>
                <span className="text-[12.5px] font-bold text-[#005325]">
                  Chi tiết bảng kê Giờ giảng dạy — Mã GV: {selectedScheduleMaGV}
                </span>
              </div>
              <div className="flex-1 w-full max-w-full min-w-0 overflow-auto p-2">
                <TeachingScheduleReport
                  maGV={selectedScheduleMaGV}
                  records={teachingList}
                  academicYear={filters.academicYear}
                  onClose={() => setSelectedScheduleMaGV(null)}
                  onSaveRecords={(updated) => {
                    setTeachingList((prev) => {
                      const filtered = prev.filter(
                        (r) => r.maGV !== selectedScheduleMaGV || r.phongBanQuanLy !== 'dao_tao'
                      );
                      return [...filtered, ...updated];
                    });
                  }}
                />
              </div>
            </div>
          ) : selectedDepartment === 'cong_tac_khac' && otherDutiesTab !== 'xem_chi_tiet' ? (
            <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-white">
              {inlineNotice && (
                <div className="mx-3 mt-2 mb-1 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-[#005325] text-[12px] flex items-center justify-between animate-fadeIn shrink-0">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-medium">{inlineNotice}</span>
                  </div>
                  <button
                    onClick={() => setInlineNotice(null)}
                    className="text-emerald-700 hover:text-emerald-900 text-sm px-1.5 cursor-pointer font-bold leading-none"
                    title="Đóng thông báo"
                  >
                    ×
                  </button>
                </div>
              )}

              <OtherDutiesWorkspace
                mode={otherDutiesTab}
                onChangeMode={setOtherDutiesTab}
                records={filteredTeaching}
                scope={resolveEffectiveUserScope(currentAccount, currentRole)}
                currentAccount={currentAccount}
                periodStatus={periodStatus}
                currentPeriodName={currentPeriodName}
                resolvedTemplateFaculty={resolvedTemplateFaculty}
                onRefreshOtherDuties={fetchOtherDutiesFromDb}
                onLocalDeleteRecordIds={(ids) =>
                  setTeachingList((prev) => prev.filter((r) => !ids.includes(r.id)))
                }
                onOpenImportForDuty={(duty) => {
                  const code = String(duty.maCV || '').trim().toUpperCase();
                  const dept: DepartmentUnit =
                    code === 'CTTS' || duty.donViQuanLy === 'tuyen_sinh'
                      ? 'tuyen_sinh'
                      : duty.donViQuanLy === 'khao_thi'
                      ? 'khao_thi'
                      : code === 'CVHT' || duty.donViQuanLy === 'ctsv'
                      ? 'co_van_hoc_tap'
                      : 'cong_tac_khac';
                  setImportTargetDuty(duty);
                  setImportTargetDepartment(dept);
                  setIsAppendMode(false);
                  setIsExcelImportOpen(true);
                }}
                onExportTemplateForDuty={(duty) =>
                  downloadJobDutyExcelTemplateLive(duty, currentPeriodName, resolvedTemplateFaculty)
                }
              />
            </div>
          ) : (
            <div
              className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-white"
              onWheel={(e) => {
                const tableScrollEl = document.getElementById('main-datatable-scroll-container');
                if (tableScrollEl && !tableScrollEl.contains(e.target as Node)) {
                  tableScrollEl.scrollTop += e.deltaY;
                }
              }}
            >
              {/* Top Filter Section adjusted specifically for University Teaching Hours */}
              <div className="shrink-0">
                <FilterSection
                  filters={filters}
                  onFilterChange={(nextFilters) => {
                    setFilters(nextFilters);
                    setCurrentPage(1);
                  }}
                  onSearch={() => setCurrentPage(1)}
                  subjectLabel={selectedDepartment === 'cong_tac_khac' ? 'Công việc / Mã CV' : undefined}
                  subjectPlaceholder={
                    selectedDepartment === 'cong_tac_khac'
                      ? 'Nhập tên công việc hoặc mã CV...'
                      : undefined
                  }
                />
              </div>

              {/* Action Bar with Department context & 6 e-Gov action buttons */}
              <div className="shrink-0">
                <ActionBar
                  totalRecords={lecturerGroups.length}
                  totalFaculties={statusCounts.facultyCount}
                  totalQCHours={totalQCHours}
                  totalPaymentVND={totalPaymentVND}
                  pageSize={pageSize}
                  onPageSizeChange={setPageSize}
                  currentPage={currentPage}
                  onPageChange={setCurrentPage}
                  onAddNew={() => {
                    setEditingRecord(null);
                    setCurrentPage(1);
                    setIsAddingInline(true);
                  }}
                  onDownloadTemplate={handleDownloadTemplate}
                  onImportExcel={() => {
                    setIsAppendMode(false);
                    setIsExcelImportOpen(true);
                  }}
                  onImportAppendExcel={() => {
                    setIsAppendMode(true);
                    setIsExcelImportOpen(true);
                  }}
                  onExportDataTemplate={handleExportDataTemplate}
                  onPackageAndGenerateMinutes={() => setActiveSidebarItem('bien_ban_so_hoa')}
                  onLoadSampleData={handleLoadSampleData}
                  onClearData={handleClearData}
                  selectedDepartment={selectedDepartment}
                  nckhTab={nckhTab}
                  otherDutiesTab={otherDutiesTab}
                  templateFacultyLabel={resolvedTemplateFaculty}
                />
              </div>

              {/* Scope badge for Tổng quan Công tác khác when filtered by logged-in importer */}
              {selectedDepartment === 'cong_tac_khac' && !currentUserScope.canViewOtherTongQuat && (
                <div className="mx-3 mt-2 px-3 py-1.5 rounded-lg bg-blue-50/90 border border-blue-200 text-blue-900 text-[12px] flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div>
                    <span className="font-semibold">Phạm vi hiển thị theo phân quyền:</span> Chỉ hiển thị các dữ liệu{' '}
                    <span className="font-semibold">{currentAccount?.fullName || 'tài khoản này'}</span>{' '}
                    ({currentAccount?.maGV || currentAccount?.email}) đã import trong phân hệ được phân công.
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-800">
                    {filteredTeaching.length} dòng
                  </span>
                </div>
              )}

              {/* Inline save notification banner */}
              {inlineNotice && (
                <div className="mx-3 mt-2 mb-1 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-[#005325] text-[12px] flex items-center justify-between animate-fadeIn shrink-0">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-medium">{inlineNotice}</span>
                  </div>
                  <button
                    onClick={() => setInlineNotice(null)}
                    className="text-emerald-700 hover:text-emerald-900 text-sm px-1.5 cursor-pointer font-bold leading-none"
                    title="Đóng thông báo"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Data Table Grid with Column Headers and Inline Filters */}
              <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
                <DataTable
                  appMode={appMode}
                  selectedDepartment={selectedDepartment}
                  nckhTab={nckhTab}
                  onSelectNckhTab={setNckhTab}
                  vbccData={INITIAL_VBCC_DATA}
                  teachingData={currentTeachingSlice}
                  columnFilters={columnFilters}
                  onColumnFilterChange={setColumnFilters}
                  selectedIds={selectedIds}
                  onToggleSelectAll={handleToggleSelectAll}
                  onToggleSelectRow={handleToggleSelectRow}
                  onRefresh={handleRefresh}
                  onOpenSettings={() => setIsSettingsOpen(true)}
                  onEditRecord={handleEditRecord}
                  onDeleteRecord={handleDeleteRecord}
                  onViewTeachingSchedule={(maGV) => setSelectedScheduleMaGV(maGV)}
                  onViewResearchSchedule={(maGV) => setSelectedResearchScheduleMaGV(maGV)}
                  onViewRecordDetail={(record) => {
                    if ('maGV' in record && record.maGV) {
                      if (selectedDepartment === 'nckh') {
                        setSelectedResearchScheduleMaGV(record.maGV);
                      } else if (selectedDepartment === 'khao_thi') {
                        setSelectedExamScheduleMaGV(record.maGV);
                      } else if (selectedDepartment === 'do_an') {
                        setSelectedThesisScheduleMaGV(record.maGV);
                      } else if (selectedDepartment === 'co_van_hoc_tap') {
                        setSelectedAdvisorScheduleMaGV(record.maGV);
                      } else if (selectedDepartment === 'tuyen_sinh') {
                        setSelectedAdmissionScheduleMaGV(record.maGV);
                      } else if (selectedDepartment === 'cong_tac_khac') {
                        setSelectedOtherDutiesScheduleMaGV(record.maGV);
                      } else {
                        setSelectedScheduleMaGV(record.maGV);
                      }
                    }
                  }}
                  onRequestFeedback={(record) => {
                    if ('maGV' in record) {
                      setSelectedLecturerMa(record.maGV);
                      setIsFeedbackModalOpen(true);
                    }
                  }}
                  periodStatus={periodStatus}
                  currentRole={currentRole}
                  readOnly={selectedDepartment === 'cong_tac_khac' && otherDutiesTab === 'xem_chi_tiet'}
                  isAddingInline={isAddingInline}
                  onCancelAddInline={() => setIsAddingInline(false)}
                  onSaveInlineRecord={(newRec) => {
                    handleSaveTeaching(newRec);
                    setIsAddingInline(false);
                    setInlineNotice(`Đã lưu thành công dòng kê khai mới: ${newRec.hoTen} — ${newRec.tenHocPhan}`);
                    setTimeout(() => setInlineNotice(null), 4500);
                  }}
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* User Profile & Settings Modal */}
      {isProfileOpen && (
        <UserProfileView
          currentAccount={currentAccount}
          currentRole={currentRole}
          onClose={() => setIsProfileOpen(false)}
          onUpdateAccount={(updated) => setCurrentAccount(updated)}
        />
      )}

      {/* Add / Edit Record Modal */}
      <AddRecordModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSaveVbcc={handleSaveVbcc}
        onSaveTeaching={handleSaveTeaching}
        editingRecord={editingRecord}
        appMode={appMode}
      />

      {/* Excel Import with Validation Engine Modal */}
      <ExcelImportModal
        isOpen={isExcelImportOpen}
        onClose={() => {
          setIsExcelImportOpen(false);
          setImportTargetDepartment(null);
          setImportTargetDuty(null);
        }}
        onImportTeaching={handleImportTeaching}
        isAppendMode={isAppendMode}
        appMode={appMode}
        currentRecords={teachingList}
        config={paymentRules}
        departmentUnit={importTargetDepartment || (selectedDepartment === 'all' ? 'dao_tao' : selectedDepartment)}
        onDepartmentChange={(dept) => {
          if (importTargetDepartment) setImportTargetDepartment(dept);
          else setSelectedDepartment(dept);
        }}
        currentPeriodName={currentPeriodName}
        onDownloadTemplate={handleDownloadTemplate}
        nckhTab={nckhTab}
        targetFaculty={resolvedTemplateFaculty}
        targetJobDuty={importTargetDuty}
        periodStatus={periodStatus}
      />

      {/* Official Acceptance & Payment Minutes Modal */}
      <MinutesModal
        isOpen={isMinutesOpen}
        onClose={() => setIsMinutesOpen(false)}
        vbccData={INITIAL_VBCC_DATA}
        teachingData={filteredTeaching}
        appMode={appMode}
        institutionName="TRƯỜNG ĐẠI HỌC TÂY ĐÔ (TDU)"
        year={filters.academicYear}
      />

      {/* Lecturer Feedback Submission Modal */}
      <FeedbackModal
        isOpen={isFeedbackModalOpen}
        onClose={() => {
          setIsFeedbackModalOpen(false);
          setTargetFeedbackRecord(null);
        }}
        record={targetFeedbackRecord}
        onSubmitFeedback={handleSubmitFeedback}
      />

      {/* Department & Specialist Feedback Review Modal */}
      <FeedbackListModal
        isOpen={isFeedbackListOpen}
        onClose={() => setIsFeedbackListOpen(false)}
        feedbacks={feedbacks}
        onUpdateFeedbackStatus={handleUpdateFeedbackStatus}
        onQuickAdjustRecord={handleQuickAdjustRecord}
      />

      {/* Payment Rules & Rates Configuration Modal */}
      <PaymentRulesModal
        isOpen={isRulesModalOpen}
        onClose={() => setIsRulesModalOpen(false)}
        config={paymentRules}
        onSaveConfig={handleSaveRules}
      />

      {/* Column Display Settings Modal */}
      <ColumnSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* TDU SSO Google & Email Login Modal */}
      <TduSsoLoginModal
        isOpen={isSsoModalOpen}
        onClose={() => setIsSsoModalOpen(false)}
        onLoginSuccess={handleSsoLoginSuccess}
      />
    </div>
  );
}
