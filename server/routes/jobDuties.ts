import { Router, Request, Response } from 'express';
import { pool } from '../db.js';
import { INITIAL_JOB_DUTIES } from '../../src/data/jobDutyCatalog.js';
import { requireAuthPermission } from '../middleware/auth.js';

const router = Router();

const UNIT_LABEL_MAP: Record<string, string> = {
  khoa: 'Khoa chuyên môn',
  khao_thi: 'Trung tâm Khảo thí',
  tuyen_sinh: 'Phòng Tuyển sinh & TT',
  ctsv: 'Phòng CTCT - QLSV / Khoa',
  phong_thi_nghiem: 'Phòng Thí nghiệm',
  dbcl: 'Ban ĐBCL',
  khac: 'Đơn vị khác',
};

function inferDbGroup(nhomCV: string, donViQuanLy: string): string {
  const n = (nhomCV || '').toLowerCase();
  if (donViQuanLy === 'khao_thi' || n.includes('ra đề') || n.includes('coi thi') || n.includes('chấm bài')) {
    return 'KHAO_THI';
  }
  if (donViQuanLy === 'tuyen_sinh' || n.includes('tuyển sinh')) {
    return 'TUYEN_SINH';
  }
  if (donViQuanLy === 'ctsv' || n.includes('cố vấn')) {
    return 'CO_VAN_HOC_TAP';
  }
  if (n.includes('hội đồng')) {
    return 'HOI_DONG_CHUYEN_MON';
  }
  if (n.includes('phòng thí nghiệm') || n.includes('dự giờ') || n.includes('hội giảng') || donViQuanLy === 'phong_thi_nghiem') {
    return 'KIEM_NHIEM_KHAC';
  }
  return 'DO_AN_KLTN';
}

function mapDbRowToItem(r: any, idx: number) {
  return {
    id: String(r.id),
    stt: Number(r.stt_hien_thi) || idx + 1,
    maCV: r.ma_cong_viec,
    displayCode: r.ma_hien_thi || r.ma_cong_viec,
    tenCV: r.ten_cong_viec,
    nhomCV: r.nhom_hien_thi || r.nhom_cong_tac,
    nhomCongTacDb: r.nhom_cong_tac,
    dieuKien: r.don_vi_tinh || '',
    heSoQuyDoi: Number(r.dinh_muc_gio_qc) || 0,
    kieuTinh: r.kieu_tinh || 'STANDARD',
    donViQuanLy: r.don_vi_quan_ly || 'khoa',
    phongBanPhuTrach: r.phong_ban_phu_trach || UNIT_LABEL_MAP[r.don_vi_quan_ly || 'khoa'] || 'Khoa chuyên môn',
    trangThai: r.trang_thai === 'inactive' ? 'inactive' : 'active',
    ghiChu: r.ghi_chu || '',
  };
}

// 1. Lấy toàn bộ Danh mục dùng chung từ bảng MySQL dm_cong_tac_khac
router.get('/', async (_req: Request, res: Response) => {
  try {
    const [rows]: any = await pool.query(
      `SELECT * FROM dm_cong_tac_khac ORDER BY COALESCE(NULLIF(stt_hien_thi, 0), 9999) ASC, id ASC`
    );
    return res.json({
      success: true,
      total: rows.length,
      data: rows.map(mapDbRowToItem),
    });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi truy vấn danh mục Mã CV từ MySQL',
      error: error.message,
    });
  }
});

// 2. Thêm mới một Mã CV dùng chung
router.post('/', requireAuthPermission('ht_ch_cap_nhat'), async (req: Request, res: Response) => {
  try {
    const {
      maCV,
      displayCode,
      tenCV,
      nhomCV,
      dieuKien,
      heSoQuyDoi,
      kieuTinh = 'STANDARD',
      donViQuanLy = 'khoa',
      trangThai = 'active',
      ghiChu = '',
    } = req.body;

    const cleanCode = String(maCV || '').trim().toUpperCase();
    const cleanName = String(tenCV || '').trim();
    if (!cleanCode || !cleanName) {
      return res.status(400).json({ success: false, message: 'Mã CV và Tên công việc là bắt buộc!' });
    }

    const [maxRow]: any = await pool.query('SELECT COALESCE(MAX(stt_hien_thi), 0) AS maxStt FROM dm_cong_tac_khac');
    const nextStt = Number(maxRow[0]?.maxStt || 0) + 1;
    const dbGroup = inferDbGroup(nhomCV || '', donViQuanLy);
    const deptName = UNIT_LABEL_MAP[donViQuanLy] || 'Khoa chuyên môn';

    const [result]: any = await pool.query(
      `INSERT INTO dm_cong_tac_khac
       (stt_hien_thi, ma_cong_viec, ma_hien_thi, ten_cong_viec, nhom_cong_tac, nhom_hien_thi, don_vi_tinh, dinh_muc_gio_qc, kieu_tinh, don_vi_quan_ly, phong_ban_phu_trach, trang_thai, ghi_chu)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nextStt,
        cleanCode,
        String(displayCode || cleanCode).trim().toUpperCase(),
        cleanName,
        dbGroup,
        String(nhomCV || 'Công tác khác').trim(),
        String(dieuKien || '1 đơn vị').trim(),
        Number(heSoQuyDoi) || 0,
        kieuTinh,
        donViQuanLy,
        deptName,
        trangThai === 'inactive' ? 'inactive' : 'active',
        String(ghiChu || '').trim(),
      ]
    );

    const [createdRows]: any = await pool.query('SELECT * FROM dm_cong_tac_khac WHERE id = ?', [result.insertId]);
    return res.json({
      success: true,
      message: `Đã thêm Mã CV "${cleanCode}" vào MySQL thành công!`,
      data: createdRows[0] ? mapDbRowToItem(createdRows[0], nextStt - 1) : null,
    });
  } catch (error: any) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Mã CV này đã tồn tại trong cơ sở dữ liệu!' });
    }
    return res.status(500).json({ success: false, message: 'Lỗi thêm Mã CV', error: error.message });
  }
});

// 3. Cập nhật thông tin & hệ số Mã CV
router.put('/:id', requireAuthPermission('ht_ch_cap_nhat'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      maCV,
      displayCode,
      tenCV,
      nhomCV,
      dieuKien,
      heSoQuyDoi,
      kieuTinh = 'STANDARD',
      donViQuanLy = 'khoa',
      trangThai = 'active',
      ghiChu = '',
    } = req.body;

    const cleanCode = String(maCV || '').trim().toUpperCase();
    const cleanName = String(tenCV || '').trim();
    if (!cleanCode || !cleanName) {
      return res.status(400).json({ success: false, message: 'Mã CV và Tên công việc là bắt buộc!' });
    }

    const dbGroup = inferDbGroup(nhomCV || '', donViQuanLy);
    const deptName = UNIT_LABEL_MAP[donViQuanLy] || 'Khoa chuyên môn';

    await pool.query(
      `UPDATE dm_cong_tac_khac
       SET ma_cong_viec = ?,
           ma_hien_thi = ?,
           ten_cong_viec = ?,
           nhom_cong_tac = ?,
           nhom_hien_thi = ?,
           don_vi_tinh = ?,
           dinh_muc_gio_qc = ?,
           kieu_tinh = ?,
           don_vi_quan_ly = ?,
           phong_ban_phu_trach = ?,
           trang_thai = ?,
           ghi_chu = ?
       WHERE id = ? OR ma_cong_viec = ?`,
      [
        cleanCode,
        String(displayCode || cleanCode).trim().toUpperCase(),
        cleanName,
        dbGroup,
        String(nhomCV || 'Công tác khác').trim(),
        String(dieuKien || '1 đơn vị').trim(),
        Number(heSoQuyDoi) || 0,
        kieuTinh,
        donViQuanLy,
        deptName,
        trangThai === 'inactive' ? 'inactive' : 'active',
        String(ghiChu || '').trim(),
        id,
        id,
      ]
    );

    const [rows]: any = await pool.query('SELECT * FROM dm_cong_tac_khac WHERE id = ? OR ma_cong_viec = ?', [id, cleanCode]);
    return res.json({
      success: true,
      message: `Đã cập nhật Mã CV "${cleanCode}" trong MySQL!`,
      data: rows[0] ? mapDbRowToItem(rows[0], 0) : null,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: 'Lỗi cập nhật Mã CV', error: error.message });
  }
});

// 4. Bật/Tắt trạng thái áp dụng của Mã CV
router.patch('/:id/status', requireAuthPermission('ht_ch_cap_nhat'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { trangThai } = req.body;
    const nextStatus = trangThai === 'inactive' ? 'inactive' : 'active';
    await pool.query('UPDATE dm_cong_tac_khac SET trang_thai = ? WHERE id = ? OR ma_cong_viec = ?', [nextStatus, id, id]);
    return res.json({ success: true, trangThai: nextStatus });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: 'Lỗi cập nhật trạng thái', error: error.message });
  }
});

// 5. Xóa Mã CV khỏi danh mục dùng chung
router.delete('/:id', requireAuthPermission('ht_ch_cap_nhat'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM dm_cong_tac_khac WHERE id = ? OR ma_cong_viec = ?', [id, id]);
    return res.json({ success: true, message: 'Đã xóa Mã CV khỏi MySQL!' });
  } catch (error: any) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({
        success: false,
        message: 'Mã CV này đang được sử dụng trong bảng thanh toán. Vui lòng chuyển sang trạng thái Tạm khóa thay vì xóa.',
      });
    }
    return res.status(500).json({ success: false, message: 'Lỗi xóa Mã CV', error: error.message });
  }
});

// 6. Khôi phục toàn bộ 26 Mã CV chuẩn dùng chung (từ bộ 34 mục 04/TTGG)
router.post('/reset', requireAuthPermission('ht_ch_cap_nhat'), async (_req: Request, res: Response) => {
  try {
    for (const item of INITIAL_JOB_DUTIES) {
      const deptName = UNIT_LABEL_MAP[item.donViQuanLy] || 'Khoa chuyên môn';
      const dbGroup = item.nhomCongTacDb || inferDbGroup(item.nhomCV, item.donViQuanLy);
      await pool.query(
        `INSERT INTO dm_cong_tac_khac
         (stt_hien_thi, ma_cong_viec, ma_hien_thi, ten_cong_viec, nhom_cong_tac, nhom_hien_thi, don_vi_tinh, dinh_muc_gio_qc, kieu_tinh, don_vi_quan_ly, phong_ban_phu_trach, trang_thai, ghi_chu)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           stt_hien_thi = VALUES(stt_hien_thi),
           ma_hien_thi = VALUES(ma_hien_thi),
           ten_cong_viec = VALUES(ten_cong_viec),
           nhom_cong_tac = VALUES(nhom_cong_tac),
           nhom_hien_thi = VALUES(nhom_hien_thi),
           don_vi_tinh = VALUES(don_vi_tinh),
           dinh_muc_gio_qc = VALUES(dinh_muc_gio_qc),
           kieu_tinh = VALUES(kieu_tinh),
           don_vi_quan_ly = VALUES(don_vi_quan_ly),
           phong_ban_phu_trach = VALUES(phong_ban_phu_trach),
           trang_thai = VALUES(trang_thai),
           ghi_chu = VALUES(ghi_chu)`,
        [
          item.stt,
          item.maCV,
          item.displayCode || item.maCV,
          item.tenCV,
          dbGroup,
          item.nhomCV,
          item.dieuKien,
          item.heSoQuyDoi,
          item.kieuTinh || 'STANDARD',
          item.donViQuanLy,
          deptName,
          item.trangThai,
          item.ghiChu || '',
        ]
      );
    }

    const [rows]: any = await pool.query(
      `SELECT * FROM dm_cong_tac_khac ORDER BY COALESCE(NULLIF(stt_hien_thi, 0), 9999) ASC, id ASC`
    );
    return res.json({
      success: true,
      message: 'Đã khôi phục toàn bộ Danh mục Mã CV dùng chung (34 mục 04/TTGG) vào MySQL!',
      data: rows.map(mapDbRowToItem),
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: 'Lỗi khôi phục danh mục', error: error.message });
  }
});

export default router;
