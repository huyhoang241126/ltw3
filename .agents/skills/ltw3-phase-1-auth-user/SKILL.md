---
name: ltw3-phase-1-auth-user
description: Xây dựng auth-service (:8085, JWT + BCrypt, 4 role) và mở rộng user-service (:8083, customers xóa mềm + active_key).
---

# Phase 1 — Auth & Hồ sơ Khách hàng (`ltw3-phase-1-auth-user`)

## Đọc trước
- `docs/thiet-ke/06-dac-ta-dich.md`: mục B1, B2, B3 (`auth_db`, `user_db`), B7, B9, B11
- `coffee-qr-order/sql/auth_db.sql`
- `docs/thiet-ke/02-er.md` (phần `auth_db`, `user_db`) và `docs/thiet-ke/03-api.md` (Nhóm 1, 4, 5)
- Tham chiếu `../laptrinhungdung/`: `AuthController.php`, `CustomerAuthController.php`, `CustomerController.php`, `UserController.php`

## Phạm vi thực hiện
- Tạo module mới `coffee-qr-order/auth-service` (cổng `8085`, `auth_db` + Redis blacklist):
  - Đăng nhập nhân sự theo email (`ADMIN`, `STAFF`, `KITCHEN`) và khách theo SĐT (`CUSTOMER`), mật khẩu BCrypt.
  - Endpoint nội bộ `POST /internal/auth/guest-token`, sync/revoke token (`token_version` / Redis blacklist khi khóa tài khoản hoặc logout).
  - Seed admin/staff dev (`admin@coffee.test`, `staff1@coffee.test`, `staff2@coffee.test`) idempotent.
- Mở rộng `coffee-qr-order/user-service` (cổng `8083`, `user_db`):
  - Giữ nguyên `GET /users`, `GET /users/{id}`, `POST /users` và `user id=1,2` của Lab 1–4.
  - Bổ sung bảng/entity `customers` (họ tên, SĐT, ngày sinh, `status`, `deleted_at`, `active_key`), xóa mềm + khôi phục + xóa vĩnh viễn có chặn tham chiếu.
  - Seed khách `0912345678` (user id=1) và `0901234567` (user id=2) tương thích cả H2 (`local`) và Postgres.

## Xong khi
- JUnit test (phân quyền, đăng nhập SĐT/email, khóa tài khoản thu hồi token, xóa mềm + tạo lại SĐT) xanh.
- `mvn clean verify` ở `coffee-qr-order/` xanh, `docker compose up -d --build` lên đủ `healthy`, 8 kịch bản Postman Lab 1–4 vẫn đạt.
- Đã cập nhật `docs/thiet-ke/nhat-ky.md` và commit trên `feature/align-with-laptrinhungdung`.

