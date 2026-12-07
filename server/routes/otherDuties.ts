import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

const EXAM_CODES = ['RDTL', 'RDTN', 'CTHK', 'CTHK_SDH', 'CBHK'];
const ADMISSION_CODES = ['CTTS'];
const ADVISOR_CODES = ['CVHT'];

/**
 * Tạo điều kiện SQL lọc phạm vi theo 5 mục con của Công tác khác
 */
function buildScopeCondition(department?: string, subgroup?: string): { sql: string; isFullClear: boolean } {
  const dept = String(department || '').trim();
  const sub = String(subgroup || '').trim();

  if (dept === 'khao_thi') {
    return {
      sql: `(phong_ban_quan_ly = 'khao_thi' OR ma_cong_viec IN (${EXAM_CODES.map((c) => `'${c}'`).join(',')}))`,
      isFullClear: false,
    };
  }
  if (dept === 'tuyen_sinh') {
    return {
      sql: `(phong_ban_quan_ly = 'tuyen_sinh' OR ma_cong_viec IN (${ADMISSION_CODES.map((c) => `'${c}'`).join(',')}))`,
      isFullClear: false,
    };
  }
  if (dept === 'co_van_hoc_tap') {
    return {
      sql: `(phong_ban_quan_ly = 'co_van_hoc_tap' OR ma_cong_viec IN (${ADVISOR_CODES.map((c) => `'${c}'`).join(',')}))`,
      isFullClear: false,
    };
  }
  if (dept === 'do_an') {
    return { sql: `phong_ban_quan_ly = 'do_an'`, isFullClear: false };
  }
  if (dept === 'cong_tac_khac' && sub === 'khoa_quan_ly') {
    const excludeCodes = [...EXAM_CODES, ...ADMISSION_CODES].map((c) => `'${c}'`).join(',');
    return {
      sql: `(phong_ban_quan_ly IN ('do_an', 'co_van_hoc_tap') OR (phong_ban_quan_ly = 'cong_tac_khac' AND ma_cong_viec NOT IN (${excludeCodes})))`,
      isFullClear: false,
    };
  }

  return { sql: '1=1', isFullClear: true };
}

/**
 * Chuẩn hóa Mã công việc hợp lệ khớp khóa ngoại dm_cong_tac_khac.ma_cong_viec
 */
function resolveDutyCode(r: any, catalogMap: Map<string, any>): string {
  const direct = String(r.maCV || r.ma_cong_viec || '').trim().toUpperCase();
  if (direct && catalogMap.has(direct)) return direct;

  const dept = String(r.phongBanQuanLy || '').trim();
  const text = `${r.tenCongViec || ''} ${r.loaiHoatDong || ''} ${r.tenHocPhan || ''} ${r.nhiemVuKiemNhiem || ''}`.toLowerCase();

  if (dept === 'tuyen_sinh' && catalogMap.has('CTTS')) return 'CTTS';
  if (dept === 'co_van_hoc_tap' && catalogMap.has('CVHT')) return 'CVHT';
  if (dept === 'khao_thi') {
    if (text.includes('chấm') && catalogMap.has('CBHK')) return 'CBHK';
    if (text.includes('trắc nghiệm') && catalogMap.has('RDTN')) return 'RDTN';
    if ((text.includes('ra đề') || text.includes('tự luận')) && catalogMap.has('RDTL')) return 'RDTL';
    if ((text.includes('sau đh') || text.includes('sdh')) && catalogMap.has('CTHK_SDH')) return 'CTHK_SDH';
    if (catalogMap.has('CTHK')) return 'CTHK';
  }
  if (text.includes('đồ án môn') && catalogMap.has('DAC1')) return 'DAC1';
  if ((text.includes('khóa luận') || text.includes('hướng dẫn chấm')) && catalogMap.has('HDDA')) return 'HDDA';
  if (text.includes('phản biện') && catalogMap.has('PBDA')) return 'PBDA';
  if (text.includes('phòng thí nghiệm') && catalogMap.has('QPTN')) return 'QPTN';
  if (text.includes('dự giờ') && catalogMap.has('CTDG')) return 'CTDG';
  if (text.includes('hội giảng') && catalogMap.has('TGHG')) return 'TGHG';

  if (catalogMap.has('HDTT')) return 'HDTT';
  const firstKey = catalogMap.keys().next().value;
  return firstKey || 'HDTT';
}

async function resolveActiveDotId(conn: any, requestedDotId?: number, dotName?: string): Promise<number> {
  if (requestedDotId) {
    const [found]: any = await conn.query('SELECT id FROM dot_thanh_toan WHERE id = ? LIMIT 1', [requestedDotId]);
    if (found && found.length > 0) return Number(found[0].id);
  }
  if (dotName) {
    const cleanName = String(dotName).trim();
    if (cleanName) {
      const [byName]: any = await conn.query(
        'SELECT id FROM dot_thanh_toan WHERE LOWER(ten_dot) LIKE ? ORDER BY id ASC LIMIT 1',
        [`%${cleanName.toLowerCase()}%`]
      );
      if (byName && byName.length > 0) return Number(byName[0].id);
    }
  }
  const [rows]: any = await conn.query('SELECT id FROM dot_thanh_toan ORDER BY id ASC LIMIT 1');
  if (rows && rows.length > 0) return Number(rows[0].id);

  const [ins]: any = await conn.query(
    `INSERT INTO dot_thanh_toan (ma_dot, ten_dot, nam_hoc, hoc_ky, loai_dot, trang_thai)
     VALUES ('DOT1_2026_2027_HK1', 'Đợt 1 - Học kỳ 1 (2026 - 2027)', '2026 - 2027', 'Học kỳ 1', 'DOT_1', 'DANG_DOI_SOAT')`
  );
  return Number(ins.insertId);
}

/**
 * GET /api/other-duties/periods
 * Lấy danh sách các đợt thanh toán từ bảng dot_thanh_toan
 */
router.get('/periods', async (_req, res) => {
  try {
    const [rows]: any = await pool.query(
      `SELECT id, ma_dot, ten_dot, nam_hoc, hoc_ky, trang_thai
       FROM dot_thanh_toan
       ORDER BY id ASC`
    );
    res.json({ success: true, data: rows || [] });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Lỗi truy vấn đợt thanh toán', error: err.message });
  }
});

/**
 * GET /api/other-duties/faculties
 * Lấy danh sách các Khoa chính thức (khoi = 'KHOA') từ bảng don_vi
 */
router.get('/faculties', async (_req, res) => {
  try {
    const [rows]: any = await pool.query(
      `SELECT id, ma_don_vi, ten_don_vi
       FROM don_vi
       WHERE khoi = 'KHOA' AND trang_thai = 1
       ORDER BY id ASC`
    );
    res.json({ success: true, data: rows || [] });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Lỗi truy vấn danh sách Khoa', error: err.message });
  }
});

/**
 * GET /api/other-duties
 * Lấy toàn bộ bản ghi Công tác khác đang lưu trong MySQL (thanh_toan_cong_tac_khac JOIN dm_cong_tac_khac)
 */
router.get('/', async (req, res) => {
  try {
    const { department, subgroup } = req.query as Record<string, string | undefined>;
    const scope = buildScopeCondition(department, subgroup);

    const [rows]: any = await pool.query(
      `SELECT t.*,
              dt.hoc_ky AS dot_hoc_ky,
              dt.nam_hoc AS dot_nam_hoc,
              d.ten_cong_viec AS dm_ten_cv,
              d.nhom_hien_thi AS dm_nhom_hien_thi,
              d.nhom_cong_tac AS dm_nhom_cong_tac,
              d.don_vi_tinh AS dm_dieu_kien,
              CAST(d.dinh_muc_gio_qc AS DOUBLE) AS dm_he_so_gio,
              d.kieu_tinh AS dm_kieu_tinh,
              d.don_vi_quan_ly AS dm_don_vi_quan_ly
       FROM thanh_toan_cong_tac_khac t
       LEFT JOIN dot_thanh_toan dt ON t.dot_id = dt.id
       LEFT JOIN dm_cong_tac_khac d ON t.ma_cong_viec = d.ma_cong_viec
       WHERE ${scope.sql.replace(/\b(phong_ban_quan_ly|ma_cong_viec)\b/g, 't.$1')}
       ORDER BY t.id DESC`
    );

    res.json({
      success: true,
      total: rows.length,
      data: rows,
    });
  } catch (err: any) {
    console.error('Lỗi truy vấn Công tác khác từ MySQL:', err);
    res.status(500).json({ success: false, message: 'Lỗi truy vấn Công tác khác', error: err.message });
  }
});

/**
 * POST /api/other-duties/batch-import
 * Lưu danh sách bản ghi Công tác khác (Khảo thí, Tuyển sinh, CVHT, Khoa quản lý) vào bảng thanh_toan_cong_tac_khac
 */
router.post('/batch-import', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const {
      dot_id,
      dot_name,
      department = 'cong_tac_khac',
      subgroup = 'tong_quat',
      target_ma_cv,
      replace = false,
      records = [],
      file_name = 'Import_Cong_Tac_Khac.xlsx',
      importer_email,
    } = req.body || {};

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, message: 'Không có bản ghi hợp lệ để lưu vào MySQL!' });
    }

    await conn.beginTransaction();

    const activeDotId = await resolveActiveDotId(conn, Number(dot_id) || undefined, dot_name);

    // Nếu ở chế độ thay thế (không phải nhập bổ sung), xóa dữ liệu cũ thuộc đúng Mã CV (hoặc phạm vi) và đợt đang chọn
    if (replace) {
      const cleanTargetCode = String(target_ma_cv || '').trim().toUpperCase();
      if (cleanTargetCode) {
        await conn.query(
          `DELETE FROM thanh_toan_cong_tac_khac WHERE dot_id = ? AND ma_cong_viec = ?`,
          [activeDotId, cleanTargetCode]
        );
      } else {
        const scope = buildScopeCondition(department, subgroup);
        await conn.query(`DELETE FROM thanh_toan_cong_tac_khac WHERE dot_id = ? AND (${scope.sql})`, [activeDotId]);
      }
    }

    // Nạp danh mục Mã CV dùng chung (gồm cả kieu_tinh & don_vi_quan_ly) để đảm bảo khóa ngoại chính xác
    const [dmRows]: any = await conn.query(
      'SELECT ma_cong_viec, ten_cong_viec, don_vi_tinh, CAST(dinh_muc_gio_qc AS DOUBLE) AS he_so, kieu_tinh, don_vi_quan_ly FROM dm_cong_tac_khac'
    );
    const catalogMap = new Map<string, any>(
      (dmRows || []).map((row: any) => [String(row.ma_cong_viec).trim().toUpperCase(), row])
    );

    // Ghi lịch sử import file (nếu có tài khoản trong nguoi_dung)
    let importId: number | null = null;
    try {
      let importerRows: any[] = [];
      if (importer_email) {
        const [byEmail]: any = await conn.query('SELECT id, don_vi_id FROM nguoi_dung WHERE email = ? LIMIT 1', [importer_email]);
        importerRows = byEmail;
      }
      if (!importerRows || importerRows.length === 0) {
        const [firstUser]: any = await conn.query('SELECT id, don_vi_id FROM nguoi_dung ORDER BY id ASC LIMIT 1');
        importerRows = firstUser;
      }
      if (importerRows && importerRows.length > 0) {
        const totalHours = records.reduce((s: number, r: any) => s + (Number(r.tongTietQC ?? r.tongSoGioTheoCV) || 0), 0);
        const [impRes]: any = await conn.query(
          `INSERT INTO lich_su_import_file (dot_id, phan_he, ten_file_goc, so_dong_hop_le, so_dong_loi, tong_gio_qc, nguoi_import_id, don_vi_id, ghi_chu)
           VALUES (?, 'CONG_TAC_KHAC', ?, ?, 0, ?, ?, ?, ?)`,
          [
            activeDotId,
            String(file_name).slice(0, 255),
            records.length,
            Number(totalHours.toFixed(2)),
            importerRows[0].id,
            importerRows[0].don_vi_id || null,
            `Phân hệ: ${department}${subgroup ? ` (${subgroup})` : ''}`,
          ]
        );
        importId = Number(impRes.insertId);
      }
    } catch (impErr) {
      console.warn('Bỏ qua ghi lịch sử file import:', impErr);
    }

    let inserted = 0;
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const maCV = resolveDutyCode(r, catalogMap);
      const dm = catalogMap.get(maCV);

      const phongBan =
        maCV === 'CVHT'
          ? 'co_van_hoc_tap'
          : EXAM_CODES.includes(maCV)
          ? 'khao_thi'
          : ADMISSION_CODES.includes(maCV)
          ? 'tuyen_sinh'
          : String(r.phongBanQuanLy || department || 'cong_tac_khac').trim();
      const sttFile = Number(r.tt) || i + 1;
      const maGV = String(r.maGV || '').trim();
      const hoTen = String(r.hoTen || '').trim();
      const hocVi = String(r.hocHamHocVi || 'ThS').trim();
      const donVi = String(r.khoaBoMon || 'Trường ĐH Tây Đô').trim();
      const noiDung = String(
        r.tenCongViec || r.tenHocPhan || r.nhiemVuKiemNhiem || dm?.ten_cong_viec || 'Công tác khác'
      ).slice(0, 500);
      const isCourseProject = dm?.kieu_tinh === 'CREDIT_MULTIPLIER' || ['DAC1', 'DAC2'].includes(maCV);
      const soLuong = Number(r.soLuong ?? r.soNgayCongTac ?? 1) || 1;
      const soTinChi = isCourseProject ? Number(r.soTinChi) || 0 : 0;
      const donViTinh = String(r.donViTinh || dm?.don_vi_tinh || 'Lần').slice(0, 50);
      const lopCvht = r.lopCVHT ? String(r.lopCVHT).slice(0, 100) : null;
      const xepLoaiCvht = r.xepLoaiCVHT ? String(r.xepLoaiCVHT).slice(0, 30) : null;
      const soSinhVien = Number(r.soSinhVien) || 0;
      const soHocKyCvht = Number(r.soHocKyCVHT) || 1;
      const diaBanTS = r.diaBanTuyenSinh ? String(r.diaBanTuyenSinh).slice(0, 255) : null;
      const gioQC = Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? r.soGioThucGiang) || 0;
      const donGia = Number(r.donGiaTiet) || 150000;
      const thanhTien = Number(r.tongTienThuLao) || Math.round(gioQC * donGia);
      const dotThanhToan = String(r.dotThanhToan || 'Học kỳ 1 2026-2027').slice(0, 150);
      const ghiChu = r.ghiChu || r.ghiChuThongTin || null;

      await conn.query(
        `INSERT INTO thanh_toan_cong_tac_khac (
          dot_id, import_id, stt_file, ma_cong_viec, phong_ban_quan_ly,
          ma_giang_vien, ho_ten, hoc_vi, don_vi, noi_dung_cong_tac,
          so_luong, so_tin_chi, don_vi_tinh,
          lop_cvht, xep_loai_cvht, so_sinh_vien, so_hoc_ky_cvht, dia_ban_tuyen_sinh,
          gio_quy_chuan, don_gia, thanh_tien, dot_thanh_toan, ghi_chu
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          activeDotId,
          importId,
          sttFile,
          maCV,
          phongBan,
          maGV,
          hoTen,
          hocVi,
          donVi,
          noiDung,
          soLuong,
          soTinChi,
          donViTinh,
          lopCvht,
          xepLoaiCvht,
          soSinhVien,
          soHocKyCvht,
          diaBanTS,
          gioQC,
          donGia,
          thanhTien,
          dotThanhToan,
          ghiChu,
        ]
      );
      inserted++;
    }

    await conn.commit();

    res.status(201).json({
      success: true,
      message: `Đã lưu thành công ${inserted} bản ghi Công tác khác vào MySQL.`,
      inserted,
      importId,
    });
  } catch (err: any) {
    await conn.rollback();
    console.error('Lỗi batch-import Công tác khác:', err);
    res.status(500).json({
      success: false,
      message: 'Lỗi khi lưu dữ liệu Công tác khác vào MySQL',
      error: err.message,
    });
  } finally {
    conn.release();
  }
});

/**
 * DELETE /api/other-duties/clear
 * Xóa dữ liệu Công tác khác trong MySQL (toàn bộ hoặc theo từng mục con ?department=...&subgroup=...)
 */
router.delete('/clear', async (req, res) => {
  try {
    const { department, subgroup } = req.query as Record<string, string | undefined>;
    const scope = buildScopeCondition(department, subgroup);

    if (scope.isFullClear) {
      await pool.query('TRUNCATE TABLE thanh_toan_cong_tac_khac');
      return res.json({ success: true, message: 'Đã làm trống hoàn toàn bảng thanh_toan_cong_tac_khac trên MySQL.' });
    }

    const [result]: any = await pool.query(`DELETE FROM thanh_toan_cong_tac_khac WHERE ${scope.sql}`);
    res.json({
      success: true,
      deleted: result.affectedRows || 0,
      message: `Đã xóa ${result.affectedRows || 0} bản ghi thuộc phân hệ ${department} trên MySQL.`,
    });
  } catch (err: any) {
    console.error('Lỗi khi xóa bảng Công tác khác:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * DELETE /api/other-duties/lecturer/:maGV
 * Xóa bản ghi Công tác khác của 1 giảng viên trong MySQL
 */
router.delete('/lecturer/:maGV', async (req, res) => {
  try {
    const { maGV } = req.params;
    const { department, subgroup } = req.query as Record<string, string | undefined>;
    const scope = buildScopeCondition(department, subgroup);

    const [result]: any = await pool.query(
      `DELETE FROM thanh_toan_cong_tac_khac WHERE ma_giang_vien = ? AND (${scope.sql})`,
      [maGV]
    );
    res.json({
      success: true,
      deleted: result.affectedRows || 0,
      message: `Đã xóa ${result.affectedRows || 0} bản ghi của giảng viên ${maGV} trên MySQL.`,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
