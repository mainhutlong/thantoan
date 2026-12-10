import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import {
  ALL_CANONICAL_PERMISSION_IDS,
  ALL_CANONICAL_PERMISSION_SET,
  getDefaultDisabledPermissionsForRole,
} from '../../src/data/permissionCatalog.js';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const ALLOW_DEV_LOGIN = !IS_PRODUCTION || process.env.ENABLE_DEV_LOGIN === 'true';
const SESSION_COOKIE_NAME = 'tdu_session';
const JWT_SECRET = process.env.JWT_SECRET || 'tdu_thantoan_jwt_secret_key_2026';

const SUPER_ADMIN_EMAILS = new Set(['mnlong@tdu.edu.vn', 'cvdanh@tdu.edu.vn']);
const SUPER_ADMIN_CODES = new Set(['01067017']);
const SUPER_ADMIN_ROLE_CODES = new Set([
  'QUAN_TRI_VIEN_HE_THONG',
  'SUPER_ADMIN',
  'ADMIN',
  'ADMIN_CNTT',
  'PHONG_CNTT',
]);

export interface DbCallerContext {
  userId: number;
  maNhanSu: string;
  hoTen: string;
  email: string;
  donVi: string;
  roles: string[];
  permissions: Set<string>;
  isSuperAdmin: boolean;
  via: 'jwt' | 'dev-header';
}

export type ResolveCallerResult =
  | { ok: true; caller: DbCallerContext }
  | { ok: false; status: 401 | 403; message: string };

function parseCookies(req: Request): Record<string, string> {
  const header = String(req.headers?.cookie || '');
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

export function extractSessionToken(req: Request): string | null {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) return cookies[SESSION_COOKIE_NAME];
  const authHeader = String(req.headers?.authorization || '').trim();
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token && !token.startsWith('quick-sso-') && !token.startsWith('token-')) {
      return token;
    }
  }
  return null;
}

export async function resolveDbCaller(req: Request): Promise<ResolveCallerResult> {
  const token = extractSessionToken(req);
  let userId: number | null = null;
  let lookupEmail = '';
  let lookupMa = '';
  let via: 'jwt' | 'dev-header' = 'jwt';

  if (token) {
    try {
      const decoded: any = jwt.verify(token, JWT_SECRET);
      const parsedId = Number(decoded?.userId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        userId = parsedId;
      } else {
        lookupEmail = String(decoded?.email || '').trim().toLowerCase();
        lookupMa = String(decoded?.maNhanSu || '').trim().toUpperCase();
      }
    } catch {
      return { ok: false, status: 401, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn!' };
    }
  } else if (ALLOW_DEV_LOGIN) {
    lookupEmail = String(req.headers?.['x-actor-email'] || '').trim().toLowerCase();
    lookupMa = String(req.headers?.['x-actor-ma-gv'] || req.headers?.['x-actor-magv'] || '')
      .trim()
      .toUpperCase();
    via = 'dev-header';
  }

  if (!userId && !lookupEmail && !lookupMa) {
    return {
      ok: false,
      status: 401,
      message: 'Yêu cầu đăng nhập (chưa có phiên SSO hoặc thông tin xác thực hợp lệ).',
    };
  }

  const [userRows]: any = await pool.query(
    `SELECT u.id, u.ma_nhan_su, u.ho_ten, u.email, u.trang_thai, dv.ten_don_vi
     FROM nguoi_dung u
     LEFT JOIN don_vi dv ON u.don_vi_id = dv.id
     WHERE (? IS NOT NULL AND u.id = ?)
        OR (? <> '' AND LOWER(u.email) = ?)
        OR (? <> '' AND UPPER(u.ma_nhan_su) = ?)
     LIMIT 1`,
    [userId, userId || 0, lookupEmail, lookupEmail, lookupMa, lookupMa]
  );

  if (!userRows || userRows.length === 0) {
    return {
      ok: false,
      status: 401,
      message: 'Không tìm thấy tài khoản cán bộ hợp lệ trong CSDL.',
    };
  }

  const user = userRows[0];
  if (String(user.trang_thai || '').toUpperCase() !== 'HOAT_DONG') {
    return {
      ok: false,
      status: 403,
      message: 'Tài khoản đang bị khóa hoặc đã nghỉ việc, không thể thao tác.',
    };
  }

  const resolvedEmail = String(user.email || '').trim().toLowerCase();
  const resolvedMa = String(user.ma_nhan_su || '').trim().toUpperCase();

  // Lấy vai trò và quyền đã gán trong CSDL (kèm fallback mặc định nếu vai trò chưa từng lưu vai_tro_quyen)
  const [roleRows]: any = await pool.query(
    `SELECT v.id, v.ma_vai_tro
     FROM vai_tro v
     JOIN nguoi_dung_vai_tro uv ON uv.vai_tro_id = v.id
     WHERE uv.nguoi_dung_id = ?`,
    [user.id]
  );

  const roles: string[] = (roleRows || [])
    .map((r: any) => String(r.ma_vai_tro || '').trim().toUpperCase())
    .filter(Boolean);

  const permissions = new Set<string>();
  const roleIds = (roleRows || []).map((r: any) => Number(r.id)).filter((id: number) => id > 0);

  if (roleIds.length > 0) {
    const [permRows]: any = await pool.query(
      `SELECT vq.vai_tro_id, q.ma_quyen
       FROM vai_tro_quyen vq
       JOIN quyen_han q ON vq.quyen_han_id = q.id
       WHERE vq.vai_tro_id IN (?)`,
      [roleIds]
    );

    const savedByRole = new Map<number, string[]>();
    for (const row of permRows || []) {
      const rId = Number(row.vai_tro_id);
      const code = String(row.ma_quyen || '').trim();
      if (!code || !ALL_CANONICAL_PERMISSION_SET.has(code)) continue;
      const list = savedByRole.get(rId) || [];
      list.push(code);
      savedByRole.set(rId, list);
    }

    for (const r of roleRows || []) {
      const rId = Number(r.id);
      const rCode = String(r.ma_vai_tro || '').trim();
      const saved = savedByRole.get(rId);
      if (saved && saved.length > 0) {
        for (const p of saved) permissions.add(p);
      } else {
        const disabled = new Set(getDefaultDisabledPermissionsForRole(rCode));
        for (const p of ALL_CANONICAL_PERMISSION_IDS) {
          if (!disabled.has(p)) permissions.add(p);
        }
      }
    }
  } else {
    // Người dùng chưa gán vai_tro nào -> mặc định phạm vi Giảng viên cơ bản
    const disabled = new Set(getDefaultDisabledPermissionsForRole('GIANG_VIEN'));
    for (const p of ALL_CANONICAL_PERMISSION_IDS) {
      if (!disabled.has(p)) permissions.add(p);
    }
  }

  const isSuperAdmin =
    SUPER_ADMIN_EMAILS.has(resolvedEmail) ||
    SUPER_ADMIN_CODES.has(resolvedMa) ||
    roles.some((r) => SUPER_ADMIN_ROLE_CODES.has(r));

  if (isSuperAdmin) {
    for (const p of ALL_CANONICAL_PERMISSION_IDS) permissions.add(p);
  }

  return {
    ok: true,
    caller: {
      userId: Number(user.id),
      maNhanSu: resolvedMa,
      hoTen: String(user.ho_ten || '').trim(),
      email: resolvedEmail,
      donVi: String(user.ten_don_vi || '').trim(),
      roles,
      permissions,
      isSuperAdmin,
      via,
    },
  };
}

export function requireAuthPermission(requiredPerms?: string | string[]) {
  const permList = Array.isArray(requiredPerms)
    ? requiredPerms.filter(Boolean)
    : requiredPerms
      ? [requiredPerms]
      : [];

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await resolveDbCaller(req);
      if (!result.ok) {
        return res.status(result.status).json({ success: false, message: result.message });
      }

      const { caller } = result;
      (req as any).dbCaller = caller;

      if (permList.length === 0 || caller.isSuperAdmin) {
        return next();
      }

      const hasAny = permList.some((p) => caller.permissions.has(p));
      if (!hasAny) {
        return res.status(403).json({
          success: false,
          message: `Bạn không có quyền thực hiện thao tác này (yêu cầu quyền: ${permList.join(' hoặc ')}).`,
        });
      }

      return next();
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: 'Lỗi xác thực phân quyền hệ thống.',
        error: err?.message,
      });
    }
  };
}
