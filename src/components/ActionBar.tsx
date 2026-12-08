import React from 'react';
import {
  Plus,
  Download,
  Upload,
  FileSpreadsheet,
  FileDown,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Database,
  RotateCcw,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { DepartmentUnit } from '../types';
import { getDepartmentTemplateFileName } from '../utils/excelTemplateGenerator';

interface ActionBarProps {
  totalRecords: number;
  totalFaculties?: number;
  totalQCHours?: number;
  totalPaymentVND?: number;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  currentPage: number;
  onPageChange: (page: number) => void;
  onAddNew: () => void;
  onDownloadTemplate: (templateDept?: DepartmentUnit) => void;
  onImportExcel: () => void;
  onImportAppendExcel: () => void;
  onExportDataTemplate: () => void;
  onPackageAndGenerateMinutes: () => void;
  onLoadSampleData: () => void;
  onClearData: () => void;
  selectedDepartment: DepartmentUnit;
  nckhTab?: 'all' | 'bai_bao' | 'seminar' | 'de_tai';
  otherDutiesTab?: 'tong_quan' | 'mau_import' | 'xem_chi_tiet' | 'nhat_ky';
  templateFacultyLabel?: string;
}

export const ActionBar: React.FC<ActionBarProps> = ({
  totalRecords,
  totalFaculties,
  totalQCHours = 0,
  totalPaymentVND = 0,
  pageSize,
  onPageSizeChange,
  currentPage,
  onPageChange,
  onAddNew,
  onDownloadTemplate,
  onImportExcel,
  onImportAppendExcel,
  onExportDataTemplate,
  onPackageAndGenerateMinutes,
  onLoadSampleData,
  onClearData,
  selectedDepartment,
  nckhTab = 'all',
  otherDutiesTab = 'tong_quan',
  templateFacultyLabel = 'all',
}) => {
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  const getDepartmentInfo = () => {
    switch (selectedDepartment) {
      case 'dao_tao':
        return {
          title: 'Thanh toán giờ giảng (Giảng dạy lý thuyết, thực hành, đồ án)',
          badge: 'Thanh toán giờ giảng',
          templateName: 'Giờ giảng',
        };
      case 'khao_thi':
        return {
          title: 'Coi thi, Chấm thi, Ra đề — Chuyên viên TT Khảo thí & ĐBCL nhập liệu',
          badge: 'Coi thi, Chấm thi, Ra đề',
          templateName: 'Khảo thí',
        };
      case 'do_an':
        return {
          title: 'Đồ án & Khóa luận tốt nghiệp (Hướng dẫn thực tập, BTL, Đồ án môn học, Khóa luận tốt nghiệp)',
          badge: 'Đồ án & Khóa luận',
          templateName: 'Đồ án & Khóa luận',
        };
      case 'tuyen_sinh':
        return {
          title: 'Công tác tuyển sinh — Chuyên viên Phòng Tuyển sinh & Truyền thông nhập liệu',
          badge: 'Công tác tuyển sinh',
          templateName: 'Tuyển sinh',
        };
      case 'nckh':
        if (nckhTab === 'bai_bao') {
          return {
            title: 'Bài báo khoa học (Bài báo quốc tế Scopus/ISI, Tạp chí chuyên ngành, Kỷ yếu)',
            badge: 'Bài báo khoa học',
            templateName: 'Bài báo NCKH',
          };
        }
        if (nckhTab === 'seminar') {
          return {
            title: 'Báo cáo Seminar & Hội thảo chuyên đề (Báo cáo cấp Khoa, cấp Trường)',
            badge: 'Báo cáo Seminar',
            templateName: 'Seminar NCKH',
          };
        }
        return {
          title: 'Đề tài Nghiên cứu khoa học (Đề tài cấp Trường, cấp Bộ, Luận văn Thạc sĩ)',
          badge: 'Đề tài NCKH',
          templateName: 'Đề tài NCKH',
        };
      case 'co_van_hoc_tap':
        return {
          title: 'Cố vấn học tập — Phòng Công tác chính trị - Quản lý sinh viên nhập liệu',
          badge: 'Cố vấn học tập',
          templateName: 'CVHT',
        };
      case 'cong_tac_khac':
        if (otherDutiesTab === 'mau_import') {
          return {
            title: 'Mẫu import Công tác khác (Khảo thí, Tuyển sinh, Khoa quản lý)',
            badge: 'Mẫu import',
            templateName: 'Công tác khác',
          };
        }
        if (otherDutiesTab === 'xem_chi_tiet') {
          return {
            title: 'Tổng quan Công tác khác theo từng giảng viên — Bấm Xem chi tiết bảng kê (34 mục)',
            badge: 'Tổng quan Công tác khác',
            templateName: 'Công tác khác',
          };
        }
        if (otherDutiesTab === 'nhat_ky') {
          return {
            title: 'Nhật ký hệ thống phân hệ Công tác khác — Theo dõi upload, chỉnh sửa, xóa & đối soát chỗ thay đổi',
            badge: 'Nhật ký hệ thống',
            templateName: 'Công tác khác',
          };
        }
        return {
          title: 'Thống kê số liệu Công tác khác thực tế phát sinh theo Mã công việc và Đơn vị',
          badge: 'Thống kê Công tác khác',
          templateName: 'Công tác khác',
        };
      default:
        return {
          title: 'Thống kê thù lao giờ giảng & các hoạt động TDU (Toàn trường)',
          badge: 'Toàn trường TDU',
          templateName: 'Chuẩn TDU',
        };
    }
  };

  const deptInfo = getDepartmentInfo();
  const templateFileName = getDepartmentTemplateFileName(selectedDepartment, nckhTab);
  const isOtherGeneralView =
    selectedDepartment === 'cong_tac_khac' &&
    (otherDutiesTab === 'tong_quan' || otherDutiesTab === 'nhat_ky');
  const isOtherDetailReadOnly = selectedDepartment === 'cong_tac_khac' && otherDutiesTab === 'xem_chi_tiet';
  const hideMutationActions = isOtherGeneralView || isOtherDetailReadOnly;

  return (
    <div className="bg-white border-b border-[#e2e8f0] px-3 py-1.5 select-none sticky top-0 z-20 shadow-2xs">
      <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        {/* Buttons Toolbar: Single-line compact layout */}
        <div className="flex items-center flex-nowrap gap-1.5 text-[11.5px] font-medium shrink-0">
          {!hideMutationActions && (
            <>
              {/* Button 1: Thêm mới (TDU Green Primary) */}
              <button
                onClick={onAddNew}
                className="h-[30px] px-2.5 bg-[#005325] hover:bg-[#00421e] text-white rounded-lg flex items-center gap-1 shadow-2xs hover:shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Thêm mới</span>
              </button>

              {/* Button 2: Mẫu import (Bấm vào tab nào tải thẳng mẫu Excel của tab đó) */}
              <a
                href={`/templates/${templateFileName}`}
                download={templateFileName}
                onClick={(e) => {
                  e.preventDefault();
                  onDownloadTemplate();
                }}
                className="h-[30px] px-2.5 rounded-lg flex items-center gap-1 shadow-2xs hover:shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0 no-underline bg-emerald-50 hover:bg-emerald-100/80 text-emerald-800 border border-emerald-200"
                title={`Tải file Excel mẫu đã điền sẵn danh sách GV (${
                  templateFacultyLabel === 'all' ? 'Toàn trường' : templateFacultyLabel
                }) dành cho ${deptInfo.badge}`}
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" />
                <span>Mẫu import</span>
              </a>

              {/* Button 3: Nhập liệu từ Excel */}
              <button
                onClick={onImportExcel}
                className="h-[30px] px-2.5 bg-blue-50 hover:bg-blue-100/80 text-blue-700 border border-blue-200 rounded-lg flex items-center gap-1 shadow-2xs hover:shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
                title="Tải lên file Excel mới (kiểm tra định dạng, trùng lặp và tính toán số giờ)"
              >
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                <span>Nhập liệu Excel</span>
              </button>

              {/* Button 4: Nhập liệu bổ sung từ Excel */}
              <button
                onClick={onImportAppendExcel}
                className="h-[30px] px-2.5 bg-indigo-50 hover:bg-indigo-100/80 text-indigo-700 border border-indigo-200 rounded-lg flex items-center gap-1 shadow-2xs hover:shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
                title="Nhập bổ sung thêm các bản ghi từ file Excel mà không xóa dữ liệu đang có"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                <span>Nhập bổ sung</span>
              </button>
            </>
          )}

          {/* Button 5: Xuất dữ liệu Excel */}
          <button
            type="button"
            onClick={onExportDataTemplate}
            className="h-[30px] px-2.5 bg-amber-50 hover:bg-amber-100/80 text-amber-800 border border-amber-200 rounded-lg flex items-center gap-1 shadow-2xs hover:shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
            title="Xuất toàn bộ bảng thanh toán thù lao ra file Excel có công thức tính"
          >
            <FileDown className="w-3.5 h-3.5 text-amber-700" />
            <span>Xuất Excel</span>
          </button>

          {/* Button 6: Lập biên bản nghiệm thu */}
          {!isOtherDetailReadOnly && (
            <button
              onClick={onPackageAndGenerateMinutes}
              className="h-[30px] px-2.5 bg-teal-50 hover:bg-teal-100/80 text-teal-800 border border-teal-200 rounded-lg flex items-center gap-1 shadow-2xs hover:shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Đóng gói dữ liệu kỳ thanh toán, lập biên bản nghiệm thu và trình ký duyệt"
            >
              <CheckSquare className="w-3.5 h-3.5 text-teal-700" />
              <span>Lập biên bản</span>
            </button>
          )}
        </div>

        {/* Right side info & pagination in the same row */}
        <div className="flex items-center gap-2 text-[11.5px] text-slate-700 shrink-0 font-medium whitespace-nowrap">
          <span className="text-slate-600">
            {totalRecords === 0
              ? 'Không có dữ liệu'
              : totalFaculties !== undefined
              ? `Thống kê: ${totalRecords} Giảng viên · ${totalFaculties} Khoa`
              : `Tổng: ${totalRecords} bản ghi`}
          </span>

          <div className="flex items-center gap-0.5 border border-slate-200 rounded-lg px-1.5 h-[28px] bg-slate-50">
            <button
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1 || totalRecords === 0}
              className="p-0.5 text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Trang trước"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="bg-transparent text-[11px] font-medium text-slate-700 border-none outline-none cursor-pointer"
            >
              <option value="150">150</option>
              <option value="100">100</option>
              <option value="50">50</option>
              <option value="20">20</option>
            </select>

            <span className="text-[11px] text-slate-500">
              {currentPage}/{totalPages}
            </span>

            <button
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages || totalRecords === 0}
              className="p-0.5 text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Trang sau"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick toggle sample data button */}
          {!hideMutationActions && (
            totalRecords === 0 ? (
              <button
                onClick={onLoadSampleData}
                className="text-[11px] text-blue-700 hover:underline font-medium flex items-center gap-1 cursor-pointer bg-blue-50 px-2 h-[28px] rounded-lg border border-blue-200 whitespace-nowrap"
                title="Nạp dữ liệu giảng viên TDU mẫu để đối soát"
              >
                <Database className="w-3 h-3 text-blue-700" />
                Nạp mẫu
              </button>
            ) : (
              <button
                onClick={onClearData}
                className="text-[11px] text-slate-500 hover:text-red-600 flex items-center gap-0.5 cursor-pointer font-medium p-1 rounded hover:bg-slate-100"
                title="Làm trống bảng dữ liệu"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
