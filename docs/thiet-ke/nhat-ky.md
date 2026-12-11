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
1. **Quy hoạch cổng & 8 Database (khác với `00-quyet-dinh.md` mục 5 & 21):**
   - `00-quyet-dinh.md` đề xuất 6 DB với cổng `8091..8096`, nhưng thực tế Lab 1–4 đang vận hành 5 DB ở `8081..8084, 8092`.
   - Áp dụng đúng `06-dac-ta-dich.md` B2: giữ nguyên `8081` (`menu_db`), `8082` (`order_db`), `8083` (`user_db`), `8084` (`kitchen_db`), `8092` (`table_db`) để không phá 8 kịch bản Postman Lab 1–4; bổ sung 3 service mới là `auth-service:8085` (`auth_db`), `payment-service:8086` (`payment_db`), `loyalty-service:8087` (`loyalty_db`) + `redis:6379` (tổng 15 container).
2. **Bảo toàn ID dữ liệu mẫu (Quy tắc 2 `AGENTS.md`):**
   - `user id=1` (Trần Đinh Huy Hoàng) gắn SĐT `0912345678`, hạng Bạc, 120 điểm; `user id=2` (Dương Hoàng Sơn) gắn SĐT `0901234567`, hạng Đồng, 50 điểm.
   - `product id=1..4` giữ nguyên (`id=4` Cold Brew Cam Vàng giữ `available=false` cho kịch bản `409`); các món mới từ `laptrinhungdung` bắt đầu từ `id >= 5`.
   - Bàn `B01..B03` giữ nguyên kèm phiên `ACTIVE` ở `B01`.
3. **Tương thích `SoftDeletes` + `active_key` trên PostgreSQL 16 và H2 (`local`):**
   - Không dùng cột ảo MySQL `IF(deleted_at IS NULL, 1, NULL)` vì lỗi cú pháp trên PostgreSQL và H2; sử dụng `deleted_at TIMESTAMP NULL` + `active_key SMALLINT DEFAULT 1` + `UNIQUE(col, active_key)` (hoặc tách migration Postgres + kiểm tra trùng trong service cho H2).
4. **Mục mở `M3` trong `00-quyet-dinh.md`:** Giữ nguyên ghi chú *"Bước 3 trong 6 bước thiết kế DB chưa có trong slide Bài giảng Chương 4 — chờ xác nhận giảng viên"* trong `02-er.md`, không tự bịa nội dung.
5. **Điểm chờ người dùng quyết định trước khi sang Phase 1:**
   - 3 tính năng có thật trong mã nguồn `../laptrinhungdung/` nhưng chưa nằm trong `06-dac-ta-dich.md` đã được ghi nhận vào Mục 8.1 của `05-anh-xa-laptrinhungdung.md` kèm file chứng minh:
     - `L-F1`: POS bán hàng trực tiếp tại quầy (`/project/pos`)
     - `L-F2`: Thực đơn công khai đặt tại quầy `/menu` (xem web & In A4 / Xuất PDF)
     - `L-F3`: Xem đơn đang gọi & thời gian chờ trong phiên trên thẻ bàn (`/project/tables/{id}/current-orders`)
   - Đang chờ xác nhận từ người dùng trước khi bổ sung vào `06-dac-ta-dich.md` (nếu duyệt) và chuyển sang Phase 1.
