# 06. Đặc tả đích: ltw3 theo cấu trúc và nghiệp vụ của laptrinhungdung

> Tài liệu này là nguồn tham chiếu cho các skill `/ltw3-phase-*`. Mỗi mục (B1–B12) đọc độc lập. Bảng và cột là **đề xuất khởi điểm**: khi migration thật của Laravel khác thì **theo Laravel**.

## Bối cảnh hai repo (từ README)

| | `laptrinhungdung` (tham chiếu) | `ltw3` (đích) |
|---|---|---|
| Kiểu | Monolith Laravel 13 (PHP 8.3), Blade + Bootstrap 5, app mobile Expo | Maven multi-module Spring Boot 3.5.0 / Spring Cloud 2025.0.0, Java 21 |
| Cấu trúc | `backend-admin/` (Controllers Admin + Api, Models, Services, migrations, seeders, routes, views), `mobile-app/`, `docker/` | `coffee-qr-order/`: `discovery-server:8761`, `config-server:8888`, `api-gateway:8080`, `menu-service:8081`, `order-service:8082`, `user-service:8083`, `kitchen-service:8084`, `table-service:8092` |
| DB | MySQL 8, SoftDeletes + `active_key` | PostgreSQL 16 (5 DB riêng; H2 khi chạy lẻ) |
| Giao tiếp | Một process, `DB::transaction` | OpenFeign + RabbitMQ `coffee.events` / `order.created`, idempotent qua `processed_events` |
| Auth | Sanctum (khách theo SĐT; staff/admin theo email) | Chưa có (roadmap: `auth-service`, JWT + BCrypt, 4 role) |
| Frontend | Blade (Admin, Kanban pha chế, in bill) + mobile 13 màn hình | Chưa có (roadmap: React Vite) |
| Nghiệp vụ | Option groups, giỏ hàng, voucher, loyalty 3 hạng, VietQR, hoàn tiền, scheduler | Đơn đơn giản (user + món + số lượng + note), phiếu bếp từ RabbitMQ |
| Docker | `php:8.5-apache` + MySQL + `schedule:work` | 10 container, `coffee-net`, healthcheck |

## B1. Bản đồ ánh xạ phân hệ

| `laptrinhungdung` | → `ltw3` |
|---|---|
| Products, Categories, OptionGroups, Options, ảnh, gợi ý tạo món | `menu-service` (mở rộng) |
| Bàn, QR bàn, `regenerate-qr`, `release`, đặt bàn | `table-service` (mở rộng) |
| `PrepaidOrderService`, giỏ hàng, `order_items`, `order_item_options`, hủy, hết hạn, hoàn tiền | `order-service` (mở rộng lớn) |
| `VietQrService`, cấu hình ngân hàng, "Tôi đã chuyển khoản", xác nhận đã nhận tiền, chế độ Demo tự duyệt | **`payment-service` (mới, :8086)** |
| `LoyaltyService`, hạng, `point_transactions`, Vouchers, ví voucher, voucher sinh nhật, `settings` | **`loyalty-service` (mới, :8087)** |
| Đăng ký/đăng nhập (khách theo SĐT, staff/admin theo email), Sanctum, khóa tài khoản, `users` | **`auth-service` (mới, :8085)**, JWT + BCrypt, role `ADMIN`, `STAFF`, `KITCHEN`, `CUSTOMER` |
| `customers` (họ tên, SĐT, ngày sinh, khóa, xóa mềm) | `user-service` (mở rộng) |
| Kanban pha chế, in bill, tem ly | `kitchen-service` (mở rộng) + trang React |
| Blade Admin `/project/*` | React khu Admin, **giữ đường dẫn `/project/*`** |
| Mobile app 13 màn hình (trừ `ServerConfigScreen`) | React khu Khách (mobile-first), đường dẫn `/c/*` |
| Scheduler `schedule:work` | `@Scheduled` trong `order-service` và `loyalty-service` |
| Polling `/project/barista/feed` | `kitchen-service` có **cả** SSE `/kitchen/stream` **và** `/kitchen/feed` (polling dự phòng) |
| `ServerConfigScreen` (Dynamic-IP) | **Bỏ**: web đi qua Gateway cố định |

## B2. Bố cục service sau điều chỉnh

| Service | Cổng | DB | Ghi chú |
|---|---|---|---|
| discovery-server, config-server, api-gateway | 8761 / 8888 / 8080 | không | giữ nguyên, thêm route và JWT filter |
| menu-service | 8081 | `menu_db` | + option groups, xóa mềm, upload ảnh, suggestions, cache Redis |
| order-service | 8082 | `order_db` | + trả trước, voucher, snapshot tùy chọn, hoàn tiền, scheduler hết hạn |
| user-service | 8083 | `user_db` | hồ sơ khách |
| kitchen-service | 8084 | `kitchen_db` | Kanban, SSE, dữ liệu in |
| auth-service | 8085 | `auth_db` | **mới** |
| payment-service | 8086 | `payment_db` | **mới** |
| loyalty-service | 8087 | `loyalty_db` | **mới** |
| table-service | 8092 | `table_db` | + QR token, đặt bàn |
| frontend (nginx) | 5173 (dev) / 80 (docker) | không | **mới**, React + Vite |
| redis | 6379 | không | **mới**: cache menu, blacklist JWT, rate limiter |

Cổng 8085–8087 là đề xuất; nếu `00-quyet-dinh.md` hoặc `sql/*.sql` đã chốt cổng khác thì theo đó.

## B3. Mô hình dữ liệu đích

**`menu_db`**: `categories(id, name, sort_order, deleted_at, active_key)`; `products(id, category_id, name, description, price, image_path, available, deleted_at, active_key)`; `option_groups(id, product_id, name, type single|multi, required, min_select, max_select, sort_order)`; `options(id, option_group_id, name, extra_price, is_default, available, sort_order)`. Giữ nguyên `available` của `products` (kịch bản `409`).

**`order_db`**: `orders(id, user_id, customer_name, table_id?, table_session_id?, client_request_id?, service_type DINE_IN|TAKEAWAY, subtotal, discount_amount, points_redeemed, total_amount, voucher_code?, customer_voucher_id?, payment_method VIETQR|CASH|VOUCHER, payment_status UNPAID|PAID|REFUNDED, status UNPAID|PENDING|PREPARING|SERVED|CANCELLED, transfer_claimed_at?, expires_at, paid_at?, refunded_at?, note, created_at)`; `order_items(id, order_id, product_id, product_name, unit_price, options_total, quantity, line_total, note, is_free_item)`; `order_item_options(id, order_item_id, group_name, option_name, extra_price)`; `processed_events` nếu order-service tiêu thụ sự kiện.

**`payment_db`**: `payments(id, order_id UNIQUE, method, status, amount, transfer_content, qr_payload_or_url, claimed_at?, confirmed_by?, confirmed_at?, refunded_at?)`; `bank_settings(bank_code, account_no, account_name, qr_template, demo_auto_approve)`; `processed_events`.

**`loyalty_db`**: `loyalty_accounts(customer_id PK, points_balance, lifetime_points, tier)`; `point_transactions(id, customer_id, type earn|redeem|refund|admin_adjust|expire, points, balance_after, order_id?, note, created_by?, created_at)`; `vouchers(id, code, name, type fixed|percent|free_item, value, max_discount?, min_order, free_product_id?, points_cost, active, deleted_at, active_key)`; `customer_vouchers(id, customer_id, voucher_id, status AVAILABLE|RESERVED|USED|EXPIRED, order_id?, source REDEEM|BIRTHDAY, expires_at?)`; `settings(key, value)`; `processed_events`.

**`user_db`**: `customers(id, name, phone, birthday, status ACTIVE|LOCKED, deleted_at, active_key)`; UNIQUE(`phone`, `active_key`).

**`auth_db`** (tái sử dụng `sql/auth_db.sql`): tài khoản đăng nhập cho staff/admin (email) và khách (SĐT), `password_hash` (BCrypt), `role`, `locked`; bảng refresh/blacklist nếu cần.

**`table_db`**: giữ `tables`, `table_sessions`; thêm `qr_token` (thay hoặc đổi tên `qr_secret`, hỗ trợ tái tạo), `occupied_at`, `status EMPTY|OCCUPIED|RESERVED`; `reservations(id, table_id, customer_name, phone, reserved_at, party_size, status, note)`.

**`kitchen_db`**: giữ `kitchen_tickets`, `kitchen_ticket_items`, `processed_events`; thêm `service_type`, `table_code`, `transfer_claimed`, `payment_status`, và `kitchen_ticket_item_options` (snapshot để in bill và tem).

**Xóa mềm (SoftDeletes + `active_key`)**: áp dụng cho Product, Category, Voucher, Customer. Cột `deleted_at` + cột sinh `active_key` (`CASE WHEN deleted_at IS NULL THEN 1 END`, `GENERATED ALWAYS AS ... STORED`) và chỉ mục `UNIQUE(<cột nghiệp vụ>, active_key)`, để sau khi xóa mềm vẫn tạo lại được cùng tên, mã hoặc SĐT. Phía JPA dùng `@SQLDelete` + `@SQLRestriction("deleted_at IS NULL")`, kèm repository method đọc cả bản đã xóa (tương đương `withTrashed()`) để đơn cũ vẫn hiển thị món, voucher, khách đã xóa. Chặn xóa vĩnh viễn khi còn dữ liệu tham chiếu. Nếu cột sinh không chạy trên H2, tách migration theo profile hoặc kiểm tra trùng ở tầng service cho profile `local`.

## B4. Sự kiện RabbitMQ (exchange `coffee.events`, topic, durable)

Mọi event mang `eventId`, `occurredAt`; consumer ghi `processed_events`.

| Routing key | Phát bởi | Tiêu thụ bởi → hành động |
|---|---|---|
| `order.created` (**giữ**) | order-service | kitchen → tạo phiếu `WAITING_PAYMENT`; payment → tạo bản ghi thanh toán và sinh VietQR |
| `payment.transfer_claimed` | payment-service | kitchen → gắn nhãn "Khách báo đã CK" (và âm báo) |
| `payment.completed` | payment-service | order → `PENDING`, `payment_status=PAID`; kitchen → `PENDING`; loyalty → cộng điểm (`earn`) |
| `payment.failed` | payment-service | order → `CANCELLED` |
| `order.status_changed` | order-service | kitchen và frontend (SSE) đồng bộ `PREPARING` / `SERVED` |
| `order.cancelled` | order-service (khách hủy hoặc hết hạn) | loyalty → nhả voucher `RESERVED`→`AVAILABLE`; kitchen → `CANCELLED`; payment → đóng |
| `payment.refunded` | payment-service | order → `REFUNDED`; loyalty → thu hồi điểm đã cộng (không âm) và trả voucher vào ví |

Chọn **Saga choreography**. Kịch bản Lab 3 (tắt `kitchen-service`, đặt đơn vẫn `201`, bật lại thì phiếu tự xuất hiện) **vẫn phải đúng** nhờ giữ `order.created`.

## B5. Máy trạng thái đơn hàng

```
UNPAID ──(payment.completed: nhân viên bấm "Đã nhận tiền" / Demo tự duyệt / tiền mặt thu tại quầy)──► PENDING
PENDING ──(Bắt đầu pha chế)──► PREPARING ──(Đã lên món)──► SERVED
UNPAID ──(khách hủy / quá hạn)──► CANCELLED
PENDING|PREPARING|SERVED + PAID ──(hoàn tiền nội bộ)──► payment_status = REFUNDED
```

- Bố cục màn Barista (theo code gốc `barista/index.blade.php` — L5): **Kanban 3 cột** (**1. Chờ thu tiền (VietQR / Tiền mặt)** → **2. Chờ pha chế (Đã thu tiền)** → **3. Đang pha chế**); các đơn đã lên món (`SERVED`) hiển thị ở bảng phía dưới **Đơn vừa lên món hôm nay (10 đơn gần nhất)** kèm thao tác in ấn / hoàn tiền.
- Hạn thanh toán: **VietQR 10 phút, tiền mặt tại quầy 60 phút** (cấu hình qua `config-server`).
- Khách bấm "Tôi đã chuyển khoản": đặt `transfer_claimed_at`, **không** đổi sang `PAID`; chỉ nhân viên xác nhận mới chuyển `PENDING`.
- Phiếu bếp cũ dùng `NEW/CONFIRMED/PREPARING/READY/CANCELLED`. Map: `NEW`/`CONFIRMED` → `PENDING`, `READY` → `SERVED`. Có thể tạm chấp nhận giá trị cũ ở `PUT /kitchen/tickets/{id}/status` để không vỡ Postman, rồi cập nhật collection.

## B6. Nghiệp vụ cốt lõi phải giữ đúng hành vi

**Loyalty (`loyalty-service`)**: cấu hình trong bảng `settings` (mặc định): `10.000đ = 1 điểm`, `1 điểm = 1.000đ`, tối đa giảm `50%` tổng hóa đơn khi dùng điểm tại quầy. Ba hạng xét theo `lifetime_points`: **Đồng** từ 0, hệ số **x1.0**; **Bạc** từ 100, **x1.2**; **Vàng** từ 300, **x1.5**. Công thức làm tròn: lấy từ `LoyaltyService`. Loại giao dịch điểm: `earn`, `redeem`, `refund`, `admin_adjust`, `expire`.

**Voucher** (3 loại):
- `fixed`: giảm tiền cố định (ví dụ giảm 15.000đ cho đơn từ 40.000đ).
- `percent`: giảm % có trần `max_discount` (ví dụ 25%, tối đa 30.000đ, đơn từ 60.000đ).
- `free_item`: tặng một món cụ thể. Giỏ chưa có món đó thì tự thêm một ly tặng 0đ. Nếu khách chọn nâng Size/Topping thì trừ giá gốc của món, khách chỉ trả phần phụ phí. Đọc `PrepaidOrderService` để lấy đúng các trường hợp biên.
- Điểm đổi voucher và đơn tối thiểu cấu hình theo từng voucher; bật/tắt một chạm.
- Voucher đang dùng cho đơn chưa thanh toán ở trạng thái `RESERVED`; đơn hết hạn hoặc bị hủy thì nhả lại.

**Tạo đơn (`POST /api/customer/orders`)**: order-service lấy giá gốc và phụ phí từng lựa chọn từ menu-service (Feign), kiểm tra `min_select` / `max_select` của từng nhóm, kiểm tra `available` của món và lựa chọn, gọi loyalty-service để kiểm tra và giữ voucher, rồi tự tính `subtotal`, `discount_amount`, `total_amount`. Gộp dòng khi trùng **món + bộ tùy chọn + ghi chú**. Lỗi: `400` (dữ liệu sai), `409` (món hết), `503` (service phụ thuộc ngừng hoặc quá timeout), như quy ước Lab 2.

**Hoàn tiền**: ghi bút toán nội bộ `payment_status = REFUNDED`, thu hồi điểm đã cộng (không để số dư âm) và trả lại voucher.

**Scheduler**:
- `orders:expire-unpaid` → `@Scheduled(cron = "0 * * * * *")` trong order-service: hủy đơn `UNPAID` quá hạn, phát `order.cancelled`.
- `loyalty:grant-birthday-vouchers` → `@Scheduled(cron = "0 0 7 * * *", zone = "Asia/Ho_Chi_Minh")` trong loyalty-service: tặng voucher sinh nhật (`FREE_CFSD`, hiệu lực 14 ngày), tối đa một lần mỗi năm cho mỗi khách. Ngày sinh lấy từ user-service (Feign hoặc bản sao qua sự kiện).
- Chạy một instance thì chưa cần ShedLock, nhưng job phải **idempotent**.

## B7. Họ API đích

Giữ nguyên các route hiện có (`/products`, `/orders`, `/users`, `/kitchen/**`, `/tables/**`, `/config/**`). Bổ sung qua Gateway `:8080` (tên cuối cùng chốt trong `docs/thiet-ke/03-api.md`):

- **Công khai:** `GET /api/ping`
- **Khách `/api/customer/*`:**
  - Xác thực: `register`, `login`, `logout`, `GET/PUT profile`.
  - Thực đơn và bàn: `tables/verify-qr`, `categories`, `products`, `products/{id}` (kèm nhóm tùy chọn).
  - Ưu đãi: `vouchers`, `vouchers/{id}/redeem`, `my-vouchers`, `point-transactions`.
  - Đơn hàng: `GET/POST orders`, `orders/{id}`, `orders/{id}/confirm-transfer`, `orders/{id}/cancel`.
- **Nội bộ (JWT, role `ADMIN`/`STAFF`) `/api/admin/*`:**
  - Quản lý: `products`, `categories`, `option-groups`, `options`, `suggestions` (+ tạo món trong một transaction), `vouchers`, `bank-settings`, `customers` (+ `points`, điều chỉnh điểm thủ công có ghi chú, cấu hình hạng), `users` (+ `toggle-lock`), `orders`, `dashboard`.
  - Vận hành: `tables` (+ `release`, `regenerate-qr`), `reservations`.
  - Pha chế: `barista/feed`, thao tác `confirm-payment`, `start`, `serve`, `cancel`, `refund`.
- **Phân quyền:** `ADMIN` toàn quyền. `STAFF` chỉ vào Barista, bàn, đơn. Khu Admin còn lại chỉ `ADMIN`. `CUSTOMER` chỉ gọi `/api/customer/*` và chỉ thấy đơn, ví, điểm của chính mình (lấy `customerId` từ JWT, không lấy từ body).

## B8. Frontend React (Vite) tại `coffee-qr-order/frontend/`

```
frontend/src/
├── app/            # router, layout, guard theo role
├── services/       # api client (axios), interceptor 401/403, SSE hook
├── context/        # Auth, Cart, Theme (sáng/tối)
├── customer/       # /c/*   (mobile-first, 12 màn hình: 13 màn hình mobile trừ ServerConfig)
├── barista/        # /project/barista, /project/tables, in bill / tem
├── admin/          # /project/dashboard, products, categories, vouchers, ...
└── utils/          # format VND, xử lý lỗi API, print CSS
```

**Khu Khách `/c/*`** (tái hiện 12/13 màn hình mobile, bỏ `ServerConfigScreen`): Đăng nhập, Đăng ký (nút điền nhanh tài khoản test ở dev), Trang chủ thành viên (điểm, hạng Đồng/Bạc/Vàng, thanh tiến độ lên hạng, số voucher, nút Quét QR bàn, món Best-seller), Quét QR bàn (camera qua `html5-qrcode` hoặc `@zxing/browser`, hoặc chọn bàn nhanh) và chuyển **Tại bàn / Mang đi**, Thực đơn (lọc danh mục, tìm kiếm, modal chọn món với nhóm tùy chọn động, ghi chú cho Barista, tự tính đơn giá realtime), Giỏ hàng (gộp dòng, áp voucher, chọn VietQR hoặc Tiền mặt), Thanh toán VietQR (mã QR, sao chép số tiền và nội dung, đồng hồ đếm ngược, nút "Tôi đã chuyển khoản"), Đơn của tôi / Chi tiết đơn (tiến trình 4 bước, SSE hoặc polling, hủy đơn khi chưa thanh toán), Kho voucher và đổi điểm, Lịch sử điểm, Hồ sơ (họ tên, ngày sinh, chế độ sáng/tối).

**Khu Pha chế `/project/barista`**: Kanban 3 cột theo code gốc (**1. Chờ thu tiền (VietQR / Tiền mặt)** → **2. Chờ pha chế (Đã thu tiền)** → **3. Đang pha chế**) kèm bảng phía dưới **Đơn vừa lên món hôm nay (10 đơn gần nhất)**, âm báo khi có đơn mới hoặc khi khách báo đã CK (nhãn cam "Khách báo đã CK"), nút một chạm: *Đã nhận tiền*, *Bắt đầu pha chế*, *Đã lên món*, *Hủy đơn*, *Hoàn tiền*. In: `/project/orders/:id/print` (**khổ 80mm**: tên món, bộ tùy chọn kèm phụ phí, ghi chú in đậm, giảm giá voucher, thanh toán) và `/project/orders/:id/labels` (**tem 50x30mm**, một tem mỗi ly). Dùng CSS `@page { size: 80mm auto; margin: 0 }` và `@page { size: 50mm 30mm; margin: 0 }`, kèm `window.print()`. `/project/tables`: sơ đồ bàn, xem đơn đang gọi & thời gian chờ trong phiên hiện tại (`B13.2`), in QR từng bàn (`/qr-print`) và tất cả bàn (`/qr-print-all`), tái tạo QR, trả bàn, đặt bàn. Khu vận hành bổ sung thực đơn công khai `/menu` in A4 (`B13.1`, chỉ Frontend Phase 8b) và POS bán tại quầy tối thiểu `/project/pos` (`B13.3`).

**Khu Admin `/project/*`**: Dashboard (doanh thu, số đơn, số khách, top món bán chạy), Sản phẩm (CRUD, upload ảnh, gạt Còn/Hết hàng, nhóm tùy chọn và lựa chọn con ngay trang Sửa món, gợi ý tạo món thông minh), Danh mục, Voucher, Cấu hình ngân hàng VietQR (**Live Preview QR** + công tắc Chế độ Demo tự động duyệt), Khách hàng (thêm/sửa/khóa, sổ cái điểm, điều chỉnh điểm, cấu hình hạng), Nhân sự (admin/staff, khóa/mở), Lịch sử đơn, Thùng rác (khôi phục / xóa vĩnh viễn cho Sản phẩm, Danh mục, Voucher, Khách hàng).

**Upload ảnh (menu-service)**: chỉ nhận `JPEG`, `JPG`, `PNG`, `WEBP`, tối đa **2MB**; kiểm tra nội dung thật (`ImageIO` hoặc magic bytes, không tin đuôi file); **chặn tuyệt đối `.svg`**. Lưu vào volume `menu_images`, phục vụ qua Gateway.

## B9. Dữ liệu mẫu (seed idempotent bằng `CommandLineRunner`, chỉ chạy khi bảng còn trống)

- **Danh mục (4):** Cà phê, Trà trái cây, Sinh tố, Bánh ngọt. **15 món** kèm ảnh JPEG 600x600 (chép từ `laptrinhungdung/backend-admin/database/seed-images/products/`, kèm `nguon-anh.md`). Món cũ `id=1..4` giữ nguyên (gán vào danh mục phù hợp), món mới thêm từ `id=5`.
- **Nhóm tùy chọn theo loại món:**
  - Cà phê: Size, Mức đường, Mức đá, Topping (Kem cheese, Trân châu đen, Thạch cà phê, Thêm 1 shot Espresso).
  - Trà trái cây: Size, Mức đường, Mức đá, Topping (Thạch trái cây, Trân châu trắng, Kem cheese, Trái cây tươi thêm).
  - Sinh tố: Size, Độ ngọt (Ngọt vừa, Ít ngọt 70%, Ít ngọt 50%, Không thêm đường), Topping (Sữa đặc thêm, Dừa khô giòn, Kem tươi, Thạch trái cây). **Không có Mức đá.**
  - Bánh ngọt: không có nhóm tùy chọn.
  - Giá phụ phí từng Size và Topping: lấy từ `ProductOptionSeeder`.
- **Voucher (4):** `GIAM15K` (fixed, giảm 15.000đ, đơn từ 40.000đ, 15 điểm); `GIAM25PT` (percent, 25% tối đa 30.000đ, đơn từ 60.000đ, 25 điểm); `FREE_CFSD` (free_item, 1 Cà phê sữa đá, 40 điểm); `FREE_TDCS` (free_item, 1 Trà đào cam sả, 50 điểm).
- **Tài khoản chỉ cho môi trường dev** (lấy từ README `laptrinhungdung`, băm BCrypt khi seed; không dùng ở production):
  - Admin `admin@coffee.test` / `Admin@123`; Staff `staff1@coffee.test` và `staff2@coffee.test` / `Staff@123`.
  - Khách: **`user id=1` (Trần Đinh Huy Hoàng) gán SĐT `0912345678`, hạng Bạc, 120 điểm**; **`user id=2` (Dương Hoàng Sơn) gán SĐT `0901234567`, hạng Đồng, 50 điểm**; mật khẩu `123456`. Nhờ vậy `GET /users/1`, `/users/2` của Postman cũ vẫn đúng.
- **Settings loyalty và ngân hàng VietQR mặc định** (tỷ lệ điểm, ngưỡng hạng, hệ số, `demo_auto_approve=true` ở dev).
- **Bàn:** giữ `B01..B03` + phiên `ACTIVE` ở `B01`, gắn `qr_token`.
- **Gợi ý tạo món (`MenuSuggestionSeeder`)** chuyển sang dữ liệu khởi tạo của menu-service.

## B10. Hạ tầng Docker

- `compose.yaml`: thêm `redis`, `auth-service`, `payment-service`, `loyalty-service`, `frontend` (nginx phục vụ bản build React và proxy `/api` về Gateway). Tổng **15 container** trên `coffee-net`. Mỗi service mới có `Dockerfile` (`eclipse-temurin:21-jre-alpine`), `healthcheck` `/actuator/health`, `depends_on: condition: service_healthy`.
- `docker/postgres/init-databases.sql`: thêm `auth_db`, `payment_db`, `loyalty_db` (5 DB → 8 DB). Volume mới `menu_images`.
- `.env.example`: thêm `JWT_SECRET`, `REDIS_*`, hạn đơn (`ORDER_EXPIRE_VIETQR_MINUTES=10`, `ORDER_EXPIRE_CASH_MINUTES=60`), thông tin ngân hàng demo. `.env` vẫn trong `.gitignore`.
- Không dùng `docker compose down -v` khi test (mất `pg_data`).

## B11. Kiểm thử bắt buộc

- Port các **hành vi** trong `laptrinhungdung/backend-admin/tests/` sang JUnit 5 + Mockito / Spring Boot Test (H2). Code gốc thực tế có **17 file / 79 test methods** (README gốc ghi cũ 63 test / 1456 assertion). Trừ 7 test không triển khai ở backend:
  - **5 test** trong `PublicCounterMenuTest` (vì `L-F2` `/menu` chỉ làm ở Frontend Phase 8b dùng `GET /products`);
  - **2 test** trong `CoffeePosApiTest` (route `fitlife` cũ đã xóa của Laravel và luồng POS v1 mở bàn rỗng / chuyển bàn trong `OrderService` bị bỏ, thay bằng POS `createCounterPosOrder` ở `B13.3`).
- Còn lại **72 test hành vi thực tế** (trong đó 4 test `WebUiSmokeTest` của Blade SSR chuyển sang test phân quyền JWT `401/403` cho các route `/api/admin/*`) cần phủ tương đương: loyalty, đặt đơn trả trước, voucher 3 loại, snapshot giá, hoàn tiền, hết hạn đơn, xóa mềm + `active_key`, upload ảnh, gợi ý tạo món, đơn phiên bàn (`B13.2`), POS tối thiểu & đổi điểm bù trừ (`B13.3`), phân quyền.
- Test tích hợp cho luồng sự kiện (`order.created` → `payment.completed` → cộng điểm), có kiểm tra idempotent khi gửi trùng `eventId`.
- Chạy: `mvn clean verify` ở `coffee-qr-order/`; `npm run lint && npm run build` ở `frontend/`.

## B12. Kịch bản demo nghiệm thu (phải chạy được trọn vẹn khi xong)

1. `docker compose up -d --build` → tất cả `healthy`.
2. Khách `0912345678` đăng nhập → Trang chủ hiện hạng **Bạc**, **120 điểm**.
3. Quét QR bàn B01 (hoặc chọn bàn) → chọn "Cà phê sữa đá" Size L + Kem cheese, mức đường/đá, ghi chú → thêm giỏ.
4. Đổi 40 điểm lấy `FREE_CFSD` → áp vào giỏ → kiểm tra giá, ly tặng 0đ và phụ phí khi nâng Size/Topping.
5. Chọn VietQR → mã QR hiện đúng số tiền và nội dung `COFFEE HD...`, đồng hồ đếm ngược 10 phút → bấm "Tôi đã chuyển khoản".
6. Màn hình Barista (`staff1@coffee.test`) có âm báo và nhãn cam "Khách báo đã CK" → bấm *Đã nhận tiền* → đơn sang "Chờ pha chế", điểm của khách tăng đúng hệ số hạng Bạc (x1.2).
7. *Bắt đầu pha chế* → *Đã lên món*; khách thấy tiến trình 4 bước cập nhật tự động.
8. In bill 80mm và tem 50x30mm đúng tùy chọn và ghi chú.
9. Hoàn tiền nội bộ → điểm được thu hồi (không âm), voucher trả về ví.
10. Admin (`admin@coffee.test`) xóa mềm một món, tạo lại món cùng tên thành công; hóa đơn cũ vẫn hiển thị tên món đã xóa.
11. Để một đơn VietQR quá 10 phút → tự hủy, voucher được nhả.
12. Tắt `kitchen-service`, đặt đơn vẫn `201`, bật lại thì phiếu bếp xuất hiện (giữ kịch bản Lab 3).

## B13. Tính năng bổ sung từ code gốc `laptrinhungdung` (thứ tự `L-F2` → `L-F3` → `L-F1`)

### B13.1. `L-F2` — Thực đơn công khai tại quầy `/menu` & In A4 (chỉ Frontend — Phase 8b)
- Không tạo thêm controller/API backend mới; dùng trực tiếp `GET /products` qua Gateway.
- Trang công khai `/menu` (React): ẩn danh mục rỗng/đã xóa mềm, gộp khung tùy chọn dùng chung khi các món cùng danh mục khớp tên + phụ phí và tách riêng phần khác biệt dưới từng món; hỗ trợ **In A4 / Xuất PDF** (`@page { size: A4; margin: 12mm }`, `window.print()`).

### B13.2. `L-F3` — Xem đơn đang gọi & thời gian chờ trong phiên hiện tại trên thẻ bàn (Phase 3 + Phase 5 + Phase 8b)
- `table-service` (`table_db`): giữ cột `occupied_at` trên bảng bàn (đặt mốc thời gian khi mở/có khách và xóa về `NULL` khi trả bàn).
- `order-service` (`order_db`): thêm cột `table_session_id` trên bảng `orders` cho đơn `DINE_IN` và API đọc danh sách đơn theo `table_session_id`.
- **Không join chéo DB:** dữ liệu bàn (`occupied_at`, `activeSessionId`) lấy từ `table-service`, danh sách đơn đang gọi và món/tùy chọn trong phiên lấy từ `order-service` (qua Feign hoặc Frontend gọi qua Gateway) để hiển thị số món đang chờ, thời gian chờ trên thẻ bàn và modal chi tiết tại `/project/tables`.

### B13.3. `L-F1` — POS bán hàng tại quầy `/project/pos` bản tối thiểu (cuối Phase 5 + Frontend Phase 8b/8c)
- Thực hiện **cuối Phase 5** (backend `order-service` + `loyalty-service`) và giao diện `/project/pos` ở Phase 8b/8c, bám `PrepaidOrderService::createCounterPosOrder` gốc:
  - Chọn món + nhóm tùy chọn, `DINE_IN` (chọn bàn, gắn `table_session_id`) hoặc `TAKEAWAY`, tìm khách thành viên theo SĐT (không lộ số lượng voucher).
  - Hỗ trợ `client_request_id` chống gửi đúp (khóa + idempotent theo `(staffId, clientRequestId)`; gửi lặp trả lại đúng đơn đã tạo).
  - Thu **Tiền mặt** (nhập `amount_received`, tính tiền thừa, xác nhận `PAID` ngay) hoặc **VietQR** (hạn 10 phút), server tự tính giá + snapshot bất biến.
  - Hỗ trợ **đổi điểm trực tiếp tại quầy tối đa 50%** tổng tiền món (`1 điểm = 1.000đ`, `maxDiscount = floor(subtotal * 50 / 100)`, `maxPoints = min(pointsBalance, floor(maxDiscount / 1000))`).
  - **Thiết kế đổi điểm kiểu bù trừ (compensating action):**
    1. Trước khi lưu đơn, `order-service` gọi Feign sang `loyalty-service` **trừ điểm trước** (`type = redeem`, `@Lock(PESSIMISTIC_WRITE)`, idempotent theo `client_request_id`).
    2. Trừ điểm thành công mới lưu đơn (và xác nhận thanh toán).
    3. Nếu lưu đơn hoặc xác nhận thanh toán gặp lỗi, `order-service` gọi bước **bù trừ hoàn điểm** sang `loyalty-service` để hoàn đúng số điểm vừa trừ, bảo đảm sổ cái `point_transactions` và số dư không âm, không lệch.

## Điểm chưa rõ: tự quyết theo mặc định, không dừng làm việc

- Chính sách làm tròn điểm và thứ tự áp voucher/điểm → theo `LoyaltyService` / `PrepaidOrderService`.
- Gateway hoặc thư viện hiện tại không hỗ trợ SSE ổn định → dùng polling `/kitchen/feed` mỗi 3–5 giây và ghi vào `nhat-ky.md`.
- Chức năng có trong README gốc mà không có trong code gốc → không tự bịa: bỏ qua, ghi vào "Điểm lệch".
- Cần chọn giữa "giữ tương thích Postman cũ" và "đúng hệ thống gốc" → ưu tiên tương thích, bổ sung route mới thay vì xóa route cũ.
