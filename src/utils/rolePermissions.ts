import { DepartmentUnit, TeachingRecord, UserAccount, UserRole } from '../types';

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
 */
export const resolveEffectiveUserScope = (
  currentAccount?: Partial<UserAccount> & { roles?: string[]; vaiTroCode?: string; donVi?: string; maNhanSu?: string },
  currentRole?: UserRole
): EffectiveUserScope => {
  const email = (currentAccount?.email || '').toLowerCase().trim();
  const dept = (currentAccount?.departmentName || currentAccount?.donVi || '').toLowerCase().trim();
  const chucVu = (currentAccount?.chucVu || currentAccount?.assignedModule || '').toLowerCase().trim();
  const roleType = String(currentAccount?.role || '').toLowerCase();
  const staffCode = (currentAccount?.maGV || currentAccount?.maNhanSu || '').toLowerCase().trim();
  const userRoles: string[] = Array.isArray(currentAccount?.roles) ? currentAccount.roles : [];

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
    isCustomSuperAdmin;

  // 2. Phòng Quản lý Đào tạo (chỉ thấy Thanh toán giờ giảng)
  const isDaoTao =
    !isSuperAdmin &&
    (userRoles.includes('PHONG_QUAN_LY_DAO_TAO') ||
      userRoles.includes('DAO_TAO') ||
      dept.includes('đào tạo') ||
      dept.includes('dao tao'));

  // 3. Phòng Quản lý khoa học & HTQT (chỉ thấy Nghiên cứu khoa học 3 tab)
  const isQLKH =
    !isSuperAdmin &&
    !isDaoTao &&
    (userRoles.includes('PHONG_QLKH_HTQT') ||
      userRoles.includes('PHONG_QLKH') ||
      dept.includes('khoa học') ||
      dept.includes('qlkh') ||
      dept.includes('hợp tác quốc tế'));

  // 4. Phòng Tài chính - Kế hoạch (xem nghiệp vụ thanh toán, ngoại trừ Hệ thống)
  const isTaiChinh =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    (userRoles.includes('PHONG_TAI_CHINH_KE_HOACH') ||
      dept.includes('tài chính') ||
      dept.includes('kế hoạch') ||
      dept.includes('tai chinh'));

  // 5. Trung tâm Khảo thí & ĐBCL (Trung tâm Kiểm tra và Đảm bảo chất lượng giáo dục -> chỉ thấy Coi thi, chấm bài, ra đề)
  const isKhaoThi =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    !isTaiChinh &&
    (userRoles.includes('TT_KHAO_THI') ||
      userRoles.includes('KHAO_THI') ||
      dept.includes('khảo thí') ||
      dept.includes('khao thi') ||
      dept.includes('kiểm tra và đảm bảo chất lượng') ||
      dept.includes('đảm bảo chất lượng') ||
      dept.includes('đbcl') ||
      dept.includes('dbcl') ||
      chucVu.includes('khảo thí') ||
      chucVu.includes('đảm bảo chất lượng'));

  // 6. Phòng Tuyển sinh & Truyền thông (Chuyên viên tuyển sinh -> chỉ thấy Tuyển sinh)
  const isTuyenSinh =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    !isTaiChinh &&
    !isKhaoThi &&
    (userRoles.includes('TUYEN_SINH') ||
      userRoles.includes('PHONG_TUYEN_SINH') ||
      dept.includes('tuyển sinh') ||
      dept.includes('tuyen sinh') ||
      chucVu.includes('tuyển sinh'));

  // 7. Phòng Công tác chính trị - Quản lý sinh viên (chỉ thấy Cố vấn học tập)
  const isCVHT =
    !isSuperAdmin &&
    !isDaoTao &&
    !isQLKH &&
    !isTaiChinh &&
    !isKhaoThi &&
    !isTuyenSinh &&
    (userRoles.includes('UPLOAD_CVHT') ||
      userRoles.includes('CO_VAN_HOC_TAP') ||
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

  // 9. Giảng viên (chỉ thấy Tra cứu cá nhân & xác nhận)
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

  const canViewThanhToanGioGiang = isSuperAdmin || isTaiChinh || isDaoTao;
  const canViewNCKH = false;
  const canViewOtherTongQuat = isSuperAdmin || isTaiChinh;
  const canViewOtherKhaoThi = isSuperAdmin || isTaiChinh || isKhaoThi;
  const canViewOtherTuyenSinh = isSuperAdmin || isTaiChinh || isTuyenSinh;
  // Cố vấn học tập đã được gom chung vào Khoa quản lý
  const canViewOtherCVHT = false;
  const canViewOtherKhoaQuanLy = isSuperAdmin || isTaiChinh || isChuyenVienKhoa || isCVHT;

  const canViewCongTacKhacGroup =
    canViewOtherTongQuat ||
    canViewOtherKhaoThi ||
    canViewOtherTuyenSinh ||
    canViewOtherKhoaQuanLy;

  const canViewDanhMucGroup =
    canViewThanhToanGioGiang || canViewNCKH || canViewCongTacKhacGroup;

  const canViewThanhToanGroup = isSuperAdmin || isTaiChinh;
  const canViewTraCuuCaNhan = isSuperAdmin || isTaiChinh || isGiangVien;
  const canViewQuanLyPhanHoi = isSuperAdmin || isTaiChinh;
  const canViewTraCuuGroup = canViewTraCuuCaNhan || canViewQuanLyPhanHoi;
  const canViewBaoCaoGroup = isSuperAdmin || isTaiChinh;
  const canViewHeThongGroup = isSuperAdmin;

  let defaultSidebarItem = 'trang_chu';
  let defaultDepartment: DepartmentUnit = 'dao_tao';
  let defaultOtherDutiesTab: 'tong_quan' | 'mau_import' | 'xem_chi_tiet' | 'nhat_ky' = 'xem_chi_tiet';

  if (isDaoTao) {
    defaultSidebarItem = 'ke_khai_upload';
    defaultDepartment = 'dao_tao';
  } else if (isKhaoThi || isTuyenSinh || isChuyenVienKhoa || isCVHT) {
    defaultSidebarItem = 'ke_khai_upload';
    defaultDepartment = 'cong_tac_khac';
    defaultOtherDutiesTab = 'xem_chi_tiet';
  } else if (isTaiChinh) {
    defaultSidebarItem = 'tong_thanh_toan';
  } else if (isGiangVien || isQLKH) {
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
