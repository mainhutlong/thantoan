import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

const EXAM_CODES = ['RDTL', 'RDTN', 'CTHK', 'CTHK_SDH', 'CBHK'];
const ADMISSION_CODES = ['CTTS'];
const ADVISOR_CODES = ['CVHT'];

let explanationColumnsReady: boolean | null = null;
async function ensureExplanationColumns(connOrPool: any): Promise<boolean> {
  if (explanationColumnsReady !== null) return explanationColumnsReady;
  try {
    const [cols]: any = await connOrPool.query(
      "SHOW COLUMNS FROM thanh_toan_cong_tac_khac LIKE 'dien_giai_1'"
    );
    if (Array.isArray(cols) && cols.length > 0) {
      explanationColumnsReady = true;
      return true;
    }
    await connOrPool.query(
      `ALTER TABLE thanh_toan_cong_tac_khac
       ADD COLUMN dien_giai_1 VARCHAR(500) DEFAULT NULL AFTER dia_ban_tuyen_sinh,
       ADD COLUMN dien_giai_2 VARCHAR(500) DEFAULT NULL AFTER dien_giai_1,
       ADD COLUMN dien_giai_3 VARCHAR(500) DEFAULT NULL AFTER dien_giai_2`
    );
    explanationColumnsReady = true;
    return true;
  } catch (err: any) {
    console.warn('Không thể tự bổ sung cột dien_giai_1..3:', err?.message || err);
    explanationColumnsReady = false;
    return false;
  }
}

let uploadLogColumnsReady: boolean | null = null;
async function ensureUploadLogColumns(connOrPool: any): Promise<boolean> {
  if (uploadLogColumnsReady !== null) return uploadLogColumnsReady;
  try {
    const [cols]: any = await connOrPool.query(
      "SHOW COLUMNS FROM lich_su_import_file LIKE 'chi_tiet_json'"
    );
    if (Array.isArray(cols) && cols.length > 0) {
      uploadLogColumnsReady = true;
      return true;
    }
    await connOrPool.query(
      `ALTER TABLE lich_su_import_file
       ADD COLUMN ma_cong_viec VARCHAR(100) DEFAULT NULL AFTER phan_he,
       ADD COLUMN chi_tiet_json LONGTEXT DEFAULT NULL AFTER ghi_chu`
    );
    uploadLogColumnsReady = true;
    return true;
  } catch (err: any) {
    console.warn('Không thể tự bổ sung cột ma_cong_viec/chi_tiet_json:', err?.message || err);
    uploadLogColumnsReady = false;
    return false;
  }
}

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
              d.don_vi_quan_ly AS dm_don_vi_quan_ly,
              imp.ten_file_goc AS import_file_name,
              imp.thoi_gian_import AS import_time,
              imp_u.email AS importer_email,
              imp_u.ho_ten AS importer_name
       FROM thanh_toan_cong_tac_khac t
       LEFT JOIN dot_thanh_toan dt ON t.dot_id = dt.id
       LEFT JOIN dm_cong_tac_khac d ON t.ma_cong_viec = d.ma_cong_viec
       LEFT JOIN lich_su_import_file imp ON t.import_id = imp.id
       LEFT JOIN nguoi_dung imp_u ON imp.nguoi_import_id = imp_u.id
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
 * GET /api/other-duties/upload-logs
 * Lấy nhật ký upload file Excel phân hệ Công tác khác (kèm chi tiết nội dung upload)
 */
router.get('/upload-logs', async (req, res) => {
  try {
    const targetMaCV = String(req.query.maCV || '').trim().toUpperCase();
    const hasLogCols = await ensureUploadLogColumns(pool);

    const [logs]: any = await pool.query(
      `SELECT imp.*,
              u.ma_nhan_su AS importer_code,
              u.ho_ten AS importer_name,
              u.email AS importer_email,
              dv.ten_don_vi AS importer_unit
       FROM lich_su_import_file imp
       LEFT JOIN nguoi_dung u ON imp.nguoi_import_id = u.id
       LEFT JOIN don_vi dv ON COALESCE(imp.don_vi_id, u.don_vi_id) = dv.id
       WHERE imp.phan_he = 'CONG_TAC_KHAC'
       ORDER BY imp.thoi_gian_import DESC, imp.id DESC
       LIMIT 200`
    );

    const [activeRows]: any = await pool.query(
      `SELECT import_id, COUNT(*) AS cnt
       FROM thanh_toan_cong_tac_khac
       WHERE import_id IS NOT NULL
       GROUP BY import_id`
    );
    const activeCountMap = new Map<number, number>(
      (activeRows || []).map((r: any) => [Number(r.import_id), Number(r.cnt) || 0])
    );

    const result: any[] = [];
    for (const log of logs || []) {
      let chiTiet: any[] = [];
      if (hasLogCols && log.chi_tiet_json) {
        try {
          const parsed = JSON.parse(log.chi_tiet_json);
          if (Array.isArray(parsed)) chiTiet = parsed;
        } catch {}
      }

      if (chiTiet.length === 0) {
        const [detailRows]: any = await pool.query(
          `SELECT stt_file, ma_giang_vien, ho_ten, don_vi, ma_cong_viec, noi_dung_cong_tac,
                  so_luong, so_tin_chi, lop_cvht, xep_loai_cvht, so_hoc_ky_cvht,
                  gio_quy_chuan, ghi_chu
           FROM thanh_toan_cong_tac_khac
           WHERE import_id = ?
           ORDER BY stt_file ASC, id ASC
           LIMIT 300`,
          [log.id]
        );
        chiTiet = (detailRows || []).map((d: any) => ({
          maGV: d.ma_giang_vien || '',
          hoTen: d.ho_ten || '',
          donVi: d.don_vi || '',
          maCV: d.ma_cong_viec || '',
          tenCV: d.noi_dung_cong_tac || '',
          soLuong: Number(d.so_luong ?? 0) || 0,
          soTinChi: Number(d.so_tin_chi ?? 0) || 0,
          lopCVHT: d.lop_cvht || undefined,
          xepLoaiCVHT: d.xep_loai_cvht || undefined,
          soHocKyCVHT: Number(d.so_hoc_ky_cvht ?? 1) || 1,
          tongTietQC: Number(d.gio_quy_chuan ?? 0) || 0,
          ghiChu: d.ghi_chu || '',
        }));
      }

      const rawCodes = String((hasLogCols ? log.ma_cong_viec : '') || '')
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);
      const detailCodes = Array.from(
        new Set(chiTiet.map((d) => String(d.maCV || '').trim().toUpperCase()).filter(Boolean))
      );
      const allCodes = rawCodes.length > 0 ? rawCodes : detailCodes;

      if (targetMaCV && !allCodes.includes(targetMaCV)) {
        continue;
      }

      const activeCount = activeCountMap.get(Number(log.id)) || 0;
      const isDeleted = String(log.ghi_chu || '').includes('[Đã xóa dữ liệu');

      result.push({
        id: Number(log.id),
        maCV: allCodes.join(', ') || targetMaCV || '—',
        maGV: log.importer_code || '—',
        hoTen: log.importer_name || 'Hệ thống',
        email: log.importer_email || '',
        donVi: log.importer_unit || '',
        tenFile: log.ten_file_goc || 'Import_Cong_Tac_Khac.xlsx',
        soDong: Number(log.so_dong_hop_le) || chiTiet.length || 0,
        activeCount,
        isDeleted,
        tongGioQC: Number(log.tong_gio_qc) || 0,
        noiDung:
          log.ghi_chu ||
          `Upload file ${log.ten_file_goc || ''} (${Number(log.so_dong_hop_le) || chiTiet.length} dòng)`,
        thoiGian: log.thoi_gian_import,
        chiTiet,
      });
    }

    res.json({ success: true, data: result });
  } catch (err: any) {
    console.error('Lỗi truy vấn nhật ký upload:', err);
    res.status(500).json({ success: false, message: 'Lỗi truy vấn nhật ký upload', error: err.message });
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
      importer_ma_gv,
    } = req.body || {};

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, message: 'Không có bản ghi hợp lệ để lưu vào MySQL!' });
    }

    await conn.beginTransaction();

    const hasExplanationCols = await ensureExplanationColumns(conn);
    const hasUploadLogCols = await ensureUploadLogColumns(conn);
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

    // Chuẩn hóa trước dữ liệu để vừa lưu nhật ký snapshot vừa insert bảng thanh_toan_cong_tac_khac
    const preparedRows = records.map((r: any, i: number) => {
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
      const soLuong = Number(r.soLuong ?? r.soNgayCongTac ?? 0) || 0;
      const soTinChi = isCourseProject ? Number(r.soTinChi) || 0 : 0;
      const donViTinh = String(r.donViTinh || dm?.don_vi_tinh || 'Lần').slice(0, 50);
      const lopCvht = r.lopCVHT ? String(r.lopCVHT).slice(0, 100) : null;
      const xepLoaiCvht = r.xepLoaiCVHT ? String(r.xepLoaiCVHT).slice(0, 30) : null;
      const soSinhVien = Number(r.soSinhVien) || 0;
      const soHocKyCvht = Number(r.soHocKyCVHT) || 1;
      const diaBanTS = r.diaBanTuyenSinh ? String(r.diaBanTuyenSinh).slice(0, 255) : null;
      const dienGiai1 = r.dienGiai1 ? String(r.dienGiai1).slice(0, 500) : null;
      const dienGiai2 = r.dienGiai2 ? String(r.dienGiai2).slice(0, 500) : null;
      const dienGiai3 = r.dienGiai3 ? String(r.dienGiai3).slice(0, 500) : null;
      const gioQC = Number(r.tongTietQC ?? r.tongSoGioTheoCV ?? r.soGioThucGiang) || 0;
      const donGia = Number(r.donGiaTiet) || 150000;
      const thanhTien = Number(r.tongTienThuLao) || Math.round(gioQC * donGia);
      const dotThanhToan = String(r.dotThanhToan || 'Học kỳ 1 2026-2027').slice(0, 150);
      const ghiChu = r.ghiChu || r.ghiChuThongTin || null;

      return {
        maCV, phongBan, sttFile, maGV, hoTen, hocVi, donVi, noiDung,
        soLuong, soTinChi, donViTinh, lopCvht, xepLoaiCvht, soSinhVien,
        soHocKyCvht, diaBanTS, dienGiai1, dienGiai2, dienGiai3,
        gioQC, donGia, thanhTien, dotThanhToan, ghiChu,
      };
    });

    const uniqueDutyCodes = Array.from(
      new Set([
        ...(target_ma_cv ? [String(target_ma_cv).trim().toUpperCase()] : []),
        ...preparedRows.map((p) => p.maCV),
      ].filter(Boolean))
    );

    const detailSnapshot = preparedRows.map((p) => ({
      maGV: p.maGV,
      hoTen: p.hoTen,
      donVi: p.donVi,
      maCV: p.maCV,
      tenCV: p.noiDung,
      soLuong: p.soLuong,
      soTinChi: p.soTinChi,
      lopCVHT: p.lopCvht || undefined,
      xepLoaiCVHT: p.xepLoaiCvht || undefined,
      soHocKyCVHT: p.soHocKyCvht,
      tongTietQC: p.gioQC,
      dienGiai1: p.dienGiai1 || undefined,
      dienGiai2: p.dienGiai2 || undefined,
      dienGiai3: p.dienGiai3 || undefined,
      ghiChu: p.ghiChu || undefined,
    }));

    // Ghi lịch sử import file (nếu có tài khoản trong nguoi_dung)
    let importId: number | null = null;
    try {
      let importerRows: any[] = [];
      if (importer_email || importer_ma_gv) {
        const [byUser]: any = await conn.query(
          'SELECT id, don_vi_id FROM nguoi_dung WHERE (email = ? AND ? <> "") OR (ma_nhan_su = ? AND ? <> "") LIMIT 1',
          [importer_email || '', importer_email || '', importer_ma_gv || '', importer_ma_gv || '']
        );
        importerRows = byUser;
      }
      if (!importerRows || importerRows.length === 0) {
        const [firstUser]: any = await conn.query('SELECT id, don_vi_id FROM nguoi_dung ORDER BY id ASC LIMIT 1');
        importerRows = firstUser;
      }
      if (importerRows && importerRows.length > 0) {
        const totalHours = preparedRows.reduce((s, p) => s + p.gioQC, 0);
        const logNote = `Upload file ${String(file_name).slice(0, 120)} (${preparedRows.length} bản ghi · ${Number(totalHours.toFixed(2))} giờ QC)`;
        if (hasUploadLogCols) {
          const [impRes]: any = await conn.query(
            `INSERT INTO lich_su_import_file (dot_id, phan_he, ma_cong_viec, ten_file_goc, so_dong_hop_le, so_dong_loi, tong_gio_qc, nguoi_import_id, don_vi_id, ghi_chu, chi_tiet_json)
             VALUES (?, 'CONG_TAC_KHAC', ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
            [
              activeDotId,
              uniqueDutyCodes.join(',').slice(0, 100) || null,
              String(file_name).slice(0, 255),
              preparedRows.length,
              Number(totalHours.toFixed(2)),
              importerRows[0].id,
              importerRows[0].don_vi_id || null,
              logNote.slice(0, 255),
              JSON.stringify(detailSnapshot),
            ]
          );
          importId = Number(impRes.insertId);
        } else {
          const [impRes]: any = await conn.query(
            `INSERT INTO lich_su_import_file (dot_id, phan_he, ten_file_goc, so_dong_hop_le, so_dong_loi, tong_gio_qc, nguoi_import_id, don_vi_id, ghi_chu)
             VALUES (?, 'CONG_TAC_KHAC', ?, ?, 0, ?, ?, ?, ?)`,
            [
              activeDotId,
              String(file_name).slice(0, 255),
              preparedRows.length,
              Number(totalHours.toFixed(2)),
              importerRows[0].id,
              importerRows[0].don_vi_id || null,
              logNote.slice(0, 255),
            ]
          );
          importId = Number(impRes.insertId);
        }
      }
    } catch (impErr) {
      console.warn('Bỏ qua ghi lịch sử file import:', impErr);
    }

    let inserted = 0;
    for (const p of preparedRows) {
      const insertCols = [
        'dot_id', 'import_id', 'stt_file', 'ma_cong_viec', 'phong_ban_quan_ly',
        'ma_giang_vien', 'ho_ten', 'hoc_vi', 'don_vi', 'noi_dung_cong_tac',
        'so_luong', 'so_tin_chi', 'don_vi_tinh',
        'lop_cvht', 'xep_loai_cvht', 'so_sinh_vien', 'so_hoc_ky_cvht', 'dia_ban_tuyen_sinh',
        ...(hasExplanationCols ? ['dien_giai_1', 'dien_giai_2', 'dien_giai_3'] : []),
        'gio_quy_chuan', 'don_gia', 'thanh_tien', 'dot_thanh_toan', 'ghi_chu',
      ];
      const insertVals = [
        activeDotId, importId, p.sttFile, p.maCV, p.phongBan,
        p.maGV, p.hoTen, p.hocVi, p.donVi, p.noiDung,
        p.soLuong, p.soTinChi, p.donViTinh,
        p.lopCvht, p.xepLoaiCvht, p.soSinhVien, p.soHocKyCvht, p.diaBanTS,
        ...(hasExplanationCols ? [p.dienGiai1, p.dienGiai2, p.dienGiai3] : []),
        p.gioQC, p.donGia, p.thanhTien, p.dotThanhToan, p.ghiChu,
      ];

      await conn.query(
        `INSERT INTO thanh_toan_cong_tac_khac (${insertCols.join(', ')}) VALUES (${insertCols.map(() => '?').join(', ')})`,
        insertVals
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
 * POST /api/other-duties/delete-records
 * Xóa các bản ghi Công tác khác theo danh sách ID được chọn (bỏ qua dòng đã duyệt)
 */
router.post('/delete-records', async (req, res) => {
  try {
    const rawIds: any[] = Array.isArray(req.body?.recordIds) ? req.body.recordIds : [];
    const numericIds = Array.from(
      new Set(
        rawIds
          .map((id) => Number(String(id || '').replace(/^other-duty-/, '').trim()))
          .filter((n) => Number.isInteger(n) && n > 0)
      )
    );

    if (numericIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Không có ID bản ghi hợp lệ để xóa.' });
    }

    const placeholders = numericIds.map(() => '?').join(', ');
    const [approvedRows]: any = await pool.query(
      `SELECT COUNT(*) AS cnt FROM thanh_toan_cong_tac_khac WHERE id IN (${placeholders}) AND trang_thai_duyet = 'DA_DUYET'`,
      numericIds
    );
    const blockedApproved = Number(approvedRows?.[0]?.cnt || 0);

    const [result]: any = await pool.query(
      `DELETE FROM thanh_toan_cong_tac_khac WHERE id IN (${placeholders}) AND (trang_thai_duyet IS NULL OR trang_thai_duyet <> 'DA_DUYET')`,
      numericIds
    );
    const deleted = Number(result?.affectedRows || 0);

    res.json({
      success: true,
      deleted,
      blockedApproved,
      message:
        blockedApproved > 0
          ? `Đã xóa ${deleted} bản ghi (${blockedApproved} bản ghi đã duyệt được giữ lại).`
          : `Đã xóa ${deleted} bản ghi Công tác khác khỏi hệ thống.`,
    });
  } catch (err: any) {
    console.error('Lỗi khi xóa các dòng Công tác khác:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * DELETE /api/other-duties/import-log/:importId
 * Thu hồi/xóa toàn bộ bản ghi của 1 lượt upload theo import_id (giữ lại lịch sử nhật ký)
 */
router.delete('/import-log/:importId', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const importId = Number(req.params.importId);
    if (!Number.isInteger(importId) || importId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã lượt upload không hợp lệ.' });
    }

    await conn.beginTransaction();

    const [approvedRows]: any = await conn.query(
      `SELECT COUNT(*) AS cnt FROM thanh_toan_cong_tac_khac WHERE import_id = ? AND trang_thai_duyet = 'DA_DUYET'`,
      [importId]
    );
    const blockedApproved = Number(approvedRows?.[0]?.cnt || 0);

    const [delRes]: any = await conn.query(
      `DELETE FROM thanh_toan_cong_tac_khac WHERE import_id = ? AND (trang_thai_duyet IS NULL OR trang_thai_duyet <> 'DA_DUYET')`,
      [importId]
    );
    const deleted = Number(delRes?.affectedRows || 0);

    const deleterName = String(req.query.deleter || '').trim();
    const stamp = new Date().toLocaleString('vi-VN');
    const marker = deleterName
      ? ` [Đã xóa dữ liệu bởi ${deleterName} lúc ${stamp}]`
      : ` [Đã xóa dữ liệu lúc ${stamp}]`;

    const [logRows]: any = await conn.query(
      `SELECT ghi_chu FROM lich_su_import_file WHERE id = ? LIMIT 1`,
      [importId]
    );
    if (logRows && logRows.length > 0) {
      const currentNote = String(logRows[0].ghi_chu || '');
      if (!currentNote.includes('[Đã xóa dữ liệu')) {
        const nextNote = `${currentNote}${marker}`.slice(0, 255);
        await conn.query(`UPDATE lich_su_import_file SET ghi_chu = ? WHERE id = ?`, [nextNote, importId]);
      }
    }

    await conn.commit();
    res.json({
      success: true,
      deleted,
      blockedApproved,
      message:
        blockedApproved > 0
          ? `Đã xóa ${deleted} bản ghi thuộc lượt upload #${importId} (${blockedApproved} bản ghi đã duyệt được giữ lại).`
          : `Đã xóa ${deleted} bản ghi thuộc lượt upload #${importId}.`,
    });
  } catch (err: any) {
    await conn.rollback();
    console.error('Lỗi khi xóa lượt upload:', err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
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
