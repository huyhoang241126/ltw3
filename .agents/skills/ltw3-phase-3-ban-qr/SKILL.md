---
name: ltw3-phase-3-ban-qr
description: Mở rộng table-service (:8092) với qr_token, regenerate-qr, release bàn, verify-qr và đặt bàn reservations.
---

# Phase 3 — Bàn, QR & Đặt bàn (`ltw3-phase-3-ban-qr`)

## Đọc trước
- `docs/thiet-ke/06-dac-ta-dich.md`: mục B1, B3 (`table_db`), B7, B9, B11
- `coffee-qr-order/sql/table_db.sql`
- `docs/thiet-ke/02-er.md` (phần `table_db`) và `docs/thiet-ke/03-api.md` (Nhóm 0, 2, 3)
- Tham chiếu `../laptrinhungdung/`: `TableController.php`, `ReservationController.php`

## Phạm vi thực hiện
- Chỉnh sửa trong `coffee-qr-order/table-service` (cổng `8092`, `table_db`):
  - Giữ `B01..B03` + phiên `ACTIVE` ở `B01`, giữ API Lab 1–4 (`/tables`, `/tables/{id}/open-session`, `/tables/{id}/close-session`).
  - Giữ và cập nhật cột `occupied_at` trên bàn khi mở/đóng phiên (`B13.2` `L-F3`), không join chéo DB sang `order_db`.
  - Hỗ trợ `qr_token` / `qr_secret`, `GET /api/customer/tables/verify-qr` (nhận cả URL query lẫn `COFFEE_QR|<token>`), `POST /api/admin/tables/{id}/regenerate-qr`, `POST /api/admin/tables/{id}/release`.
  - Bổ sung bảng & CRUD `reservations` (`CONFIRMED`, `CANCELLED`, `COMPLETED`), trạng thái bàn `EMPTY | OCCUPIED | RESERVED` (giữ tương thích alias `SERVING`).
  - Lắng nghe sự kiện từ `coffee.events` khi cần giải phóng/cập nhật trạng thái bàn an toàn (không trả nhầm bàn đang còn đơn mở).

## Xong khi
- JUnit test (`verify-qr`, `regenerate-qr`, `release` chặn bàn còn đơn mở, `reservations`) xanh.
- `mvn clean verify` xanh, `docker compose up -d --build` đủ `healthy`, kịch bản mở/đóng phiên bàn Lab 1–4 vẫn đạt.
- Đã cập nhật `docs/thiet-ke/nhat-ky.md` và commit.

