import { pool } from '../server/db.js';

async function migrateOtherDutiesTable() {
  const conn = await pool.getConnection();
  try {
    console.log('Bắt đầu nâng cấp & làm trống bảng thanh_toan_cong_tac_khac...');

    await conn.query(`
      ALTER TABLE thanh_toan_cong_tac_khac
        MODIFY COLUMN so_luong decimal(10,2) NOT NULL DEFAULT 1.00,
        MODIFY COLUMN gio_quy_chuan decimal(10,4) NOT NULL DEFAULT 0.0000
    `);

    const columnsToAdd: Array<{ name: string; def: string }> = [
      { name: 'phong_ban_quan_ly', def: "varchar(50) NULL DEFAULT 'cong_tac_khac' AFTER ma_cong_viec" },
      { name: 'so_tin_chi', def: 'decimal(6,2) NULL DEFAULT 0.00 AFTER so_luong' },
      { name: 'lop_cvht', def: 'varchar(100) NULL AFTER don_vi_tinh' },
      { name: 'xep_loai_cvht', def: 'varchar(30) NULL AFTER lop_cvht' },
      { name: 'so_sinh_vien', def: 'int(11) NULL DEFAULT 0 AFTER xep_loai_cvht' },
      { name: 'so_hoc_ky_cvht', def: 'int(11) NULL DEFAULT 1 AFTER so_sinh_vien' },
      { name: 'dia_ban_tuyen_sinh', def: 'varchar(255) NULL AFTER so_hoc_ky_cvht' },
      { name: 'dot_thanh_toan', def: "varchar(150) NULL DEFAULT 'Học kỳ 1 2026-2027' AFTER thanh_tien" },
    ];

    for (const col of columnsToAdd) {
      const [exists]: any = await conn.query(
        `SELECT COUNT(*) AS cnt
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'thanh_toan_cong_tac_khac'
           AND COLUMN_NAME = ?`,
        [col.name]
      );
      if (Number(exists[0]?.cnt) === 0) {
        await conn.query(`ALTER TABLE thanh_toan_cong_tac_khac ADD COLUMN ${col.name} ${col.def}`);
        console.log(`Đã thêm cột: ${col.name}`);
      }
    }

    await conn.query('TRUNCATE TABLE thanh_toan_cong_tac_khac');
    await conn.query("DELETE FROM lich_su_import_file WHERE phan_he = 'CONG_TAC_KHAC'");

    const [cnt]: any = await conn.query('SELECT COUNT(*) AS total FROM thanh_toan_cong_tac_khac');
    console.log('Hoàn tất! Số dòng hiện tại trong thanh_toan_cong_tac_khac =', cnt[0]?.total);
  } finally {
    conn.release();
    await pool.end();
  }
}

migrateOtherDutiesTable().catch((err) => {
  console.error('Lỗi migrate thanh_toan_cong_tac_khac:', err);
  process.exit(1);
});
