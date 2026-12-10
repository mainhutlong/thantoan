import React, { useState, useMemo, useEffect } from 'react';
import {
  Info,
  LayoutGrid,
  Lock,
  Users,
  Plus,
  Search,
  Save,
  GripVertical,
  Check,
  Trash2,
  UserPlus,
  X,
  Building2,
  Upload,
  Download,
  Palette,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { createStyledWorksheet, saveWorkbookToFile, TemplateColumn } from '../utils/excelTemplateGenerator';
import { RoleGroupPermission } from '../types';
import { FULL_PERSONNEL_245 } from '../data/fullPersonnel245';
import { useConfirmDelete } from '../context/ConfirmDialogContext';
import { getClientAuthHeaders } from '../utils/authHeaders';
import {
  ALL_CANONICAL_PERMISSION_IDS,
  getDefaultDisabledPermissionsForRole,
  normalizePermissionIdList,
  PERMISSION_MODULES,
} from '../data/permissionCatalog';
import { EffectiveUserScope, hasPermission } from '../utils/rolePermissions';
import {
  IconGiangDay,
  IconNgoaiGio,
  IconThanhToanGroup,
  IconTraCuuGroup,
  IconBaoCaoGroup,
  IconHeThong,
} from './Sidebar3DIcons';

export const INITIAL_ROLE_GROUPS: RoleGroupPermission[] = [];

interface PermissionSubItem {
  id: string;
  label: string;
  enabled: boolean;
}

interface PermissionGroupSection {
  id: string;
  title: string;
  items: PermissionSubItem[];
}

interface ModulePermissionCatalog {
  id: string;
  name: string;
  icon: React.ReactNode;
  sections: PermissionGroupSection[];
}

interface RoleItem {
  id: string;
  name: string;
  code: string;
  dotColor: string;
  badgeBg: string;
  badgeText: string;
  description: string;
  members: { id: string; name: string; code: string; unit: string; email: string }[];
  disabledPermissions: string[];
}

const MODULE_ICON_MAP: Record<string, React.ReactNode> = {
  thanh_toan_gio_giang: <IconGiangDay size={18} />,
  cong_tac_khac: <IconNgoaiGio size={18} />,
  thanh_toan: <IconThanhToanGroup size={18} />,
  tra_cuu_phan_hoi: <IconTraCuuGroup size={18} />,
  bao_cao: <IconBaoCaoGroup size={18} />,
  he_thong: <IconHeThong size={18} />,
};

// Danh mục chức năng & quyền hạn đồng bộ 1-1 với bảng quyen_han của CSDL
const MODULE_CATALOG: ModulePermissionCatalog[] = PERMISSION_MODULES.map((m) => ({
  id: m.id,
  name: m.name,
  icon: MODULE_ICON_MAP[m.id] || <IconHeThong size={18} />,
  sections: m.sections.map((s) => ({
    id: s.id,
    title: s.title,
    items: s.items.map((it) => ({
      id: it.id,
      label: it.label,
      enabled: true,
    })),
  })),
}));

const ALL_PERMISSION_IDS = ALL_CANONICAL_PERMISSION_IDS;

// Danh sách cấu hình các vai trò chuẩn hệ thống TDU:
// 1. Quản trị viên hệ thống (nằm ở trên cùng, chứa mnlong)
// 2. Hội đồng cố vấn
// 3. Hội đồng trường
// 4. Ban Giám hiệu
// 5. Phòng Quản lý Đào tạo (nằm ngay dưới Ban Giám hiệu)
// 6. Phòng Quản lý khoa học và Hợp tác quốc tế
// 7. Giảng viên (chứa chung toàn bộ cán bộ có chức vụ Giảng viên)
// 8. Phòng Tài chính - Kế hoạch và các Khoa, Phòng ban, Trung tâm tiếp theo
export const SYSTEM_ROLES_CONFIG = [
  {
    id: 'quan_tri_vien_he_thong',
    name: 'Quản trị viên hệ thống',
    code: 'QUAN_TRI_VIEN_HE_THONG',
    color: '#dc2626',
    desc: 'Quản trị viên hệ thống (Toàn quyền): Toàn quyền truy cập, cấu hình và quản trị mọi phân hệ trên hệ thống.',
  },
  {
    id: 'hoi_dong_co_van',
    name: 'Hội đồng cố vấn',
    code: 'HOI_DONG_CO_VAN',
    color: '#64748b',
    desc: 'Hội đồng Cố vấn cấp cao của Trường Đại học Tây Đô.',
  },
  {
    id: 'hoi_dong_truong',
    name: 'Hội đồng trường',
    code: 'HOI_DONG_TRUONG',
    color: '#6366f1',
    desc: 'Hội đồng Trường Đại học Tây Đô.',
  },
  {
    id: 'ban_giam_hieu',
    name: 'Ban Giám hiệu',
    code: 'BAN_GIAM_HIEU',
    color: '#9333ea',
    desc: 'Ban Giám hiệu Trường Đại học Tây Đô - Phê duyệt tổng hợp và chỉ đạo vận hành.',
  },
  {
    id: 'phong_quan_ly_dao_tao',
    name: 'Phòng Quản lý Đào tạo',
    code: 'PHONG_QUAN_LY_DAO_TAO',
    color: '#2563eb',
    desc: 'Phòng Quản lý Đào tạo: Thấy được menu Thanh toán giờ giảng (toàn quyền) và Phản hồi của giảng viên.',
  },
  {
    id: 'phong_qlkh_htqt',
    name: 'Phòng Quản lý khoa học và Hợp tác quốc tế',
    code: 'PHONG_QLKH_HTQT',
    color: '#0891b2',
    desc: 'Phòng Quản lý khoa học và Hợp tác quốc tế: Thấy được menu Nghiên cứu khoa học (toàn quyền) và Phản hồi của giảng viên.',
  },
  {
    id: 'giang_vien',
    name: 'Giảng viên',
    code: 'GIANG_VIEN',
    color: '#0284c7',
    desc: 'Giảng viên: Tra cứu giờ giảng dạy, nghiên cứu khoa học, xem chi tiết thù lao cá nhân và gửi phản hồi xác nhận.',
  },
  {
    id: 'phong_tai_chinh_ke_hoach',
    name: 'Phòng Tài chính - Kế hoạch',
    code: 'PHONG_TAI_CHINH_KE_HOACH',
    color: '#16a34a',
    desc: 'Phòng Tài chính - Kế hoạch: Xem được toàn bộ số liệu thống kê, tổng hợp thanh toán và chi trả tài chính UNC (ngoại trừ menu Hệ thống).',
  },
  {
    id: 'khoa_co_ban',
    name: 'Khoa cơ bản',
    code: 'KHOA_CO_BAN',
    color: '#0284c7',
    desc: 'Khoa Cơ bản - Giảng viên tra cứu thù lao giảng dạy, NCKH cá nhân và gửi phản hồi.',
  },
  {
    id: 'khoa_luat',
    name: 'Khoa Luật',
    code: 'KHOA_LUAT',
    color: '#0284c7',
    desc: 'Khoa Luật - Giảng viên tra cứu thù lao giảng dạy, NCKH cá nhân và gửi phản hồi.',
  },
  {
    id: 'ban_phap_che_kiem_tra',
    name: 'Ban Pháp chế - Kiểm tra',
    code: 'BAN_PHAP_CHE_KIEM_TRA',
    color: '#64748b',
    desc: 'Ban Pháp chế - Kiểm tra.',
  },
  {
    id: 'tap_chi_nckh_ptkt',
    name: 'Tạp chí NCKH&PTKT',
    code: 'TAP_CHI_NCKH_PTKT',
    color: '#0d9488',
    desc: 'Tạp chí Nghiên cứu Khoa học & Phát triển Kinh tế.',
  },
  {
    id: 'khoa_duoc_dieu_duong',
    name: 'Khoa Dược - Điều dưỡng',
    code: 'KHOA_DUOC_DIEU_DUONG',
    color: '#0284c7',
    desc: 'Khoa Dược - Điều dưỡng - Giảng viên tra cứu thù lao giảng dạy, NCKH cá nhân và gửi phản hồi.',
  },
  {
    id: 'khoa_ke_toan_tai_chinh_ngan_hang',
    name: 'Khoa Kế toán - Tài chính - Ngân hàng',
    code: 'KHOA_KT_TC_NH',
    color: '#0284c7',
    desc: 'Khoa Kế toán - Tài chính - Ngân hàng - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.',
  },
  {
    id: 'khoa_quan_tri_kinh_doanh_du_lich',
    name: 'Khoa Quản trị kinh doanh - Du lịch',
    code: 'KHOA_QTKD_DU_LICH',
    color: '#0284c7',
    desc: 'Khoa Quản trị kinh doanh - Du lịch - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.',
  },
  {
    id: 'khoa_ky_thuat_cong_nghe',
    name: 'Khoa Kỹ thuật - Công nghệ',
    code: 'KHOA_KY_THUAT_CONG_NGHE',
    color: '#0284c7',
    desc: 'Khoa Kỹ thuật - Công nghệ - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.',
  },
  {
    id: 'khoa_ngoai_ngu_xhnv_tt',
    name: 'Khoa Ngoại ngữ - Xã hội nhân văn và Truyền thông',
    code: 'KHOA_NN_XHNV_TT',
    color: '#0284c7',
    desc: 'Khoa Ngoại ngữ - Xã hội nhân văn và Truyền thông - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.',
  },
  {
    id: 'khoa_sinh_hoc_ung_dung',
    name: 'Khoa Sinh học ứng dụng',
    code: 'KHOA_SINH_HOC_UNG_DUNG',
    color: '#0284c7',
    desc: 'Khoa Sinh học ứng dụng - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.',
  },
  {
    id: 'phong_to_chuc_hanh_chinh',
    name: 'Phòng Tổ chức - Hành chính',
    code: 'PHONG_TO_CHUC_HANH_CHINH',
    color: '#ec4899',
    desc: 'Phòng Tổ chức - Hành chính - Quản lý nhân sự, hồ sơ cán bộ giảng viên.',
  },
  {
    id: 'phong_cong_nghe_thong_tin',
    name: 'Phòng Công nghệ thông tin',
    code: 'PHONG_CONG_NGHE_THONG_TIN',
    color: '#dc2626',
    desc: 'Phòng Công nghệ thông tin - Quản trị kỹ thuật hạ tầng hệ thống.',
  },
  {
    id: 'phong_quan_tri_thiet_bi',
    name: 'Phòng Quản trị thiết bị',
    code: 'PHONG_QUAN_TRI_THIET_BI',
    color: '#64748b',
    desc: 'Phòng Quản trị thiết bị.',
  },
  {
    id: 'phong_ctct_qlsv',
    name: 'Phòng Công tác chính trị - Quản lý sinh viên',
    code: 'PHONG_CTCT_QLSV',
    color: '#f97316',
    desc: 'Phòng Công tác chính trị - Quản lý sinh viên.',
  },
  {
    id: 'phong_tuyen_sinh_truyen_thong',
    name: 'Phòng Tuyển sinh và Truyền thông',
    code: 'PHONG_TUYEN_SINH_TRUYEN_THONG',
    color: '#ea580c',
    desc: 'Phòng Tuyển sinh và Truyền thông.',
  },
  {
    id: 'tt_kiem_tra_dbclgd',
    name: 'Trung tâm Kiểm tra và Đảm bảo chất lượng giáo dục',
    code: 'TT_KT_DBCLGD',
    color: '#7c3aed',
    desc: 'Trung tâm Kiểm tra và Đảm bảo chất lượng giáo dục.',
  },
  {
    id: 'tt_ngoai_ngu_tin_hoc',
    name: 'Trung tâm Ngoại ngữ - Tin học',
    code: 'TT_NGOAI_NGU_TIN_HOC',
    color: '#0284c7',
    desc: 'Trung tâm Ngoại ngữ - Tin học.',
  },
  {
    id: 'tt_khoi_nghiep_doi_moi_sang_tao',
    name: 'Trung tâm Khởi nghiệp Đổi mới sáng tạo Hỗ trợ sinh viên và Hợp tác doanh nghiệp',
    code: 'TT_KHOI_NGHIEP_DOANH_NGHIEP',
    color: '#d97706',
    desc: 'Trung tâm Khởi nghiệp Đổi mới sáng tạo Hỗ trợ sinh viên và Hợp tác doanh nghiệp.',
  },
  {
    id: 'thu_vien',
    name: 'Thư viện',
    code: 'THU_VIEN',
    color: '#64748b',
    desc: 'Thư viện Trường Đại học Tây Đô.',
  },
  {
    id: 'van_phong_dang',
    name: 'Văn phòng Đảng',
    code: 'VAN_PHONG_DANG',
    color: '#dc2626',
    desc: 'Văn phòng Đảng ủy Trường Đại học Tây Đô.',
  },
];

export const buildInitialRoles = (): RoleItem[] => {
  const membersMap: Record<string, { id: string; name: string; code: string; unit: string; email: string }[]> = {};
  for (const cfg of SYSTEM_ROLES_CONFIG) {
    membersMap[cfg.id] = [];
  }

  // 1. Quản trị viên hệ thống: Thêm tài khoản mnlong, lvlinh và cvdanh
  const adminStaffs = FULL_PERSONNEL_245.filter(
    (p) =>
      p.email?.toLowerCase().trim() === 'mnlong@tdu.edu.vn' ||
      p.hoTen.toLowerCase().includes('mai nhựt long') ||
      p.email?.toLowerCase().trim() === 'lvlinh@tdu.edu.vn' ||
      p.hoTen.toLowerCase().includes('lê vũ linh') ||
      p.email?.toLowerCase().trim() === 'cvdanh@tdu.edu.vn' ||
      p.hoTen.toLowerCase().includes('cao văn danh') ||
      p.maNhanSu === '01067017'
  );
  for (const staff of adminStaffs) {
    membersMap['quan_tri_vien_he_thong'].push({
      id: `u-${staff.stt}`,
      name: staff.hoTen,
      code: staff.maNhanSu,
      unit: staff.donVi,
      email: staff.email || '',
    });
  }

  // 2. Giảng viên: Cho toàn bộ người dùng có chức vụ là Giảng viên vào chung 1 vai trò
  for (const p of FULL_PERSONNEL_245) {
    const cv = (p.chucVu || '').toLowerCase().trim();
    if (cv.includes('giảng viên')) {
      membersMap['giang_vien'].push({
        id: `u-${p.stt}`,
        name: p.hoTen,
        code: p.maNhanSu,
        unit: p.donVi,
        email: p.email || '',
      });
    }
  }

  // 3. Phân bổ cán bộ vào từng vai trò đơn vị
  for (const p of FULL_PERSONNEL_245) {
    const rawDonVi = (p.donVi || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    const item = {
      id: `u-${p.stt}`,
      name: p.hoTen,
      code: p.maNhanSu,
      unit: p.donVi,
      email: p.email || '',
    };

    let matchedKey: string | null = null;
    for (const cfg of SYSTEM_ROLES_CONFIG) {
      if (cfg.id === 'quan_tri_vien_he_thong' || cfg.id === 'giang_vien') continue;
      const cfgName = cfg.name.replace(/\s+/g, ' ').toLowerCase();
      if (rawDonVi === cfgName || rawDonVi.includes(cfgName) || cfgName.includes(rawDonVi)) {
        matchedKey = cfg.id;
        break;
      }
    }

    if (matchedKey && membersMap[matchedKey]) {
      membersMap[matchedKey].push(item);
    } else {
      membersMap['khoa_co_ban']?.push(item);
    }
  }

  // 4. Bổ sung các thành viên được thêm tùy biến lưu trong localStorage
  try {
    const customRoleMembers = JSON.parse(localStorage.getItem('tdu_custom_role_members') || '{}');
    for (const [rId, list] of Object.entries(customRoleMembers)) {
      if (Array.isArray(list) && membersMap[rId]) {
        const existingCodes = new Set(membersMap[rId].map((m) => m.code?.toLowerCase()));
        for (const item of list as any[]) {
          if (item && item.code && !existingCodes.has(item.code.toLowerCase())) {
            membersMap[rId].push(item);
          }
        }
      }
    }
  } catch {}

  return SYSTEM_ROLES_CONFIG.map((cfg) => {
    const disabled = getDefaultDisabledPermissionsForRole(cfg.code, cfg.name);

    return {
      id: cfg.id,
      name: cfg.name,
      code: cfg.code,
      dotColor: cfg.color,
      badgeBg: '#eff6ff',
      badgeText: cfg.color,
      description: cfg.desc,
      members: membersMap[cfg.id] || [],
      disabledPermissions: disabled,
    };
  });
};

const INITIAL_ROLES: RoleItem[] = buildInitialRoles();

export interface StaffCandidate {
  id: string;
  name: string;
  code: string;
  unit: string;
  email: string;
  chucVu?: string;
}

const DEFAULT_STAFF_CANDIDATES: StaffCandidate[] = FULL_PERSONNEL_245.map((p) => ({
  id: `staff-${p.stt}`,
  name: p.hoTen,
  code: p.maNhanSu,
  unit: p.donVi,
  email: p.email || '',
  chucVu: p.chucVu,
}));

interface SystemRoleGroupPageProps {
  scope?: EffectiveUserScope;
}

const getRoleApiKey = (role?: Pick<RoleItem, 'id' | 'code'>): string =>
  encodeURIComponent(role?.code || role?.id || '');

const broadcastRolesUpdated = () => {
  try {
    window.dispatchEvent(new Event('tdu-roles-updated'));
  } catch {}
};

export const SystemRoleGroupPage: React.FC<SystemRoleGroupPageProps> = ({ scope }) => {
  const { confirmDelete } = useConfirmDelete();
  const canCreateOrEditRole = !scope || hasPermission(scope, 'ht_pq_tao_vai_tro');
  const canTogglePerms = !scope || hasPermission(scope, 'ht_pq_gan_quyen');
  const canAddMember = !scope || hasPermission(scope, 'ht_pq_them_thanh_vien');
  const canRemoveMember = !scope || hasPermission(scope, 'ht_pq_xoa_thanh_vien');

  const [roles, setRoles] = useState<RoleItem[]>(() => {
    try {
      const cached = localStorage.getItem('tdu_roles_state_v3');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // 1. Chuẩn hóa các vai trò mặc định & di trú mã quyền cũ -> mã chuẩn DB
          const initialMapped = INITIAL_ROLES.map((initRole) => {
            const found = parsed.find(
              (p: any) =>
                p.code?.toLowerCase() === initRole.code?.toLowerCase() ||
                p.id === initRole.id ||
                String(p.id) === String(initRole.id) ||
                p.name?.toLowerCase() === initRole.name?.toLowerCase()
            );
            if (!found) return initRole;
            const migratedDisabled = normalizePermissionIdList(
              Array.isArray(found.disabledPermissions) ? found.disabledPermissions : initRole.disabledPermissions
            );
            return {
              ...initRole,
              ...found,
              id: initRole.id, // Giữ ID chuẩn (quan_tri_vien_he_thong,...)
              dotColor: found.dotColor || initRole.dotColor || '#2563eb',
              badgeBg: found.badgeBg || initRole.badgeBg || '#eff6ff',
              badgeText: found.badgeText || initRole.badgeText || '#2563eb',
              members: Array.isArray(found.members) ? found.members : initRole.members || [],
              disabledPermissions: migratedDisabled,
            };
          });

          // 2. Bảo toàn tất cả các vai trò bổ sung (custom roles / DB roles)
          const initCodes = new Set(INITIAL_ROLES.map((r) => r.code?.toLowerCase()));
          const initIds = new Set(INITIAL_ROLES.map((r) => String(r.id)));
          const extraRoles: RoleItem[] = parsed
            .filter(
              (p: any) =>
                p &&
                !initCodes.has(p.code?.toLowerCase()) &&
                !initIds.has(String(p.id))
            )
            .map((p: any) => ({
              id: String(p.id),
              name: p.name || 'Vai trò mới',
              code: p.code || 'ROLE_CUSTOM',
              dotColor: p.dotColor || '#2563eb',
              badgeBg: p.badgeBg || '#eff6ff',
              badgeText: p.badgeText || '#2563eb',
              description: p.description || '',
              members: Array.isArray(p.members) ? p.members : [],
              disabledPermissions: normalizePermissionIdList(
                Array.isArray(p.disabledPermissions) ? p.disabledPermissions : []
              ),
            }));

          return [...initialMapped, ...extraRoles];
        }
      }
    } catch {}
    return INITIAL_ROLES;
  });

  const [dbUsers, setDbUsers] = useState<StaffCandidate[]>([]);

  // Fetch danh sách vai trò, thành viên và người dùng thực tế từ CSDL MySQL qua API
  useEffect(() => {
    fetch('/api/users')
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          const mapped: StaffCandidate[] = json.data
            .filter((u: any) => u?.hoTen && (u?.maNhanSu || u?.email))
            .map((u: any, idx: number) => ({
              id: `db-${u.id || idx}`,
              name: String(u.hoTen || '').trim(),
              code: String(u.maNhanSu || '').trim(),
              unit: String(u.donVi || 'Trường Đại học Tây Đô').trim(),
              email: String(u.email || '').trim(),
              chucVu: String(u.chucVu || 'Cán bộ').trim(),
            }));
          setDbUsers(mapped);
        }
      })
      .catch(() => {});

    fetch('/api/roles')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success && Array.isArray(data.data) && data.data.length > 0) {
          setRoles((prev) => {
            // 1. Cập nhật thông tin cho các vai trò đã có
            const merged = prev.map((r) => {
              const fromApi = data.data.find(
                (d: any) =>
                  d.code?.toLowerCase() === r.code?.toLowerCase() ||
                  d.name?.toLowerCase() === r.name?.toLowerCase() ||
                  String(d.id) === String(r.id)
              );
              if (fromApi) {
                const apiMembers = Array.isArray(fromApi.members) ? fromApi.members : [];
                const apiCodes = new Set(apiMembers.map((m: any) => m.code?.toLowerCase()));
                const localExtra = (r.members || []).filter((m) => !apiCodes.has(m.code?.toLowerCase()));

                let nextDisabled = Array.isArray(r.disabledPermissions) ? r.disabledPermissions : [];
                if (fromApi.hasSavedPermissions && Array.isArray(fromApi.disabledPermissions)) {
                  nextDisabled = normalizePermissionIdList(fromApi.disabledPermissions);
                }

                return {
                  ...r,
                  name: fromApi.name || r.name,
                  description: fromApi.description || r.description,
                  dotColor: fromApi.dotColor || r.dotColor,
                  members: [...apiMembers, ...localExtra],
                  disabledPermissions: nextDisabled,
                };
              }
              return {
                ...r,
                members: Array.isArray(r.members) ? r.members : [],
                disabledPermissions: Array.isArray(r.disabledPermissions) ? r.disabledPermissions : [],
              };
            });

            // 2. Tự động thêm TẤT CẢ các vai trò mới từ CSDL MySQL
            data.data.forEach((d: any) => {
              const alreadyExists = merged.some(
                (m) =>
                  m.code?.toLowerCase() === d.code?.toLowerCase() ||
                  String(m.id) === String(d.id) ||
                  m.name?.toLowerCase() === d.name?.toLowerCase()
              );
              if (!alreadyExists) {
                merged.push({
                  id: String(d.id),
                  name: d.name,
                  code: d.code,
                  description: d.description || `Nhóm vai trò ${d.name} trên hệ thống TDU.`,
                  dotColor: d.dotColor || '#2563eb',
                  badgeBg: d.badgeBg || '#eff6ff',
                  badgeText: d.badgeText || d.dotColor || '#2563eb',
                  members: Array.isArray(d.members) ? d.members : [],
                  disabledPermissions: d.hasSavedPermissions
                    ? normalizePermissionIdList(Array.isArray(d.disabledPermissions) ? d.disabledPermissions : [])
                    : getDefaultDisabledPermissionsForRole(d.code, d.name),
                });
              }
            });

            try {
              localStorage.setItem('tdu_roles_state_v3', JSON.stringify(merged));
            } catch {}
            return merged;
          });
          broadcastRolesUpdated();
        }
      })
      .catch((err) => {
        console.warn('Could not fetch /api/roles, using local roles state', err);
      });
  }, []);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('quan_tri_vien_he_thong');
  const [roleSearchQuery, setRoleSearchQuery] = useState<string>('');
  const [activeTopTab, setActiveTopTab] = useState<'thong_tin' | 'module' | 'quyen_han' | 'thanh_vien'>('quyen_han');
  const [selectedModuleId, setSelectedModuleId] = useState<string>('thanh_toan_gio_giang');
  const [permissionSearch, setPermissionSearch] = useState<string>('');
  const [moduleSearch, setModuleSearch] = useState<string>('');
  const [roleMemberSearch, setRoleMemberSearch] = useState<string>('');
  const [savedToast, setSavedToast] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>('Đã lưu thay đổi phân quyền!');
  const [toastIsError, setToastIsError] = useState<boolean>(false);
  const [dirtyRoleKeys, setDirtyRoleKeys] = useState<Record<string, boolean>>({});
  const [isSavingPerms, setIsSavingPerms] = useState<boolean>(false);
  const [isAddRoleOpen, setIsAddRoleOpen] = useState<boolean>(false);
  const [newRoleName, setNewRoleName] = useState<string>('');

  const showToast = (message: string, isError = false) => {
    setToastMessage(message);
    setToastIsError(isError);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  // State cho Modal Import vai trò từ Excel
  const [isImportRoleModalOpen, setIsImportRoleModalOpen] = useState<boolean>(false);
  const [importRoleFile, setImportRoleFile] = useState<File | null>(null);
  const [parsedImportRoles, setParsedImportRoles] = useState<any[]>([]);
  const [importRoleError, setImportRoleError] = useState<string | null>(null);
  const [isProcessingRoleFile, setIsProcessingRoleFile] = useState<boolean>(false);

  // State cho Popup Modal thêm thành viên vào vai trò
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState<boolean>(false);
  const [memberUnitFilter, setMemberUnitFilter] = useState<string>('ALL');
  const [memberSearchQuery, setMemberSearchQuery] = useState<string>('');
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[0] || INITIAL_ROLES[0],
    [roles, selectedRoleId]
  );

  const selectedModule = useMemo(
    () => MODULE_CATALOG.find((m) => m.id === selectedModuleId) || MODULE_CATALOG[0],
    [selectedModuleId]
  );

  // Danh sách thành viên trong vai trò được lọc theo ô tìm kiếm
  const filteredRoleMembers = useMemo(() => {
    const members = Array.isArray(selectedRole?.members) ? selectedRole.members : [];
    if (!roleMemberSearch.trim()) return members;
    const q = roleMemberSearch.toLowerCase().trim();
    return members.filter(
      (m) =>
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.code && m.code.toLowerCase().includes(q)) ||
        (m.email && m.email.toLowerCase().includes(q)) ||
        (m.unit && m.unit.toLowerCase().includes(q))
    );
  }, [selectedRole?.members, roleMemberSearch]);

  // Danh sách module được lọc theo ô tìm kiếm
  const filteredModuleCatalog = useMemo(() => {
    if (!moduleSearch.trim()) return MODULE_CATALOG;
    const q = moduleSearch.toLowerCase().trim();
    return MODULE_CATALOG.filter((m) => m.name.toLowerCase().includes(q));
  }, [moduleSearch]);

  // Check if a sub-permission is enabled for the selected role
  const isPermEnabled = (permId: string) => {
    if (!selectedRole || !Array.isArray(selectedRole.disabledPermissions)) return true;
    return !selectedRole.disabledPermissions.includes(permId);
  };

  // Toggle single permission
  const handleTogglePerm = (permId: string) => {
    if (!canTogglePerms) return;
    setRoles((prev) => {
      const next = prev.map((role) => {
        const isMatch =
          role.id === selectedRole.id ||
          (role.code && selectedRole.code && role.code.toLowerCase() === selectedRole.code.toLowerCase());
        if (!isMatch) return role;
        const curDisabled = Array.isArray(role.disabledPermissions) ? role.disabledPermissions : [];
        const exists = curDisabled.includes(permId);
        return {
          ...role,
          disabledPermissions: exists
            ? curDisabled.filter((id) => id !== permId)
            : [...curDisabled, permId],
        };
      });
      try {
        localStorage.setItem('tdu_roles_state_v3', JSON.stringify(next));
      } catch {}
      return next;
    });
    broadcastRolesUpdated();
    setDirtyRoleKeys((prev) => ({ ...prev, [selectedRole.id]: true }));
    broadcastRolesUpdated();
  };

  // Toggle entire section: nếu đang bật >= 1 quyền -> tắt hết nhóm; nếu tắt hết -> bật cả nhóm
  const handleToggleSection = (section: PermissionGroupSection) => {
    if (!canTogglePerms) return;
    const allIds = section.items.map((i) => i.id);
    const anyEnabled = allIds.some((id) => isPermEnabled(id));

    setRoles((prev) => {
      const next = prev.map((role) => {
        const isMatch =
          role.id === selectedRole.id ||
          (role.code && selectedRole.code && role.code.toLowerCase() === selectedRole.code.toLowerCase());
        if (!isMatch) return role;
        const curDisabled = Array.isArray(role.disabledPermissions) ? role.disabledPermissions : [];
        const nextDisabled = new Set(curDisabled);
        if (anyEnabled) {
          allIds.forEach((id) => nextDisabled.add(id));
        } else {
          allIds.forEach((id) => nextDisabled.delete(id));
        }
        return {
          ...role,
          disabledPermissions: Array.from(nextDisabled),
        };
      });
      try {
        localStorage.setItem('tdu_roles_state_v3', JSON.stringify(next));
      } catch {}
      return next;
    });
    broadcastRolesUpdated();
    setDirtyRoleKeys((prev) => ({ ...prev, [selectedRole.id]: true }));
    broadcastRolesUpdated();
  };

  // Toggle entire module: nếu có ít nhất 1 quyền đang bật -> tắt cả module; nếu 0 -> bật cả module
  const handleToggleEntireModule = (mod: ModulePermissionCatalog) => {
    if (!canTogglePerms) return;
    const allIds = mod.sections.flatMap((s) => s.items.map((i) => i.id));
    const anyEnabled = allIds.some((id) => isPermEnabled(id));

    setRoles((prev) => {
      const next = prev.map((role) => {
        const isMatch =
          role.id === selectedRole.id ||
          (role.code && selectedRole.code && role.code.toLowerCase() === selectedRole.code.toLowerCase());
        if (!isMatch) return role;
        const curDisabled = Array.isArray(role.disabledPermissions) ? role.disabledPermissions : [];
        const nextDisabled = new Set(curDisabled);
        if (anyEnabled) {
          allIds.forEach((id) => nextDisabled.add(id));
        } else {
          allIds.forEach((id) => nextDisabled.delete(id));
        }
        return {
          ...role,
          disabledPermissions: Array.from(nextDisabled),
        };
      });
      try {
        localStorage.setItem('tdu_roles_state_v3', JSON.stringify(next));
      } catch {}
      return next;
    });
    broadcastRolesUpdated();
    setDirtyRoleKeys((prev) => ({ ...prev, [selectedRole.id]: true }));
    broadcastRolesUpdated();
  };

  // 1. Lưu thay đổi phân quyền vào CSDL MySQL (bảng vai_tro_quyen)
  const handleSavePermissions = async () => {
    if (!canTogglePerms || isSavingPerms) return;
    const curDisabled = Array.isArray(selectedRole.disabledPermissions) ? selectedRole.disabledPermissions : [];
    const enabledPermissions = ALL_PERMISSION_IDS.filter(
      (id) => !curDisabled.includes(id)
    );

    setIsSavingPerms(true);
    let apiSuccess = false;
    let apiMessage = '';
    try {
      const res = await fetch(`/api/roles/${getRoleApiKey(selectedRole)}/permissions`, {
        method: 'PUT',
        credentials: 'include',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({ enabledPermissions }),
      });
      const data = await res.json().catch(() => ({}));
      apiSuccess = Boolean(res.ok && data?.success);
      apiMessage = data?.message || '';
    } catch {
      apiSuccess = false;
    } finally {
      setIsSavingPerms(false);
    }

    if (!apiSuccess) {
      showToast(apiMessage || 'Lưu phân quyền vào CSDL thất bại! Thay đổi chưa được lưu trên máy chủ.', true);
      return;
    }

    try {
      localStorage.setItem('tdu_roles_state_v3', JSON.stringify(roles));
    } catch {}
    broadcastRolesUpdated();
    setDirtyRoleKeys((prev) => ({ ...prev, [selectedRole.id]: false }));
    showToast(apiMessage || `Đã lưu ${enabledPermissions.length} quyền vào CSDL!`);
  };

  // Alias tương thích cho các chỗ gọi handleSave
  const handleSave = handleSavePermissions;

  // Chuyển vai trò kèm cảnh báo nếu có thay đổi phân quyền chưa lưu
  const handleSelectRole = (nextRoleId: string) => {
    if (selectedRole && nextRoleId !== selectedRole.id && dirtyRoleKeys[selectedRole.id]) {
      const ok = window.confirm(
        `Vai trò "${selectedRole.name}" đang có thay đổi phân quyền chưa lưu. Bỏ qua thay đổi chưa lưu và chuyển sang vai trò khác?`
      );
      if (!ok) return;
      setDirtyRoleKeys((prev) => ({ ...prev, [selectedRole.id]: false }));
    }
    setSelectedRoleId(nextRoleId);
  };

  // 2. Thêm vai trò mới (lưu vào MySQL bảng vai_tro)
  const handleAddRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;

    const cleanCode = newRoleName
      .trim()
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/Đ/g, 'D')
      .replace(/[^A-Z0-9]/g, '_')
      .replace(/_+/g, '_');

    let createdId = '';

    try {
      const res = await fetch('/api/roles', {
        method: 'POST',
        credentials: 'include',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          name: newRoleName.trim(),
          code: cleanCode,
          description: `Nhóm vai trò ${newRoleName.trim()} trên hệ thống Thanh toán giờ giảng TDU.`,
          dotColor: '#2563eb',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.id) {
        showToast(data?.message || 'Không thể tạo nhóm vai trò mới trên CSDL!', true);
        return;
      }
      createdId = String(data.id);
    } catch (err) {
      console.warn('Lỗi tạo vai trò trong MySQL:', err);
      showToast('Lỗi kết nối máy chủ khi tạo nhóm vai trò mới!', true);
      return;
    }

    const created: RoleItem = {
      id: createdId,
      name: newRoleName.trim(),
      code: cleanCode,
      dotColor: '#2563eb',
      badgeBg: '#eff6ff',
      badgeText: '#2563eb',
      description: `Nhóm vai trò ${newRoleName.trim()} trên hệ thống Thanh toán giờ giảng TDU.`,
      members: [],
      disabledPermissions: [],
    };

    setRoles((prev) => {
      const next = [...prev, created];
      try {
        localStorage.setItem('tdu_roles_state_v3', JSON.stringify(next));
      } catch {}
      return next;
    });
    broadcastRolesUpdated();

    setSelectedRoleId(createdId);
    setNewRoleName('');
    setIsAddRoleOpen(false);
    showToast('Đã tạo mới nhóm vai trò thành công!');
  };

  // 3. Cập nhật thông tin vai trò (Tên, Mã, Mô tả, Màu sắc) vào MySQL
  const handleSaveRoleInfo = async () => {
    if (!canCreateOrEditRole) return;
    try {
      const res = await fetch(`/api/roles/${getRoleApiKey(selectedRole)}`, {
        method: 'PUT',
        credentials: 'include',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          name: selectedRole.name,
          code: selectedRole.code,
          description: selectedRole.description,
          dotColor: selectedRole.dotColor,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        showToast(json?.message || 'Lỗi cập nhật thông tin vai trò trong MySQL.', true);
        return;
      }
    } catch {
      showToast('Chưa kết nối được API khi lưu thông tin vai trò.', true);
      return;
    }

    try {
      localStorage.setItem('tdu_roles_state_v3', JSON.stringify(roles));
    } catch {}
    broadcastRolesUpdated();
    showToast('Đã lưu thông tin vai trò thành công!');
  };

  // 4. Xóa vai trò khỏi CSDL MySQL
  const handleDeleteRole = async (roleId: string) => {
    if (!canCreateOrEditRole) return;
    if (roleId === 'quan_tri_vien_he_thong' || selectedRole.code === 'QUAN_TRI_VIEN_HE_THONG') {
      alert('Không thể xóa vai trò Quản trị viên hệ thống!');
      return;
    }

    const ok = await confirmDelete({
      title: 'Xác nhận xóa vai trò hệ thống',
      targetName: selectedRole.name,
      targetType: selectedRole.code,
      message: `Bạn có chắc chắn muốn xóa vai trò "${selectedRole.name}" không?`,
      dangerNotice: 'Thao tác này sẽ xóa vai trò cùng toàn bộ liên kết phân quyền và thành viên trong CSDL MySQL.',
      confirmText: 'Xóa vai trò',
    });

    if (!ok) {
      return;
    }

    try {
      const res = await fetch(`/api/roles/${getRoleApiKey(selectedRole)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getClientAuthHeaders(false),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        showToast(json?.message || 'Không thể xóa vai trò khỏi MySQL.', true);
        return;
      }
    } catch {
      showToast('Chưa kết nối được API khi xóa vai trò.', true);
      return;
    }

    const nextRoles = roles.filter((r) => r.id !== roleId);
    setRoles(nextRoles);
    setSelectedRoleId('quan_tri_vien_he_thong');
    try {
      localStorage.setItem('tdu_roles_state_v3', JSON.stringify(nextRoles));
    } catch {}
    broadcastRolesUpdated();
    showToast('Đã xóa vai trò khỏi CSDL thành công!');
  };

  // 5. Tải file mẫu Import vai trò chuẩn hóa
  const handleDownloadRoleTemplate = () => {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center', editable: true },
      { header: 'Tên vai trò (*)', key: 'ten_vai_tro', width: 28, isYellow: true, align: 'left', editable: true },
      { header: 'Mã vai trò (*)', key: 'ma_vai_tro', width: 22, isYellow: true, align: 'center', editable: true },
      { header: 'Mô tả vai trò', key: 'mo_ta', width: 45, align: 'left', editable: true },
      { header: 'Màu sắc (Mã Hex)', key: 'mau_sac', width: 18, align: 'center', editable: true },
    ];

    const sampleRows = [
      [1, 'Ban Đảm bảo chất lượng', 'BAN_DBCL', 'Ban Kiểm tra và Đảm bảo chất lượng giáo dục TDU', '#7c3aed'],
      [2, 'Bộ môn Giáo dục thể chất', 'BM_GDTC', 'Giảng viên bộ môn GDTC tra cứu thù lao và kê khai giờ dạy', '#0284c7'],
      [3, 'Thanh tra nội bộ', 'THANH_TRA_NOI_BO', 'Ban Thanh tra nội bộ giám sát giờ giảng và chi trả', '#dc2626'],
    ];

    const ws = createStyledWorksheet(
      'MẪU NHẬP DỮ LIỆU NHÓM VAI TRÒ & PHÂN QUYỀN HỆ THỐNG - TRƯỜNG ĐH TÂY ĐÔ',
      columns,
      sampleRows,
      undefined,
      {
        unitName: 'PHÒNG CÔNG NGHỆ THÔNG TIN',
        subTitle: 'Năm học 2026 - 2027 (Cột màu vàng là thông tin bắt buộc)',
        documentNo: 'BM-TDU-VT-01-IMPORT',
      }
    );

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mau_Import_Vai_Tro');
    saveWorkbookToFile(wb, 'TDU_Mau_Import_Vai_Tro.xlsx');
  };

  // 6. Xuất danh sách toàn bộ vai trò ra Excel chuẩn TDU
  const handleExportRolesExcel = () => {
    const columns: TemplateColumn[] = [
      { header: 'STT', key: 'stt', width: 6, align: 'center' },
      { header: 'Mã vai trò (*)', key: 'ma_vai_tro', width: 22, isYellow: true, align: 'center' },
      { header: 'Tên nhóm vai trò (*)', key: 'ten_vai_tro', width: 30, isYellow: true, align: 'left' },
      { header: 'Số lượng thành viên', key: 'so_luong_thanh_vien', width: 20, align: 'center' },
      { header: 'Số quyền được kích hoạt', key: 'so_quyen_kich_hoat', width: 22, align: 'center' },
      { header: 'Màu sắc đại diện', key: 'mau_sac', width: 18, align: 'center' },
      { header: 'Mô tả chức năng & phạm vi', key: 'mo_ta', width: 50, align: 'left' },
    ];

    const dataRows = roles.map((r, idx) => {
      const curDisabled = Array.isArray(r.disabledPermissions) ? r.disabledPermissions : [];
      const curMembers = Array.isArray(r.members) ? r.members : [];
      const activePermCount = ALL_PERMISSION_IDS.filter((id) => !curDisabled.includes(id)).length;
      return [
        idx + 1,
        r.code,
        r.name,
        curMembers.length,
        `${activePermCount}/${ALL_PERMISSION_IDS.length} quyền`,
        r.dotColor,
        r.description,
      ];
    });

    const summaryRow = [
      `TỔNG CỘNG (${roles.length} vai trò)`,
      '', '',
      roles.reduce((s, r) => s + (Array.isArray(r.members) ? r.members.length : 0), 0),
      '', '', ''
    ];

    const ws = createStyledWorksheet(
      'BẢNG TỔNG HỢP DANH SÁCH VAI TRÒ & PHÂN QUYỀN HỆ THỐNG - TRƯỜNG ĐH TÂY ĐÔ',
      columns,
      dataRows,
      summaryRow,
      {
        unitName: 'PHÒNG CÔNG NGHỆ THÔNG TIN',
        subTitle: `Năm học 2026 - 2027 (Cập nhật ngày ${new Date().toLocaleDateString('vi-VN')})`,
        documentNo: 'BM-TDU-VT-01',
      }
    );

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Danh_Sach_Vai_Tro');
    saveWorkbookToFile(wb, `TDU_Danh_Sach_Vai_Tro_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // 7. Xử lý đọc file Excel Import vai trò
  const handleProcessRoleExcelFile = (file: File) => {
    setImportRoleFile(file);
    setImportRoleError(null);
    setIsProcessingRoleFile(true);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rawJson: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

        if (!rawJson || rawJson.length < 2) {
          setImportRoleError('File Excel không có dữ liệu hoặc chỉ có dòng tiêu đề.');
          setIsProcessingRoleFile(false);
          return;
        }

        let headerRowIdx = -1;
        for (let i = 0; i < Math.min(rawJson.length, 12); i++) {
          const rowStr = rawJson[i].map((c) => String(c).toLowerCase()).join(' ');
          if (rowStr.includes('tên vai trò') || rowStr.includes('mã vai trò') || rowStr.includes('vai trò')) {
            headerRowIdx = i;
            break;
          }
        }

        if (headerRowIdx === -1) {
          headerRowIdx = 0;
        }

        const parsed: any[] = [];
        for (let r = headerRowIdx + 1; r < rawJson.length; r++) {
          const row = rawJson[r];
          if (!row || row.length === 0) continue;

          const firstCell = String(row[0] || '').trim();
          if (firstCell.startsWith('stt') || firstCell.startsWith('ten_') || firstCell.startsWith('ma_')) continue;

          const name = String(row[1] || row[0] || '').trim();
          if (!name || name.toLowerCase().includes('tổng cộng') || name.startsWith('(')) continue;

          const code = String(row[2] || name)
            .trim()
            .toUpperCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/Đ/g, 'D')
            .replace(/[^A-Z0-9]/g, '_')
            .replace(/_+/g, '_');

          const desc = String(row[3] || `Nhóm vai trò ${name}`).trim();
          const color = String(row[4] || '#2563eb').trim();

          parsed.push({
            name,
            code,
            description: desc,
            dotColor: color.startsWith('#') ? color : '#2563eb',
          });
        }

        if (parsed.length === 0) {
          setImportRoleError('Không tìm thấy dòng dữ liệu vai trò hợp lệ. Vui lòng tải file mẫu để kiểm tra.');
        } else {
          setParsedImportRoles(parsed);
        }
      } catch (err: any) {
        setImportRoleError('Lỗi đọc file Excel: ' + (err.message || 'Lỗi không xác định'));
      } finally {
        setIsProcessingRoleFile(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  // 8. Xác nhận nạp danh sách vai trò vào MySQL
  const handleConfirmImportRoles = async () => {
    if (parsedImportRoles.length === 0) return;

    try {
      const res = await fetch('/api/roles/import', {
        method: 'POST',
        credentials: 'include',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({ roles: parsedImportRoles }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        showToast(json?.message || 'Không thể import danh sách vai trò lên CSDL!', true);
        return;
      }
    } catch (err) {
      console.warn('Lỗi gửi import vai trò tới MySQL:', err);
      showToast('Lỗi kết nối máy chủ khi import vai trò!', true);
      return;
    }

    const newItems: RoleItem[] = parsedImportRoles.map((p, idx) => ({
      id: `role_imp_${Date.now()}_${idx}`,
      name: p.name,
      code: p.code,
      dotColor: p.dotColor,
      badgeBg: '#eff6ff',
      badgeText: p.dotColor,
      description: p.description,
      members: [],
      disabledPermissions: [],
    }));

    setRoles((prev) => {
      const existingCodes = new Set(prev.map((r) => r.code.toUpperCase()));
      const toAdd = newItems.filter((item) => !existingCodes.has(item.code.toUpperCase()));
      const next = [...prev, ...toAdd];
      try {
        localStorage.setItem('tdu_roles_state_v3', JSON.stringify(next));
      } catch {}
      return next;
    });
    broadcastRolesUpdated();

    const count = parsedImportRoles.length;
    setIsImportRoleModalOpen(false);
    setImportRoleFile(null);
    setParsedImportRoles([]);
    setImportRoleError(null);
    alert(`Import thành công! Đã nạp ${count} vai trò vào CSDL MySQL.`);
  };

  // Aggregate available staff (from localStorage + defaults)
  const allCandidates = useMemo<StaffCandidate[]>(() => {
    let importedCandidates: StaffCandidate[] = [];
    try {
      const raw = localStorage.getItem('tdu_system_users_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          importedCandidates = parsed.map((u: any, idx: number) => ({
            id: u.id || `imp_${idx}`,
            name: u.hoTen,
            code: u.maNhanSu || `TDU${String(idx + 1).padStart(5, '0')}`,
            unit: u.donVi || 'Trường Đại học Tây Đô',
            email: u.email || `${(u.maNhanSu || 'canbo').toLowerCase()}@tdu.edu.vn`,
            chucVu: u.chucVu || 'Cán bộ',
          }));
        }
      }
    } catch {
      // fallback
    }

    const map = new Map<string, StaffCandidate>();
    DEFAULT_STAFF_CANDIDATES.forEach((c) => map.set(c.code.toLowerCase(), c));
    importedCandidates.forEach((c) => map.set(c.code.toLowerCase(), c));
    dbUsers.forEach((c) => {
      if (c.code) map.set(c.code.toLowerCase(), c);
    });
    return Array.from(map.values());
  }, [dbUsers]);

  // Unique units for dropdown
  const availableUnits = useMemo(() => {
    const set = new Set<string>();
    allCandidates.forEach((c) => {
      if (c.unit) set.add(c.unit.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [allCandidates]);

  // Filtered candidates according to unit filter & search
  const filteredCandidates = useMemo(() => {
    return allCandidates.filter((c) => {
      if (memberUnitFilter !== 'ALL' && c.unit !== memberUnitFilter) {
        return false;
      }
      if (memberSearchQuery.trim()) {
        const q = memberSearchQuery.toLowerCase().trim();
        const matchName = c.name.toLowerCase().includes(q);
        const matchEmail = c.email.toLowerCase().includes(q);
        const matchCode = c.code.toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchCode) return false;
      }
      return true;
    });
  }, [allCandidates, memberUnitFilter, memberSearchQuery]);

  // Selectable candidates (not yet in current role)
  const selectableCandidates = useMemo(() => {
    return filteredCandidates.filter(
      (c) => !selectedRole.members.some((m) => m.id === c.id || m.code.toLowerCase() === c.code.toLowerCase())
    );
  }, [filteredCandidates, selectedRole.members]);

  const handleToggleSelectCandidate = (candidateId: string) => {
    setSelectedCandidateIds((prev) =>
      prev.includes(candidateId) ? prev.filter((id) => id !== candidateId) : [...prev, candidateId]
    );
  };

  const handleToggleSelectAll = () => {
    const selectableIds = selectableCandidates.map((c) => c.id);
    const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedCandidateIds.includes(id));
    if (allSelected) {
      setSelectedCandidateIds((prev) => prev.filter((id) => !selectableIds.includes(id)));
    } else {
      setSelectedCandidateIds((prev) => Array.from(new Set([...prev, ...selectableIds])));
    }
  };

  const handleConfirmAddMembers = async () => {
    if (!canAddMember) return;
    const toAdd = allCandidates.filter((c) => selectedCandidateIds.includes(c.id));
    if (toAdd.length === 0) return;

    const existingCodes = new Set(selectedRole.members.map((m) => m.code.toLowerCase()));
    const newMembers = toAdd
      .filter((c) => !existingCodes.has(c.code.toLowerCase()))
      .map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
        unit: c.unit,
        email: c.email,
        chucVu: c.chucVu || 'Cán bộ',
      }));

    if (newMembers.length === 0) {
      setIsAddMemberModalOpen(false);
      setSelectedCandidateIds([]);
      return;
    }

    // 1. Gửi API backend MySQL POST /api/roles/:roleId/members trước để đảm bảo lưu đồng bộ
    let apiOk = true;
    let apiMsg = '';
    try {
      const res = await fetch(`/api/roles/${getRoleApiKey(selectedRole)}/members`, {
        method: 'POST',
        credentials: 'include',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          members: newMembers,
          userIds: newMembers.map((m) => m.code || m.email || m.id),
        }),
      });
      const json = await res.json().catch(() => ({}));
      apiOk = Boolean(res.ok && json?.success);
      apiMsg = json?.message || '';
    } catch {
      apiOk = false;
    }

    if (!apiOk) {
      showToast(apiMsg || 'Không thể thêm thành viên vào vai trò trên CSDL!', true);
      return;
    }

    // 2. Cập nhật state & lưu cache toàn bộ roles
    setRoles((prev) => {
      const nextRoles = prev.map((role) => {
        if (role.id !== selectedRole.id) return role;
        return {
          ...role,
          members: [...role.members, ...newMembers.map(({ chucVu: _cv, ...rest }) => rest)],
        };
      });
      try {
        localStorage.setItem('tdu_roles_state_v3', JSON.stringify(nextRoles));
      } catch {}
      return nextRoles;
    });

    // 3. Lưu vào localStorage cache & đồng bộ session tdu_auth_user cho bất kỳ vai trò nào
    try {
      const cache = JSON.parse(localStorage.getItem('tdu_custom_role_members') || '{}');
      const cur = cache[selectedRole.id] || [];
      const curCodes = new Set(cur.map((x: any) => x.code?.toLowerCase()));
      const toCache = [...cur, ...newMembers.filter((m) => !curCodes.has(m.code?.toLowerCase()))];
      cache[selectedRole.id] = toCache;
      localStorage.setItem('tdu_custom_role_members', JSON.stringify(cache));

      const authUserStr = localStorage.getItem('tdu_auth_user');
      if (authUserStr && selectedRole.code) {
        const authUser = JSON.parse(authUserStr);
        const isSelf = newMembers.some(
          (m) =>
            (m.email && authUser.email && m.email.toLowerCase() === authUser.email.toLowerCase()) ||
            (m.code && authUser.maNhanSu && m.code.toLowerCase() === authUser.maNhanSu.toLowerCase())
        );
        if (isSelf) {
          const curRoles = Array.isArray(authUser.roles) ? authUser.roles : [];
          if (!curRoles.includes(selectedRole.code)) {
            curRoles.push(selectedRole.code);
            authUser.roles = curRoles;
            localStorage.setItem('tdu_auth_user', JSON.stringify(authUser));
          }
        }
      }
    } catch {}

    setIsAddMemberModalOpen(false);
    setSelectedCandidateIds([]);
    setActiveTopTab('thanh_vien');
    broadcastRolesUpdated();
    showToast(
      apiOk ? apiMsg || `Đã thêm ${newMembers.length} thành viên vào vai trò!` : 'Đã thêm trên giao diện (chưa đồng bộ được MySQL).',
      !apiOk
    );
  };

  const handleRemoveMember = async (mem: { id: string; name: string; code: string; unit: string; email: string }) => {
    if (!canRemoveMember) return;
    const ok = await confirmDelete({
      title: 'Xác nhận xóa thành viên',
      targetName: `${mem.name} (${mem.code || mem.email})`,
      targetType: selectedRole?.name || 'Vai trò',
      message: `Bạn có chắc chắn muốn gỡ bỏ thành viên này khỏi vai trò "${selectedRole?.name}" không?`,
      dangerNotice: 'Thành viên sẽ mất các quyền truy cập thuộc vai trò này sau khi xóa.',
      confirmText: 'Xóa khỏi vai trò',
    });

    if (!ok) {
      return;
    }

    // 1. Gửi API DELETE /api/roles/:roleId/members/:userId
    let apiOk = true;
    let apiErrMsg = '';
    try {
      const res = await fetch(
        `/api/roles/${getRoleApiKey(selectedRole)}/members/${encodeURIComponent(mem.code || mem.email || mem.id)}`,
        {
          method: 'DELETE',
          credentials: 'include',
          headers: getClientAuthHeaders(false),
        }
      );
      const json = await res.json().catch(() => ({}));
      apiOk = Boolean(res.ok && json?.success);
      apiErrMsg = json?.message || '';
    } catch {
      apiOk = false;
    }

    if (!apiOk) {
      showToast(apiErrMsg || 'Không thể gỡ bỏ thành viên khỏi vai trò trên CSDL!', true);
      return;
    }

    // 2. Cập nhật state & lưu cache toàn bộ roles
    setRoles((prev) => {
      const nextRoles = prev.map((r) =>
        r.id === selectedRole.id
          ? {
              ...r,
              members: r.members.filter((m) => m.id !== mem.id && m.code !== mem.code),
            }
          : r
      );
      try {
        localStorage.setItem('tdu_roles_state_v3', JSON.stringify(nextRoles));
      } catch {}
      return nextRoles;
    });

    // 3. Cập nhật localStorage & đồng bộ session tdu_auth_user
    try {
      const cache = JSON.parse(localStorage.getItem('tdu_custom_role_members') || '{}');
      if (cache[selectedRole.id]) {
        cache[selectedRole.id] = cache[selectedRole.id].filter(
          (m: any) => m.id !== mem.id && m.code !== mem.code
        );
        localStorage.setItem('tdu_custom_role_members', JSON.stringify(cache));
      }

      const authUserStr = localStorage.getItem('tdu_auth_user');
      if (authUserStr && selectedRole.code) {
        const authUser = JSON.parse(authUserStr);
        if (
          (mem.email && authUser.email && mem.email.toLowerCase() === authUser.email.toLowerCase()) ||
          (mem.code && authUser.maNhanSu && mem.code.toLowerCase() === authUser.maNhanSu.toLowerCase())
        ) {
          if (Array.isArray(authUser.roles)) {
            authUser.roles = authUser.roles.filter((x: string) => x !== selectedRole.code);
            localStorage.setItem('tdu_auth_user', JSON.stringify(authUser));
          }
        }
      }
    } catch {}

    broadcastRolesUpdated();
    showToast(
      apiOk ? 'Đã gỡ bỏ thành viên khỏi vai trò!' : 'Đã gỡ trên giao diện (chưa đồng bộ được MySQL).',
      !apiOk
    );
  };

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden select-none font-sans">
      {/* Top Title Bar: "Vai trò" */}
      <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0 bg-white">
        <div className="flex items-center gap-3">
          <h1 className="text-[18px] font-bold text-slate-800 tracking-tight">Vai trò & Phân quyền hệ thống</h1>
          <span className="text-[11.5px] bg-blue-50 text-blue-700 font-medium px-2.5 py-0.5 rounded-full border border-blue-200">
            {MODULE_CATALOG.length} phân hệ module chuẩn · {ALL_PERMISSION_IDS.length} quyền chi tiết
          </span>
        </div>
        {savedToast && (
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-[12px] font-medium animate-fadeIn ${
              toastIsError
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            {toastIsError ? <AlertCircle className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
            <span>{toastMessage}</span>
          </div>
        )}
      </div>

      {/* Main Content Split: Left Role List + Right Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* ============================================================
            LEFT COLUMN: DANH SÁCH VAI TRÒ
            ============================================================ */}
        <div className="w-[285px] border-r border-slate-200 flex flex-col shrink-0 bg-white">
          <div className="px-3.5 pt-3.5 pb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              DANH SÁCH VAI TRÒ ({roles.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!canCreateOrEditRole}
                onClick={() => setIsImportRoleModalOpen(true)}
                className="w-6 h-6 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title="Nhập danh sách vai trò từ Excel"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleExportRolesExcel}
                className="w-6 h-6 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                title="Xuất danh sách vai trò ra Excel"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!canCreateOrEditRole}
                onClick={() => setIsAddRoleOpen(true)}
                className="w-6 h-6 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title="Thêm vai trò mới"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* Quick search among 26 unit roles */}
          <div className="px-2.5 pb-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm vai trò / đơn vị..."
                value={roleSearchQuery}
                onChange={(e) => setRoleSearchQuery(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 text-[12px] bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-700"
              />
              {roleSearchQuery && (
                <button
                  type="button"
                  onClick={() => setRoleSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
            {roles
              .filter((role) => {
                if (!roleSearchQuery.trim()) return true;
                const q = roleSearchQuery.toLowerCase().trim();
                return role.name.toLowerCase().includes(q) || role.code.toLowerCase().includes(q);
              })
              .map((role) => {
                const isSelected = selectedRole && role.id === selectedRole.id;
                const memCount = (role.members || []).length;
                return (
                  <button
                    key={role.id}
                    onClick={() => handleSelectRole(role.id)}
                    title={`${role.name} (${memCount} thành viên)`}
                    className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2 transition-all cursor-pointer relative ${
                      isSelected
                        ? 'bg-[#eff6ff] text-[#1d4ed8] font-semibold shadow-2xs'
                        : 'text-slate-700 hover:bg-slate-50 font-normal'
                    }`}
                  >
                    {/* Left active blue bar indicator */}
                    {isSelected && (
                      <span className="absolute left-0 top-1 bottom-1 w-[3.5px] bg-[#2563eb] rounded-r" />
                    )}

                    {/* Colored status dot */}
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: role.dotColor || '#2563eb' }}
                    />

                    {/* Role Name */}
                    <span className="text-[12px] truncate flex-1">{role.name}</span>

                    {/* Member count badge */}
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                        isSelected
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {memCount}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* ============================================================
            RIGHT WORKSPACE: ROLE HEADER + TABS + MODULE & PERMISSIONS
            ============================================================ */}
        <div className="flex-1 flex flex-col overflow-hidden bg-white">
          {/* Role Header & 4 Horizontal Tabs */}
          <div className="px-6 pt-4 border-b border-slate-200 shrink-0 bg-white">
            {/* Role Badge Header */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: selectedRole?.badgeBg || '#eff6ff' }}
                >
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: selectedRole?.badgeText || '#2563eb' }}
                  />
                </div>
                <span
                  className="text-[12.5px] font-bold uppercase tracking-wide"
                  style={{ color: selectedRole?.badgeText || '#2563eb' }}
                >
                  {selectedRole?.code || ''}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-[13px] font-semibold text-slate-800">
                  {selectedRole?.name || ''}
                </span>
                <span className="text-[11.5px] bg-slate-100 text-slate-600 font-medium px-2 py-0.5 rounded-full border border-slate-200">
                  {(selectedRole?.members || []).length} thành viên
                </span>
              </div>

              {/* Action Button: Thêm mới thành viên vào vai trò đang chọn */}
              <button
                disabled={!canAddMember}
                onClick={() => {
                  setSelectedCandidateIds([]);
                  setIsAddMemberModalOpen(true);
                }}
                className="h-[32px] px-3.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563eb] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer border border-blue-200/80 transition-colors shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
                title={`Thêm mới thành viên vào vai trò ${selectedRole?.name || ''}`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ Thêm mới</span>
              </button>
            </div>

            {/* 4 Tabs: Thông tin | Module | Quyền hạn (Dev) | Thành viên */}
            <div className="flex items-center gap-6 text-[13px]">
              <button
                onClick={() => setActiveTopTab('thong_tin')}
                className={`pb-2.5 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                  activeTopTab === 'thong_tin'
                    ? 'border-[#2563eb] text-[#2563eb] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 font-normal'
                }`}
              >
                <Info className="w-4 h-4" />
                <span>Thông tin</span>
              </button>

              <button
                onClick={() => setActiveTopTab('module')}
                className={`pb-2.5 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                  activeTopTab === 'module'
                    ? 'border-[#2563eb] text-[#2563eb] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 font-normal'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>Module</span>
              </button>

              <button
                onClick={() => setActiveTopTab('quyen_han')}
                className={`pb-2.5 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                  activeTopTab === 'quyen_han'
                    ? 'border-[#2563eb] text-[#2563eb] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 font-normal'
                }`}
              >
                <Lock className="w-4 h-4" />
                <span>Phân quyền chi tiết</span>
              </button>

              <button
                onClick={() => setActiveTopTab('thanh_vien')}
                className={`pb-2.5 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                  activeTopTab === 'thanh_vien'
                    ? 'border-[#2563eb] text-[#2563eb] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 font-normal'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Thành viên</span>
              </button>
            </div>
          </div>

          {/* ============================================================
              TAB 3 (DEFAULT): QUYỀN HẠN (DEV) - MATCHING SCREENSHOT
              ============================================================ */}
          {activeTopTab === 'quyen_han' && (
            <div className="flex-1 flex overflow-hidden">
              {/* Sub-column 1: Module Vertical List */}
              <div className="w-[240px] border-r border-slate-100 py-3 px-2.5 overflow-y-auto space-y-1 shrink-0 bg-white">
                {MODULE_CATALOG.map((mod) => {
                  const isModActive = mod.id === selectedModule.id;
                  return (
                    <button
                      key={mod.id}
                      onClick={() => setSelectedModuleId(mod.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-[12.5px] transition-all cursor-pointer ${
                        isModActive
                          ? 'bg-[#eff6ff] text-[#2563eb] font-semibold shadow-2xs'
                          : 'text-slate-700 hover:bg-slate-50 font-normal'
                      }`}
                    >
                      <span className="shrink-0 flex items-center justify-center">
                        {mod.icon}
                      </span>
                      <span className="truncate">{mod.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Sub-column 2: Permission Toggles Panel */}
              <div className="flex-1 flex flex-col overflow-hidden bg-white">
                <div className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="relative w-full max-w-[340px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={permissionSearch}
                      onChange={(e) => setPermissionSearch(e.target.value)}
                      placeholder="Tìm kiếm quyền hạn..."
                      className="w-full h-[34px] pl-9 pr-8 rounded-full border border-slate-200 text-[12.5px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-blue-400 bg-white shadow-2xs"
                    />
                    {permissionSearch && (
                      <button
                        type="button"
                        onClick={() => setPermissionSearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {dirtyRoleKeys[selectedRole.id] && (
                      <span className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        Chưa lưu vào CSDL
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={!canTogglePerms}
                      onClick={() => handleToggleEntireModule(selectedModule)}
                      className="h-[34px] px-3 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[12px] font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {selectedModule.sections.flatMap((s) => s.items).some((it) => isPermEnabled(it.id))
                        ? 'Tắt cả module này'
                        : 'Bật cả module này'}
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={!canTogglePerms || isSavingPerms}
                      className={`h-[34px] px-4 rounded-full text-white text-[12.5px] font-medium flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0 ${
                        dirtyRoleKeys[selectedRole.id]
                          ? 'bg-[#2563eb] hover:bg-[#1d4ed8]'
                          : 'bg-[#5b89f7] hover:bg-[#2563eb]'
                      }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingPerms ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                    </button>
                  </div>
                </div>

                {/* Scrollable Permission Sections */}
                <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-5">
                  {selectedModule.sections.map((section) => {
                    const filteredItems = section.items.filter((item) =>
                      item.label.toLowerCase().includes(permissionSearch.trim().toLowerCase())
                    );
                    const sectionActiveCount = section.items.filter((item) => isPermEnabled(item.id)).length;
                    const isSectionAnyOn = sectionActiveCount > 0;

                    return (
                      <div
                        key={section.id}
                        className="bg-[#f8fafc] rounded-2xl p-4 border border-slate-100 max-w-[740px]"
                      >
                        {/* Section Header with Master Toggle */}
                        <div className="flex items-center justify-between pb-3 px-1 gap-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-medium text-slate-800">
                              {section.title}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                sectionActiveCount === section.items.length
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : sectionActiveCount > 0
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {sectionActiveCount}/{section.items.length}
                            </span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isSectionAnyOn}
                            disabled={!canTogglePerms}
                            onClick={() => handleToggleSection(section)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed ${
                              isSectionAnyOn ? 'bg-blue-600' : 'bg-slate-300'
                            }`}
                            title={isSectionAnyOn ? 'Tắt toàn bộ nhóm quyền này' : 'Bật toàn bộ nhóm quyền này'}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                isSectionAnyOn ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        {/* Inner White Card with Individual Permission Rows */}
                        <div className="bg-white rounded-xl border border-slate-100 divide-y divide-slate-100 overflow-hidden">
                          {filteredItems.length === 0 ? (
                            <div className="py-6 text-center text-[12.5px] text-slate-400">
                              Không tìm thấy quyền hạn phù hợp.
                            </div>
                          ) : (
                            filteredItems.map((item) => {
                              const enabled = isPermEnabled(item.id);
                              return (
                                <div
                                  key={item.id}
                                  onClick={() => {
                                    if (canTogglePerms) handleTogglePerm(item.id);
                                  }}
                                  className={`px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors select-none ${
                                    canTogglePerms ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
                                  }`}
                                >
                                  <span className="text-[12.5px] font-semibold text-slate-700 flex-1">
                                    {item.label}
                                  </span>

                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={enabled}
                                    disabled={!canTogglePerms}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleTogglePerm(item.id);
                                    }}
                                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed ${
                                      enabled ? 'bg-blue-600' : 'bg-slate-300'
                                    }`}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                        enabled ? 'translate-x-5' : 'translate-x-0'
                                      }`}
                                    />
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================
              TAB 1: THÔNG TIN VAI TRÒ
              ============================================================ */}
          {activeTopTab === 'thong_tin' && (
            <div className="p-6 max-w-[680px] space-y-4">
              <div className="bg-[#f8fafc] rounded-2xl p-5 border border-slate-200/80 space-y-4">
                <div>
                  <label className="block text-[12px] text-slate-500 mb-1">Tên vai trò</label>
                  <input
                    type="text"
                    value={selectedRole.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRoles((prev) =>
                        prev.map((r) => (r.id === selectedRole.id ? { ...r, name: val } : r))
                      );
                    }}
                    className="w-full h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[12px] text-slate-500 mb-1">Mã định danh vai trò</label>
                  <input
                    type="text"
                    value={selectedRole.code}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRoles((prev) =>
                        prev.map((r) => (r.id === selectedRole.id ? { ...r, code: val } : r))
                      );
                    }}
                    className="w-full h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-800 focus:outline-none focus:border-blue-500 font-mono text-[12.5px]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] text-slate-500 mb-1.5 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-slate-400" />
                    <span>Màu sắc nhận diện</span>
                  </label>
                  <div className="flex items-center gap-2">
                    {[
                      '#2563eb', // Blue
                      '#16a34a', // Green
                      '#9333ea', // Purple
                      '#dc2626', // Red
                      '#ea580c', // Orange
                      '#0891b2', // Cyan
                      '#0d9488', // Teal
                      '#64748b', // Slate
                      '#d97706', // Amber
                    ].map((color) => {
                      const isSelected = selectedRole.dotColor === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => {
                            setRoles((prev) =>
                              prev.map((r) =>
                                r.id === selectedRole.id
                                  ? { ...r, dotColor: color, badgeText: color }
                                  : r
                              )
                            );
                          }}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                            isSelected ? 'ring-2 ring-offset-2 ring-blue-500 scale-110' : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: color }}
                          title={`Chọn màu ${color}`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] text-slate-500 mb-1">Mô tả chức năng & phạm vi</label>
                  <textarea
                    rows={3}
                    value={selectedRole.description}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRoles((prev) =>
                        prev.map((r) => (r.id === selectedRole.id ? { ...r, description: val } : r))
                      );
                    }}
                    className="w-full p-3 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between">
                  {selectedRole.code === 'QUAN_TRI_VIEN_HE_THONG' || selectedRole.id === 'quan_tri_vien_he_thong' ? (
                    <span className="text-[11.5px] text-slate-400 italic flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Vai trò quản trị mặc định (không được xóa)</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canCreateOrEditRole}
                      onClick={() => handleDeleteRole(selectedRole.id)}
                      className="h-[34px] px-3.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa vai trò</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!canCreateOrEditRole}
                    onClick={handleSaveRoleInfo}
                    className="h-[34px] px-4 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Lưu thông tin vai trò</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================
              TAB 2: MODULE TRUY CẬP
              ============================================================ */}
          {activeTopTab === 'module' && (
            <div className="p-6 flex-1 overflow-y-auto">
              <div className="max-w-[720px] bg-[#f8fafc] rounded-2xl p-4 border border-slate-100">
                <div className="pb-3 px-1 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <span className="text-[14px] font-medium text-slate-800">
                    Danh sách phân hệ (Module) được phép truy cập
                  </span>
                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-[220px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={moduleSearch}
                        onChange={(e) => setModuleSearch(e.target.value)}
                        placeholder="Tìm kiếm module..."
                        className="w-full h-[32px] pl-8 pr-7 rounded-lg border border-slate-200 text-[12px] text-slate-700 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                      />
                      {moduleSearch && (
                        <button
                          type="button"
                          onClick={() => setModuleSearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      onClick={handleSave}
                      disabled={!canTogglePerms || isSavingPerms}
                      className={`h-[32px] px-3.5 rounded-full text-white text-[12px] font-medium flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                        dirtyRoleKeys[selectedRole.id]
                          ? 'bg-[#2563eb] hover:bg-[#1d4ed8]'
                          : 'bg-[#5b89f7] hover:bg-[#2563eb]'
                      }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingPerms ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-100 divide-y divide-slate-100">
                  {filteredModuleCatalog.length === 0 ? (
                    <div className="py-8 text-center text-[12.5px] text-slate-400">
                      Không tìm thấy module nào khớp với từ khóa "{moduleSearch}".
                    </div>
                  ) : (
                    filteredModuleCatalog.map((mod) => {
                      const allIds = mod.sections.flatMap((s) => s.items.map((i) => i.id));
                      const activeCount = allIds.filter((id) => isPermEnabled(id)).length;
                      const enabled = activeCount > 0;
                      return (
                        <div
                          key={mod.id}
                          onClick={() => {
                            if (canTogglePerms) handleToggleEntireModule(mod);
                          }}
                          className={`px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors select-none ${
                            canTogglePerms ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-slate-500">{mod.icon}</span>
                            <span className="text-[13px] font-medium text-slate-700">{mod.name}</span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                activeCount === allIds.length
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : activeCount > 0
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {activeCount}/{allIds.length} quyền
                            </span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            disabled={!canTogglePerms}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleEntireModule(mod);
                            }}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed ${
                              enabled ? 'bg-blue-600' : 'bg-slate-300'
                            }`}
                            title={enabled ? `Tắt module ${mod.name}` : `Bật toàn bộ module ${mod.name}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                enabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================
              TAB 4: THÀNH VIÊN TRONG VAI TRÒ
              ============================================================ */}
          {activeTopTab === 'thanh_vien' && (
            <div className="p-6 flex-1 overflow-y-auto">
              <div className="max-w-[760px] space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <span className="text-[13.5px] font-semibold text-slate-700">
                    Thành viên thuộc vai trò {selectedRole?.name || ''} ({(selectedRole?.members || []).length})
                  </span>
                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-[240px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={roleMemberSearch}
                        onChange={(e) => setRoleMemberSearch(e.target.value)}
                        placeholder="Tìm kiếm thành viên theo tên, email..."
                        className="w-full h-[32px] pl-8 pr-7 rounded-lg border border-slate-200 text-[12px] text-slate-700 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                      />
                      {roleMemberSearch && (
                        <button
                          type="button"
                          onClick={() => setRoleMemberSearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      disabled={!canAddMember}
                      onClick={() => {
                        setSelectedCandidateIds([]);
                        setIsAddMemberModalOpen(true);
                      }}
                      className="h-[32px] px-3.5 rounded-full bg-blue-50 hover:bg-blue-100 text-[#2563eb] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer border border-blue-200 transition-colors shadow-2xs shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>+ Thêm mới thành viên</span>
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                  {(selectedRole?.members || []).length === 0 ? (
                    <div className="py-8 text-center text-[12.5px] text-slate-400">
                      Chưa có thành viên nào trong vai trò này.
                    </div>
                  ) : filteredRoleMembers.length === 0 ? (
                    <div className="py-8 text-center text-[12.5px] text-slate-400">
                      Không tìm thấy thành viên nào khớp với từ khóa "{roleMemberSearch}".
                    </div>
                  ) : (
                    filteredRoleMembers.map((mem) => (
                      <div
                        key={mem.id}
                        className="px-4 py-3 flex items-center justify-between hover:bg-slate-50"
                      >
                        <div>
                          <div className="text-[13px] font-medium text-slate-800">
                            {mem.name}{' '}
                            <span className="text-slate-400 text-[12px]">({mem.code})</span>
                          </div>
                          <div className="text-[11.5px] text-slate-500">
                            {mem.unit} • {mem.email}
                          </div>
                        </div>
                        {canRemoveMember && (
                          <button
                            onClick={() => handleRemoveMember(mem)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                            title="Xóa khỏi vai trò"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================
          POPUP MODAL GIỮA: THÊM MỚI THÀNH VIÊN VÀO VAI TRÒ
          - Giao diện trắng (White clean interface)
          - Bộ lọc theo đơn vị
          - Tìm kiếm theo tên, email, mã nhân sự
          - Dưới có bảng thông tin: Tên, Email, Đơn vị
          - Bấm chọn và thêm mới
          ============================================================ */}
      {isAddMemberModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-5 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[840px] max-h-[88vh] flex flex-col border border-slate-200 overflow-hidden">
            {/* 1. Modal Header - Giao diện trắng sạch sẽ */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 border border-blue-200/80 flex items-center justify-center shadow-2xs">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-[16px] text-slate-800 leading-tight">
                  Thêm thành viên
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsAddMemberModalOpen(false);
                  setSelectedCandidateIds([]);
                }}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-1.5 rounded-lg cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 2. Filter Toolbar - Bộ lọc theo đơn vị & Ô tìm kiếm tên, email */}
            <div className="px-6 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row items-center gap-3 shrink-0">
              {/* Bộ lọc theo đơn vị */}
              <div className="w-full sm:w-[280px]">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Bộ lọc theo đơn vị
                </label>
                <div className="relative">
                  <select
                    value={memberUnitFilter}
                    onChange={(e) => setMemberUnitFilter(e.target.value)}
                    className="w-full h-[36px] pl-3 pr-8 bg-white border border-slate-300 rounded-xl text-[12.5px] text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer shadow-2xs"
                  >
                    <option value="ALL">Tất cả đơn vị ({allCandidates.length})</option>
                    {availableUnits.map((u) => {
                      const count = allCandidates.filter((c) => c.unit === u).length;
                      return (
                        <option key={u} value={u}>
                          {u} ({count})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Tìm kiếm theo tên, email, mã nhân sự */}
              <div className="w-full sm:flex-1">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Tìm kiếm theo tên, email...
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memberSearchQuery}
                    onChange={(e) => setMemberSearchQuery(e.target.value)}
                    placeholder="Nhập họ tên, email hoặc mã nhân sự..."
                    className="w-full h-[36px] pl-9 pr-3 bg-white border border-slate-300 rounded-xl text-[12.5px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-slate-400 shadow-2xs"
                  />
                  {memberSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setMemberSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Bảng thông tin: Tên, Email, Đơn vị */}
            <div className="flex-1 overflow-y-auto px-6 py-2">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead className="bg-slate-50 text-slate-700 font-semibold sticky top-0 z-10 border-b border-slate-200">
                  <tr className="h-[38px]">
                    <th className="px-3 text-center w-[50px]">
                      <input
                        type="checkbox"
                        checked={
                          selectableCandidates.length > 0 &&
                          selectableCandidates.every((c) => selectedCandidateIds.includes(c.id))
                        }
                        onChange={handleToggleSelectAll}
                        disabled={selectableCandidates.length === 0}
                        className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer"
                        title="Chọn tất cả danh sách đang hiển thị"
                      />
                    </th>
                    <th className="px-3.5 py-2">Tên</th>
                    <th className="px-3.5 py-2">Email</th>
                    <th className="px-3.5 py-2">Đơn vị</th>
                    <th className="px-3 py-2 text-center w-[120px]">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-500">
                        <div className="flex flex-col items-center justify-center">
                          <Users className="w-8 h-8 text-slate-300 mb-2" />
                          <p className="font-medium text-[13px]">Không tìm thấy cán bộ nào phù hợp</p>
                          <p className="text-[12px] text-slate-400 mt-0.5">
                            Thử thay đổi từ khóa tìm kiếm hoặc chọn "Tất cả đơn vị"
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredCandidates.map((staff) => {
                      const isAlreadyMember = selectedRole.members.some(
                        (m) => m.id === staff.id || m.code.toLowerCase() === staff.code.toLowerCase()
                      );
                      const isSelected = selectedCandidateIds.includes(staff.id);

                      return (
                        <tr
                          key={staff.id}
                          onClick={() => {
                            if (!isAlreadyMember) handleToggleSelectCandidate(staff.id);
                          }}
                          className={`h-[44px] transition-colors ${
                            isAlreadyMember
                              ? 'bg-slate-50/60 opacity-60 cursor-not-allowed'
                              : isSelected
                              ? 'bg-blue-50/60 cursor-pointer'
                              : 'hover:bg-slate-50 cursor-pointer'
                          }`}
                        >
                          {/* Checkbox */}
                          <td className="px-3 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isAlreadyMember || isSelected}
                              disabled={isAlreadyMember}
                              onChange={() => handleToggleSelectCandidate(staff.id)}
                              className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
                            />
                          </td>

                          {/* Tên */}
                          <td className="px-3.5 py-2">
                            <div className="font-semibold text-slate-800 flex items-center gap-2">
                              <span>{staff.name}</span>
                              <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                                {staff.code}
                              </span>
                            </div>
                            {staff.chucVu && (
                              <div className="text-[11.5px] text-slate-500 font-normal">
                                {staff.chucVu}
                              </div>
                            )}
                          </td>

                          {/* Email */}
                          <td className="px-3.5 py-2 font-mono text-slate-600 text-[12px]">
                            {staff.email}
                          </td>

                          {/* Đơn vị */}
                          <td className="px-3.5 py-2">
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11.5px] font-medium border border-slate-200">
                              {staff.unit}
                            </span>
                          </td>

                          {/* Trạng thái */}
                          <td className="px-3 py-2 text-center whitespace-nowrap">
                            {isAlreadyMember ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Đã trong vai trò
                              </span>
                            ) : isSelected ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                Đã chọn
                              </span>
                            ) : (
                              <span className="text-[11.5px] text-slate-400">Chưa chọn</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* 4. Modal Footer - Nút Hủy và Nút "Bấm chọn và thêm mới" */}
            <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-between shrink-0">
              <div className="text-[12.5px] text-slate-600">
                Đã chọn:{' '}
                <span className="font-bold text-blue-700 text-[13.5px]">
                  {selectedCandidateIds.length}
                </span>{' '}
                thành viên
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddMemberModalOpen(false);
                    setSelectedCandidateIds([]);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 cursor-pointer text-[12.5px] transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={selectedCandidateIds.length === 0}
                  onClick={handleConfirmAddMembers}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium flex items-center gap-2 cursor-pointer shadow-xs text-[12.5px] transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>
                    Bấm chọn và thêm mới {selectedCandidateIds.length > 0 ? `(${selectedCandidateIds.length})` : ''}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Role Inline Modal */}
      {isAddRoleOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddRole}
            className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-[400px] p-5 space-y-4"
          >
            <h3 className="text-[15px] font-bold text-slate-800">Thêm vai trò mới</h3>
            <div>
              <label className="block text-[12px] text-slate-500 mb-1">Tên vai trò</label>
              <input
                type="text"
                required
                autoFocus
                placeholder="VD: Kiểm toán nội bộ..."
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                className="w-full h-[36px] px-3 rounded-lg border border-slate-300 text-[13px] focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddRoleOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-[12.5px] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#2563eb] text-white text-[12.5px] font-medium cursor-pointer"
              >
                Tạo vai trò
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import Roles Modal */}
      {isImportRoleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[700px] max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-200">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-slate-800">Nhập danh sách vai trò từ Excel</h3>
                  <p className="text-[12px] text-slate-500">Cập nhật và nạp nhóm vai trò trực tiếp vào CSDL MySQL</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsImportRoleModalOpen(false);
                  setImportRoleFile(null);
                  setParsedImportRoles([]);
                  setImportRoleError(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex-1 overflow-y-auto space-y-4">
              {/* Template Download Banner */}
              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/80 flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-[13px] font-semibold text-blue-900">Chưa có file mẫu chuẩn?</h4>
                  <p className="text-[12px] text-blue-700 mt-0.5">Tải file mẫu Excel chuẩn Trường Đại học Tây Đô để chuẩn bị dữ liệu vai trò.</p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadRoleTemplate}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[12px] font-medium flex items-center gap-1.5 shrink-0 cursor-pointer shadow-2xs transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải file mẫu</span>
                </button>
              </div>

              {/* Upload Dropzone */}
              <div className="border-2 border-dashed border-slate-300 hover:border-blue-400 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 relative">
                <input
                  type="file"
                  accept=".xlsx, .xls"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleProcessRoleExcelFile(f);
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <Upload className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                <p className="text-[13px] font-medium text-slate-700">
                  {importRoleFile ? importRoleFile.name : 'Kéo thả hoặc nhấp để chọn file Excel (.xlsx, .xls)'}
                </p>
                <p className="text-[11.5px] text-slate-400 mt-1">Hỗ trợ các cột: Tên vai trò, Mã vai trò, Mô tả, Màu sắc</p>
              </div>

              {importRoleError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[12.5px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{importRoleError}</span>
                </div>
              )}

              {/* Preview table of parsed roles */}
              {parsedImportRoles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold text-slate-700">
                      Tìm thấy {parsedImportRoles.length} vai trò hợp lệ:
                    </span>
                  </div>
                  <div className="max-h-[220px] overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {parsedImportRoles.map((r, i) => (
                      <div key={i} className="px-3.5 py-2 flex items-center justify-between text-[12px]">
                        <div className="flex items-center gap-2.5">
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: r.dotColor }} />
                          <div>
                            <span className="font-semibold text-slate-800">{r.name}</span>
                            <span className="text-slate-400 font-mono ml-2">({r.code})</span>
                          </div>
                        </div>
                        <span className="text-slate-500 truncate max-w-[240px]">{r.description}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-[12px] text-slate-500">
                {parsedImportRoles.length > 0 ? `Sẵn sàng nạp ${parsedImportRoles.length} vai trò` : 'Chọn file để bắt đầu'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsImportRoleModalOpen(false);
                    setImportRoleFile(null);
                    setParsedImportRoles([]);
                    setImportRoleError(null);
                  }}
                  className="px-4 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-[12.5px] hover:bg-white cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={parsedImportRoles.length === 0 || isProcessingRoleFile}
                  onClick={handleConfirmImportRoles}
                  className="px-5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[12.5px] font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs transition-colors"
                >
                  Xác nhận nạp vào MySQL
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
