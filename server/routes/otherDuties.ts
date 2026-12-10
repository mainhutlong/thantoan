import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { requireAuthPermission } from '../middleware/auth.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'tdu_thantoan_jwt_secret_key_2026';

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

let softDeleteColumnsReady: boolean | null = null;
async function ensureSoftDeleteColumns(connOrPool: any): Promise<boolean> {
  if (softDeleteColumnsReady !== null) return softDeleteColumnsReady;
  try {
    const [cols]: any = await connOrPool.query('SHOW COLUMNS FROM thanh_toan_cong_tac_khac');
    const colSet = new Set<string>((cols || []).map((c: any) => String(c.Field)));
    const alterStatements: string[] = [];

    if (!colSet.has('deleted_at')) {
      alterStatements.push('ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL AFTER updated_at');
    }
    if (!colSet.has('deleted_by_ma')) {
      alterStatements.push('ADD COLUMN deleted_by_ma VARCHAR(50) DEFAULT NULL AFTER deleted_at');
    }
    if (!colSet.has('deleted_by_ten')) {
      alterStatements.push('ADD COLUMN deleted_by_ten VARCHAR(150) DEFAULT NULL AFTER deleted_by_ma');
    }
    if (!colSet.has('delete_batch_id')) {
      alterStatements.push('ADD COLUMN delete_batch_id INT DEFAULT NULL AFTER deleted_by_ten');
    }

    if (alterStatements.length > 0) {
      await connOrPool.query(`ALTER TABLE thanh_toan_cong_tac_khac ${alterStatements.join(', ')}`);
    }

    // Bảo đảm có chỉ mục phục vụ truy vấn xóa mềm & lọc theo kỳ/mã công việc
    try {
      const [idxRows]: any = await connOrPool.query('SHOW INDEX FROM thanh_toan_cong_tac_khac');
      const idxSet = new Set<string>((idxRows || []).map((idx: any) => String(idx.Key_name)));
      if (!idxSet.has('idx_tt_ctk_deleted_at')) {
        await connOrPool.query('CREATE INDEX idx_tt_ctk_deleted_at ON thanh_toan_cong_tac_khac (deleted_at)');
      }
      if (!idxSet.has('idx_tt_ctk_dot_del_macv')) {
        await connOrPool.query(
          'CREATE INDEX idx_tt_ctk_dot_del_macv ON thanh_toan_cong_tac_khac (dot_id, deleted_at, ma_cong_viec)'
        );
      }
    } catch (idxErr: any) {
      console.warn('Không thể tự tạo index xóa mềm trên thanh_toan_cong_tac_khac:', idxErr?.message || idxErr);
    }

    softDeleteColumnsReady = true;
    return true;
  } catch (err: any) {
    console.warn('Không thể tự bổ sung cột xóa mềm (deleted_at):', err?.message || err);
    softDeleteColumnsReady = false;
    return false;
  }
}

let archiveTableReady: boolean | null = null;
async function ensureArchiveTable(connOrPool: any): Promise<boolean> {
  if (archiveTableReady === true) return true;
  try {
    await connOrPool.query('CREATE TABLE IF NOT EXISTS thanh_toan_cong_tac_khac_archive LIKE thanh_toan_cong_tac_khac');
    const [srcCols]: any = await connOrPool.query('SHOW COLUMNS FROM thanh_toan_cong_tac_khac');
    const [archCols]: any = await connOrPool.query('SHOW COLUMNS FROM thanh_toan_cong_tac_khac_archive');
    const archSet = new Set<string>((archCols || []).map((c: any) => String(c.Field)));
    const alters: string[] = [];
    for (const sc of srcCols || []) {
      const field = String(sc.Field);
      if (!archSet.has(field)) {
        alters.push(`ADD COLUMN \`${field}\` ${sc.Type} NULL DEFAULT NULL`);
      }
    }
    if (!archSet.has('archived_at')) {
      alters.push('ADD COLUMN archived_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
    }
    if (!archSet.has('archived_by_ma')) {
      alters.push('ADD COLUMN archived_by_ma VARCHAR(50) DEFAULT NULL');
    }
    if (!archSet.has('archived_by_ten')) {
      alters.push('ADD COLUMN archived_by_ten VARCHAR(150) DEFAULT NULL');
    }
    if (!archSet.has('archive_reason')) {
      alters.push('ADD COLUMN archive_reason VARCHAR(100) DEFAULT NULL');
    }
    if (alters.length > 0) {
      await connOrPool.query(`ALTER TABLE thanh_toan_cong_tac_khac_archive ${alters.join(', ')}`);
    }
    archiveTableReady = true;
    return true;
  } catch (err: any) {
    console.warn('Không thể khởi tạo bảng lưu trữ archive:', err?.message || err);
    archiveTableReady = false;
    return false;
  }
}

async function isDotLocked(connOrPool: any, dotId: number): Promise<boolean> {
  if (!dotId) return false;
  const [rows]: any = await connOrPool.query(
    'SELECT trang_thai FROM dot_thanh_toan WHERE id = ? LIMIT 1',
    [dotId]
  );
  const status = String(rows?.[0]?.trang_thai || '').trim().toUpperCase();
  return ['DA_KHOA', 'DA_KHOA_SO', 'KHOA', 'LOCKED', 'DA_CHI_TRA'].includes(status);
}

let uploadLogColumnsReady: boolean | null = null;
async function ensureUploadLogColumns(connOrPool: any): Promise<boolean> {
  if (uploadLogColumnsReady !== null) return uploadLogColumnsReady;
  try {
    const [cols]: any = await connOrPool.query('SHOW COLUMNS FROM lich_su_import_file');
    const colMap = new Map<string, string>(
      (cols || []).map((c: any) => [String(c.Field), String(c.Type || '').toLowerCase()])
    );
    const alterStatements: string[] = [];

    if (!colMap.has('ma_cong_viec')) {
      alterStatements.push('ADD COLUMN ma_cong_viec VARCHAR(100) DEFAULT NULL AFTER phan_he');
    }
    if (!colMap.has('loai_hanh_dong')) {
      alterStatements.push("ADD COLUMN loai_hanh_dong VARCHAR(30) DEFAULT 'UPLOAD' AFTER ma_cong_viec");
    }
    if (!colMap.has('ma_nguoi_thuc_hien')) {
      alterStatements.push('ADD COLUMN ma_nguoi_thuc_hien VARCHAR(50) DEFAULT NULL AFTER nguoi_import_id');
    }
    if (!colMap.has('ten_nguoi_thuc_hien')) {
      alterStatements.push('ADD COLUMN ten_nguoi_thuc_hien VARCHAR(150) DEFAULT NULL AFTER ma_nguoi_thuc_hien');
    }
    if (!colMap.has('email_nguoi_thuc_hien')) {
      alterStatements.push('ADD COLUMN email_nguoi_thuc_hien VARCHAR(150) DEFAULT NULL AFTER ten_nguoi_thuc_hien');
    }
    if (!colMap.has('don_vi_thuc_hien')) {
      alterStatements.push('ADD COLUMN don_vi_thuc_hien VARCHAR(150) DEFAULT NULL AFTER email_nguoi_thuc_hien');
    }
    if (!colMap.has('chi_tiet_json')) {
      alterStatements.push('ADD COLUMN chi_tiet_json LONGTEXT DEFAULT NULL AFTER ghi_chu');
    }
    if (!colMap.has('thay_doi_json')) {
      alterStatements.push('ADD COLUMN thay_doi_json LONGTEXT DEFAULT NULL AFTER chi_tiet_json');
    }
    if (!colMap.has('hoan_tac_json')) {
      alterStatements.push('ADD COLUMN hoan_tac_json LONGTEXT DEFAULT NULL AFTER thay_doi_json');
    }
    if (!colMap.has('da_hoan_tac')) {
      alterStatements.push('ADD COLUMN da_hoan_tac TINYINT(1) NOT NULL DEFAULT 0 AFTER hoan_tac_json');
    }
    if (colMap.get('ghi_chu') === 'varchar(255)') {
      alterStatements.push('MODIFY COLUMN ghi_chu VARCHAR(500) DEFAULT NULL');
    }

    if (alterStatements.length > 0) {
      await connOrPool.query(`ALTER TABLE lich_su_import_file ${alterStatements.join(', ')}`);
    }
    uploadLogColumnsReady = true;
    return true;
  } catch (err: any) {
    console.warn('Không thể tự bổ sung cột nhật ký import:', err?.message || err);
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

function computeAdvisorHoursServer(
  loaiCV: unknown,
  soSVInput: unknown,
  soHKInput: unknown
): number | null {
  const normalizedType = String(loaiCV ?? '')
    .trim()
    .toUpperCase()
    .replace(/^LOẠI\s*/i, '')
    .replace(/^LOAI\s*/i, '');

  const isTierA =
    normalizedType === 'A' ||
    normalizedType === 'A+' ||
    normalizedType.includes('XUẤT SẮC') ||
    normalizedType.includes('XUAT SAC');
  const isTierB =
    normalizedType === 'B' ||
    normalizedType.includes('TỐT') ||
    normalizedType.includes('TOT') ||
    normalizedType.includes('KHÁ') ||
    normalizedType.includes('KHA') ||
    normalizedType.includes('HOÀN THÀNH') ||
    normalizedType.includes('HOAN THANH');

  const soSV = Number(soSVInput);
  let dinhMuc = 0;
  if (!isNaN(soSV) && soSV > 0) {
    if (isTierA) {
      if (soSV <= 50) dinhMuc = 30;
      else if (soSV <= 80) dinhMuc = 35;
      else if (soSV <= 110) dinhMuc = 40;
      else dinhMuc = 45;
    } else if (isTierB) {
      if (soSV <= 50) dinhMuc = 20;
      else if (soSV <= 80) dinhMuc = 25;
      else if (soSV <= 110) dinhMuc = 30;
      else dinhMuc = 35;
    }
  }

  const soHK = Number(soHKInput);
  if (dinhMuc > 0 && !isNaN(soHK) && soHK > 0) {
    return Number(((dinhMuc * soHK) / 3).toFixed(2));
  }
  return null;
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

function normalizePeriodToken(val: unknown): string {
  return String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

async function resolveActiveDotId(conn: any, requestedDotId?: number, dotName?: string): Promise<number> {
  if (requestedDotId) {
    const [found]: any = await conn.query('SELECT id FROM dot_thanh_toan WHERE id = ? LIMIT 1', [requestedDotId]);
    if (found && found.length > 0) return Number(found[0].id);
  }
  const [allPeriods]: any = await conn.query(
    'SELECT id, ten_dot, nam_hoc, hoc_ky, trang_thai FROM dot_thanh_toan ORDER BY id ASC'
  );
  if (dotName && Array.isArray(allPeriods) && allPeriods.length > 0) {
    const normQuery = normalizePeriodToken(dotName);
    if (normQuery) {
      const matched = allPeriods.find((p: any) => {
        const normName = normalizePeriodToken(p.ten_dot);
        const normCombo = normalizePeriodToken(`${p.hoc_ky || ''}${p.nam_hoc || ''}`);
        const normReverse = normalizePeriodToken(`${p.nam_hoc || ''}${p.hoc_ky || ''}`);
        return (
          normName.includes(normQuery) ||
          normQuery.includes(normName) ||
          (normCombo && (normQuery.includes(normCombo) || normCombo.includes(normQuery))) ||
          (normReverse && (normQuery.includes(normReverse) || normReverse.includes(normQuery)))
        );
      });
      if (matched) return Number(matched.id);
    }
  }
  if (Array.isArray(allPeriods) && allPeriods.length > 0) return Number(allPeriods[0].id);

  const [ins]: any = await conn.query(
    `INSERT INTO dot_thanh_toan (ma_dot, ten_dot, nam_hoc, hoc_ky, loai_dot, trang_thai)
     VALUES ('DOT1_2026_2027_HK1', 'Đợt 1 - Học kỳ 1 (2026 - 2027)', '2026 - 2027', 'Học kỳ 1', 'DOT_1', 'DANG_DOI_SOAT')`
  );
  return Number(ins.insertId);
}

interface ChangeFieldDiff {
  label: string;
  before: string;
  after: string;
}

interface LogChangeEntry {
  action: 'added' | 'updated' | 'deleted';
  maGV: string;
  hoTen: string;
  donVi?: string;
  maCV: string;
  fields: ChangeFieldDiff[];
}

interface ComparableDutyRow {
  maGV: string;
  hoTen: string;
  donVi: string;
  maCV: string;
  noiDung: string;
  soLuong: number;
  soTinChi: number;
  lopCvht: string;
  xepLoaiCvht: string;
  soSinhVien: number;
  soHocKyCvht: number;
  diaBanTS: string;
  dienGiai1: string;
  dienGiai2: string;
  dienGiai3: string;
  gioQC: number;
  ghiChu: string;
}

function dbRowToComparable(row: any): ComparableDutyRow {
  return {
    maGV: String(row.ma_giang_vien || '').trim(),
    hoTen: String(row.ho_ten || '').trim(),
    donVi: String(row.don_vi || '').trim(),
    maCV: String(row.ma_cong_viec || '').trim().toUpperCase(),
    noiDung: String(row.noi_dung_cong_tac || '').trim(),
    soLuong: Number(row.so_luong ?? 0) || 0,
    soTinChi: Number(row.so_tin_chi ?? 0) || 0,
    lopCvht: String(row.lop_cvht || '').trim(),
    xepLoaiCvht: String(row.xep_loai_cvht || '').trim(),
    soSinhVien: Number(row.so_sinh_vien ?? 0) || 0,
    soHocKyCvht: Number(row.so_hoc_ky_cvht ?? 1) || 1,
    diaBanTS: String(row.dia_ban_tuyen_sinh || '').trim(),
    dienGiai1: String(row.dien_giai_1 || '').trim(),
    dienGiai2: String(row.dien_giai_2 || '').trim(),
    dienGiai3: String(row.dien_giai_3 || '').trim(),
    gioQC: Number(row.gio_quy_chuan ?? 0) || 0,
    ghiChu: String(row.ghi_chu || '').trim(),
  };
}

function dbRowToDetailSnapshot(d: any) {
  return {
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
    dotThanhToan: d.dot_thanh_toan || undefined,
    dienGiai1: d.dien_giai_1 || undefined,
    dienGiai2: d.dien_giai_2 || undefined,
    dienGiai3: d.dien_giai_3 || undefined,
    ghiChu: d.ghi_chu || undefined,
  };
}

function fmtNumDiff(v: number): string {
  return Number(Number(v || 0).toFixed(2)).toString();
}

function fmtTextDiff(v: string): string {
  return v.trim() || '—';
}

function diffComparableRows(before: ComparableDutyRow, after: ComparableDutyRow): ChangeFieldDiff[] {
  const diffs: ChangeFieldDiff[] = [];
  const isCvht = after.maCV === 'CVHT' || before.maCV === 'CVHT';

  if (before.noiDung !== after.noiDung) {
    diffs.push({ label: 'Nội dung CV', before: fmtTextDiff(before.noiDung), after: fmtTextDiff(after.noiDung) });
  }
  if (isCvht) {
    if (before.lopCvht !== after.lopCvht) {
      diffs.push({ label: 'Lớp CVHT', before: fmtTextDiff(before.lopCvht), after: fmtTextDiff(after.lopCvht) });
    }
    if (before.xepLoaiCvht !== after.xepLoaiCvht) {
      diffs.push({ label: 'Xếp loại CVHT', before: fmtTextDiff(before.xepLoaiCvht), after: fmtTextDiff(after.xepLoaiCvht) });
    }
    const beforeSv = before.soSinhVien || before.soLuong;
    const afterSv = after.soSinhVien || after.soLuong;
    if (Math.abs(beforeSv - afterSv) > 0.001) {
      diffs.push({ label: 'Sĩ số SV', before: fmtNumDiff(beforeSv), after: fmtNumDiff(afterSv) });
    }
    if (before.soHocKyCvht !== after.soHocKyCvht) {
      diffs.push({ label: 'Số học kỳ', before: String(before.soHocKyCvht), after: String(after.soHocKyCvht) });
    }
  } else {
    if (Math.abs(before.soLuong - after.soLuong) > 0.001) {
      diffs.push({ label: 'Số lượng', before: fmtNumDiff(before.soLuong), after: fmtNumDiff(after.soLuong) });
    }
    if (Math.abs(before.soTinChi - after.soTinChi) > 0.001) {
      diffs.push({ label: 'Số tín chỉ', before: fmtNumDiff(before.soTinChi), after: fmtNumDiff(after.soTinChi) });
    }
  }
  if (before.diaBanTS !== after.diaBanTS) {
    diffs.push({ label: 'Địa bàn TS', before: fmtTextDiff(before.diaBanTS), after: fmtTextDiff(after.diaBanTS) });
  }
  if (before.dienGiai1 !== after.dienGiai1) {
    diffs.push({ label: 'Diễn giải 1', before: fmtTextDiff(before.dienGiai1), after: fmtTextDiff(after.dienGiai1) });
  }
  if (before.dienGiai2 !== after.dienGiai2) {
    diffs.push({ label: 'Diễn giải 2', before: fmtTextDiff(before.dienGiai2), after: fmtTextDiff(after.dienGiai2) });
  }
  if (before.dienGiai3 !== after.dienGiai3) {
    diffs.push({ label: 'Diễn giải 3', before: fmtTextDiff(before.dienGiai3), after: fmtTextDiff(after.dienGiai3) });
  }
  if (Math.abs(before.gioQC - after.gioQC) > 0.009) {
    diffs.push({ label: 'Giờ QC', before: fmtNumDiff(before.gioQC), after: fmtNumDiff(after.gioQC) });
  }
  if (before.ghiChu !== after.ghiChu) {
    diffs.push({ label: 'Ghi chú', before: fmtTextDiff(before.ghiChu), after: fmtTextDiff(after.ghiChu) });
  }

  return diffs;
}

function buildRowKey(r: ComparableDutyRow, occIdx: number): string {
  return [
    r.maGV.toUpperCase(),
    r.maCV.toUpperCase(),
    r.donVi.toLowerCase(),
    r.lopCvht.toUpperCase(),
    String(occIdx),
  ].join('|');
}

function computeBatchChanges(
  previousRows: ComparableDutyRow[],
  nextRows: ComparableDutyRow[]
): {
  changes: LogChangeEntry[];
  addedCount: number;
  updatedCount: number;
  deletedCount: number;
} {
  const prevOcc = new Map<string, number>();
  const prevMap = new Map<string, ComparableDutyRow>();
  for (const r of previousRows) {
    const baseKey = [r.maGV.toUpperCase(), r.maCV.toUpperCase(), r.donVi.toLowerCase(), r.lopCvht.toUpperCase()].join('|');
    const occ = prevOcc.get(baseKey) || 0;
    prevOcc.set(baseKey, occ + 1);
    prevMap.set(buildRowKey(r, occ), r);
  }

  const nextOcc = new Map<string, number>();
  const matchedPrevKeys = new Set<string>();
  const changes: LogChangeEntry[] = [];
  let addedCount = 0;
  let updatedCount = 0;
  let deletedCount = 0;

  for (const r of nextRows) {
    const baseKey = [r.maGV.toUpperCase(), r.maCV.toUpperCase(), r.donVi.toLowerCase(), r.lopCvht.toUpperCase()].join('|');
    const occ = nextOcc.get(baseKey) || 0;
    nextOcc.set(baseKey, occ + 1);
    const fullKey = buildRowKey(r, occ);
    const prev = prevMap.get(fullKey);

    if (!prev) {
      addedCount++;
      changes.push({
        action: 'added',
        maGV: r.maGV,
        hoTen: r.hoTen,
        donVi: r.donVi,
        maCV: r.maCV,
        fields: [
          {
            label: r.maCV === 'CVHT' ? 'Sĩ số / Lớp' : 'Số lượng',
            before: '—',
            after: r.maCV === 'CVHT' ? `${r.lopCvht || '—'} (${fmtNumDiff(r.soSinhVien || r.soLuong)} SV)` : fmtNumDiff(r.soLuong),
          },
          { label: 'Giờ QC', before: '—', after: fmtNumDiff(r.gioQC) },
          ...(r.ghiChu ? [{ label: 'Ghi chú', before: '—', after: r.ghiChu }] : []),
        ],
      });
    } else {
      matchedPrevKeys.add(fullKey);
      const fieldDiffs = diffComparableRows(prev, r);
      if (fieldDiffs.length > 0) {
        updatedCount++;
        changes.push({
          action: 'updated',
          maGV: r.maGV,
          hoTen: r.hoTen,
          donVi: r.donVi,
          maCV: r.maCV,
          fields: fieldDiffs,
        });
      }
    }
  }

  for (const [k, prev] of prevMap.entries()) {
    if (!matchedPrevKeys.has(k)) {
      deletedCount++;
      changes.push({
        action: 'deleted',
        maGV: prev.maGV,
        hoTen: prev.hoTen,
        donVi: prev.donVi,
        maCV: prev.maCV,
        fields: [
          { label: 'Số lượng', before: fmtNumDiff(prev.soLuong), after: 'Đã bỏ' },
          { label: 'Giờ QC', before: fmtNumDiff(prev.gioQC), after: '0' },
          ...(prev.ghiChu ? [{ label: 'Ghi chú', before: prev.ghiChu, after: 'Đã bỏ' }] : []),
        ],
      });
    }
  }

  return { changes, addedCount, updatedCount, deletedCount };
}

async function resolveActorInfo(
  conn: any,
  rawActor: { email?: unknown; maGV?: unknown; name?: unknown; unit?: unknown }
) {
  const emailIn = String(rawActor.email || '').trim();
  const maIn = String(rawActor.maGV || '').trim();
  const nameIn = String(rawActor.name || '').trim();
  const unitIn = String(rawActor.unit || '').trim();

  let dbUser: any = null;
  if (emailIn || maIn) {
    const [byUser]: any = await conn.query(
      `SELECT u.id, u.ma_nhan_su, u.ho_ten, u.email, u.don_vi_id, dv.ten_don_vi
       FROM nguoi_dung u
       LEFT JOIN don_vi dv ON u.don_vi_id = dv.id
       WHERE (u.email = ? AND ? <> '') OR (u.ma_nhan_su = ? AND ? <> '')
       LIMIT 1`,
      [emailIn, emailIn, maIn, maIn]
    );
    if (byUser && byUser.length > 0) dbUser = byUser[0];
  }
  if (!dbUser) {
    const [firstUser]: any = await conn.query(
      `SELECT u.id, u.ma_nhan_su, u.ho_ten, u.email, u.don_vi_id, dv.ten_don_vi
       FROM nguoi_dung u
       LEFT JOIN don_vi dv ON u.don_vi_id = dv.id
       ORDER BY u.id ASC LIMIT 1`
    );
    if (firstUser && firstUser.length > 0) dbUser = firstUser[0];
  }

  return {
    nguoiImportId: dbUser ? Number(dbUser.id) : null,
    donViId: dbUser?.don_vi_id ? Number(dbUser.don_vi_id) : null,
    maNguoi: (maIn || String(dbUser?.ma_nhan_su || '').trim() || 'SYSTEM').slice(0, 50),
    tenNguoi: (nameIn || String(dbUser?.ho_ten || '').trim() || 'Hệ thống').slice(0, 150),
    emailNguoi: (emailIn || String(dbUser?.email || '').trim()).slice(0, 150),
    donViNguoi: (unitIn || String(dbUser?.ten_don_vi || '').trim()).slice(0, 150),
  };
}

function buildDutyMatchKey(maGV: string, maCV: string, donVi: string, lopCvht?: string | null): string {
  const code = String(maCV || '').trim().toUpperCase();
  const lop = code === 'CVHT' ? String(lopCvht || '').trim().toUpperCase() : '';
  return [
    String(maGV || '').trim().toUpperCase(),
    code,
    String(donVi || '').trim().toLowerCase(),
    lop,
  ].join('|');
}

function buildDutyLegacyKey(maGV: string, maCV: string, lopCvht?: string | null): string {
  const code = String(maCV || '').trim().toUpperCase();
  const lop = code === 'CVHT' ? String(lopCvht || '').trim().toUpperCase() : '';
  return [String(maGV || '').trim().toUpperCase(), code, lop].join('|');
}

interface CallerAuthorizationScope {
  authenticated: boolean;
  userId: number | null;
  email: string;
  maNhanSu: string;
  hoTen: string;
  donVi: string;
  roles: string[];
  permissions: string[];
  isSuperAdmin: boolean;
  canViewAllTrash: boolean;
  isKhaoThi: boolean;
  isTuyenSinh: boolean;
  isChuyenVienKhoa: boolean;
  isCVHT: boolean;
  isGiangVien: boolean;
}

const SUPER_ADMIN_EMAILS = new Set(['mnlong@tdu.edu.vn', 'cvdanh@tdu.edu.vn']);
const SUPER_ADMIN_CODES = new Set(['01067017']);
const SUPER_ADMIN_ROLE_CODES = new Set(['QUAN_TRI_VIEN_HE_THONG', 'SUPER_ADMIN', 'ADMIN']);
const FINANCE_ROLE_CODES = new Set(['PHONG_TAI_CHINH_KE_HOACH', 'TAI_CHINH', 'KE_TOAN', 'BAN_GIAM_HIEU']);

async function resolveCallerScope(connOrPool: any, req: any): Promise<CallerAuthorizationScope> {
  const authHeader = String(req?.headers?.authorization || '').trim();
  let jwtEmail = '';
  let jwtMa = '';
  let jwtRoles: string[] = [];
  let jwtPerms: string[] = [];
  let hasVerifiedJwt = false;

  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token && !token.startsWith('quick-sso-') && !token.startsWith('token-')) {
      try {
        const decoded: any = jwt.verify(token, JWT_SECRET);
        hasVerifiedJwt = true;
        jwtEmail = String(decoded?.email || '').trim().toLowerCase();
        jwtMa = String(decoded?.maNhanSu || '').trim().toUpperCase();
        jwtRoles = Array.isArray(decoded?.roles) ? decoded.roles.map((r: any) => String(r).trim().toUpperCase()) : [];
        jwtPerms = Array.isArray(decoded?.permissions) ? decoded.permissions.map((p: any) => String(p).trim().toUpperCase()) : [];
      } catch {
        hasVerifiedJwt = false;
      }
    }
  }

  const headerEmail = String(req?.headers?.['x-actor-email'] || '').trim().toLowerCase();
  const headerMa = String(req?.headers?.['x-actor-ma-gv'] || '').trim().toUpperCase();
  const queryEmail = String(req?.query?.actor_email || req?.query?.email || '').trim().toLowerCase();
  const queryMa = String(req?.query?.actor_ma_gv || req?.query?.ma_gv || '').trim().toUpperCase();
  const bodyEmail = String(req?.body?.actor_email || req?.body?.email || '').trim().toLowerCase();
  const bodyMa = String(req?.body?.actor_ma_gv || req?.body?.ma_gv || '').trim().toUpperCase();

  const lookupEmail = jwtEmail || headerEmail || queryEmail || bodyEmail;
  const lookupMa = jwtMa || headerMa || queryMa || bodyMa;

  if (!hasVerifiedJwt && !lookupEmail && !lookupMa) {
    return {
      authenticated: false,
      userId: null,
      email: '',
      maNhanSu: '',
      hoTen: '',
      donVi: '',
      roles: [],
      permissions: [],
      isSuperAdmin: false,
      canViewAllTrash: false,
      isKhaoThi: false,
      isTuyenSinh: false,
      isChuyenVienKhoa: false,
      isCVHT: false,
      isGiangVien: false,
    };
  }

  let dbUser: any = null;
  if (lookupEmail || lookupMa) {
    const [rows]: any = await connOrPool.query(
      `SELECT u.id, u.ma_nhan_su, u.ho_ten, u.email, u.chuc_vu, dv.ten_don_vi,
              GROUP_CONCAT(DISTINCT v.ma_vai_tro) AS roles,
              GROUP_CONCAT(DISTINCT q.ma_quyen) AS permissions
       FROM nguoi_dung u
       LEFT JOIN don_vi dv ON u.don_vi_id = dv.id
       LEFT JOIN nguoi_dung_vai_tro uv ON u.id = uv.nguoi_dung_id
       LEFT JOIN vai_tro v ON uv.vai_tro_id = v.id
       LEFT JOIN vai_tro_quyen vq ON v.id = vq.vai_tro_id
       LEFT JOIN quyen_han q ON vq.quyen_han_id = q.id
       WHERE (LOWER(u.email) = ? AND ? <> '') OR (UPPER(u.ma_nhan_su) = ? AND ? <> '')
       GROUP BY u.id
       LIMIT 1`,
      [lookupEmail, lookupEmail, lookupMa, lookupMa]
    );
    if (rows && rows.length > 0) dbUser = rows[0];
  }

  const email = String(dbUser?.email || lookupEmail || '').trim().toLowerCase();
  const maNhanSu = String(dbUser?.ma_nhan_su || lookupMa || '').trim().toUpperCase();
  const hoTen = String(dbUser?.ho_ten || '').trim();
  const donVi = String(dbUser?.ten_don_vi || '').trim();
  const chucVu = String(dbUser?.chuc_vu || '').trim().toLowerCase();
  const donViLower = donVi.toLowerCase();

  const dbRoles = dbUser?.roles
    ? String(dbUser.roles)
        .split(',')
        .map((r) => r.trim().toUpperCase())
        .filter(Boolean)
    : [];
  const dbPerms = dbUser?.permissions
    ? String(dbUser.permissions)
        .split(',')
        .map((p) => p.trim().toUpperCase())
        .filter(Boolean)
    : [];

  const roles = Array.from(new Set([...dbRoles, ...(hasVerifiedJwt ? jwtRoles : [])]));
  const permissions = Array.from(new Set([...dbPerms, ...(hasVerifiedJwt ? jwtPerms : [])]));

  const isSuperAdmin =
    SUPER_ADMIN_EMAILS.has(email) ||
    email.includes('mainhutlong') ||
    SUPER_ADMIN_CODES.has(maNhanSu) ||
    roles.some((r) => SUPER_ADMIN_ROLE_CODES.has(r)) ||
    permissions.includes('*') ||
    permissions.includes('ALL');

  const isFinance =
    !isSuperAdmin &&
    (roles.some((r) => FINANCE_ROLE_CODES.has(r)) ||
      donViLower.includes('tài chính') ||
      donViLower.includes('tai chinh'));

  const isKhaoThi =
    !isSuperAdmin &&
    !isFinance &&
    (roles.includes('TT_KHAO_THI') ||
      roles.includes('KHAO_THI') ||
      donViLower.includes('khảo thí') ||
      donViLower.includes('khao thi') ||
      donViLower.includes('kiểm tra và đảm bảo chất lượng'));

  const isTuyenSinh =
    !isSuperAdmin &&
    !isFinance &&
    !isKhaoThi &&
    (roles.includes('TUYEN_SINH') ||
      roles.includes('PHONG_TUYEN_SINH') ||
      donViLower.includes('tuyển sinh') ||
      donViLower.includes('tuyen sinh'));

  const isCVHT =
    !isSuperAdmin &&
    !isFinance &&
    !isKhaoThi &&
    !isTuyenSinh &&
    (roles.includes('UPLOAD_CVHT') ||
      roles.includes('CO_VAN_HOC_TAP') ||
      donViLower.includes('ctct') ||
      donViLower.includes('quản lý sinh viên'));

  const isChuyenVienKhoa =
    !isSuperAdmin &&
    !isFinance &&
    !isKhaoThi &&
    !isTuyenSinh &&
    !isCVHT &&
    (roles.includes('CHUYEN_VIEN_KHOA') ||
      roles.includes('UPLOAD_KHOA') ||
      chucVu.includes('chuyên viên khoa') ||
      chucVu.includes('trợ lý khoa') ||
      chucVu.includes('thư ký khoa'));

  const isGiangVien =
    !isSuperAdmin && !isFinance && !isKhaoThi && !isTuyenSinh && !isCVHT && !isChuyenVienKhoa;

  return {
    authenticated: true,
    userId: dbUser ? Number(dbUser.id) : null,
    email,
    maNhanSu,
    hoTen,
    donVi,
    roles,
    permissions,
    isSuperAdmin,
    canViewAllTrash: isSuperAdmin || isFinance,
    isKhaoThi,
    isTuyenSinh,
    isChuyenVienKhoa,
    isCVHT,
    isGiangVien,
  };
}

function matchesCallerTrashRow(caller: CallerAuthorizationScope, row: any): boolean {
  if (!caller.authenticated) return false;
  if (caller.canViewAllTrash) return true;
  if (caller.isGiangVien) return false;

  const code = String(row.ma_cong_viec || '').trim().toUpperCase();
  const dept = String(row.phong_ban_quan_ly || '').trim();

  let inDutyScope = false;
  if (caller.isKhaoThi && (dept === 'khao_thi' || EXAM_CODES.includes(code))) {
    inDutyScope = true;
  }
  if (caller.isTuyenSinh && (dept === 'tuyen_sinh' || ADMISSION_CODES.includes(code))) {
    inDutyScope = true;
  }
  if (
    (caller.isChuyenVienKhoa || caller.isCVHT) &&
    ['cong_tac_khac', 'do_an', 'co_van_hoc_tap'].includes(dept) &&
    !EXAM_CODES.includes(code) &&
    !ADMISSION_CODES.includes(code)
  ) {
    inDutyScope = true;
  }
  if (!inDutyScope) return false;

  const impEmail = String(row.importer_email || '').trim().toLowerCase();
  const impMa = String(row.importer_ma_gv || '').trim().toUpperCase();
  const delMa = String(row.deleted_by_ma || '').trim().toUpperCase();

  if (caller.email && impEmail && impEmail === caller.email) return true;
  if (caller.maNhanSu && (impMa === caller.maNhanSu || delMa === caller.maNhanSu)) return true;
  return false;
}

async function insertAuditLogEntry(
  conn: any,
  hasUploadLogCols: boolean,
  params: {
    dotId: number;
    maCongViec: string;
    loaiHanhDong: 'UPLOAD' | 'REIMPORT_UPDATE' | 'EDIT_ROW' | 'DELETE_ROWS' | 'DELETE_LOG' | 'RESTORE';
    tenFile: string;
    soDong: number;
    tongGioQC: number;
    actor: Awaited<ReturnType<typeof resolveActorInfo>>;
    ghiChu: string;
    chiTiet: any[];
    thayDoi: LogChangeEntry[];
    hoanTac?: any;
  }
): Promise<number | null> {
  if (!params.actor.nguoiImportId) return null;
  if (hasUploadLogCols) {
    const [impRes]: any = await conn.query(
      `INSERT INTO lich_su_import_file (
         dot_id, phan_he, ma_cong_viec, loai_hanh_dong, ten_file_goc,
         so_dong_hop_le, so_dong_loi, tong_gio_qc,
         nguoi_import_id, ma_nguoi_thuc_hien, ten_nguoi_thuc_hien, email_nguoi_thuc_hien, don_vi_thuc_hien, don_vi_id,
         ghi_chu, chi_tiet_json, thay_doi_json, hoan_tac_json, da_hoan_tac
       ) VALUES (?, 'CONG_TAC_KHAC', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        params.dotId,
        params.maCongViec.slice(0, 100) || null,
        params.loaiHanhDong,
        params.tenFile.slice(0, 255),
        params.soDong,
        Number(Number(params.tongGioQC || 0).toFixed(2)),
        params.actor.nguoiImportId,
        params.actor.maNguoi || null,
        params.actor.tenNguoi || null,
        params.actor.emailNguoi || null,
        params.actor.donViNguoi || null,
        params.actor.donViId,
        params.ghiChu.slice(0, 500),
        JSON.stringify(params.chiTiet || []),
        JSON.stringify(params.thayDoi || []),
        params.hoanTac ? JSON.stringify(params.hoanTac) : null,
      ]
    );
    return Number(impRes.insertId);
  }

  const [impRes]: any = await conn.query(
    `INSERT INTO lich_su_import_file (dot_id, phan_he, ten_file_goc, so_dong_hop_le, so_dong_loi, tong_gio_qc, nguoi_import_id, don_vi_id, ghi_chu)
     VALUES (?, 'CONG_TAC_KHAC', ?, ?, 0, ?, ?, ?, ?)`,
    [
      params.dotId,
      params.tenFile.slice(0, 255),
      params.soDong,
      Number(Number(params.tongGioQC || 0).toFixed(2)),
      params.actor.nguoiImportId,
      params.actor.donViId,
      params.ghiChu.slice(0, 255),
    ]
  );
  return Number(impRes.insertId);
}

async function softDeleteRowsAndLog(
  conn: any,
  hasUploadLogCols: boolean,
  hasSoftDeleteCols: boolean,
  params: {
    rowsToDelete: any[];
    actor: Awaited<ReturnType<typeof resolveActorInfo>>;
    loaiHanhDong: 'DELETE_ROWS' | 'DELETE_LOG';
    tenFile: string;
    ghiChu: string;
    afterLabel?: string;
    extraCodes?: string;
  }
): Promise<{ deleted: number; deleteBatchId: number | null }> {
  const { rowsToDelete, actor, loaiHanhDong, tenFile, ghiChu, afterLabel = 'Đã xóa mềm', extraCodes } = params;
  if (!rowsToDelete || rowsToDelete.length === 0) {
    return { deleted: 0, deleteBatchId: null };
  }

  const firstRow = rowsToDelete[0];
  const dotId = Number(firstRow.dot_id) || 1;
  const codes =
    extraCodes ||
    Array.from(
      new Set(rowsToDelete.map((r: any) => String(r.ma_cong_viec || '').trim().toUpperCase()).filter(Boolean))
    ).join(',');
  const totalHours = rowsToDelete.reduce((s: number, r: any) => s + (Number(r.gio_quy_chuan) || 0), 0);

  const deleteBatchId = await insertAuditLogEntry(conn, hasUploadLogCols, {
    dotId,
    maCongViec: codes,
    loaiHanhDong,
    tenFile,
    soDong: rowsToDelete.length,
    tongGioQC: totalHours,
    actor,
    ghiChu,
    chiTiet: rowsToDelete.map(dbRowToDetailSnapshot),
    thayDoi: rowsToDelete.map((r: any) => {
      const comp = dbRowToComparable(r);
      return {
        action: 'deleted' as const,
        maGV: comp.maGV,
        hoTen: comp.hoTen,
        donVi: comp.donVi,
        maCV: comp.maCV,
        fields: [
          { label: 'Số lượng', before: fmtNumDiff(comp.soLuong), after: afterLabel },
          { label: 'Giờ QC', before: fmtNumDiff(comp.gioQC), after: '0' },
          ...(comp.ghiChu ? [{ label: 'Ghi chú', before: comp.ghiChu, after: afterLabel }] : []),
        ],
      };
    }),
  });
  if (!deleteBatchId) {
    throw new Error('Không thể ghi nhật ký kiểm toán (Audit Log) cho thao tác xóa; giao dịch đã được hoàn tác để bảo toàn dấu vết.');
  }

  const ids = rowsToDelete.map((r: any) => Number(r.id)).filter((id: number) => Number.isInteger(id) && id > 0);
  if (ids.length === 0) return { deleted: 0, deleteBatchId };

  const idPlaceholders = ids.map(() => '?').join(', ');
  if (hasSoftDeleteCols) {
    const [updRes]: any = await conn.query(
      `UPDATE thanh_toan_cong_tac_khac
       SET deleted_at = NOW(), deleted_by_ma = ?, deleted_by_ten = ?, delete_batch_id = ?
       WHERE id IN (${idPlaceholders}) AND deleted_at IS NULL`,
      [actor.maNguoi || null, actor.tenNguoi || null, deleteBatchId, ...ids]
    );
    return { deleted: Number(updRes?.affectedRows || 0), deleteBatchId };
  }

  const [delRes]: any = await conn.query(
    `DELETE FROM thanh_toan_cong_tac_khac WHERE id IN (${idPlaceholders})`,
    ids
  );
  return { deleted: Number(delRes?.affectedRows || 0), deleteBatchId };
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
    const hasSoftDelete = await ensureSoftDeleteColumns(pool);
    const hasLogCols = await ensureUploadLogColumns(pool);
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
              ${
                hasLogCols
                  ? "COALESCE(NULLIF(imp.email_nguoi_thuc_hien, ''), imp_u.email) AS importer_email,\n              COALESCE(NULLIF(imp.ma_nguoi_thuc_hien, ''), imp_u.ma_nhan_su) AS importer_ma_gv,\n              COALESCE(NULLIF(imp.ten_nguoi_thuc_hien, ''), imp_u.ho_ten) AS importer_name"
                  : 'imp_u.email AS importer_email,\n              imp_u.ma_nhan_su AS importer_ma_gv,\n              imp_u.ho_ten AS importer_name'
              }
       FROM thanh_toan_cong_tac_khac t
       LEFT JOIN dot_thanh_toan dt ON t.dot_id = dt.id
       LEFT JOIN dm_cong_tac_khac d ON t.ma_cong_viec = d.ma_cong_viec
       LEFT JOIN lich_su_import_file imp ON t.import_id = imp.id
       LEFT JOIN nguoi_dung imp_u ON imp.nguoi_import_id = imp_u.id
       WHERE (${scope.sql.replace(/\b(phong_ban_quan_ly|ma_cong_viec)\b/g, 't.$1')})${hasSoftDelete ? ' AND t.deleted_at IS NULL' : ''}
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
 * GET /api/other-duties/trash
 * Lấy danh sách bản ghi đã xóa mềm (deleted_at IS NOT NULL) để xem và khôi phục
 */
router.get('/trash', async (req, res) => {
  try {
    const caller = await resolveCallerScope(pool, req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng xác thực tài khoản trước khi truy cập Thùng rác Công tác khác.',
      });
    }
    if (caller.isGiangVien) {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản Giảng viên không có quyền xem hoặc khôi phục Thùng rác.',
      });
    }

    const hasSoftDelete = await ensureSoftDeleteColumns(pool);
    const hasLogCols = await ensureUploadLogColumns(pool);
    if (!hasSoftDelete) {
      return res.json({ success: true, data: [] });
    }
    const [rows]: any = await pool.query(
      `SELECT t.id, t.dot_id, t.import_id, t.delete_batch_id, t.ma_cong_viec, t.phong_ban_quan_ly,
              t.ma_giang_vien, t.ho_ten, t.don_vi, t.noi_dung_cong_tac,
              t.so_luong, t.so_tin_chi, t.lop_cvht, t.xep_loai_cvht, t.so_sinh_vien, t.so_hoc_ky_cvht,
              t.gio_quy_chuan, t.dot_thanh_toan, t.ghi_chu,
              t.deleted_at, t.deleted_by_ma, t.deleted_by_ten,
              dt.ten_dot AS dot_ten, dt.hoc_ky AS dot_hoc_ky, dt.nam_hoc AS dot_nam_hoc,
              d.ten_cong_viec AS dm_ten_cv,
              ${
                hasLogCols
                  ? "COALESCE(NULLIF(imp.email_nguoi_thuc_hien, ''), imp_u.email) AS importer_email,\n              COALESCE(NULLIF(imp.ma_nguoi_thuc_hien, ''), imp_u.ma_nhan_su) AS importer_ma_gv"
                  : 'imp_u.email AS importer_email,\n              imp_u.ma_nhan_su AS importer_ma_gv'
              }
       FROM thanh_toan_cong_tac_khac t
       LEFT JOIN dot_thanh_toan dt ON t.dot_id = dt.id
       LEFT JOIN dm_cong_tac_khac d ON t.ma_cong_viec = d.ma_cong_viec
       LEFT JOIN lich_su_import_file imp ON t.import_id = imp.id
       LEFT JOIN nguoi_dung imp_u ON imp.nguoi_import_id = imp_u.id
       WHERE t.deleted_at IS NOT NULL
       ORDER BY t.deleted_at DESC, t.id DESC
       LIMIT 1000`
    );
    const scopedRows = (rows || []).filter((r: any) => matchesCallerTrashRow(caller, r));
    res.json({ success: true, data: scopedRows });
  } catch (err: any) {
    console.error('Lỗi truy vấn thùng rác Công tác khác:', err);
    res.status(500).json({ success: false, message: 'Lỗi truy vấn dữ liệu đã xóa', error: err.message });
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
    const hasSoftDelete = await ensureSoftDeleteColumns(pool);

    const [logs]: any = await pool.query(
      `SELECT imp.*,
              dt.ten_dot AS dot_ten,
              dt.hoc_ky AS dot_hoc_ky,
              dt.nam_hoc AS dot_nam_hoc,
              u.ma_nhan_su AS importer_code,
              u.ho_ten AS importer_name,
              u.email AS importer_email,
              dv.ten_don_vi AS importer_unit
       FROM lich_su_import_file imp
       LEFT JOIN dot_thanh_toan dt ON imp.dot_id = dt.id
       LEFT JOIN nguoi_dung u ON imp.nguoi_import_id = u.id
       LEFT JOIN don_vi dv ON COALESCE(imp.don_vi_id, u.don_vi_id) = dv.id
       WHERE imp.phan_he = 'CONG_TAC_KHAC'
       ORDER BY imp.thoi_gian_import DESC, imp.id DESC
       LIMIT 200`
    );

    const [activeRows]: any = await pool.query(
      `SELECT import_id, COUNT(*) AS cnt
       FROM thanh_toan_cong_tac_khac
       WHERE import_id IS NOT NULL${hasSoftDelete ? ' AND deleted_at IS NULL' : ''}
       GROUP BY import_id`
    );
    const activeCountMap = new Map<number, number>(
      (activeRows || []).map((r: any) => [Number(r.import_id), Number(r.cnt) || 0])
    );

    const restorableByDeleteBatchMap = new Map<number, number>();
    const restorableByImportMap = new Map<number, number>();
    if (hasSoftDelete) {
      const [delBatchRows]: any = await pool.query(
        `SELECT delete_batch_id, COUNT(*) AS cnt
         FROM thanh_toan_cong_tac_khac
         WHERE delete_batch_id IS NOT NULL AND deleted_at IS NOT NULL
         GROUP BY delete_batch_id`
      );
      (delBatchRows || []).forEach((r: any) =>
        restorableByDeleteBatchMap.set(Number(r.delete_batch_id), Number(r.cnt) || 0)
      );

      const [delImpRows]: any = await pool.query(
        `SELECT import_id, COUNT(*) AS cnt
         FROM thanh_toan_cong_tac_khac
         WHERE import_id IS NOT NULL AND deleted_at IS NOT NULL
         GROUP BY import_id`
      );
      (delImpRows || []).forEach((r: any) =>
        restorableByImportMap.set(Number(r.import_id), Number(r.cnt) || 0)
      );
    }

    const result: any[] = [];
    for (const log of logs || []) {
      let chiTiet: any[] = [];
      if (hasLogCols && log.chi_tiet_json) {
        try {
          const parsed = JSON.parse(log.chi_tiet_json);
          if (Array.isArray(parsed)) chiTiet = parsed;
        } catch {}
      }

      let thayDoi: LogChangeEntry[] = [];
      if (hasLogCols && log.thay_doi_json) {
        try {
          const parsedChanges = JSON.parse(log.thay_doi_json);
          if (Array.isArray(parsedChanges)) thayDoi = parsedChanges;
        } catch {}
      }

      if (
        chiTiet.length === 0 &&
        (!hasLogCols || !log.loai_hanh_dong || log.loai_hanh_dong === 'UPLOAD' || log.loai_hanh_dong === 'REIMPORT_UPDATE')
      ) {
        const [detailRows]: any = await pool.query(
          `SELECT stt_file, ma_giang_vien, ho_ten, don_vi, ma_cong_viec, noi_dung_cong_tac,
                  so_luong, so_tin_chi, lop_cvht, xep_loai_cvht, so_hoc_ky_cvht,
                  ${hasLogCols ? 'dien_giai_1, dien_giai_2, dien_giai_3,' : ''}
                  gio_quy_chuan, dot_thanh_toan, ghi_chu
           FROM thanh_toan_cong_tac_khac
           WHERE import_id = ?
           ORDER BY stt_file ASC, id ASC
           LIMIT 2000`,
          [log.id]
        );
        chiTiet = (detailRows || []).map(dbRowToDetailSnapshot);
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

      const loaiHanhDong = (hasLogCols && log.loai_hanh_dong) || 'UPLOAD';
      const isDataBatch = loaiHanhDong === 'UPLOAD' || loaiHanhDong === 'REIMPORT_UPDATE';
      const activeCount = isDataBatch ? activeCountMap.get(Number(log.id)) || 0 : 0;
      const isDeleted = String(log.ghi_chu || '').includes('[Đã xóa dữ liệu');
      const restorableCount =
        loaiHanhDong === 'DELETE_ROWS' || loaiHanhDong === 'DELETE_LOG'
          ? restorableByDeleteBatchMap.get(Number(log.id)) || 0
          : isDataBatch && isDeleted
          ? restorableByImportMap.get(Number(log.id)) || 0
          : 0;

      const maNguoi = String((hasLogCols ? log.ma_nguoi_thuc_hien : '') || log.importer_code || '').trim() || '—';
      const tenNguoi = String((hasLogCols ? log.ten_nguoi_thuc_hien : '') || log.importer_name || '').trim() || 'Hệ thống';
      const emailNguoi = String((hasLogCols ? log.email_nguoi_thuc_hien : '') || log.importer_email || '').trim();
      const donViNguoi = String((hasLogCols ? log.don_vi_thuc_hien : '') || log.importer_unit || '').trim();

      let canRollback = false;
      const isRolledBack = Boolean(hasLogCols && Number(log.da_hoan_tac) === 1);
      if (hasLogCols && !isRolledBack && log.hoan_tac_json && (loaiHanhDong === 'REIMPORT_UPDATE' || loaiHanhDong === 'EDIT_ROW')) {
        try {
          const rb = JSON.parse(log.hoan_tac_json);
          if (
            rb &&
            ((Array.isArray(rb.updatedRows) && rb.updatedRows.length > 0) ||
              (Array.isArray(rb.insertedIds) && rb.insertedIds.length > 0) ||
              (Array.isArray(rb.softDeletedIds) && rb.softDeletedIds.length > 0))
          ) {
            canRollback = true;
          }
        } catch {}
      }

      result.push({
        id: Number(log.id),
        dotId: Number(log.dot_id) || 1,
        tenDot: log.dot_ten || '',
        hocKy: log.dot_hoc_ky || '',
        namHoc: log.dot_nam_hoc || '',
        maCV: allCodes.join(', ') || targetMaCV || '—',
        loaiHanhDong,
        maGV: maNguoi,
        hoTen: tenNguoi,
        email: emailNguoi,
        donVi: donViNguoi,
        tenFile: log.ten_file_goc || 'Import_Cong_Tac_Khac.xlsx',
        soDong: Number(log.so_dong_hop_le) || chiTiet.length || 0,
        activeCount,
        restorableCount,
        isDeleted,
        canRollback,
        isRolledBack,
        tongGioQC: Number(log.tong_gio_qc) || 0,
        noiDung:
          log.ghi_chu ||
          `Upload file ${log.ten_file_goc || ''} (${Number(log.so_dong_hop_le) || chiTiet.length} dòng)`,
        thoiGian: log.thoi_gian_import,
        chiTiet,
        thayDoi,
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
router.post(
  '/batch-import',
  requireAuthPermission(['ctk_kt_import', 'ctk_ts_import', 'ctk_cvht_import', 'ctk_cm_import']),
  async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const {
      dot_id,
      dot_name,
      department = 'cong_tac_khac',
      subgroup = 'tong_quat',
      target_ma_cv,
      replace = false,
      replace_scope = 'unit',
      append_strategy = 'insert_all',
      records = [],
      file_name = 'Import_Cong_Tac_Khac.xlsx',
      importer_email,
      importer_ma_gv,
      importer_name,
      importer_unit,
    } = req.body || {};

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, message: 'Không có bản ghi hợp lệ để lưu vào MySQL!' });
    }

    await conn.beginTransaction();

    const hasExplanationCols = await ensureExplanationColumns(conn);
    const hasUploadLogCols = await ensureUploadLogColumns(conn);
    const hasSoftDeleteCols = await ensureSoftDeleteColumns(conn);
    const activeDotId = await resolveActiveDotId(conn, Number(dot_id) || undefined, dot_name);

    if (await isDotLocked(conn, activeDotId)) {
      await conn.rollback();
      return res.status(403).json({
        success: false,
        message: 'Kỳ thanh toán hiện tại đã khóa, không thể import hoặc thay đổi dữ liệu.',
      });
    }

    const actor = await resolveActorInfo(conn, {
      email: importer_email,
      maGV: importer_ma_gv,
      name: importer_name,
      unit: importer_unit,
    });

    // Nạp danh mục Mã CV dùng chung (gồm cả kieu_tinh, don_vi_quan_ly & don_gia_mac_dinh) để đảm bảo khóa ngoại chính xác
    const [dmRows]: any = await conn.query(
      'SELECT ma_cong_viec, ten_cong_viec, don_vi_tinh, CAST(dinh_muc_gio_qc AS DOUBLE) AS he_so, CAST(don_gia_mac_dinh AS DOUBLE) AS don_gia_mac_dinh, kieu_tinh, don_vi_quan_ly FROM dm_cong_tac_khac'
    );
    const catalogMap = new Map<string, any>(
      (dmRows || []).map((row: any) => [String(row.ma_cong_viec).trim().toUpperCase(), row])
    );

    // Chuẩn hóa trước dữ liệu để vừa lọc phạm vi ghi đè an toàn, vừa lưu nhật ký snapshot & insert bảng chính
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
      const donGia = Number(r.donGiaTiet) || Number(dm?.don_gia_mac_dinh) || 120000;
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

    const isMatchedOverwrite = Boolean(replace && replace_scope === 'matched');
    const isUpsertMode = isMatchedOverwrite || (!replace && append_strategy === 'upsert_existing');

    // Nếu ở chế độ ghi đè toàn đơn vị (replace = true && replace_scope !== 'matched'):
    // soft-delete các dòng chưa duyệt của đơn vị trong file trước khi insert lại.
    // Nếu replace_scope === 'matched': chỉ đè lên các dòng trùng và thêm dòng mới, giữ nguyên các dòng khác trên hệ thống.
    let previousComparableRows: ComparableDutyRow[] = [];
    const rollbackSoftDeletedIds: number[] = [];
    if (replace && !isMatchedOverwrite) {
      const cleanTargetCode = String(target_ma_cv || '').trim().toUpperCase();
      const rowUnits = preparedRows
        .map((p) => String(p.donVi || '').trim().toLowerCase())
        .filter(Boolean);
      const targetUnits = Array.from(
        new Set(
          rowUnits.length > 0
            ? rowUnits
            : importer_unit
            ? [String(importer_unit).trim().toLowerCase()].filter(Boolean)
            : []
        )
      );
      const shouldScopeByUnit = replace_scope !== 'all' && targetUnits.length > 0;
      const unitFilterSql = shouldScopeByUnit
        ? ` AND LOWER(TRIM(don_vi)) IN (${targetUnits.map(() => '?').join(', ')})`
        : '';
      const unitFilterParams = shouldScopeByUnit ? targetUnits : [];

      const whereSql = cleanTargetCode
        ? `dot_id = ? AND ma_cong_viec = ? AND (trang_thai_duyet IS NULL OR trang_thai_duyet <> 'DA_DUYET')${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''}${unitFilterSql}`
        : `dot_id = ? AND (${buildScopeCondition(department, subgroup).sql}) AND (trang_thai_duyet IS NULL OR trang_thai_duyet <> 'DA_DUYET')${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''}${unitFilterSql}`;
      const whereParams = cleanTargetCode
        ? [activeDotId, cleanTargetCode, ...unitFilterParams]
        : [activeDotId, ...unitFilterParams];

      const [prevRows]: any = await conn.query(
        `SELECT id, ma_giang_vien, ho_ten, don_vi, ma_cong_viec, noi_dung_cong_tac,
                so_luong, so_tin_chi, lop_cvht, xep_loai_cvht, so_sinh_vien, so_hoc_ky_cvht,
                dia_ban_tuyen_sinh, ${hasExplanationCols ? 'dien_giai_1, dien_giai_2, dien_giai_3,' : ''}
                gio_quy_chuan, ghi_chu
         FROM thanh_toan_cong_tac_khac
         WHERE ${whereSql}`,
        whereParams
      );
      previousComparableRows = (prevRows || []).map(dbRowToComparable);
      (prevRows || []).forEach((r: any) => rollbackSoftDeletedIds.push(Number(r.id)));

      if (hasSoftDeleteCols) {
        await conn.query(
          `UPDATE thanh_toan_cong_tac_khac
           SET deleted_at = NOW(), deleted_by_ma = ?, deleted_by_ten = ?
           WHERE ${whereSql}`,
          [actor.maNguoi || null, actor.tenNguoi || null, ...whereParams]
        );
      } else {
        await conn.query(`DELETE FROM thanh_toan_cong_tac_khac WHERE ${whereSql}`, whereParams);
      }
    }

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
      dotThanhToan: p.dotThanhToan,
      dienGiai1: p.dienGiai1 || undefined,
      dienGiai2: p.dienGiai2 || undefined,
      dienGiai3: p.dienGiai3 || undefined,
      ghiChu: p.ghiChu || undefined,
    }));

    // Bảo vệ các dòng đã duyệt (DA_DUYET) khi ghi đè theo đơn vị (replace_scope !== 'matched')
    const approvedKeySet = new Set<string>();
    if (replace && !isMatchedOverwrite) {
      const [approvedRows]: any = await conn.query(
        `SELECT ma_giang_vien, ma_cong_viec, don_vi, lop_cvht
         FROM thanh_toan_cong_tac_khac
         WHERE dot_id = ? AND trang_thai_duyet = 'DA_DUYET'${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''}`,
        [activeDotId]
      );
      (approvedRows || []).forEach((ar: any) => {
        const key = [
          String(ar.ma_giang_vien || '').trim().toUpperCase(),
          String(ar.ma_cong_viec || '').trim().toUpperCase(),
          String(ar.don_vi || '').trim().toLowerCase(),
          String(ar.lop_cvht || '').trim().toUpperCase(),
        ].join('|');
        approvedKeySet.add(key);
      });
    }

    const appendStrategy: 'skip_existing' | 'upsert_existing' | 'insert_all' = isMatchedOverwrite
      ? 'upsert_existing'
      : !replace && (append_strategy === 'skip_existing' || append_strategy === 'upsert_existing')
      ? append_strategy
      : 'insert_all';

    // Xử lý trùng lặp khi ở chế độ Nhập bổ sung (replace = false) hoặc Ghi đè theo dòng trùng (replace_scope = 'matched')
    let skippedExistingCount = 0;
    let updatedExistingCount = 0;
    let unchangedExistingCount = 0;
    const appendChangeLogs: LogChangeEntry[] = [];
    const appendRowsToUpdate: Array<{ id: number; row: (typeof preparedRows)[number] }> = [];
    const rollbackUpdatedRows: Array<{
      recordId: number;
      prev: ComparableDutyRow;
      prevDonGia: number;
      prevThanhTien: number;
    }> = [];
    const matchedUpdateSnapshots: typeof detailSnapshot = [];

    let rowsToInsert = preparedRows.filter((p) => {
      if (!replace || isMatchedOverwrite || approvedKeySet.size === 0) return true;
      const key = [
        p.maGV.toUpperCase(),
        p.maCV.toUpperCase(),
        p.donVi.toLowerCase(),
        String(p.lopCvht || '').trim().toUpperCase(),
      ].join('|');
      return !approvedKeySet.has(key);
    });
    let skippedApprovedCount = preparedRows.length - rowsToInsert.length;

    if (isMatchedOverwrite || (!replace && (appendStrategy === 'skip_existing' || appendStrategy === 'upsert_existing'))) {
      const codeList = uniqueDutyCodes.length > 0 ? uniqueDutyCodes : [''];
      const codePlaceholders = codeList.map(() => '?').join(', ');
      const [existingRowsInDot]: any = await conn.query(
        `SELECT * FROM thanh_toan_cong_tac_khac
         WHERE dot_id = ? AND ma_cong_viec IN (${codePlaceholders})${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''}
         ORDER BY id ASC`,
        [activeDotId, ...codeList]
      );
      const existingByFullKey = new Map<string, any>();
      const existingByLegacyKey = new Map<string, any>();
      (existingRowsInDot || []).forEach((ex: any) => {
        const fullKey = buildDutyMatchKey(ex.ma_giang_vien, ex.ma_cong_viec, ex.don_vi, ex.lop_cvht);
        if (!existingByFullKey.has(fullKey)) existingByFullKey.set(fullKey, ex);
        const legKey = buildDutyLegacyKey(ex.ma_giang_vien, ex.ma_cong_viec, ex.lop_cvht);
        if (!existingByLegacyKey.has(legKey)) existingByLegacyKey.set(legKey, ex);
      });

      const updatedRecordIdSet = new Set<number>();
      const seenInsertKeySet = new Set<string>();
      const filteredNewRows: typeof preparedRows = [];
      for (const p of preparedRows) {
        const fullKey = buildDutyMatchKey(p.maGV, p.maCV, p.donVi, p.lopCvht);
        const legKey = buildDutyLegacyKey(p.maGV, p.maCV, p.lopCvht);
        const matchedByUnit = existingByFullKey.get(fullKey);
        const legacyCandidate = existingByLegacyKey.get(legKey);
        const matched =
          matchedByUnit ||
          (legacyCandidate && (!String(legacyCandidate.don_vi || '').trim() || !p.donVi.trim())
            ? legacyCandidate
            : undefined);

        if (!matched) {
          if (seenInsertKeySet.has(fullKey)) {
            continue;
          }
          seenInsertKeySet.add(fullKey);
          filteredNewRows.push(p);
          appendChangeLogs.push({
            action: 'added',
            maGV: p.maGV,
            hoTen: p.hoTen,
            donVi: p.donVi,
            maCV: p.maCV,
            fields: [
              {
                label: p.maCV === 'CVHT' ? 'Sĩ số / Lớp' : 'Số lượng',
                before: '—',
                after:
                  p.maCV === 'CVHT'
                    ? `${p.lopCvht || '—'} (${fmtNumDiff(p.soSinhVien || p.soLuong)} SV)`
                    : fmtNumDiff(p.soLuong),
              },
              { label: 'Giờ QC', before: '—', after: fmtNumDiff(p.gioQC) },
            ],
          });
          continue;
        }

        if (appendStrategy === 'skip_existing') {
          skippedExistingCount++;
          continue;
        }

        // upsert_existing
        if (matched.trang_thai_duyet === 'DA_DUYET') {
          skippedApprovedCount++;
          continue;
        }
        if (updatedRecordIdSet.has(Number(matched.id))) {
          continue;
        }

        const beforeComp = dbRowToComparable(matched);
        const afterComp: ComparableDutyRow = {
          maGV: p.maGV,
          hoTen: p.hoTen,
          donVi: p.donVi,
          maCV: p.maCV,
          noiDung: p.noiDung,
          soLuong: p.soLuong,
          soTinChi: p.soTinChi,
          lopCvht: p.lopCvht || '',
          xepLoaiCvht: p.xepLoaiCvht || '',
          soSinhVien: p.soSinhVien,
          soHocKyCvht: p.soHocKyCvht,
          diaBanTS: p.diaBanTS || '',
          dienGiai1: p.dienGiai1 || '',
          dienGiai2: p.dienGiai2 || '',
          dienGiai3: p.dienGiai3 || '',
          gioQC: p.gioQC,
          ghiChu: String(p.ghiChu || '').trim(),
        };
        const fieldDiffs = diffComparableRows(beforeComp, afterComp);
        if (fieldDiffs.length > 0) {
          updatedRecordIdSet.add(Number(matched.id));
          appendRowsToUpdate.push({ id: Number(matched.id), row: p });
          rollbackUpdatedRows.push({
            recordId: Number(matched.id),
            prev: beforeComp,
            prevDonGia: Number(matched.don_gia ?? 0) || 0,
            prevThanhTien: Number(matched.thanh_tien ?? 0) || 0,
          });
          updatedExistingCount++;
          matchedUpdateSnapshots.push({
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
            dotThanhToan: p.dotThanhToan,
            dienGiai1: p.dienGiai1 || undefined,
            dienGiai2: p.dienGiai2 || undefined,
            dienGiai3: p.dienGiai3 || undefined,
            ghiChu: p.ghiChu || undefined,
          });
          appendChangeLogs.push({
            action: 'updated',
            maGV: p.maGV,
            hoTen: p.hoTen,
            donVi: p.donVi,
            maCV: p.maCV,
            fields: fieldDiffs,
          });
        } else {
          unchangedExistingCount++;
        }
      }

      rowsToInsert = filteredNewRows;
    }

    for (const upd of appendRowsToUpdate) {
      const p = upd.row;
      const updFields = [
        'ho_ten = ?', 'don_vi = ?', 'noi_dung_cong_tac = ?', 'so_luong = ?', 'so_tin_chi = ?',
        'lop_cvht = ?', 'xep_loai_cvht = ?', 'so_sinh_vien = ?', 'so_hoc_ky_cvht = ?', 'dia_ban_tuyen_sinh = ?',
        ...(hasExplanationCols ? ['dien_giai_1 = ?', 'dien_giai_2 = ?', 'dien_giai_3 = ?'] : []),
        'gio_quy_chuan = ?', 'don_gia = ?', 'thanh_tien = ?', 'ghi_chu = ?',
      ];
      const updVals = [
        p.hoTen, p.donVi, p.noiDung, p.soLuong, p.soTinChi,
        p.lopCvht, p.xepLoaiCvht, p.soSinhVien, p.soHocKyCvht, p.diaBanTS,
        ...(hasExplanationCols ? [p.dienGiai1, p.dienGiai2, p.dienGiai3] : []),
        p.gioQC, p.donGia, p.thanhTien, p.ghiChu, upd.id,
      ];
      await conn.query(`UPDATE thanh_toan_cong_tac_khac SET ${updFields.join(', ')} WHERE id = ?`, updVals);
    }

    // Ghi lịch sử import file (lưu Mã + Tên người thực hiện & chỗ thay đổi nếu import điều chỉnh / bổ sung / ghi đè trùng)
    let importId: number | null = null;
    const shouldWriteLog =
      (replace && !isMatchedOverwrite) ||
      (!replace && appendStrategy === 'insert_all') ||
      rowsToInsert.length > 0 ||
      updatedExistingCount > 0;
    if (shouldWriteLog) {
      try {
        const activeSnapshotRows =
          !replace && appendStrategy === 'skip_existing'
            ? detailSnapshot.filter((_, i) => {
                const p = preparedRows[i];
                return rowsToInsert.includes(p);
              })
            : isUpsertMode
            ? [
                ...matchedUpdateSnapshots,
                ...detailSnapshot.filter((_, i) => rowsToInsert.includes(preparedRows[i])),
              ]
            : detailSnapshot;

        const totalHours = activeSnapshotRows.reduce((s, item) => s + (Number(item.tongTietQC) || 0), 0);
        const nextComparableRows: ComparableDutyRow[] = rowsToInsert.map((p) => ({
          maGV: p.maGV,
          hoTen: p.hoTen,
          donVi: p.donVi,
          maCV: p.maCV,
          noiDung: p.noiDung,
          soLuong: p.soLuong,
          soTinChi: p.soTinChi,
          lopCvht: p.lopCvht || '',
          xepLoaiCvht: p.xepLoaiCvht || '',
          soSinhVien: p.soSinhVien,
          soHocKyCvht: p.soHocKyCvht,
          diaBanTS: p.diaBanTS || '',
          dienGiai1: p.dienGiai1 || '',
          dienGiai2: p.dienGiai2 || '',
          dienGiai3: p.dienGiai3 || '',
          gioQC: p.gioQC,
          ghiChu: String(p.ghiChu || '').trim(),
        }));

        let loaiHanhDong: 'UPLOAD' | 'REIMPORT_UPDATE' = 'UPLOAD';
        let thayDoi: LogChangeEntry[] = [];
        let logNote = `Upload file ${String(file_name).slice(0, 140)} (${activeSnapshotRows.length} bản ghi · ${Number(totalHours.toFixed(2))} giờ QC)`;

        if (replace && !isMatchedOverwrite && previousComparableRows.length > 0) {
          loaiHanhDong = 'REIMPORT_UPDATE';
          const diffRes = computeBatchChanges(previousComparableRows, nextComparableRows);
          thayDoi = diffRes.changes;
          const summaryParts: string[] = [];
          if (diffRes.updatedCount > 0) summaryParts.push(`Sửa ${diffRes.updatedCount} dòng`);
          if (diffRes.addedCount > 0) summaryParts.push(`Thêm ${diffRes.addedCount} dòng`);
          if (diffRes.deletedCount > 0) summaryParts.push(`Bỏ ${diffRes.deletedCount} dòng`);
          logNote =
            summaryParts.length > 0
              ? `Import điều chỉnh (${summaryParts.join(', ')}) từ ${String(file_name).slice(0, 120)} · ${preparedRows.length} dòng (${Number(totalHours.toFixed(2))} giờ QC)`
              : `Upload lại file ${String(file_name).slice(0, 120)} (không đổi nội dung · ${preparedRows.length} dòng · ${Number(totalHours.toFixed(2))} giờ QC)`;
        } else if (!replace && appendStrategy === 'skip_existing') {
          thayDoi = appendChangeLogs;
          logNote =
            skippedExistingCount > 0
              ? `Nhập bổ sung ${rowsToInsert.length} dòng mới (bỏ qua ${skippedExistingCount} dòng đã có) từ ${String(file_name).slice(0, 120)}`
              : `Nhập bổ sung ${rowsToInsert.length} dòng mới từ ${String(file_name).slice(0, 120)}`;
        } else if (isUpsertMode) {
          loaiHanhDong = updatedExistingCount > 0 ? 'REIMPORT_UPDATE' : 'UPLOAD';
          thayDoi = appendChangeLogs;
          const parts: string[] = [];
          if (updatedExistingCount > 0) parts.push(`${isMatchedOverwrite ? 'Ghi đè' : 'Cập nhật'} ${updatedExistingCount} dòng`);
          if (rowsToInsert.length > 0) parts.push(`Thêm mới ${rowsToInsert.length} dòng`);
          if (unchangedExistingCount > 0) parts.push(`Giữ nguyên ${unchangedExistingCount} dòng`);
          const prefix = isMatchedOverwrite ? 'Ghi đè dữ liệu trùng' : 'Bổ sung & cập nhật';
          logNote = `${prefix} (${parts.join(', ')}) từ ${String(file_name).slice(0, 120)}`;
        }

        importId = await insertAuditLogEntry(conn, hasUploadLogCols, {
          dotId: activeDotId,
          maCongViec: uniqueDutyCodes.join(','),
          loaiHanhDong,
          tenFile: String(file_name),
          soDong: activeSnapshotRows.length,
          tongGioQC: totalHours,
          actor,
          ghiChu: logNote,
          chiTiet: activeSnapshotRows,
          thayDoi,
        });
      } catch (impErr) {
        console.warn('Bỏ qua ghi lịch sử file import:', impErr);
      }
    }

    let inserted = 0;
    const insertedRecordIds: number[] = [];
    for (const p of rowsToInsert) {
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

      const [insRes]: any = await conn.query(
        `INSERT INTO thanh_toan_cong_tac_khac (${insertCols.join(', ')}) VALUES (${insertCols.map(() => '?').join(', ')})`,
        insertVals
      );
      insertedRecordIds.push(Number(insRes.insertId));
      inserted++;
    }

    if (
      hasUploadLogCols &&
      importId &&
      (rollbackUpdatedRows.length > 0 || rollbackSoftDeletedIds.length > 0 || (isUpsertMode && insertedRecordIds.length > 0))
    ) {
      const rollbackPayload = {
        mode: isMatchedOverwrite ? 'matched_overwrite' : replace ? 'unit_replace' : appendStrategy,
        updatedRows: rollbackUpdatedRows,
        insertedIds: isUpsertMode || (replace && !isMatchedOverwrite) ? insertedRecordIds : [],
        softDeletedIds: rollbackSoftDeletedIds,
      };
      await conn.query('UPDATE lich_su_import_file SET hoan_tac_json = ? WHERE id = ?', [
        JSON.stringify(rollbackPayload),
        importId,
      ]);
    }

    await conn.commit();

    res.status(201).json({
      success: true,
      message:
        !replace && appendStrategy === 'skip_existing'
          ? inserted > 0
            ? `Đã bổ sung ${inserted} dòng mới vào MySQL${skippedExistingCount > 0 ? ` (giữ nguyên ${skippedExistingCount} dòng đã có trên hệ thống)` : ''}.`
            : `Toàn bộ ${skippedExistingCount} dòng trong file đã tồn tại trên hệ thống, không có dòng mới để chèn.`
          : isUpsertMode
          ? isMatchedOverwrite
            ? updatedExistingCount === 0 && inserted === 0 && unchangedExistingCount > 0
              ? `Toàn bộ ${unchangedExistingCount} dòng trùng đã giống hệt dữ liệu trên hệ thống (0 dòng thay đổi).`
              : `Đã ghi đè ${updatedExistingCount} dòng trùng và thêm mới ${inserted} dòng vào MySQL${unchangedExistingCount > 0 ? ` (giữ nguyên ${unchangedExistingCount} dòng không đổi)` : ''}.`
            : `Đã đè lên ${updatedExistingCount} dòng thay đổi và thêm mới ${inserted} dòng${unchangedExistingCount > 0 ? ` (giữ nguyên ${unchangedExistingCount} dòng không đổi)` : ''}.`
          : skippedApprovedCount > 0
          ? `Đã lưu ${inserted} bản ghi vào MySQL (giữ nguyên ${skippedApprovedCount} bản ghi đã duyệt trước đó).`
          : `Đã lưu thành công ${inserted} bản ghi Công tác khác vào MySQL.`,
      inserted: isUpsertMode ? inserted + updatedExistingCount : inserted,
      added: inserted,
      updated: updatedExistingCount,
      skippedExisting: skippedExistingCount,
      unchanged: unchangedExistingCount,
      skippedApproved: skippedApprovedCount,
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
router.delete(
  '/clear',
  requireAuthPermission(['ctk_kt_xoa', 'ctk_ts_xoa', 'ctk_cvht_xoa', 'ctk_cm_xoa']),
  async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { department, subgroup } = req.query as Record<string, string | undefined>;
    const hasUploadLogCols = await ensureUploadLogColumns(conn);
    const hasSoftDeleteCols = await ensureSoftDeleteColumns(conn);
    const scope = buildScopeCondition(department, subgroup);

    const whereSql = scope.isFullClear
      ? hasSoftDeleteCols
        ? 'deleted_at IS NULL AND (trang_thai_duyet IS NULL OR trang_thai_duyet <> \'DA_DUYET\')'
        : '(trang_thai_duyet IS NULL OR trang_thai_duyet <> \'DA_DUYET\')'
      : `(${scope.sql})${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''} AND (trang_thai_duyet IS NULL OR trang_thai_duyet <> 'DA_DUYET')`;

    await conn.beginTransaction();
    const [rowsBeforeDelete]: any = await conn.query(
      `SELECT * FROM thanh_toan_cong_tac_khac WHERE ${whereSql}`
    );

    if (!rowsBeforeDelete || rowsBeforeDelete.length === 0) {
      await conn.commit();
      return res.json({
        success: true,
        deleted: 0,
        message: 'Không có bản ghi chưa duyệt nào để xóa.',
      });
    }

    const dotIds = Array.from(new Set<number>((rowsBeforeDelete || []).map((r: any) => Number(r.dot_id) || 1)));
    for (const dId of dotIds) {
      if (await isDotLocked(conn, dId)) {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Kỳ thanh toán đã khóa, không thể làm trống dữ liệu.',
        });
      }
    }

    const actor = await resolveActorInfo(conn, {
      email: req.query.actor_email,
      maGV: req.query.actor_ma_gv,
      name: req.query.deleter || req.query.actor_name,
      unit: req.query.actor_unit,
    });
    const totalHours = rowsBeforeDelete.reduce((s: number, r: any) => s + (Number(r.gio_quy_chuan) || 0), 0);
    const labelScope = scope.isFullClear ? 'toàn bộ phân hệ Công tác khác' : `phân hệ ${department}`;

    const { deleted } = await softDeleteRowsAndLog(conn, hasUploadLogCols, hasSoftDeleteCols, {
      rowsToDelete: rowsBeforeDelete,
      actor,
      loaiHanhDong: 'DELETE_LOG',
      tenFile: `Lam_trong_${department || 'CTK'}`,
      ghiChu: `Làm trống ${labelScope} (${rowsBeforeDelete.length} dòng · ${Number(totalHours.toFixed(2))} giờ QC)`,
      afterLabel: 'Đã làm trống',
    });

    await conn.commit();
    res.json({
      success: true,
      deleted,
      message: `Đã chuyển ${deleted} bản ghi thuộc ${labelScope} vào Thùng rác (có thể khôi phục trong Nhật ký hệ thống).`,
    });
  } catch (err: any) {
    await conn.rollback().catch(() => {});
    console.error('Lỗi khi xóa bảng Công tác khác:', err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

/**
 * PUT /api/other-duties/:id
 * Chỉnh sửa trực tiếp 1 bản ghi Công tác khác (chặn sửa nếu đã duyệt DA_DUYET)
 */
router.put(
  '/:id',
  requireAuthPermission(['ctk_kt_sua', 'ctk_ts_sua', 'ctk_cvht_sua', 'ctk_cm_sua']),
  async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const numericId = Number(String(req.params.id || '').replace(/^other-duty-/, '').trim());
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return res.status(400).json({ success: false, message: 'ID bản ghi không hợp lệ.' });
    }

    const hasExplanationCols = await ensureExplanationColumns(conn);
    const hasUploadLogCols = await ensureUploadLogColumns(conn);
    const hasSoftDeleteCols = await ensureSoftDeleteColumns(conn);

    const [existingRows]: any = await conn.query(
      `SELECT t.*, d.kieu_tinh, CAST(d.dinh_muc_gio_qc AS DOUBLE) AS dm_he_so
       FROM thanh_toan_cong_tac_khac t
       LEFT JOIN dm_cong_tac_khac d ON t.ma_cong_viec = d.ma_cong_viec
       WHERE t.id = ?${hasSoftDeleteCols ? ' AND t.deleted_at IS NULL' : ''} LIMIT 1`,
      [numericId]
    );

    if (!existingRows || existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bản ghi Công tác khác.' });
    }

    const existing = existingRows[0];
    if (await isDotLocked(conn, Number(existing.dot_id) || 0)) {
      return res.status(403).json({
        success: false,
        message: 'Kỳ thanh toán đã khóa, không thể chỉnh sửa bản ghi.',
      });
    }
    if (existing.trang_thai_duyet === 'DA_DUYET') {
      return res.status(400).json({
        success: false,
        message: 'Bản ghi đã được duyệt thanh toán, không thể chỉnh sửa.',
      });
    }

    const body = req.body || {};
    const maCV = String(existing.ma_cong_viec || '').trim().toUpperCase();
    const isCvht = maCV === 'CVHT' || existing.phong_ban_quan_ly === 'co_van_hoc_tap';
    const isCreditMultiplier =
      existing.kieu_tinh === 'CREDIT_MULTIPLIER' || maCV === 'DAC1' || maCV === 'DAC2';

    const noiDung =
      body.noi_dung_cong_tac !== undefined
        ? String(body.noi_dung_cong_tac || '').trim().slice(0, 500) || existing.noi_dung_cong_tac
        : existing.noi_dung_cong_tac;

    const soLuong =
      body.so_luong !== undefined ? Math.max(0, Number(body.so_luong) || 0) : Number(existing.so_luong || 0);
    const soTinChi = isCreditMultiplier
      ? body.so_tin_chi !== undefined
        ? Math.max(0, Number(body.so_tin_chi) || 0)
        : Number(existing.so_tin_chi || 0)
      : Number(existing.so_tin_chi || 0);

    const lopCvht =
      body.lop_cvht !== undefined ? (body.lop_cvht ? String(body.lop_cvht).trim().slice(0, 100) : null) : existing.lop_cvht;
    const xepLoaiCvht =
      body.xep_loai_cvht !== undefined
        ? body.xep_loai_cvht
          ? String(body.xep_loai_cvht).trim().slice(0, 30)
          : null
        : existing.xep_loai_cvht;
    const soSinhVien = isCvht
      ? body.so_sinh_vien !== undefined
        ? Math.max(0, Math.round(Number(body.so_sinh_vien) || 0))
        : Number(existing.so_sinh_vien || soLuong || 0)
      : Number(existing.so_sinh_vien || 0);
    const soHocKyCvht = isCvht
      ? body.so_hoc_ky_cvht !== undefined
        ? Math.max(1, Math.round(Number(body.so_hoc_ky_cvht) || 1))
        : Number(existing.so_hoc_ky_cvht || 1)
      : Number(existing.so_hoc_ky_cvht || 1);
    const diaBanTS =
      body.dia_ban_tuyen_sinh !== undefined
        ? body.dia_ban_tuyen_sinh
          ? String(body.dia_ban_tuyen_sinh).trim().slice(0, 255)
          : null
        : existing.dia_ban_tuyen_sinh;

    const dienGiai1 =
      body.dien_giai_1 !== undefined
        ? body.dien_giai_1
          ? String(body.dien_giai_1).trim().slice(0, 500)
          : null
        : existing.dien_giai_1 ?? null;
    const dienGiai2 =
      body.dien_giai_2 !== undefined
        ? body.dien_giai_2
          ? String(body.dien_giai_2).trim().slice(0, 500)
          : null
        : existing.dien_giai_2 ?? null;
    const dienGiai3 =
      body.dien_giai_3 !== undefined
        ? body.dien_giai_3
          ? String(body.dien_giai_3).trim().slice(0, 500)
          : null
        : existing.dien_giai_3 ?? null;
    const ghiChu =
      body.ghi_chu !== undefined ? (body.ghi_chu ? String(body.ghi_chu).trim() : null) : existing.ghi_chu;

    let gioQC = Number(existing.gio_quy_chuan || 0);
    if (body.gio_quy_chuan !== undefined && body.gio_quy_chuan !== null && body.auto_recalculate === false) {
      gioQC = Math.max(0, Number(body.gio_quy_chuan) || 0);
    } else if (isCvht) {
      const computed = computeAdvisorHoursServer(xepLoaiCvht, soSinhVien || soLuong, soHocKyCvht);
      if (computed !== null) gioQC = computed;
      else if (body.gio_quy_chuan !== undefined) gioQC = Math.max(0, Number(body.gio_quy_chuan) || 0);
    } else {
      const rate = Number(existing.dm_he_so || 0);
      if (rate > 0) {
        const multiplier = isCreditMultiplier && soTinChi > 0 ? soTinChi : 1;
        gioQC = Number((rate * soLuong * multiplier).toFixed(2));
      } else if (body.gio_quy_chuan !== undefined) {
        gioQC = Math.max(0, Number(body.gio_quy_chuan) || 0);
      }
    }

    const donGia = Number(existing.don_gia || 150000);
    const thanhTien = Math.round(gioQC * donGia);

    const setFields = [
      'noi_dung_cong_tac = ?',
      'so_luong = ?',
      'so_tin_chi = ?',
      'lop_cvht = ?',
      'xep_loai_cvht = ?',
      'so_sinh_vien = ?',
      'so_hoc_ky_cvht = ?',
      'dia_ban_tuyen_sinh = ?',
      ...(hasExplanationCols ? ['dien_giai_1 = ?', 'dien_giai_2 = ?', 'dien_giai_3 = ?'] : []),
      'gio_quy_chuan = ?',
      'thanh_tien = ?',
      'ghi_chu = ?',
    ];
    const setVals = [
      noiDung,
      isCvht ? soSinhVien || soLuong : soLuong,
      soTinChi,
      lopCvht,
      xepLoaiCvht,
      soSinhVien,
      soHocKyCvht,
      diaBanTS,
      ...(hasExplanationCols ? [dienGiai1, dienGiai2, dienGiai3] : []),
      gioQC,
      thanhTien,
      ghiChu,
      numericId,
    ];

    await conn.beginTransaction();
    await conn.query(`UPDATE thanh_toan_cong_tac_khac SET ${setFields.join(', ')} WHERE id = ?`, setVals);

    // Ghi 1 dòng nhật ký điều chỉnh nguyên tử trong cùng transaction (nếu lỗi log sẽ rollback)
    const beforeComp = dbRowToComparable(existing);
    const afterComp: ComparableDutyRow = {
      maGV: beforeComp.maGV,
      hoTen: beforeComp.hoTen,
      donVi: beforeComp.donVi,
      maCV,
      noiDung: String(noiDung || '').trim(),
      soLuong: isCvht ? soSinhVien || soLuong : soLuong,
      soTinChi,
      lopCvht: String(lopCvht || '').trim(),
      xepLoaiCvht: String(xepLoaiCvht || '').trim(),
      soSinhVien,
      soHocKyCvht,
      diaBanTS: String(diaBanTS || '').trim(),
      dienGiai1: String(dienGiai1 || '').trim(),
      dienGiai2: String(dienGiai2 || '').trim(),
      dienGiai3: String(dienGiai3 || '').trim(),
      gioQC,
      ghiChu: String(ghiChu || '').trim(),
    };
    const fieldDiffs = diffComparableRows(beforeComp, afterComp);
    const actor = await resolveActorInfo(conn, {
      email: body.actor_email,
      maGV: body.actor_ma_gv,
      name: body.actor_name,
      unit: body.actor_unit || existing.don_vi,
    });
    const diffSummary = fieldDiffs.map((f) => `${f.label}: ${f.before} → ${f.after}`).join('; ');
    const logNote = `Điều chỉnh dòng ${beforeComp.maGV} (${beforeComp.hoTen}): ${diffSummary || 'Cập nhật lại thông tin'}`;
    const snapshotRow = dbRowToDetailSnapshot({
      ...existing,
      noi_dung_cong_tac: noiDung,
      so_luong: isCvht ? soSinhVien || soLuong : soLuong,
      so_tin_chi: soTinChi,
      lop_cvht: lopCvht,
      xep_loai_cvht: xepLoaiCvht,
      so_sinh_vien: soSinhVien,
      so_hoc_ky_cvht: soHocKyCvht,
      dien_giai_1: dienGiai1,
      dien_giai_2: dienGiai2,
      dien_giai_3: dienGiai3,
      gio_quy_chuan: gioQC,
      ghi_chu: ghiChu,
    });

    const editLogId = await insertAuditLogEntry(conn, hasUploadLogCols, {
      dotId: Number(existing.dot_id) || 1,
      maCongViec: maCV,
      loaiHanhDong: 'EDIT_ROW',
      tenFile: `Dieu_chinh_${maCV}_${beforeComp.maGV}`,
      soDong: 1,
      tongGioQC: gioQC,
      actor,
      ghiChu: logNote,
      chiTiet: [snapshotRow],
      thayDoi: [
        {
          action: 'updated',
          maGV: beforeComp.maGV,
          hoTen: beforeComp.hoTen,
          donVi: beforeComp.donVi,
          maCV,
          fields:
            fieldDiffs.length > 0
              ? fieldDiffs
              : [{ label: 'Cập nhật', before: 'Giữ nguyên giá trị', after: 'Lưu lại dòng' }],
        },
      ],
      hoanTac: {
        mode: 'edit_row',
        updatedRows: [
          {
            recordId: numericId,
            prev: beforeComp,
            prevDonGia: Number(existing.don_gia ?? 0) || 0,
            prevThanhTien: Number(existing.thanh_tien ?? 0) || 0,
          },
        ],
        insertedIds: [],
        softDeletedIds: [],
      },
    });
    if (!editLogId) {
      throw new Error('Không thể ghi nhật ký kiểm toán chỉnh sửa dòng; đã hoàn tác thay đổi.');
    }

    await conn.commit();

    res.json({
      success: true,
      message: `Đã cập nhật bản ghi ${existing.ma_giang_vien} (${maCV}) · ${gioQC} giờ QC.`,
      data: {
        id: numericId,
        gio_quy_chuan: gioQC,
        thanh_tien: thanhTien,
      },
    });
  } catch (err: any) {
    await conn.rollback().catch(() => {});
    console.error('Lỗi cập nhật bản ghi Công tác khác:', err);
    res.status(500).json({ success: false, message: 'Lỗi cập nhật bản ghi Công tác khác', error: err.message });
  } finally {
    conn.release();
  }
});

/**
 * POST /api/other-duties/delete-records
 * Xóa các bản ghi Công tác khác theo danh sách ID được chọn (bỏ qua dòng đã duyệt)
 */
router.post(
  '/delete-records',
  requireAuthPermission(['ctk_kt_xoa', 'ctk_ts_xoa', 'ctk_cvht_xoa', 'ctk_cm_xoa']),
  async (req, res) => {
  const conn = await pool.getConnection();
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

    await conn.beginTransaction();
    await ensureExplanationColumns(conn);
    const hasUploadLogCols = await ensureUploadLogColumns(conn);
    const hasSoftDeleteCols = await ensureSoftDeleteColumns(conn);

    const placeholders = numericIds.map(() => '?').join(', ');
    const [approvedRows]: any = await conn.query(
      `SELECT COUNT(*) AS cnt FROM thanh_toan_cong_tac_khac WHERE id IN (${placeholders})${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''} AND trang_thai_duyet = 'DA_DUYET'`,
      numericIds
    );
    const blockedApproved = Number(approvedRows?.[0]?.cnt || 0);

    const [rowsBeforeDelete]: any = await conn.query(
      `SELECT * FROM thanh_toan_cong_tac_khac
       WHERE id IN (${placeholders})${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''} AND (trang_thai_duyet IS NULL OR trang_thai_duyet <> 'DA_DUYET')`,
      numericIds
    );

    const dotIds = Array.from(new Set<number>((rowsBeforeDelete || []).map((r: any) => Number(r.dot_id) || 1)));
    for (const dId of dotIds) {
      if (await isDotLocked(conn, dId)) {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Kỳ thanh toán đã khóa, không thể xóa dữ liệu.',
        });
      }
    }

    let deleted = 0;
    if (Array.isArray(rowsBeforeDelete) && rowsBeforeDelete.length > 0) {
      const actor = await resolveActorInfo(conn, {
        email: req.body?.actor_email,
        maGV: req.body?.actor_ma_gv,
        name: req.body?.actor_name,
        unit: req.body?.actor_unit,
      });
      const codes = Array.from(
        new Set(rowsBeforeDelete.map((r: any) => String(r.ma_cong_viec || '').trim().toUpperCase()).filter(Boolean))
      );
      const totalHours = rowsBeforeDelete.reduce((s: number, r: any) => s + (Number(r.gio_quy_chuan) || 0), 0);
      const previewGvs = rowsBeforeDelete
        .slice(0, 3)
        .map((r: any) => String(r.ma_giang_vien || '').trim())
        .filter(Boolean)
        .join(', ');
      const suffixMore = rowsBeforeDelete.length > 3 ? ` +${rowsBeforeDelete.length - 3}` : '';

      const resDel = await softDeleteRowsAndLog(conn, hasUploadLogCols, hasSoftDeleteCols, {
        rowsToDelete: rowsBeforeDelete,
        actor,
        loaiHanhDong: 'DELETE_ROWS',
        tenFile: `Xoa_${rowsBeforeDelete.length}_dong_${codes[0] || 'CTK'}`,
        ghiChu: `Xóa ${rowsBeforeDelete.length} dòng (${previewGvs}${suffixMore} · ${Number(totalHours.toFixed(2))} giờ QC)`,
        afterLabel: 'Đã xóa mềm',
        extraCodes: codes.join(','),
      });
      deleted = resDel.deleted;
    }

    await conn.commit();

    res.json({
      success: true,
      deleted,
      blockedApproved,
      message:
        blockedApproved > 0
          ? `Đã xóa ${deleted} bản ghi vào Thùng rác (${blockedApproved} bản ghi đã duyệt được giữ lại).`
          : `Đã xóa ${deleted} bản ghi (có thể khôi phục tại 4. Nhật ký hệ thống → Thùng rác).`,
    });
  } catch (err: any) {
    await conn.rollback().catch(() => {});
    console.error('Lỗi khi xóa các dòng Công tác khác:', err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

/**
 * DELETE /api/other-duties/import-log/:importId
 * Thu hồi/xóa mềm toàn bộ bản ghi của 1 lượt upload theo import_id
 */
router.delete(
  '/import-log/:importId',
  requireAuthPermission(['ctk_kt_xoa', 'ctk_ts_xoa', 'ctk_cvht_xoa', 'ctk_cm_xoa', 'ctk_nk_hoan_tac']),
  async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const importId = Number(req.params.importId);
    if (!Number.isInteger(importId) || importId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã lượt upload không hợp lệ.' });
    }

    await conn.beginTransaction();
    const hasUploadLogCols = await ensureUploadLogColumns(conn);
    const hasSoftDeleteCols = await ensureSoftDeleteColumns(conn);

    const [approvedRows]: any = await conn.query(
      `SELECT COUNT(*) AS cnt FROM thanh_toan_cong_tac_khac WHERE import_id = ?${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''} AND trang_thai_duyet = 'DA_DUYET'`,
      [importId]
    );
    const blockedApproved = Number(approvedRows?.[0]?.cnt || 0);

    const [rowsBeforeDelete]: any = await conn.query(
      `SELECT * FROM thanh_toan_cong_tac_khac WHERE import_id = ?${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''} AND (trang_thai_duyet IS NULL OR trang_thai_duyet <> 'DA_DUYET')`,
      [importId]
    );

    const dotIds = Array.from(new Set<number>((rowsBeforeDelete || []).map((r: any) => Number(r.dot_id) || 1)));
    for (const dId of dotIds) {
      if (await isDotLocked(conn, dId)) {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Kỳ thanh toán đã khóa, không thể thu hồi lượt upload.',
        });
      }
    }

    const actor = await resolveActorInfo(conn, {
      email: req.query.actor_email,
      maGV: req.query.actor_ma_gv,
      name: req.query.deleter || req.query.actor_name,
      unit: req.query.actor_unit,
    });
    const stamp = new Date().toLocaleString('vi-VN');
    const marker = ` [Đã xóa dữ liệu bởi ${actor.tenNguoi} (${actor.maNguoi}) lúc ${stamp}]`;

    const [logRows]: any = await conn.query(
      `SELECT dot_id, ma_cong_viec, ten_file_goc, ghi_chu FROM lich_su_import_file WHERE id = ? LIMIT 1`,
      [importId]
    );
    const oldLog = logRows?.[0];
    let deleted = 0;

    if (Array.isArray(rowsBeforeDelete) && rowsBeforeDelete.length > 0) {
      const totalHours = rowsBeforeDelete.reduce((s: number, r: any) => s + (Number(r.gio_quy_chuan) || 0), 0);
      const codes =
        String(oldLog?.ma_cong_viec || '') ||
        Array.from(new Set(rowsBeforeDelete.map((r: any) => String(r.ma_cong_viec || '').trim().toUpperCase()).filter(Boolean))).join(',');

      const resDel = await softDeleteRowsAndLog(conn, hasUploadLogCols, hasSoftDeleteCols, {
        rowsToDelete: rowsBeforeDelete,
        actor,
        loaiHanhDong: 'DELETE_LOG',
        tenFile: String(oldLog?.ten_file_goc || `Luot_${importId}`),
        ghiChu: `Thu hồi & xóa lượt upload #${importId} (${oldLog?.ten_file_goc || ''} · ${rowsBeforeDelete.length} dòng · ${Number(totalHours.toFixed(2))} giờ QC)`,
        afterLabel: 'Đã thu hồi',
        extraCodes: codes,
      });
      deleted = resDel.deleted;
    }

    if (oldLog) {
      const currentNote = String(oldLog.ghi_chu || '');
      if (!currentNote.includes('[Đã xóa dữ liệu')) {
        const nextNote = `${currentNote}${marker}`.slice(0, 500);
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
          ? `Đã chuyển ${deleted} bản ghi thuộc lượt #${importId} vào Thùng rác (${blockedApproved} bản ghi đã duyệt được giữ lại).`
          : `Đã xóa ${deleted} bản ghi thuộc lượt #${importId} (có thể khôi phục lại từ Nhật ký).`,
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
 * Xóa mềm bản ghi Công tác khác của 1 giảng viên trong MySQL & ghi nhật ký
 */
router.delete(
  '/lecturer/:maGV',
  requireAuthPermission(['ctk_kt_xoa', 'ctk_ts_xoa', 'ctk_cvht_xoa', 'ctk_cm_xoa']),
  async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { maGV } = req.params;
    const { department, subgroup } = req.query as Record<string, string | undefined>;
    const hasUploadLogCols = await ensureUploadLogColumns(conn);
    const hasSoftDeleteCols = await ensureSoftDeleteColumns(conn);
    const scope = buildScopeCondition(department, subgroup);

    await conn.beginTransaction();
    const [rowsBeforeDelete]: any = await conn.query(
      `SELECT * FROM thanh_toan_cong_tac_khac
       WHERE ma_giang_vien = ? AND (${scope.sql})${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''} AND (trang_thai_duyet IS NULL OR trang_thai_duyet <> 'DA_DUYET')`,
      [maGV]
    );

    const dotIds = Array.from(new Set<number>((rowsBeforeDelete || []).map((r: any) => Number(r.dot_id) || 1)));
    for (const dId of dotIds) {
      if (await isDotLocked(conn, dId)) {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Kỳ thanh toán đã khóa, không thể xóa dữ liệu giảng viên.',
        });
      }
    }

    let deleted = 0;
    if (Array.isArray(rowsBeforeDelete) && rowsBeforeDelete.length > 0) {
      const actor = await resolveActorInfo(conn, {
        email: req.query.actor_email,
        maGV: req.query.actor_ma_gv,
        name: req.query.deleter || req.query.actor_name,
        unit: req.query.actor_unit,
      });
      const totalHours = rowsBeforeDelete.reduce((s: number, r: any) => s + (Number(r.gio_quy_chuan) || 0), 0);
      const resDel = await softDeleteRowsAndLog(conn, hasUploadLogCols, hasSoftDeleteCols, {
        rowsToDelete: rowsBeforeDelete,
        actor,
        loaiHanhDong: 'DELETE_ROWS',
        tenFile: `Xoa_GV_${maGV}`,
        ghiChu: `Xóa ${rowsBeforeDelete.length} dòng Công tác khác của GV ${maGV} (${Number(totalHours.toFixed(2))} giờ QC)`,
        afterLabel: 'Đã xóa mềm',
      });
      deleted = resDel.deleted;
    }

    await conn.commit();
    res.json({
      success: true,
      deleted,
      message: `Đã xóa ${deleted} bản ghi của giảng viên ${maGV} (có thể khôi phục từ Nhật ký hệ thống).`,
    });
  } catch (err: any) {
    await conn.rollback().catch(() => {});
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

/**
 * POST /api/other-duties/restore
 * Khôi phục bản ghi đã xóa mềm (theo recordIds hoặc logId) & ghi nhận dòng RESTORE vào Nhật ký
 */
router.post('/restore', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const caller = await resolveCallerScope(conn, req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng xác thực tài khoản trước khi khôi phục dữ liệu.',
      });
    }
    if (caller.isGiangVien) {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản Giảng viên không có quyền khôi phục dữ liệu từ Thùng rác.',
      });
    }

    const {
      recordIds = [],
      logId,
      conflictStrategy = 'block',
      actor_email,
      actor_ma_gv,
      actor_name,
      actor_unit,
    } = req.body || {};

    await conn.beginTransaction();
    const hasUploadLogCols = await ensureUploadLogColumns(conn);
    const hasSoftDeleteCols = await ensureSoftDeleteColumns(conn);
    if (!hasSoftDeleteCols) {
      await conn.commit();
      return res.status(400).json({ success: false, message: 'CSDL chưa hỗ trợ xóa mềm.' });
    }

    const importerJoinCols = hasUploadLogCols
      ? "COALESCE(NULLIF(imp.email_nguoi_thuc_hien, ''), imp_u.email) AS importer_email, COALESCE(NULLIF(imp.ma_nguoi_thuc_hien, ''), imp_u.ma_nhan_su) AS importer_ma_gv"
      : 'imp_u.email AS importer_email, imp_u.ma_nhan_su AS importer_ma_gv';

    let rowsToRestore: any[] = [];
    const numericLogId = Number(logId);
    if (Number.isInteger(numericLogId) && numericLogId > 0) {
      const [found]: any = await conn.query(
        `SELECT t.*, ${importerJoinCols}
         FROM thanh_toan_cong_tac_khac t
         LEFT JOIN lich_su_import_file imp ON t.import_id = imp.id
         LEFT JOIN nguoi_dung imp_u ON imp.nguoi_import_id = imp_u.id
         WHERE t.deleted_at IS NOT NULL AND (t.delete_batch_id = ? OR t.import_id = ?)`,
        [numericLogId, numericLogId]
      );
      rowsToRestore = found || [];
    } else if (Array.isArray(recordIds) && recordIds.length > 0) {
      const numericIds = Array.from(
        new Set(
          recordIds
            .map((id: any) => Number(String(id || '').replace(/^other-duty-/, '').trim()))
            .filter((n: number) => Number.isInteger(n) && n > 0)
        )
      );
      if (numericIds.length > 0) {
        const placeholders = numericIds.map(() => '?').join(', ');
        const [found]: any = await conn.query(
          `SELECT t.*, ${importerJoinCols}
           FROM thanh_toan_cong_tac_khac t
           LEFT JOIN lich_su_import_file imp ON t.import_id = imp.id
           LEFT JOIN nguoi_dung imp_u ON imp.nguoi_import_id = imp_u.id
           WHERE t.deleted_at IS NOT NULL AND t.id IN (${placeholders})`,
          numericIds
        );
        rowsToRestore = found || [];
      }
    }

    if (rowsToRestore.length === 0) {
      await conn.commit();
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy bản ghi đã xóa nào để khôi phục.',
      });
    }

    // Kiểm tra phân quyền từng bản ghi chuẩn backend
    const unauthorizedRows = rowsToRestore.filter((r: any) => !matchesCallerTrashRow(caller, r));
    if (unauthorizedRows.length > 0) {
      await conn.rollback();
      return res.status(403).json({
        success: false,
        message: `Bạn không có quyền khôi phục ${unauthorizedRows.length} bản ghi thuộc phạm vi hoặc tài khoản khác.`,
      });
    }

    const dotIds = Array.from(new Set<number>(rowsToRestore.map((r: any) => Number(r.dot_id) || 1)));
    for (const dId of dotIds) {
      if (await isDotLocked(conn, dId)) {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Kỳ thanh toán đã khóa, không thể khôi phục dữ liệu.',
        });
      }
    }

    // Kiểm tra xung đột khóa trùng với dữ liệu đang hiệu lực (deleted_at IS NULL)
    const dutyCodes = Array.from(
      new Set(rowsToRestore.map((r: any) => String(r.ma_cong_viec || '').trim().toUpperCase()).filter(Boolean))
    );
    const dotPh = dotIds.map(() => '?').join(', ');
    const codePh = dutyCodes.length > 0 ? dutyCodes.map(() => '?').join(', ') : '?';
    const [activeExistingRows]: any = await conn.query(
      `SELECT * FROM thanh_toan_cong_tac_khac
       WHERE dot_id IN (${dotPh})
         AND ma_cong_viec IN (${codePh})
         AND deleted_at IS NULL`,
      [...dotIds, ...(dutyCodes.length > 0 ? dutyCodes : [''])]
    );

    const activeByKey = new Map<string, any[]>();
    for (const ar of activeExistingRows || []) {
      const k = `${Number(ar.dot_id) || 1}|${buildDutyMatchKey(
        ar.ma_giang_vien,
        ar.ma_cong_viec,
        ar.don_vi,
        ar.lop_cvht
      )}`;
      const list = activeByKey.get(k) || [];
      list.push(ar);
      activeByKey.set(k, list);
    }

    const conflicts: Array<{
      trashId: number;
      maGV: string;
      hoTen: string;
      donVi: string;
      maCV: string;
      lopCVHT?: string;
      trashSoLuong: number;
      trashGioQC: number;
      activeId: number;
      activeSoLuong: number;
      activeGioQC: number;
      activeApproved: boolean;
    }> = [];
    const conflictingTrashIds = new Set<number>();
    const activeRowsToReplaceMap = new Map<number, any>();

    for (const tr of rowsToRestore) {
      const k = `${Number(tr.dot_id) || 1}|${buildDutyMatchKey(
        tr.ma_giang_vien,
        tr.ma_cong_viec,
        tr.don_vi,
        tr.lop_cvht
      )}`;
      const matches = activeByKey.get(k) || [];
      if (matches.length > 0) {
        const primary = matches[0];
        const hasApproved = matches.some((m: any) => m.trang_thai_duyet === 'DA_DUYET');
        conflictingTrashIds.add(Number(tr.id));
        conflicts.push({
          trashId: Number(tr.id),
          maGV: String(tr.ma_giang_vien || ''),
          hoTen: String(tr.ho_ten || ''),
          donVi: String(tr.don_vi || ''),
          maCV: String(tr.ma_cong_viec || ''),
          lopCVHT: tr.lop_cvht || undefined,
          trashSoLuong: Number(tr.so_luong ?? 0),
          trashGioQC: Number(tr.gio_quy_chuan ?? 0),
          activeId: Number(primary.id),
          activeSoLuong: Number(primary.so_luong ?? 0),
          activeGioQC: Number(primary.gio_quy_chuan ?? 0),
          activeApproved: hasApproved,
        });
        for (const m of matches) {
          activeRowsToReplaceMap.set(Number(m.id), m);
        }
      }
    }

    const strategy: 'block' | 'replace_active' | 'skip_conflicts' =
      conflictStrategy === 'replace_active' || conflictStrategy === 'skip_conflicts'
        ? conflictStrategy
        : 'block';

    if (conflicts.length > 0) {
      if (strategy === 'block') {
        await conn.rollback();
        const approvedConflictCount = conflicts.filter((c) => c.activeApproved).length;
        return res.status(409).json({
          success: false,
          code: 'RESTORE_CONFLICT',
          conflicts,
          approvedConflictCount,
          message: `Phát hiện ${conflicts.length} bản ghi trong Thùng rác trùng với dữ liệu đang hiệu lực trên hệ thống (tránh tạo dòng trùng lặp).`,
        });
      }

      if (strategy === 'replace_active') {
        const activeList = Array.from(activeRowsToReplaceMap.values());
        const lockedActives = activeList.filter((m: any) => m.trang_thai_duyet === 'DA_DUYET');
        if (lockedActives.length > 0) {
          await conn.rollback();
          return res.status(409).json({
            success: false,
            code: 'RESTORE_CONFLICT_APPROVED',
            conflicts,
            approvedConflictCount: lockedActives.length,
            message: `Không thể ghi đè vì có ${lockedActives.length} bản ghi đang hiệu lực đã được duyệt thanh toán (DA_DUYET).`,
          });
        }
        const actorForReplace = await resolveActorInfo(conn, {
          email: caller.email || actor_email,
          maGV: caller.maNhanSu || actor_ma_gv,
          name: caller.hoTen || actor_name,
          unit: caller.donVi || actor_unit,
        });
        await softDeleteRowsAndLog(conn, hasUploadLogCols, hasSoftDeleteCols, {
          rowsToDelete: activeList,
          actor: actorForReplace,
          loaiHanhDong: 'DELETE_ROWS',
          tenFile: `Thay_the_khi_khoi_phuc_${activeList.length}_dong`,
          ghiChu: `Tự động chuyển ${activeList.length} dòng trùng hiện hành vào Thùng rác trước khi khôi phục dữ liệu cũ`,
          afterLabel: 'Bị thay khi khôi phục',
          extraCodes: dutyCodes.join(','),
        });
      } else if (strategy === 'skip_conflicts') {
        rowsToRestore = rowsToRestore.filter((r: any) => !conflictingTrashIds.has(Number(r.id)));
        if (rowsToRestore.length === 0) {
          await conn.rollback();
          return res.status(409).json({
            success: false,
            code: 'RESTORE_CONFLICT',
            conflicts,
            message: 'Tất cả bản ghi được chọn đều đang trùng với dữ liệu hiệu lực nên không thể khôi phục thêm.',
          });
        }
      }
    }

    const ids = rowsToRestore.map((r: any) => Number(r.id));
    const placeholders = ids.map(() => '?').join(', ');
    const [updRes]: any = await conn.query(
      `UPDATE thanh_toan_cong_tac_khac
       SET deleted_at = NULL, deleted_by_ma = NULL, deleted_by_ten = NULL, delete_batch_id = NULL
       WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`,
      ids
    );
    const restored = Number(updRes?.affectedRows || 0);

    if (restored > 0) {
      const actor = await resolveActorInfo(conn, {
        email: caller.email || actor_email,
        maGV: caller.maNhanSu || actor_ma_gv,
        name: caller.hoTen || actor_name,
        unit: caller.donVi || actor_unit,
      });
      const codes = Array.from(
        new Set(rowsToRestore.map((r: any) => String(r.ma_cong_viec || '').trim().toUpperCase()).filter(Boolean))
      ).join(',');
      const totalHours = rowsToRestore.reduce((s: number, r: any) => s + (Number(r.gio_quy_chuan) || 0), 0);

      const restoreLogId = await insertAuditLogEntry(conn, hasUploadLogCols, {
        dotId: Number(rowsToRestore[0].dot_id) || 1,
        maCongViec: codes,
        loaiHanhDong: 'RESTORE',
        tenFile: Number.isInteger(numericLogId) && numericLogId > 0 ? `Khoi_phuc_luot_${numericLogId}` : `Khoi_phuc_${restored}_dong`,
        soDong: restored,
        tongGioQC: totalHours,
        actor,
        ghiChu: `Khôi phục ${restored} bản ghi từ Thùng rác (${Number(totalHours.toFixed(2))} giờ QC)${
          conflicts.length > 0 && strategy === 'skip_conflicts' ? ` · Bỏ qua ${conflicts.length} dòng trùng` : ''
        }${conflicts.length > 0 && strategy === 'replace_active' ? ` · Đã thay ${activeRowsToReplaceMap.size} dòng trùng` : ''}`,
        chiTiet: rowsToRestore.map(dbRowToDetailSnapshot),
        thayDoi: rowsToRestore.map((r: any) => {
          const comp = dbRowToComparable(r);
          return {
            action: 'added',
            maGV: comp.maGV,
            hoTen: comp.hoTen,
            donVi: comp.donVi,
            maCV: comp.maCV,
            fields: [
              { label: 'Số lượng', before: 'Đã xóa mềm', after: fmtNumDiff(comp.soLuong) },
              { label: 'Giờ QC', before: '0', after: fmtNumDiff(comp.gioQC) },
            ],
          };
        }),
      });
      if (!restoreLogId) {
        throw new Error('Không thể ghi nhật ký khôi phục; đã hoàn tác giao dịch.');
      }
    }

    await conn.commit();
    res.json({
      success: true,
      restored,
      skippedConflicts: strategy === 'skip_conflicts' ? conflicts.length : 0,
      replacedConflicts: strategy === 'replace_active' ? activeRowsToReplaceMap.size : 0,
      message: `Đã khôi phục thành công ${restored} bản ghi trở lại hệ thống.`,
    });
  } catch (err: any) {
    await conn.rollback().catch(() => {});
    console.error('Lỗi khôi phục dữ liệu Công tác khác:', err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

/**
 * POST /api/other-duties/purge-trash
 * Chuyển sang kho lưu trữ lạnh (Archive) và dọn khỏi Thùng rác — chỉ Super Admin & kỳ chưa khóa
 */
router.post('/purge-trash', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const caller = await resolveCallerScope(conn, req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng xác thực tài khoản trước khi thao tác.',
      });
    }
    if (!caller.isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Chỉ Quản trị viên hệ thống (Super Admin) mới có quyền lưu trữ & xóa khỏi Thùng rác.',
      });
    }

    const rawIds: any[] = Array.isArray(req.body?.recordIds) ? req.body.recordIds : [];
    const numericIds = Array.from(
      new Set(rawIds.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0))
    );
    if (numericIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Không có ID hợp lệ để xóa khỏi Thùng rác.' });
    }
    const hasSoftDeleteCols = await ensureSoftDeleteColumns(conn);
    const hasUploadLogCols = await ensureUploadLogColumns(conn);
    if (!hasSoftDeleteCols) {
      return res.status(400).json({ success: false, message: 'CSDL chưa hỗ trợ xóa mềm.' });
    }

    await conn.beginTransaction();

    const placeholders = numericIds.map(() => '?').join(', ');
    const [targetRows]: any = await conn.query(
      `SELECT * FROM thanh_toan_cong_tac_khac WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`,
      numericIds
    );

    if (!targetRows || targetRows.length === 0) {
      await conn.commit();
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy bản ghi đã xóa mềm nào tương ứng trong Thùng rác.',
      });
    }

    const approvedRows = targetRows.filter((r: any) => r.trang_thai_duyet === 'DA_DUYET');
    if (approvedRows.length > 0) {
      await conn.rollback();
      return res.status(403).json({
        success: false,
        message: `Có ${approvedRows.length} bản ghi mang trạng thái Đã duyệt (DA_DUYET); hệ thống tuyệt đối không cho phép xóa khỏi Thùng rác.`,
      });
    }

    const dotIds = Array.from(new Set<number>(targetRows.map((r: any) => Number(r.dot_id) || 1)));
    for (const dId of dotIds) {
      if (await isDotLocked(conn, dId)) {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Kỳ thanh toán đã khóa sổ, không thể xóa dữ liệu khỏi Thùng rác để bảo toàn đối soát.',
        });
      }
    }

    const actor = await resolveActorInfo(conn, {
      email: caller.email || req.body?.actor_email,
      maGV: caller.maNhanSu || req.body?.actor_ma_gv,
      name: caller.hoTen || req.body?.actor_name,
      unit: caller.donVi || req.body?.actor_unit,
    });

    // Lưu bản sao vào Kho lưu trữ lạnh (thanh_toan_cong_tac_khac_archive) trước khi xóa khỏi bảng chính
    const archiveReady = await ensureArchiveTable(conn);
    if (!archiveReady) {
      throw new Error('Không thể khởi tạo bảng lưu trữ lịch sử (Archive).');
    }

    const [srcCols]: any = await conn.query('SHOW COLUMNS FROM thanh_toan_cong_tac_khac');
    const colNames = (srcCols || []).map((c: any) => `\`${String(c.Field)}\``);
    const targetIds = targetRows.map((r: any) => Number(r.id));
    const targetPh = targetIds.map(() => '?').join(', ');

    await conn.query(
      `INSERT INTO thanh_toan_cong_tac_khac_archive (${colNames.join(', ')}, archived_at, archived_by_ma, archived_by_ten, archive_reason)
       SELECT ${colNames.join(', ')}, NOW(), ?, ?, ?
       FROM thanh_toan_cong_tac_khac
       WHERE id IN (${targetPh}) AND deleted_at IS NOT NULL
       ON DUPLICATE KEY UPDATE
         archived_at = VALUES(archived_at),
         archived_by_ma = VALUES(archived_by_ma),
         archived_by_ten = VALUES(archived_by_ten),
         archive_reason = VALUES(archive_reason)`,
      [actor.maNguoi || null, actor.tenNguoi || null, 'PURGE_TRASH', ...targetIds]
    );

    const codes = Array.from(
      new Set(targetRows.map((r: any) => String(r.ma_cong_viec || '').trim().toUpperCase()).filter(Boolean))
    ).join(',');
    const totalHours = targetRows.reduce((s: number, r: any) => s + (Number(r.gio_quy_chuan) || 0), 0);

    const logId = await insertAuditLogEntry(conn, hasUploadLogCols, {
      dotId: Number(targetRows[0].dot_id) || 1,
      maCongViec: codes,
      loaiHanhDong: 'DELETE_LOG',
      tenFile: `Luu_tru_Archive_${targetRows.length}_dong`,
      soDong: targetRows.length,
      tongGioQC: totalHours,
      actor,
      ghiChu: `Chuyển ${targetRows.length} bản ghi từ Thùng rác sang Kho lưu trữ lạnh (Archive) và dọn khỏi bảng chính (${Number(totalHours.toFixed(2))} giờ QC)`,
      chiTiet: targetRows.map(dbRowToDetailSnapshot),
      thayDoi: targetRows.map((r: any) => {
        const comp = dbRowToComparable(r);
        return {
          action: 'deleted',
          maGV: comp.maGV,
          hoTen: comp.hoTen,
          donVi: comp.donVi,
          maCV: comp.maCV,
          fields: [
            { label: 'Thùng rác → Archive', before: fmtNumDiff(comp.soLuong), after: 'Đã lưu trữ lạnh' },
            { label: 'Giờ QC', before: fmtNumDiff(comp.gioQC), after: 'Đã lưu trữ' },
          ],
        };
      }),
    });
    if (!logId) {
      throw new Error('Không thể ghi nhật ký kiểm toán khi dọn Thùng rác.');
    }

    const [delRes]: any = await conn.query(
      `DELETE FROM thanh_toan_cong_tac_khac WHERE id IN (${targetPh}) AND deleted_at IS NOT NULL`,
      targetIds
    );
    const purged = Number(delRes?.affectedRows || 0);

    await conn.commit();

    res.json({
      success: true,
      purged,
      archived: purged,
      message: `Đã lưu trữ lạnh ${purged} bản ghi vào Archive và dọn khỏi Thùng rác.`,
    });
  } catch (err: any) {
    await conn.rollback().catch(() => {});
    console.error('Lỗi khi lưu trữ & dọn Thùng rác:', err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

/**
 * POST /api/other-duties/rollback-log/:logId
 * Hoàn tác 1 lượt Ghi đè / Import điều chỉnh / Chỉnh sửa dòng về trạng thái Trước đó
 */
router.post(
  '/rollback-log/:logId',
  requireAuthPermission(['ctk_nk_hoan_tac', 'ctk_nk_khoi_phuc']),
  async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const logId = Number(req.params.logId);
    if (!Number.isInteger(logId) || logId <= 0) {
      return res.status(400).json({ success: false, message: 'ID lượt nhật ký không hợp lệ.' });
    }

    await conn.beginTransaction();

    const hasUploadLogCols = await ensureUploadLogColumns(conn);
    const hasExplanationCols = await ensureExplanationColumns(conn);
    const hasSoftDeleteCols = await ensureSoftDeleteColumns(conn);

    if (!hasUploadLogCols) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'CSDL chưa bật lưu vết hoàn tác.' });
    }

    const [[logRow]]: any = await conn.query(
      'SELECT * FROM lich_su_import_file WHERE id = ? AND phan_he = ? LIMIT 1',
      [logId, 'CONG_TAC_KHAC']
    );
    if (!logRow) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: `Không tìm thấy lượt nhật ký #${logId}.` });
    }
    if (Number(logRow.da_hoan_tac) === 1) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: `Lượt #${logId} đã được hoàn tác trước đó.` });
    }
    if (!logRow.hoan_tac_json) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: `Lượt #${logId} không có dữ liệu hoàn tác.` });
    }

    const dotId = Number(logRow.dot_id) || 1;
    if (await isDotLocked(conn, dotId)) {
      await conn.rollback();
      return res.status(403).json({ success: false, message: 'Kỳ thanh toán đã khóa, không thể hoàn tác dữ liệu.' });
    }

    let payload: {
      mode?: string;
      updatedRows?: Array<{
        recordId: number;
        prev: ComparableDutyRow;
        prevDonGia?: number;
        prevThanhTien?: number;
      }>;
      insertedIds?: number[];
      softDeletedIds?: number[];
    } = {};
    try {
      payload = JSON.parse(logRow.hoan_tac_json) || {};
    } catch {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Dữ liệu hoàn tác bị lỗi định dạng.' });
    }

    const actor = await resolveActorInfo(conn, {
      email: req.body?.actor_email,
      maGV: req.body?.actor_ma_gv,
      name: req.body?.actor_name,
      unit: req.body?.actor_unit,
    });

    const revertedChanges: LogChangeEntry[] = [];
    const revertedSnapshots: any[] = [];
    let revertedUpdates = 0;
    let removedInserted = 0;
    let restoredDeleted = 0;
    let skippedApproved = 0;

    // 1. Hoàn tác các dòng đã bị UPDATE đè
    for (const item of payload.updatedRows || []) {
      const recId = Number(item.recordId);
      if (!Number.isInteger(recId) || recId <= 0 || !item.prev) continue;
      const [[cur]]: any = await conn.query('SELECT * FROM thanh_toan_cong_tac_khac WHERE id = ? LIMIT 1', [recId]);
      if (!cur) continue;
      if (cur.trang_thai_duyet === 'DA_DUYET') {
        skippedApproved++;
        continue;
      }

      const curComp = dbRowToComparable(cur);
      const p = item.prev;
      const updFields = [
        'ho_ten = ?', 'don_vi = ?', 'noi_dung_cong_tac = ?', 'so_luong = ?', 'so_tin_chi = ?',
        'lop_cvht = ?', 'xep_loai_cvht = ?', 'so_sinh_vien = ?', 'so_hoc_ky_cvht = ?', 'dia_ban_tuyen_sinh = ?',
        ...(hasExplanationCols ? ['dien_giai_1 = ?', 'dien_giai_2 = ?', 'dien_giai_3 = ?'] : []),
        'gio_quy_chuan = ?', 'don_gia = ?', 'thanh_tien = ?', 'ghi_chu = ?',
      ];
      const updVals = [
        p.hoTen,
        p.donVi,
        p.noiDung,
        p.soLuong,
        p.soTinChi,
        p.lopCvht || null,
        p.xepLoaiCvht || null,
        p.soSinhVien || 0,
        p.soHocKyCvht || 1,
        p.diaBanTS || null,
        ...(hasExplanationCols ? [p.dienGiai1 || null, p.dienGiai2 || null, p.dienGiai3 || null] : []),
        p.gioQC,
        Number(item.prevDonGia ?? cur.don_gia ?? 0) || 0,
        Number(item.prevThanhTien ?? Number((p.gioQC * (Number(item.prevDonGia ?? cur.don_gia ?? 0) || 0)).toFixed(0))) || 0,
        p.ghiChu || null,
        recId,
      ];
      await conn.query(`UPDATE thanh_toan_cong_tac_khac SET ${updFields.join(', ')} WHERE id = ?`, updVals);
      revertedUpdates++;

      const fieldsDiff = diffComparableRows(curComp, p);
      revertedChanges.push({
        action: 'updated',
        maGV: p.maGV,
        hoTen: p.hoTen,
        donVi: p.donVi,
        maCV: p.maCV,
        fields:
          fieldsDiff.length > 0
            ? fieldsDiff
            : [{ label: 'Hoàn tác', before: fmtNumDiff(curComp.gioQC), after: fmtNumDiff(p.gioQC) }],
      });
      revertedSnapshots.push({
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
        ghiChu: p.ghiChu || undefined,
      });
    }

    // 2. Xóa mềm các dòng mới được chèn thêm bởi lượt import này
    const insIds = Array.from(new Set((payload.insertedIds || []).map((n) => Number(n)).filter((n) => n > 0)));
    if (insIds.length > 0) {
      const ph = insIds.map(() => '?').join(', ');
      const [curInsRows]: any = await conn.query(
        `SELECT * FROM thanh_toan_cong_tac_khac WHERE id IN (${ph})${hasSoftDeleteCols ? ' AND deleted_at IS NULL' : ''}`,
        insIds
      );
      const unapprovedInsIds: number[] = [];
      for (const r of curInsRows || []) {
        if (r.trang_thai_duyet === 'DA_DUYET') {
          skippedApproved++;
          continue;
        }
        unapprovedInsIds.push(Number(r.id));
        revertedChanges.push({
          action: 'deleted',
          maGV: r.ma_giang_vien || '',
          hoTen: r.ho_ten || '',
          donVi: r.don_vi || '',
          maCV: r.ma_cong_viec || '',
          fields: [
            { label: 'Số lượng (Hoàn tác thêm mới)', before: fmtNumDiff(Number(r.so_luong || 0)), after: '0 (Gỡ bỏ)' },
            { label: 'Giờ QC', before: fmtNumDiff(Number(r.gio_quy_chuan || 0)), after: '0' },
          ],
        });
      }
      if (unapprovedInsIds.length > 0) {
        const uph = unapprovedInsIds.map(() => '?').join(', ');
        if (hasSoftDeleteCols) {
          const [delRes]: any = await conn.query(
            `UPDATE thanh_toan_cong_tac_khac SET deleted_at = NOW(), deleted_by_ma = ?, deleted_by_ten = ? WHERE id IN (${uph}) AND deleted_at IS NULL`,
            [actor.maNguoi || null, actor.tenNguoi || null, ...unapprovedInsIds]
          );
          removedInserted += Number(delRes?.affectedRows || 0);
        } else {
          const [delRes]: any = await conn.query(
            `DELETE FROM thanh_toan_cong_tac_khac WHERE id IN (${uph})`,
            unapprovedInsIds
          );
          removedInserted += Number(delRes?.affectedRows || 0);
        }
      }
    }

    // 3. Khôi phục các dòng bị xóa mềm do replace_scope = 'unit' (nếu có)
    const delIds = Array.from(new Set((payload.softDeletedIds || []).map((n) => Number(n)).filter((n) => n > 0)));
    if (delIds.length > 0 && hasSoftDeleteCols) {
      const ph = delIds.map(() => '?').join(', ');
      const [restRows]: any = await conn.query(
        `SELECT * FROM thanh_toan_cong_tac_khac WHERE id IN (${ph}) AND deleted_at IS NOT NULL`,
        delIds
      );
      if ((restRows || []).length > 0) {
        const [restRes]: any = await conn.query(
          `UPDATE thanh_toan_cong_tac_khac SET deleted_at = NULL, deleted_by_ma = NULL, deleted_by_ten = NULL, delete_batch_id = NULL WHERE id IN (${ph}) AND deleted_at IS NOT NULL`,
          delIds
        );
        restoredDeleted += Number(restRes?.affectedRows || 0);
        for (const r of restRows || []) {
          revertedChanges.push({
            action: 'added',
            maGV: r.ma_giang_vien || '',
            hoTen: r.ho_ten || '',
            donVi: r.don_vi || '',
            maCV: r.ma_cong_viec || '',
            fields: [
              { label: 'Khôi phục bản ghi cũ', before: 'Đã thay thế', after: fmtNumDiff(Number(r.so_luong || 0)) },
              { label: 'Giờ QC', before: '0', after: fmtNumDiff(Number(r.gio_quy_chuan || 0)) },
            ],
          });
          revertedSnapshots.push(dbRowToDetailSnapshot(r));
        }
      }
    }

    await conn.query('UPDATE lich_su_import_file SET da_hoan_tac = 1 WHERE id = ?', [logId]);

    const totalTouched = revertedUpdates + removedInserted + restoredDeleted;
    const summaryParts: string[] = [];
    if (revertedUpdates > 0) summaryParts.push(`Hoàn tác ${revertedUpdates} dòng đè`);
    if (restoredDeleted > 0) summaryParts.push(`Khôi phục ${restoredDeleted} dòng cũ`);
    if (removedInserted > 0) summaryParts.push(`Gỡ ${removedInserted} dòng thêm mới`);

    const totalHours = revertedSnapshots.reduce((s, r) => s + (Number(r.tongTietQC) || 0), 0);
    await insertAuditLogEntry(conn, hasUploadLogCols, {
      dotId,
      maCongViec: String(logRow.ma_cong_viec || ''),
      loaiHanhDong: 'RESTORE',
      tenFile: `Hoan_tac_luot_${logId}_${String(logRow.ten_file_goc || '').slice(0, 80)}`,
      soDong: revertedSnapshots.length || totalTouched,
      tongGioQC: totalHours,
      actor,
      ghiChu: `Hoàn tác lượt #${logId} (${summaryParts.join(', ') || 'Không có dòng chưa duyệt thay đổi'})`,
      chiTiet: revertedSnapshots,
      thayDoi: revertedChanges,
    });

    await conn.commit();

    res.json({
      success: true,
      revertedUpdates,
      removedInserted,
      restoredDeleted,
      skippedApproved,
      message:
        totalTouched > 0
          ? `Đã hoàn tác lượt #${logId}: ${summaryParts.join(', ')}.${skippedApproved > 0 ? ` (Giữ nguyên ${skippedApproved} dòng đã duyệt)` : ''}`
          : skippedApproved > 0
          ? `Không có bản ghi nào được hoàn tác vì ${skippedApproved} dòng đã duyệt thanh toán.`
          : `Lượt #${logId} không có thay đổi nào cần hoàn tác thêm.`,
    });
  } catch (err: any) {
    await conn.rollback().catch(() => {});
    console.error('Lỗi hoàn tác lượt nhật ký:', err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

export default router;
