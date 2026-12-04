import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDepartmentExcelTemplateBytes,
  TemplateLiveData,
  TemplatePersonnelItem,
} from '../src/utils/excelTemplateGenerator';
import { DepartmentUnit } from '../src/types/index';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const loadLiveDataFromMySqlIfAvailable = async (): Promise<TemplateLiveData | undefined> => {
  try {
    const { pool } = await import('../server/db.js');
    const [uRows]: any = await pool.query(`
      SELECT u.ma_nhan_su AS maNhanSu, u.ho_ten AS hoTen, u.hoc_ham AS hocHam, u.hoc_vi AS hocVi, d.ten_don_vi AS donVi
      FROM nguoi_dung u
      LEFT JOIN don_vi d ON u.don_vi_id = d.id
      ORDER BY u.id ASC
    `);
    const [dRows]: any = await pool.query(`
      SELECT id, stt_hien_thi AS stt, ma_cv AS maCV, ma_hien_thi AS displayCode,
             ten_cv AS tenCV, nhom_hien_thi AS nhomCV, nhom_cong_tac AS nhomCongTacDb,
             dieu_kien_tinh AS dieuKien, CAST(dinh_muc_gio_qc AS DOUBLE) AS heSoQuyDoi,
             kieu_tinh AS kieuTinh, don_vi_quan_ly AS donViQuanLy, trang_thai AS trangThai, ghi_chu AS ghiChu
      FROM dm_cong_tac_khac
      ORDER BY stt_hien_thi ASC, id ASC
    `);

    const liveData: TemplateLiveData = {};
    if (Array.isArray(uRows) && uRows.length > 0) {
      liveData.personnelList = uRows
        .filter((u: any) => u?.maNhanSu && u?.hoTen)
        .map((u: any): TemplatePersonnelItem => ({
          maNhanSu: String(u.maNhanSu).trim(),
          hoTen: String(u.hoTen).trim(),
          hocVi: `${u.hocHam || ''} ${u.hocVi || ''}`.trim() || 'ThS',
          donVi: String(u.donVi || '').trim() || 'Trường ĐH Tây Đô',
        }));
    }
    if (Array.isArray(dRows) && dRows.length > 0) {
      liveData.jobDuties = dRows.map((r: any) => ({
        id: `cv-${r.id}`,
        stt: Number(r.stt) || Number(r.id),
        maCV: r.maCV,
        displayCode: r.displayCode || r.maCV,
        tenCV: r.tenCV,
        nhomCV: r.nhomCV || r.nhomCongTacDb || 'Công tác khác',
        nhomCongTacDb: r.nhomCongTacDb,
        dieuKien: r.dieuKien || '1 lần',
        heSoQuyDoi: Number(r.heSoQuyDoi) || 0,
        kieuTinh: r.kieuTinh || 'STANDARD',
        donViQuanLy: r.donViQuanLy || 'khac',
        trangThai: r.trangThai || 'active',
        ghiChu: r.ghiChu || '',
      }));
    }
    await pool.end().catch(() => {});
    return liveData;
  } catch {
    return undefined;
  }
};

interface TemplateBuildTarget {
  dept: DepartmentUnit;
  nckhTab?: 'all' | 'bai_bao' | 'seminar' | 'de_tai';
  aliases: string[];
}

const TARGETS: TemplateBuildTarget[] = [
  {
    dept: 'dao_tao',
    aliases: ['Mau_Thanh_Toan_Gio_Giang_TDU.xlsx', 'Mau_Ke_Khai_Tong_Hop_TDU.xlsx'],
  },
  {
    dept: 'khao_thi',
    aliases: ['Mau_Khao_Thi_Coi_Cham_Thi_TDU.xlsx'],
  },
  {
    dept: 'do_an',
    aliases: ['Mau_Do_An_Khoa_Luan_Tot_Nghiep_TDU.xlsx'],
  },
  {
    dept: 'nckh',
    nckhTab: 'bai_bao',
    aliases: ['Mau_NCKH_Bai_Bao_Khoa_Hoc_TDU.xlsx', 'Mau_Bai_Bao_Khoa_Hoc_TDU.xlsx'],
  },
  {
    dept: 'nckh',
    nckhTab: 'seminar',
    aliases: ['Mau_NCKH_Seminar_Chuyen_De_TDU.xlsx', 'Mau_Seminar_Chuyen_De_TDU.xlsx'],
  },
  {
    dept: 'nckh',
    nckhTab: 'de_tai',
    aliases: [
      'Mau_NCKH_De_Tai_Nghien_Cuu_TDU.xlsx',
      'Mau_NCKH_Sau_Dai_Hoc_TDU_2026_2027.xlsx',
      'Mau_NCKH_Sau_Dai_Hoc_TDU.xlsx',
    ],
  },
  {
    dept: 'co_van_hoc_tap',
    aliases: ['Mau_Co_Van_Hoc_Tap_TDU.xlsx'],
  },
  {
    dept: 'tuyen_sinh',
    aliases: ['Mau_Tuyen_Sinh_Truyen_Thong_TDU.xlsx'],
  },
  {
    dept: 'cong_tac_khac',
    aliases: ['Mau_Cong_Tac_Kiem_Nhiem_DBCL_TDU.xlsx'],
  },
];

const main = async () => {
  const periodName = 'Học kỳ 1 2026-2027';
  const liveData = await loadLiveDataFromMySqlIfAvailable();
  console.log(
    `Loaded personnel: ${liveData?.personnelList?.length ?? 'fallback directory'}, job duties: ${liveData?.jobDuties?.length ?? 'fallback catalog'}`
  );

  const targetDirs = [
    path.join(rootDir, 'public', 'templates'),
    path.join(rootDir, 'dist', 'templates'),
  ];
  for (const dir of targetDirs) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }

  for (const target of TARGETS) {
    const { fileName, bytes } = buildDepartmentExcelTemplateBytes(
      target.dept,
      periodName,
      target.nckhTab,
      liveData
    );
    const buf = Buffer.from(bytes);
    for (const dir of targetDirs) {
      const mainPath = path.join(dir, fileName);
      fs.writeFileSync(mainPath, buf);
      console.log('Saved:', mainPath);
      for (const alias of target.aliases) {
        const aliasPath = path.join(dir, alias);
        fs.writeFileSync(aliasPath, buf);
      }
    }
  }

  console.log('ALL TEMPLATES GENERATED WITH DROPDOWNS & VLOOKUP SUCCESSFULLY!');
};

main().catch((err) => {
  console.error('Failed to build templates:', err);
  process.exit(1);
});
