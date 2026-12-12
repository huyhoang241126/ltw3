---
name: ltw3-phase-6-kitchen-sse
description: Mở rộng kitchen-service (:8084) với Kanban 4 cột, snapshot tùy chọn in bill/tem, huy hiệu transfer_claimed và SSE /kitchen/stream.
---

# Phase 6 — Màn hình Bếp, In Snapshot & SSE (`ltw3-phase-6-kitchen-sse`)

## Đọc trước
- `docs/thiet-ke/06-dac-ta-dich.md`: mục B1, B3 (`kitchen_db`), B4, B5, B7, B8, B11
- `coffee-qr-order/sql/kitchen_db.sql`
- `docs/thiet-ke/02-er.md`, `03-api.md`, `04-tuan-tu-va-su-kien.md`
- Tham chiếu `../laptrinhungdung/`: `BaristaController.php`, `OrderController.php` (`print`, `labels`), `barista/index.blade.php`

## Phạm vi thực hiện
- Mở rộng `coffee-qr-order/kitchen-service` (cổng `8084`, `kitchen_db`):
  - Bổ sung cột `order_code`, `queue_number`, `service_type`, `table_code`, `payment_method`, `payment_status`, `transfer_claimed`, bảng `kitchen_ticket_item_options` lưu snapshot từ event `order.created`.
  - Consumer idempotent cho `order.created`, `payment.transfer_claimed`, `payment.completed`, `order.cancelled`, `payment.refunded` trên exchange `coffee.events`.
  - Hỗ trợ Kanban **3 cột** theo code gốc (`WAITING_PAYMENT`, `PENDING`, `PREPARING`) + danh sách/bảng **Đơn vừa lên món hôm nay (10 đơn gần nhất)** (`SERVED`), đồng thời giữ tương thích enum cũ (`NEW`, `CONFIRMED`, `READY`, `CANCELLED`) ở `PUT /kitchen/tickets/{id}/status` và `/kitchen/events` cho Lab 3–4.
  - Cung cấp cả **SSE `GET /kitchen/stream`** (đẩy event realtime khi có đơn mới, khách báo CK, đổi trạng thái) và **polling fallback `GET /kitchen/feed`** + dữ liệu in bill 80mm / tem ly 50x30mm.

## Xong khi
- JUnit test (tạo phiếu từ `order.created`, gắn `transfer_claimed`, chuyển bước, idempotency `processed_events`, xuất snapshot in) xanh.
- Kịch bản Lab 3 (tắt `kitchen-service`, đặt đơn `201`, bật lại tự xuất hiện phiếu) vẫn đạt.
- `mvn clean verify` xanh, `docker compose up -d --build` đủ `healthy`, cập nhật `nhat-ky.md` và commit.

