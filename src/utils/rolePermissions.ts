import { DepartmentUnit, TeachingRecord, UserAccount, UserRole } from '../types';
import {
  ALL_CANONICAL_PERMISSION_IDS,
  getDefaultDisabledPermissionsForRole,
  normalizePermissionIdList,
} from '../data/permissionCatalog';

export interface EffectiveUserScope {
  isSuperAdmin: boolean;
  isDaoTao: boolean;
  isQLKH: boolean;
  isTaiChinh: boolean;
  isChuyenVienKhoa: boolean;
  isKhaoThi: boolean;
  isTuyenSinh: boolean;
  isCVHT: boolean;
  isGiangVien: boolean;

  // Danh sách mã quyền chi tiết đang được kích hoạt từ ma trận Vai trò & Phân quyền
  enabledPermissions: string[];

  // Quyền hiển thị trên Sidebar & HomePage
  canViewDanhMucGroup: boolean;
  canViewThanhToanGioGiang: boolean;
  canViewNCKH: boolean;
  canViewCongTacKhacGroup: boolean;
  canViewOtherTongQuat: boolean;
  canViewOtherKhaoThi: boolean;
  canViewOtherTuyenSinh: boolean;
  canViewOtherCVHT: boolean;
  canViewOtherKhoaQuanLy: boolean;

  canViewThanhToanGroup: boolean;
  canViewTraCuuGroup: boolean;
  canViewTraCuuCaNhan: boolean;
  canViewQuanLyPhanHoi: boolean;
  canViewBaoCaoGroup: boolean;
  canViewHeThongGroup: boolean;

  // Trang mặc định ngay khi đăng nhập thành công
  defaultSidebarItem: string;
  defaultDepartment: DepartmentUnit;
  defaultOtherDutiesTab: 'tong_quan' | 'mau_import' | 'xem_chi_tiet' | 'nhat_ky';
}

export const hasPermission = (
  scope: Pick<EffectiveUserScope, 'isSuperAdmin' | 'enabledPermissions'> | undefined,
  permId: string
): boolean => {
  if (!scope) return false;
  if (Array.isArray(scope.enabledPermissions) && scope.enabledPermissions.includes(permId)) {
    return true;
  }
  // Bảo đảm Quản trị viên không tự khóa quyền xem & điều chỉnh ma trận Vai trò phân quyền
  if (
    scope.isSuperAdmin &&
    (permId === 'ht_pq_xem_ds' || permId === 'ht_pq_gan_quyen' || permId === 'ht_pq_tao_vai_tro')
  ) {
    return true;
  }
  return false;
};

export const hasAnyPermission = (
  scope: Pick<EffectiveUserScope, 'isSuperAdmin' | 'enabledPermissions'> | undefined,
  permIds: string[]
): boolean => permIds.some((id) => hasPermission(scope, id));

const isUserInCustomAdminStorage = (email: string, staffCode: string): boolean => {
  if (typeof window === 'undefined') return false;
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
      return true;
    }

    const fullRolesCache = JSON.parse(localStorage.getItem('tdu_roles_state_v3') || '[]');
    const adminObj = fullRolesCache.find(
      (r: any) => r.id === 'quan_tri_vien_he_thong' || r.code === 'QUAN_TRI_VIEN_HE_THONG' || r.id === 1
    );
    if (adminObj && Array.isArray(adminObj.members)) {
      return adminObj.members.some(
        (m: any) =>
          (m.email && m.email.toLowerCase().trim() === email) ||
          (m.code && m.code.toLowerCase().trim() === staffCode)
      );
    }
  } catch {
    return false;
  }
  return false;
};

/**
 * Chuẩn hóa tập quyền hiển thị menu & điều hướng mặc định cho tất cả tài khoản/phân hệ TDU.
 * Kết hợp đồng bộ giữa vai trò phiên đăng nhập và cấu hình ma trận Vai trò & Phân quyền theo group (`tdu_roles_state_v3`).
 */
export const resolveEffectiveUserScope = (
  currentAccount?: Partial<UserAccount> & {
    roles?: string[];
    vaiTroCode?: string;
    donVi?: string;
    maNhanSu?: string;
    permissions?: string[];
  },
  currentRole?: UserRole
): EffectiveUserScope => {
  const email = (currentAccount?.email || '').toLowerCase().trim();
  const dept = (currentAccount?.departmentName || currentAccount?.donVi || '').toLowerCase().trim();
  const chucVu = (currentAccount?.chucVu || currentAccount?.assignedModule || '').toLowerCase().trim();
  const roleType = String(currentAccount?.role || '').toLowerCase();
  const staffCode = (currentAccount?.maGV || currentAccount?.maNhanSu || '').toLowerCase().trim();
  const sessionRoles: string[] = Array.isArray(currentAccount?.roles)
    ? currentAccount!.roles!.map((r) => String(r || '').trim().toUpperCase()).filter(Boolean)
    : [];

  // Đọc thêm vai trò mà user là thành viên trong tdu_roles_state_v3 & tdu_custom_role_members
  const memberRoleCodes = new Set<string>(sessionRoles);
  let cachedRolesList: any[] = [];
  if (typeof window !== 'undefined') {
    try {
      const customRoles = JSON.parse(localStorage.getItem('tdu_custom_role_members') || '{}');
      for (const [roleKey, members] of Object.entries(customRoles)) {
        if (!Array.isArray(members)) continue;
        const hit = (members as any[]).some(
          (m) =>
            (m?.email && email && String(m.email).toLowerCase().trim() === email) ||
            (m?.code && staffCode && String(m.code).toLowerCase().trim() === staffCode)
        );
        if (hit) {
          memberRoleCodes.add(String(roleKey).trim().toUpperCase());
        }
      }

      const fullRolesCache = JSON.parse(localStorage.getItem('tdu_roles_state_v3') || '[]');
      if (Array.isArray(fullRolesCache)) {
        cachedRolesList = fullRolesCache;
        for (const r of fullRolesCache) {
          const members = Array.isArray(r?.members) ? r.members : [];
          const hit = members.some(
            (m: any) =>
              (m?.email && email && String(m.email).toLowerCase().trim() === email) ||
              (m?.code && staffCode && String(m.code).toLowerCase().trim() === staffCode)
          );
          if (hit && (r?.code || r?.id)) {
            memberRoleCodes.add(String(r.code || r.id).trim().toUpperCase());
          }
        }
      }
    } catch {}
  }

  const userRoles = Array.from(memberRoleCodes);
  const isCustomSuperAdmin = isUserInCustomAdminStorage(email, staffCode);

  // 1. Quản trị viên hệ thống (Toàn quyền)
  const isSuperAdmin =
    email === 'mnlong@tdu.edu.vn' ||
    email.includes('mainhutlong') ||
    email === 'cvdanh@tdu.edu.vn' ||
    staffCode === '01067017' ||
    currentRole === 'admin' ||
    roleType === 'admin' ||
    userRoles.includes('QUAN_TRI_VIEN_HE_THONG') ||
    userRoles.includes('SUPER_ADMIN') ||
    userRoles.includes('PHONG_CONG_NGHE_THONG_TIN') ||
    isCustomSuperAdmin;

  // 2. Phòng Quản lý Đào tạo (chỉ thấy Thanh toán giờ giảng)
  const isDaoTao =
    !isSuperAdmin &&
    (userRoles.includes('PHONG_QUAN_LY_DAO_TAO') ||
      userRoles.includes('DAO_TAO') ||
      dept.includes('đào tạo') ||
      dept.includes('dao tao'));

  // 3. Phòng Quản lý khoa học & HTQT
  const isQLKH =
    !isSuperAdmin &&
    !isDaoTao &&
    (userRoles.includes('PHONG_QLKH_HTQT') ||
      userRoles.includes('PHONG_QLKH') ||
      dept.includes('khoa học') ||
      dept.includes('qlkh') ||
      dept.includes('hợp tác quốc tế'));

  // 4. Phòng Tài chính - Kế hoạch
  const isTaiChinh =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    (userRoles.includes('PHONG_TAI_CHINH_KE_HOACH') ||
      dept.includes('tài chính') ||
      dept.includes('kế hoạch') ||
      dept.includes('tai chinh'));

  // 5. Trung tâm Khảo thí & ĐBCL
  const isKhaoThi =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    !isTaiChinh &&
    (userRoles.includes('TT_KHAO_THI') ||
      userRoles.includes('TT_KT_DBCLGD') ||
      userRoles.includes('KHAO_THI') ||
      dept.includes('khảo thí') ||
      dept.includes('khao thi') ||
      dept.includes('kiểm tra và đảm bảo chất lượng') ||
      dept.includes('đảm bảo chất lượng') ||
      dept.includes('đbcl') ||
      dept.includes('dbcl') ||
      chucVu.includes('khảo thí') ||
      chucVu.includes('đảm bảo chất lượng'));

  // 6. Phòng Tuyển sinh & Truyền thông
  const isTuyenSinh =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    !isTaiChinh &&
    !isKhaoThi &&
    (userRoles.includes('TUYEN_SINH') ||
      userRoles.includes('PHONG_TUYEN_SINH') ||
      userRoles.includes('PHONG_TUYEN_SINH_TRUYEN_THONG') ||
      dept.includes('tuyển sinh') ||
      dept.includes('tuyen sinh') ||
      chucVu.includes('tuyển sinh'));

  // 7. Phòng Công tác chính trị - Quản lý sinh viên (CVHT)
  const isCVHT =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    !isTaiChinh &&
    !isKhaoThi &&
    !isTuyenSinh &&
    (userRoles.includes('UPLOAD_CVHT') ||
      userRoles.includes('CO_VAN_HOC_TAP') ||
      userRoles.includes('PHONG_CTCT_QLSV') ||
      dept.includes('ctct') ||
      dept.includes('qlsv') ||
      dept.includes('công tác chính trị') ||
      dept.includes('cong tac chinh tri') ||
      dept.includes('quản lý sinh viên') ||
      dept.includes('quan ly sinh vien') ||
      chucVu.includes('cố vấn học tập') ||
      chucVu.includes('cvht'));

  // 8. Chuyên viên Khoa (import & quản lý riêng phần Khoa quản lý)
  const isChuyenVienKhoa =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    !isTaiChinh &&
    !isKhaoThi &&
    !isTuyenSinh &&
    !isCVHT &&
    (userRoles.includes('CHUYEN_VIEN_KHOA') ||
      userRoles.includes('UPLOAD_KHOA') ||
      chucVu.includes('chuyên viên khoa') ||
      chucVu.includes('trợ lý khoa') ||
      chucVu.includes('thư ký khoa') ||
      (dept.startsWith('khoa') && chucVu.includes('chuyên viên')));

  // 9. Giảng viên
  const isGiangVien =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    !isTaiChinh &&
    !isKhaoThi &&
    !isTuyenSinh &&
    !isCVHT &&
    !isChuyenVienKhoa &&
    (userRoles.includes('GIANG_VIEN') ||
      email.includes('lvlinh') ||
      chucVu.includes('giảng viên') ||
      chucVu.includes('giang vien') ||
      chucVu.includes('gv') ||
      dept.startsWith('khoa') ||
      roleType === 'lecturer');

  // Tính tập quyền chi tiết thực tế từ ma trận Vai trò & Phân quyền theo group
  const effectivePermSet = new Set<string>();
  const matchedRolesFromCache = cachedRolesList.filter((r: any) => {
    const rCode = String(r?.code || '').trim().toUpperCase();
    const rId = String(r?.id || '').trim().toUpperCase();
    const isMember =
      Array.isArray(r?.members) &&
      r.members.some(
        (m: any) =>
          (m?.email && email && String(m.email).toLowerCase().trim() === email) ||
          (m?.code && staffCode && String(m.code).toLowerCase().trim() === staffCode)
      );
    if (isMember) return true;
    if (rCode && userRoles.includes(rCode)) return true;
    if (rId && userRoles.includes(rId)) return true;
    if (rCode === 'TT_KT_DBCLGD' && isKhaoThi) return true;
    if (rCode === 'PHONG_TUYEN_SINH_TRUYEN_THONG' && isTuyenSinh) return true;
    if (rCode === 'PHONG_CTCT_QLSV' && isCVHT) return true;
    if (rCode === 'PHONG_QUAN_LY_DAO_TAO' && isDaoTao) return true;
    if (rCode === 'PHONG_TAI_CHINH_KE_HOACH' && isTaiChinh) return true;
    if (rCode === 'QUAN_TRI_VIEN_HE_THONG' && isSuperAdmin) return true;
    if (rCode === 'GIANG_VIEN' && isGiangVien) return true;
    return false;
  });

  if (matchedRolesFromCache.length > 0) {
    for (const r of matchedRolesFromCache) {
      const disabledIds = new Set(normalizePermissionIdList(Array.isArray(r?.disabledPermissions) ? r.disabledPermissions : []));
      for (const id of ALL_CANONICAL_PERMISSION_IDS) {
        if (!disabledIds.has(id)) {
          effectivePermSet.add(id);
        }
      }
    }
  } else {
    // Fallback khi chưa từng mở/cache ma trận vai trò: dùng quyền mặc định chuẩn theo vai trò + quyền từ session DB
    const sessionDbPerms = normalizePermissionIdList(
      Array.isArray(currentAccount?.permissions) ? currentAccount!.permissions! : []
    );
    if (sessionDbPerms.length > 0) {
      sessionDbPerms.forEach((p) => effectivePermSet.add(p));
    } else {
      const fallbackRoleCode = isSuperAdmin
        ? 'QUAN_TRI_VIEN_HE_THONG'
        : isDaoTao
        ? 'PHONG_QUAN_LY_DAO_TAO'
        : isTaiChinh
        ? 'PHONG_TAI_CHINH_KE_HOACH'
        : isKhaoThi
        ? 'TT_KT_DBCLGD'
        : isTuyenSinh
        ? 'PHONG_TUYEN_SINH_TRUYEN_THONG'
        : isCVHT
        ? 'PHONG_CTCT_QLSV'
        : isChuyenVienKhoa
        ? 'CHUYEN_VIEN_KHOA'
        : userRoles[0] || 'GIANG_VIEN';
      const defaultDisabled = new Set(getDefaultDisabledPermissionsForRole(fallbackRoleCode, dept));
      for (const id of ALL_CANONICAL_PERMISSION_IDS) {
        if (!defaultDisabled.has(id)) effectivePermSet.add(id);
      }
    }
  }

  // Với tài khoản Chuyên viên Khoa mặc định chưa có role riêng trong bảng vai_tro, giữ quyền Khoa quản lý nếu chưa bị tắt
  if (isChuyenVienKhoa && matchedRolesFromCache.length === 0) {
    ALL_CANONICAL_PERMISSION_IDS.filter(
      (id) => id.startsWith('ctk_cm_') || id.startsWith('ctk_cvht_') || id.startsWith('ctk_nk_')
    ).forEach((id) => effectivePermSet.add(id));
  }

  // Luôn giữ tối thiểu quyền vào trang Vai trò cho Super Admin để không tự khóa
  if (isSuperAdmin) {
    effectivePermSet.add('ht_pq_xem_ds');
    effectivePermSet.add('ht_pq_gan_quyen');
    effectivePermSet.add('ht_pq_tao_vai_tro');
  }

  const enabledPermissions = Array.from(effectivePermSet);
  const hasAny = (prefixesOrIds: string[]) =>
    enabledPermissions.some((p) => prefixesOrIds.some((x) => (x.endsWith('_') ? p.startsWith(x) : p === x)));

  const canViewThanhToanGioGiang = hasAny(['gg_']);
  const canViewNCKH = false;
  const canViewOtherKhaoThi = hasAny(['ctk_kt_']);
  const canViewOtherTuyenSinh = hasAny(['ctk_ts_']);
  const canViewOtherCVHT = false;
  const canViewOtherKhoaQuanLy = hasAny(['ctk_cm_', 'ctk_cvht_']);
  const canViewOtherTongQuat =
    isSuperAdmin ||
    isTaiChinh ||
    (canViewOtherKhaoThi && canViewOtherTuyenSinh && canViewOtherKhoaQuanLy);

  const canViewCongTacKhacGroup =
    canViewOtherTongQuat ||
    canViewOtherKhaoThi ||
    canViewOtherTuyenSinh ||
    canViewOtherKhoaQuanLy ||
    hasAny(['ctk_nk_']);

  const canViewDanhMucGroup =
    canViewThanhToanGioGiang || canViewNCKH || canViewCongTacKhacGroup;

  const canViewThanhToanGroup = hasAny(['tt_ql_', 'tt_chi_tra_']);
  const canViewTraCuuCaNhan = hasAny(['tc_gv_']);
  const canViewQuanLyPhanHoi = hasAny(['ph_xem_ds', 'ph_xu_ly_dinh_chinh', 'ph_tu_choi']);
  const canViewTraCuuGroup = canViewTraCuuCaNhan || canViewQuanLyPhanHoi || hasAny(['ph_gui_moi']);
  const canViewBaoCaoGroup = hasAny(['bc_th_', 'bc_bb_']);
  const canViewHeThongGroup = isSuperAdmin || hasAny(['ht_nd_', 'ht_pq_', 'ht_ch_', 'ht_nk_']);

  let defaultSidebarItem = 'trang_chu';
  let defaultDepartment: DepartmentUnit = 'dao_tao';
  let defaultOtherDutiesTab: 'tong_quan' | 'mau_import' | 'xem_chi_tiet' | 'nhat_ky' = 'xem_chi_tiet';

  if (isDaoTao || (!canViewCongTacKhacGroup && canViewThanhToanGioGiang && !canViewThanhToanGroup)) {
    defaultSidebarItem = 'ke_khai_upload';
    defaultDepartment = 'dao_tao';
  } else if (canViewCongTacKhacGroup && !isSuperAdmin && !isTaiChinh) {
    defaultSidebarItem = 'ke_khai_upload';
    defaultDepartment = 'cong_tac_khac';
    defaultOtherDutiesTab = 'xem_chi_tiet';
  } else if (isTaiChinh) {
    defaultSidebarItem = 'tong_thanh_toan';
  } else if ((isGiangVien || isQLKH) && canViewTraCuuCaNhan) {
    defaultSidebarItem = 'tra_cuu_giang_vien';
  }

  return {
    isSuperAdmin,
    isDaoTao,
    isQLKH,
    isTaiChinh,
    isChuyenVienKhoa,
    isKhaoThi,
    isTuyenSinh,
    isCVHT,
    isGiangVien,
    enabledPermissions,
    canViewDanhMucGroup,
    canViewThanhToanGioGiang,
    canViewNCKH,
    canViewCongTacKhacGroup,
    canViewOtherTongQuat,
    canViewOtherKhaoThi,
    canViewOtherTuyenSinh,
    canViewOtherCVHT,
    canViewOtherKhoaQuanLy,
    canViewThanhToanGroup,
    canViewTraCuuGroup,
    canViewTraCuuCaNhan,
    canViewQuanLyPhanHoi,
    canViewBaoCaoGroup,
    canViewHeThongGroup,
    defaultSidebarItem,
    defaultDepartment,
    defaultOtherDutiesTab,
  };
};

const EXAM_DUTY_CODES = new Set(['RDTL', 'RDTN', 'CTHK', 'CTHK_SDH', 'CBHK']);
const ADMISSION_DUTY_CODES = new Set(['CTTS']);

/**
 * Lọc bản ghi Công tác khác theo phân quyền & dữ liệu import của tài khoản:
 * - Admin hệ thống / Tài chính: xem toàn bộ dữ liệu Công tác khác.
 * - Các tài khoản được phân quyền chuyên trách (Khảo thí, Tuyển sinh, CVHT, Chuyên viên Khoa...):
 *   chỉ hiển thị bản ghi nằm trong phạm vi phân quyền VÀ do chính tài khoản đó import.
 * - Giảng viên: chỉ xem dữ liệu của chính mình.
 */
export const matchesOtherDutyAccountScope = (
  record: Pick<TeachingRecord, 'maCV' | 'phongBanQuanLy' | 'importerEmail' | 'importerMaGV' | 'maGV'>,
  account: Partial<UserAccount> | undefined,
  scope: EffectiveUserScope
): boolean => {
  if (scope.canViewOtherTongQuat) return true;
  if (!account) return false;

  const accEmail = (account.email || '').trim().toLowerCase();
  const accMaGV = (account.maGV || '').trim().toUpperCase();
  const code = String(record.maCV || '').trim().toUpperCase();
  const dept = record.phongBanQuanLy;

  if (scope.isGiangVien) {
    return Boolean(accMaGV && String(record.maGV || '').trim().toUpperCase() === accMaGV);
  }

  // Kiểm tra phạm vi mã công việc / phân hệ theo vai trò được phân quyền
  let inRoleDutyScope = false;
  if (scope.canViewOtherKhaoThi && (dept === 'khao_thi' || EXAM_DUTY_CODES.has(code))) {
    inRoleDutyScope = true;
  }
  if (scope.canViewOtherTuyenSinh && (dept === 'tuyen_sinh' || ADMISSION_DUTY_CODES.has(code))) {
    inRoleDutyScope = true;
  }
  if (
    scope.canViewOtherKhoaQuanLy &&
    ['cong_tac_khac', 'do_an', 'co_van_hoc_tap'].includes(dept) &&
    !EXAM_DUTY_CODES.has(code) &&
    !ADMISSION_DUTY_CODES.has(code)
  ) {
    inRoleDutyScope = true;
  }

  if (!inRoleDutyScope) return false;

  // Chỉ hiện dữ liệu do chính tài khoản này đã import
  const recEmail = (record.importerEmail || '').trim().toLowerCase();
  const recMaGV = (record.importerMaGV || '').trim().toUpperCase();
  if (accEmail && recEmail && recEmail === accEmail) return true;
  if (accMaGV && recMaGV && recMaGV === accMaGV) return true;
  return false;
};
