/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19-12.2.2-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: tdu_thantoan_db
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*M!100616 SET @OLD_NOTE_VERBOSITY=@@NOTE_VERBOSITY, NOTE_VERBOSITY=0 */;

--
-- Table structure for table `dm_cong_tac_khac`
--

DROP TABLE IF EXISTS `dm_cong_tac_khac`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `dm_cong_tac_khac` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `stt_hien_thi` int(11) NOT NULL DEFAULT 0,
  `ma_cong_viec` varchar(50) NOT NULL COMMENT 'Mã định danh công việc',
  `ma_hien_thi` varchar(50) DEFAULT NULL,
  `ten_cong_viec` varchar(255) NOT NULL COMMENT 'Tên nội dung công việc theo Quy định TDU',
  `nhom_cong_tac` enum('KHAO_THI','TUYEN_SINH','CO_VAN_HOC_TAP','DO_AN_KLTN','HOI_DONG_CHUYEN_MON','KIEM_NHIEM_KHAC') NOT NULL,
  `nhom_hien_thi` varchar(150) DEFAULT NULL,
  `don_vi_tinh` varchar(50) NOT NULL DEFAULT 'Buổi' COMMENT 'Tiết, Buổi, Bài, Đề, Lớp/HK, Đợt',
  `dinh_muc_gio_qc` decimal(10,4) NOT NULL DEFAULT 1.0000,
  `kieu_tinh` enum('STANDARD','CREDIT_MULTIPLIER','CVHT_FORMULA') NOT NULL DEFAULT 'STANDARD',
  `don_vi_quan_ly` varchar(50) NOT NULL DEFAULT 'khoa',
  `don_gia_mac_dinh` decimal(15,2) DEFAULT 120000.00,
  `phong_ban_phu_trach` varchar(100) DEFAULT 'Khảo thí / ĐBCL / CTCT-HSSV',
  `trang_thai` enum('active','inactive') NOT NULL DEFAULT 'active',
  `ghi_chu` varchar(255) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_ma_cong_viec` (`ma_cong_viec`)
) ENGINE=InnoDB AUTO_INCREMENT=39 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Danh mục Mã công việc dùng chung (26 mã phủ 34 hàng 04/TTGG)';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dm_cong_tac_khac`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `dm_cong_tac_khac` WRITE;
/*!40000 ALTER TABLE `dm_cong_tac_khac` DISABLE KEYS */;
INSERT INTO `dm_cong_tac_khac` VALUES
(13,1,'HDTT','HDTT','Hướng dẫn thực tập','DO_AN_KLTN','Hướng dẫn thực tập','1 ngày/1 giáo viên',2.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-04 04:41:39'),
(14,2,'RDTL','RDTL','Ra đề - Tự luận','KHAO_THI','Ra đề','1 đề + 1 đáp án',1.0000,'STANDARD','khao_thi',120000.00,'Trung tâm Khảo thí','active','STT 2 (04/TTGG) - Trung tâm Khảo thí quản lý','2026-12-04 04:41:39'),
(15,3,'RDTN','RDTN','Ra đề - Trắc nghiệm','KHAO_THI','Ra đề','1 đề + 1 đáp án',1.5000,'STANDARD','khao_thi',120000.00,'Trung tâm Khảo thí','active','STT 3 (04/TTGG) - Trung tâm Khảo thí quản lý','2026-12-04 04:41:39'),
(16,4,'CTHK','CTHK','Coi thi học kỳ','KHAO_THI','Coi thi','1 ca thi',0.6500,'STANDARD','khao_thi',120000.00,'Trung tâm Khảo thí','active','STT 4 (04/TTGG) - Coi thi kết thúc học phần bậc Đại học','2026-12-04 04:41:39'),
(17,5,'CTHK_SDH','CTHK','Coi thi học kỳ (Khoa sau ĐH)','KHAO_THI','Coi thi','1 ca thi',1.0500,'STANDARD','khao_thi',120000.00,'Trung tâm Khảo thí','active','STT 5 (04/TTGG) - Mã hiển thị CTHK cho Khoa Sau đại học','2026-12-04 04:41:39'),
(18,6,'CBHK','CBHK','Chấm bài học kỳ','KHAO_THI','Chấm bài','1 bài thi',0.0625,'STANDARD','khao_thi',120000.00,'Trung tâm Khảo thí','active','STT 6 (04/TTGG) - Trung tâm Khảo thí quản lý','2026-12-04 04:41:39'),
(19,7,'HDBT','HDBT','Hướng dẫn bài tập lớn','DO_AN_KLTN','Hướng dẫn bài tập lớn','3 sinh viên',1.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 7 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:39'),
(20,8,'DAC1','DAC1','Đồ án môn học - Chấm 1','DO_AN_KLTN','Đồ án môn học','1 đồ án / 1 SV × Số TC',1.0000,'CREDIT_MULTIPLIER','khoa',120000.00,'Khoa chuyên môn','active','STT 8 (04/TTGG) - Công thức: 1 giờ × Số đồ án (SV) × Số TC','2026-12-04 04:41:39'),
(21,9,'DAC2','DAC2','Đồ án môn học - Chấm 2','DO_AN_KLTN','Đồ án môn học','1 đồ án / 1 SV × Số TC',0.5000,'CREDIT_MULTIPLIER','khoa',120000.00,'Khoa chuyên môn','active','STT 9 (04/TTGG) - Công thức: 0.5 giờ × Số đồ án (SV) × Số TC','2026-12-04 04:41:39'),
(22,10,'CDC1','CDC1','Chuyên đề năm 3 - Chấm 1','DO_AN_KLTN','Chuyên đề năm 3','3 sinh viên',5.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 10 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:39'),
(23,11,'CDC2','CDC2','Chuyên đề năm 3 - Chấm 2','DO_AN_KLTN','Chuyên đề năm 3','3 sinh viên',1.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 11 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:39'),
(24,12,'NLC1','NLC1','Niên luận - Chấm 1','DO_AN_KLTN','Niên luận','1 sinh viên',4.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 12 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:39'),
(25,13,'NLC2','NLC2','Niên luận - Chấm 2','DO_AN_KLTN','Niên luận','1 sinh viên',1.5000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 13 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:40'),
(26,14,'TTC1','TTC1','Thực tập tốt nghiệp - Chấm 1','DO_AN_KLTN','Thực tập tốt nghiệp','1 sinh viên',4.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 14 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:40'),
(27,15,'TTC2','TTC2','Thực tập tốt nghiệp - Chấm 2','DO_AN_KLTN','Thực tập tốt nghiệp','1 sinh viên',1.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 15 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:40'),
(28,16,'HDDA','HDDA','Đồ án, khóa luận đại học - Hướng dẫn chấm','DO_AN_KLTN','Đồ án, khóa luận đại học','1 sinh viên',12.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 16 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:40'),
(29,17,'PBDA','PBDA','Đồ án, khóa luận đại học - Phản biện','DO_AN_KLTN','Đồ án, khóa luận đại học','1 sinh viên',3.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 17 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:40'),
(30,18,'CTHD','CTHD','Hội đồng đồ án, khóa luận đại học - Chủ tịch hội đồng','HOI_DONG_CHUYEN_MON','Hội đồng đồ án, khóa luận đại học','1 sinh viên',1.5000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 18 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:40'),
(31,19,'TKHD','TKHD','Hội đồng đồ án, khóa luận đại học - Thư ký hội đồng','HOI_DONG_CHUYEN_MON','Hội đồng đồ án, khóa luận đại học','1 sinh viên',1.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 19 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:40'),
(32,20,'HTL1','HTL1','Hướng dẫn chấm tiểu luận - Chấm 1','DO_AN_KLTN','Hướng dẫn chấm tiểu luận','1 sinh viên',6.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 20 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:40'),
(33,21,'HTL2','HTL2','Hướng dẫn chấm tiểu luận - Chấm 2','DO_AN_KLTN','Hướng dẫn chấm tiểu luận','1 sinh viên',1.5000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 21 (04/TTGG) - Khoa chuyên môn quản lý','2026-12-04 04:41:40'),
(34,22,'QPTN','QPTN','Quản lý phòng thí nghiệm','KIEM_NHIEM_KHAC','Quản lý phòng thí nghiệm','1 năm',40.0000,'STANDARD','phong_thi_nghiem',120000.00,'Phòng Thí nghiệm','active','STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-04 04:41:40'),
(35,23,'CTDG','CTDG','Công tác dự giờ','KIEM_NHIEM_KHAC','Công tác dự giờ','1 lần',1.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 23 (04/TTGG) - Có biên bản dự giờ','2026-12-04 04:41:40'),
(36,24,'TGHG','TGHG','Tham gia hội giảng','KIEM_NHIEM_KHAC','Tham gia hội giảng','1 lần',1.0000,'STANDARD','khoa',120000.00,'Khoa chuyên môn','active','STT 24 (04/TTGG) - Hội giảng cấp Khoa / Trường','2026-12-04 04:41:40'),
(37,25,'CTTS','CTTS','Công tác tuyển sinh','TUYEN_SINH','Công tác tuyển sinh','1 ngày',2.5000,'STANDARD','tuyen_sinh',120000.00,'Phòng Tuyển sinh & TT','active','STT 25 (04/TTGG) - Phòng Tuyển sinh và Truyền thông quản lý','2026-12-04 04:41:40'),
(38,26,'CVHT','CVHT','Cố vấn học tập (Loại A/B, Sĩ số lớp, Số học kỳ)','CO_VAN_HOC_TAP','Cố vấn học tập','Định mức (A:30-45 / B:20-35) × Số HK / 3',0.0000,'CVHT_FORMULA','ctsv',120000.00,'Khoa chuyên môn / CTSV','active','STT 26-34 (04/TTGG) - Tính động theo thuật toán Cố vấn học tập (tối đa 3 lớp/GV)','2026-12-06 14:57:28');
/*!40000 ALTER TABLE `dm_cong_tac_khac` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `don_vi`
--

DROP TABLE IF EXISTS `don_vi`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `don_vi` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `ma_don_vi` varchar(50) NOT NULL,
  `ten_don_vi` varchar(255) NOT NULL,
  `khoi` enum('KHOA','PHONG_BAN','TRUNG_TAM','DOAN_THE') DEFAULT 'KHOA',
  `trang_thai` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `ma_don_vi` (`ma_don_vi`)
) ENGINE=InnoDB AUTO_INCREMENT=27 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `don_vi`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `don_vi` WRITE;
/*!40000 ALTER TABLE `don_vi` DISABLE KEYS */;
INSERT INTO `don_vi` VALUES
(1,'HDCV','Hội đồng cố vấn','PHONG_BAN',1,'2026-11-18 08:23:23'),
(2,'HDT','Hội đồng trường','PHONG_BAN',1,'2026-11-18 08:23:23'),
(3,'BGH','Ban Giám hiệu','PHONG_BAN',1,'2026-11-18 08:23:23'),
(4,'KCB','Khoa cơ bản','KHOA',1,'2026-11-18 08:23:23'),
(5,'KLUAT','Khoa Luật','KHOA',1,'2026-11-18 08:23:24'),
(6,'BPCKT','Ban Pháp chế - Kiểm tra','PHONG_BAN',1,'2026-11-18 08:23:24'),
(7,'TCNCKH','Tạp chí NCKH&PTKT','PHONG_BAN',1,'2026-11-18 08:23:24'),
(8,'KD_DD','Khoa Dược - Điều dưỡng','KHOA',1,'2026-11-18 08:23:24'),
(9,'KT_TC_NH','Khoa Kế toán - Tài chính - Ngân hàng','KHOA',1,'2026-11-18 08:23:24'),
(10,'QTKD_DL','Khoa Quản trị kinh doanh - Du lịch','KHOA',1,'2026-11-18 08:23:24'),
(11,'KT_CN','Khoa Kỹ thuật - Công nghệ','KHOA',1,'2026-11-18 08:23:24'),
(12,'NN_XHNV_TT','Khoa Ngoại ngữ - Xã hội nhân văn và Truyền thông','KHOA',1,'2026-11-18 08:23:24'),
(13,'SHUD','Khoa Sinh học ứng dụng','KHOA',1,'2026-11-18 08:23:24'),
(14,'TCHC','Phòng Tổ chức - Hành chính','PHONG_BAN',1,'2026-11-18 08:23:24'),
(15,'CNTT','Phòng Công nghệ thông tin','PHONG_BAN',1,'2026-11-18 08:23:24'),
(16,'QTTB','Phòng Quản trị thiết bị','PHONG_BAN',1,'2026-11-18 08:23:24'),
(17,'QLDT','Phòng Quản lý Đào tạo','PHONG_BAN',1,'2026-11-18 08:23:24'),
(18,'CTCT_QLSV','Phòng Công tác chính trị - Quản lý sinh viên','PHONG_BAN',1,'2026-11-18 08:23:24'),
(19,'TC_KH','Phòng Tài chính - Kế hoạch','PHONG_BAN',1,'2026-11-18 08:23:24'),
(20,'TS_TT','Phòng Tuyển sinh và Truyền thông','PHONG_BAN',1,'2026-11-18 08:23:24'),
(21,'QLKH_HTQT','Phòng Quản lý khoa học và Hợp tác quốc tế','PHONG_BAN',1,'2026-11-18 08:23:24'),
(22,'KT_DBCLGD','Trung tâm Kiểm tra và Đảm bảo chất lượng giáo dục','TRUNG_TAM',1,'2026-11-18 08:23:24'),
(23,'NN_TH','Trung tâm Ngoại ngữ - Tin học','TRUNG_TAM',1,'2026-11-18 08:23:24'),
(24,'KN_DN','Trung tâm Khởi nghiệp Đổi mới sáng tạo Hỗ trợ sinh viên và Hợp tác doanh nghiệp','TRUNG_TAM',1,'2026-11-18 08:23:24'),
(25,'TV','Thư viện','PHONG_BAN',1,'2026-11-18 08:23:24'),
(26,'VPD','Văn phòng Đảng','PHONG_BAN',1,'2026-11-18 08:23:24');
/*!40000 ALTER TABLE `don_vi` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `dot_thanh_toan`
--

DROP TABLE IF EXISTS `dot_thanh_toan`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `dot_thanh_toan` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `ma_dot` varchar(50) NOT NULL COMMENT 'Mã đợt chuẩn hóa: VD DOT1_2026_2027_HK1, QUYET_TOAN_2026_2027',
  `ten_dot` varchar(255) NOT NULL COMMENT 'Tên đợt: VD Thanh toán Giờ giảng & Thù lao Đợt 1 - Học kỳ 1 (2026-2027)',
  `nam_hoc` varchar(20) NOT NULL DEFAULT '2026 - 2027' COMMENT 'Năm học áp dụng',
  `hoc_ky` varchar(20) NOT NULL DEFAULT 'Học kỳ 1' COMMENT 'Học kỳ áp dụng: Học kỳ 1, Học kỳ 2, Học kỳ Hè',
  `loai_dot` enum('TAM_UNG','DOT_1','DOT_2','QUYET_TOAN_NAM') NOT NULL DEFAULT 'DOT_1' COMMENT 'Tính chất đợt thanh toán',
  `trang_thai` enum('KHOI_TAO','DANG_DOI_SOAT','DA_KHOA_SO','DA_CHI_TRA') NOT NULL DEFAULT 'DANG_DOI_SOAT' COMMENT 'Khóa sổ chống sửa đổi dữ liệu',
  `ngay_bat_dau` date DEFAULT NULL,
  `ngay_ket_thuc` date DEFAULT NULL,
  `ngay_khoa_so` datetime DEFAULT NULL COMMENT 'Thời điểm chốt sổ đóng băng số liệu',
  `nguoi_khoa_so_id` bigint(20) DEFAULT NULL COMMENT 'ID cán bộ khóa sổ (FK -> nguoi_dung.id)',
  `tong_kinh_phi` decimal(18,2) DEFAULT 0.00 COMMENT 'Tổng kinh phí thực nhận của đợt',
  `ghi_chu` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_ma_dot` (`ma_dot`),
  KEY `fk_dot_nguoi_khoa` (`nguoi_khoa_so_id`),
  CONSTRAINT `fk_dot_nguoi_khoa` FOREIGN KEY (`nguoi_khoa_so_id`) REFERENCES `nguoi_dung` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Danh mục Đợt thanh toán thù lao toàn trường theo từng kỳ/năm học';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dot_thanh_toan`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `dot_thanh_toan` WRITE;
/*!40000 ALTER TABLE `dot_thanh_toan` DISABLE KEYS */;
INSERT INTO `dot_thanh_toan` VALUES
(1,'DOT1_2026_2027_HK1','Thanh toán Giờ giảng & Thù lao Đợt 1 - Học kỳ 1 (2026 - 2027)','2026 - 2027','Học kỳ 1','DOT_1','DANG_DOI_SOAT','2026-09-01','2027-01-31',NULL,NULL,0.00,'Đợt kê khai và quyết toán thù lao HK1 toàn trường','2026-11-19 07:40:03','2026-11-19 07:40:03');
/*!40000 ALTER TABLE `dot_thanh_toan` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `lich_su_import_file`
--

DROP TABLE IF EXISTS `lich_su_import_file`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `lich_su_import_file` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `dot_id` int(11) NOT NULL COMMENT 'FK gắn với đợt thanh toán cụ thể',
  `phan_he` enum('GIO_GIANG','CONG_TAC_KHAC') NOT NULL COMMENT 'Phân hệ import dữ liệu',
  `ma_cong_viec` varchar(100) DEFAULT NULL,
  `loai_hanh_dong` varchar(30) DEFAULT 'UPLOAD',
  `ten_file_goc` varchar(255) NOT NULL COMMENT 'Tên file Excel gốc khi tải lên',
  `duong_dan_file` varchar(500) DEFAULT NULL COMMENT 'Nơi lưu file gốc đính kèm trên máy chủ',
  `so_dong_hop_le` int(11) DEFAULT 0 COMMENT 'Số dòng import thành công',
  `so_dong_loi` int(11) DEFAULT 0 COMMENT 'Số dòng phát hiện lỗi',
  `tong_gio_qc` decimal(10,2) DEFAULT 0.00 COMMENT 'Tổng số giờ quy đổi từ file nộp',
  `nguoi_import_id` bigint(20) NOT NULL COMMENT 'Tài khoản người thực hiện import (nguoi_dung.id)',
  `ma_nguoi_thuc_hien` varchar(50) DEFAULT NULL,
  `ten_nguoi_thuc_hien` varchar(150) DEFAULT NULL,
  `email_nguoi_thuc_hien` varchar(150) DEFAULT NULL,
  `don_vi_thuc_hien` varchar(150) DEFAULT NULL,
  `don_vi_id` int(11) DEFAULT NULL COMMENT 'Đơn vị nộp file (don_vi.id)',
  `thoi_gian_import` timestamp NOT NULL DEFAULT current_timestamp(),
  `ip_address` varchar(50) DEFAULT NULL,
  `ghi_chu` varchar(500) DEFAULT NULL,
  `chi_tiet_json` longtext DEFAULT NULL,
  `thay_doi_json` longtext DEFAULT NULL,
  `hoan_tac_json` longtext DEFAULT NULL,
  `da_hoan_tac` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `fk_import_dot` (`dot_id`),
  KEY `fk_import_nguoi` (`nguoi_import_id`),
  KEY `fk_import_don_vi` (`don_vi_id`),
  CONSTRAINT `fk_import_don_vi` FOREIGN KEY (`don_vi_id`) REFERENCES `don_vi` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_import_dot` FOREIGN KEY (`dot_id`) REFERENCES `dot_thanh_toan` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_import_nguoi` FOREIGN KEY (`nguoi_import_id`) REFERENCES `nguoi_dung` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=41 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Nhật ký lưu vết trách nhiệm nộp và import dữ liệu Excel';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `lich_su_import_file`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `lich_su_import_file` WRITE;
/*!40000 ALTER TABLE `lich_su_import_file` DISABLE KEYS */;
INSERT INTO `lich_su_import_file` VALUES
(4,1,'CONG_TAC_KHAC',NULL,'UPLOAD','Import_tuyen_sinh.xlsx',NULL,10,0,92.50,1,NULL,NULL,NULL,NULL,1,'2026-12-04 09:29:18',NULL,'Phân hệ: tuyen_sinh (tong_quat)',NULL,NULL,NULL,0),
(5,1,'CONG_TAC_KHAC',NULL,'UPLOAD','Import_khao_thi.xlsx',NULL,40,0,188.41,224,NULL,NULL,NULL,NULL,22,'2026-12-04 09:42:49',NULL,'Phân hệ: khao_thi (tong_quat)',NULL,NULL,NULL,0),
(6,1,'CONG_TAC_KHAC',NULL,'UPLOAD','Import_co_van_hoc_tap.xlsx',NULL,9,0,211.66,197,NULL,NULL,NULL,NULL,18,'2026-12-04 09:45:32',NULL,'Phân hệ: co_van_hoc_tap (tong_quat)',NULL,NULL,NULL,0),
(7,1,'CONG_TAC_KHAC',NULL,'UPLOAD','Import_co_van_hoc_tap.xlsx',NULL,9,0,211.66,197,NULL,NULL,NULL,NULL,18,'2026-12-04 09:45:57',NULL,'Phân hệ: co_van_hoc_tap (tong_quat)',NULL,NULL,NULL,0),
(9,1,'CONG_TAC_KHAC','HDTT','UPLOAD','Mau_Import_HDTT_TDU_2026_2027.xlsx',NULL,16,0,152.00,1,'01079001','Lư Văn Điền','lvdien@tdu.edu.vn',NULL,1,'2026-12-08 03:26:13',NULL,'Upload file Mau_Import_HDTT_TDU_2026_2027.xlsx (16 bản ghi · 152 giờ QC)','[{\"maGV\":\"01062004\",\"hoTen\":\"Đỗ Chí Tâm\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":5,\"soTinChi\":0,\"tongTietQC\":10,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062024\",\"hoTen\":\"Lã Hồng Hải\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":5,\"soTinChi\":0,\"tongTietQC\":10,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062020\",\"hoTen\":\"Nguyễn Chí Cường\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":2,\"soTinChi\":0,\"tongTietQC\":4,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062006\",\"hoTen\":\"Nguyễn Vĩnh Thành\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":4,\"soTinChi\":0,\"tongTietQC\":8,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062009\",\"hoTen\":\"Trần Đức Thưởng\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":5,\"soTinChi\":0,\"tongTietQC\":10,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062038\",\"hoTen\":\"Bùi Xuân Tùng\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":6,\"soTinChi\":0,\"tongTietQC\":12,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062032\",\"hoTen\":\"Nguyễn Minh Hiếu\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":7,\"soTinChi\":0,\"tongTietQC\":14,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062035\",\"hoTen\":\"Lâm Tấn Phương\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":9,\"soTinChi\":0,\"tongTietQC\":18,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062011\",\"hoTen\":\"Đỗ Trần Như Vân\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":2,\"soTinChi\":0,\"tongTietQC\":4,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062005\",\"hoTen\":\"Nguyễn Văn Thành\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":4,\"soTinChi\":0,\"tongTietQC\":8,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062076\",\"hoTen\":\"Nguyễn Phượng Kiều\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":2,\"soTinChi\":0,\"tongTietQC\":4,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062034\",\"hoTen\":\"Trịnh Quang Minh\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":1,\"soTinChi\":0,\"tongTietQC\":2,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062033\",\"hoTen\":\"Ngô Thị Lan\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":5,\"soTinChi\":0,\"tongTietQC\":10,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062088\",\"hoTen\":\"Phan Quốc Toàn\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":6,\"soTinChi\":0,\"tongTietQC\":12,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062015\",\"hoTen\":\"Đặng Kim Sản\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":6,\"soTinChi\":0,\"tongTietQC\":12,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"},{\"maGV\":\"01062039\",\"hoTen\":\"Phan Thanh Tuyền\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":7,\"soTinChi\":0,\"tongTietQC\":14,\"dotThanhToan\":\"Học kỳ 1 2026 - 2027\",\"ghiChu\":\"STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa\"}]',NULL,NULL,0),
(10,1,'CONG_TAC_KHAC','QPTN','UPLOAD','Mau_Import_QPTN_TDU_2026_2027.xlsx',NULL,11,0,2200.00,1,NULL,NULL,NULL,NULL,1,'2026-12-08 03:36:54',NULL,'Upload file Mau_Import_QPTN_TDU_2026_2027.xlsx (11 bản ghi · 2200 giờ QC)','[{\"maGV\":\"01062004\",\"hoTen\":\"Đỗ Chí Tâm\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":3,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":120,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062024\",\"hoTen\":\"Lã Hồng Hải\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":4,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":160,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062020\",\"hoTen\":\"Nguyễn Chí Cường\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":1,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":40,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062006\",\"hoTen\":\"Nguyễn Vĩnh Thành\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":23,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":920,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062009\",\"hoTen\":\"Trần Đức Thưởng\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":4,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":160,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062038\",\"hoTen\":\"Bùi Xuân Tùng\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":5,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":200,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062032\",\"hoTen\":\"Nguyễn Minh Hiếu\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":1,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":40,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062035\",\"hoTen\":\"Lâm Tấn Phương\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":2,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":80,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062099\",\"hoTen\":\"Lê Tấn Mỹ\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":3,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":120,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062005\",\"hoTen\":\"Nguyễn Văn Thành\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":4,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":160,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"},{\"maGV\":\"01062033\",\"hoTen\":\"Ngô Thị Lan\",\"donVi\":\"Khoa Kỹ thuật - Công nghệ\",\"maCV\":\"QPTN\",\"tenCV\":\"Quản lý phòng thí nghiệm\",\"soLuong\":5,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":200,\"ghiChu\":\"STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm\"}]',NULL,NULL,0),
(17,1,'CONG_TAC_KHAC','HDTT','UPLOAD','__test1.xlsx',NULL,2,0,10.00,1,'01079001','Lư Văn Điền','lvdien@tdu.edu.vn','Hội đồng cố vấn',1,'2026-12-09 01:56:06',NULL,'Ghi đè dữ liệu trùng (Thêm mới 2 dòng) từ __test1.xlsx','[{\"maGV\":\"__TEST1\",\"hoTen\":\"Test 1\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":2,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":4,\"dotThanhToan\":\"Học kỳ 1 2026-2027\"},{\"maGV\":\"__TEST2\",\"hoTen\":\"Test 2\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":3,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":6,\"dotThanhToan\":\"Học kỳ 1 2026-2027\"}]','[{\"action\":\"added\",\"maGV\":\"__TEST1\",\"hoTen\":\"Test 1\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"fields\":[{\"label\":\"Số lượng\",\"before\":\"—\",\"after\":\"2\"},{\"label\":\"Giờ QC\",\"before\":\"—\",\"after\":\"4\"}]},{\"action\":\"added\",\"maGV\":\"__TEST2\",\"hoTen\":\"Test 2\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"fields\":[{\"label\":\"Số lượng\",\"before\":\"—\",\"after\":\"3\"},{\"label\":\"Giờ QC\",\"before\":\"—\",\"after\":\"6\"}]}]',NULL,0),
(18,1,'CONG_TAC_KHAC','HDTT','REIMPORT_UPDATE','__test2.xlsx',NULL,2,0,12.00,1,'01079001','Lư Văn Điền','lvdien@tdu.edu.vn','Hội đồng cố vấn',1,'2026-12-09 01:56:06',NULL,'Ghi đè dữ liệu trùng (Ghi đè 1 dòng, Thêm mới 1 dòng) từ __test2.xlsx','[{\"maGV\":\"__TEST1\",\"hoTen\":\"Test 1\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":5,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":10,\"dotThanhToan\":\"Học kỳ 1 2026-2027\"},{\"maGV\":\"__TEST3\",\"hoTen\":\"Test 3\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":1,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":2,\"dotThanhToan\":\"Học kỳ 1 2026-2027\"}]','[{\"action\":\"updated\",\"maGV\":\"__TEST1\",\"hoTen\":\"Test 1\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"fields\":[{\"label\":\"Số lượng\",\"before\":\"2\",\"after\":\"5\"},{\"label\":\"Giờ QC\",\"before\":\"4\",\"after\":\"10\"}]},{\"action\":\"added\",\"maGV\":\"__TEST3\",\"hoTen\":\"Test 3\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"fields\":[{\"label\":\"Số lượng\",\"before\":\"—\",\"after\":\"1\"},{\"label\":\"Giờ QC\",\"before\":\"—\",\"after\":\"2\"}]}]',NULL,0),
(19,1,'CONG_TAC_KHAC','HDTT','UPLOAD','__test3.xlsx',NULL,2,0,12.00,1,'01079001','Lư Văn Điền','lvdien@tdu.edu.vn','Hội đồng cố vấn',1,'2026-12-09 01:56:06',NULL,'Nhập bổ sung 2 dòng mới (bỏ qua 2 dòng đã có) từ __test3.xlsx','[{\"maGV\":\"__TEST4\",\"hoTen\":\"Test 4\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":4,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":8,\"dotThanhToan\":\"Học kỳ 1 2026-2027\"},{\"maGV\":\"__TEST5\",\"hoTen\":\"Test 5\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":2,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":4,\"dotThanhToan\":\"Học kỳ 1 2026-2027\"}]','[{\"action\":\"added\",\"maGV\":\"__TEST4\",\"hoTen\":\"Test 4\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"fields\":[{\"label\":\"Số lượng\",\"before\":\"—\",\"after\":\"4\"},{\"label\":\"Giờ QC\",\"before\":\"—\",\"after\":\"8\"}]},{\"action\":\"added\",\"maGV\":\"__TEST5\",\"hoTen\":\"Test 5\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"fields\":[{\"label\":\"Số lượng\",\"before\":\"—\",\"after\":\"2\"},{\"label\":\"Giờ QC\",\"before\":\"—\",\"after\":\"4\"}]}]',NULL,0),
(20,1,'CONG_TAC_KHAC','HDTT','REIMPORT_UPDATE','__test4.xlsx',NULL,2,0,16.00,1,'01079001','Lư Văn Điền','lvdien@tdu.edu.vn','Hội đồng cố vấn',1,'2026-12-09 01:56:06',NULL,'Bổ sung & cập nhật (Cập nhật 1 dòng, Thêm mới 1 dòng) từ __test4.xlsx','[{\"maGV\":\"__TEST2\",\"hoTen\":\"Test 2\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":7,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":14,\"dotThanhToan\":\"Học kỳ 1 2026-2027\"},{\"maGV\":\"__TEST6\",\"hoTen\":\"Test 6\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"tenCV\":\"Hướng dẫn thực tập\",\"soLuong\":1,\"soTinChi\":0,\"soHocKyCVHT\":1,\"tongTietQC\":2,\"dotThanhToan\":\"Học kỳ 1 2026-2027\"}]','[{\"action\":\"updated\",\"maGV\":\"__TEST2\",\"hoTen\":\"Test 2\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"fields\":[{\"label\":\"Số lượng\",\"before\":\"3\",\"after\":\"7\"},{\"label\":\"Giờ QC\",\"before\":\"6\",\"after\":\"14\"}]},{\"action\":\"added\",\"maGV\":\"__TEST6\",\"hoTen\":\"Test 6\",\"donVi\":\"Khoa CNTT\",\"maCV\":\"HDTT\",\"fields\":[{\"label\":\"Số lượng\",\"before\":\"—\",\"after\":\"1\"},{\"label\":\"Giờ QC\",\"before\":\"—\",\"after\":\"2\"}]}]',NULL,0);
/*!40000 ALTER TABLE `lich_su_import_file` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `nguoi_dung`
--

DROP TABLE IF EXISTS `nguoi_dung`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `nguoi_dung` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `ma_nhan_su` varchar(50) NOT NULL COMMENT 'VD: TDU00128',
  `ho_ten` varchar(150) NOT NULL,
  `email` varchar(150) DEFAULT NULL,
  `sso_provider` enum('GOOGLE','MICROSOFT','LOCAL') DEFAULT 'GOOGLE' COMMENT 'Nhà cung cấp SSO',
  `sso_uid` varchar(255) DEFAULT NULL COMMENT 'Mã định danh duy nhất (sub/id) từ Google/Microsoft',
  `avatar_url` varchar(500) DEFAULT NULL,
  `chuc_vu` varchar(100) DEFAULT 'Giảng viên',
  `don_vi_id` int(11) DEFAULT NULL,
  `gioi_tinh` enum('Nam','Nữ') DEFAULT 'Nam',
  `ngay_sinh` varchar(20) DEFAULT NULL COMMENT 'Định dạng DD/MM/YYYY',
  `hoc_ham` varchar(50) DEFAULT NULL COMMENT 'Giáo sư, Phó Giáo sư hoặc để trống',
  `hoc_vi` varchar(50) DEFAULT 'Thạc sĩ' COMMENT 'Tiến sĩ, Thạc sĩ, Cử nhân...',
  `chuyen_mon` varchar(255) DEFAULT NULL,
  `nam_tot_nghiep` int(11) DEFAULT NULL,
  `nam_cong_nhan_pgs` varchar(20) DEFAULT NULL,
  `nam_cong_nhan_gs` varchar(20) DEFAULT NULL,
  `nam_tuyen_dung` int(11) DEFAULT NULL,
  `ngay_ky_hdld` varchar(20) DEFAULT NULL COMMENT 'Ngày ký HĐLĐ chính thức (DD/MM/YYYY)',
  `ccsp` varchar(50) DEFAULT 'Đã có' COMMENT 'Chứng chỉ sư phạm',
  `anh_van` varchar(50) DEFAULT 'B2',
  `tin_hoc` varchar(100) DEFAULT 'Ứng dụng CNTT Nâng cao',
  `kiem_nhiem` varchar(255) DEFAULT NULL,
  `don_vi_kiem_nhiem` varchar(255) DEFAULT NULL,
  `trang_thai` enum('HOAT_DONG','KHOA','NGHI_VIEC') DEFAULT 'HOAT_DONG',
  `lan_dang_nhap_cuoi` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `ma_nhan_su` (`ma_nhan_su`),
  UNIQUE KEY `email` (`email`),
  KEY `don_vi_id` (`don_vi_id`),
  KEY `idx_email` (`email`),
  KEY `idx_ma_nhan_su` (`ma_nhan_su`),
  KEY `idx_sso_uid` (`sso_uid`),
  CONSTRAINT `nguoi_dung_ibfk_1` FOREIGN KEY (`don_vi_id`) REFERENCES `don_vi` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=259 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `nguoi_dung`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `nguoi_dung` WRITE;
/*!40000 ALTER TABLE `nguoi_dung` DISABLE KEYS */;
INSERT INTO `nguoi_dung` VALUES
(1,'01079001','Lư Văn Điền','lvdien@tdu.edu.vn','GOOGLE',NULL,NULL,'Chủ tịch',1,'Nam','1952','','Cử nhân','',NULL,'','',2006,'','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(2,'01079002','Võ Minh Cân','vmcan@tdu.edu.vn','GOOGLE',NULL,NULL,'Thành viên',1,'Nam','1955','','Cử nhân','',NULL,'','',2006,'','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(3,'01078001','Nguyễn Tiến Dũng','ntdung@tdu.edu.vn','GOOGLE',NULL,NULL,'Chủ tịch',2,'Nam','10/08/1966','','Tiến sĩ','Quản trị kinh doanh',NULL,'','',2006,'','','','','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(4,'01078003','Võ Khắc Thường','vkthuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Chủ tịch',2,'Nam','07/04/1957','Phó giáo sư','PGS-TS','Kinh tế',NULL,'','',2006,'','','','','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(5,'01078002','Nguyễn Phước Quý Quang','npqquang@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Chủ tịch',2,'Nam','12/10/1974','','Tiến sĩ','Quản lý kinh tế',NULL,'','',2006,'','','','','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(6,'01078005','Nguyễn Đạt Chí','ndchi@tdu.edu.vn','GOOGLE',NULL,NULL,'Thành viên',2,'Nam','05/07/1958','','Cử nhân','Kinh tế',NULL,'','',2018,'','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(7,'01078004','Phan Văn Thơm','pvthom@tdu.edu.vn','GOOGLE',NULL,NULL,'Thành viên',2,'Nam','19/08/1941','Phó giáo sư','PGS-TS','Hóa học',NULL,'','',2006,'','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(8,'01059045','Trần Công Luận','tcluan@tdu.edu.vn','GOOGLE',NULL,NULL,'Hiệu trưởng',3,'Nam','07/12/1953','Giáo sư','GS-TS','Dược học',NULL,'','',2012,'','','','','x','Khoa Dược - Điều dưỡng','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(9,'01066046','Nguyễn Ngọc Minh','nnminh@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Hiệu trưởng',3,'Nam','21/08/1952','','Tiến sĩ','Kinh tế',NULL,'','',2011,'','','','','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(10,'1078006','Lại Xuân Thủy','lxthuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Hiệu trưởng',3,'Nam','28/07/1964','Phó giáo sư','PGS-TS','Kinh tế học (chuyên ngành Quản trị kinh doanh quốc tế)',NULL,'','',2025,'','','','','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(11,'01065021','Nguyễn Hữu Danh','nhdanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa, Trưởng BM',4,'Nam','25/09/1980','','Tiến sĩ','Toán ứng dụng',2024,'','',2008,'15/10/2008','Có','B2; IELTS 5.5','CN SP Toán - Tin','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(12,'01065023','Trần Trung Du','ttdu@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa',4,'Nam','26/03/1985','','Thạc sĩ','Giáo dục học',2013,'','',2008,'10/12/2008','Có','CN NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(13,'01065010','Võ Thị Mộng Thúy','vtmthuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',4,'Nữ','15/01/1983','','Thạc sĩ','Toán giải tích',2010,'','',2009,'08/07/2009','Có','B2; CN NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(14,'01065019','Nguyễn Thị Thúy An','nttan@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',4,'Nữ','29/12/1982','','Thạc sĩ','Toán giải tích',2014,'','',2007,'01/10/2007','Có','B1, CNAV','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(15,'01065009','Nguyễn Lê Hoài Phương','nlhphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',4,'Nam','29/05/1976','','Thạc sĩ','Vật lý kỹ thuật',2007,'','',2007,'01/08/2007','ĐHSP','Tương đương C','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(16,'01065024','Trương Thị Mỹ Dung','ttmdung@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',4,'Nữ','24/07/1980','','Thạc sĩ','Đại số và lí thuyết số',2008,'','',2009,'04/04/2009','Có','CN NNA','CC B;  CN SP Toán - Tin','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(17,'01065007','Trịnh Thị Thành Minh','tttminh@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',4,'Nữ','26/01/1986','','Thạc sĩ','Giáo dục học',2013,'','',2009,'15/11/2009','Có','CN NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:36','2026-11-18 08:23:24'),
(18,'01065014','Nguyễn Thành Trung','nttrung@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',4,'Nam','23/05/1986','','Thạc sĩ','Giáo dục học',2015,'','',2011,'10/01/2011','ĐHSP','B1','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(19,'01081008','Nguyễn Thị Thúy Vân','nttvan@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',4,'Nữ','25/09/1986','','Thạc sĩ','Triết học',2014,'','',2009,'01/09/2009','Có','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(20,'01081005','Lê Thị Ngần','ltngan@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',4,'Nữ','20/10/1986','','Thạc sĩ','Triết học',2014,'','',2009,'01/09/2009','Có','CN NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(21,'01081003','Ngô Đức Hồng','ndhong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',4,'Nam','10/10/1952','','Thạc sĩ','Kinh tế chính trị',1999,'','',2013,'09/08/2013','Có','Miễn','Miễn','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(22,'01065035','Lâm Hồng Loan Chị','lhlchi@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên, Phó trưởng BM',5,'Nữ','15/01/1987','','Thạc sĩ','Luật kinh tế',2015,'','',2016,'04/03/2016','x','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(23,'01065036','Nguyễn Hồng Chi','nhchi@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',5,'Nữ','05/08/1988','','Thạc sĩ','Luật kinh tế',2015,'','',2016,'22/10/2016','x','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(24,'01060010','Nguyễn Minh Nhật','nmnhat@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',5,'Nam','20/12/1984','','Thạc sĩ','Luật kinh tế',2015,'','',2017,'01/02/2017','x','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(25,'01082067','Trần Hữu Nghĩa','thnghia@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',5,'Nam','23/09/1987','','Thạc sĩ','Luật Kinh tế',2016,'','',2026,'02/01/2027','Có, ĐHSP (sử)','NNA','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(26,'01065015','Đinh Thị Lan Hương','dtlhuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',5,'Nữ','01/06/1984','','Thạc sĩ','Luật kinh tế',2025,'','',2008,'01/12/2008','0','CN NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(27,'01070010','Mạc Thiện Kim Thi','mtkthi@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',5,'Nữ','13/12/1983','','Thạc sĩ','Luật kinh tế',2024,'','',2010,'15/03/2010','0','VB2 NNA','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(28,'01067014','Trần Thanh Khương','ttkhuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',6,'Nam','10/12/2000','','Thạc sĩ','Luật kinh tế',2025,'','',2022,'04/11/2022','0','B1','Nâng cao','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(29,'01059123','Huỳnh Ngọc Trung Dung','hntdung@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',7,'Nam','10/08/1985','','Thạc sĩ','Hoá sinh học',2015,'','',2015,'01/08/2015','CCSP','Toefl 450 B','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(30,'01059148','Nguyễn Phú Quý','npquy@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng Khoa, GV',8,'Nam','09/07/1993','','Tiến sĩ','Hoá hữu cơ',2024,'','',2015,'01/08/2015','CCSP','IELTS , B1','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(31,'01059021','Đoàn Thanh Trúc','dttruc@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng khoa',8,'Nữ','31/08/1989','','Thạc sĩ','Hóa dược',2015,'','',2014,'11/08/2014','CCSP','B2','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(32,'01059027','Dương Thị Bích','dtbich@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng BM, GV',8,'Nữ','22/08/1979','','Tiến sĩ','Vi sinh vật học',2020,'','',2010,'03/05/2010','CCSP','B2','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:24'),
(33,'01059043','Hà Thanh Mỹ Phương','htmphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',8,'Nữ','22/02/1981','','Tiến sĩ','Hoá hữu cơ',2020,'','',2010,'23/10/2010','CCSP','C, B2','UDCNTT NC','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(34,'01059008','Nguyễn Thị Mai Duyên','ntmduyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','04/07/1986','','Thạc sĩ','Y tế công cộng',2015,'','',2010,'13/12/2010','CCSP','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(35,'01059039','Nguyễn Thị Hồng Nguyên','nthnguyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng khoa',8,'Nữ','20/04/1987','','Thạc sĩ','Y tế công cộng',2014,'','',2011,'06/11/2011','CCSP','B1','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(36,'01059017','Lê Phú Nguyên Thảo','lpnthao@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nam','04/09/1988','','Thạc sĩ-CKI','Dược lý và dược lâm sàng',2020,'','',2011,'15/11/2011','CCSP','B2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(37,'01059034','Trần Trúc Linh','ttlinh@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','30/04/1985','','Thạc sĩ','Y tế công cộng',2015,'','',2012,'15/04/2012','CCSP','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(38,'01059030','Nguyễn Chí Toàn','nctoan@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nam','20/12/1986','','Thạc sĩ-CKI','Kiểm nghiệm thuốc và độc chất',2021,'','',2013,'13/07/2013','CCSP','B1','UDCNTT CC','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(39,'01059024','Thái Thị Kim Tươi','ttktuoi@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','24/10/1990','','Thạc sĩ','Dược lý và dược lâm sàng',2022,'','',2014,'01/06/2014','CCSP','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(40,'01059026','Nguyễn Ngọc Yến','nnyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','07/07/1985','','Thạc sĩ','Hoá hữu cơ',2013,'','',2014,'10/06/2014','CCSP','CN Anh văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(41,'01059040','Võ Huỳnh Như','vhnhu@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','23/12/1990','','Thạc sĩ','Dược lý và dược lâm sàng',2019,'','',2014,'10/06/2014','CCSP','VB2 NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(42,'01059012','Giang Thị Thu Hồng','gtthong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','25/05/1987','','Thạc sĩ','Dược lý và dược lâm sàng',2022,'','',2015,'09/02/2015','CCSP','B1','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:37','2026-11-18 08:23:25'),
(43,'01059018','Nguyễn Phương Thảo','npthao@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','12/08/1991','','Thạc sĩ','Dược lý và dược lâm sàng',2022,'','',2015,'02/05/2015','CCSP','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(44,'01059141','Vũ Thị Thảo Ly','vttly@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','03/01/1991','','Thạc sĩ','Dược lý và dược lâm sàng',2019,'','',2015,'01/12/2015','CCSP','B','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(45,'01059145','Nguyễn Thị Đào','ntdao@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nam','1984','','Thạc sĩ','Điều dưỡng',2018,'','',2018,'07/12/2018','CCSP','VB2 AV','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(46,'01059041','Nguyễn Hữu Phúc','nhphuc@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nam','07/01/1987','','Thạc sĩ','Dược liệu - Dược học cổ truyền',2019,'','',2014,'01/01/2014','CCSP','B','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(47,'01063007','Nguyễn Xuân Linh','nxlinh@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','13/08/1980','','Thạc sĩ','Công nghệ sinh học',2008,'','',2007,'01/07/2007','CCSP','VB2 NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(48,'01067003','Nguyễn Thị Kim Bằng','ntkbang@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',8,'Nữ','23/12/1987','','Kỹ sư','Công nghệ thông tin',2010,'','',2011,'01/01/2011','CCSP','B','KS','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(49,'01059048','Cao Thị Minh Nguyệt','ctmnguyet@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',8,'Nữ','18/06/1976','','Thạc sĩ','Dược lý-Dược lâm sàng',2022,'','',2010,'24/08/2010','CCSP','VB2 NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(50,'01059154','Trần Văn Vủ','tvvu@tdu.edu.vn','GOOGLE',NULL,NULL,'Nhân viên',8,'Nam','16/03/1987','','Cao đẳng','Y sĩ đa khoa',2023,'','',2016,'15/06/2016','K','K','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(51,'01059011','Quách Thị Thu Hằng','qtthang@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',8,'Nữ','01/03/1976','','Thạc sĩ-CKI','Dược lý và dược lâm sàng',2020,'','',2012,'01/08/2012','CCSP','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(52,'01059167','Trần Thu Hồng','tthong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nữ','16/08/1965','','Thạc sĩ','Điều dưỡng',2008,'','',2021,'20/03/2021','CCSP','C','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(53,'01059036','Nguyễn Tấn Lộc','ntloc@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',8,'Nam','17/06/1970','','CKI','Nội khoa',2010,'','',2013,'15/12/2013','CCSP','Toeic 485 B','UDCNTT CB','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(54,'01060002','Trần Kiều Nga','tknga@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng khoa',9,'Nữ','23/12/1977','','Tiến sĩ','Quản trị kinh doanh',2015,'','',2006,'01/08/2006','Có','C','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:25'),
(55,'01060045','Nguyễn Thiện Phong','ntphong@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa',9,'Nam','10/01/1958','','Tiến sĩ','Tài chính - Ngân hàng',2008,'','',2018,'01/05/2018','Có','C','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:26'),
(56,'01060016','Thái Thị Bích Trân','ttbtran@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',9,'Nữ','18/04/1984','','Thạc sĩ','Tài chính - Ngân hàng',2013,'','',2008,'01/10/2008','Có','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:26'),
(57,'01060003','Phan Ngọc Bảo Anh','pnbanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',9,'Nữ','28/07/1991','','Thạc sĩ','Tài chính - Ngân hàng',2016,'','',2014,'11/01/2014','Có','CNAV','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:26'),
(58,'01060013','Huỳnh Thị Cẩm Thơ','htctho@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',9,'Nữ','01/01/1985','','Thạc sĩ','Tài chính - Ngân hàng',2016,'','',2013,'11/11/2013','Có','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:38','2026-11-18 08:23:26'),
(59,'1060065','Hồ Thị Thúy Vi','httvi@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',9,'Nữ','12/12/2000','','Thạc sĩ','Kế toán',2025,'','',2026,'','K','Cử nhân','UDCNTTNC','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(60,'1060064','Nguyễn Thị Chúc Khuy','ntckhuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',9,'Nữ','11/09/1998','','Thạc sĩ','Kế toán',2025,'','',2026,'','K','Cử nhân','UDCNTTNC','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(61,'01060029','Đinh Công Hiển','dchien@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',9,'Nam','08/09/1995','','Thạc sĩ','Tài chính - Ngân hàng',2020,'','',2019,'01/05/2019','Có','CNAV','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(62,'01060018','Trần Thúy Hằng','tthang@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',9,'Nữ','09/12/1985','','Thạc sĩ','Tài chính - Ngân hàng',2017,'','',2009,'01/09/2009','Có','B1','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(63,'01060042','Trương Văn Sang','tvsang@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',9,'Nam','25/02/1982','','Thạc sĩ','Tài chính - Ngân hàng',2013,'','',2021,'01/06/2021','Có','B1','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(64,'01060004','Nguyễn Trí Dũng','ntdung2@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',9,'Nam','19/10/1970','','Thạc sĩ','Tài chính - Ngân hàng',2010,'','',2011,'04/07/2011','Có','Ko','CNTTCB','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(65,'01061001','Đào Duy Huân','ddhuan@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng khoa',10,'Nam','25/12/1952','Phó giáo sư','NGƯT-PGS - TS','Quản trị kinh doanh',1988,'2002','',2007,'01/07/2007','0','Tiếng Nga: D Anh văn C','0','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(66,'01061037','Võ Khắc Huy','vkhuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa, Trưởng BM',10,'Nam','06/10/1985','','Tiến sĩ','Quản trị kinh doanh',2021,'','',2016,'05/11/2016','Có','Cử nhân Anh văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(67,'01064035','Dương Thanh Xuân','dtxuan@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa',10,'Nữ','28/01/1984','','Thạc sĩ','Địa lý học',2012,'','',2008,'01/10/2008','x','Cử nhân Anh','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(68,'01061004','Trần Minh Hùng','tmhung@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa, PTBM QTDVDL&LH',10,'Nam','06/07/1976','','Thạc sĩ','Quản trị kinh doanh',2010,'','',2012,'17/07/2012','CCSP','B1','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(69,'1061093','Phan Tri Tuấn Anh','pttanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng BM, GV',10,'Nam','05/06/1972','','Tiến sĩ','Quản trị kinh doanh',NULL,'','',NULL,'','CCSP','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(70,'01061006','Đinh Vũ Long','dvlong@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM Marketing,  Giảng viên',10,'Nam','25/02/1979','','Thạc sĩ','Quản trị kinh doanh',2005,'','',2008,'15/08/2008','Có','Anh văn Bậc 3','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(71,'01060011','Nguyễn Kim Thắm','nktham@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',10,'Nữ','18/09/1981','','Thạc sĩ','Kinh tế nông nghiệp',2010,'','',2010,'10/10/2010','Có','Cử nhân Anh văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(72,'01061020','Huỳnh Thị Kiều Thu','htkthu@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',10,'Nữ','25/07/1983','','Thạc sĩ','Quản trị kinh doanh',2015,'','',2009,'04/08/2009','Có','Cử nhân Anh văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(73,'01061007','Trịnh Bửu Nam','tbnam@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM QTKS, GV',10,'Nam','30/08/1974','','Thạc sĩ','Quản trị kinh doanh',2014,'','',2011,'15/09/2011','Có','Anh văn Bậc 3','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:39','2026-11-18 08:23:26'),
(74,'01061065','Phạm Minh Thủy','pmthuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM KDQT-Logistic, Giảng viên',10,'Nữ','23/03/1995','','Thạc sĩ','Kinh tế học',2019,'','',2022,'16/05/2022','Có','Anh văn Bậc 4','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(75,'01064030','Cao Thị Sen','ctsen@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM VNH, GV',10,'Nữ','26/09/1984','','Thạc sĩ','Việt Nam học',2012,'','',2011,'04/07/2011','x','Cử nhân Anh','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(76,'01064016','Lê Thị Mai Hương','ltmhuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM Du lịch,  Giảng viên',10,'Nữ','15/11/1977','','Thạc sĩ','Lịch sử Việt Nam',2004,'','',2020,'15/09/2020','x','Cử nhân Anh','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(77,'01061018','Nguyễn Tương Lai','ntlai@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',10,'Nam','15/05/1986','','Thạc sĩ','Quản trị kinh doanh',2016,'','',2010,'23/10/2010','x','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(78,'01061049','Phạm Kim Quyên','pkquyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',10,'Nữ','08/12/1988','','Thạc sĩ','Quản trị kinh doanh',2018,'','',2019,'01/05/2019','Có','Cử nhân Anh văn','B','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(79,'01064036','Nguyễn Thanh Đào','ntdao2@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',10,'Nữ','21/02/1987','','Thạc sĩ','Văn học Việt Nam',2014,'','',2010,'15/12/2010','CCSP','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(80,'01061014','Nguyễn Thị Thanh Trúc','ntttruc@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',10,'Nữ','09/05/1978','','Thạc sĩ','Quản trị kinh doanh',2014,'','',2012,'16/06/2012','Có','Anh văn B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(81,'01062004','Đỗ Chí Tâm','dctam@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa phụ trách,  Phó trưởng BM',11,'Nam','12/11/1984','','Thạc sĩ','Kỹ thuật điều khiển và tự động hóa',2012,'','',2009,'15/03/2009','CCSP','B, TOEFL 463','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(82,'01062024','Lã Hồng Hải','lhhai@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa',11,'Nam','02/10/1984','','Tiến sĩ','Kỹ thuật xây dựng',2025,'','',2014,'10/05/2014','Không','TOFEL 503, B2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(83,'01062020','Nguyễn Chí Cường','nccuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nam','11/06/1979','','Thạc sĩ','Hệ thống thông tin',2010,'','',2009,'01/10/2009','CCSP','VB2 NNA','KSTH','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(84,'01062006','Nguyễn Vĩnh Thành','nvthanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',11,'Nam','17/12/1983','','Thạc sĩ','Kỹ thuật điện tử',2013,'','',2010,'22/03/2010','CCSP','TOEFL500','B, TH cơ bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(85,'01062009','Trần Đức Thưởng','tdthuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',11,'Nam','28/07/1987','','Thạc sĩ','Kỹ thuật xây dựng',2016,'','',2010,'23/08/2010','CCSP','VB2 NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(86,'01062038','Bùi Xuân Tùng','bxtung@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',11,'Nam','13/02/1978','','Thạc sĩ','Hệ thống thông tin',2021,'','',2009,'15/05/2009','CCSP','VB2 NNA','KSTH','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(87,'01062032','Nguyễn Minh Hiếu','nmhieu@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nam','16/07/1979','','Thạc sĩ','Giáo dục học',2013,'','',2006,'01/11/2006','CC LL DẠY HỌC VÀ GD, Thạc sĩ Giáo dục học','B1','KSTH','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(88,'01062035','Lâm Tấn Phương','ltphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nam','01/01/1986','','Thạc sĩ','Hệ thống thông tin',2015,'','',2009,'01/03/2009','CCSP','B1','KSTH','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:26'),
(89,'01062099','Lê Tấn Mỹ','ltmy@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nam','1993','','Thạc sĩ','Kỹ thuật điều khiển và tự động hóa',2019,'','',2022,'15/10/2022','CCSP','B1','THVP','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(90,'01062011','Đỗ Trần Như Vân','dtnvan@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nữ','29/09/1981','','Thạc sĩ','Kỹ thuật xây dựng',2007,'','',2010,'02/10/2010','CCSP','B Tiếng Anh, Học thạc sĩ chương trình liên kết giữ','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(91,'01062005','Nguyễn Văn Thành','nvthanh2@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nam','18/01/1980','','Thạc sĩ','Kỹ thuật xây dựng',2015,'','',2009,'21/06/2009','CCSP','TOEIC 450','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(92,'01062076','Nguyễn Phượng Kiều','npkieu@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nữ','03/12/1993','','Thạc sĩ','Kỹ thuật xây dựng',2018,'','',2020,'01/02/2020','CCSP','TOEIC 605','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(93,'01062034','Trịnh Quang Minh','tqminh@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nam','10/04/1978','','Thạc sĩ','Giáo dục học',2013,'','',2006,'01/06/2006','CC LL DẠY HỌC VÀ GD, Thạc sĩ Giáo dục học','TOEFL 480','KSTH','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(94,'01062033','Ngô Thị Lan','ntlan@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nữ','08/10/1985','','Thạc sĩ','Giáo dục học',2013,'','',2010,'22/04/2010','CCSP','B1','KSTH','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(95,'01062030','Nguyễn Anh Huy','nahuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',11,'Nam','20/10/1974','','Thạc sĩ','Luật kinh tế',2025,'','',2008,'15/12/2008','CCSP','VB2 NNA','B, TH cơ bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(96,'01062088','Phan Quốc Toàn','pqtoan@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',11,'Nam','25/08/1989','','Thạc sĩ','Luật kinh tế',2026,'','',2019,'02/10/2019','0','VB2 NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(97,'01062015','Đặng Kim Sản','dksan@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',11,'Nam','16/08/1964','','Cử nhân','Sư phạm Toán học',1989,'','',2010,'23/08/2010','ĐHSP','HS giỏi AV  cấp tỉnh','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(98,'01062039','Phan Thanh Tuyền','pttuyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',11,'Nữ','09/10/1983','','Cử nhân','Quản trị kinh doanh',2012,'','',2011,'01/04/2011','0','A, VB2 NNA','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(99,'01062023','Nguyễn Trường Giang','ntgiang@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',11,'Nam','09/10/1969','','Thạc sĩ','Kỹ thuật xây dựng',2015,'','',2009,'02/06/2009','CCSP','TOEFL 450','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:40','2026-11-18 08:23:27'),
(100,'01064012','Phạm Thu Hằng','pthang@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa',12,'Nữ','09/02/1980','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn',2008,'','',2008,'01/01/2008','SP','B2 - AV','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(101,'01064034','Phan Thị Minh Uyên','ptmuyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng khoa',12,'Nữ','14/04/1978','','Thạc sĩ','Ngôn ngữ học ứng dụng tiếng Anh',2010,'','',2008,'01/10/2008','Đạt','C1 anh văn   B1 pháp văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(102,'01064005','Nguyễn Thúy Diễm','ntdiem@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên, Trưởng BM',12,'Nữ','27/03/1986','','Tiến sĩ','Văn hoá học',2024,'','',2008,'15/11/2008','SP','VB2-AV','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(103,'01064022','Nguyễn Hiệp Thanh Nga','nhtnga@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',12,'Nữ','22/05/1976','','Tiến sĩ','Quản lý giáo dục',2015,'','',2008,'15/04/2008','Đạt','Đang học VB2 pháp văn, C1 Aptis ESOL','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(104,'01064011','Nguyễn Thị Thúy Hằng','ntthang@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',12,'Nữ','20/03/1981','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn TA',2011,'','',2009,'01/01/2009','Đạt','C1 anh văn   C pháp văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(105,'01064009','Huỳnh Thị Mỹ Duyên','htmduyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',12,'Nữ','11/06/1982','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn TA',2010,'','',2009,'01/05/2009','Đạt','IELTS 7.0   C Pháp văn Cử nhân pháp văn','B, lập trình viên','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(106,'01064025','Nguyễn Thị Mỹ Nhung','ntmnhung@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nữ','10/12/1981','','Thạc sĩ','Văn học Việt Nam',2011,'','',2012,'01/01/2012','SP','B1-AV','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(107,'01064003','Nguyễn Minh Ca','nmca@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nam','01/01/1985','','Tiến sĩ','Văn hoá học',2024,'','',2008,'15/11/2008','SP','VB2-AV','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(108,'01064014','Ngô Thị Minh Hiếu','ntmhieu@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nữ','01/01/1981','','Thạc sĩ','Văn học',2009,'','',2012,'01/05/2012','SP','B-AV C1-  Tiếng Trung','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(109,'01064024','Huỳnh Nguyễn Bảo Ngọc','hnbngoc@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nữ','20/09/1978','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn TA',2018,'','',2008,'15/04/2008','Đạt','C1 anh văn   B1 pháp văn','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(110,'01064020','Bùi Thị Trúc Ly','bttly@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nữ','04/08/1987','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn TA',2015,'','',2011,'11/09/2011','Đạt','C1 anh văn   C pháp văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(111,'01068009','Mai Thành Hiệp','mthiep@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nam','19/02/1986','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn TA',2013,'','',2008,'11/09/2008','Đạt','C pháp văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(112,'01064126','Lê Thị Trúc Đào','lttdao@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nữ','01/01/1990','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn TA',2019,'','',2026,'02/01/2026','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(113,'011090001','Trương Hà Thế Cương','thtcuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nam','03/02/1984','','Thạc sĩ','Quản lý Kỹ thuật và Xây dựng',2019,'','',2026,'05/01/2026','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(114,'01064023','Hứa Như Ngọc','hnngoc@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nữ','03/06/1987','','Thạc sĩ','Ngôn ngữ Anh',2015,'','',NULL,'09/08/2013','Đạt','B1 Na Uy   B1 Pháp văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(115,'01064038','Ngô Thị Thu Thảo','nttthao@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',12,'Nữ','06/01/1984','','Cử nhân','Tiếng anh',2006,'','',2008,'01/05/2008','SP','CNAV','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:41','2026-11-18 08:23:27'),
(116,'01064123','Hồ Trường Hậu','hthau@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',12,'Nam','01/01/2002','','Đại học','Truyền thông đa phương tiện',2024,'','',2024,'15/11/2024','0','B1-AV','CC CNTT - Nâng cao','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(117,'01064013','Đặng Thị Hạnh','dthanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nữ','16/11/1976','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn TA',2011,'','',2008,'01/07/2008','Đạt','C1 tiếng Anh   C Pháp văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(118,'01064028','Wa Thái Như Phương (nghỉ không hưởng lương)','wtnphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nữ','12/09/1983','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn TA',2010,'','',2008,'01/10/2008','Đạt','C1 anh văn   C pháp văn','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(119,'011090006','Vương Chấn Nguyên','vcnguyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',12,'Nam','','','','',NULL,'','',NULL,'','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(120,'01063002','Nguyễn Lê Hoàng Yến','nlhyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng khoa phụ trách,  Phó trưởng BM',13,'Nữ','02/03/1977','','Thạc sĩ','Nuôi trồng thuỷ sản',2007,'','',2008,'15/10/2008','X','VB2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(121,'01063008','Tạ Văn Phương','tvphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng BM',13,'Nam','14/12/1973','','Tiến sĩ','Nuôi trồng thuỷ sản',2017,'','',2009,'15/06/2009','X','VB2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(122,'01063049','Võ Văn Bình','vvbinh@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng BM, GV',13,'Nam','01/01/1975','','Tiến sĩ','Khoa học đất',2016,'','',2015,'01/02/2016','0','B2','CNTTCB','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(123,'01063079','Nguyễn Thị Chúc','ntchuc@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng BM, GV',13,'Nữ','24/11/1978','','Tiến sĩ','Bệnh lý học và chữa bệnh vật nuôi',2022,'','',2018,'01/05/2018','X','VB2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(124,'01063152','Huỳnh Thị Thu Hương','htthuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng BM, GV',13,'Nữ','21/03/1988','','Tiến sĩ','Khoa học thực phẩm',2024,'','',2025,'01/12/2025','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(125,'01063035','Mai Linh Cảnh','mlcanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',13,'Nam','16/03/1988','','Thạc sĩ','Quản lý đất đai',2014,'','',2016,'15/08/2016','có','B1, NNA','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(126,'01063050','Võ Thị Kiên Hảo','vtkhao@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng khoa, GV',13,'Nữ','28/12/1984','','Thạc sĩ','Công nghệ thực phẩm',2010,'','',2016,'04/03/2016','X','VB2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(127,'01063096','Trịnh Thị Hồng Mơ','tthmo@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng BM, GV',13,'Nữ','23/03/1993','','Thạc sĩ','Thú y',2019,'','',2019,'03/11/2019','X','VB2','CNTTCB','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(128,'01063150','Lê Văn Phong','lvphong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nam','28/04/1992','','Tiến sĩ','Chăn nuôi',2025,'','',2025,'01/12/2025','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(129,'01063124','Phan Nhân','pnhan@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nam','07/09/1995','','Thạc sĩ','Chăn nuôi',2021,'','',2022,'26/11/2022','X','B1','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(130,'01063013','Trần Ngọc Huyền','tnhuyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nữ','04/01/1987','','Thạc sĩ','Nuôi trồng thuỷ sản',2013,'','',2010,'22/11/2010','X','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:27'),
(131,'01059005','Nguyễn Kim Đông','nkdong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nam','05/08/1982','','Thạc sĩ','Công nghệ thực phẩm',2012,'','',2012,'01/08/2012','X','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:42','2026-11-18 08:23:28'),
(132,'01063012','Phạm Thị Mỹ Xuân','ptmxuan@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nữ','11/01/1987','','Thạc sĩ','Nuôi trồng thuỷ sản',2013,'','',2012,'01/08/2012','X','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(133,'01063010','Nguyễn Thị Thu Thảo','nttthao2@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nữ','21/05/1985','','Thạc sĩ','Công nghệ thực phẩm',2010,'','',2014,'10/05/2014','X','VB2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(134,'01062025','Nguyễn Huy Hoàng','nhhoang@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nam','24/04/1985','','Thạc sĩ','Khoa học môi trường',2013,'','',2014,'02/02/2015','X','VB2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(135,'01063034','Lê Nguyễn Tường Vi','lntvi@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nữ','25/11/1990','','Thạc sĩ','Công nghệ thực phẩm',2015,'','',2016,'04/03/2016','X','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(136,'01063033','Hà Phương Thảo','hpthao@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nữ','30/01/1984','','Thạc sĩ','Công nghệ thực phẩm',2014,'','',2016,'04/03/2016','X','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(137,'01063118','Nguyễn Minh Trí','nmtri@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nam','14/04/1977','','Thạc sĩ','Thú y',2017,'','',2022,'20/06/2022','X','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(138,'01063125','Nguyễn Thị Mỹ Phương','ntmphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nữ','1987','','Thạc sĩ','Thú y',2014,'','',2022,'08/02/2023','X','B1','TH cơ bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(139,'01063083','Trương Thị Ý Nhi','ttynhi@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nữ','27/03/1992','','Thạc sĩ','Công nghệ sinh học',2018,'','',2019,'31/05/2019','X','VB2','TH cơ bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(140,'01063005','Tăng Minh Khoa','tmkhoa@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nam','10/09/1976','','Thạc sĩ','Nuôi trồng thuỷ sản',2009,'','',2009,'06/12/2009','X','B','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(141,'01063011','Trần Ngọc Tuyền','tntuyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Giảng viên',13,'Nữ','12/12/1975','','Thạc sĩ','Nuôi trồng thuỷ sản',2009,'','',2009,'08/07/2009','X','VB2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(142,'01074003','Phan Thị Trúc Phương','pttphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',13,'Nữ','26/06/1973','','Thạc sĩ','Luật kinh tế',2010,'','',2010,'10/05/2014','0','VB2','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(143,'01063014','Lê Hoàng Bảo Trinh','lhbtrinh@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',13,'Nữ','04/05/1981','','Thạc sĩ','Quản trị kinh doanh',2015,'','',2012,'01/08/2012','0','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(144,'01068002','Trần Hữu Xinh','thxinh@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng phòng - Trợ lý CTHĐQT',14,'Nam','19/07/1981','','Tiến sĩ','Quản trị kinh doanh',2016,'','',NULL,'01/05/2006','0','0','0','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(145,'01068010','Lê Phước Khiêm','lpkhiem@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng phòng',14,'Nam','01/09/1986','','Thạc sĩ','Hệ thống thông tin',2016,'','',2009,'15/07/2009','X','B1','ThS CNTT','x','Khoa KT-CN','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(146,'01068012','Lâm Thị Kim Ngân','ltkngan@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',14,'Nữ','07/12/1982','','Thạc sĩ','Khoa học môi trường',2009,'','',2009,'01/02/2009','X','C','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(147,'01062014','Âu Nguyễn Thảo Nguyên','antnguyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',14,'Nữ','14/01/1985','','Thạc sĩ','Quản trị kinh doanh',2021,'','',2009,'08/07/2009','X','Cử nhân','Kỹ sư','x','Khoa KT-CN','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(148,'01085016','Hồ Thị Huỳnh Như','hthnhu@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',14,'Nữ','12/12/2000','','Kỹ sư','Công nghệ thông tin',2023,'','',NULL,'01/09/2024','Không','B1','Kỹ sư','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(149,'01068031','Lê Nguyễn Anh Lộc','lnaloc@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',14,'Nam','07/12/2003','','Cử nhân','Luật kinh tế',2026,'','',2026,'','Không','B1','Tin học nâng cao','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(150,'01068020','Nguyễn Văn Vũ','nvvu@tdu.edu.vn','GOOGLE',NULL,NULL,'Bảo vệ',14,'Nam','01/01/1970','','Khác','Khác',1986,'','',NULL,'03/10/2008','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:43','2026-11-18 08:23:28'),
(151,'01068018','Ngô Thanh Tâm','nttam@tdu.edu.vn','GOOGLE',NULL,NULL,'Bảo vệ',14,'Nam','06/04/1982','','Khác','Khác',1997,'','',NULL,'15/06/2011','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(152,'01068016','Trần Thanh Phương','ttphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Bảo vệ',14,'Nam','01/01/1974','','Khác','Khác',1986,'','',NULL,'03/02/2012','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(153,'01068005','Ngô Văn Đẹp','nvdep@tdu.edu.vn','GOOGLE',NULL,NULL,'Bảo vệ',14,'Nam','01/01/1969','','Khác','Khác',1985,'','',NULL,'04/10/2008','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(154,'01068029','Nguyễn Việt Thắng','nvthang@tdu.edu.vn','GOOGLE',NULL,NULL,'Bảo vệ',14,'Nam','24/12/1963','','Kỹ sư','Chăn nuôi-Thú y',1989,'','',NULL,'04/06/2022','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(155,'01068032','Nguyễn Thành Duy','ntduy@tdu.edu.vn','GOOGLE',NULL,NULL,'Tài xế',14,'Nam','03/12/1989','','Khác','Khác',2006,'','',NULL,'01/08/2024','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(156,'01068025','Từ Gia Long','tglong@tdu.edu.vn','GOOGLE',NULL,NULL,'Tài xế',14,'Nam','26/01/1970','','Khác','Khác',1987,'','',NULL,'20/03/2017','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(157,'01068026','Chu Mạnh Lành','cmlanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Tài xế',14,'Nam','02/01/1984','','Khác','Khác',2018,'','',NULL,'04/01/2022','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(158,'01073002','Đặng Hoàng Tuấn','dhtuan@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng phòng',15,'Nam','10/09/1986','','Thạc sĩ','Hệ thống thông tin',2015,'','',NULL,'06/03/2010','Có','B1','Thạc sĩ Hệ thống thông tin','x','Khoa KT-CN','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(159,'01060054','Lê Vũ Linh','lvlinh@tdu.edu.vn','GOOGLE','117664017520162737816','https://lh3.googleusercontent.com/a/ACg8ocJrMgqcNScr9mDqt3RwiK22ciHI9r-n5lIo4D09ryBIhqH4HQ=s96-c','Giảng viên',15,'Nam','07/10/2000','','Kỹ sư','Công nghệ thông tin',2022,'','',NULL,'15/04/2024','Không','B1','Kỹ sư','','','HOAT_DONG','2026-11-18 15:47:59','2026-11-18 06:22:44','2026-11-18 08:47:59'),
(160,'01067016','Mai Nhựt Long','mnlong@tdu.edu.vn','GOOGLE','110919289625935573741','https://lh3.googleusercontent.com/a/ACg8ocIJAVw9SIcyZGHbXBsC1G4sh5yYvS1_WMCaRg8GGXznbZSJig=s96-c','Chuyên viên',15,'Nam','24/09/2001','','Kỹ sư','Công nghệ thông tin',2024,'','',NULL,'08/05/2024','Có','B1','Kỹ sư CNTT','','','HOAT_DONG','2026-12-10 10:34:58','2026-11-18 06:22:44','2026-12-10 03:34:58'),
(161,'01062010','Phạm Thị Cẩm Tú','ptctu@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',15,'Nữ','19/05/1986','','Thạc sĩ','Công nghệ thông tin',2008,'','',NULL,'10/06/2009','Đạt','VB2 NNA','KSTH','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(162,'01071001','Nguyễn Xuân Tiền','nxtien@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng phòng',16,'Nữ','20/03/1980','','Thạc sĩ','Luật kinh tế',2015,'','',NULL,'01/08/2006','Có','B1 AV CN.AV','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(163,'01071014','Nguyễn Thị Kim An','ntkan@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng phòng',16,'Nữ','12/10/1978','','Thạc sĩ','Quản trị kinh doanh',2016,'','',NULL,'04/08/2009','SP AV','SP AV','A','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(164,'01071021','Nguyễn Huy Sơn','nhson@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',16,'Nam','20/10/1977','','Kỹ sư','Tin học',2012,'','',NULL,'01/03/2012','Không','B1','Kỹ Sư Tin học','','','HOAT_DONG',NULL,'2026-11-18 06:22:44','2026-11-18 08:23:28'),
(165,'01071020','Nguyễn Thị Quý','ntquy@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',16,'Nữ','03/08/1981','','Thạc sĩ','Quản trị kinh doanh',2017,'','',NULL,'15/04/2009','Không','Chứng chỉ AV B1','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(166,'01071018','Phan Thị Hồng Nhung','pthnhung@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',16,'Nữ','03/06/1986','','Thạc sĩ','Quản trị kinh doanh',2021,'','',NULL,'15/11/2007','Không','Chứng chỉ AV B1','Căn bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(167,'01071017','Nguyễn Ngọc Hiếu','nnhieu@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',16,'Nam','11/10/1985','','Thạc sĩ','Quản trị kinh doanh',2017,'','',NULL,'21/01/2010','Không','Chứng chỉ AV B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(168,'01071003','Huỳnh Thị Phượng Diễm','htpdiem@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',16,'Nữ','22/12/1980','','Thạc sĩ','Quản trị kinh doanh',2021,'','',NULL,'20/02/2010','Không','Chứng chỉ AV B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(169,'01071024','Trương Hoàng Mức','thmuc@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',16,'Nam','02/09/1973','','Kỹ sư','Điện khí hóa-Cung cấp điện',2006,'','',NULL,'02/01/2019','Có','Không','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(170,'01071008','Nguyễn Thị Phượng','ntphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Tạp vụ',16,'Nữ','01/01/1971','','Khác','Khác',1983,'','',NULL,'04/10/2008','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(171,'01071004','Võ Minh Hiếu','vmhieu@tdu.edu.vn','GOOGLE',NULL,NULL,'Tạp vụ',16,'Nữ','01/01/1979','','Khác','Khác',1991,'','',NULL,'17/12/2009','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(172,'01071009','Nguyễn Thị Sương','ntsuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Tạp vụ',16,'Nữ','01/01/1970','','Khác','Khác',1985,'','',NULL,'01/01/2010','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(173,'01071011','Trần Thị Thanh Thủy','tttthuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Tạp vụ',16,'Nữ','01/01/1972','','Khác','Khác',1985,'','',NULL,'01/05/2010','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(174,'01071005','Ngô Kim Loan','nkloan@tdu.edu.vn','GOOGLE',NULL,NULL,'Tạp vụ',16,'Nữ','20/10/1966','','Khác','Khác',1980,'','',NULL,'20/11/2010','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(175,'01071007','Nguyễn Thị Ngọc Nương','ntnnuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Tạp vụ',16,'Nữ','01/01/1975','','Khác','Khác',1988,'','',NULL,'01/12/2010','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(176,'01071012','Nguyễn Thị Thu Trang','ntttrang@tdu.edu.vn','GOOGLE',NULL,NULL,'Tạp vụ',16,'Nữ','13/06/1987','','Khác','Khác',2014,'','',NULL,'01/02/2012','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(177,'01071002','Trần Ngọc Bích','tnbich@tdu.edu.vn','GOOGLE',NULL,NULL,'Tạp vụ',16,'Nữ','08/02/1979','','Khác','Khác',1991,'','',NULL,'01/02/2012','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(178,'01071006','Trần Thanh Mộng','ttmong@tdu.edu.vn','GOOGLE',NULL,NULL,'Tạp vụ',16,'Nữ','01/01/1976','','Khác','Khác',1988,'','',NULL,'01/04/2012','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(179,'01071023','Nguyễn Văn Nhiên','nvnhien@tdu.edu.vn','GOOGLE',NULL,NULL,'Nhân viên',16,'Nam','1986','','Khác','Khác',2004,'','',NULL,'16/12/2015','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:28'),
(180,'01071025','Bùi Hoàng Dôi','bhdoi@tdu.edu.vn','GOOGLE',NULL,NULL,'Nhân viên',16,'Nam','01/01/1983','','Khác','Khác',2006,'','',NULL,'22/12/2021','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:29'),
(181,'01068006','Nguyễn Văn Minh','nvminh@tdu.edu.vn','GOOGLE',NULL,NULL,'Nhân viên',16,'Nam','01/01/1970','','Khác','Khác',1982,'','',NULL,'15/06/2010','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:29'),
(182,'01071026','Dương Thành Phương','dtphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Nhân viên',16,'Nam','22/05/1970','','Khác','Khác',1985,'','',NULL,'28/02/2017','Không','Không','Không','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:29'),
(183,'01062031','Huỳnh Thanh Danh','htdanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng phòng phụ trách',17,'Nam','09/09/1986','','Thạc sĩ','Khoa học máy tính',2013,'','',NULL,'05/03/2010','Có','Cử nhân','Kỹ sư CNTT','x','Khoa KT-CN','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:29'),
(184,'01061002','Phòng Thị Huỳnh Mai','pthmai@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng phòng',17,'Nữ','15/09/1975','','Thạc sĩ','Quản trị kinh doanh',2008,'','',NULL,'01/10/2008','Có','Cử nhân Anh văn','A','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:29'),
(185,'01059006','Nguyễn Thị Kim Đông','ntkdong@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng phòng',17,'Nữ','24/08/1956','Giáo sư','GS-TS','Chăn nuôi',2005,'0','2023',NULL,'15/08/2018','X','0','0','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:29'),
(186,'01067017','Cao Văn Danh','cvdanh@tdu.edu.vn','GOOGLE','108695385079419305261','https://lh3.googleusercontent.com/a/ACg8ocJkzvO6CdxkLheEp_u1lYkB0T-ZnYBKfbkeei_GPvY_G9orDGE=s96-c','Chuyên viên',17,'Nam','04/09/2001','','Kỹ sư','Công nghệ thông tin',2024,'','',NULL,'08/04/2025','0','B1','Kỹ sư CNTT','','','HOAT_DONG','2026-11-20 16:32:24','2026-11-18 06:22:45','2026-11-20 09:32:24'),
(187,'01067007','Trần Thị Hồng Loan','tthloan@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',17,'Nữ','15/09/1975','','Thạc sĩ','Luật kinh tế',2024,'','',NULL,'11/07/2011','Có','Sư phạm','Tin học văn phòng','','','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:29'),
(188,'01062016','Lê Thị Mỹ Trang','ltmtrang@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',17,'Nữ','01/03/1983','','Thạc sĩ','Quản trị kinh doanh',2020,'','',NULL,'18/03/2008','Có','Cử nhân','A','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:45','2026-11-18 08:23:29'),
(189,'01080004','Nguyễn Thị Tuyết Mai','nttmai@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',17,'Nữ','01/01/1988','','Thạc sĩ','Quản trị kinh doanh',2015,'','',NULL,'07/01/2012','0','B','KSTH','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 08:23:29'),
(190,'01067018','Kim Hữu Tín','khtin@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',17,'Nam','13/12/2003','','Cử nhân','Luật kinh tế',NULL,'','',46204,'','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 08:23:29'),
(191,'01061019','Nguyễn Thị Lụa','ntlua@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',17,'Nữ','22/10/1986','','Thạc sĩ','Quản trị kinh doanh',2017,'','',NULL,'15/12/2014','X','B1, NNA','ứng dụng B','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 08:23:29'),
(192,'01067005','Đặng Huy Hoàng','dhhoang@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',17,'Nam','12/03/1984','','Thạc sĩ','Quản trị kinh doanh',2018,'','',NULL,'15/11/2007','X','B1','A','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 08:23:29'),
(193,'01066085','Huỳnh Thúy Hoa','hthoa@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',17,'Nữ','25/12/1991','','Thạc sĩ','Quản trị kinh doanh',2022,'','',NULL,'22/12/2025','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 08:23:29'),
(194,'01066088','Huỳnh Trần Tố Nga','httnga@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',17,'Nữ','08/09/2000','','Đại học','Dược học',NULL,'','',NULL,'07/05/2026','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 08:23:29'),
(195,'01070002','Nguyễn Hà Quốc Tín','nhqtin@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng phòng',18,'Nam','02/12/1980','','Tiến sĩ','Môi trường đất và nước',2019,'','',NULL,'02/05/2007','x','Cử nhân','B','x','Khoa SHUD','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 06:22:46'),
(196,'01071016','Nguyễn Văn Điệp','nvdiep@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng phòng',18,'Nam','07/12/1984','','Thạc sĩ','Quản trị kinh doanh',2016,'','',NULL,'06/12/2006','Không','CN AV','CCTT cơ bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 06:22:46'),
(197,'01070016','Trần Anh Tuấn','tatuan@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',18,'Nam','29/09/1997','','Kỹ sư','Công nghệ thông tin',2020,'','',NULL,'01/04/2024','0','A','0','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 06:22:46'),
(198,'01064041','Đặng Bích Như','dbnhu@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',18,'Nữ','12/09/1988','','Thạc sĩ','Quản trị kinh doanh',2016,'','',NULL,'01/12/2006','x','Cử nhân','A','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 06:22:46'),
(199,'01070015','Nguyễn Thị Huỳnh Như','nthnhu@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',18,'Nữ','04/03/1999','','Cử nhân','Ngôn ngữ Anh',2022,'','',NULL,'01/06/2022','0','Cử nhân','Tin học nâng cao','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 06:22:46'),
(200,'01085004','Nguyễn Thị Ngọc Bích','ntnbich@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',18,'Nữ','15/11/1991','','Thạc sĩ','Luật kinh tế',2025,'','',NULL,'15/05/2021','0','B2','Tin học nâng cao','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 06:22:46'),
(201,'01080005','Nguyễn Thị Nhi','ntnhi@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',18,'Nữ','21/06/1979','','Thạc sĩ','Quản trị kinh doanh',2020,'','',NULL,'22/07/2009','0','Ngoại ngữ bậc 3, B','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 06:22:46'),
(202,'01069001','Trần Thúy Nghiệm','ttnghiem@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng phòng',19,'Nữ','07/11/1983','','Thạc sĩ','Quản trị kinh doanh',2018,'','',NULL,'09/12/2006','x','Cử nhân','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 08:23:29'),
(203,'01069006','Nguyễn Huy Trung','nhtrung@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó trưởng phòng',19,'Nam','19/12/1988','','Thạc sĩ','Tài chính - Ngân hàng',2016,'','',NULL,'04/07/2011','0','Cử nhân','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 08:23:29'),
(204,'01069005','Dương Thị Thủy','dtthuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',19,'Nữ','20/02/1977','','Thạc sĩ','Kế toán',2019,'','',NULL,'10/10/2007','x','B','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:46','2026-11-18 08:23:29'),
(205,'01069004','Thái Phương Phi','tpphi@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',19,'Nữ','11/08/1978','','Thạc sĩ','Quản trị kinh doanh',2016,'','',NULL,'25/03/2010','0','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(206,'01069003','Đào Thanh Lam','dtlam@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',19,'Nữ','07/09/1982','','Thạc sĩ','Quản trị kinh doanh',2018,'','',NULL,'01/06/2010','0','B','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(207,'01071022','Trần Kiều Tiên','tktien@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',19,'Nữ','10/08/1975','','Thạc sĩ','Quản trị kinh doanh',2018,'','',NULL,'04/10/2008','0','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(208,'01069007','Lê Thanh Duy','ltduy@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',19,'Nam','01/08/1988','','Thạc sĩ','Quản trị kinh doanh',2020,'','',NULL,'27/03/2023','0','B','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(209,'01067006','Hàng Văn Kiềng','hvkieng@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng phòng',20,'Nam','16/12/1987','','Thạc sĩ','Hệ thống thông tin',2021,'','',NULL,'01/01/2011','x','B1','Kỹ sư tin học','x','Khoa KT-CN','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(210,'01080006','Lê Thị Anh Thư','ltathu@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng phòng',20,'Nữ','09/01/1985','','Thạc sĩ','Quản trị kinh doanh',2015,'','',NULL,'03/11/2010','0','VB2 NNA','Chứng chỉ A','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(211,'01075001','Nguyễn Tài Lợi','ntloi@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',20,'Nam','19/09/1997','','Thạc sĩ','Quản trị kinh doanh',2023,'','',NULL,'03/10/2019','x','VB2 NNA','Tin học căn bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(212,'01083002','Trần Nguyễn Thảo Ly','tntly@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',20,'Nữ','09/06/1995','','Cử nhân','Văn học',2017,'','',NULL,'01/06/2020','0','A2','Tin học nâng cao','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(213,'01070014','Nguyễn Chí Hiếu','nchieu@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',20,'Nam','28/10/1996','','Đại học','Dược học',2019,'','',NULL,'04/10/2019','0','B1','Tin học căn bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(214,'01083001','Phan Huỳnh Quyển','phquyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',20,'Nam','25/01/1994','','Thạc sĩ','Quản trị DVDL&LH',2025,'','',NULL,'01/06/2020','0','VB2 NNA','Chứng chỉ B','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(215,'01083005','Huỳnh Chí Nguyện (nghỉ không hưởng lương)','hcnguyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',20,'Nam','14/09/2003','','Kỹ sư','Nuôi trồng thủy sản',2025,'','',NULL,'15/10/2025','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(216,'01083006','Nguyễn Chúc Ngọc','ncngoc@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',20,'Nữ','18/12/2003','','Cử nhân','Marketing',NULL,'','',NULL,'01/06/2026','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(217,'01059049','Đặng Minh Trí','dmtri@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',20,'Nam','01/05/1989','','Trung cấp','Dược',2013,'','',NULL,'01/01/2015','0','B1','Tin học nâng cao','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(218,'01072006','Nguyễn Văn Thu','nvthu@tdu.edu.vn','GOOGLE',NULL,NULL,'Trưởng phòng',21,'Nam','16/02/1955','Giáo sư','GS-TS','Chăn nuôi',2000,'0','2011',NULL,'01/02/2025','','','','x','Khoa SHUD','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(219,'01072003','Võ Văn Sĩ','vvsi@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Trưởng phòng',21,'Nam','25/03/1985','','Thạc sĩ','Lý luận và phương pháp dạy học bộ môn TA',2019,'','',NULL,'16/06/2012','có','B1 tiếng Pháp','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:47','2026-11-18 08:23:29'),
(220,'01072005','Nguyễn Ngọc Quỳnh Anh','nnqanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',21,'Nữ','21/07/1999','','Thạc sĩ','Tài chính - Ngân hàng',2021,'','',NULL,'04/03/2022','0','TOEIC','CNTT CB','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:29'),
(221,'01065013','Huỳnh Quốc Trung','hqtrung@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',21,'Nam','27/09/1975','','Thạc sĩ','Vật lý lý thuyết và vật lý toán',2008,'','',2008,'01/08/2008','Có','Tương đương C','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:29'),
(222,'01074001','Lê Hoàng Lệ Thủy','lhlthuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Giám đốc phụ trách',22,'Nữ','21/08/1964','','Thạc sĩ','Trồng trọt',2005,'','',NULL,'18/01/2007','0','- Cử nhân Anh Văn','Chứng chỉ B','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(223,'01065026','Triệu Thái Dương','ttduong@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Giám đốc',22,'Nam','21/06/1985','','Thạc sĩ','Quản trị kinh doanh',2015,'','',NULL,'01/05/2012','0','- Cử nhân Anh Văn','Chứng chỉ B','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(224,'01064033','Phan Văn Tiến','pvtien@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',22,'Nam','03/10/1981','','Thạc sĩ','Văn học Việt Nam',2011,'','',NULL,'17/07/2012','Có','Văn bằng 2 ngành Ngôn ngữ Anh','Chứng chỉ Tin học A,B','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(225,'01084003','Dương Tôn Bảo','dtbao@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',22,'Nam','08/06/2000','','Kỹ sư','Công nghệ thông tin',2022,'','',NULL,'17/05/2023','0','- Chứng chỉ B1','Kỹ sư CNTT','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(226,'01084004','Lê Minh Quân','lmquan@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',22,'Nam','06/12/2003','','Kỹ sư','Công nghệ thông tin',NULL,'','',NULL,'15/05/2026','','','','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(227,'01074004','Nguyễn Thị Khánh Vân','ntkvan@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',22,'Nữ','03/11/1979','','Thạc sĩ','Khoa học cây trồng',2009,'','',NULL,'15/07/2009','0','- Cử nhân Anh Văn','Chứng chỉ B','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(228,'01065012','Đỗ Đăng Trình (nghỉ không hưởng lương)','ddtrinh@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',22,'Nam','21/09/1980','','Thạc sĩ','Vật lý kỹ thuật',2010,'','',NULL,'01/11/2006','0','- Chứng chỉ C - Toefl 460','Chứng chỉ B','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(229,'01065011','Bùi Thị Nguyên Thủy','btnthuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',22,'Nữ','04/04/1982','','Thạc sĩ','Vật lý kỹ thuật',2009,'','',NULL,'10/01/2009','Có','B','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(230,'01077018','Trương Thị Lan Phương','ttlphuong@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',22,'Nữ','20/04/1984','','Cử nhân','Kinh tế',2007,'','',NULL,'03/07/2024','0','B','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(231,'01080001','Trần Thị Kiều Trang','ttktrang@tdu.edu.vn','GOOGLE',NULL,NULL,'Giám đốc',23,'Nữ','16/07/1984','','Tiến sĩ','Quản trị kinh doanh',2015,'','',NULL,'04/08/2009','X','Ngôn ngữ Anh','CNTT-Cơ bản','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(232,'01073001','Nguyễn Thị Bích Huyền','ntbhuyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Giám đốc',23,'Nữ','03/11/1985','','Thạc sĩ','Hệ thống thông tin',2016,'','',NULL,'06/12/2006','Có','B1','Thạc sĩ Hệ thống thông tin','x','Khoa KT-CN','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(233,'01064101','Trần Thị Bạch Ngọc','ttbngoc@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Giám đốc',23,'Nữ','12/10/1975','','Thạc sĩ','Lý luận và PPDH BM Tiếng Anh',2019,'','',NULL,'04/12/2022','Đạt','C1 anh văn   B1 pháp văn','CC UDCNTT cơ bản','x','Khoa NN-XHNV&TT','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(234,'01073003','Nguyễn Trần Như Hão','ntnhao@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',23,'Nữ','02/05/1997','','Thạc sĩ','Lý luận và PPDH BM Tiếng Anh',2023,'','',NULL,'01/11/2020','Có','Cử nhân Tiếng Anh','Cơ bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(235,'01077003','Nguyễn Hoàng Giang','nhgiang@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',23,'Nam','10/10/1986','','Thạc sĩ','Quản trị kinh doanh',2018,'','',NULL,'04/03/2010','X','Ngôn ngữ Anh','B','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(236,'01064039','Phan Thị Kim Thúy','ptkthuy@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',23,'Nữ','06/10/1982','','Thạc sĩ','Quản lý giáo dục',2016,'','',NULL,'01/11/2008','Có','Cử nhân Tiếng Anh','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(237,'01080002','Phạm Thị Phi Oanh','ptpoanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',23,'Nữ','30/09/1985','','Thạc sĩ','Quản trị kinh doanh',2018,'','',NULL,'01/05/2010','0','B1','Kỹ sư Tin học','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(238,'01070005','Lâm Văn Tiền','lvtien@tdu.edu.vn','GOOGLE',NULL,NULL,'Giám đốc',24,'Nam','09/09/1989','','Thạc sĩ','Quản trị kinh doanh',2018,'','',NULL,'01/05/2012','X','Cử nhân','Cơ bản','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(239,'01068023','Nguyễn Thị Mỹ Ngọc','ntmngoc@tdu.edu.vn','GOOGLE',NULL,NULL,'Phó Giám đốc',24,'Nữ','29/08/1988','','Thạc sĩ','Văn hóa học',2021,'','',NULL,'21/12/2018','X','Cử nhân','Cơ bản','','','HOAT_DONG',NULL,'2026-11-18 06:22:48','2026-11-18 08:23:30'),
(240,'01074006','Nguyễn Phạm Quốc Anh','npqanh@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',24,'Nam','10/09/1991','','Thạc sĩ','Quản trị kinh doanh',2020,'','',NULL,'01/05/2019','X','Cử nhân','Kỹ sư','x','Khoa QTKD-DL','HOAT_DONG',NULL,'2026-11-18 06:22:49','2026-11-18 08:23:30'),
(241,'01059189','Nguyễn Thị Như Huỳnh','ntnhuynh@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',24,'Nữ','22/02/1994','','Thạc sĩ','Dược lý-Dược lâm sàng',2021,'','',NULL,'04/11/2022','CCSP','B1','B','','','HOAT_DONG',NULL,'2026-11-18 06:22:49','2026-11-18 08:23:30'),
(242,'01077002','Nguyễn Thị Minh Châu','ntmchau@tdu.edu.vn','GOOGLE',NULL,NULL,'Quản lý',25,'Nữ','25/05/1965','','Thạc sĩ','Quản trị kinh doanh',2020,'','',NULL,'01/11/2010','ĐHSP','B1','Nâng cao','','','HOAT_DONG',NULL,'2026-11-18 06:22:49','2026-11-18 08:23:30'),
(243,'01077017','Đào Thị Ngọc Huyền','dtnhuyen@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',25,'Nữ','17/11/1991','','Cử nhân','Thông tin - Thư viện',2013,'','',NULL,'15/02/2016','Có','BS sau','BS sau','','','HOAT_DONG',NULL,'2026-11-18 06:22:49','2026-11-18 08:23:30'),
(244,'01066065','Lâm Thị Ngọc Hân','ltnhan@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',25,'Nữ','1986','','Kỹ sư','Tin học',2011,'','',NULL,'04/11/2022','X','B','0','','','HOAT_DONG',NULL,'2026-11-18 06:22:49','2026-11-18 08:23:30'),
(245,'01068033','Nguyễn Bá Minh Trí','nbmtri@tdu.edu.vn','GOOGLE',NULL,NULL,'Chuyên viên',26,'Nam','16/03/1984','','Thạc sĩ','Văn hóa học',2022,'','',NULL,'','','C','A','','','HOAT_DONG',NULL,'2026-11-18 06:22:49','2026-11-18 08:23:30');
/*!40000 ALTER TABLE `nguoi_dung` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `nguoi_dung_vai_tro`
--

DROP TABLE IF EXISTS `nguoi_dung_vai_tro`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `nguoi_dung_vai_tro` (
  `nguoi_dung_id` bigint(20) NOT NULL,
  `vai_tro_id` int(11) NOT NULL,
  `ngay_gan` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`nguoi_dung_id`,`vai_tro_id`),
  KEY `vai_tro_id` (`vai_tro_id`),
  CONSTRAINT `nguoi_dung_vai_tro_ibfk_1` FOREIGN KEY (`nguoi_dung_id`) REFERENCES `nguoi_dung` (`id`) ON DELETE CASCADE,
  CONSTRAINT `nguoi_dung_vai_tro_ibfk_2` FOREIGN KEY (`vai_tro_id`) REFERENCES `vai_tro` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `nguoi_dung_vai_tro`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `nguoi_dung_vai_tro` WRITE;
/*!40000 ALTER TABLE `nguoi_dung_vai_tro` DISABLE KEYS */;
INSERT INTO `nguoi_dung_vai_tro` VALUES
(1,2,'2026-11-18 09:08:03'),
(2,2,'2026-11-18 09:08:03'),
(3,3,'2026-11-18 09:08:03'),
(4,3,'2026-11-18 09:08:03'),
(5,3,'2026-11-18 09:08:03'),
(6,3,'2026-11-18 09:08:03'),
(7,3,'2026-11-18 09:08:03'),
(8,4,'2026-11-18 09:08:03'),
(9,4,'2026-11-18 09:08:03'),
(10,4,'2026-11-18 09:08:03'),
(11,9,'2026-11-18 09:08:03'),
(12,9,'2026-11-18 09:08:03'),
(13,9,'2026-11-18 09:08:03'),
(14,7,'2026-11-18 09:08:01'),
(14,9,'2026-11-18 09:08:03'),
(15,7,'2026-11-18 09:08:01'),
(15,9,'2026-11-18 09:08:03'),
(16,7,'2026-11-18 09:08:01'),
(16,9,'2026-11-18 09:08:03'),
(17,7,'2026-11-18 09:08:01'),
(17,9,'2026-11-18 09:08:03'),
(18,7,'2026-11-18 09:08:01'),
(18,9,'2026-11-18 09:08:03'),
(19,7,'2026-11-18 09:08:01'),
(19,9,'2026-11-18 09:08:03'),
(20,7,'2026-11-18 09:08:01'),
(20,9,'2026-11-18 09:08:03'),
(21,7,'2026-11-18 09:08:01'),
(21,9,'2026-11-18 09:08:03'),
(22,7,'2026-11-18 09:08:01'),
(22,10,'2026-11-18 09:08:03'),
(23,7,'2026-11-18 09:08:01'),
(23,10,'2026-11-18 09:08:03'),
(24,7,'2026-11-18 09:08:01'),
(24,10,'2026-11-18 09:08:03'),
(25,7,'2026-11-18 09:08:01'),
(25,10,'2026-11-18 09:08:03'),
(26,10,'2026-11-18 09:08:04'),
(27,10,'2026-11-18 09:08:04'),
(28,11,'2026-11-18 09:08:04'),
(29,12,'2026-11-18 09:08:04'),
(30,13,'2026-11-18 09:08:04'),
(31,13,'2026-11-18 09:08:04'),
(32,13,'2026-11-18 09:08:04'),
(33,13,'2026-11-18 09:08:04'),
(34,7,'2026-11-18 09:08:01'),
(34,13,'2026-11-18 09:08:04'),
(35,13,'2026-11-18 09:08:04'),
(36,7,'2026-11-18 09:08:01'),
(36,13,'2026-11-18 09:08:04'),
(37,7,'2026-11-18 09:08:01'),
(37,13,'2026-11-18 09:08:04'),
(38,7,'2026-11-18 09:08:01'),
(38,13,'2026-11-18 09:08:04'),
(39,7,'2026-11-18 09:08:01'),
(39,13,'2026-11-18 09:08:04'),
(40,7,'2026-11-18 09:08:01'),
(40,13,'2026-11-18 09:08:04'),
(41,7,'2026-11-18 09:08:01'),
(41,13,'2026-11-18 09:08:04'),
(42,7,'2026-11-18 09:08:01'),
(42,13,'2026-11-18 09:08:04'),
(43,7,'2026-11-18 09:08:01'),
(43,13,'2026-11-18 09:08:04'),
(44,7,'2026-11-18 09:08:01'),
(44,13,'2026-11-18 09:08:04'),
(45,7,'2026-11-18 09:08:01'),
(45,13,'2026-11-18 09:08:04'),
(46,7,'2026-11-18 09:08:01'),
(46,13,'2026-11-18 09:08:04'),
(47,7,'2026-11-18 09:08:01'),
(47,13,'2026-11-18 09:08:04'),
(48,13,'2026-11-18 09:08:04'),
(49,13,'2026-11-18 09:08:04'),
(50,13,'2026-11-18 09:08:04'),
(51,13,'2026-11-18 09:08:04'),
(52,7,'2026-11-18 09:08:01'),
(52,13,'2026-11-18 09:08:04'),
(53,7,'2026-11-18 09:08:01'),
(53,13,'2026-11-18 09:08:04'),
(54,14,'2026-11-18 09:08:04'),
(55,14,'2026-11-18 09:08:04'),
(56,14,'2026-11-18 09:08:04'),
(57,14,'2026-11-18 09:08:04'),
(58,7,'2026-11-18 09:08:01'),
(58,14,'2026-11-18 09:08:04'),
(59,7,'2026-11-18 09:08:01'),
(59,14,'2026-11-18 09:08:04'),
(60,7,'2026-11-18 09:08:01'),
(60,14,'2026-11-18 09:08:04'),
(61,7,'2026-11-18 09:08:01'),
(61,14,'2026-11-18 09:08:04'),
(62,14,'2026-11-18 09:08:05'),
(63,7,'2026-11-18 09:08:01'),
(63,14,'2026-11-18 09:08:05'),
(64,7,'2026-11-18 09:08:01'),
(64,14,'2026-11-18 09:08:05'),
(65,15,'2026-11-18 09:08:05'),
(66,15,'2026-11-18 09:08:05'),
(67,15,'2026-11-18 09:08:05'),
(68,15,'2026-11-18 09:08:05'),
(69,15,'2026-11-18 09:08:05'),
(70,7,'2026-11-18 09:08:01'),
(70,15,'2026-11-18 09:08:05'),
(71,7,'2026-11-18 09:08:01'),
(71,15,'2026-11-18 09:08:05'),
(72,7,'2026-11-18 09:08:01'),
(72,15,'2026-11-18 09:08:05'),
(73,15,'2026-11-18 09:08:05'),
(74,7,'2026-11-18 09:08:02'),
(74,15,'2026-11-18 09:08:05'),
(75,15,'2026-11-18 09:08:05'),
(76,7,'2026-11-18 09:08:02'),
(76,15,'2026-11-18 09:08:05'),
(77,7,'2026-11-18 09:08:02'),
(77,15,'2026-11-18 09:08:05'),
(78,15,'2026-11-18 09:08:05'),
(79,15,'2026-11-18 09:08:05'),
(80,7,'2026-11-18 09:08:02'),
(80,15,'2026-11-18 09:08:05'),
(81,16,'2026-11-18 09:08:05'),
(82,16,'2026-11-18 09:08:05'),
(83,7,'2026-11-18 09:08:02'),
(83,16,'2026-11-18 09:08:05'),
(84,16,'2026-11-18 09:08:05'),
(85,16,'2026-11-18 09:08:05'),
(86,16,'2026-11-18 09:08:05'),
(87,7,'2026-11-18 09:08:02'),
(87,16,'2026-11-18 09:08:05'),
(88,7,'2026-11-18 09:08:02'),
(88,16,'2026-11-18 09:08:05'),
(89,7,'2026-11-18 09:08:02'),
(89,16,'2026-11-18 09:08:05'),
(90,7,'2026-11-18 09:08:02'),
(90,16,'2026-11-18 09:08:05'),
(91,7,'2026-11-18 09:08:02'),
(91,16,'2026-11-18 09:08:05'),
(92,7,'2026-11-18 09:08:02'),
(92,16,'2026-11-18 09:08:05'),
(93,7,'2026-11-18 09:08:02'),
(93,16,'2026-11-18 09:08:05'),
(94,7,'2026-11-18 09:08:02'),
(94,16,'2026-11-18 09:08:05'),
(95,16,'2026-11-18 09:08:05'),
(96,16,'2026-11-18 09:08:05'),
(97,16,'2026-11-18 09:08:05'),
(98,16,'2026-11-18 09:08:05'),
(99,7,'2026-11-18 09:08:02'),
(99,16,'2026-11-18 09:08:05'),
(100,17,'2026-11-18 09:08:05'),
(101,17,'2026-11-18 09:08:05'),
(102,7,'2026-11-18 09:08:02'),
(102,17,'2026-11-18 09:08:05'),
(103,17,'2026-11-18 09:08:05'),
(104,17,'2026-11-18 09:08:05'),
(105,17,'2026-11-18 09:08:05'),
(106,7,'2026-11-18 09:08:02'),
(106,17,'2026-11-18 09:08:05'),
(107,7,'2026-11-18 09:08:02'),
(107,17,'2026-11-18 09:08:05'),
(108,7,'2026-11-18 09:08:02'),
(108,17,'2026-11-18 09:08:05'),
(109,7,'2026-11-18 09:08:02'),
(109,17,'2026-11-18 09:08:05'),
(110,7,'2026-11-18 09:08:02'),
(110,17,'2026-11-18 09:08:05'),
(111,7,'2026-11-18 09:08:02'),
(111,17,'2026-11-18 09:08:06'),
(112,7,'2026-11-18 09:08:02'),
(112,17,'2026-11-18 09:08:06'),
(113,7,'2026-11-18 09:08:02'),
(113,17,'2026-11-18 09:08:06'),
(114,7,'2026-11-18 09:08:02'),
(114,17,'2026-11-18 09:08:06'),
(115,17,'2026-11-18 09:08:06'),
(116,17,'2026-11-18 09:08:06'),
(117,7,'2026-11-18 09:08:02'),
(117,17,'2026-11-18 09:08:06'),
(118,7,'2026-11-18 09:08:02'),
(118,17,'2026-11-18 09:08:06'),
(119,7,'2026-11-18 09:08:02'),
(119,17,'2026-11-18 09:08:06'),
(120,18,'2026-11-18 09:08:06'),
(121,18,'2026-11-18 09:08:06'),
(122,18,'2026-11-18 09:08:06'),
(123,18,'2026-11-18 09:08:06'),
(124,18,'2026-11-18 09:08:06'),
(125,18,'2026-11-18 09:08:06'),
(126,18,'2026-11-18 09:08:06'),
(127,18,'2026-11-18 09:08:06'),
(128,7,'2026-11-18 09:08:02'),
(128,18,'2026-11-18 09:08:06'),
(129,7,'2026-11-18 09:08:02'),
(129,18,'2026-11-18 09:08:06'),
(130,7,'2026-11-18 09:08:02'),
(130,18,'2026-11-18 09:08:06'),
(131,7,'2026-11-18 09:08:02'),
(131,18,'2026-11-18 09:08:06'),
(132,7,'2026-11-18 09:08:02'),
(132,18,'2026-11-18 09:08:06'),
(133,7,'2026-11-18 09:08:02'),
(133,18,'2026-11-18 09:08:06'),
(134,7,'2026-11-18 09:08:02'),
(134,18,'2026-11-18 09:08:06'),
(135,7,'2026-11-18 09:08:02'),
(135,18,'2026-11-18 09:08:06'),
(136,7,'2026-11-18 09:08:03'),
(136,18,'2026-11-18 09:08:06'),
(137,7,'2026-11-18 09:08:03'),
(137,18,'2026-11-18 09:08:06'),
(138,7,'2026-11-18 09:08:03'),
(138,18,'2026-11-18 09:08:06'),
(139,7,'2026-11-18 09:08:03'),
(139,18,'2026-11-18 09:08:06'),
(140,7,'2026-11-18 09:08:03'),
(140,18,'2026-11-18 09:08:06'),
(141,7,'2026-11-18 09:08:03'),
(141,18,'2026-11-18 09:08:06'),
(142,18,'2026-11-18 09:08:06'),
(143,18,'2026-11-18 09:08:06'),
(144,19,'2026-11-18 09:08:06'),
(145,19,'2026-11-18 09:08:06'),
(146,19,'2026-11-18 09:08:06'),
(147,19,'2026-11-18 09:08:07'),
(148,19,'2026-11-18 09:08:07'),
(149,19,'2026-11-18 09:08:07'),
(150,19,'2026-11-18 09:08:07'),
(151,19,'2026-11-18 09:08:07'),
(152,19,'2026-11-18 09:08:07'),
(153,19,'2026-11-18 09:08:07'),
(154,19,'2026-11-18 09:08:07'),
(155,19,'2026-11-18 09:08:07'),
(156,19,'2026-11-18 09:08:07'),
(157,19,'2026-11-18 09:08:07'),
(158,20,'2026-11-18 09:08:07'),
(159,1,'2026-11-18 09:08:43'),
(159,7,'2026-11-18 09:08:03'),
(159,20,'2026-11-18 09:08:07'),
(160,1,'2026-11-18 09:08:01'),
(160,20,'2026-11-18 09:08:07'),
(161,20,'2026-11-18 09:08:07'),
(162,21,'2026-11-18 09:08:07'),
(163,21,'2026-11-18 09:08:07'),
(164,21,'2026-11-18 09:08:07'),
(165,21,'2026-11-18 09:08:07'),
(166,21,'2026-11-18 09:08:07'),
(167,21,'2026-11-18 09:08:07'),
(168,21,'2026-11-18 09:08:07'),
(169,21,'2026-11-18 09:08:07'),
(170,21,'2026-11-18 09:08:07'),
(171,21,'2026-11-18 09:08:07'),
(172,21,'2026-11-18 09:08:07'),
(173,21,'2026-11-18 09:08:07'),
(174,21,'2026-11-18 09:08:07'),
(175,21,'2026-11-18 09:08:07'),
(176,21,'2026-11-18 09:08:07'),
(177,21,'2026-11-18 09:08:07'),
(178,21,'2026-11-18 09:08:07'),
(179,21,'2026-11-18 09:08:08'),
(180,21,'2026-11-18 09:08:08'),
(181,21,'2026-11-18 09:08:08'),
(182,21,'2026-11-18 09:08:08'),
(183,5,'2026-11-18 09:08:08'),
(184,5,'2026-11-18 09:08:08'),
(185,5,'2026-11-18 09:08:08'),
(186,5,'2026-11-18 09:08:08'),
(186,29,'2026-11-20 09:18:13'),
(187,5,'2026-11-18 09:08:08'),
(188,5,'2026-11-18 09:08:08'),
(189,5,'2026-11-18 09:08:08'),
(190,5,'2026-11-18 09:08:08'),
(191,5,'2026-11-18 09:08:08'),
(192,5,'2026-11-18 09:08:08'),
(193,5,'2026-11-18 09:08:08'),
(194,5,'2026-11-18 09:08:08'),
(195,22,'2026-11-18 09:08:08'),
(196,22,'2026-11-18 09:08:08'),
(197,22,'2026-11-18 09:08:08'),
(198,22,'2026-11-18 09:08:08'),
(199,22,'2026-11-18 09:08:08'),
(200,22,'2026-11-18 09:08:08'),
(201,22,'2026-11-18 09:08:08'),
(202,8,'2026-11-18 09:08:08'),
(203,8,'2026-11-18 09:08:08'),
(204,8,'2026-11-18 09:08:08'),
(205,8,'2026-11-18 09:08:08'),
(206,8,'2026-11-18 09:08:08'),
(207,8,'2026-11-18 09:08:08'),
(208,8,'2026-11-18 09:08:08'),
(209,23,'2026-11-18 09:08:08'),
(210,23,'2026-11-18 09:08:08'),
(211,23,'2026-11-18 09:08:09'),
(212,23,'2026-11-18 09:08:09'),
(213,23,'2026-11-18 09:08:09'),
(214,23,'2026-11-18 09:08:09'),
(215,23,'2026-11-18 09:08:09'),
(216,23,'2026-11-18 09:08:09'),
(217,23,'2026-11-18 09:08:09'),
(218,6,'2026-11-18 09:08:09'),
(219,6,'2026-11-18 09:08:09'),
(220,6,'2026-11-18 09:08:09'),
(221,6,'2026-11-18 09:08:09'),
(222,24,'2026-11-18 09:08:09'),
(223,24,'2026-11-18 09:08:09'),
(224,24,'2026-11-18 09:08:09'),
(225,24,'2026-11-18 09:08:09'),
(226,24,'2026-11-18 09:08:09'),
(227,24,'2026-11-18 09:08:09'),
(228,24,'2026-11-18 09:08:09'),
(229,24,'2026-11-18 09:08:09'),
(230,24,'2026-11-18 09:08:09'),
(231,25,'2026-11-18 09:08:09'),
(232,25,'2026-11-18 09:08:09'),
(233,25,'2026-11-18 09:08:09'),
(234,25,'2026-11-18 09:08:09'),
(235,25,'2026-11-18 09:08:09'),
(236,25,'2026-11-18 09:08:09'),
(237,25,'2026-11-18 09:08:09'),
(238,26,'2026-11-18 09:08:09'),
(239,26,'2026-11-18 09:08:09'),
(240,26,'2026-11-18 09:08:09'),
(241,26,'2026-11-18 09:08:09'),
(242,27,'2026-11-18 09:08:09'),
(243,27,'2026-11-18 09:08:09'),
(244,27,'2026-11-18 09:08:09'),
(245,28,'2026-11-18 09:08:09');
/*!40000 ALTER TABLE `nguoi_dung_vai_tro` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `nhat_ky_sso`
--

DROP TABLE IF EXISTS `nhat_ky_sso`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `nhat_ky_sso` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `nguoi_dung_id` bigint(20) DEFAULT NULL,
  `email` varchar(150) NOT NULL,
  `ip_address` varchar(50) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `thoi_gian` timestamp NOT NULL DEFAULT current_timestamp(),
  `trang_thai` enum('THANH_CONG','THAT_BAI') DEFAULT 'THANH_CONG',
  `ly_do` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `nguoi_dung_id` (`nguoi_dung_id`),
  CONSTRAINT `nhat_ky_sso_ibfk_1` FOREIGN KEY (`nguoi_dung_id`) REFERENCES `nguoi_dung` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=40 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `nhat_ky_sso`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `nhat_ky_sso` WRITE;
/*!40000 ALTER TABLE `nhat_ky_sso` DISABLE KEYS */;
INSERT INTO `nhat_ky_sso` VALUES
(4,159,'lvlinh@tdu.edu.vn',NULL,NULL,'2026-11-18 06:28:53','THANH_CONG',NULL),
(5,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-18 06:30:43','THANH_CONG',NULL),
(6,186,'cvdanh@tdu.edu.vn',NULL,NULL,'2026-11-18 08:06:36','THANH_CONG',NULL),
(7,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-18 08:08:15','THANH_CONG',NULL),
(8,159,'lvlinh@tdu.edu.vn',NULL,NULL,'2026-11-18 08:47:59','THANH_CONG',NULL),
(9,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-18 08:48:18','THANH_CONG',NULL),
(10,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-18 09:30:42','THANH_CONG',NULL),
(11,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-18 09:34:40','THANH_CONG',NULL),
(12,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-18 09:41:42','THANH_CONG',NULL),
(13,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-19 02:41:52','THANH_CONG',NULL),
(14,186,'cvdanh@tdu.edu.vn',NULL,NULL,'2026-11-19 02:42:34','THANH_CONG',NULL),
(15,186,'cvdanh@tdu.edu.vn',NULL,NULL,'2026-11-19 02:42:56','THANH_CONG',NULL),
(16,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-19 02:43:41','THANH_CONG',NULL),
(17,186,'cvdanh@tdu.edu.vn',NULL,NULL,'2026-11-19 03:11:04','THANH_CONG',NULL),
(18,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-19 03:38:18','THANH_CONG',NULL),
(19,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-19 03:43:00','THANH_CONG',NULL),
(20,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-19 03:47:54','THANH_CONG',NULL),
(21,186,'cvdanh@tdu.edu.vn',NULL,NULL,'2026-11-20 07:05:49','THANH_CONG',NULL),
(22,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-20 07:06:07','THANH_CONG',NULL),
(23,186,'cvdanh@tdu.edu.vn',NULL,NULL,'2026-11-20 07:39:29','THANH_CONG',NULL),
(24,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-20 07:40:40','THANH_CONG',NULL),
(25,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-20 08:08:43','THANH_CONG',NULL),
(26,186,'cvdanh@tdu.edu.vn',NULL,NULL,'2026-11-20 08:09:39','THANH_CONG',NULL),
(27,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-20 08:09:52','THANH_CONG',NULL),
(28,186,'cvdanh@tdu.edu.vn',NULL,NULL,'2026-11-20 09:18:38','THANH_CONG',NULL),
(29,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-20 09:19:02','THANH_CONG',NULL),
(30,186,'cvdanh@tdu.edu.vn',NULL,NULL,'2026-11-20 09:32:25','THANH_CONG',NULL),
(31,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-11-20 09:32:35','THANH_CONG',NULL),
(32,160,'mnlong@tdu.edu.vn',NULL,NULL,'2026-12-04 08:13:49','THANH_CONG',NULL),
(35,160,'mnlong@tdu.edu.vn','::1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-10 03:30:31','THANH_CONG','Đăng nhập Google SSO thành công'),
(36,NULL,'ty85@tdu.edu.vn','::1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-10 03:30:39','THAT_BAI','Email chưa khớp hồ sơ cán bộ — chờ xác thực Mã nhân sự lần đầu'),
(38,NULL,'ty85@tdu.edu.vn','::1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-10 03:34:49','THAT_BAI','Email Google chưa có trong danh mục người dùng (từ chối tự liên kết)'),
(39,160,'mnlong@tdu.edu.vn','::1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-10 03:34:58','THANH_CONG','Đăng nhập Google SSO thành công');
/*!40000 ALTER TABLE `nhat_ky_sso` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `quyen_han`
--

DROP TABLE IF EXISTS `quyen_han`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `quyen_han` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `ma_quyen` varchar(80) NOT NULL COMMENT 'VD: gg_import_excel, tc_lap_lenh_unc',
  `ten_quyen` varchar(255) NOT NULL,
  `module` enum('THANH_TOAN_GIO_GIANG','NGHIEN_CUU_KHOA_HOC','CONG_TAC_KHAC','THANH_TOAN','TRA_CUU_PHAN_HOI','BAO_CAO','HE_THONG') NOT NULL,
  `nhom_chuc_nang` varchar(150) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ma_quyen` (`ma_quyen`)
) ENGINE=InnoDB AUTO_INCREMENT=99 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `quyen_han`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `quyen_han` WRITE;
/*!40000 ALTER TABLE `quyen_han` DISABLE KEYS */;
INSERT INTO `quyen_han` VALUES
(1,'gg_xem_ds','Xem danh sách kê khai giờ giảng toàn trường','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(2,'gg_xem_chi_tiet','Xem chi tiết bảng kê giờ giảng theo giảng viên','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(3,'gg_them_moi','Thêm mới bản ghi giờ giảng','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(4,'gg_tai_mau','Tải file mẫu trống Excel chuẩn Phòng Đào tạo','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(5,'gg_import_excel','Nhập dữ liệu từ file Excel (Import mới)','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(6,'gg_import_bo_sung','Nhập bổ sung dữ liệu từ Excel','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(7,'gg_sua','Chỉnh sửa hệ số lớp, số tiết, giờ quy chuẩn và thù lao','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(8,'gg_xoa','Xóa bản ghi giờ giảng','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(9,'gg_export','Xuất dữ liệu bảng kê ra Excel','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(10,'gg_khoa_ky','Khóa / Mở khóa kỳ đối soát giờ giảng','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(11,'gg_duyet_dinh_chinh','Phê duyệt đề xuất điều chỉnh & Cập nhật Version mới','THANH_TOAN_GIO_GIANG','Kê khai giờ giảng'),
(33,'ctk_kt_xem_ds','Khảo thí - Xem danh sách & tổng quan thù lao coi thi, chấm thi, ra đề','CONG_TAC_KHAC','Khảo thí'),
(34,'ctk_kt_them_moi','Khảo thí - Tải file Excel mẫu theo mã công việc khảo thí','CONG_TAC_KHAC','Khảo thí'),
(35,'ctk_kt_import','Khảo thí - Import dữ liệu coi thi, chấm thi, ra đề từ Excel','CONG_TAC_KHAC','Khảo thí'),
(36,'ctk_kt_sua','Khảo thí - Sửa thông tin số lượng, diễn giải và giờ quy chuẩn','CONG_TAC_KHAC','Khảo thí'),
(37,'ctk_kt_xoa','Khảo thí - Xóa mềm bản ghi / thu hồi lượt upload khảo thí','CONG_TAC_KHAC','Khảo thí'),
(38,'ctk_kt_export','Khảo thí - Xuất danh sách & file đối soát khảo thí ra Excel','CONG_TAC_KHAC','Khảo thí'),
(39,'ctk_ts_xem_ds','Tuyển sinh - Xem danh sách kê khai công tác tuyển sinh','CONG_TAC_KHAC','Tuyển sinh'),
(40,'ctk_ts_them_moi','Tuyển sinh - Tải mẫu Excel công tác tuyển sinh','CONG_TAC_KHAC','Tuyển sinh'),
(41,'ctk_ts_import','Tuyển sinh - Import dữ liệu tuyển sinh từ Excel','CONG_TAC_KHAC','Tuyển sinh'),
(42,'ctk_ts_sua','Tuyển sinh - Sửa số ngày công tác, địa bàn và giờ quy đổi','CONG_TAC_KHAC','Tuyển sinh'),
(43,'ctk_ts_xoa','Tuyển sinh - Xóa mềm bản ghi tuyển sinh','CONG_TAC_KHAC','Tuyển sinh'),
(44,'ctk_ts_export','Tuyển sinh - Xuất báo cáo & đối soát tuyển sinh ra Excel','CONG_TAC_KHAC','Tuyển sinh'),
(45,'ctk_cvht_xem_ds','Cố vấn học tập - Xem danh sách phân công & phụ cấp CVHT','CONG_TAC_KHAC','Cố vấn học tập'),
(46,'ctk_cvht_them_moi','Cố vấn học tập - Tải mẫu Excel Cố vấn học tập','CONG_TAC_KHAC','Cố vấn học tập'),
(47,'ctk_cvht_import','Cố vấn học tập - Import danh sách lớp CVHT từ Excel','CONG_TAC_KHAC','Cố vấn học tập'),
(48,'ctk_cvht_sua','Cố vấn học tập - Sửa lớp chủ nhiệm, xếp loại và sĩ số','CONG_TAC_KHAC','Cố vấn học tập'),
(49,'ctk_cvht_xoa','Cố vấn học tập - Xóa mềm phân công CVHT','CONG_TAC_KHAC','Cố vấn học tập'),
(50,'ctk_cvht_export','Cố vấn học tập - Xuất danh sách CVHT ra Excel','CONG_TAC_KHAC','Cố vấn học tập'),
(51,'tt_ql_xem_tong_hop','Quản lý thanh toán - Xem bảng tổng hợp thanh toán toàn trường','THANH_TOAN','Quản lý thanh toán'),
(52,'tt_ql_khoa_so','Quản lý thanh toán - Khóa sổ kỳ thanh toán thù lao','THANH_TOAN','Quản lý thanh toán'),
(53,'tt_ql_mo_khoa','Quản lý thanh toán - Mở khóa sổ để điều chỉnh bổ sung','THANH_TOAN','Quản lý thanh toán'),
(54,'tt_ql_xuat_excel','Quản lý thanh toán - Xuất bảng tổng hợp thanh toán ra Excel','THANH_TOAN','Quản lý thanh toán'),
(55,'tt_chi_tra_xem_ds','Chi trả tài chính - Xem danh sách giảng viên đủ điều kiện chi trả','THANH_TOAN','Chi trả tài chính'),
(56,'tt_chi_tra_lap_lenh_unc','Chi trả tài chính - Lập lệnh Ủy nhiệm chi (UNC) ngân hàng','THANH_TOAN','Chi trả tài chính'),
(57,'tt_chi_tra_duyet_chi','Chi trả tài chính - Phê duyệt trạng thái đã giải ngân / chi trả','THANH_TOAN','Chi trả tài chính'),
(58,'tt_chi_tra_in_unc','Chi trả tài chính - In phiếu Ủy nhiệm chi (UNC)','THANH_TOAN','Chi trả tài chính'),
(59,'tt_chi_tra_xuat_excel','Chi trả tài chính - Xuất danh sách chi trả ngân hàng & Thuế TNCN','THANH_TOAN','Chi trả tài chính'),
(60,'tc_gv_xem_thu_lao','Giảng viên tra cứu - Xem bảng thống kê thù lao cá nhân','TRA_CUU_PHAN_HOI','Tra cứu cá nhân'),
(61,'tc_gv_xem_chi_tiet','Giảng viên tra cứu - Xem chi tiết từng môn dạy, lớp, số tiết thực tế','TRA_CUU_PHAN_HOI','Tra cứu cá nhân'),
(62,'tc_gv_xac_nhan','Giảng viên tra cứu - Xác nhận số liệu thù lao học kỳ','TRA_CUU_PHAN_HOI','Tra cứu cá nhân'),
(63,'tc_gv_in_phieu','Giảng viên tra cứu - In phiếu xác nhận thù lao cá nhân','TRA_CUU_PHAN_HOI','Tra cứu cá nhân'),
(64,'ph_xem_ds','Phản hồi - Xem danh sách ý kiến phản hồi / đính chính toàn trường','TRA_CUU_PHAN_HOI','Phản hồi'),
(65,'ph_gui_moi','Phản hồi - Giảng viên gửi phản hồi / khiếu nại sai lệch số liệu','TRA_CUU_PHAN_HOI','Phản hồi'),
(66,'ph_xu_ly_dinh_chinh','Phản hồi - Chấp thuận phản hồi & Đề xuất điều chỉnh số liệu','TRA_CUU_PHAN_HOI','Phản hồi'),
(67,'ph_tu_choi','Phản hồi - Từ chối phản hồi kèm lý do giải trình','TRA_CUU_PHAN_HOI','Phản hồi'),
(68,'bc_th_xem_tong_hop','Báo cáo tổng hợp - Xem báo cáo thống kê số giờ & kinh phí theo Khoa / Đơn vị','BAO_CAO','Báo cáo tổng hợp'),
(69,'bc_th_xuat_excel','Báo cáo tổng hợp - Xuất biểu mẫu phụ lục báo cáo ra Excel','BAO_CAO','Báo cáo tổng hợp'),
(70,'bc_bb_xem_bien_ban','Biên bản nghiệm thu - Xem danh sách biên bản nghiệm thu số hóa','BAO_CAO','Biên bản số hóa'),
(71,'bc_bb_tao_moi','Biên bản nghiệm thu - Khởi tạo & đóng gói dữ liệu nghiệm thu số hóa','BAO_CAO','Biên bản số hóa'),
(72,'bc_bb_ky_so','Biên bản nghiệm thu - Ký số phê duyệt biên bản nghiệm thu cấp Trường','BAO_CAO','Biên bản số hóa'),
(73,'bc_bb_in_pdf','Biên bản nghiệm thu - In và xuất biên bản nghiệm thu chuẩn TDU (PDF/Excel)','BAO_CAO','Biên bản số hóa'),
(74,'ht_nd_xem_ds','Người dùng - Xem danh sách & chi tiết hồ sơ cán bộ giảng viên','HE_THONG','Người dùng'),
(75,'ht_nd_them_moi','Người dùng - Thêm mới tài khoản & hồ sơ cán bộ','HE_THONG','Người dùng'),
(76,'ht_nd_sua','Người dùng - Chỉnh sửa thông tin học hàm, học vị, đơn vị','HE_THONG','Người dùng'),
(77,'ht_nd_khoa_tk','Người dùng - Khóa / Mở khóa hoặc xóa tài khoản người dùng','HE_THONG','Người dùng'),
(78,'ht_nd_import','Người dùng - Nhập danh sách người dùng từ Excel','HE_THONG','Người dùng'),
(79,'ht_nd_export','Người dùng - Xuất danh sách người dùng ra Excel','HE_THONG','Người dùng'),
(80,'ht_pq_xem_ds','Vai trò phân quyền - Xem danh sách vai trò & ma trận phân quyền','HE_THONG','Vai trò & Phân quyền'),
(81,'ht_pq_tao_vai_tro','Vai trò phân quyền - Thêm mới, chỉnh sửa thông tin & xóa vai trò','HE_THONG','Vai trò & Phân quyền'),
(82,'ht_pq_gan_quyen','Vai trò phân quyền - Bật / Tắt quyền hạn theo module & chức năng chi tiết','HE_THONG','Vai trò & Phân quyền'),
(83,'ht_pq_them_thanh_vien','Vai trò phân quyền - Thêm cán bộ giảng viên vào nhóm vai trò','HE_THONG','Vai trò & Phân quyền'),
(84,'ht_pq_xoa_thanh_vien','Vai trò phân quyền - Xóa thành viên khỏi nhóm vai trò','HE_THONG','Vai trò & Phân quyền'),
(85,'ht_ch_xem','Cấu hình - Xem đơn giá tiết chuẩn, định mức & hệ số quy đổi','HE_THONG','Cấu hình hệ thống'),
(86,'ht_ch_cap_nhat','Cấu hình - Cập nhật đơn giá, định mức, hệ số lớp và thuế TNCN','HE_THONG','Cấu hình hệ thống'),
(87,'ht_nk_xem_ds','Nhật ký hệ thống - Xem và tra cứu lịch sử truy cập & thao tác dữ liệu','HE_THONG','Nhật ký hệ thống'),
(88,'ht_nk_export','Nhật ký hệ thống - Xuất báo cáo nhật ký hệ thống ra Excel','HE_THONG','Nhật ký hệ thống'),
(89,'ctk_cm_xem_ds','Chuyên môn khác - Xem Tổng quan & danh sách nhiệm vụ đã upload','CONG_TAC_KHAC','Nhiệm vụ chuyên môn khác'),
(90,'ctk_cm_tai_mau','Chuyên môn khác - Tải file Excel mẫu theo từng Mã công việc','CONG_TAC_KHAC','Nhiệm vụ chuyên môn khác'),
(91,'ctk_cm_import','Chuyên môn khác - Import Excel (Ghi đè / Nhập bổ sung)','CONG_TAC_KHAC','Nhiệm vụ chuyên môn khác'),
(92,'ctk_cm_sua','Chuyên môn khác - Chỉnh sửa dòng dữ liệu đã upload','CONG_TAC_KHAC','Nhiệm vụ chuyên môn khác'),
(93,'ctk_cm_xoa','Chuyên môn khác - Xóa mềm bản ghi / thu hồi lượt upload','CONG_TAC_KHAC','Nhiệm vụ chuyên môn khác'),
(94,'ctk_cm_export','Chuyên môn khác - Xuất Excel bảng kê & file đối soát','CONG_TAC_KHAC','Nhiệm vụ chuyên môn khác'),
(95,'ctk_nk_xem','Nhật ký Công tác khác - Xem lịch sử upload, biến động Trước → Sau & Thùng rác','CONG_TAC_KHAC','Nhật ký & Khôi phục'),
(96,'ctk_nk_khoi_phuc','Nhật ký Công tác khác - Khôi phục bản ghi đã xóa mềm từ Thùng rác','CONG_TAC_KHAC','Nhật ký & Khôi phục'),
(97,'ctk_nk_hoan_tac','Nhật ký Công tác khác - Hoàn tác lượt Ghi đè / Điều chỉnh (1-click Rollback)','CONG_TAC_KHAC','Nhật ký & Khôi phục'),
(98,'ctk_nk_xoa_vinh_vien','Thùng rác Công tác khác - Chuyển lưu trữ Archive & xóa khỏi Thùng rác (Admin)','CONG_TAC_KHAC','Nhật ký & Khôi phục');
/*!40000 ALTER TABLE `quyen_han` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `thanh_toan_cong_tac_khac`
--

DROP TABLE IF EXISTS `thanh_toan_cong_tac_khac`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `thanh_toan_cong_tac_khac` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `dot_id` int(11) NOT NULL COMMENT 'FK đợt thanh toán',
  `import_id` int(11) DEFAULT NULL COMMENT 'FK file import gốc',
  `stt_file` int(11) DEFAULT NULL,
  `ma_cong_viec` varchar(50) NOT NULL COMMENT 'FK -> dm_cong_tac_khac.ma_cong_viec',
  `phong_ban_quan_ly` varchar(50) DEFAULT 'cong_tac_khac',
  `ma_giang_vien` varchar(50) NOT NULL COMMENT 'Mã nhân sự TDU',
  `ho_ten` varchar(150) NOT NULL,
  `hoc_vi` varchar(50) DEFAULT 'Thạc sĩ',
  `don_vi` varchar(150) NOT NULL,
  `noi_dung_cong_tac` varchar(500) NOT NULL COMMENT 'Chi tiết nhiệm vụ thực tế (VD: Coi thi HP CS101 phòng A201)',
  `so_luong` decimal(10,2) NOT NULL DEFAULT 1.00,
  `so_tin_chi` decimal(6,2) DEFAULT 0.00,
  `don_vi_tinh` varchar(50) DEFAULT 'Buổi',
  `lop_cvht` varchar(100) DEFAULT NULL,
  `xep_loai_cvht` varchar(30) DEFAULT NULL,
  `so_sinh_vien` int(11) DEFAULT 0,
  `so_hoc_ky_cvht` int(11) DEFAULT 1,
  `dia_ban_tuyen_sinh` varchar(255) DEFAULT NULL,
  `dien_giai_1` varchar(500) DEFAULT NULL,
  `dien_giai_2` varchar(500) DEFAULT NULL,
  `dien_giai_3` varchar(500) DEFAULT NULL,
  `gio_quy_chuan` decimal(10,4) NOT NULL DEFAULT 0.0000,
  `don_gia` decimal(15,2) DEFAULT 120000.00,
  `thanh_tien` decimal(15,2) DEFAULT 0.00 COMMENT 'Thành tiền = gio_quy_chuan * don_gia',
  `dot_thanh_toan` varchar(150) DEFAULT 'Học kỳ 1 2026-2027',
  `trang_thai_duyet` enum('CHO_DUYET','DA_DUYET','TU_CHOI') DEFAULT 'CHO_DUYET',
  `nguoi_duyet_id` bigint(20) DEFAULT NULL COMMENT 'Trưởng đơn vị phụ trách thẩm định',
  `ghi_chu` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `deleted_at` timestamp NULL DEFAULT NULL,
  `deleted_by_ma` varchar(50) DEFAULT NULL,
  `deleted_by_ten` varchar(150) DEFAULT NULL,
  `delete_batch_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_tt_ctk_dot` (`dot_id`),
  KEY `fk_tt_ctk_import` (`import_id`),
  KEY `fk_tt_ctk_macv` (`ma_cong_viec`),
  KEY `idx_tt_ctk_magv` (`ma_giang_vien`),
  KEY `fk_tt_ctk_nguoi_duyet` (`nguoi_duyet_id`),
  KEY `idx_tt_ctk_deleted_at` (`deleted_at`),
  KEY `idx_tt_ctk_dot_del_macv` (`dot_id`,`deleted_at`,`ma_cong_viec`),
  CONSTRAINT `fk_tt_ctk_dot` FOREIGN KEY (`dot_id`) REFERENCES `dot_thanh_toan` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_tt_ctk_import` FOREIGN KEY (`import_id`) REFERENCES `lich_su_import_file` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_tt_ctk_macv` FOREIGN KEY (`ma_cong_viec`) REFERENCES `dm_cong_tac_khac` (`ma_cong_viec`),
  CONSTRAINT `fk_tt_ctk_nguoi_duyet` FOREIGN KEY (`nguoi_duyet_id`) REFERENCES `nguoi_dung` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=55 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Dữ liệu chi tiết Thanh toán các công tác khác (Khảo thí, Tuyển sinh, Cố vấn...)';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `thanh_toan_cong_tac_khac`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `thanh_toan_cong_tac_khac` WRITE;
/*!40000 ALTER TABLE `thanh_toan_cong_tac_khac` DISABLE KEYS */;
INSERT INTO `thanh_toan_cong_tac_khac` VALUES
(1,1,9,1,'HDTT','cong_tac_khac','01062004','Đỗ Chí Tâm','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',5.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,5,1,NULL,NULL,NULL,NULL,10.0000,150000.00,1500000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(2,1,9,2,'HDTT','cong_tac_khac','01062024','Lã Hồng Hải','Tiến sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',5.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,5,1,NULL,NULL,NULL,NULL,10.0000,150000.00,1500000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(3,1,9,3,'HDTT','cong_tac_khac','01062020','Nguyễn Chí Cường','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',2.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,2,1,NULL,NULL,NULL,NULL,4.0000,150000.00,600000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(4,1,9,4,'HDTT','cong_tac_khac','01062006','Nguyễn Vĩnh Thành','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',4.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,4,1,NULL,NULL,NULL,NULL,8.0000,150000.00,1200000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(5,1,9,5,'HDTT','cong_tac_khac','01062009','Trần Đức Thưởng','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',5.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,5,1,NULL,NULL,NULL,NULL,10.0000,150000.00,1500000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(6,1,9,6,'HDTT','cong_tac_khac','01062038','Bùi Xuân Tùng','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',6.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,6,1,NULL,NULL,NULL,NULL,12.0000,150000.00,1800000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(7,1,9,7,'HDTT','cong_tac_khac','01062032','Nguyễn Minh Hiếu','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',7.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,7,1,NULL,NULL,NULL,NULL,14.0000,150000.00,2100000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(8,1,9,8,'HDTT','cong_tac_khac','01062035','Lâm Tấn Phương','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',9.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,9,1,NULL,NULL,NULL,NULL,18.0000,150000.00,2700000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(9,1,9,9,'HDTT','cong_tac_khac','01062011','Đỗ Trần Như Vân','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',2.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,2,1,NULL,NULL,NULL,NULL,4.0000,150000.00,600000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(10,1,9,10,'HDTT','cong_tac_khac','01062005','Nguyễn Văn Thành','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',4.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,4,1,NULL,NULL,NULL,NULL,8.0000,150000.00,1200000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(11,1,9,11,'HDTT','cong_tac_khac','01062076','Nguyễn Phượng Kiều','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',2.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,2,1,NULL,NULL,NULL,NULL,4.0000,150000.00,600000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(12,1,9,12,'HDTT','cong_tac_khac','01062034','Trịnh Quang Minh','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',1.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,1,1,NULL,NULL,NULL,NULL,2.0000,150000.00,300000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(13,1,9,13,'HDTT','cong_tac_khac','01062033','Ngô Thị Lan','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',5.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,5,1,NULL,NULL,NULL,NULL,10.0000,150000.00,1500000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(14,1,9,14,'HDTT','cong_tac_khac','01062088','Phan Quốc Toàn','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',6.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,6,1,NULL,NULL,NULL,NULL,12.0000,150000.00,1800000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(15,1,9,15,'HDTT','cong_tac_khac','01062015','Đặng Kim Sản','Cử nhân','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',6.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,6,1,NULL,NULL,NULL,NULL,12.0000,150000.00,1800000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(16,1,9,16,'HDTT','cong_tac_khac','01062039','Phan Thanh Tuyền','Cử nhân','Khoa Kỹ thuật - Công nghệ','Hướng dẫn thực tập',7.00,0.00,'1 ngày/1 giáo viên',NULL,NULL,7,1,NULL,NULL,NULL,NULL,14.0000,150000.00,2100000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 1 (04/TTGG) - Theo kế hoạch đi thực tập của Khoa','2026-12-08 03:26:13','2026-12-08 09:06:47',NULL,NULL,NULL,NULL),
(17,1,10,1,'QPTN','cong_tac_khac','01062004','Đỗ Chí Tâm','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',3.00,0.00,'1 năm',NULL,NULL,3,1,NULL,NULL,NULL,NULL,120.0000,150000.00,18000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(18,1,10,2,'QPTN','cong_tac_khac','01062024','Lã Hồng Hải','Tiến sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',4.00,0.00,'1 năm',NULL,NULL,4,1,NULL,NULL,NULL,NULL,160.0000,150000.00,24000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(19,1,10,3,'QPTN','cong_tac_khac','01062020','Nguyễn Chí Cường','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',1.00,0.00,'1 năm',NULL,NULL,1,1,NULL,NULL,NULL,NULL,40.0000,150000.00,6000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(20,1,10,4,'QPTN','cong_tac_khac','01062006','Nguyễn Vĩnh Thành','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',23.00,0.00,'1 năm',NULL,NULL,23,1,NULL,NULL,NULL,NULL,920.0000,150000.00,138000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(21,1,10,5,'QPTN','cong_tac_khac','01062009','Trần Đức Thưởng','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',4.00,0.00,'1 năm',NULL,NULL,4,1,NULL,NULL,NULL,NULL,160.0000,150000.00,24000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(22,1,10,6,'QPTN','cong_tac_khac','01062038','Bùi Xuân Tùng','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',5.00,0.00,'1 năm',NULL,NULL,5,1,NULL,NULL,NULL,NULL,200.0000,150000.00,30000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(23,1,10,7,'QPTN','cong_tac_khac','01062032','Nguyễn Minh Hiếu','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',1.00,0.00,'1 năm',NULL,NULL,1,1,NULL,NULL,NULL,NULL,40.0000,150000.00,6000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(24,1,10,8,'QPTN','cong_tac_khac','01062035','Lâm Tấn Phương','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',2.00,0.00,'1 năm',NULL,NULL,2,1,NULL,NULL,NULL,NULL,80.0000,150000.00,12000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(25,1,10,9,'QPTN','cong_tac_khac','01062099','Lê Tấn Mỹ','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',3.00,0.00,'1 năm',NULL,NULL,3,1,NULL,NULL,NULL,NULL,120.0000,150000.00,18000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(26,1,10,10,'QPTN','cong_tac_khac','01062005','Nguyễn Văn Thành','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',4.00,0.00,'1 năm',NULL,NULL,4,1,NULL,NULL,NULL,NULL,160.0000,150000.00,24000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL),
(27,1,10,11,'QPTN','cong_tac_khac','01062033','Ngô Thị Lan','Thạc sĩ','Khoa Kỹ thuật - Công nghệ','Quản lý phòng thí nghiệm',5.00,0.00,'1 năm',NULL,NULL,5,1,NULL,NULL,NULL,NULL,200.0000,150000.00,30000000.00,'Học kỳ 1 2026 - 2027','CHO_DUYET',NULL,'STT 22 (04/TTGG) - Định mức kiêm nhiệm quản lý PTN / năm','2026-12-08 03:36:55','2026-12-08 03:36:55',NULL,NULL,NULL,NULL);
/*!40000 ALTER TABLE `thanh_toan_cong_tac_khac` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `thanh_toan_cong_tac_khac_archive`
--

DROP TABLE IF EXISTS `thanh_toan_cong_tac_khac_archive`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `thanh_toan_cong_tac_khac_archive` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `dot_id` int(11) NOT NULL COMMENT 'FK đợt thanh toán',
  `import_id` int(11) DEFAULT NULL COMMENT 'FK file import gốc',
  `stt_file` int(11) DEFAULT NULL,
  `ma_cong_viec` varchar(50) NOT NULL COMMENT 'FK -> dm_cong_tac_khac.ma_cong_viec',
  `phong_ban_quan_ly` varchar(50) DEFAULT 'cong_tac_khac',
  `ma_giang_vien` varchar(50) NOT NULL COMMENT 'Mã nhân sự TDU',
  `ho_ten` varchar(150) NOT NULL,
  `hoc_vi` varchar(50) DEFAULT 'Thạc sĩ',
  `don_vi` varchar(150) NOT NULL,
  `noi_dung_cong_tac` varchar(500) NOT NULL COMMENT 'Chi tiết nhiệm vụ thực tế (VD: Coi thi HP CS101 phòng A201)',
  `so_luong` decimal(10,2) NOT NULL DEFAULT 1.00,
  `so_tin_chi` decimal(6,2) DEFAULT 0.00,
  `don_vi_tinh` varchar(50) DEFAULT 'Buổi',
  `lop_cvht` varchar(100) DEFAULT NULL,
  `xep_loai_cvht` varchar(30) DEFAULT NULL,
  `so_sinh_vien` int(11) DEFAULT 0,
  `so_hoc_ky_cvht` int(11) DEFAULT 1,
  `dia_ban_tuyen_sinh` varchar(255) DEFAULT NULL,
  `dien_giai_1` varchar(500) DEFAULT NULL,
  `dien_giai_2` varchar(500) DEFAULT NULL,
  `dien_giai_3` varchar(500) DEFAULT NULL,
  `gio_quy_chuan` decimal(10,4) NOT NULL DEFAULT 0.0000,
  `don_gia` decimal(15,2) DEFAULT 120000.00,
  `thanh_tien` decimal(15,2) DEFAULT 0.00 COMMENT 'Thành tiền = gio_quy_chuan * don_gia',
  `dot_thanh_toan` varchar(150) DEFAULT 'Học kỳ 1 2026-2027',
  `trang_thai_duyet` enum('CHO_DUYET','DA_DUYET','TU_CHOI') DEFAULT 'CHO_DUYET',
  `nguoi_duyet_id` bigint(20) DEFAULT NULL COMMENT 'Trưởng đơn vị phụ trách thẩm định',
  `ghi_chu` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `deleted_at` timestamp NULL DEFAULT NULL,
  `deleted_by_ma` varchar(50) DEFAULT NULL,
  `deleted_by_ten` varchar(150) DEFAULT NULL,
  `delete_batch_id` int(11) DEFAULT NULL,
  `archived_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `archived_by_ma` varchar(50) DEFAULT NULL,
  `archived_by_ten` varchar(150) DEFAULT NULL,
  `archive_reason` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_tt_ctk_dot` (`dot_id`),
  KEY `fk_tt_ctk_import` (`import_id`),
  KEY `fk_tt_ctk_macv` (`ma_cong_viec`),
  KEY `idx_tt_ctk_magv` (`ma_giang_vien`),
  KEY `fk_tt_ctk_nguoi_duyet` (`nguoi_duyet_id`),
  KEY `idx_tt_ctk_deleted_at` (`deleted_at`),
  KEY `idx_tt_ctk_dot_del_macv` (`dot_id`,`deleted_at`,`ma_cong_viec`)
) ENGINE=InnoDB AUTO_INCREMENT=54 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Dữ liệu chi tiết Thanh toán các công tác khác (Khảo thí, Tuyển sinh, Cố vấn...)';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `thanh_toan_cong_tac_khac_archive`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `thanh_toan_cong_tac_khac_archive` WRITE;
/*!40000 ALTER TABLE `thanh_toan_cong_tac_khac_archive` DISABLE KEYS */;
/*!40000 ALTER TABLE `thanh_toan_cong_tac_khac_archive` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `thanh_toan_gio_giang`
--

DROP TABLE IF EXISTS `thanh_toan_gio_giang`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `thanh_toan_gio_giang` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `dot_id` int(11) NOT NULL COMMENT 'FK đợt thanh toán',
  `import_id` int(11) DEFAULT NULL COMMENT 'FK file import gốc',
  `stt_file` int(11) DEFAULT NULL,
  `ma_giang_vien` varchar(50) NOT NULL COMMENT 'Mã nhân sự TDU',
  `ho_ten` varchar(150) NOT NULL,
  `hoc_vi` varchar(50) DEFAULT 'Thạc sĩ',
  `don_vi` varchar(150) NOT NULL COMMENT 'Khoa chuyên môn',
  `ma_hoc_phan` varchar(50) NOT NULL COMMENT 'Mã môn học, VD: CS101',
  `ten_hoc_phan` varchar(255) NOT NULL COMMENT 'Tên môn học giảng dạy',
  `ma_lop_hoc_phan` varchar(50) DEFAULT NULL COMMENT 'Lớp học phần, VD: 24DH_CNTT01',
  `so_tin_chi` decimal(4,1) DEFAULT 3.0,
  `so_sinh_vien` int(11) DEFAULT 40,
  `gio_thuc_giang` decimal(8,2) DEFAULT 45.00 COMMENT 'Số tiết dạy thực tế trên lớp',
  `he_so_lop` decimal(4,2) DEFAULT 1.00 COMMENT 'Hệ số sĩ số đông',
  `he_so_ngoai_gio` decimal(4,2) DEFAULT 1.00 COMMENT 'Hệ số dạy thứ 7, CN, buổi tối',
  `gio_quy_chuan` decimal(8,2) NOT NULL DEFAULT 45.00 COMMENT 'Tiết chuẩn sau khi nhân hệ số',
  `don_gia` decimal(15,2) DEFAULT 120000.00 COMMENT 'Đơn giá tiết thù lao',
  `thanh_tien` decimal(15,2) DEFAULT 0.00 COMMENT 'Thành tiền = gio_quy_chuan * don_gia',
  `trang_thai_duyet` enum('CHO_DUYET','DA_DUYET','TU_CHOI') DEFAULT 'DA_DUYET',
  `nguoi_duyet_id` bigint(20) DEFAULT NULL COMMENT 'Phòng QL Đào tạo duyệt (nguoi_dung.id)',
  `ghi_chu` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_tt_gg_dot` (`dot_id`),
  KEY `fk_tt_gg_import` (`import_id`),
  KEY `idx_tt_gg_magv` (`ma_giang_vien`),
  KEY `fk_tt_gg_nguoi_duyet` (`nguoi_duyet_id`),
  CONSTRAINT `fk_tt_gg_dot` FOREIGN KEY (`dot_id`) REFERENCES `dot_thanh_toan` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_tt_gg_import` FOREIGN KEY (`import_id`) REFERENCES `lich_su_import_file` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_tt_gg_nguoi_duyet` FOREIGN KEY (`nguoi_duyet_id`) REFERENCES `nguoi_dung` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Dữ liệu chi tiết Thanh toán Giờ giảng dạy lý thuyết, thực hành, đồ án';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `thanh_toan_gio_giang`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `thanh_toan_gio_giang` WRITE;
/*!40000 ALTER TABLE `thanh_toan_gio_giang` DISABLE KEYS */;
INSERT INTO `thanh_toan_gio_giang` VALUES
(1,1,NULL,1,'TDU00128','Mai Nhựt Long','Thạc sĩ','Khoa Công nghệ thông tin','CNTT301','Lập trình ứng dụng Web nâng cao','24DH_CNTT01',3.0,55,45.00,1.10,1.00,49.50,120000.00,5940000.00,'DA_DUYET',1,'Đã hoàn thành giảng dạy','2026-11-19 07:40:04','2026-11-19 07:40:04');
/*!40000 ALTER TABLE `thanh_toan_gio_giang` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Temporary table structure for view `v_tong_hop_thu_lao_theo_dot`
--

DROP TABLE IF EXISTS `v_tong_hop_thu_lao_theo_dot`;
/*!50001 DROP VIEW IF EXISTS `v_tong_hop_thu_lao_theo_dot`*/;
SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8mb4;
/*!50001 CREATE VIEW `v_tong_hop_thu_lao_theo_dot` AS SELECT
 1 AS `dot_id`,
  1 AS `ma_dot`,
  1 AS `ten_dot`,
  1 AS `nam_hoc`,
  1 AS `hoc_ky`,
  1 AS `trang_thai_dot`,
  1 AS `ma_giang_vien`,
  1 AS `ho_ten`,
  1 AS `hoc_vi`,
  1 AS `don_vi`,
  1 AS `gio_gio_giang`,
  1 AS `tien_gio_giang`,
  1 AS `gio_cong_tac_khac`,
  1 AS `tien_cong_tac_khac`,
  1 AS `tong_gio_quy_chuan`,
  1 AS `tong_thu_lao_truoc_thue`,
  1 AS `thue_tncn_10_phan_tram`,
  1 AS `thuc_nhan_sau_thue` */;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `vai_tro`
--

DROP TABLE IF EXISTS `vai_tro`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `vai_tro` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `ma_vai_tro` varchar(50) NOT NULL COMMENT 'VD: SUPER_ADMIN, PHONG_DAO_TAO, GIANG_VIEN',
  `ten_vai_tro` varchar(150) NOT NULL,
  `mo_ta` text DEFAULT NULL,
  `mau_sac` varchar(20) DEFAULT '#2563eb',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `ma_vai_tro` (`ma_vai_tro`)
) ENGINE=InnoDB AUTO_INCREMENT=33 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vai_tro`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `vai_tro` WRITE;
/*!40000 ALTER TABLE `vai_tro` DISABLE KEYS */;
INSERT INTO `vai_tro` VALUES
(1,'QUAN_TRI_VIEN_HE_THONG','Quản trị viên hệ thống','Quản trị viên hệ thống (Toàn quyền): Toàn quyền truy cập, quản lý và cấu hình mọi phân hệ trên hệ thống.','#dc2626','2026-11-18 09:08:00'),
(2,'HOI_DONG_CO_VAN','Hội đồng cố vấn','Hội đồng Cố vấn cấp cao của Trường Đại học Tây Đô.','#64748b','2026-11-18 09:08:00'),
(3,'HOI_DONG_TRUONG','Hội đồng trường','Hội đồng Trường Đại học Tây Đô.','#6366f1','2026-11-18 09:08:00'),
(4,'BAN_GIAM_HIEU','Ban Giám hiệu','Ban Giám hiệu Trường Đại học Tây Đô - Phê duyệt tổng hợp và chỉ đạo vận hành.','#9333ea','2026-11-18 09:08:00'),
(5,'PHONG_QUAN_LY_DAO_TAO','Phòng Quản lý Đào tạo','Phòng Quản lý Đào tạo: Thấy được menu Thanh toán giờ giảng (toàn quyền) và Phản hồi của giảng viên.','#2563eb','2026-11-18 09:08:00'),
(6,'PHONG_QLKH_HTQT','Phòng Quản lý khoa học và Hợp tác quốc tế','Phòng Quản lý khoa học và Hợp tác quốc tế: Thấy được menu Nghiên cứu khoa học (toàn quyền) và Phản hồi của giảng viên.','#0891b2','2026-11-18 09:08:00'),
(7,'GIANG_VIEN','Giảng viên','Giảng viên: Tra cứu giờ giảng, NCKH, thù lao cá nhân và gửi phản hồi xác nhận.','#0284c7','2026-11-18 09:08:00'),
(8,'PHONG_TAI_CHINH_KE_HOACH','Phòng Tài chính - Kế hoạch','Phòng Tài chính - Kế hoạch: Xem được toàn bộ số liệu thống kê, tổng hợp thanh toán và chi trả tài chính UNC (ngoại trừ menu Hệ thống).','#16a34a','2026-11-18 09:08:00'),
(9,'KHOA_CO_BAN','Khoa cơ bản','Khoa Cơ bản - Giảng viên tra cứu thù lao giảng dạy, NCKH cá nhân và gửi phản hồi.','#0284c7','2026-11-18 09:08:00'),
(10,'KHOA_LUAT','Khoa Luật','Khoa Luật - Giảng viên tra cứu thù lao giảng dạy, NCKH cá nhân và gửi phản hồi.','#0284c7','2026-11-18 09:08:00'),
(11,'BAN_PHAP_CHE_KIEM_TRA','Ban Pháp chế - Kiểm tra','Ban Pháp chế - Kiểm tra.','#64748b','2026-11-18 09:08:00'),
(12,'TAP_CHI_NCKH_PTKT','Tạp chí NCKH&PTKT','Tạp chí Nghiên cứu Khoa học & Phát triển Kinh tế.','#0d9488','2026-11-18 09:08:00'),
(13,'KHOA_DUOC_DIEU_DUONG','Khoa Dược - Điều dưỡng','Khoa Dược - Điều dưỡng - Giảng viên tra cứu thù lao giảng dạy, NCKH cá nhân và gửi phản hồi.','#0284c7','2026-11-18 09:08:00'),
(14,'KHOA_KT_TC_NH','Khoa Kế toán - Tài chính - Ngân hàng','Khoa Kế toán - Tài chính - Ngân hàng - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.','#0284c7','2026-11-18 09:08:00'),
(15,'KHOA_QTKD_DU_LICH','Khoa Quản trị kinh doanh - Du lịch','Khoa Quản trị kinh doanh - Du lịch - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.','#0284c7','2026-11-18 09:08:00'),
(16,'KHOA_KY_THUAT_CONG_NGHE','Khoa Kỹ thuật - Công nghệ','Khoa Kỹ thuật - Công nghệ - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.','#0284c7','2026-11-18 09:08:00'),
(17,'KHOA_NN_XHNV_TT','Khoa Ngoại ngữ - Xã hội nhân văn và Truyền thông','Khoa Ngoại ngữ - Xã hội nhân văn và Truyền thông - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.','#0284c7','2026-11-18 09:08:00'),
(18,'KHOA_SINH_HOC_UNG_DUNG','Khoa Sinh học ứng dụng','Khoa Sinh học ứng dụng - Giảng viên tra cứu thù lao cá nhân và gửi phản hồi.','#0284c7','2026-11-18 09:08:00'),
(19,'PHONG_TO_CHUC_HANH_CHINH','Phòng Tổ chức - Hành chính','Phòng Tổ chức - Hành chính - Quản lý nhân sự, hồ sơ cán bộ giảng viên.','#ec4899','2026-11-18 09:08:00'),
(20,'PHONG_CONG_NGHE_THONG_TIN','Phòng Công nghệ thông tin','Phòng Công nghệ thông tin - Quản trị kỹ thuật hạ tầng hệ thống.','#dc2626','2026-11-18 09:08:00'),
(21,'PHONG_QUAN_TRI_THIET_BI','Phòng Quản trị thiết bị','Phòng Quản trị thiết bị.','#64748b','2026-11-18 09:08:01'),
(22,'PHONG_CTCT_QLSV','Phòng Công tác chính trị - Quản lý sinh viên','Phòng Công tác chính trị - Quản lý sinh viên.','#f97316','2026-11-18 09:08:01'),
(23,'PHONG_TUYEN_SINH_TRUYEN_THONG','Phòng Tuyển sinh và Truyền thông','Phòng Tuyển sinh và Truyền thông.','#ea580c','2026-11-18 09:08:01'),
(24,'TT_KT_DBCLGD','Trung tâm Kiểm tra và Đảm bảo chất lượng giáo dục','Trung tâm Kiểm tra và Đảm bảo chất lượng giáo dục.','#7c3aed','2026-11-18 09:08:01'),
(25,'TT_NGOAI_NGU_TIN_HOC','Trung tâm Ngoại ngữ - Tin học','Trung tâm Ngoại ngữ - Tin học.','#0284c7','2026-11-18 09:08:01'),
(26,'TT_KHOI_NGHIEP_DOANH_NGHIEP','Trung tâm Khởi nghiệp Đổi mới sáng tạo Hỗ trợ sinh viên và Hợp tác doanh nghiệp','Trung tâm Khởi nghiệp Đổi mới sáng tạo Hỗ trợ sinh viên và Hợp tác doanh nghiệp.','#d97706','2026-11-18 09:08:01'),
(27,'THU_VIEN','Thư viện','Thư viện Trường Đại học Tây Đô.','#64748b','2026-11-18 09:08:01'),
(28,'VAN_PHONG_DANG','Văn phòng Đảng','Văn phòng Đảng ủy Trường Đại học Tây Đô.','#dc2626','2026-11-18 09:08:01'),
(29,'MOI','Mới','Nhóm vai trò Mới trên hệ thống Thanh toán giờ giảng TDU.','#2563eb','2026-11-20 09:18:02');
/*!40000 ALTER TABLE `vai_tro` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `vai_tro_quyen`
--

DROP TABLE IF EXISTS `vai_tro_quyen`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `vai_tro_quyen` (
  `vai_tro_id` int(11) NOT NULL,
  `quyen_han_id` int(11) NOT NULL,
  PRIMARY KEY (`vai_tro_id`,`quyen_han_id`),
  KEY `quyen_han_id` (`quyen_han_id`),
  CONSTRAINT `vai_tro_quyen_ibfk_1` FOREIGN KEY (`vai_tro_id`) REFERENCES `vai_tro` (`id`) ON DELETE CASCADE,
  CONSTRAINT `vai_tro_quyen_ibfk_2` FOREIGN KEY (`quyen_han_id`) REFERENCES `quyen_han` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vai_tro_quyen`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `vai_tro_quyen` WRITE;
/*!40000 ALTER TABLE `vai_tro_quyen` DISABLE KEYS */;
INSERT INTO `vai_tro_quyen` VALUES
(1,1),
(1,2),
(1,3),
(1,4),
(1,5),
(1,6),
(1,7),
(1,8),
(1,9),
(1,10),
(1,11),
(1,33),
(1,34),
(1,35),
(1,36),
(1,37),
(1,38),
(1,39),
(1,40),
(1,41),
(1,42),
(1,43),
(1,44),
(1,45),
(1,46),
(1,47),
(1,48),
(1,49),
(1,50),
(1,51),
(1,52),
(1,53),
(1,54),
(1,55),
(1,56),
(1,57),
(1,58),
(1,59),
(1,60),
(1,61),
(1,62),
(1,63),
(1,64),
(1,65),
(1,66),
(1,67),
(1,68),
(1,69),
(1,70),
(1,71),
(1,72),
(1,73),
(1,74),
(1,75),
(1,76),
(1,77),
(1,78),
(1,79),
(1,80),
(1,81),
(1,82),
(1,83),
(1,84),
(1,85),
(1,86),
(1,87),
(1,88),
(5,1),
(5,2),
(5,3),
(5,4),
(5,5),
(5,6),
(5,7),
(5,8),
(5,9),
(5,10),
(5,11),
(5,64),
(5,66),
(5,67),
(6,64),
(6,66),
(6,67),
(7,60),
(7,61),
(7,62),
(7,63),
(7,65),
(8,1),
(8,2),
(8,3),
(8,4),
(8,5),
(8,6),
(8,7),
(8,8),
(8,9),
(8,10),
(8,11),
(8,33),
(8,34),
(8,35),
(8,36),
(8,37),
(8,38),
(8,39),
(8,40),
(8,41),
(8,42),
(8,43),
(8,44),
(8,45),
(8,46),
(8,47),
(8,48),
(8,49),
(8,50),
(8,51),
(8,52),
(8,53),
(8,54),
(8,55),
(8,56),
(8,57),
(8,58),
(8,59),
(8,60),
(8,61),
(8,62),
(8,63),
(8,64),
(8,65),
(8,66),
(8,67),
(8,68),
(8,69),
(8,70),
(8,71),
(8,72),
(8,73),
(9,60),
(9,61),
(9,62),
(9,63),
(9,65),
(10,60),
(10,61),
(10,62),
(10,63),
(10,65),
(13,60),
(13,61),
(13,62),
(13,63),
(13,65),
(14,60),
(14,61),
(14,62),
(14,63),
(14,65),
(15,60),
(15,61),
(15,62),
(15,63),
(15,65),
(16,60),
(16,61),
(16,62),
(16,63),
(16,65),
(17,60),
(17,61),
(17,62),
(17,63),
(17,65),
(18,60),
(18,61),
(18,62),
(18,63),
(18,65),
(20,1),
(20,2),
(20,3),
(20,4),
(20,5),
(20,6),
(20,7),
(20,8),
(20,9),
(20,10),
(20,11),
(20,33),
(20,34),
(20,35),
(20,36),
(20,37),
(20,38),
(20,39),
(20,40),
(20,41),
(20,42),
(20,43),
(20,44),
(20,45),
(20,46),
(20,47),
(20,48),
(20,49),
(20,50),
(20,51),
(20,52),
(20,53),
(20,54),
(20,55),
(20,56),
(20,57),
(20,58),
(20,59),
(20,60),
(20,61),
(20,62),
(20,63),
(20,64),
(20,65),
(20,66),
(20,67),
(20,68),
(20,69),
(20,70),
(20,71),
(20,72),
(20,73),
(20,74),
(20,75),
(20,76),
(20,77),
(20,78),
(20,79),
(20,80),
(20,81),
(20,82),
(20,83),
(20,84),
(20,85),
(20,86),
(20,87),
(20,88),
(28,1),
(28,2),
(28,3),
(28,4),
(28,5),
(28,6),
(28,7),
(28,8),
(28,9),
(28,10),
(28,11),
(28,63),
(28,64),
(28,65),
(28,66),
(28,67),
(29,1),
(29,2),
(29,3),
(29,4),
(29,5),
(29,6),
(29,7),
(29,8),
(29,9),
(29,10),
(29,11),
(29,63),
(29,64),
(29,65),
(29,66),
(29,67);
/*!40000 ALTER TABLE `vai_tro_quyen` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Dumping events for database 'tdu_thantoan_db'
--

--
-- Dumping routines for database 'tdu_thantoan_db'
--

--
-- Final view structure for view `v_tong_hop_thu_lao_theo_dot`
--

/*!50001 DROP VIEW IF EXISTS `v_tong_hop_thu_lao_theo_dot`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_tong_hop_thu_lao_theo_dot` AS select `d`.`id` AS `dot_id`,`d`.`ma_dot` AS `ma_dot`,`d`.`ten_dot` AS `ten_dot`,`d`.`nam_hoc` AS `nam_hoc`,`d`.`hoc_ky` AS `hoc_ky`,`d`.`trang_thai` AS `trang_thai_dot`,`sub`.`ma_giang_vien` AS `ma_giang_vien`,`sub`.`ho_ten` AS `ho_ten`,`sub`.`hoc_vi` AS `hoc_vi`,`sub`.`don_vi` AS `don_vi`,`sub`.`gio_gio_giang` AS `gio_gio_giang`,`sub`.`tien_gio_giang` AS `tien_gio_giang`,`sub`.`gio_cong_tac_khac` AS `gio_cong_tac_khac`,`sub`.`tien_cong_tac_khac` AS `tien_cong_tac_khac`,`sub`.`gio_gio_giang` + `sub`.`gio_cong_tac_khac` AS `tong_gio_quy_chuan`,`sub`.`tien_gio_giang` + `sub`.`tien_cong_tac_khac` AS `tong_thu_lao_truoc_thue`,round((`sub`.`tien_gio_giang` + `sub`.`tien_cong_tac_khac`) * 0.10,0) AS `thue_tncn_10_phan_tram`,`sub`.`tien_gio_giang` + `sub`.`tien_cong_tac_khac` - round((`sub`.`tien_gio_giang` + `sub`.`tien_cong_tac_khac`) * 0.10,0) AS `thuc_nhan_sau_thue` from (`dot_thanh_toan` `d` join (select `t`.`dot_id` AS `dot_id`,`t`.`ma_giang_vien` AS `ma_giang_vien`,max(`t`.`ho_ten`) AS `ho_ten`,max(`t`.`hoc_vi`) AS `hoc_vi`,max(`t`.`don_vi`) AS `don_vi`,sum(case when `t`.`khoi` = 'GIO_GIANG' then `t`.`gio_qc` else 0 end) AS `gio_gio_giang`,sum(case when `t`.`khoi` = 'GIO_GIANG' then `t`.`tien` else 0 end) AS `tien_gio_giang`,sum(case when `t`.`khoi` = 'CONG_TAC_KHAC' then `t`.`gio_qc` else 0 end) AS `gio_cong_tac_khac`,sum(case when `t`.`khoi` = 'CONG_TAC_KHAC' then `t`.`tien` else 0 end) AS `tien_cong_tac_khac` from (select `thanh_toan_gio_giang`.`dot_id` AS `dot_id`,`thanh_toan_gio_giang`.`ma_giang_vien` AS `ma_giang_vien`,`thanh_toan_gio_giang`.`ho_ten` AS `ho_ten`,`thanh_toan_gio_giang`.`hoc_vi` AS `hoc_vi`,`thanh_toan_gio_giang`.`don_vi` AS `don_vi`,'GIO_GIANG' AS `khoi`,`thanh_toan_gio_giang`.`gio_quy_chuan` AS `gio_qc`,`thanh_toan_gio_giang`.`thanh_tien` AS `tien` from `thanh_toan_gio_giang` where `thanh_toan_gio_giang`.`trang_thai_duyet` = 'DA_DUYET' union all select `thanh_toan_cong_tac_khac`.`dot_id` AS `dot_id`,`thanh_toan_cong_tac_khac`.`ma_giang_vien` AS `ma_giang_vien`,`thanh_toan_cong_tac_khac`.`ho_ten` AS `ho_ten`,`thanh_toan_cong_tac_khac`.`hoc_vi` AS `hoc_vi`,`thanh_toan_cong_tac_khac`.`don_vi` AS `don_vi`,'CONG_TAC_KHAC' AS `khoi`,`thanh_toan_cong_tac_khac`.`gio_quy_chuan` AS `gio_qc`,`thanh_toan_cong_tac_khac`.`thanh_tien` AS `tien` from `thanh_toan_cong_tac_khac` where `thanh_toan_cong_tac_khac`.`trang_thai_duyet` = 'DA_DUYET') `t` group by `t`.`dot_id`,`t`.`ma_giang_vien`) `sub` on(`d`.`id` = `sub`.`dot_id`)) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*M!100616 SET NOTE_VERBOSITY=@OLD_NOTE_VERBOSITY */;

-- Dump completed on 2026-12-10 10:45:56
