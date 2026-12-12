---
name: ltw3-phase-5-order-payment
description: Mở rộng order-service (:8082) đặt đơn trả trước + snapshot + scheduler hết hạn và xây dựng payment-service (:8086, VietQR + hoàn tiền).
---

# Phase 5 — Đặt đơn Trả trước, VietQR & Hoàn tiền (`ltw3-phase-5-order-payment`)

## Đọc trước
- `docs/thiet-ke/06-dac-ta-dich.md`: mục B1..B7, B9, B11
- `coffee-qr-order/sql/order_db.sql`, `coffee-qr-order/sql/payment_db.sql`
- `docs/thiet-ke/02-er.md`, `03-api.md`, `04-tuan-tu-va-su-kien.md`
- Tham chiếu `../laptrinhungdung/`: `PrepaidOrderService.php`, `VietQrService.php`, `ExpireUnpaidOrdersCommand.php`, `Stage2ServicesTest.php`, `StageAProductOptionsTest.php`, `StageBOrderLifecycleAndPaymentTest.php`

## Phạm vi thực hiện
- Mở rộng `coffee-qr-order/order-service` (cổng `8082`, `order_db` + Redis):
  - Giữ nguyên 100% tương thích `POST /orders` và `GET /orders/**` của Lab 1–4 (tự chọn default options `+0đ`, phát `order.created` ngay).
  - Triển khai `POST /api/customer/orders`: gắn `table_session_id` (`B13.2` `L-F3`) cho đơn `DINE_IN`, Feign sang `menu-service` (kiểm tra `available`, `min_select`/`max_select`, tự tính giá + phụ phí), Feign sang `table-service`, Feign sang `loyalty-service` (kiểm tra & giữ voucher `RESERVED`, xử lý `free_item` cả 2 nhánh kể cả nâng Size/Topping và đơn `0đ`), gộp dòng trùng `productId + optionIds + note`, chụp snapshot bất biến `order_items` & `order_item_options`, thêm endpoint lọc đơn theo `table_session_id` (không join chéo DB).
  - **Cuối Phase 5 (`B13.3` `L-F1`):** triển khai POS bán tại quầy bản tối thiểu `POST /api/admin/pos/orders` theo `createCounterPosOrder` gốc (tiền mặt/VietQR, `client_request_id` chống gửi đúp, đổi điểm tối đa 50% kiểu **bù trừ**: trừ điểm ở `loyalty-service` trước → lưu đơn sau → lỗi thì gọi bù trừ hoàn điểm).
  - Scheduler `@Scheduled(cron = "0 * * * * *")` `orders:expire-unpaid` (VietQR 10 phút, tiền mặt 60 phút): khóa bi quan kiểm tra lại trạng thái và `transfer_claimed_at == null`, hủy đơn + phát `order.cancelled`.
  - Tiêu thụ `payment.completed`, `payment.failed`, `payment.refunded`, `kitchen.ticket.status-changed` / `order.status_changed` idempotent qua `processed_events`.
- Tạo module mới `coffee-qr-order/payment-service` (cổng `8086`, `payment_db`):
  - Tái sử dụng schema `sql/payment_db.sql` (`payments`, `invoices`, `bank_settings`, `processed_events`).
  - Tiêu thụ `order.created` (idempotent) sinh giao dịch & URL VietQR (`COFFEE HD...`).
  - Endpoint `confirm-transfer` (hỗ trợ `demo_auto_approve`, đặt `claimed_at`, phát `payment.transfer_claimed`), `confirm-payment` (tiền mặt có tiền thừa hoặc VietQR, phát `payment.completed`), `refund` (chống hoàn 2 lần, phát `payment.refunded`), CRUD `bank-settings`.

## Xong khi
- JUnit test đầy đủ: tự tính tiền, gộp dòng, 3 loại voucher + `free_item` nâng Size/Topping, đơn `0đ`, hết hạn `expire-unpaid` & chống race, hoàn tiền không âm, idempotency sự kiện.
- `mvn clean verify` xanh, `docker compose up -d --build` đủ `healthy`, 8 kịch bản Lab 1–4 vẫn đạt.
- Đã cập nhật `docs/thiet-ke/nhat-ky.md` và commit.

