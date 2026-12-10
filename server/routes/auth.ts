import { Router, Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';

const router = Router();
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const ALLOW_DEV_LOGIN = !IS_PRODUCTION || process.env.ENABLE_DEV_LOGIN === 'true';
const ALLOWED_DOMAIN = (process.env.SSO_ALLOWED_DOMAIN || 'tdu.edu.vn').toLowerCase().trim();
const SESSION_COOKIE_NAME = 'tdu_session';
const JWT_SECRET = process.env.JWT_SECRET || 'tdu_thantoan_jwt_secret_key_2026';
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const client = new OAuth2Client(GOOGLE_CLIENT_ID || undefined);

if (IS_PRODUCTION && !process.env.JWT_SECRET) {
  console.warn('⚠️ CẢNH BÁO BẢO MẬT: Chưa cấu hình JWT_SECRET trong biến môi trường production!');
}
if (IS_PRODUCTION && !GOOGLE_CLIENT_ID) {
  console.warn('⚠️ CẢNH BÁO SSO: Chưa cấu hình GOOGLE_CLIENT_ID trong biến môi trường production!');
}

const USER_WITH_ROLES_SELECT = `
  SELECT 
    u.id, u.ma_nhan_su, u.ho_ten, u.email, u.sso_uid, u.avatar_url, u.chuc_vu, u.trang_thai,
    u.ngay_sinh, d.ten_don_vi,
    GROUP_CONCAT(DISTINCT v.ma_vai_tro) AS roles,
    GROUP_CONCAT(DISTINCT v.ten_vai_tro) AS role_names,
    GROUP_CONCAT(DISTINCT q.ma_quyen) AS permissions
  FROM nguoi_dung u
  LEFT JOIN don_vi d ON u.don_vi_id = d.id
  LEFT JOIN nguoi_dung_vai_tro uv ON u.id = uv.nguoi_dung_id
  LEFT JOIN vai_tro v ON uv.vai_tro_id = v.id
  LEFT JOIN vai_tro_quyen vq ON v.id = vq.vai_tro_id
  LEFT JOIN quyen_han q ON vq.quyen_han_id = q.id
`;

let authSchemaReady = false;
async function ensureAuthSchema(): Promise<void> {
  if (authSchemaReady) return;
  try {
    const [uEmailCols]: any = await pool.query("SHOW COLUMNS FROM nguoi_dung LIKE 'email'");
    if (uEmailCols?.[0] && String(uEmailCols[0].Null || '').toUpperCase() === 'NO') {
      await pool.query('ALTER TABLE nguoi_dung MODIFY COLUMN email VARCHAR(150) NULL DEFAULT NULL');
    }
    const [ssoUserCols]: any = await pool.query("SHOW COLUMNS FROM nhat_ky_sso LIKE 'nguoi_dung_id'");
    if (ssoUserCols?.[0] && String(ssoUserCols[0].Null || '').toUpperCase() === 'NO') {
      await pool.query('ALTER TABLE nhat_ky_sso MODIFY COLUMN nguoi_dung_id BIGINT(20) NULL DEFAULT NULL');
    }
    authSchemaReady = true;
  } catch (err: any) {
    console.warn('Không thể cập nhật schema auth SSO:', err?.message || err);
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = String(req.headers.cookie || '');
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function extractSessionToken(req: Request): string | null {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) return cookies[SESSION_COOKIE_NAME];
  const authHeader = String(req.headers.authorization || '').trim();
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token && !token.startsWith('quick-sso-') && !token.startsWith('token-')) {
      return token;
    }
  }
  return null;
}

function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PRODUCTION,
    maxAge: 8 * 60 * 60 * 1000,
    path: '/',
  });
}

function getClientIp(req: Request): string {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (xff || req.ip || req.socket?.remoteAddress || '').slice(0, 50);
}

async function recordSsoAuditLog(params: {
  nguoiDungId: number | null;
  email: string;
  req: Request;
  status: 'THANH_CONG' | 'THAT_BAI';
  reason?: string;
}) {
  try {
    await ensureAuthSchema();
    await pool.query(
      `INSERT INTO nhat_ky_sso (nguoi_dung_id, email, ip_address, user_agent, trang_thai, ly_do)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        params.nguoiDungId,
        String(params.email || 'unknown').slice(0, 150),
        getClientIp(params.req) || null,
        String(params.req.headers['user-agent'] || '').slice(0, 500) || null,
        params.status,
        params.reason ? String(params.reason).slice(0, 255) : null,
      ]
    );
  } catch (err) {
    console.warn('Bỏ qua lỗi ghi nhật ký SSO:', err);
  }
}

function buildUserSessionPayload(user: any) {
  const rolesList = user.roles
    ? String(user.roles)
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean)
    : [];
  const roleNamesList = user.role_names
    ? String(user.role_names)
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean)
    : [];
  const permissionsList = user.permissions
    ? String(user.permissions)
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const jwtPayload = {
    userId: Number(user.id),
    maNhanSu: user.ma_nhan_su,
    hoTen: user.ho_ten,
    email: user.email,
    roles: rolesList,
    permissions: permissionsList,
  };

  const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: '8h' });

  return {
    token,
    user: {
      id: Number(user.id),
      maNhanSu: user.ma_nhan_su,
      hoTen: user.ho_ten,
      email: user.email,
      chucVu: user.chuc_vu,
      donVi: user.ten_don_vi,
      avatar: user.avatar_url || '',
      roles: rolesList,
      roleNames: roleNamesList,
      permissions: permissionsList,
    },
  };
}

// 0. Cấu hình SSO công khai cho giao diện
router.get('/config', (_req: Request, res: Response) => {
  return res.json({
    success: true,
    googleClientId: GOOGLE_CLIENT_ID,
    allowDevLogin: ALLOW_DEV_LOGIN,
    allowedDomain: ALLOWED_DOMAIN,
    strictProdMode: IS_PRODUCTION,
  });
});

// 1. Endpoint xác thực Google SSO ID Token (chuẩn OIDC)
router.post('/google-sso', async (req: Request, res: Response) => {
  try {
    await ensureAuthSchema();
    const { credential } = req.body || {};
    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({ success: false, message: 'Thiếu Google ID Token (credential)!' });
    }

    if (IS_PRODUCTION && !GOOGLE_CLIENT_ID) {
      return res.status(503).json({
        success: false,
        message: 'Hệ thống chưa cấu hình GOOGLE_CLIENT_ID cho môi trường vận hành.',
      });
    }

    // Xác minh chữ ký cryptographic & audience với Google OIDC
    let payload: any;
    try {
      const ticket = await client.verifyIdToken({
        idToken: credential,
        audience: GOOGLE_CLIENT_ID || undefined,
      });
      payload = ticket.getPayload();
    } catch (err: any) {
      await recordSsoAuditLog({
        nguoiDungId: null,
        email: 'unverified-token',
        req,
        status: 'THAT_BAI',
        reason: 'Google ID Token không hợp lệ hoặc đã hết hạn',
      });
      return res.status(401).json({
        success: false,
        message: 'Google ID Token không hợp lệ hoặc đã hết hạn!',
        error: err.message,
      });
    }

    if (!payload?.email_verified) {
      await recordSsoAuditLog({
        nguoiDungId: null,
        email: String(payload?.email || 'unverified'),
        req,
        status: 'THAT_BAI',
        reason: 'Email Google chưa được xác minh (email_verified=false)',
      });
      return res.status(401).json({
        success: false,
        message: 'Tài khoản Google chưa xác minh địa chỉ email!',
      });
    }

    const email = String(payload.email || '').toLowerCase().trim();
    const ssoUid = String(payload.sub || '').trim();
    const avatarUrl = String(payload.picture || '').trim();
    const hostedDomain = String(payload.hd || '').toLowerCase().trim();

    // Kiểm tra đúng tổ chức Google Workspace (@tdu.edu.vn)
    const allowExternal = !IS_PRODUCTION && process.env.ALLOW_EXTERNAL_TEST === 'true';
    const domainMatches = email.endsWith(`@${ALLOWED_DOMAIN}`) && (!hostedDomain || hostedDomain === ALLOWED_DOMAIN);
    if (!allowExternal && !domainMatches) {
      await recordSsoAuditLog({
        nguoiDungId: null,
        email,
        req,
        status: 'THAT_BAI',
        reason: `Sai tên miền tổ chức (chỉ cho phép @${ALLOWED_DOMAIN})`,
      });
      return res.status(403).json({
        success: false,
        message: `Tài khoản (${email}) không thuộc tên miền Trường Đại học Tây Đô (@${ALLOWED_DOMAIN})!`,
      });
    }

    // Bước 1: Ưu tiên tra theo sso_uid (sub bất biến của Google)
    let [rows]: any = ssoUid
      ? await pool.query(`${USER_WITH_ROLES_SELECT} WHERE u.sso_uid = ? GROUP BY u.id LIMIT 1`, [ssoUid])
      : [[]];

    // Bước 2: Nếu chưa từng liên kết sso_uid, tra chính xác theo email thật trong CSDL
    if (!rows || rows.length === 0) {
      [rows] = await pool.query(`${USER_WITH_ROLES_SELECT} WHERE LOWER(u.email) = ? GROUP BY u.id LIMIT 1`, [email]);
    }

    // Bước 3: Theo chuẩn bảo mật Cách B (không tự liên kết qua Mã nhân sự):
    // Nếu Google email chưa được Admin/TCHC khai báo trong nguoi_dung.email thì từ chối 403
    if (!rows || rows.length === 0) {
      await recordSsoAuditLog({
        nguoiDungId: null,
        email,
        req,
        status: 'THAT_BAI',
        reason: 'Email Google chưa có trong danh mục người dùng (từ chối tự liên kết)',
      });

      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_REGISTERED',
        message: `Tài khoản Google (${email}) chưa được cấp quyền hoặc chưa cập nhật trong danh sách nhân sự hệ thống. Vui lòng liên hệ Phòng Tổ chức - Hành chính / Phòng CNTT để cập nhật đúng email cán bộ.`,
      });
    }

    const user = rows[0];
    if (user.trang_thai !== 'HOAT_DONG') {
      await recordSsoAuditLog({
        nguoiDungId: Number(user.id),
        email,
        req,
        status: 'THAT_BAI',
        reason: `Tài khoản ở trạng thái ${user.trang_thai}`,
      });
      return res.status(403).json({
        success: false,
        message: 'Tài khoản cán bộ này đang bị khóa hoặc đã nghỉ việc!',
      });
    }

    // Cập nhật sso_uid, email chuẩn & thời gian đăng nhập gần nhất
    await pool.query(
      `UPDATE nguoi_dung
       SET sso_provider = 'GOOGLE',
           sso_uid = COALESCE(NULLIF(?, ''), sso_uid),
           email = COALESCE(NULLIF(?, ''), email),
           avatar_url = COALESCE(NULLIF(?, ''), avatar_url),
           lan_dang_nhap_cuoi = NOW()
       WHERE id = ?`,
      [ssoUid, email, avatarUrl, user.id]
    );
    user.email = email;
    user.avatar_url = avatarUrl || user.avatar_url;

    await recordSsoAuditLog({
      nguoiDungId: Number(user.id),
      email,
      req,
      status: 'THANH_CONG',
      reason: 'Đăng nhập Google SSO thành công',
    });

    const session = buildUserSessionPayload(user);
    setSessionCookie(res, session.token);

    return res.json({
      success: true,
      message: 'Đăng nhập SSO thành công!',
      ...session,
    });
  } catch (error: any) {
    console.error('Lỗi SSO:', error);
    return res.status(500).json({ success: false, message: 'Lỗi máy chủ khi xác thực SSO', error: error.message });
  }
});

// 2. Endpoint Đăng nhập nhanh CHỈ dành cho môi trường Phát triển / Kiểm thử (bị khóa trên Production)
router.post('/dev-login', async (req: Request, res: Response) => {
  try {
    if (!ALLOW_DEV_LOGIN) {
      return res.status(403).json({
        success: false,
        message: 'Chức năng đăng nhập nhanh kiểm thử đã bị tắt trong môi trường vận hành (Production). Vui lòng dùng Google SSO.',
      });
    }

    await ensureAuthSchema();
    const email = String(req.body?.email || '').toLowerCase().trim();
    const maNhanSu = String(req.body?.maNhanSu || '').toUpperCase().trim();
    if (!email && !maNhanSu) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp email hoặc mã cán bộ!' });
    }

    const [rows]: any = await pool.query(
      `${USER_WITH_ROLES_SELECT}
       WHERE (LOWER(u.email) = ? AND ? <> '') OR (UPPER(u.ma_nhan_su) = ? AND ? <> '')
       GROUP BY u.id
       LIMIT 1`,
      [email, email, maNhanSu, maNhanSu]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản cán bộ trong CSDL (môi trường dev không tự sinh tài khoản ngoài danh mục).',
      });
    }

    const user = rows[0];
    if (user.trang_thai !== 'HOAT_DONG') {
      return res.status(403).json({ success: false, message: 'Tài khoản đang bị khóa hoặc đã nghỉ việc.' });
    }

    await pool.query('UPDATE nguoi_dung SET lan_dang_nhap_cuoi = NOW() WHERE id = ?', [user.id]);
    await recordSsoAuditLog({
      nguoiDungId: Number(user.id),
      email: user.email || maNhanSu,
      req,
      status: 'THANH_CONG',
      reason: 'Đăng nhập nhanh môi trường phát triển (DEV_LOGIN)',
    });

    const session = buildUserSessionPayload(user);
    setSessionCookie(res, session.token);

    return res.json({
      success: true,
      ...session,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: 'Lỗi truy vấn CSDL', error: error.message });
  }
});

// 3. Endpoint lấy thông tin phiên làm việc hiện tại (ưu tiên cookie HttpOnly + đối soát lại trạng thái từ DB)
router.get('/me', async (req: Request, res: Response) => {
  const token = extractSessionToken(req);
  if (!token) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }

  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const userId = Number(decoded?.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({ success: false, message: 'Phiên làm việc không hợp lệ!' });
    }

    const [rows]: any = await pool.query(`${USER_WITH_ROLES_SELECT} WHERE u.id = ? GROUP BY u.id LIMIT 1`, [userId]);
    if (!rows || rows.length === 0) {
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return res.status(401).json({ success: false, message: 'Tài khoản không còn tồn tại.' });
    }

    const user = rows[0];
    if (user.trang_thai !== 'HOAT_DONG') {
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return res.status(403).json({ success: false, message: 'Tài khoản đã bị khóa hoặc nghỉ việc.' });
    }

    const session = buildUserSessionPayload(user);
    return res.json({ success: true, user: session.user });
  } catch {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    return res.status(401).json({ success: false, message: 'Phiên làm việc hết hạn!' });
  }
});

// 4. Đăng xuất & xóa cookie phiên HttpOnly
router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  return res.json({ success: true, message: 'Đã đăng xuất an toàn.' });
});

export default router;
