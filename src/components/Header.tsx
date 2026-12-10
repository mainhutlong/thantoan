import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Bell,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Menu,
  X,
  Pencil,
  LogOut,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import { UserRole, UserAccount } from '../types';
import { FULL_PERSONNEL_245 } from '../data/fullPersonnel245';

interface HeaderProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  currentAccount: UserAccount;
  currentRole: UserRole;
  onChangeRole: (role: UserRole) => void;
  pendingFeedbackCount: number;
  onOpenFeedbacks: () => void;
  onSendFeedback: () => void;
  onOpenProfile?: () => void;
  onOpenSsoModal?: () => void;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  sidebarOpen,
  onToggleSidebar,
  currentAccount,
  currentRole,
  onChangeRole,
  pendingFeedbackCount,
  onOpenFeedbacks,
  onSendFeedback,
  onOpenProfile,
  onOpenSsoModal,
  onLogout,
}) => {
  const [showNotificationMenu, setShowNotificationMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showZoomMenu, setShowZoomMenu] = useState(false);
  const [rolesExpanded, setRolesExpanded] = useState(true);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const zoomMenuRef = useRef<HTMLDivElement>(null);

  // Zoom level state (Default: 1.0 = 100% chuẩn giao diện, không bị khuất các thanh công cụ và popup)
  const [zoomLevel, setZoomLevel] = useState<number>(() => {
    const saved = localStorage.getItem('tdu_zoom');
    // Nếu trước đó bị lưu 1.25 tự động gây khuất giao diện, reset về 1.0 chuẩn
    if (!saved || saved === '1.25') {
      localStorage.setItem('tdu_zoom', '1.0');
      return 1.0;
    }
    return Number(saved);
  });

  const handleZoomIn = () => {
    setZoomLevel((prev) => {
      const next = Math.min(1.5, Math.round((prev + 0.1) * 10) / 10);
      localStorage.setItem('tdu_zoom', String(next));
      return next;
    });
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => {
      const next = Math.max(0.7, Math.round((prev - 0.1) * 10) / 10);
      localStorage.setItem('tdu_zoom', String(next));
      return next;
    });
  };

  const handleResetZoom = () => {
    setZoomLevel(1.0);
    localStorage.setItem('tdu_zoom', '1.0');
  };

  useEffect(() => {
    document.documentElement.style.setProperty('--app-zoom', String(zoomLevel));
    document.documentElement.style.setProperty('--modal-zoom', String(1 / zoomLevel));
    (document.documentElement as HTMLElement).style.zoom = String(zoomLevel);
  }, [zoomLevel]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotificationMenu(false);
      }
      if (userRef.current && !userRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
      if (zoomMenuRef.current && !zoomMenuRef.current.contains(event.target as Node)) {
        setShowZoomMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const matchedStaff = FULL_PERSONNEL_245.find(
    (p) =>
      (p.email && p.email.toLowerCase().trim() === (currentAccount.email || '').toLowerCase().trim()) ||
      (p.maNhanSu && p.maNhanSu.toLowerCase().trim() === (currentAccount.maGV || '').toLowerCase().trim())
  );

  const userEmail = currentAccount.email || matchedStaff?.email || 'mnlong@tdu.edu.vn';
  const userDisplayName = matchedStaff?.hoTen || currentAccount.fullName || 'Mai Nhựt Long';
  const userStaffCode = matchedStaff?.maNhanSu || currentAccount.maGV || '01067016';
  const userDepartment = matchedStaff?.donVi || currentAccount.departmentName || 'Trường Đại học Tây Đô';

  const getAvatarInitial = (name: string) => {
    if (!name) return 'L';
    const parts = name.trim().split(/\s+/);
    return parts[parts.length - 1].charAt(0).toUpperCase();
  };

  const [rolesVersion, setRolesVersion] = useState(0);

  useEffect(() => {
    const onRolesUpdated = () => setRolesVersion((v) => v + 1);
    window.addEventListener('tdu-roles-updated', onRolesUpdated);
    return () => window.removeEventListener('tdu-roles-updated', onRolesUpdated);
  }, []);

  // Lấy danh sách các vai trò thực tế mà tài khoản hiện tại ĐÃ ĐƯỢC PHÂN QUYỀN
  const userAssignedRoles = useMemo(() => {
    const email = (userEmail || '').toLowerCase().trim();
    const staffCode = (userStaffCode || '').toLowerCase().trim();

    // 1. Đọc vai trò từ phiên đăng nhập (tdu_auth_user)
    const sessionRoleCodes = new Set<string>();
    const roleTitleMap = new Map<string, string>();

    try {
      const userStr = localStorage.getItem('tdu_auth_user');
      if (userStr) {
        const u = JSON.parse(userStr);
        if (Array.isArray(u.roles)) {
          u.roles.forEach((code: string, idx: number) => {
            const c = (code || '').toUpperCase().trim();
            sessionRoleCodes.add(c);
            if (u.roleNames && u.roleNames[idx]) {
              roleTitleMap.set(c, u.roleNames[idx]);
            }
          });
        }
      }
    } catch {}

    // 2. Đọc vai trò từ phân quyền hệ thống (tdu_roles_state_v3 do Quản trị viên lưu)
    try {
      const cached = localStorage.getItem('tdu_roles_state_v3');
      if (cached) {
        const allRoles: any[] = JSON.parse(cached);
        if (Array.isArray(allRoles)) {
          for (const r of allRoles) {
            const isMember = (r.members || []).some(
              (m: any) =>
                (m.email && m.email.toLowerCase().trim() === email) ||
                (m.code && m.code.toLowerCase().trim() === staffCode)
            );
            if (isMember) {
              const c = (r.code || r.id || '').toUpperCase().trim();
              sessionRoleCodes.add(c);
              if (r.name) roleTitleMap.set(c, r.name);
            }
          }
        }
      }
    } catch {}

    // 3. Đọc vai trò từ hồ sơ cán bộ matchedStaff (nếu có trong 245 nhân sự)
    if (matchedStaff) {
      const donViLower = (matchedStaff.donVi || '').toLowerCase().trim();
      const chucVuLower = (matchedStaff.chucVu || '').toLowerCase().trim();

      if (donViLower.includes('đào tạo')) {
        sessionRoleCodes.add('PHONG_QUAN_LY_DAO_TAO');
        if (!roleTitleMap.has('PHONG_QUAN_LY_DAO_TAO')) roleTitleMap.set('PHONG_QUAN_LY_DAO_TAO', 'Phòng Quản lý Đào tạo');
      } else if (donViLower.includes('tài chính') || donViLower.includes('kế hoạch')) {
        sessionRoleCodes.add('PHONG_TAI_CHINH_KE_HOACH');
        if (!roleTitleMap.has('PHONG_TAI_CHINH_KE_HOACH')) roleTitleMap.set('PHONG_TAI_CHINH_KE_HOACH', 'Phòng Tài chính - Kế hoạch');
      } else if (donViLower.includes('khảo thí') || donViLower.includes('đảm bảo chất lượng') || donViLower.includes('dbclgd')) {
        sessionRoleCodes.add('TT_KT_DBCLGD');
        if (!roleTitleMap.has('TT_KT_DBCLGD')) roleTitleMap.set('TT_KT_DBCLGD', 'Trung tâm Kiểm tra và ĐBCLGD');
      } else if (donViLower.includes('công nghệ thông tin')) {
        sessionRoleCodes.add('PHONG_CONG_NGHE_THONG_TIN');
        if (!roleTitleMap.has('PHONG_CONG_NGHE_THONG_TIN')) roleTitleMap.set('PHONG_CONG_NGHE_THONG_TIN', 'Phòng Công nghệ thông tin');
      } else if (donViLower.includes('tổ chức') || donViLower.includes('hành chính')) {
        sessionRoleCodes.add('PHONG_TO_CHUC_HANH_CHINH');
        if (!roleTitleMap.has('PHONG_TO_CHUC_HANH_CHINH')) roleTitleMap.set('PHONG_TO_CHUC_HANH_CHINH', 'Phòng Tổ chức - Hành chính');
      } else if (donViLower.includes('khoa học') || donViLower.includes('qlkh')) {
        sessionRoleCodes.add('PHONG_QLKH_HTQT');
        if (!roleTitleMap.has('PHONG_QLKH_HTQT')) roleTitleMap.set('PHONG_QLKH_HTQT', 'Phòng Quản lý khoa học & HTQT');
      } else if (donViLower.includes('ban giám hiệu') || donViLower.includes('hội đồng')) {
        sessionRoleCodes.add('BAN_GIAM_HIEU');
        if (!roleTitleMap.has('BAN_GIAM_HIEU')) roleTitleMap.set('BAN_GIAM_HIEU', 'Ban Giám hiệu');
      } else if (donViLower.includes('khoa')) {
        const fCode = 'KHOA_' + donViLower.replace(/khoa\s+/g, '').replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
        sessionRoleCodes.add(fCode);
        if (!roleTitleMap.has(fCode)) roleTitleMap.set(fCode, matchedStaff.donVi);
      }

      // Chỉ thêm vai trò Giảng viên nếu chức vụ thực tế của cán bộ có chữ "giảng viên"
      if (chucVuLower.includes('giảng viên')) {
        sessionRoleCodes.add('GIANG_VIEN');
        if (!roleTitleMap.has('GIANG_VIEN')) roleTitleMap.set('GIANG_VIEN', 'Giảng viên');
      }
    }

    // 4. Tài khoản Quản trị viên hệ thống: mnlong, lvlinh, cvdanh hoặc người dùng có vai trò admin/QUAN_TRI_VIEN_HE_THONG
    let isAssignedAdmin = false;
    try {
      const customRoles = JSON.parse(localStorage.getItem('tdu_custom_role_members') || '{}');
      const adminMembers = customRoles['quan_tri_vien_he_thong'] || [];
      if (
        adminMembers.some(
          (m: any) =>
            (m.email && m.email.toLowerCase().trim() === email) ||
            (m.code && m.code.toLowerCase().trim() === staffCode)
        )
      ) {
        isAssignedAdmin = true;
      }
      const fullRolesCache = JSON.parse(localStorage.getItem('tdu_roles_state_v3') || '[]');
      const adminObj = fullRolesCache.find(
        (r: any) => r.id === 'quan_tri_vien_he_thong' || r.code === 'QUAN_TRI_VIEN_HE_THONG' || r.id === 1
      );
      if (adminObj && Array.isArray(adminObj.members)) {
        if (
          adminObj.members.some(
            (m: any) =>
              (m.email && m.email.toLowerCase().trim() === email) ||
              (m.code && m.code.toLowerCase().trim() === staffCode)
          )
        ) {
          isAssignedAdmin = true;
        }
      }
    } catch {}

    if (
      email === 'mnlong@tdu.edu.vn' ||
      email === 'lvlinh@tdu.edu.vn' ||
      email.includes('lvlinh') ||
      email === 'cvdanh@tdu.edu.vn' ||
      staffCode === '01067017' ||
      currentRole === 'admin' ||
      isAssignedAdmin
    ) {
      sessionRoleCodes.add('QUAN_TRI_VIEN_HE_THONG');
      roleTitleMap.set('QUAN_TRI_VIEN_HE_THONG', 'Quản trị viên hệ thống');
      sessionRoleCodes.add('PHONG_CONG_NGHE_THONG_TIN');
      roleTitleMap.set('PHONG_CONG_NGHE_THONG_TIN', 'Phòng Công nghệ thông tin');
    }

    // 5. Tổng hợp danh sách hiển thị chỉ gồm các vai trò mà tài khoản thực sự có
    const result: {
      id: string;
      code: string;
      title: string;
      badgeText: string;
      userRole: UserRole;
    }[] = [];

    // Quản trị viên hệ thống
    if (sessionRoleCodes.has('QUAN_TRI_VIEN_HE_THONG') || sessionRoleCodes.has('SUPER_ADMIN')) {
      result.push({
        id: 'quan_tri_vien_he_thong',
        code: 'QUAN_TRI_VIEN_HE_THONG',
        title: 'Quản trị viên hệ thống',
        badgeText: 'QUẢN TRỊ VIÊN HỆ THỐNG',
        userRole: 'admin',
      });
    }

    // Trưởng/phó đơn vị (Ban Giám hiệu, Hội đồng trường, Lãnh đạo Khoa)
    if (
      sessionRoleCodes.has('BAN_GIAM_HIEU') ||
      sessionRoleCodes.has('HOI_DONG_TRUONG') ||
      sessionRoleCodes.has('HOI_DONG_CO_VAN') ||
      sessionRoleCodes.has('LANH_DAO_KHOA')
    ) {
      const customTitle = roleTitleMap.get('BAN_GIAM_HIEU') || roleTitleMap.get('HOI_DONG_TRUONG') || 'Trưởng/phó đơn vị';
      result.push({
        id: 'truong_pho_don_vi',
        code: 'BAN_GIAM_HIEU',
        title: customTitle.includes('Trưởng/phó') ? customTitle : `Trưởng/phó đơn vị (${customTitle})`,
        badgeText: 'TRƯỞNG/PHÓ ĐƠN VỊ',
        userRole: 'approver',
      });
    }

    // Chuyên viên tổng hợp các Phòng ban chức năng
    const specialistConfigList = [
      { code: 'PHONG_QUAN_LY_DAO_TAO', alt: 'PHONG_DAO_TAO', name: 'Phòng Quản lý Đào tạo', badge: 'PHÒNG ĐÀO TẠO' },
      { code: 'PHONG_TAI_CHINH_KE_HOACH', alt: 'PHONG_TAI_CHINH', name: 'Phòng Tài chính - Kế hoạch', badge: 'PHÒNG TÀI CHÍNH' },
      { code: 'TT_KT_DBCLGD', alt: 'TRUNG_TAM_KHAO_THI', name: 'Trung tâm Kiểm tra và ĐBCLGD', badge: 'TRUNG TÂM KHẢO THÍ' },
      { code: 'PHONG_CONG_NGHE_THONG_TIN', alt: 'PHONG_CNTT', name: 'Phòng Công nghệ thông tin', badge: 'PHÒNG CNTT' },
      { code: 'PHONG_TO_CHUC_HANH_CHINH', alt: 'PHONG_TCHC', name: 'Phòng Tổ chức - Hành chính', badge: 'PHÒNG TCHC' },
      { code: 'PHONG_QUAN_TRI_THIET_BI', alt: 'PHONG_QTTB', name: 'Phòng Quản trị thiết bị', badge: 'PHÒNG THIẾT BỊ' },
      { code: 'PHONG_CTCT_QLSV', alt: 'PHONG_CTCT', name: 'Phòng Công tác chính trị - QLSV', badge: 'PHÒNG QLSV' },
      { code: 'PHONG_TUYEN_SINH_TRUYEN_THONG', alt: 'PHONG_TS_TT', name: 'Phòng Tuyển sinh và Truyền thông', badge: 'PHÒNG TUYỂN SINH' },
      { code: 'TT_NGOAI_NGU_TIN_HOC', alt: 'TT_NN_TH', name: 'Trung tâm Ngoại ngữ - Tin học', badge: 'TT NGOẠI NGỮ' },
      { code: 'TT_KHOI_NGHIEP_DOANH_NGHIEP', alt: 'TT_KHOI_NGHIEP', name: 'Trung tâm Khởi nghiệp & Hợp tác DN', badge: 'TT KHỞI NGHIỆP' },
      { code: 'THU_VIEN', alt: 'THU_VIEN', name: 'Thư viện', badge: 'THƯ VIỆN' },
      { code: 'VAN_PHONG_DANG', alt: 'VAN_PHONG_DANG', name: 'Văn phòng Đảng', badge: 'VĂN PHÒNG ĐẢNG' },
      { code: 'BAN_PHAP_CHE_KIEM_TRA', alt: 'BAN_PHAP_CHE', name: 'Ban Pháp chế - Kiểm tra', badge: 'PHÁP CHẾ' },
      { code: 'TAP_CHI_NCKH_PTKT', alt: 'TAP_CHI', name: 'Tạp chí NCKH&PTKT', badge: 'TẠP CHÍ NCKH' },
    ];

    for (const spec of specialistConfigList) {
      if (sessionRoleCodes.has(spec.code) || sessionRoleCodes.has(spec.alt)) {
        const sName = roleTitleMap.get(spec.code) || roleTitleMap.get(spec.alt) || spec.name;
        result.push({
          id: `spec_${spec.code.toLowerCase()}`,
          code: spec.code,
          title: `Chuyên viên (${sName})`,
          badgeText: spec.badge,
          userRole: spec.code === 'PHONG_CONG_NGHE_THONG_TIN' && result.some((r) => r.userRole === 'admin') ? 'admin' : 'accountant_specialist',
        });
      }
    }

    // Đơn vị kê khai (Khoa cơ bản, Khoa luật, Khoa dược..., Phòng QLKH)
    if (sessionRoleCodes.has('PHONG_QLKH_HTQT') || sessionRoleCodes.has('PHONG_QLKH')) {
      const qlkhName = roleTitleMap.get('PHONG_QLKH_HTQT') || roleTitleMap.get('PHONG_QLKH') || 'Phòng Quản lý khoa học & HTQT';
      result.push({
        id: 'faculty_phong_qlkh_htqt',
        code: 'PHONG_QLKH_HTQT',
        title: `Đơn vị kê khai (${qlkhName})`,
        badgeText: 'PHÒNG QLKH',
        userRole: 'dean_faculty',
      });
    }

    Array.from(sessionRoleCodes).forEach((c) => {
      if (c.startsWith('KHOA_')) {
        const kName = roleTitleMap.get(c) || 'Khoa chuyên môn';
        result.push({
          id: `faculty_${c.toLowerCase()}`,
          code: c,
          title: `Đơn vị kê khai (${kName})`,
          badgeText: kName.toUpperCase(),
          userRole: 'dean_faculty',
        });
      }
    });

    // Giảng viên: CHỈ THÊM NẾU CHỨC VỤ THỰC TẾ LÀ GIẢNG VIÊN HOẶC CHƯA CÓ BẤT KỲ VAI TRÒ NÀO
    const isActuallyLecturer =
      (matchedStaff && (matchedStaff.chucVu || '').toLowerCase().includes('giảng viên')) ||
      (!matchedStaff && sessionRoleCodes.has('GIANG_VIEN'));

    if (isActuallyLecturer || result.length === 0) {
      result.push({
        id: 'giang_vien',
        code: 'GIANG_VIEN',
        title: 'Giảng viên',
        badgeText: 'GIẢNG VIÊN',
        userRole: 'lecturer',
      });
    }

    return result;
  }, [userEmail, userStaffCode, matchedStaff, currentRole, rolesVersion]);

  const currentRoleOption =
    userAssignedRoles.find((r) => r.userRole === currentRole) ||
    userAssignedRoles[0] || {
      id: 'default',
      code: 'GIANG_VIEN',
      title: 'Giảng viên',
      badgeText: 'GIẢNG VIÊN',
      userRole: 'lecturer' as UserRole,
    };

  return (
    <header className="bg-white border-b border-slate-200/90 h-[72px] px-4 sm:px-6 flex items-center justify-between select-none z-50 relative shrink-0 shadow-2xs">
      {/* LEFT: Sidebar Toggle button & Mobile Brand Indicator */}
      <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
        <button
          onClick={onToggleSidebar}
          className={`p-2 rounded-xl text-slate-600 hover:text-[#005325] hover:bg-slate-100 cursor-pointer transition-colors flex items-center gap-2 ${
            sidebarOpen ? 'lg:hidden flex' : 'flex'
          }`}
          title={sidebarOpen ? 'Đóng menu' : 'Mở menu'}
        >
          <Menu className="w-5.5 h-5.5 text-[#005325]" />
          <span className="text-[12.5px] font-semibold text-slate-700 hidden sm:inline">
            {sidebarOpen ? 'Đóng menu' : 'Menu'}
          </span>
        </button>

        {/* Mobile Header Title */}
        <div className="flex items-center gap-1.5 lg:hidden min-w-0">
          <span className="font-bold text-[13px] text-[#005325] tracking-tight shrink-0">
            TDU
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-[12px] font-medium text-slate-700 truncate max-w-[130px] sm:max-w-none">
            Thanh toán thù lao
          </span>
        </div>
      </div>

      {/* RIGHT: 1. Phóng to / Thu nhỏ - 2. Icon Chấm hỏi - 3. Icon Thông báo - 4. Hồ sơ cá nhân */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Bộ điều khiển Phóng to / Thu nhỏ giao diện */}
        <div className="relative" ref={zoomMenuRef}>
          <div className="flex items-center bg-slate-100 hover:bg-slate-200/80 rounded-xl p-1 border border-slate-200 text-slate-700 transition-colors">
            <button
              type="button"
              onClick={handleZoomOut}
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              title="Thu nhỏ giao diện (tối thiểu 70%)"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowZoomMenu(!showZoomMenu)}
              className="px-2 h-7 rounded-lg flex items-center gap-1 hover:bg-white text-slate-700 font-mono text-[12px] font-semibold transition-colors cursor-pointer"
              title="Tùy chọn tỉ lệ thu phóng màn hình"
            >
              <span>{Math.round(zoomLevel * 100)}%</span>
              <ChevronDown className="w-3 h-3 text-slate-400 hidden sm:inline" />
            </button>

            <button
              type="button"
              onClick={handleZoomIn}
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              title="Phóng to giao diện (tối đa 150%)"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {/* Dropdown Menu Tỉ lệ thu phóng */}
          {showZoomMenu && (
            <div className="absolute top-10 right-0 sm:left-1/2 sm:-translate-x-1/2 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 min-w-[145px] animate-fadeIn text-[12px]">
              <div className="px-2.5 py-1 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-100 tracking-wider">
                Thu phóng màn hình
              </div>
              {[
                { val: 0.8, label: '80% (Rộng rãi)' },
                { val: 0.9, label: '90% (Gọn gàng)' },
                { val: 1.0, label: '100% (Mặc định - Chuẩn)' },
                { val: 1.1, label: '110% (Vừa vặn)' },
                { val: 1.25, label: '125% (Rõ nét)' },
                { val: 1.5, label: '150% (Phóng đại)' },
              ].map((item) => (
                <button
                  key={item.val}
                  type="button"
                  onClick={() => {
                    setZoomLevel(item.val);
                    localStorage.setItem('tdu_zoom', String(item.val));
                    setShowZoomMenu(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 flex items-center justify-between hover:bg-slate-50 cursor-pointer ${
                    Math.abs(zoomLevel - item.val) < 0.02
                      ? 'text-[#005325] font-semibold bg-emerald-50/60'
                      : 'text-slate-700'
                  }`}
                >
                  <span>{item.label}</span>
                  {Math.abs(zoomLevel - item.val) < 0.02 && (
                    <span className="text-[#005325] text-[10px] font-bold">✓</span>
                  )}
                </button>
              ))}
              <div className="border-t border-slate-100 mt-1 pt-1 px-1">
                <button
                  type="button"
                  onClick={() => {
                    handleResetZoom();
                    setShowZoomMenu(false);
                  }}
                  className="w-full text-center px-2 py-1 rounded text-[11px] text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer flex items-center justify-center gap-1 font-medium"
                >
                  <RotateCcw className="w-3 h-3 text-slate-500" />
                  <span>Mặc định (100%)</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 2. Icon Chấm hỏi */}
        <button
          onClick={onSendFeedback}
          className="p-2 sm:p-2.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer transition-colors flex items-center justify-center"
          title="Trợ giúp & Phản hồi"
        >
          <HelpCircle className="w-5.5 h-5.5 stroke-[1.8]" />
        </button>

        {/* 3. Icon Thông báo có số lượng badge đỏ */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotificationMenu(!showNotificationMenu)}
            className="relative p-2 sm:p-2.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer transition-colors flex items-center justify-center"
            title="Thông báo hệ thống"
          >
            <Bell className="w-5.5 h-5.5 stroke-[1.8]" />
            {pendingFeedbackCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[19px] h-[19px] px-1 rounded-full bg-[#ef4444] text-white text-[10.5px] font-bold flex items-center justify-center ring-2 ring-white">
                {pendingFeedbackCount}
              </span>
            )}
          </button>

          {showNotificationMenu && (
            <div className="absolute right-0 top-12 w-80 max-w-[calc(100vw-24px)] bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50 animate-fadeIn text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                <span className="font-semibold text-slate-800 text-[13px]">Thông báo hệ thống</span>
                <span className="text-[11px] text-slate-500">HK2 (2023 - 2024)</span>
              </div>
              <div className="space-y-2">
                {pendingFeedbackCount > 0 ? (
                  <div
                    onClick={() => {
                      setShowNotificationMenu(false);
                      onOpenFeedbacks();
                    }}
                    className="p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100/70 text-slate-800 cursor-pointer transition-colors border border-amber-200/60"
                  >
                    <div className="font-medium text-amber-900 flex items-center justify-between">
                      <span>Phản hồi từ giảng viên</span>
                      <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                        {pendingFeedbackCount} mới
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      Có {pendingFeedbackCount} ý kiến đối soát thù lao giờ giảng cần xử lý.
                    </div>
                  </div>
                ) : (
                  <div className="p-3 text-center text-slate-500 text-[12px]">
                    Không có thông báo mới nào
                  </div>
                )}
                <div className="p-2.5 rounded-xl bg-slate-50 text-slate-600 border border-slate-100 text-[11px]">
                  <span className="font-medium text-emerald-800 block">Đợt thanh toán HK2</span>
                  Dữ liệu giờ giảng học kỳ 2 năm học 2023 - 2024 đang được đối soát.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 4. Thông tin cá nhân (Avatar chữ cái + Họ tên + Vai trò in hoa) */}
        <div className="relative" ref={userRef}>
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2.5 py-1.5 px-2 rounded-2xl hover:bg-slate-100 cursor-pointer transition-colors"
            title="Hồ sơ cá nhân & Chuyển đổi vai trò"
          >
            {/* Avatar circle */}
            <div className="w-9.5 h-9.5 rounded-full bg-[#007b6e] text-white flex items-center justify-center font-bold text-[15px] shrink-0 ring-2 ring-emerald-100 shadow-2xs">
              {getAvatarInitial(userDisplayName)}
            </div>

            {/* Tên và Chức vụ */}
            <div className="text-left hidden md:block truncate max-w-[190px]">
              <div className="text-[13.5px] font-bold text-[#1e3a5f] leading-tight truncate">
                {userDisplayName}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide truncate leading-tight mt-0.5">
                {currentRoleOption.badgeText}
              </div>
            </div>
          </button>

          {/* Popover Hồ sơ & Chuyển đổi vai trò */}
          {showUserMenu && (
            <div className="absolute right-0 top-14 w-[335px] max-w-[calc(100vw-24px)] bg-[#eef3f8] rounded-[26px] shadow-2xl border border-slate-200/80 p-3.5 z-[9999] animate-fadeIn">
              {/* Top close button */}
              <div className="flex justify-end mb-1.5 pr-1">
                <button
                  type="button"
                  onClick={() => setShowUserMenu(false)}
                  className="p-1 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 cursor-pointer transition-colors"
                  title="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Inner White Card */}
              <div className="bg-white rounded-[20px] shadow-2xs overflow-hidden border border-slate-100">
                {/* 1. User Header with Avatar + Edit Pencil Badge + Collapse Toggle */}
                <div className="p-3.5 flex items-center justify-between gap-2.5 border-b border-slate-100">
                  <div
                    onClick={() => {
                      setShowUserMenu(false);
                      if (onOpenProfile) onOpenProfile();
                    }}
                    className="flex items-center gap-3 min-w-0 cursor-pointer group"
                    title="Bấm để mở Hồ sơ người dùng & Cài đặt"
                  >
                    <div className="relative shrink-0">
                      <div className="w-12 h-12 rounded-full bg-[#007b6e] text-white flex items-center justify-center text-[20px] font-medium ring-2 ring-[#e6f2f0]">
                        {getAvatarInitial(userDisplayName)}
                      </div>
                      <span className="w-5 h-5 rounded-full bg-white shadow-sm border border-slate-200 flex items-center justify-center absolute -bottom-0.5 -right-0.5 text-[#1e3a5f] group-hover:bg-slate-50">
                        <Pencil className="w-2.5 h-2.5" />
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold text-[#1e3a5f] group-hover:underline truncate">
                        {userDisplayName}
                      </div>
                      <div className="text-[11.5px] text-slate-500 truncate flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-slate-700 font-semibold">{userStaffCode}</span>
                        <span>•</span>
                        <span className="truncate">{userEmail}</span>
                      </div>
                      {userDepartment && (
                        <div className="text-[11px] text-[#005325] font-medium truncate mt-0.5">
                          {userDepartment}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRolesExpanded(!rolesExpanded)}
                    className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    title={rolesExpanded ? 'Thu gọn danh sách vai trò' : 'Mở rộng danh sách vai trò'}
                  >
                    {rolesExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* 2. Role Switcher List - Chỉ hiển thị các vai trò mà tài khoản được phân quyền */}
                {rolesExpanded && (
                  <div>
                    <div className="px-4 py-1.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Vai trò được phân quyền ({userAssignedRoles.length})
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100 max-h-[250px] overflow-y-auto">
                      {userAssignedRoles.map((item) => {
                        const isCurrent = currentRole === item.userRole;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onChangeRole(item.userRole);
                              setShowUserMenu(false);
                            }}
                            className={`w-full text-left px-4 py-2.5 flex items-center justify-between cursor-pointer transition-colors ${
                              isCurrent
                                ? 'bg-[#f3f6fc]'
                                : 'bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div
                                className={`text-[13px] truncate ${
                                  isCurrent
                                    ? 'font-semibold text-[#1e40af]'
                                    : 'font-medium text-slate-800'
                                }`}
                              >
                                {item.title}
                              </div>
                              <div className="text-[11.5px] text-slate-500 truncate">
                                {userEmail}
                              </div>
                            </div>

                            {isCurrent && (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#d3e3fd] text-[#0b57d0] text-[11px] font-semibold shrink-0">
                                Hiện tại
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Logout Button */}
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    if (onLogout) onLogout();
                  }}
                  className="w-full text-left px-4 py-3 flex items-center gap-3 text-[13px] font-semibold text-rose-600 hover:bg-rose-50 border-t border-slate-100 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4 text-rose-600" />
                  <span>Đăng xuất</span>
                </button>
              </div>

              {/* Footer Links */}
              <div className="text-center text-[11px] text-slate-500 pt-2.5 pb-0.5">
                <span>Chính sách quyền riêng tư</span>
                <span className="mx-1.5">•</span>
                <span>Điều khoản dịch vụ</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
