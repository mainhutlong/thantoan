# Hệ thống Quản lý Thanh toán Thù lao & Giờ giảng — Trường Đại học Tây Đô (TDU)

Tài liệu hướng dẫn cài đặt, cấu hình bảo mật (Google SSO, RBAC), cấu trúc CSDL và quy chuẩn tích hợp thêm các phân hệ mới.

---

## 1. Yêu cầu môi trường & Khởi chạy nhanh

- **Node.js**: v20+ (khuyến nghị LTS hoặc mới hơn)
- **CSDL**: MariaDB / MySQL (`utf8mb4`)

### Các bước cài đặt cho người nhận mã nguồn

1. **Cài dependencies**:
   ```bash
   npm install
   ```

2. **Tạo file `.env` từ mẫu**:
   - Sao chép `.env.example` thành `.env`.
   - Điền đúng thông số MariaDB (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=tdu_thantoan_db`).
   - Cấu hình `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`, `SSO_ALLOWED_DOMAIN=tdu.edu.vn`.
   - Cấu hình `JWT_SECRET` (trên Production bắt buộc dùng chuỗi bí mật ngẫu nhiên mạnh ≥ 32 ký tự).

3. **Nạp CSDL mẫu**:
   - Tạo database `tdu_thantoan_db` (charset `utf8mb4_unicode_ci`).
   - Import file `tdu_thantoan_db.sql` ở thư mục gốc.

4. **Chạy cả Backend (`:5000`) & Frontend (`:3000`) bằng 1 lệnh**:
   ```bash
   npm run dev:all
   ```
   - Frontend (Vite): `http://localhost:3000` (đã cấu hình proxy `/api` → `http://localhost:5000` trong `vite.config.ts`)
   - Backend API (Express): `http://localhost:5000/api/health`

5. **Kiểm tra TypeScript & đóng gói Production**:
   ```bash
   npm run lint
   npm run build
   ```
   Trên môi trường Production (`NODE_ENV=production`), backend `server/index.ts` tự phục vụ luôn thư mục tĩnh `dist/` nếu đã chạy `npm run build`.

---

## 2. Cấu trúc thư mục chính

- `server/index.ts`: Khởi tạo Express, CORS, mount các API router và phục vụ tĩnh `dist/` khi Production.
- `server/db.ts`: Connection pool MariaDB/MySQL (`mysql2/promise`).
- `server/middleware/auth.ts`: Middleware xác thực phiên (`resolveDbCaller`, `requireAuthPermission`) đọc cookie `HttpOnly` (`tdu_session`) hoặc `Authorization: Bearer <JWT>`, đối soát live vào MariaDB (`nguoi_dung`, `vai_tro`, `vai_tro_quyen`, `quyen_han`).
- `server/routes/`:
  - `auth.ts` (`/api/auth`): Google OIDC `verifyIdToken`, cấp cookie `HttpOnly`, `/me`, `/logout`, `/config`, `/dev-login` (chỉ bật khi dev).
  - `users.ts` (`/api/users`): CRUD cán bộ, ánh xạ `don_vi_id`, chuẩn hóa trạng thái `HOAT_DONG`/`KHOA`/`NGHI_VIEC`, xóa hàng loạt, import Excel.
  - `roles.ts` (`/api/roles`): Quản lý vai trò, thành viên (`nguoi_dung_vai_tro`), ma trận phân quyền (`vai_tro_quyen`), tự đồng bộ `quyen_han`.
  - `jobDuties.ts` (`/api/job-duties`): Danh mục Mã công việc & định mức dùng chung (`dm_cong_tac_khac`).
  - `otherDuties.ts` (`/api/other-duties`): Phân hệ Công tác khác (nhập đè/bổ sung, thùng rác xóa mềm, khôi phục, hoàn tác nhật ký, lưu trữ `thanh_toan_cong_tac_khac_archive`).
  - `nckh.ts` (`/api/nckh`): Phân hệ NCKH (`nckh_bai_bao`, `nckh_seminar`, `nckh_de_tai`, view `v_nckh_tong_hop` — lưu ý trong CSDL `tdu_thantoan_db.sql` hiện tại các bảng NCKH chưa khởi tạo sẵn; khi tích hợp module NCKH cần chạy `scripts/migrate_new_tables.ts`).
- `src/data/permissionCatalog.ts`: Bộ danh mục 77 mã quyền chuẩn dùng chung giữa Frontend và Backend.
- `src/utils/authHeaders.ts`: Helper `getClientAuthHeaders` gắn token + header ngữ cảnh cán bộ khi gọi API từ React.

> **Lưu ý khi tách hoặc ghép module**: `server/middleware/auth.ts`, `server/routes/roles.ts` và `server/routes/jobDuties.ts` dùng chung file từ `src/data/` (`permissionCatalog.ts`, `jobDutyCatalog.ts`). Không xóa thư mục `src/data/` khi chạy riêng backend.

---

## 3. Cơ chế Đăng nhập Google SSO & Quản lý Email

Hệ thống đang áp dụng chính sách **SSO chặt (không tự liên kết qua Mã nhân sự)**:
- Người dùng đăng nhập bằng tài khoản Google `@tdu.edu.vn`.
- Backend kiểm tra `verifyIdToken` (`email_verified=true`, đúng miền `SSO_ALLOWED_DOMAIN`) và đối chiếu vào bảng `nguoi_dung` theo `sso_uid` hoặc `LOWER(u.email)`.
- Nếu email Google chưa có trong cột `nguoi_dung.email`, hệ thống trả về `403` (`EMAIL_NOT_REGISTERED`) và ghi nhận vào `nhat_ky_sso`.
- Quản trị viên cập nhật email thật của cán bộ tại **Hệ thống → Người dùng** (sửa trực tiếp hoặc Xuất/Import Excel có cột **Email (@tdu.edu.vn)**).
- Trên môi trường phát triển cục bộ, `ENABLE_DEV_LOGIN=true` cho phép đăng nhập nhanh bằng tài khoản sẵn có trong MariaDB qua `/api/auth/dev-login`. **Khi deploy Production bắt buộc đặt `NODE_ENV=production` và `ENABLE_DEV_LOGIN=false`.**

---

## 4. Hướng dẫn tích hợp module mới (Chuẩn hệ thống)

1. **Khai báo mã quyền mới (nếu có)**:
   - Thêm vào `src/data/permissionCatalog.ts` theo đúng cấu trúc `module` → `section` → `items` (`id` trùng với `quyen_han.ma_quyen`). Khi `/api/roles` chạy, `ensurePermissionsSeeded()` sẽ tự đồng bộ vào bảng `quyen_han`.
2. **Bảo vệ API Backend**:
   - Tạo router trong `server/routes/<module>.ts` và mount trong `server/index.ts`.
   - Gắn middleware từ `server/middleware/auth.ts` cho mọi endpoint ghi/xóa/nhạy cảm:
     ```ts
     import { requireAuthPermission } from '../middleware/auth.js';
     router.post('/...', requireAuthPermission(['ma_quyen_1', 'ma_quyen_2']), handler);
     ```
3. **Gọi API từ Frontend**:
   - Sử dụng `getClientAuthHeaders` kết hợp `credentials: 'include'` để truyền cookie phiên `HttpOnly`:
     ```ts
     import { getClientAuthHeaders } from '../utils/authHeaders';
     fetch('/api/...', {
       method: 'POST',
       credentials: 'include',
       headers: getClientAuthHeaders(true, currentAccount),
       body: JSON.stringify(payload),
     });
     ```
4. **Kiểm tra phân quyền trên giao diện**:
   - Sử dụng `hasPermission(currentUserScope, '<ma_quyen>')` từ `src/utils/rolePermissions.ts` để ẩn/khóa các nút Thêm, Sửa, Xóa, Import, Export.

---

## 5. Checklist trước khi nén gửi source / push Git

- Tuyệt đối **không gửi kèm** file `.env` cá nhân, `node_modules/`, hoặc `dist/` (file `.gitignore` đã cấu hình chặn sẵn `.env*`, `node_modules/`, `dist/` và giữ lại `.env.example`).
- Người nhận clone về chạy: copy `.env.example` → `.env`, import `tdu_thantoan_db.sql`, chạy `npm install` và `npm run dev:all`.
