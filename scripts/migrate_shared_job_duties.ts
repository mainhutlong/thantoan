import { pool } from '../server/db.js';
import { INITIAL_JOB_DUTIES } from '../src/data/jobDutyCatalog.js';

const UNIT_LABEL_MAP: Record<string, string> = {
  khoa: 'Khoa chuyên môn',
  khao_thi: 'Trung tâm Khảo thí',
  tuyen_sinh: 'Phòng Tuyển sinh & TT',
  ctsv: 'Phòng CTCT - QLSV / Khoa',
  phong_thi_nghiem: 'Phòng Thí nghiệm',
  dbcl: 'Ban ĐBCL',
  khac: 'Đơn vị khác',
};

async function migrateSharedJobDuties() {
  const conn = await pool.getConnection();
  try {
    console.log('=== BẮT ĐẦU NÂNG CẤP & ĐỒNG BỘ DANH MỤC MÃ CV DÙNG CHUNG TRÊN MYSQL ===');

    // 1. Nâng cấp cấu trúc bảng dm_cong_tac_khac (hỗ trợ 4 số thập phân cho 0.0625 và metadata đầy đủ)
    await conn.query(`
      ALTER TABLE dm_cong_tac_khac
      MODIFY COLUMN dinh_muc_gio_qc decimal(10,4) NOT NULL DEFAULT 1.0000
    `);

    const [cols]: any = await conn.query('SHOW COLUMNS FROM dm_cong_tac_khac');
    const colNames = new Set(cols.map((c: any) => c.Field));

    const alterParts: string[] = [];
    if (!colNames.has('stt_hien_thi')) {
      alterParts.push(`ADD COLUMN stt_hien_thi int(11) NOT NULL DEFAULT 0 AFTER id`);
    }
    if (!colNames.has('ma_hien_thi')) {
      alterParts.push(`ADD COLUMN ma_hien_thi varchar(50) DEFAULT NULL AFTER ma_cong_viec`);
    }
    if (!colNames.has('nhom_hien_thi')) {
      alterParts.push(`ADD COLUMN nhom_hien_thi varchar(150) DEFAULT NULL AFTER nhom_cong_tac`);
    }
    if (!colNames.has('kieu_tinh')) {
      alterParts.push(
        `ADD COLUMN kieu_tinh enum('STANDARD','CREDIT_MULTIPLIER','CVHT_FORMULA') NOT NULL DEFAULT 'STANDARD' AFTER dinh_muc_gio_qc`
      );
    }
    if (!colNames.has('don_vi_quan_ly')) {
      alterParts.push(`ADD COLUMN don_vi_quan_ly varchar(50) NOT NULL DEFAULT 'khoa' AFTER kieu_tinh`);
    }
    if (!colNames.has('trang_thai')) {
      alterParts.push(`ADD COLUMN trang_thai enum('active','inactive') NOT NULL DEFAULT 'active' AFTER phong_ban_phu_trach`);
    }
    if (!colNames.has('updated_at')) {
      alterParts.push(
        `ADD COLUMN updated_at timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()`
      );
    }

    if (alterParts.length > 0) {
      await conn.query(`ALTER TABLE dm_cong_tac_khac ${alterParts.join(', ')}`);
      console.log('✓ Đã bổ sung cột mở rộng vào dm_cong_tac_khac:', alterParts.length, 'cột');
    }

    await conn.query(
      `ALTER TABLE dm_cong_tac_khac COMMENT = 'Danh mục Mã công việc dùng chung (26 mã phủ 34 hàng 04/TTGG)'`
    );

    // 2. Upsert toàn bộ 26 Mã CV chuẩn từ bộ 34 mục 04/TTGG
    for (const item of INITIAL_JOB_DUTIES) {
      const deptLabel = UNIT_LABEL_MAP[item.donViQuanLy] || 'Khoa chuyên môn';
      await conn.query(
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
          item.nhomCongTacDb || 'DO_AN_KLTN',
          item.nhomCV,
          item.dieuKien,
          item.heSoQuyDoi,
          item.kieuTinh || 'STANDARD',
          item.donViQuanLy,
          deptLabel,
          item.trangThai,
          item.ghiChu || '',
        ]
      );
    }
    console.log(`✓ Đã nạp/cập nhật ${INITIAL_JOB_DUTIES.length} Mã CV dùng chung chuẩn 04/TTGG.`);

    // 3. Chuyển các bản ghi mẫu cũ đang tham chiếu mã cũ (nếu có) về mã chuẩn mới trước khi dọn mã mẫu cũ
    await conn.query(`
      UPDATE thanh_toan_cong_tac_khac
      SET ma_cong_viec = CASE ma_cong_viec
        WHEN 'KT_COI_THI_CQ' THEN 'CTHK'
        WHEN 'KT_CHAM_THI_TL' THEN 'CBHK'
        WHEN 'KT_RA_DE_TL' THEN 'RDTL'
        WHEN 'KT_RA_DE_TN' THEN 'RDTN'
        WHEN 'TS_TU_VAN_TRUONG' THEN 'CTTS'
        WHEN 'TS_TRUC_ONLINE' THEN 'CTTS'
        WHEN 'CVHT_QUAN_LY_LOP' THEN 'CVHT'
        WHEN 'DA_HUONG_DAN_KLTN' THEN 'HDDA'
        WHEN 'DA_CHAM_HOI_DONG_KLTN' THEN 'CTHD'
        WHEN 'KN_TRUC_PHONG_THI_NGHIEM' THEN 'QPTN'
        ELSE ma_cong_viec
      END
      WHERE ma_cong_viec IN (
        'KT_COI_THI_CQ','KT_CHAM_THI_TL','KT_RA_DE_TL','KT_RA_DE_TN',
        'TS_TU_VAN_TRUONG','TS_TRUC_ONLINE','CVHT_QUAN_LY_LOP',
        'DA_HUONG_DAN_KLTN','DA_CHAM_HOI_DONG_KLTN','KN_TRUC_PHONG_THI_NGHIEM'
      )
    `);

    const validCodes = INITIAL_JOB_DUTIES.map((d) => d.maCV);
    const [referencedRows]: any = await conn.query('SELECT DISTINCT ma_cong_viec FROM thanh_toan_cong_tac_khac');
    const referencedSet = new Set(referencedRows.map((r: any) => r.ma_cong_viec));

    const [allDbRows]: any = await conn.query('SELECT ma_cong_viec FROM dm_cong_tac_khac');
    for (const r of allDbRows) {
      if (!validCodes.includes(r.ma_cong_viec) && !referencedSet.has(r.ma_cong_viec)) {
        await conn.query('DELETE FROM dm_cong_tac_khac WHERE ma_cong_viec = ?', [r.ma_cong_viec]);
      }
    }

    const [finalRows]: any = await conn.query(
      'SELECT stt_hien_thi, ma_cong_viec, ma_hien_thi, ten_cong_viec, dinh_muc_gio_qc, kieu_tinh, don_vi_quan_ly FROM dm_cong_tac_khac ORDER BY stt_hien_thi ASC, id ASC'
    );
    console.log('\n--- DANH MỤC MÃ CV DÙNG CHUNG HIỆN TẠI TRONG MYSQL ---');
    console.table(finalRows);
  } finally {
    conn.release();
    await pool.end();
  }
}

migrateSharedJobDuties().catch((err) => {
  console.error('Lỗi migration dm_cong_tac_khac:', err);
  process.exit(1);
});
