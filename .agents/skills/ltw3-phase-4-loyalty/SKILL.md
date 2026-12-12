---
name: ltw3-phase-4-loyalty
description: Xây dựng loyalty-service (:8087, loyalty_db) với hạng thành viên, sổ cái điểm PESSIMISTIC_WRITE, voucher 3 loại và scheduler sinh nhật.
---

# Phase 4 — Điểm thưởng, Hạng & Voucher (`ltw3-phase-4-loyalty`)

## Đọc trước
- `docs/thiet-ke/06-dac-ta-dich.md`: mục B1, B2, B3 (`loyalty_db`), B4, B6, B7, B9, B11
- `docs/thiet-ke/02-er.md` (phần `loyalty_db`), `docs/thiet-ke/04-tuan-tu-va-su-kien.md`
- Tham chiếu `../laptrinhungdung/`: `LoyaltyService.php`, `GrantBirthdayVouchersCommand.php`, `StageCLoyaltyCompleteTest.php`

## Phạm vi thực hiện
- Tạo module mới `coffee-qr-order/loyalty-service` (cổng `8087`, `loyalty_db`):
  - Entities: `loyalty_accounts`, `point_transactions`, `vouchers` (`FIXED`, `PERCENT`, `FREE_ITEM`, xóa mềm + `active_key`), `customer_vouchers` (`AVAILABLE`, `RESERVED`, `USED`, `EXPIRED`), `settings`, `processed_events`.
  - Mọi cộng/trừ/hoàn điểm chạy trong `@Transactional` với `@Lock(PESSIMISTIC_WRITE)` và ghi 1 dòng `point_transactions`; số dư điểm không bao giờ âm.
  - 3 hạng theo `lifetime_points`: Đồng (`>=0`, `x1.0`), Bạc (`>=100`, `x1.2`), Vàng (`>=300`, `x1.5`). Công thức 2 bước `floor` như `LoyaltyService.php`.
  - API nội bộ `/internal/loyalty/**` (kiểm tra & giữ `RESERVED` voucher, hoàn lại `AVAILABLE`; bổ sung `points/redeem` và `points/compensate` idempotent để phục vụ cơ chế đổi điểm bù trừ 50% của POS `B13.3`), API khách (`/api/customer/vouchers/**`, `my-vouchers`, `point-transactions`), API admin (`/api/admin/vouchers/**`, `customers/*/points`, `loyalty/settings`).
  - Consumer RabbitMQ idempotent (`payment.completed` → `earn` + `USED`; `order.cancelled` → nhả `RESERVED` → `AVAILABLE`; `payment.refunded` → `refund` thu hồi điểm không âm + trả voucher).
  - `@Scheduled(cron = "0 0 7 * * *", zone = "Asia/Ho_Chi_Minh")` `loyalty:grant-birthday-vouchers` (gọi `user-service` qua Feign, tặng `FREE_CFSD` hạn 14 ngày, 1 lần/năm kể cả 29/02).
  - Seed 4 voucher mẫu (`GIAM15K`, `GIAM25PT`, `FREE_CFSD`, `FREE_TDCS`), tài khoản điểm đầu kỳ cho `user id=1` (120 điểm, Bạc) và `user id=2` (50 điểm, Đồng), bảng `settings`.

## Xong khi
- JUnit test chứng minh tổng `point_transactions.points == points_balance`, 3 hạng + hệ số nhân, 3 loại voucher, thu hồi điểm không âm, scheduler sinh nhật idempotent xanh.
- `mvn clean verify` xanh, `docker compose up -d --build` đủ `healthy`.
- Đã cập nhật `docs/thiet-ke/nhat-ky.md` và commit.

