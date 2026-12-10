export interface PermissionCatalogItem {
  id: string;
  label: string;
  dbModule: string;
  dbGroup: string;
}

export interface PermissionCatalogSection {
  id: string;
  title: string;
  items: PermissionCatalogItem[];
}

export interface PermissionCatalogModule {
  id: string;
  dbModule: string;
  name: string;
  sections: PermissionCatalogSection[];
}

/**
 * Danh mục Module & Quyền hạn chi tiết khớp 1-1 với bảng `quyen_han` trong MariaDB (`ma_quyen`).
 */
export const PERMISSION_MODULES: PermissionCatalogModule[] = [
  {
    id: 'thanh_toan_gio_giang',
    dbModule: 'THANH_TOAN_GIO_GIANG',
    name: 'Thanh toán giờ giảng',
    sections: [
      {
        id: 'sec_gio_giang_ke_khai',
        title: 'Kê khai & Quản lý dữ liệu giờ giảng (Lý thuyết & Thực hành)',
        items: [
          {
            id: 'gg_xem_ds',
            label: 'Xem danh sách kê khai giờ giảng toàn trường',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_xem_chi_tiet',
            label: 'Xem chi tiết bảng kê giờ giảng theo giảng viên',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_them_moi',
            label: 'Thêm mới bản ghi giờ giảng',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_tai_mau',
            label: 'Tải file mẫu trống Excel chuẩn Phòng Đào tạo',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_import_excel',
            label: 'Nhập dữ liệu từ file Excel (Import mới)',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_import_bo_sung',
            label: 'Nhập bổ sung dữ liệu từ Excel',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_sua',
            label: 'Chỉnh sửa hệ số lớp, số tiết, giờ quy chuẩn và thù lao',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_xoa',
            label: 'Xóa bản ghi giờ giảng',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_export',
            label: 'Xuất dữ liệu bảng kê ra Excel',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_khoa_ky',
            label: 'Khóa / Mở khóa kỳ đối soát giờ giảng',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
          {
            id: 'gg_duyet_dinh_chinh',
            label: 'Phê duyệt đề xuất điều chỉnh & Cập nhật Version mới',
            dbModule: 'THANH_TOAN_GIO_GIANG',
            dbGroup: 'Kê khai giờ giảng',
          },
        ],
      },
    ],
  },
  {
    id: 'cong_tac_khac',
    dbModule: 'CONG_TAC_KHAC',
    name: 'Công tác khác',
    sections: [
      {
        id: 'sec_ctk_khao_thi',
        title: '1. Khảo thí — Coi thi, chấm thi, ra đề kết thúc học phần (TT Khảo thí)',
        items: [
          {
            id: 'ctk_kt_xem_ds',
            label: 'Khảo thí - Xem danh sách & tổng quan thù lao coi thi, chấm thi, ra đề',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Khảo thí',
          },
          {
            id: 'ctk_kt_them_moi',
            label: 'Khảo thí - Tải file Excel mẫu theo mã công việc khảo thí',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Khảo thí',
          },
          {
            id: 'ctk_kt_import',
            label: 'Khảo thí - Import dữ liệu coi thi, chấm thi, ra đề từ Excel',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Khảo thí',
          },
          {
            id: 'ctk_kt_sua',
            label: 'Khảo thí - Sửa thông tin số lượng, diễn giải và giờ quy chuẩn',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Khảo thí',
          },
          {
            id: 'ctk_kt_xoa',
            label: 'Khảo thí - Xóa mềm bản ghi / thu hồi lượt upload khảo thí',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Khảo thí',
          },
          {
            id: 'ctk_kt_export',
            label: 'Khảo thí - Xuất danh sách & file đối soát khảo thí ra Excel',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Khảo thí',
          },
        ],
      },
      {
        id: 'sec_ctk_tuyen_sinh',
        title: '2. Tuyển sinh & Tư vấn hướng nghiệp (P. Tuyển sinh & Truyền thông)',
        items: [
          {
            id: 'ctk_ts_xem_ds',
            label: 'Tuyển sinh - Xem danh sách kê khai công tác tuyển sinh',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Tuyển sinh',
          },
          {
            id: 'ctk_ts_them_moi',
            label: 'Tuyển sinh - Tải mẫu Excel công tác tuyển sinh',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Tuyển sinh',
          },
          {
            id: 'ctk_ts_import',
            label: 'Tuyển sinh - Import dữ liệu tuyển sinh từ Excel',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Tuyển sinh',
          },
          {
            id: 'ctk_ts_sua',
            label: 'Tuyển sinh - Sửa số ngày công tác, địa bàn và giờ quy đổi',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Tuyển sinh',
          },
          {
            id: 'ctk_ts_xoa',
            label: 'Tuyển sinh - Xóa mềm bản ghi tuyển sinh',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Tuyển sinh',
          },
          {
            id: 'ctk_ts_export',
            label: 'Tuyển sinh - Xuất báo cáo & đối soát tuyển sinh ra Excel',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Tuyển sinh',
          },
        ],
      },
      {
        id: 'sec_ctk_cvht',
        title: '3. Cố vấn học tập (P. CTCT-QLSV & Khoa chuyên môn)',
        items: [
          {
            id: 'ctk_cvht_xem_ds',
            label: 'Cố vấn học tập - Xem danh sách phân công & phụ cấp CVHT',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Cố vấn học tập',
          },
          {
            id: 'ctk_cvht_them_moi',
            label: 'Cố vấn học tập - Tải mẫu Excel Cố vấn học tập',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Cố vấn học tập',
          },
          {
            id: 'ctk_cvht_import',
            label: 'Cố vấn học tập - Import danh sách lớp CVHT từ Excel',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Cố vấn học tập',
          },
          {
            id: 'ctk_cvht_sua',
            label: 'Cố vấn học tập - Sửa lớp chủ nhiệm, xếp loại và sĩ số',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Cố vấn học tập',
          },
          {
            id: 'ctk_cvht_xoa',
            label: 'Cố vấn học tập - Xóa mềm phân công CVHT',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Cố vấn học tập',
          },
          {
            id: 'ctk_cvht_export',
            label: 'Cố vấn học tập - Xuất danh sách CVHT ra Excel',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Cố vấn học tập',
          },
        ],
      },
      {
        id: 'sec_ctk_chuyen_mon',
        title: '4. Nhiệm vụ chuyên môn khác & Khoa quản lý (Hội đồng, Đồ án, Thanh tra, Kiêm nhiệm)',
        items: [
          {
            id: 'ctk_cm_xem_ds',
            label: 'Chuyên môn khác - Xem Tổng quan & danh sách nhiệm vụ đã upload',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhiệm vụ chuyên môn khác',
          },
          {
            id: 'ctk_cm_tai_mau',
            label: 'Chuyên môn khác - Tải file Excel mẫu theo từng Mã công việc',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhiệm vụ chuyên môn khác',
          },
          {
            id: 'ctk_cm_import',
            label: 'Chuyên môn khác - Import Excel (Ghi đè / Nhập bổ sung)',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhiệm vụ chuyên môn khác',
          },
          {
            id: 'ctk_cm_sua',
            label: 'Chuyên môn khác - Chỉnh sửa dòng dữ liệu đã upload',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhiệm vụ chuyên môn khác',
          },
          {
            id: 'ctk_cm_xoa',
            label: 'Chuyên môn khác - Xóa mềm bản ghi / thu hồi lượt upload',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhiệm vụ chuyên môn khác',
          },
          {
            id: 'ctk_cm_export',
            label: 'Chuyên môn khác - Xuất Excel bảng kê & file đối soát',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhiệm vụ chuyên môn khác',
          },
        ],
      },
      {
        id: 'sec_ctk_nhat_ky',
        title: '5. Nhật ký hệ thống, Thùng rác & Hoàn tác (Công tác khác)',
        items: [
          {
            id: 'ctk_nk_xem',
            label: 'Nhật ký Công tác khác - Xem lịch sử upload, biến động Trước → Sau & Thùng rác',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhật ký & Khôi phục',
          },
          {
            id: 'ctk_nk_khoi_phuc',
            label: 'Nhật ký Công tác khác - Khôi phục bản ghi đã xóa mềm từ Thùng rác',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhật ký & Khôi phục',
          },
          {
            id: 'ctk_nk_hoan_tac',
            label: 'Nhật ký Công tác khác - Hoàn tác lượt Ghi đè / Điều chỉnh (1-click Rollback)',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhật ký & Khôi phục',
          },
          {
            id: 'ctk_nk_xoa_vinh_vien',
            label: 'Thùng rác Công tác khác - Chuyển lưu trữ Archive & xóa khỏi Thùng rác (Admin)',
            dbModule: 'CONG_TAC_KHAC',
            dbGroup: 'Nhật ký & Khôi phục',
          },
        ],
      },
    ],
  },
  {
    id: 'thanh_toan',
    dbModule: 'THANH_TOAN',
    name: 'Thanh toán',
    sections: [
      {
        id: 'sec_tt_quan_ly',
        title: 'Quản lý thanh toán tổng hợp toàn trường (Giờ giảng & Công tác khác)',
        items: [
          {
            id: 'tt_ql_xem_tong_hop',
            label: 'Quản lý thanh toán - Xem bảng tổng hợp thanh toán toàn trường',
            dbModule: 'THANH_TOAN',
            dbGroup: 'Quản lý thanh toán',
          },
          {
            id: 'tt_ql_khoa_so',
            label: 'Quản lý thanh toán - Khóa sổ kỳ thanh toán thù lao',
            dbModule: 'THANH_TOAN',
            dbGroup: 'Quản lý thanh toán',
          },
          {
            id: 'tt_ql_mo_khoa',
            label: 'Quản lý thanh toán - Mở khóa sổ để điều chỉnh bổ sung',
            dbModule: 'THANH_TOAN',
            dbGroup: 'Quản lý thanh toán',
          },
          {
            id: 'tt_ql_xuat_excel',
            label: 'Quản lý thanh toán - Xuất bảng tổng hợp thanh toán ra Excel',
            dbModule: 'THANH_TOAN',
            dbGroup: 'Quản lý thanh toán',
          },
        ],
      },
      {
        id: 'sec_tt_chi_tra',
        title: 'Chi trả tài chính & Lệnh Ủy nhiệm chi (UNC)',
        items: [
          {
            id: 'tt_chi_tra_xem_ds',
            label: 'Chi trả tài chính - Xem danh sách giảng viên đủ điều kiện chi trả',
            dbModule: 'THANH_TOAN',
            dbGroup: 'Chi trả tài chính',
          },
          {
            id: 'tt_chi_tra_lap_lenh_unc',
            label: 'Chi trả tài chính - Lập lệnh Ủy nhiệm chi (UNC) ngân hàng',
            dbModule: 'THANH_TOAN',
            dbGroup: 'Chi trả tài chính',
          },
          {
            id: 'tt_chi_tra_duyet_chi',
            label: 'Chi trả tài chính - Phê duyệt trạng thái đã giải ngân / chi trả',
            dbModule: 'THANH_TOAN',
            dbGroup: 'Chi trả tài chính',
          },
          {
            id: 'tt_chi_tra_in_unc',
            label: 'Chi trả tài chính - In phiếu Ủy nhiệm chi (UNC)',
            dbModule: 'THANH_TOAN',
            dbGroup: 'Chi trả tài chính',
          },
          {
            id: 'tt_chi_tra_xuat_excel',
            label: 'Chi trả tài chính - Xuất danh sách chi trả ngân hàng & Thuế TNCN',
            dbModule: 'THANH_TOAN',
            dbGroup: 'Chi trả tài chính',
          },
        ],
      },
    ],
  },
  {
    id: 'tra_cuu_phan_hoi',
    dbModule: 'TRA_CUU_PHAN_HOI',
    name: 'Tra cứu và phản hồi',
    sections: [
      {
        id: 'sec_tc_gv',
        title: 'Giảng viên tra cứu & Xác nhận khối lượng cá nhân',
        items: [
          {
            id: 'tc_gv_xem_thu_lao',
            label: 'Giảng viên tra cứu - Xem bảng thống kê thù lao cá nhân',
            dbModule: 'TRA_CUU_PHAN_HOI',
            dbGroup: 'Tra cứu cá nhân',
          },
          {
            id: 'tc_gv_xem_chi_tiet',
            label: 'Giảng viên tra cứu - Xem chi tiết từng môn dạy, lớp, số tiết thực tế',
            dbModule: 'TRA_CUU_PHAN_HOI',
            dbGroup: 'Tra cứu cá nhân',
          },
          {
            id: 'tc_gv_xac_nhan',
            label: 'Giảng viên tra cứu - Xác nhận số liệu thù lao học kỳ',
            dbModule: 'TRA_CUU_PHAN_HOI',
            dbGroup: 'Tra cứu cá nhân',
          },
          {
            id: 'tc_gv_in_phieu',
            label: 'Giảng viên tra cứu - In phiếu xác nhận thù lao cá nhân',
            dbModule: 'TRA_CUU_PHAN_HOI',
            dbGroup: 'Tra cứu cá nhân',
          },
        ],
      },
      {
        id: 'sec_ph_gv',
        title: 'Phản hồi của Giảng viên & Giải trình đối soát',
        items: [
          {
            id: 'ph_xem_ds',
            label: 'Phản hồi - Xem danh sách ý kiến phản hồi / đính chính toàn trường',
            dbModule: 'TRA_CUU_PHAN_HOI',
            dbGroup: 'Phản hồi',
          },
          {
            id: 'ph_gui_moi',
            label: 'Phản hồi - Giảng viên gửi phản hồi / khiếu nại sai lệch số liệu',
            dbModule: 'TRA_CUU_PHAN_HOI',
            dbGroup: 'Phản hồi',
          },
          {
            id: 'ph_xu_ly_dinh_chinh',
            label: 'Phản hồi - Chấp thuận phản hồi & Đề xuất điều chỉnh số liệu',
            dbModule: 'TRA_CUU_PHAN_HOI',
            dbGroup: 'Phản hồi',
          },
          {
            id: 'ph_tu_choi',
            label: 'Phản hồi - Từ chối phản hồi kèm lý do giải trình',
            dbModule: 'TRA_CUU_PHAN_HOI',
            dbGroup: 'Phản hồi',
          },
        ],
      },
    ],
  },
  {
    id: 'bao_cao',
    dbModule: 'BAO_CAO',
    name: 'Báo cáo',
    sections: [
      {
        id: 'sec_bc_thong_ke',
        title: 'Báo cáo thống kê tổng hợp',
        items: [
          {
            id: 'bc_th_xem_tong_hop',
            label: 'Báo cáo tổng hợp - Xem báo cáo thống kê số giờ & kinh phí theo Khoa / Đơn vị',
            dbModule: 'BAO_CAO',
            dbGroup: 'Báo cáo tổng hợp',
          },
          {
            id: 'bc_th_xuat_excel',
            label: 'Báo cáo tổng hợp - Xuất biểu mẫu phụ lục báo cáo ra Excel',
            dbModule: 'BAO_CAO',
            dbGroup: 'Báo cáo tổng hợp',
          },
        ],
      },
      {
        id: 'sec_bb_nghiem_thu',
        title: 'Biên bản nghiệm thu số hóa',
        items: [
          {
            id: 'bc_bb_xem_bien_ban',
            label: 'Biên bản nghiệm thu - Xem danh sách biên bản nghiệm thu số hóa',
            dbModule: 'BAO_CAO',
            dbGroup: 'Biên bản số hóa',
          },
          {
            id: 'bc_bb_tao_moi',
            label: 'Biên bản nghiệm thu - Khởi tạo & đóng gói dữ liệu nghiệm thu số hóa',
            dbModule: 'BAO_CAO',
            dbGroup: 'Biên bản số hóa',
          },
          {
            id: 'bc_bb_ky_so',
            label: 'Biên bản nghiệm thu - Ký số phê duyệt biên bản nghiệm thu cấp Trường',
            dbModule: 'BAO_CAO',
            dbGroup: 'Biên bản số hóa',
          },
          {
            id: 'bc_bb_in_pdf',
            label: 'Biên bản nghiệm thu - In và xuất biên bản nghiệm thu chuẩn TDU (PDF/Excel)',
            dbModule: 'BAO_CAO',
            dbGroup: 'Biên bản số hóa',
          },
        ],
      },
    ],
  },
  {
    id: 'he_thong',
    dbModule: 'HE_THONG',
    name: 'Hệ thống',
    sections: [
      {
        id: 'sec_ht_nguoi_dung',
        title: 'Người dùng & Hồ sơ cán bộ giảng viên',
        items: [
          {
            id: 'ht_nd_xem_ds',
            label: 'Người dùng - Xem danh sách & chi tiết hồ sơ cán bộ giảng viên',
            dbModule: 'HE_THONG',
            dbGroup: 'Người dùng',
          },
          {
            id: 'ht_nd_them_moi',
            label: 'Người dùng - Thêm mới tài khoản & hồ sơ cán bộ',
            dbModule: 'HE_THONG',
            dbGroup: 'Người dùng',
          },
          {
            id: 'ht_nd_sua',
            label: 'Người dùng - Chỉnh sửa thông tin học hàm, học vị, đơn vị',
            dbModule: 'HE_THONG',
            dbGroup: 'Người dùng',
          },
          {
            id: 'ht_nd_khoa_tk',
            label: 'Người dùng - Khóa / Mở khóa hoặc xóa tài khoản người dùng',
            dbModule: 'HE_THONG',
            dbGroup: 'Người dùng',
          },
          {
            id: 'ht_nd_import',
            label: 'Người dùng - Nhập danh sách người dùng từ Excel',
            dbModule: 'HE_THONG',
            dbGroup: 'Người dùng',
          },
          {
            id: 'ht_nd_export',
            label: 'Người dùng - Xuất danh sách người dùng ra Excel',
            dbModule: 'HE_THONG',
            dbGroup: 'Người dùng',
          },
        ],
      },
      {
        id: 'sec_ht_phan_quyen',
        title: 'Vai trò & Phân quyền theo group',
        items: [
          {
            id: 'ht_pq_xem_ds',
            label: 'Vai trò phân quyền - Xem danh sách vai trò & ma trận phân quyền',
            dbModule: 'HE_THONG',
            dbGroup: 'Vai trò & Phân quyền',
          },
          {
            id: 'ht_pq_tao_vai_tro',
            label: 'Vai trò phân quyền - Thêm mới, chỉnh sửa thông tin & xóa vai trò',
            dbModule: 'HE_THONG',
            dbGroup: 'Vai trò & Phân quyền',
          },
          {
            id: 'ht_pq_gan_quyen',
            label: 'Vai trò phân quyền - Bật / Tắt quyền hạn theo module & chức năng chi tiết',
            dbModule: 'HE_THONG',
            dbGroup: 'Vai trò & Phân quyền',
          },
          {
            id: 'ht_pq_them_thanh_vien',
            label: 'Vai trò phân quyền - Thêm cán bộ giảng viên vào nhóm vai trò',
            dbModule: 'HE_THONG',
            dbGroup: 'Vai trò & Phân quyền',
          },
          {
            id: 'ht_pq_xoa_thanh_vien',
            label: 'Vai trò phân quyền - Xóa thành viên khỏi nhóm vai trò',
            dbModule: 'HE_THONG',
            dbGroup: 'Vai trò & Phân quyền',
          },
        ],
      },
      {
        id: 'sec_ht_cau_hinh',
        title: 'Cấu hình hệ thống & Định mức',
        items: [
          {
            id: 'ht_ch_xem',
            label: 'Cấu hình - Xem đơn giá tiết chuẩn, định mức & hệ số quy đổi',
            dbModule: 'HE_THONG',
            dbGroup: 'Cấu hình hệ thống',
          },
          {
            id: 'ht_ch_cap_nhat',
            label: 'Cấu hình - Cập nhật đơn giá, định mức, hệ số lớp và thuế TNCN',
            dbModule: 'HE_THONG',
            dbGroup: 'Cấu hình hệ thống',
          },
        ],
      },
      {
        id: 'sec_ht_nhat_ky',
        title: 'Nhật ký hệ thống (Audit Logs)',
        items: [
          {
            id: 'ht_nk_xem_ds',
            label: 'Nhật ký hệ thống - Xem và tra cứu lịch sử truy cập & thao tác dữ liệu',
            dbModule: 'HE_THONG',
            dbGroup: 'Nhật ký hệ thống',
          },
          {
            id: 'ht_nk_export',
            label: 'Nhật ký hệ thống - Xuất báo cáo nhật ký hệ thống ra Excel',
            dbModule: 'HE_THONG',
            dbGroup: 'Nhật ký hệ thống',
          },
        ],
      },
    ],
  },
];

export const ALL_PERMISSION_ITEMS: PermissionCatalogItem[] = PERMISSION_MODULES.flatMap((m) =>
  m.sections.flatMap((s) => s.items)
);

export const ALL_CANONICAL_PERMISSION_IDS: string[] = ALL_PERMISSION_ITEMS.map((i) => i.id);

export const ALL_CANONICAL_PERMISSION_SET = new Set<string>(ALL_CANONICAL_PERMISSION_IDS);

/**
 * Ánh xạ các mã quyền cũ từng đặt lệch ở giao diện cũ về đúng `ma_quyen` chuẩn trong DB.
 */
export const LEGACY_PERMISSION_ID_MAP: Record<string, string[]> = {
  kt_xem_ds: ['ctk_kt_xem_ds'],
  kt_xem_chi_tiet: ['ctk_kt_xem_ds'],
  kt_them_moi: ['ctk_kt_them_moi'],
  kt_tai_mau: ['ctk_kt_them_moi'],
  kt_import_excel: ['ctk_kt_import'],
  kt_sua: ['ctk_kt_sua'],
  kt_xoa: ['ctk_kt_xoa'],
  kt_export: ['ctk_kt_export'],
  ts_xem_ds: ['ctk_ts_xem_ds'],
  ts_them_moi: ['ctk_ts_them_moi'],
  ts_import_excel: ['ctk_ts_import'],
  ts_sua: ['ctk_ts_sua'],
  ts_xoa: ['ctk_ts_xoa'],
  ts_export: ['ctk_ts_export'],
  cvht_xem_ds: ['ctk_cvht_xem_ds'],
  cvht_nhap_lieu: ['ctk_cvht_them_moi', 'ctk_cvht_import'],
  cvht_sua_xoa: ['ctk_cvht_sua', 'ctk_cvht_xoa'],
  cvht_export: ['ctk_cvht_export'],
  ctk_xem_ds: ['ctk_cm_xem_ds'],
  ctk_nhap_lieu: ['ctk_cm_tai_mau', 'ctk_cm_import'],
  ctk_sua: ['ctk_cm_sua'],
  ctk_xoa: ['ctk_cm_xoa'],
  ctk_export: ['ctk_cm_export'],
  tt_xem_tong_hop: ['tt_ql_xem_tong_hop'],
  tt_xem_chi_tiet_gv: ['tt_ql_xem_tong_hop'],
  tt_kiem_tra_thue: ['tt_ql_xem_tong_hop'],
  tt_chot_so_lieu: ['tt_ql_khoa_so'],
  tt_export_tong: ['tt_ql_xuat_excel'],
  tc_xem_ds_chi: ['tt_chi_tra_xem_ds'],
  tc_lap_lenh_unc: ['tt_chi_tra_lap_lenh_unc'],
  tc_xac_nhan_da_chi: ['tt_chi_tra_duyet_chi'],
  tc_xuat_unc_excel: ['tt_chi_tra_xuat_excel'],
  tc_gv_xem: ['tc_gv_xem_thu_lao', 'tc_gv_xem_chi_tiet'],
  tc_gv_xac_nhan_muc: ['tc_gv_xac_nhan'],
  tc_gv_xac_nhan_all: ['tc_gv_xac_nhan'],
  bc_xem_thong_ke: ['bc_th_xem_tong_hop'],
  bc_xem_so_sanh: ['bc_th_xem_tong_hop'],
  bc_xuat_phu_luc: ['bc_th_xuat_excel'],
  bb_lap_bien_ban: ['bc_bb_xem_bien_ban', 'bc_bb_tao_moi'],
  bb_ky_so_duyet: ['bc_bb_ky_so'],
  bb_in_xuat_pdf: ['bc_bb_in_pdf'],
  nd_xem_ds: ['ht_nd_xem_ds'],
  nd_xem_chi_tiet: ['ht_nd_xem_ds'],
  nd_them_moi: ['ht_nd_them_moi'],
  nd_chinh_sua: ['ht_nd_sua'],
  nd_xoa: ['ht_nd_khoa_tk'],
  nd_export_excel: ['ht_nd_export'],
  ht_vai_tro_xem: ['ht_pq_xem_ds'],
  ht_vai_tro_them_sua: ['ht_pq_tao_vai_tro'],
  ht_phan_quyen_toggle: ['ht_pq_gan_quyen'],
  ht_phan_cong_thanh_vien: ['ht_pq_them_thanh_vien', 'ht_pq_xoa_thanh_vien'],
  ht_cau_hinh_don_gia: ['ht_ch_xem', 'ht_ch_cap_nhat'],
  ht_cau_hinh_dinh_muc: ['ht_ch_xem', 'ht_ch_cap_nhat'],
  ht_nhat_ky_xem: ['ht_nk_xem_ds'],
  ht_nhat_ky_xuat: ['ht_nk_export'],
};

/**
 * Chuẩn hóa mảng ID quyền (chuyển mã cũ sang mã chuẩn và lọc bỏ mã không còn tồn tại).
 */
export const normalizePermissionIdList = (rawIds: string[] = []): string[] => {
  const out = new Set<string>();
  for (const raw of rawIds) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    if (ALL_CANONICAL_PERMISSION_SET.has(clean)) {
      out.add(clean);
      continue;
    }
    const mapped = LEGACY_PERMISSION_ID_MAP[clean];
    if (mapped) {
      mapped.forEach((m) => {
        if (ALL_CANONICAL_PERMISSION_SET.has(m)) out.add(m);
      });
    }
  }
  return Array.from(out);
};

/**
 * Tính danh sách `disabledPermissions` mặc định hợp lý cho từng nhóm vai trò hệ thống.
 */
export const getDefaultDisabledPermissionsForRole = (roleCodeOrId: string, roleName = ''): string[] => {
  const key = String(roleCodeOrId || '').trim().toUpperCase();
  const nameLower = String(roleName || '').trim().toLowerCase();

  // Toàn quyền
  if (
    key === 'QUAN_TRI_VIEN_HE_THONG' ||
    key === 'SUPER_ADMIN' ||
    key === 'PHONG_CONG_NGHE_THONG_TIN'
  ) {
    return [];
  }

  let enabled: string[] = [];

  if (key === 'PHONG_QUAN_LY_DAO_TAO' || key === 'DAO_TAO') {
    enabled = ALL_CANONICAL_PERMISSION_IDS.filter(
      (id) => id.startsWith('gg_') || id === 'ph_xem_ds' || id === 'ph_xu_ly_dinh_chinh' || id === 'ph_tu_choi'
    );
  } else if (key === 'PHONG_TAI_CHINH_KE_HOACH' || key === 'TAI_CHINH') {
    enabled = ALL_CANONICAL_PERMISSION_IDS.filter(
      (id) =>
        !id.startsWith('ht_') &&
        id !== 'ph_gui_moi' &&
        id !== 'ctk_nk_xoa_vinh_vien'
    );
  } else if (key === 'TT_KT_DBCLGD' || key === 'TT_KHAO_THI' || key === 'KHAO_THI') {
    enabled = ALL_CANONICAL_PERMISSION_IDS.filter(
      (id) =>
        id.startsWith('ctk_kt_') ||
        id === 'ctk_nk_xem' ||
        id === 'ctk_nk_khoi_phuc' ||
        id === 'ctk_nk_hoan_tac'
    );
  } else if (key === 'PHONG_TUYEN_SINH_TRUYEN_THONG' || key === 'TUYEN_SINH' || key === 'PHONG_TUYEN_SINH') {
    enabled = ALL_CANONICAL_PERMISSION_IDS.filter(
      (id) =>
        id.startsWith('ctk_ts_') ||
        id === 'ctk_nk_xem' ||
        id === 'ctk_nk_khoi_phuc' ||
        id === 'ctk_nk_hoan_tac'
    );
  } else if (key === 'PHONG_CTCT_QLSV' || key === 'UPLOAD_CVHT' || key === 'CO_VAN_HOC_TAP') {
    enabled = ALL_CANONICAL_PERMISSION_IDS.filter(
      (id) =>
        id.startsWith('ctk_cvht_') ||
        id.startsWith('ctk_cm_') ||
        id === 'ctk_nk_xem' ||
        id === 'ctk_nk_khoi_phuc' ||
        id === 'ctk_nk_hoan_tac'
    );
  } else if (key === 'CHUYEN_VIEN_KHOA' || key === 'UPLOAD_KHOA') {
    enabled = ALL_CANONICAL_PERMISSION_IDS.filter(
      (id) =>
        id.startsWith('ctk_cm_') ||
        id.startsWith('ctk_cvht_') ||
        id === 'ctk_nk_xem' ||
        id === 'ctk_nk_khoi_phuc' ||
        id === 'ctk_nk_hoan_tac'
    );
  } else if (key === 'PHONG_TO_CHUC_HANH_CHINH') {
    enabled = ALL_CANONICAL_PERMISSION_IDS.filter((id) => id.startsWith('ht_nd_'));
  } else if (
    key === 'BAN_GIAM_HIEU' ||
    key === 'HOI_DONG_TRUONG' ||
    key === 'HOI_DONG_CO_VAN'
  ) {
    enabled = ALL_CANONICAL_PERMISSION_IDS.filter(
      (id) =>
        id === 'gg_xem_ds' ||
        id === 'gg_xem_chi_tiet' ||
        id === 'ctk_kt_xem_ds' ||
        id === 'ctk_ts_xem_ds' ||
        id === 'ctk_cvht_xem_ds' ||
        id === 'ctk_cm_xem_ds' ||
        id === 'ctk_nk_xem' ||
        id === 'tt_ql_xem_tong_hop' ||
        id === 'tt_chi_tra_xem_ds' ||
        id === 'ph_xem_ds' ||
        id.startsWith('bc_')
    );
  } else if (key === 'GIANG_VIEN' || key.startsWith('KHOA_') || nameLower.startsWith('khoa')) {
    enabled = ALL_CANONICAL_PERMISSION_IDS.filter(
      (id) => id.startsWith('tc_gv_') || id === 'ph_gui_moi'
    );
  } else {
    enabled = [];
  }

  const enabledSet = new Set(enabled);
  return ALL_CANONICAL_PERMISSION_IDS.filter((id) => !enabledSet.has(id));
};
