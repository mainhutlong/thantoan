import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  RefreshCw,
  BookOpen,
  Building2,
  GraduationCap,
  FileCheck2,
  FlaskConical,
  Megaphone,
  Users,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import logoTdu from '../assets/images/logo_tdu.jpg';
import { FULL_PERSONNEL_245 } from '../data/fullPersonnel245';

interface QuickLoginAccount {
  key: string;
  id: number;
  label: string;
  subtitle: string;
  maNhanSu: string;
  hoTen: string;
  email: string;
  chucVu: string;
  donVi: string;
  roles: string[];
  roleName: string;
  badgeColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

const QUICK_ACCESS_ACCOUNTS: QuickLoginAccount[] = [
  {
    key: 'dao_tao',
    id: 901,
    label: 'Quản lý đào tạo',
    subtitle: 'Chỉ thấy Thanh toán giờ giảng',
    maNhanSu: 'TDU00901',
    hoTen: 'Nguyễn Văn An',
    email: 'daotao@tdu.edu.vn',
    chucVu: 'Chuyên viên Quản lý đào tạo',
    donVi: 'Phòng Đào tạo',
    roles: ['PHONG_QUAN_LY_DAO_TAO'],
    roleName: 'Phòng Quản lý Đào tạo',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100/80',
    icon: BookOpen,
  },
  {
    key: 'chuyen_vien_khoa',
    id: 699,
    label: 'Chuyên viên Khoa',
    subtitle: 'Import Khoa quản lý (Khoa KTCN)',
    maNhanSu: 'TDU00602',
    hoTen: 'Trần Văn Minh',
    email: 'chuyenvien.ktcn@tdu.edu.vn',
    chucVu: 'Chuyên viên Khoa',
    donVi: 'Khoa Kỹ thuật công nghệ',
    roles: ['CHUYEN_VIEN_KHOA'],
    roleName: 'Chuyên viên Khoa Kỹ thuật công nghệ',
    badgeColor: 'bg-emerald-50 text-[#005325] border-emerald-200 hover:bg-emerald-100/80',
    icon: Building2,
  },
  {
    key: 'giang_vien',
    id: 318,
    label: 'Tài khoản Giảng viên',
    subtitle: 'Tra cứu & xác nhận (Nguyễn Thị Cẩm Tú)',
    maNhanSu: 'TDU00318',
    hoTen: 'Nguyễn Thị Cẩm Tú',
    email: 'camtu@tdu.edu.vn',
    chucVu: 'Giảng viên cơ hữu',
    donVi: 'Khoa Quản trị kinh doanh - Du lịch',
    roles: ['GIANG_VIEN'],
    roleName: 'Giảng viên',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100/80',
    icon: GraduationCap,
  },
  {
    key: 'khao_thi',
    id: 224,
    label: 'Chuyên viên TT Khảo thí & ĐBCL',
    subtitle: 'Coi thi, chấm bài, ra đề (Phan Văn Tiến)',
    maNhanSu: '01064033',
    hoTen: 'Phan Văn Tiến',
    email: 'pvtien@tdu.edu.vn',
    chucVu: 'Chuyên viên',
    donVi: 'Trung tâm Kiểm tra và Đảm bảo chất lượng giáo dục',
    roles: ['TT_KHAO_THI'],
    roleName: 'Chuyên viên TT Khảo thí & ĐBCL',
    badgeColor: 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100/80',
    icon: FileCheck2,
  },
  {
    key: 'qlkh',
    id: 931,
    label: 'Quản lý khoa học (QLKH)',
    subtitle: 'Nghiên cứu khoa học (3 tab)',
    maNhanSu: 'TDU00931',
    hoTen: 'Hoàng Đình Trọng',
    email: 'qlkh@tdu.edu.vn',
    chucVu: 'Trưởng phòng QLKH - HTQT',
    donVi: 'Phòng Quản lý khoa học – Hợp tác quốc tế',
    roles: ['PHONG_QLKH_HTQT'],
    roleName: 'Phòng QLKH & HTQT',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100/80',
    icon: FlaskConical,
  },
  {
    key: 'tuyen_sinh',
    id: 211,
    label: 'Chuyên viên Tuyển sinh',
    subtitle: 'Phòng Tuyển sinh import (Nguyễn Tài Lợi)',
    maNhanSu: '01075001',
    hoTen: 'Nguyễn Tài Lợi',
    email: 'ntloi@tdu.edu.vn',
    chucVu: 'Chuyên viên',
    donVi: 'Phòng Tuyển sinh và Truyền thông',
    roles: ['TUYEN_SINH'],
    roleName: 'Chuyên viên Phòng Tuyển sinh',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/80',
    icon: Megaphone,
  },
  {
    key: 'cvht',
    id: 197,
    label: 'Phòng CTCT - QLSV (CVHT)',
    subtitle: 'Import Cố vấn học tập (Trần Anh Tuấn)',
    maNhanSu: '01070016',
    hoTen: 'Trần Anh Tuấn',
    email: 'tatuan@tdu.edu.vn',
    chucVu: 'Chuyên viên',
    donVi: 'Phòng Công tác chính trị - Quản lý sinh viên',
    roles: ['UPLOAD_CVHT'],
    roleName: 'Phòng Công tác chính trị - Quản lý sinh viên',
    badgeColor: 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100/80',
    icon: Users,
  },
  {
    key: 'admin',
    id: 1,
    label: 'Quản trị hệ thống (Admin)',
    subtitle: 'Toàn quyền tất cả phân hệ',
    maNhanSu: '01067017',
    hoTen: 'Mai Nhựt Long',
    email: 'mnlong@tdu.edu.vn',
    chucVu: 'Quản trị viên hệ thống',
    donVi: 'Phòng Công nghệ thông tin',
    roles: ['QUAN_TRI_VIEN_HE_THONG', 'SUPER_ADMIN'],
    roleName: 'Quản trị viên hệ thống',
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200/80',
    icon: ShieldCheck,
  },
];

interface LoginPageProps {
  onLoginSuccess: (user: any) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isGsiLoaded, setIsGsiLoaded] = useState(false);

  const googleClientId =
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    '982263119129-t48l28gbvtkp3c4thtgjk91f2cnbrn7d.apps.googleusercontent.com';

  // Hàm xử lý hoàn tất đăng nhập khi có thông tin hồ sơ Google
  const handleLoginWithGoogleProfile = async (
    profile: { email: string; name?: string; picture?: string; sub?: string },
    credentialToken: string
  ) => {
    const email = (profile.email || '').toLowerCase().trim();
    if (!email) {
      setErrorMsg('Không thể đọc địa chỉ email từ tài khoản Google!');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      let data: any = null;

      // 1. Gửi token đến Backend Express API nếu server đang chạy
      try {
        const res = await fetch('/api/auth/google-sso', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credential: credentialToken }),
        });
        if (res.ok) {
          data = await res.json();
        }
      } catch (e) {
        console.warn('Backend server chưa phản hồi, dùng client matching dữ liệu cán bộ...', e);
      }

      // 2. Client fallback nếu Backend offline hoặc chạy trên Vercel standalone
      if (!data || !data.success) {
        const found = FULL_PERSONNEL_245.find(
          (p) => (p.email || '').toLowerCase().trim() === email
        );

        let role = 'GIANG_VIEN';
        let roleName = 'Giảng viên';
        let isFallbackAdmin = false;
        try {
          const customRoles = JSON.parse(localStorage.getItem('tdu_custom_role_members') || '{}');
          const adminMembers = customRoles['quan_tri_vien_he_thong'] || [];
          if (adminMembers.some((m: any) => m.email?.toLowerCase().trim() === email || m.code?.toLowerCase().trim() === found?.maNhanSu?.toLowerCase().trim())) {
            isFallbackAdmin = true;
          }
          const fullRolesCache = JSON.parse(localStorage.getItem('tdu_roles_state_v3') || '[]');
          const adminObj = fullRolesCache.find((r: any) => r.id === 'quan_tri_vien_he_thong' || r.code === 'QUAN_TRI_VIEN_HE_THONG' || r.id === 1);
          if (adminObj && Array.isArray(adminObj.members)) {
            if (adminObj.members.some((m: any) => m.email?.toLowerCase().trim() === email || m.code?.toLowerCase().trim() === found?.maNhanSu?.toLowerCase().trim())) {
              isFallbackAdmin = true;
            }
          }
        } catch {}

        if (
          email === 'mnlong@tdu.edu.vn' ||
          email.includes('mainhutlong') ||
          (found && found.hoTen.toLowerCase().includes('mai nhựt long')) ||
          email === 'lvlinh@tdu.edu.vn' ||
          (found && found.hoTen.toLowerCase().includes('lê vũ linh')) ||
          email === 'cvdanh@tdu.edu.vn' ||
          (found && (found.hoTen.toLowerCase().includes('cao văn danh') || found.maNhanSu === '01067017')) ||
          isFallbackAdmin
        ) {
          role = 'SUPER_ADMIN';
          roleName = 'Quản trị hệ thống';
        } else if (found?.donVi.toLowerCase().includes('ban giám hiệu') || found?.donVi.toLowerCase().includes('hội đồng trường')) {
          role = 'BAN_GIAM_HIEU';
          roleName = 'Ban Giám hiệu';
        } else if (found?.donVi.toLowerCase().includes('đào tạo')) {
          role = 'PHONG_QUAN_LY_DAO_TAO';
          roleName = 'Phòng Quản lý Đào tạo';
        } else if (found?.donVi.toLowerCase().includes('khoa học') || found?.donVi.toLowerCase().includes('qlkh')) {
          role = 'PHONG_QLKH_HTQT';
          roleName = 'Phòng Quản lý khoa học và Hợp tác quốc tế';
        } else if (found?.donVi.toLowerCase().includes('tài chính') || found?.donVi.toLowerCase().includes('kế hoạch')) {
          role = 'PHONG_TAI_CHINH_KE_HOACH';
          roleName = 'Phòng Tài chính - Kế hoạch';
        } else if (
          found?.donVi.toLowerCase().includes('khảo thí') ||
          found?.donVi.toLowerCase().includes('đảm bảo chất lượng')
        ) {
          role = 'TT_KHAO_THI';
          roleName = 'Chuyên viên TT Khảo thí & ĐBCL';
        } else if (found?.donVi.toLowerCase().includes('tuyển sinh')) {
          role = 'TUYEN_SINH';
          roleName = 'Chuyên viên Phòng Tuyển sinh';
        } else if (
          found?.donVi.toLowerCase().includes('công tác chính trị') ||
          found?.donVi.toLowerCase().includes('quản lý sinh viên')
        ) {
          role = 'UPLOAD_CVHT';
          roleName = 'Phòng Công tác chính trị - Quản lý sinh viên';
        } else if (
          found?.donVi.toLowerCase().startsWith('khoa') &&
          found?.chucVu.toLowerCase().includes('chuyên viên')
        ) {
          role = 'CHUYEN_VIEN_KHOA';
          roleName = `Chuyên viên ${found.donVi}`;
        }

        const fallbackUser = {
          id: found ? found.stt : 999,
          maNhanSu: found ? found.maNhanSu : 'TDU00128',
          hoTen: found ? found.hoTen : (profile.name || email.split('@')[0]),
          email: email,
          chucVu: found ? found.chucVu : 'Giảng viên',
          donVi: found ? found.donVi : 'Trường Đại học Tây Đô',
          avatar: profile.picture || '',
          roles: role === 'SUPER_ADMIN' ? ['QUAN_TRI_VIEN_HE_THONG', 'PHONG_CONG_NGHE_THONG_TIN'] : [role],
          roleNames: role === 'SUPER_ADMIN' ? ['Quản trị viên hệ thống', 'Phòng Công nghệ thông tin'] : [roleName],
          permissions: ['SYSTEM_MANAGE', 'FINANCE_VIEW'],
        };

        data = { success: true, user: fallbackUser, token: credentialToken || 'token-' + Date.now() };
      }

      if (data && data.success) {
        localStorage.setItem('tdu_token', data.token);
        localStorage.setItem('tdu_auth_user', JSON.stringify(data.user));
        onLoginSuccess(data.user);
      } else {
        setErrorMsg(data?.message || 'Đăng nhập Google thất bại');
      }
    } catch (err: any) {
      setErrorMsg('Không thể xử lý đăng nhập Google: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Khởi tạo Google Identity Services & Render nút Google chính thức
  useEffect(() => {
    let checkInterval: any = null;

    const setupGoogleGsi = () => {
      // @ts-ignore
      if (typeof window !== 'undefined' && window.google?.accounts?.id) {
        try {
          // @ts-ignore
          window.google.accounts.id.initialize({
            client_id: googleClientId,
            ux_mode: 'popup',
            callback: async (response: any) => {
              if (!response?.credential) return;
              try {
                // Giải mã payload JWT ID token từ Google
                const base64Url = response.credential.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                const jsonPayload = decodeURIComponent(
                  atob(base64)
                    .split('')
                    .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                    .join('')
                );
                const payload = JSON.parse(jsonPayload);
                await handleLoginWithGoogleProfile(
                  {
                    email: payload.email,
                    name: payload.name,
                    picture: payload.picture,
                    sub: payload.sub,
                  },
                  response.credential
                );
              } catch (e: any) {
                console.error('Lỗi giải mã token Google:', e);
                setErrorMsg('Không thể giải mã dữ liệu đăng nhập Google');
              }
            },
          });

          const btnContainer = document.getElementById('google-sso-native-container');
          if (btnContainer) {
            btnContainer.innerHTML = '';
            const btnWidth = typeof window !== 'undefined' ? Math.min(320, Math.max(260, window.innerWidth - 64)) : 300;
            // @ts-ignore
            window.google.accounts.id.renderButton(btnContainer, {
              theme: 'outline',
              size: 'large',
              type: 'standard',
              shape: 'pill',
              width: btnWidth,
              text: 'signin_with',
              logo_alignment: 'left',
              locale: 'vi',
            });
            setIsGsiLoaded(true);

            if (checkInterval) clearInterval(checkInterval);
          }
        } catch (e) {
          console.warn('GSI render error:', e);
        }
      }
    };

    setupGoogleGsi();
    checkInterval = setInterval(setupGoogleGsi, 300);
    const stopTimer = setTimeout(() => {
      if (checkInterval) clearInterval(checkInterval);
    }, 4000);

    return () => {
      if (checkInterval) clearInterval(checkInterval);
      clearTimeout(stopTimer);
    };
  }, [googleClientId]);

  // Xử lý khi nhấn nút Google dự phòng nếu nút native chưa hiển thị
  const handleFallbackButtonClick = () => {
    // 1. Thử dùng Google OAuth2 Token Client nếu có để mở trực tiếp cửa sổ chọn tài khoản Google
    // @ts-ignore
    if (typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
      try {
        // @ts-ignore
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: 'email profile openid',
          prompt: 'select_account',
          callback: async (tokenResponse: any) => {
            if (tokenResponse?.access_token) {
              setIsLoading(true);
              try {
                const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                });
                const profile = await res.json();
                await handleLoginWithGoogleProfile(profile, tokenResponse.access_token);
              } catch (err: any) {
                setErrorMsg('Lỗi lấy thông tin Google: ' + err.message);
              } finally {
                setIsLoading(false);
              }
            }
          },
        });
        client.requestAccessToken();
        return;
      } catch (e) {
        console.warn('Lỗi mở Token Client:', e);
      }
    }

    // 2. Thử gọi One Tap prompt
    // @ts-ignore
    if (typeof window !== 'undefined' && window.google?.accounts?.id) {
      try {
        // @ts-ignore
        window.google.accounts.id.prompt();
      } catch (e) {
        console.warn('Lỗi gọi GSI prompt:', e);
      }
    }
  };

  const handleQuickLogin = (acc: QuickLoginAccount) => {
    const userPayload = {
      id: acc.id,
      maNhanSu: acc.maNhanSu,
      hoTen: acc.hoTen,
      email: acc.email,
      chucVu: acc.chucVu,
      donVi: acc.donVi,
      avatar: '',
      roles: acc.roles,
      roleNames: [acc.roleName],
      permissions: ['QUICK_ACCESS'],
    };
    try {
      localStorage.setItem('tdu_token', `quick-sso-${acc.key}-${Date.now()}`);
      localStorage.setItem('tdu_auth_user', JSON.stringify(userPayload));
    } catch {}
    onLoginSuccess(userPayload);
  };

  return (
    <div className="min-h-screen min-h-[100dvh] w-full flex flex-col items-center justify-center bg-[#f8fafc] px-4 py-5 select-none overflow-y-auto">
      <div className="w-full max-w-[620px] bg-white rounded-[28px] shadow-xl border border-slate-200/90 p-5 sm:p-7 flex flex-col items-center text-center animate-fadeIn">
        {/* Logo Trường Đại học Tây Đô */}
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-center p-1.5 mb-2.5 overflow-hidden">
          <img src={logoTdu} alt="TDU Logo" className="w-full h-full object-contain" />
        </div>

        {/* Tiêu đề Đăng nhập */}
        <h1 className="text-[22px] sm:text-[26px] font-black text-slate-900 tracking-tight">
          Đăng nhập
        </h1>
        <p className="text-[13.5px] sm:text-[14px] font-medium text-slate-500 mt-0.5 mb-4">
          Hệ thống thanh toán giờ giảng TDU
        </p>

        {/* Thông báo lỗi nếu có */}
        {errorMsg && (
          <div className="w-full mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-[13px] text-left flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Loading Spinner */}
        {isLoading && (
          <div className="flex items-center gap-2.5 text-slate-600 text-[13.5px] mb-4">
            <RefreshCw className="w-4 h-4 animate-spin text-[#005325]" />
            <span>Đang xác thực thông tin...</span>
          </div>
        )}

        {/* Nút đăng nhập Google chính thức: Tự động mở giao diện chọn tài khoản Google chuẩn */}
        <div className="w-full flex flex-col items-center justify-center min-h-[56px] py-1 overflow-visible">
          {/* Nút chuẩn của Google Identity Services: Vừa vặn, sắc nét */}
          <div
            id="google-sso-native-container"
            style={{ transform: 'scale(1.08)', transformOrigin: 'center' }}
            className="flex items-center justify-center min-h-[46px] w-full"
          ></div>

          {/* Nút bấm hiển thị dự phòng kích thước chuẩn đẹp */}
          {!isGsiLoaded && (
            <button
              type="button"
              disabled={isLoading}
              onClick={handleFallbackButtonClick}
              className="w-full max-w-[340px] h-12 px-5 rounded-full border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-800 font-bold text-[15.5px] flex items-center justify-center gap-3 shadow-xs hover:shadow-md transition-all cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-5.5 h-5.5 shrink-0">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Đăng nhập với Google</span>
            </button>
          )}
        </div>

        {/* Khu vực Tài khoản truy cập nhanh theo từng phân hệ */}
        <div className="w-full mt-5 pt-4 border-t border-slate-200/80 text-left">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11.5px] font-bold uppercase tracking-wide text-slate-600">
              Truy cập nhanh theo phân hệ (Kiểm thử)
            </span>
            <span className="text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              1 click vào thẳng module
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {QUICK_ACCESS_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.key}
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleQuickLogin(acc)}
                  className={`w-full text-left px-3 py-2 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer group ${acc.badgeColor}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white/80 border border-current/15 flex items-center justify-center shrink-0 shadow-2xs">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold leading-tight truncate">{acc.label}</div>
                      <div className="text-[10.5px] opacity-80 leading-tight mt-0.5 truncate" title={`${acc.hoTen} (${acc.donVi})`}>
                        {acc.subtitle}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
