# Nhật ký Quyết định & Tiến độ Dự án (`nhat-ky.md`)

---

## Mốc 0 — Nền tảng Lab 1–4 & Tích hợp Frontend ban đầu (`main`, commit `2029f77`)
- Hoàn thành kiến trúc 8 module Java 21 / Spring Boot 3.5.0 (`discovery-server`, `config-server`, `api-gateway`, `menu-service`, `order-service`, `user-service`, `kitchen-service`, `table-service`), 5 PostgreSQL DB, RabbitMQ (`coffee.events`) + `processed_events`, và 11 container Docker `healthy` (bao gồm `coffee-qr-frontend` tại `:3000`).
- Đã chuẩn hóa `ProblemDetail` (RFC 7807/9457) cho `user-service`, `order-service`, `kitchen-service`; bắt buộc `qr_secret` ở `POST /tables/{id}/open-session`; kiểm tra `TableClient` trong `OrderController`; đồng bộ trạng thái phiếu bếp về đơn hàng qua `kitchen.ticket.status-changed`.
- Toàn bộ 8 kịch bản Postman Lab 1–4 và 15 kiểm thử E2E hoạt động ổn định.

---

## Mốc 1 — Cài đặt Bộ Kit Nâng cấp & Hoàn thành Phase 0 (`feature/align-with-laptrinhungdung`)

### 1.1. Cài đặt bộ kit
- Bổ sung [AGENTS.md](file:///home/hoangclt/ltw3/AGENTS.md), [06-dac-ta-dich.md](file:///home/hoangclt/ltw3/docs/thiet-ke/06-dac-ta-dich.md) và 10 skill theo đúng đánh số `ltw3-phase-0-khao-sat` … `ltw3-phase-9-docker-tai-lieu` trong `.agents/skills/`.
- Tạo nhánh làm việc `feature/align-with-laptrinhungdung`.

### 1.2. Kết quả Phase 0 (`ltw3-phase-0-khao-sat`)
- Hoàn thành khảo sát chỉ đọc mã nguồn `../laptrinhungdung/` đối chiếu `ltw3/` và xuất đủ 5 tài liệu thiết kế:
  - [05-anh-xa-laptrinhungdung.md](file:///home/hoangclt/ltw3/docs/thiet-ke/05-anh-xa-laptrinhungdung.md)
  - [02-er.md](file:///home/hoangclt/ltw3/docs/thiet-ke/02-er.md)
  - [03-api.md](file:///home/hoangclt/ltw3/docs/thiet-ke/03-api.md)
  - [04-tuan-tu-va-su-kien.md](file:///home/hoangclt/ltw3/docs/thiet-ke/04-tuan-tu-va-su-kien.md)
  - [nhat-ky.md](file:///home/hoangclt/ltw3/docs/thiet-ke/nhat-ky.md)

### 1.3. Các quyết định kiến trúc đã chốt tại Phase 0
1. **Quyết định `L7` — Chốt 8 Database, dải cổng `8085–8087` và tách riêng `loyalty_db` (lệch `00-quyet-dinh.md` mục 5 & 21):**
   - *Nội dung lệch:* `00-quyet-dinh.md` (mục 5 và mục 21) ban đầu thiết kế **6 DB** (`auth_db, table_db, menu_db, order_db, kitchen_db, payment_db`) với dải cổng **`8091..8096`** (nhằm tránh 8081, 8082 của Lab lẻ), chưa có `user_db` và `loyalty_db`.
   - *Quyết định áp dụng:* Sử dụng **8 DB** trên PostgreSQL 16 (`menu_db, order_db, user_db, kitchen_db, table_db, auth_db, payment_db, loyalty_db`); giữ nguyên cổng hiện hữu của Lab 1–4 (`menu:8081`, `order:8082`, `user:8083`, `kitchen:8084`, `table:8092`) và cấp cổng **`8085` (`auth-service`)**, **`8086` (`payment-service`)**, **`8087` (`loyalty-service`)**.
   - *Lý do:*
     1. **Bảo toàn Lab 1–4 (Quy tắc 1 `AGENTS.md`):** Hệ thống Lab 1–4, `compose.yaml`, `config-repo/*.yml` và 8 kịch bản Postman đang chạy ổn định trên cổng `8081..8084, 8092` cùng `user_db` (`user id=1,2`). Đổi sang `8093..8095` hoặc bỏ `user_db` sẽ làm gãy cấu hình kiểm thử hiện tại, trong khi client luôn đi qua Gateway `:8080` và `lb://` trên Eureka.
     2. **Cô lập miền Điểm thưởng & Voucher (`loyalty_db`):** Nghiệp vụ Loyalty gồm 5 bảng (`loyalty_accounts, point_transactions, vouchers, customer_vouchers, settings`), yêu cầu khóa bi quan `PESSIMISTIC_WRITE` cho mọi giao dịch điểm và scheduler sinh nhật chạy độc lập. Tách riêng `loyalty-service:8087` (`loyalty_db`) giúp giữ `user-service` thuần hồ sơ khách hàng và giữ đúng nguyên tắc *Database-per-Service*.
     3. **Quy hoạch cổng liên tục, không xung đột:** Dải `8081..8087` gom gọn nhóm service nghiệp vụ mới (giữ `table:8092` đã cố định từ Lab 4), sạch và đồng bộ cho 15 container trên `coffee-net`.
2. **Bảo toàn ID dữ liệu mẫu (Quy tắc 2 `AGENTS.md`):**
   - `user id=1` (Trần Đinh Huy Hoàng) gắn SĐT `0912345678`, hạng Bạc, 120 điểm; `user id=2` (Dương Hoàng Sơn) gắn SĐT `0901234567`, hạng Đồng, 50 điểm.
   - `product id=1..4` giữ nguyên (`id=4` Cold Brew Cam Vàng giữ `available=false` cho kịch bản `409`); các món mới từ `laptrinhungdung` bắt đầu từ `id >= 5`.
   - Bàn `B01..B03` giữ nguyên kèm phiên `ACTIVE` ở `B01`.
3. **Tương thích `SoftDeletes` + `active_key` trên PostgreSQL 16 và H2 (`local`):**
   - Không dùng cột ảo MySQL `IF(deleted_at IS NULL, 1, NULL)` vì lỗi cú pháp trên PostgreSQL và H2; sử dụng `deleted_at TIMESTAMP NULL` + `active_key SMALLINT DEFAULT 1` + `UNIQUE(col, active_key)` (hoặc tách migration Postgres + kiểm tra trùng trong service cho H2).
4. **Mục mở `M3` trong `00-quyet-dinh.md`:** Giữ nguyên ghi chú *"Bước 3 trong 6 bước thiết kế DB chưa có trong slide Bài giảng Chương 4 — chờ xác nhận giảng viên"* trong `02-er.md`, không tự bịa nội dung.
5. **Chốt phạm vi bổ sung từ `laptrinhungdung` (`B13`, `L5`, `B11`):**
   - Người dùng đã duyệt giữ cả 3 tính năng bổ sung vào `06-dac-ta-dich.md` (mục `B13`) theo thứ tự **`L-F2 → L-F3 → L-F1`**:
     - `L-F2` (`/menu` + In A4): chỉ triển khai ở Frontend (Phase 8b), dùng `GET /products` sẵn có.
     - `L-F3` (xem đơn đang gọi & thời gian chờ trong phiên bàn): `order-service` thêm `table_session_id` vào `orders`; `table-service` giữ `occupied_at`; tuyệt đối không join chéo DB.
     - `L-F1` (`/project/pos` bản tối thiểu, cuối Phase 5): bám `createCounterPosOrder`, có `client_request_id` chống gửi đúp, đổi điểm tối đa 50% theo **cơ chế bù trừ** (trừ điểm ở `loyalty-service` trước, lưu đơn sau, lỗi thì hoàn điểm).
   - Cập nhật `B5`/`B8` theo `L5` (**Kanban 3 cột** theo `barista/index.blade.php` + bảng dưới *Đơn vừa lên món hôm nay (10 đơn gần nhất)*).
   - Cập nhật `B11` chốt **72 test hành vi** thực tế từ `backend-admin/tests/` (79 test gốc trừ 5 test backend `/menu` và 2 test route cũ `CoffeePosApiTest`), cộng test đổi điểm bù trừ POS và 8 kịch bản Lab 1–4.

