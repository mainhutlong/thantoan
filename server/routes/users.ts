import { Router, Request, Response } from 'express';
import { pool } from '../db.js';
import { DbCallerContext, requireAuthPermission } from '../middleware/auth.js';

const router = Router();

function normalizeUserStatus(raw: any): 'HOAT_DONG' | 'KHOA' | 'NGHI_VIEC' | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const s = String(raw).trim().toUpperCase();
  if (s === 'KHOA' || s === 'KHÓA' || s === 'TAM_KHOA' || s === 'TẠM KHÓA' || s === 'LOCKED') return 'KHOA';
  if (s === 'NGHI_VIEC' || s === 'NGHỈ VIỆC') return 'NGHI_VIEC';
  return 'HOAT_DONG';
}

function normalizeUnitText(val: any): string {
  return String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');
}

async function loadDonViMap(connOrPool: any): Promise<Map<string, number>> {
  const [rows]: any = await connOrPool.query('SELECT id, ten_don_vi, ma_don_vi FROM don_vi');
  const map = new Map<string, number>();
  for (const r of rows || []) {
    const id = Number(r.id);
    if (!id) continue;
    const rawName = String(r.ten_don_vi || '').trim().toLowerCase();
    const normName = normalizeUnitText(r.ten_don_vi);
    const normCode = normalizeUnitText(r.ma_don_vi);
    if (rawName) map.set(rawName, id);
    if (normName) map.set(normName, id);
    if (normCode) map.set(normCode, id);
  }
  return map;
}

function resolveDonViFromMap(map: Map<string, number>, donViInput: any): number | null {
  const raw = String(donViInput || '').trim().toLowerCase();
  if (!raw) return null;
  if (map.has(raw)) return map.get(raw) || null;
  const norm = normalizeUnitText(donViInput);
  if (!norm) return null;
  if (map.has(norm)) return map.get(norm) || null;
  for (const [k, id] of map.entries()) {
    if (k.includes(norm) || norm.includes(k)) return id;
  }
  return null;
}

let usersEmailNullableReady = false;
async function ensureUsersEmailNullable(): Promise<void> {
  if (usersEmailNullableReady) return;
  try {
    const [cols]: any = await pool.query("SHOW COLUMNS FROM nguoi_dung LIKE 'email'");
    if (cols && cols.length > 0 && String(cols[0].Null || '').toUpperCase() === 'NO') {
      await pool.query('ALTER TABLE nguoi_dung MODIFY COLUMN email VARCHAR(150) NULL DEFAULT NULL');
    }
    usersEmailNullableReady = true;
  } catch (err: any) {
    console.warn('Không thể cập nhật cột email cho phép NULL:', err?.message || err);
  }
}

// 1. Lấy danh sách toàn bộ Người dùng & Hồ sơ nhân sự
router.get('/', async (_req: Request, res: Response) => {
  try {
    const query = `
      SELECT 
        u.id, u.ma_nhan_su AS maNhanSu, u.ho_ten AS hoTen, u.email,
        u.chuc_vu AS chucVu, u.don_vi_id AS donViId, d.ten_don_vi AS donVi,
        u.gioi_tinh AS gioiTinh, u.ngay_sinh AS ngaySinh,
        u.hoc_ham AS hocHam, u.hoc_vi AS hocVi, u.chuyen_mon AS chuyenMon,
        u.nam_tuyen_dung AS namTuyenDung, u.ngay_ky_hdld AS ngayKyHDLD,
        u.nam_tot_nghiep AS namTotNghiep, u.nam_cong_nhan_pgs AS namCongNhanPGS,
        u.nam_cong_nhan_gs AS namCongNhanGS, u.ccsp, u.anh_van AS anhVan,
        u.tin_hoc AS tinHoc, u.kiem_nhiem AS kiemNhiem,
        u.don_vi_kiem_nhiem AS donViKiemNhiem, u.trang_thai AS trangThai,
        u.lan_dang_nhap_cuoi AS lanDangNhapCuoi
      FROM nguoi_dung u
      LEFT JOIN don_vi d ON u.don_vi_id = d.id
      ORDER BY u.id ASC
    `;
    const [rows]: any = await pool.query(query);
    return res.json({ success: true, data: rows });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: 'Lỗi truy vấn danh sách người dùng', error: error.message });
  }
});

// 2. Thêm mới một cán bộ / giảng viên
router.post('/', requireAuthPermission('ht_nd_them_moi'), async (req: Request, res: Response) => {
  try {
    await ensureUsersEmailNullable();
    const data = req.body;
    if (!data.hoTen || !data.maNhanSu) {
      return res.status(400).json({ success: false, message: 'Họ tên và Mã nhân sự là bắt buộc!' });
    }

    // Lưu email thật nếu có; nếu chưa có thì để NULL để liên kết Google SSO an toàn sau này
    const rawEmail = String(data.email || '').trim().toLowerCase();
    const email: string | null = rawEmail || null;

    const donViMap = await loadDonViMap(pool);
    const donViId = resolveDonViFromMap(donViMap, data.donVi);
    const normalizedStatus = normalizeUserStatus(data.trangThai) || 'HOAT_DONG';

    const insertSql = `
      INSERT INTO nguoi_dung (
        ma_nhan_su, ho_ten, email, chuc_vu, don_vi_id, gioi_tinh, ngay_sinh,
        hoc_ham, hoc_vi, chuyen_mon, nam_tuyen_dung, ngay_ky_hdld,
        nam_tot_nghiep, nam_cong_nhan_pgs, nam_cong_nhan_gs, ccsp,
        anh_van, tin_hoc, kiem_nhiem, don_vi_kiem_nhiem, trang_thai
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      data.maNhanSu,
      data.hoTen,
      email,
      data.chucVu || 'Giảng viên',
      donViId,
      data.gioiTinh || 'Nam',
      data.ngaySinh || '',
      data.hocHam || '',
      data.hocVi || 'Thạc sĩ',
      data.chuyenMon || '',
      Number(data.namTuyenDung) || new Date().getFullYear(),
      data.ngayKyHDLD || '',
      Number(data.namTotNghiep) || 2015,
      data.namCongNhanPGS || '',
      data.namCongNhanGS || '',
      data.ccsp || 'Đã có',
      data.anhVan || 'B2',
      data.tinHoc || 'Ứng dụng CNTT Nâng cao',
      data.kiemNhiem || '',
      data.donViKiemNhiem || '',
      normalizedStatus,
    ];

    const [result]: any = await pool.query(insertSql, values);
    return res.json({ success: true, message: 'Thêm mới cán bộ thành công!', id: result.insertId });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: 'Lỗi thêm cán bộ vào CSDL', error: error.message });
  }
});

// 3. Cập nhật hồ sơ cán bộ
router.put('/:id', requireAuthPermission(['ht_nd_sua', 'ht_nd_khoa_tk']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const caller: DbCallerContext | undefined = (req as any).dbCaller;

    // Nếu người dùng chỉ có ht_nd_khoa_tk (không có ht_nd_sua) thì chỉ được đổi trangThai
    if (
      caller &&
      !caller.isSuperAdmin &&
      !caller.permissions.has('ht_nd_sua') &&
      caller.permissions.has('ht_nd_khoa_tk')
    ) {
      const nonStatusKeys = Object.keys(data || {}).filter((k) => k !== 'trangThai');
      if (nonStatusKeys.length > 0 && (data.hoTen !== undefined || data.maNhanSu !== undefined || data.email !== undefined)) {
        return res.status(403).json({ success: false, message: 'Bạn chỉ có quyền khóa/mở khóa tài khoản, không có quyền sửa hồ sơ.' });
      }
    }

    const cleanId = String(id).replace(/^(user-|u-|staff-)/, '');
    let targetUserId: number | null = /^\d+$/.test(cleanId) ? parseInt(cleanId, 10) : null;

    if (!targetUserId) {
      const [uRows]: any = await pool.query('SELECT id FROM nguoi_dung WHERE ma_nhan_su = ? OR email = ? LIMIT 1', [id, id]);
      if (uRows && uRows.length > 0) targetUserId = uRows[0].id;
    }

    if (!targetUserId) {
      return res.status(404).json({ success: false, message: `Không tìm thấy cán bộ có mã ${id}` });
    }

    const donViMap = await loadDonViMap(pool);
    const donViId = resolveDonViFromMap(donViMap, data.donVi);

    await ensureUsersEmailNullable();
    const hasEmailUpdate = data.email !== undefined;
    const cleanedEmailUpdate = hasEmailUpdate
      ? (String(data.email || '').trim().toLowerCase() || null)
      : undefined;
    const normalizedStatus = normalizeUserStatus(data.trangThai);

    const updateSql = `
      UPDATE nguoi_dung SET
        ma_nhan_su = COALESCE(?, ma_nhan_su),
        ho_ten = COALESCE(?, ho_ten),
        ${hasEmailUpdate ? 'email = ?,' : ''}
        chuc_vu = COALESCE(?, chuc_vu),
        don_vi_id = COALESCE(?, don_vi_id),
        gioi_tinh = COALESCE(?, gioi_tinh),
        ngay_sinh = COALESCE(?, ngay_sinh),
        hoc_ham = COALESCE(?, hoc_ham),
        hoc_vi = COALESCE(?, hoc_vi),
        chuyen_mon = COALESCE(?, chuyen_mon),
        nam_tuyen_dung = COALESCE(?, nam_tuyen_dung),
        ngay_ky_hdld = COALESCE(?, ngay_ky_hdld),
        nam_tot_nghiep = COALESCE(?, nam_tot_nghiep),
        nam_cong_nhan_pgs = COALESCE(?, nam_cong_nhan_pgs),
        nam_cong_nhan_gs = COALESCE(?, nam_cong_nhan_gs),
        ccsp = COALESCE(?, ccsp),
        anh_van = COALESCE(?, anh_van),
        tin_hoc = COALESCE(?, tin_hoc),
        kiem_nhiem = COALESCE(?, kiem_nhiem),
        don_vi_kiem_nhiem = COALESCE(?, don_vi_kiem_nhiem),
        trang_thai = COALESCE(?, trang_thai)
      WHERE id = ?
    `;

    const values = [
      data.maNhanSu ?? null,
      data.hoTen ?? null,
      ...(hasEmailUpdate ? [cleanedEmailUpdate] : []),
      data.chucVu ?? null,
      donViId,
      data.gioiTinh ?? null,
      data.ngaySinh ?? null,
      data.hocHam ?? null,
      data.hocVi ?? null,
      data.chuyenMon ?? null,
      data.namTuyenDung !== undefined ? Number(data.namTuyenDung) || null : null,
      data.ngayKyHDLD ?? null,
      data.namTotNghiep !== undefined ? Number(data.namTotNghiep) || null : null,
      data.namCongNhanPGS ?? null,
      data.namCongNhanGS ?? null,
      data.ccsp ?? null,
      data.anhVan ?? null,
      data.tinHoc ?? null,
      data.kiemNhiem ?? null,
      data.donViKiemNhiem ?? null,
      normalizedStatus,
      targetUserId,
    ];

    await pool.query(updateSql, values);
    return res.json({ success: true, message: 'Cập nhật hồ sơ cán bộ vào CSDL thành công!' });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: 'Lỗi cập nhật CSDL', error: error.message });
  }
});

// 4. Dọn sạch toàn bộ danh sách cán bộ (trừ tài khoản quản trị đang thao tác) - khai báo trước /:id
router.delete('/clear-all', requireAuthPermission('ht_nd_khoa_tk'), async (req: Request, res: Response) => {
  try {
    const caller: DbCallerContext | undefined = (req as any).dbCaller;
    if (!caller || !caller.isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Chỉ Quản trị viên hệ thống (Super Admin) mới được phép xóa toàn bộ danh sách người dùng.',
      });
    }

    const [result]: any = await pool.query('DELETE FROM nguoi_dung WHERE id <> ?', [caller.userId]);
    return res.json({
      success: true,
      affectedRows: Number(result?.affectedRows || 0),
      message: `Đã xóa ${Number(result?.affectedRows || 0)} tài khoản khỏi CSDL (giữ lại tài khoản quản trị đang đăng nhập).`,
    });
  } catch (error: any) {
    const isFk = String(error?.code || '').includes('ROW_IS_REFERENCED');
    return res.status(isFk ? 409 : 500).json({
      success: false,
      message: isFk
        ? 'Không thể xóa toàn bộ vì còn dữ liệu phát sinh (thanh toán, nhật ký) đang liên kết tới các cán bộ.'
        : 'Lỗi xóa toàn bộ cán bộ trong CSDL',
      error: error.message,
    });
  }
});

// 5. Xóa cán bộ theo ID
router.delete('/:id', requireAuthPermission('ht_nd_khoa_tk'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const caller: DbCallerContext | undefined = (req as any).dbCaller;
    const cleanId = String(id).replace(/^(user-|u-|staff-)/, '');
    let targetUserId: number | null = /^\d+$/.test(cleanId) ? parseInt(cleanId, 10) : null;

    if (!targetUserId) {
      const [uRows]: any = await pool.query('SELECT id FROM nguoi_dung WHERE ma_nhan_su = ? OR email = ? LIMIT 1', [id, id]);
      if (uRows && uRows.length > 0) targetUserId = uRows[0].id;
    }

    if (!targetUserId) {
      return res.status(404).json({ success: false, message: `Không tìm thấy cán bộ có mã ${id}` });
    }

    if (caller && targetUserId === caller.userId) {
      return res.status(400).json({ success: false, message: 'Không thể tự xóa tài khoản đang đăng nhập!' });
    }

    await pool.query('DELETE FROM nguoi_dung WHERE id = ?', [targetUserId]);

    return res.json({ success: true, message: 'Đã xóa cán bộ khỏi CSDL thành công!' });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: 'Lỗi xóa cán bộ', error: error.message });
  }
});

// 6. Xóa hàng loạt cán bộ (Batch delete) - chuẩn hóa tiền tố user-/u-/staff- và mã nhân sự
router.post('/batch-delete', requireAuthPermission('ht_nd_khoa_tk'), async (req: Request, res: Response) => {
  try {
    const { ids } = req.body;
    const caller: DbCallerContext | undefined = (req as any).dbCaller;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'Danh sách ID không hợp lệ!' });
    }

    const numericIds: number[] = [];
    const lookupCodes: string[] = [];
    for (const raw of ids) {
      const cleaned = String(raw || '').trim().replace(/^(user-|u-|staff-)/, '');
      if (/^\d+$/.test(cleaned)) {
        const parsed = parseInt(cleaned, 10);
        if (parsed > 0 && (!caller || parsed !== caller.userId)) {
          numericIds.push(parsed);
        }
      } else if (cleaned) {
        lookupCodes.push(cleaned);
      }
    }

    if (lookupCodes.length > 0) {
      const [found]: any = await pool.query(
        'SELECT id FROM nguoi_dung WHERE ma_nhan_su IN (?) OR LOWER(email) IN (?)',
        [lookupCodes, lookupCodes.map((c) => c.toLowerCase())]
      );
      for (const r of found || []) {
        const parsed = Number(r.id);
        if (parsed > 0 && (!caller || parsed !== caller.userId)) {
          numericIds.push(parsed);
        }
      }
    }

    const uniqueIds = Array.from(new Set(numericIds));
    if (uniqueIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Không tìm thấy ID người dùng hợp lệ trong CSDL để xóa (hoặc danh sách chỉ chứa tài khoản đang đăng nhập).',
      });
    }

    const [result]: any = await pool.query('DELETE FROM nguoi_dung WHERE id IN (?)', [uniqueIds]);
    return res.json({
      success: true,
      affectedRows: Number(result?.affectedRows || 0),
      message: `Đã xóa thành công ${Number(result?.affectedRows || 0)} cán bộ khỏi CSDL!`,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: 'Lỗi xóa hàng loạt', error: error.message });
  }
});

// 7. Import danh sách cán bộ từ Excel (Hàng loạt) - có ánh xạ don_vi_id & trạng thái chuẩn ENUM
router.post('/import', requireAuthPermission('ht_nd_import'), async (req: Request, res: Response) => {
  const conn = await pool.getConnection();
  try {
    await ensureUsersEmailNullable();
    const caller: DbCallerContext | undefined = (req as any).dbCaller;
    const { users, overwrite } = req.body;
    if (!Array.isArray(users) || users.length === 0) {
      return res.status(400).json({ success: false, message: 'Không có dữ liệu import!' });
    }

    await conn.beginTransaction();

    if (overwrite) {
      if (!caller || !caller.isSuperAdmin) {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Chỉ Quản trị viên hệ thống (Super Admin) mới được phép ghi đè toàn bộ danh sách người dùng.',
        });
      }
      await conn.query('DELETE FROM nguoi_dung WHERE id <> ?', [caller.userId]);
    }

    const donViMap = await loadDonViMap(conn);

    for (const u of users) {
      if (!u?.maNhanSu || !u?.hoTen) continue;
      const rawEmail = String(u.email || '').trim().toLowerCase();
      const email: string | null = rawEmail || null;
      const donViId = resolveDonViFromMap(donViMap, u.donVi);
      const normalizedStatus = normalizeUserStatus(u.trangThai) || 'HOAT_DONG';

      await conn.query(
        `INSERT INTO nguoi_dung (
          ma_nhan_su, ho_ten, email, chuc_vu, don_vi_id, gioi_tinh, ngay_sinh,
          hoc_ham, hoc_vi, chuyen_mon, nam_tuyen_dung, ngay_ky_hdld,
          nam_tot_nghiep, nam_cong_nhan_pgs, nam_cong_nhan_gs, ccsp,
          anh_van, tin_hoc, kiem_nhiem, don_vi_kiem_nhiem, trang_thai
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          ho_ten = VALUES(ho_ten),
          chuc_vu = VALUES(chuc_vu),
          don_vi_id = COALESCE(VALUES(don_vi_id), don_vi_id),
          gioi_tinh = VALUES(gioi_tinh),
          ngay_sinh = VALUES(ngay_sinh),
          hoc_ham = VALUES(hoc_ham),
          hoc_vi = VALUES(hoc_vi),
          chuyen_mon = VALUES(chuyen_mon),
          nam_tuyen_dung = VALUES(nam_tuyen_dung),
          ngay_ky_hdld = VALUES(ngay_ky_hdld),
          nam_tot_nghiep = VALUES(nam_tot_nghiep),
          nam_cong_nhan_pgs = VALUES(nam_cong_nhan_pgs),
          nam_cong_nhan_gs = VALUES(nam_cong_nhan_gs),
          ccsp = VALUES(ccsp),
          anh_van = VALUES(anh_van),
          tin_hoc = VALUES(tin_hoc),
          kiem_nhiem = VALUES(kiem_nhiem),
          don_vi_kiem_nhiem = VALUES(don_vi_kiem_nhiem),
          trang_thai = COALESCE(VALUES(trang_thai), trang_thai),
          email = COALESCE(VALUES(email), email)`,
        [
          String(u.maNhanSu).trim(),
          String(u.hoTen).trim(),
          email,
          u.chucVu || 'Giảng viên',
          donViId,
          u.gioiTinh || 'Nam',
          u.ngaySinh || '',
          u.hocHam || '',
          u.hocVi || 'Thạc sĩ',
          u.chuyenMon || '',
          Number(u.namTuyenDung) || 2020,
          u.ngayKyHDLD || '',
          Number(u.namTotNghiep) || 2015,
          u.namCongNhanPGS || '',
          u.namCongNhanGS || '',
          u.ccsp || 'Đã có',
          u.anhVan || 'B2',
          u.tinHoc || 'Ứng dụng CNTT Nâng cao',
          u.kiemNhiem || '',
          u.donViKiemNhiem || '',
          normalizedStatus,
        ]
      );
    }

    await conn.commit();
    return res.json({ success: true, message: `Đã nạp thành công ${users.length} cán bộ vào CSDL!` });
  } catch (error: any) {
    try { await conn.rollback(); } catch {}
    return res.status(500).json({ success: false, message: 'Lỗi import CSDL', error: error.message });
  } finally {
    conn.release();
  }
});

export default router;
