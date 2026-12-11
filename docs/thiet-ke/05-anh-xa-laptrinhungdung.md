# 05 – Khảo sát & Ánh xạ Nghiệp vụ từ `laptrinhungdung` sang Kiến trúc Microservice `ltw3`

> **Phạm vi tài liệu (Phase 0 – `ltw3-phase-0-khao-sat`):** Tổng hợp kết quả khảo sát chỉ đọc mã nguồn thực tế của `../laptrinhungdung/` đối chiếu với `ltw3/coffee-qr-order/` và `docs/thiet-ke/06-dac-ta-dich.md` (B1–B12); lập bảng ánh xạ kiến trúc 8 database – 15 container, công thức nghiệp vụ, API, giao diện, danh mục kiểm thử và ghi nhận toàn bộ **điểm lệch** trước khi viết code ở Phase 1–9.

---

## 1. Ánh xạ Tổng thể Kiến trúc & Ranh giới 8 Microservice (Database-per-Service)

Nguyên tắc xuyên suốt (`AGENTS.md`):
- Giữ kiến trúc Microservice của `ltw3` (Java 21, Spring Boot 3.5.0, Spring Cloud 2025.0.0, Eureka `:8761`, Config Server `:8888`, API Gateway `:8080`, RabbitMQ `coffee.events`, PostgreSQL 16 + Redis), **tái sử dụng thiết kế sẵn có trong `coffee-qr-order/sql/*.sql`** và `06-dac-ta-dich.md`.
- Giữ nguyên cổng và hợp đồng API hiện hành của Lab 1–4 (`menu:8081`, `order:8082`, `user:8083`, `kitchen:8084`, `table:8092`) để 8 kịch bản Postman Lab 1–4 luôn đạt; bổ sung 3 service mới đúng theo `06-dac-ta-dich.md` B2: **`auth-service:8085`**, **`payment-service:8086`**, **`loyalty-service:8087`**, cùng `redis:6379` và `frontend` (tổng **15 container**).

| Thành phần tại `laptrinhungdung` (Monolith MySQL) | Service đích tại `ltw3` | Cổng | Database sở hữu | Các bảng thuộc sở hữu (không FK chéo DB) |
|---|---|---|---|---|
| `users` (admin/staff), Sanctum login/logout cho nhân sự và khách, khóa tài khoản | **`auth-service`** *(mới, bám `sql/auth_db.sql`)* | `8085` | `auth_db` + Redis | `users` (`ADMIN`, `STAFF`, `KITCHEN`, `CUSTOMER`), `token_version`; cấp JWT cho mọi role; hỗ trợ `/internal/auth/guest-token`; Redis lưu blacklist JWT khi đăng xuất/khóa |
| `customers` (hồ sơ khách: họ tên, SĐT, ngày sinh, khóa, xóa mềm) | **`user-service`** *(mở rộng)* | `8083` | `user_db` | Bảng `customers` (giữ tương thích API `/users`, `/users/{id}`, giữ `id=1,2` của Lab 1–4), hỗ trợ xóa mềm `deleted_at` + `active_key` |
| `LoyaltyService`, hạng thành viên, `point_transactions`, `vouchers`, `customer_vouchers`, `loyalty:grant-birthday-vouchers`, `settings` (nhóm loyalty) | **`loyalty-service`** *(mới)* | `8087` | `loyalty_db` | `loyalty_accounts`, `point_transactions` (khóa bi quan `@Lock(PESSIMISTIC_WRITE)`), `vouchers` (xóa mềm + `active_key`), `customer_vouchers`, `settings`, `processed_events` |
| `categories`, `products`, `product_option_groups`, `product_options`, `suggestion_*`, ảnh sản phẩm | **`menu-service`** *(mở rộng, bám `sql/menu_db.sql`)* | `8081` *(scale được)* | `menu_db` + Redis | `categories`, `products` (giữ `id=1..4` với `id=4` `available=false`; thêm từ `id>=5`), `option_groups`, `options`, `suggestion_dishes`, `suggestion_toppings`, `suggestion_sizes`; volume `menu_images` |
| `dining_tables`, `qr_token`, `regenerate-qr`, `release`, `reservations` | **`table-service`** *(mở rộng, bám `sql/table_db.sql`)* | `8092` | `table_db` | `dining_tables` (giữ `B01..B03` + phiên `ACTIVE` ở `B01`), `table_sessions`, `reservations`, `processed_events` |
| `PrepaidOrderService`, giỏ hàng, `orders`, `order_items`, `order_item_options`, `orders:expire-unpaid` | **`order-service`** *(mở rộng lớn, bám `sql/order_db.sql`)* | `8082` | `order_db` + Redis | `orders`, `order_items`, `order_item_options` (snapshot `group_name, option_name, extra_price`), `processed_events`; Redis lưu giỏ/idempotency |
| `payments`, `invoices`, `bank_settings`, `VietQrService`, `confirm-transfer`, hoàn tiền | **`payment-service`** *(mới, bám `sql/payment_db.sql`)* | `8086` | `payment_db` | `payments`, `invoices`, `bank_settings`, `processed_events` |
| Kanban pha chế, in bill 80mm, tem ly 50x30mm, feed/stream | **`kitchen-service`** *(mở rộng, bám `sql/kitchen_db.sql`)* | `8084` | `kitchen_db` | `kitchen_tickets`, `kitchen_ticket_items`, `kitchen_ticket_item_options` (snapshot), `processed_events` |
| Blade (`/project/*`, in ấn) + `mobile-app` (12/13 màn hình) | **`coffee-qr-frontend`** *(React + Vite + Nginx)* | `5173` / `3000` | — | Chỉ gọi qua API Gateway `:8080` |

---

## 2. Khảo sát Chi tiết Schema (`migrations/` & `Models/`) và Tương thích PostgreSQL 16 + H2

### 2.1. Ánh xạ các bảng từ `laptrinhungdung` sang 8 Database của `ltw3`

| Bảng gốc (`laptrinhungdung`) | Cột chính & Ràng buộc ở Laravel | Database đích tại `ltw3` (`BIGINT` cho tiền VND) | Ghi chú ranh giới & tương thích |
|---|---|---|---|
| `users` | `id, name, email UNIQUE, password, role('admin'\|'staff'), status('active'\|'locked')` | `auth_db.users` | Mở rộng thêm `CUSTOMER` và `KITCHEN` từ `sql/auth_db.sql`; lưu `customer_id` (nullable, không FK) khi là khách |
| `customers` | `id, name, phone(15), birthday, birthday_voucher_year, password, points, lifetime_points, status, deleted_at, active_key` | Tách làm 2 dịch vụ: hồ sơ ở `user_db.customers`; tài khoản đăng nhập ở `auth_db.users`; số dư/hạng/sinh nhật ở `loyalty_db.loyalty_accounts` | Giữ `GET /users`, `/users/1`, `/users/2` tại `user-service`; `UNIQUE(phone, active_key)` trong `user_db` |
| `point_transactions` | `id, customer_id, type('earn'\|'redeem'\|'refund'\|'admin_adjust'\|'expire'), points(signed), balance_after, order_id?, voucher_id?, created_by?, note, created_at` | `loyalty_db.point_transactions` | `order_id`, `created_by` là ID tham chiếu logic liên service |
| `vouchers` | `id, code(50), name(150), type('fixed'\|'percent'\|'free_item'), discount_value, max_discount?, free_product_id?, points_required, min_order_amount, starts_at?, expires_at?, valid_days?, usage_limit_total?, per_customer_limit?, is_active, deleted_at, active_key` | `loyalty_db.vouchers` | `UNIQUE(code, active_key)`; `free_product_id` kiểm tra qua OpenFeign sang `menu-service` |
| `customer_vouchers` | `id, customer_id, voucher_id, status('unused'\|'used'\|'expired'), redeemed_at, expires_at?, used_at?, order_id?` | `loyalty_db.customer_vouchers` | Bổ sung trạng thái `RESERVED` khi gắn với đơn `UNPAID` đang chờ thanh toán (`B3/B6`) |
| `categories` | `id, name(100), description?, deleted_at, active_key` | `menu_db.categories` | Giữ `sort_order, active` của `sql/menu_db.sql` + thêm `deleted_at, active_key`, `UNIQUE(name, active_key)` |
| `products` | `id, category_id, name(150), description?, price(uint), status('available'\|'out_of_stock'), image_path?, deleted_at, active_key` | `menu_db.products` | Giữ `available BOOLEAN` của Lab 1–4 + `deleted_at, active_key`, `UNIQUE(name, active_key)` |
| `product_option_groups` | `id, product_id, name(100), type('single'\|'multiple'), is_required, min_select, max_select, sort_order, is_active` | `menu_db.option_groups` | Bám `sql/menu_db.sql` + `type, min_select, max_select, sort_order` |
| `product_options` | `id, group_id, name(100), extra_price(uint=0), is_default, is_active, sort_order` | `menu_db.options` / `option_items` | Bám `sql/menu_db.sql` + `is_default, sort_order` |
| `suggestion_dishes / toppings / sizes` | `default_sizes(json), default_toppings(json), category_tags(json), dish_keywords(json), suggested_price, size_rank, popularity_score` | `menu_db.suggestion_dishes`, `suggestion_toppings`, `suggestion_sizes` | Lưu JSON dạng `TEXT` serialize qua Jackson để chạy đồng nhất trên Postgres và H2 |
| `dining_tables` | `id, table_number UNIQUE, capacity(4), status('empty'\|'occupied'), occupied_at?, qr_token(64) UNIQUE` | `table_db.dining_tables` | Giữ `code` (`B01..B03`), `seats`, `qr_secret`/`qr_token`, mở rộng `status IN ('EMPTY','SERVING','OCCUPIED','RESERVED')`, `occupied_at`, giữ `table_sessions` |
| `reservations` | `id, customer_name, customer_phone, guest_count, table_id, reservation_time, status('confirmed'\|'cancelled'\|'completed')` | `table_db.reservations` | FK nội bộ `table_id -> dining_tables(id)` |
| `orders` | `id, order_code UNIQUE, order_type, queue_number?, user_id?, table_id?, customer_id?, customer_voucher_id?, expires_at?, estimated_ready_at?, status, payment_status, payment_method, preparation_status, total_amount, discount_amount, final_amount, points_earned, cancel_reason?, transfer_claimed_at?` | `order_db.orders` | Giữ đủ cột & alias JSON cũ (`userId, tableId, sessionId, totalAmount, status`) cho Lab 1–4, thêm snapshot tiền/trạng thái mới |
| `order_items` | `id, order_id, product_id, quantity, price, amount, note?` | `order_db.order_items` | Giữ `product_name, unit_price, options_total, quantity, line_total, note, is_free_item` |
| `order_item_options` | `id, order_item_id, option_id?, group_name?, option_name, extra_price` | `order_db.order_item_options` | Snapshot bất biến tên nhóm, tên lựa chọn, phụ phí tại thời điểm đặt |
| `refunds` | `id, order_id UNIQUE, amount, points_clawed_back, points_shortfall, reason, refunded_by, created_at` | Chia theo ranh giới DB: dữ liệu hoàn tiền ở `payment_db.payments` + `refunds`; dữ liệu thu hồi điểm (`points_clawed_back`, `points_shortfall`) ở `loyalty_db` | Chống hoàn tiền 2 lần bằng ràng buộc duy nhất `order_id` hoặc trạng thái `REFUNDED` |
| `payments` & `bank_settings` | `order_id UNIQUE, method, status, amount, amount_received, change_amount, transfer_content`; `bank_id, account_no, account_name, qr_template, auto_approve_demo` | `payment_db.payments`, `invoices`, `bank_settings` | Kế thừa nguyên `sql/payment_db.sql` (`uq_one_success_payment_per_order`, `invoices`), bổ sung `bank_settings` |
| `settings` | `key UNIQUE, value, group, description` | `loyalty_db.settings` (nhóm `loyalty`); cấu hình hạn đơn `ORDER_EXPIRE_VIETQR_MINUTES=10`, `ORDER_EXPIRE_CASH_MINUTES=60` ở `config-server`/env | Tham khảo `SettingSeeder.php` & `config/cafe.php` |

### 2.2. Giải pháp Xóa mềm (`SoftDeletes`) & `active_key` cho PostgreSQL 16 + H2 (`local`)
- Trong `laptrinhungdung` (MySQL 8), migration `2026_11_30_000004` dùng `active_key TINYINT UNSIGNED GENERATED ALWAYS AS (IF(deleted_at IS NULL, 1, NULL)) VIRTUAL` + `UNIQUE(col, active_key)`. Cú pháp `TINYINT UNSIGNED` và `IF(...)` không chạy được trên PostgreSQL 16 và H2.
- **Giải pháp tương thích cả PostgreSQL 16 và H2 (Quy tắc 11):**
  - Dùng cột vật lý chuẩn SQL `deleted_at TIMESTAMP NULL` và `active_key SMALLINT DEFAULT 1` (nullable) kèm `@UniqueConstraint(columnNames = {"<cột_nghiệp_vụ>", "active_key"})` (hoặc tách migration Postgres `GENERATED ALWAYS AS (CASE WHEN deleted_at IS NULL THEN 1 END) STORED` kết hợp kiểm tra trùng ở tầng service cho H2 profile `local`).
  - Khi bản ghi hoạt động: `deleted_at = NULL`, `active_key = 1`. Khi xóa mềm (`softDelete()`): gán `deleted_at = now`, `active_key = NULL`. Chuẩn SQL trên cả PostgreSQL và H2 cho phép nhiều cặp `(val, NULL)` tồn tại đồng thời mà vẫn chặn trùng `(val, 1)`.
  - Phía JPA gắn `@SQLDelete` và `@SQLRestriction("deleted_at IS NULL")`, đồng thời viết native/JPQL query không qua restriction (`withTrashed`) để đơn cũ, hóa đơn 80mm, tem 50x30mm vẫn đọc được bản ghi đã xóa mềm và chặn xóa vĩnh viễn khi còn tham chiếu.

---

## 3. Công thức Nghiệp vụ Chính xác (Trích từ `app/Services/` & `app/Console/`)

### 3.1. Loyalty: Hạng thành viên, Cộng điểm & Thu hồi điểm (`LoyaltyService.php`)
1. **Tham số mặc định (`settings` / `config/cafe.php`):**
   - `points_per_amount = 10000` (`10.000đ = 1 điểm gốc`).
   - `point_value = 1000` (`1 điểm = 1.000đ`), `max_redeem_percent = 50`.
   - Bảng 3 hạng theo `lifetime_points`:
     - **Đồng (`BRONZE`):** từ `0` điểm, hệ số nhân `1.0`.
     - **Bạc (`SILVER`):** từ `100` điểm, hệ số nhân `1.2`.
     - **Vàng (`GOLD`):** từ `300` điểm, hệ số nhân `1.5`.
   - Công thức tiến độ lên hạng: `progressPercent = min(100, floor(((lifetimePoints - currentTierMin) / max(1, nextTierMin - currentTierMin)) * 100))` (Vàng: `100%`, `pointsToNextTier = 0`).
2. **Công thức tích điểm khi đơn được xác nhận `PAID` (`awardPoints`):**
   - Điều kiện chống cộng trùng: chỉ chạy khi `paymentStatus == PAID`, `customerId != null`, chưa có giao dịch `EARN` cho `orderId` (`processed_events` + kiểm tra sổ cái).
   - Thực hiện 2 bước `floor` liên tiếp trên **`totalAmount` (`final_amount` — số tiền thực trả sau khi trừ voucher)**:
     $$\text{basePoints} = \left\lfloor \frac{\text{finalAmount}}{10000} \right\rfloor, \qquad \text{pointsEarned} = \left\lfloor \text{basePoints} \times \text{tierMultiplier} \right\rfloor$$
   - Nếu `basePoints <= 0` hoặc `pointsEarned <= 0` thì không cộng điểm và không ghi dòng giao dịch rỗng.
3. **Quy tắc biến động sổ cái `applyPointDelta` (`@Transactional` + `@Lock(PESSIMISTIC_WRITE)` trên `loyalty_accounts`):**
   - `nextPoints = currentPoints + signedPoints`; nếu `nextPoints < 0` → ném lỗi nghiệp vụ (`points_balance` không bao giờ âm).
   - Biến động `lifetime_points`:
     - `EARN`: `lifetimeDelta = max(0, signedPoints)`
     - `REDEEM`, `EXPIRE`: `lifetimeDelta = 0` *(đổi điểm lấy voucher không làm tụt hạng)*
     - `REFUND`: `lifetimeDelta = -earned` (`nextLifetime = max(0, currentLifetime - earned)`)
     - `ADMIN_ADJUST`: `lifetimeDelta = signedPoints` (`nextLifetime = max(0, currentLifetime + signedPoints)`); admin bắt buộc nhập ghi chú `>= 3` ký tự.
   - Mọi biến động đều ghi đúng 1 dòng `point_transactions(customer_id, type, points, balance_after, order_id, voucher_id, note, created_by, created_at)`.
4. **Công thức thu hồi điểm khi Hoàn tiền (`refundOrderPoints`):**
   - `pointsClawedBack = min(account.pointsBalance, earned)` *(nếu khách đã dùng bớt điểm trước khi hoàn tiền thì chỉ trừ về tối đa `0`)*.
   - `pointsShortfall = max(0, earned - pointsClawedBack)` *(lưu lại để đối soát)*.
   - Gọi `applyPointDelta(REFUND, -pointsClawedBack, lifetimeDeltaOverride = -earned)`.

### 3.2. Đặt đơn Trả trước, Kiểm tra Tùy chọn, Gộp dòng & Áp Voucher (`PrepaidOrderService.php`, `ProductOptionService.php`)
1. **Giải quyết từng dòng món & gộp dòng:**
   - Kiểm tra `quantity >= 1`, món tồn tại, chưa xóa mềm, `available == true`.
   - Khi gửi `optionIds`: không cho trùng ID trong 1 dòng; mọi option phải `available == true`, thuộc nhóm đang hoạt động và thuộc đúng `productId`; đếm theo từng `groupId` phải thỏa `effectiveMin <= count <= effectiveMax` (`effectiveMin = required ? max(1, minSelect) : max(0, minSelect)`; `effectiveMax = type == SINGLE ? 1 : (maxSelect > 0 ? maxSelect : ∞)`).
   - Khi request kế thừa (Lab 1–4 `POST /orders`) không truyền `optionIds`: tự chọn các tùy chọn `isDefault == true` của từng nhóm (`+0đ`).
   - `optionsTotal = sum(option.extraPrice)`; `unitPrice = product.price + optionsTotal`.
   - Gộp dòng khi trùng khóa `productId + "|" + sortedOptionIds + "|" + trimmedNote`, cộng dồn `quantity` và tính `lineTotal = quantity * unitPrice`.
   - `rawSubtotal = sum(item.lineTotal)`.
2. **Thứ tự kiểm tra & tính giảm giá Voucher (`LoyaltyService::calculateVoucherDiscount`):**
   - Kiểm tra điều kiện: thuộc đúng `customerId`, chưa hết hạn (`status != EXPIRED` và `expiresAt == null || expiresAt > now`), `status == AVAILABLE` (không ở `RESERVED`/`USED`), chương trình `Voucher` gốc còn `active == true`, chưa xóa mềm, trong khoảng `startsAt..expiresAt`, và **`rawSubtotal >= voucher.minOrder`** *(tính trên giỏ gốc trước khi tự động chèn món tặng)*.
   - 3 công thức giảm giá:
     - `FIXED`: `subtotal = rawSubtotal`, `discountAmount = min(rawSubtotal, voucher.value)`.
     - `PERCENT`: `subtotal = rawSubtotal`, `raw = floor(rawSubtotal * voucher.value / 100)`, nếu `maxDiscount > 0` thì `raw = min(raw, maxDiscount)`, `discountAmount = min(rawSubtotal, raw)`.
     - `FREE_ITEM` (món tặng `freeProduct` bắt buộc tồn tại và `available == true`):
       - **Nhánh A — Giỏ ĐÃ có món `freeProductId`** (ví dụ khách đã chọn kèm Size L `+7.000đ` và Kem cheese `+5.000đ`): không chèn dòng mới, `subtotal = rawSubtotal`, **`discountAmount = min(rawSubtotal, freeProduct.price)`** → khách chỉ phải thanh toán phần phụ phí nâng Size/Topping (`12.000đ`).
       - **Nhánh B — Giỏ CHƯA có món `freeProductId`** (kể cả giỏ trống): tự động chèn 1 dòng `isFreeItem = true` với các tùy chọn mặc định `+0đ` (`unitPrice = freeProduct.price`, `note = "Món đổi thưởng miễn phí"`), `subtotal = rawSubtotal + freeProduct.price`, `discountAmount = freeProduct.price`.
   - `totalAmount = max(0, subtotal - discountAmount)`.
3. **Đơn `0đ` vs đơn cần thu tiền:**
   - Nếu `totalAmount == 0`: đặt ngay `paymentMethod = VOUCHER`, `paymentStatus = PAID`, `status = PENDING`, `expiresAt = null`, tự động phát `order.created` (kèm cờ đã thanh toán) → sang thẳng cột **Chờ pha chế** không cần VietQR.
   - Nếu `totalAmount > 0`:
     - `VIETQR`: `paymentStatus = UNPAID`, `status = UNPAID`, `expiresAt = now + ORDER_EXPIRE_VIETQR_MINUTES` (mặc định **10 phút**), giữ voucher ở trạng thái `RESERVED`.
     - `CASH`: `paymentStatus = UNPAID`, `status = UNPAID`, `expiresAt = now + ORDER_EXPIRE_CASH_MINUTES` (mặc định **60 phút**), giữ voucher ở trạng thái `RESERVED`.

### 3.3. VietQR Napas, Xác nhận CK & Thời gian dự kiến (`VietQrService.php`, `PrepaidOrderService.php`)
- `orderCode = "HD" + YYYYMMDD + "-" + 4_chu_so_tang_trong_ngay` (ví dụ `HD20261211-0001`), `queueNumber` tăng từ `1` và reset mỗi ngày.
- Nội dung CK: `transferContent = "COFFEE " + orderCode.replaceAll("[^A-Za-z0-9]", "").toUpperCase()` → `"COFFEE HD202612110001"`.
- URL VietQR: `https://img.vietqr.io/image/{bankCode}-{accountNo}-{qrTemplate}.png?amount={totalAmount}&addInfo={urlEncode(transferContent)}&accountName={urlEncode(accountName)}`.
- Khi khách bấm **"Tôi đã chuyển khoản"** (`confirm-transfer`):
  - Nếu `bank_settings.demo_auto_approve == true`: tự động xác nhận `PAID` ngay, phát `payment.completed`.
  - Nếu `demo_auto_approve == false`: đặt `transfer_claimed_at = now` (`claimed_at`), **xóa `expires_at = null`** để tác vụ `orders:expire-unpaid` không hủy đơn đang chờ đối soát, và phát `payment.transfer_claimed` (bếp hiện nhãn cam *"Khách báo đã CK"*).
- Thời gian chờ dự kiến (`estimatedReadyAt`): đếm `aheadCount` đơn đã `PAID` đang `PENDING` hoặc `PREPARING`, tính `now + max(1, aheadCount) * avgPrepMinutes` (mặc định `4` phút/đơn).

### 3.4. Hai Scheduler Lập lịch
1. `orders:expire-unpaid` (`@Scheduled(cron = "0 * * * * *")` trong `order-service`): tìm các đơn `status = UNPAID` có `expires_at <= now AND transfer_claimed_at IS NULL`; khóa bi quan `PESSIMISTIC_WRITE` kiểm tra lại trước khi chuyển `CANCELLED` (tránh race khi khách vừa bấm `confirm-transfer` hoặc nhân viên vừa bấm `confirm-payment`); phát `order.cancelled` để `loyalty-service` nhả voucher `RESERVED → AVAILABLE`, `kitchen-service` hủy phiếu, `payment-service` đóng giao dịch.
2. `loyalty:grant-birthday-vouchers` (`@Scheduled(cron = "0 0 7 * * *", zone = "Asia/Ho_Chi_Minh")` trong `loyalty-service`): lấy danh sách khách từ `user-service` qua Feign có ngày sinh trùng ngày hiện tại (và nếu năm không nhuận vào `28/02` thì tặng luôn khách sinh `29/02`), khóa bi quan kiểm tra `birthday_voucher_year != currentYear`, cấp 1 `CustomerVoucher` từ `FREE_CFSD` với hạn **14 ngày**, cập nhật `birthday_voucher_year = currentYear`.

---

## 4. Ánh xạ Route API qua API Gateway (`:8080`)

- **Giữ nguyên 100% route Lab 1–4:** `/products/**`, `/categories/**`, `/option-groups/**`, `/users/**`, `/orders/**`, `/kitchen/**`, `/tables/**`, `/config/**`.
- **Route mở rộng mới (chi tiết đầy đủ Request/Response/Role ở [03-api.md](file:///home/hoangclt/ltw3/docs/thiet-ke/03-api.md)):**
  - Công khai: `GET /api/ping`
  - Auth: `POST /api/auth/login`, `POST /api/auth/logout`, `GET/PUT /api/me`, `PUT /api/me/password`
  - Khách (`/api/customer/*`): `register`, `login`, `logout`, `profile`, `tables/verify-qr`, `categories`, `products`, `products/{id}`, `loyalty/summary`, `vouchers`, `vouchers/{id}/redeem`, `my-vouchers`, `point-transactions`, `orders`, `orders/{id}`, `orders/{id}/confirm-transfer`, `orders/{id}/cancel`, `orders/{id}/stream` (SSE)
  - Pha chế / Vận hành (`/kitchen/*`, `/api/admin/barista/*`, `/api/admin/tables/*`, `/api/admin/reservations/*`): `GET /kitchen/stream` (SSE), `GET /kitchen/feed`, `confirm-payment`, `start`, `serve`, `cancel`, `refund`, `release`, `regenerate-qr`, `reservations`
  - Quản trị (`/api/admin/*`, chỉ `ADMIN`): `dashboard`, `products/**` (+ upload ảnh, gợi ý `suggestions/*`, thùng rác), `categories/**` (+ thùng rác), `vouchers/**` (+ thùng rác), `bank-settings`, `customers/**` (+ `points`, `loyalty/settings`, thùng rác), `users/**`, `orders/**`
  - Nội bộ OpenFeign: `/internal/**` (không định tuyến qua Gateway ra bên ngoài).

---

## 5. Ánh xạ Màn hình (`mobile-app` + Blade) sang Web React

- **Khu Khách `/c/*`** (tái hiện 12/13 màn hình `mobile-app`, bỏ `ServerConfigScreen` vì Web gọi qua Gateway cố định; đồng thời giữ route `/t/:tableId` của Lab): Đăng nhập SĐT, Đăng ký, Trang chủ thành viên (điểm, hạng, thanh tiến độ, voucher, Best-seller), Quét QR bàn (`html5-qrcode` hoặc chọn bàn, đổi Tại bàn / Mang đi), Thực đơn + Modal tùy chọn động + ghi chú, Giỏ hàng (gộp dòng, chọn Voucher `fixed/percent/free_item`, chọn VietQR/Tiền mặt), Thanh toán VietQR (QR + sao chép + đếm ngược + *"Tôi đã chuyển khoản"*), Đơn của tôi & Chi tiết đơn (4 bước, SSE + fallback polling), Ví Voucher & Đổi điểm, Sổ điểm, Hồ sơ (họ tên, ngày sinh, Dark mode).
- **Khu Pha chế `/project/barista`, `/project/tables`, `/project/pos`, `/menu`, in bill/tem** (giữ `/kitchen` cho tương thích):
  - **Kanban 3 cột** theo code gốc `barista/index.blade.php` (`L5`): **1. Chờ thu tiền (VietQR / Tiền mặt) → 2. Chờ pha chế (Đã thu tiền) → 3. Đang pha chế**; kèm bảng phía dưới **Đơn vừa lên món hôm nay (10 đơn gần nhất)** (vẫn giữ khu thu gọn đơn hủy và link `/kitchen/events`).
  - Âm báo khi có đơn mới hoặc khi khách báo đã CK (nhãn cam *"Khách báo đã CK"*); nút thu tiền mặt (nhập tiền khách đưa → tính tiền thừa), xác nhận CK, bắt đầu pha, đã lên món, hủy, hoàn tiền.
  - Bản in `/project/orders/:id/print` (`@page { size: 80mm auto; margin: 0 }`) và `/project/orders/:id/labels` (`@page { size: 50mm 30mm; margin: 0 }`).
  - Quản lý bàn `/project/tables` + xem đơn đang gọi & thời gian chờ trong phiên hiện tại (`L-F3`), in QR 1 bàn (`/qr-print`) & tất cả bàn (`/qr-print-all`) + `regenerate-qr` + `release` + đặt bàn `reservations`.
  - Thực đơn công khai `/menu` + In A4 (`L-F2`, chỉ Frontend Phase 8b dùng `GET /products`) và POS bán tại quầy tối thiểu `/project/pos` (`L-F1`, cuối Phase 5 + Phase 8b/8c).
- **Khu Admin `/project/*`**: Dashboard, Sản phẩm + tùy chọn con + gợi ý tạo món + upload ảnh (≤ 2MB, chặn `.svg`), Danh mục, Voucher, Cấu hình ngân hàng VietQR (Live Preview QR + Demo toggle), Khách hàng + sổ điểm + điều chỉnh điểm + cấu hình hạng, Nhân sự, Lịch sử đơn, Thùng rác 4 phân hệ.

---

## 6. Chiến lược Dữ liệu Seed & Bảo toàn ID Bất biến (`B9`)

1. **`menu_db` (`categories` 1..4, `products` 1..15):**
   - **Giữ nguyên ID 1..4:** `1` Cà phê đen đá (`25.000đ`), `2` Bạc xỉu (`32.000đ`), `3` Trà đào cam sả (`35.000đ`), `4` Cold Brew Cam Vàng (`45.000đ`, **`available=false`** cho kịch bản `409`).
   - Bổ sung danh mục thứ 4 (*Sinh tố*, *Bánh ngọt* sắp xếp từ danh mục 1..4) và thêm các món từ `id>=5` để đủ **15 món** kèm ảnh JPEG `600x600` chép từ `laptrinhungdung/backend-admin/database/seed-images/products/`.
   - Phụ phí chính xác từ `ProductOptionSeeder.php`: Size M (`+0đ`, mặc định), Size L (`+7.000đ`); Topping Cà phê (`Kem cheese +5.000`, `Trân châu đen +5.000`, `Thạch cà phê +5.000`, `Thêm 1 shot Espresso +10.000`); Topping Trà (`Thạch trái cây +5.000`, `Trân châu trắng +5.000`, `Kem cheese +5.000`, `Trái cây tươi thêm +8.000`); Topping Sinh tố (`Sữa đặc thêm +5.000`, `Dừa khô giòn +5.000`, `Kem tươi (Whipping) +8.000`, `Thạch trái cây +5.000`, **không có Mức đá**); Bánh ngọt không có nhóm tùy chọn.
2. **`user_db`, `auth_db`, `loyalty_db`:**
   - **Giữ `user id=1` (Trần Đinh Huy Hoàng)** → gắn SĐT `0912345678`, hạng **Bạc**, **120 điểm** đầu kỳ (`loyalty_accounts` + 1 giao dịch khởi tạo trong `point_transactions`).
   - **Giữ `user id=2` (Dương Hoàng Sơn)** → gắn SĐT `0901234567`, hạng **Đồng**, **50 điểm** đầu kỳ.
   - Tài khoản auth dev (BCrypt): khách (`0912345678`, `0901234567`, mật khẩu `123456`), nhân sự (`admin@coffee.test` / `Admin@123`, `staff1@coffee.test` & `staff2@coffee.test` / `Staff@123`).
   - Seed 4 voucher (`GIAM15K`, `GIAM25PT`, `FREE_CFSD`, `FREE_TDCS`) và `settings` loyalty.
3. **`table_db` & `payment_db`:**
   - Giữ `B01..B03` và phiên `ACTIVE` ở `B01` (gắn `qr_token` = `qr_secret`).
   - Seed `bank_settings` mặc định + `demo_auto_approve=true` ở môi trường dev.

---

## 7. Danh mục 17 File / 79 Test Cases trong `backend-admin/tests/` Cần Port sang JUnit 5

| Nhóm kiểm thử gốc (`laptrinhungdung/backend-admin/tests/`) | Số test | Service đích tại `ltw3` |
|---|---|---|
| `Unit/CafeCalculatorTest` | 1 | `order-service` |
| `Feature/Stage1SchemaAndSeedTest` | 1 | Các service có seeder (`auth`, `user`, `menu`, `table`, `loyalty`, `payment`) |
| `Feature/Stage2ServicesTest` | 7 | `loyalty-service`, `order-service`, `payment-service`, `kitchen-service` |
| `Feature/Stage3CustomerApiTest` | 5 | `auth-service`, `user-service`, `menu-service`, `order-service` |
| `Feature/Stage4WebAdminTest` | 5 | `auth-service`, `table-service`, `order-service`, `payment-service` |
| `Feature/StageAProductOptionsTest` | 7 | `menu-service`, `order-service` |
| `Feature/StageBOrderLifecycleAndPaymentTest` | 9 | `order-service`, `payment-service`, `loyalty-service`, `table-service` |
| `Feature/StageCLoyaltyCompleteTest` | 4 | `loyalty-service` |
| `Feature/StageTrashSoftDeletesTest` | 5 | `menu-service`, `user-service`, `loyalty-service` |
| `Feature/MenuBuilderSuggestionAndDraftTest`, `SizeAndOptionSuggestionTest` | 11 | `menu-service` |
| `Feature/PublicCounterMenuTest` | 5 | *Bỏ backend controller (`L-F2` chỉ làm ở Frontend Phase 8b dùng `GET /products`)* |
| `Feature/StaffPosWebTest`, `CoffeePosApiTest` | 6 + (2 bỏ) | `order-service`, `loyalty-service` *(giữ 6 test POS `createCounterPosOrder` + bù trừ 50% điểm `B13.3`; bỏ 2 test POS v1 / route `fitlife` cũ)* |
| `Feature/SecurityAndAdminTest` | 4 | `auth-service`, `loyalty-service`, `table-service`, `menu-service` |
| `Feature/TableQrOverviewTest`, `WebUiSmokeTest` | 7 | `table-service`, `order-service`, `api-gateway` *(bao gồm `L-F3` đơn phiên bàn; 4 test Blade SSR chuyển thành test phân quyền JWT `401/403`)* |
| **Tổng cộng** | **72 hành vi giữ** *(trong 79 gốc)* | *(Cộng test bù trừ POS `B13.3` và 8 kịch bản Postman Lab 1–4 hiện có)* |

---

## 8. Điểm lệch Phát hiện Khi Khảo sát (`laptrinhungdung` vs README vs `06-dac-ta-dich.md`)

### 8.1. Nhóm A — 3 tính năng CÓ THẬT trong code `laptrinhungdung` đã được duyệt bổ sung vào `06-dac-ta-dich.md` (Mục `B13`, thứ tự `L-F2 → L-F3 → L-F1`)

Ba tính năng dưới đây đã được xác minh tồn tại trong mã nguồn `laptrinhungdung/` và đã được người dùng chốt đưa vào `06-dac-ta-dich.md` (`B13`) với phạm vi cụ thể:

| Mã | Tính năng trong code `laptrinhungdung` | Đường dẫn file chứng minh trong `../laptrinhungdung/` | Phương án chốt triển khai trong `ltw3` |
|---|---|---|---|
| **L-F2** | **Thực đơn công khai đặt tại quầy (`/menu`, xem web & In A4 / Xuất PDF)** — gộp khung tùy chọn đồng giá theo từng danh mục, tách riêng phần khác biệt, ẩn danh mục rỗng/xóa mềm | - `backend-admin/app/Http/Controllers/PublicMenuController.php`<br/>- `backend-admin/resources/views/public/menu.blade.php`<br/>- `backend-admin/routes/web.php` (dòng 22)<br/>- `backend-admin/tests/Feature/PublicCounterMenuTest.php` (5 test) | **Chỉ làm ở Frontend (Phase 8b)** bằng trang React `/menu` + CSS `@page { size: A4 }`, gọi `GET /products` sẵn có, không thêm controller/API backend. |
| **L-F3** | **Xem đơn đang gọi & thời gian chờ thực tế trong phiên hiện tại trên thẻ bàn (`/project/tables/{id}/current-orders`)** — cột `occupied_at`, thẻ bàn hiện số món đang chờ và modal danh sách đơn trong phiên | - `backend-admin/database/migrations/2026_12_07_000001_add_occupied_at_to_dining_tables_table.php`<br/>- `backend-admin/app/Http/Controllers/Admin/TableController.php` (`currentOrders`, `resolveCurrentSessionOrders`, `buildTableSessionSummary`)<br/>- `backend-admin/resources/views/admin/tables/index.blade.php`<br/>- `backend-admin/routes/web.php` (dòng 76)<br/>- `backend-admin/tests/Feature/TableQrOverviewTest.php` (3 test) | `order-service` thêm `table_session_id` vào `orders` (Phase 5); `table-service` giữ `occupied_at` (Phase 3); **không join chéo DB**; giao diện `/project/tables` ở Phase 8b. |
| **L-F1** | **POS bán hàng trực tiếp tại quầy (`/project/pos`)** — tạo đơn cho khách vãng lai hoặc thành viên theo SĐT, thu tiền mặt (tính tiền thối) hoặc VietQR, chống gửi đúp bằng `client_request_id`, đổi điểm tối đa 50% | - `backend-admin/app/Http/Controllers/Admin/PosController.php` (`index`, `searchCustomers`, `store`)<br/>- `backend-admin/app/Http/Requests/Admin/StorePosOrderRequest.php`<br/>- `backend-admin/app/Services/PrepaidOrderService.php` (`createCounterPosOrder`, dòng 285–466)<br/>- `backend-admin/resources/views/admin/pos/index.blade.php`<br/>- `backend-admin/routes/web.php` (dòng 52–56)<br/>- `backend-admin/tests/Feature/StaffPosWebTest.php` (6 test) & `CoffeePosApiTest.php` (2 test) | **Bản tối thiểu đặt cuối Phase 5** (bám `createCounterPosOrder`, có `client_request_id`, đổi điểm tối đa 50% kiểu **bù trừ**: trừ điểm ở `loyalty-service` trước → lưu đơn sau → lỗi thì hoàn điểm) + giao diện `/project/pos` ở Phase 8b/8c. |

### 8.2. Nhóm B — Các điểm lệch khác giữa README, Code gốc và Tài liệu cũ

| Mã | Điểm lệch phát hiện | Thực tế trong code | Phương án chọn cho `ltw3` |
|---|---|---|---|
| **L1** | **Số lượng test trong README vs code `laptrinhungdung`** | `laptrinhungdung/README.md` ghi `63 tests / 1456 assertions`, nhưng `backend-admin/tests/` thực tế có **17 file / 79 test methods** (16 Feature + 1 Unit). | Lấy đủ hành vi thực tế trong `tests/` làm chuẩn (63 test lõi nếu không gồm 16 test của Nhóm A, hoặc 79 test nếu duyệt Nhóm A). |
| **L2** | **`docs/api-routes.txt` thiếu route so với `routes/api.php` & `routes/web.php`** | `docs/api-routes.txt` thiếu `/api/suggestions/*`, còn các JSON feed/action của Barista, POS, Table nằm trong `routes/web.php`. | Đưa đầy đủ thành REST API chuẩn qua Gateway `:8080` trong `03-api.md`, bảo vệ bằng JWT theo 4 role. |
| **L3** | **Song song `OrderService` (POS v1) và `PrepaidOrderService` (v2)** | `OrderService.php` (cũ) không nhận `option_ids`, cho đổi điểm trực tiếp tối đa 50% tổng hóa đơn; `PrepaidOrderService.php` (chính) dùng `option_ids`, voucher và thanh toán trả trước. | Triển khai luồng chính theo `PrepaidOrderService` (`B6`); giữ tương thích `POST /orders` Lab 1–4. Công thức đổi điểm trực tiếp 50% chỉ bổ sung nếu giữ POS (`L-F1`). |
| **L4** | **Lệch tên Đường/Đá giữa `ProductOptionSeeder` và `MenuSuggestionService`** | `ProductOptionSeeder.php` seed `"Không đường"` & `"100% đá"`; `MenuSuggestionService::suggestOptions()` trả `"0% đường"` & `"Có đá"`. | Giữ nguyên `ProductOptionSeeder` cho dữ liệu seed để không làm sai hiển thị mặc định, giữ `MenuSuggestionService` cho API gợi ý (`SizeAndOptionSuggestionTest`). |
| **L5** | **Kanban Barista 3 cột + bảng dưới vs Kanban 4 cột** | `barista/index.blade.php` dùng **Kanban 3 cột** (`1. Chờ thu tiền`, `2. Chờ pha chế`, `3. Đang pha chế`) + bảng phía dưới `Đơn vừa lên món hôm nay (10 đơn gần nhất)`; `README.md` và bản đầu `06-dac-ta-dich.md` ghi 4 cột. | Chốt theo code gốc `barista/index.blade.php` (`B5`/`B8`): **Kanban 3 cột** + bảng dưới **Đơn vừa lên món hôm nay (10 đơn gần nhất)**, kèm link `/kitchen/events` của Lab 3. |
| **L6** | **`active_key` cột ảo MySQL vs PostgreSQL 16 / H2** | MySQL dùng `GENERATED ALWAYS AS (IF(deleted_at IS NULL, 1, NULL)) VIRTUAL`. | Dùng cột `active_key SMALLINT DEFAULT 1` + `deleted_at` (hoặc migration Postgres riêng + xử lý dịch vụ cho H2 `local`) để chạy được trên cả Postgres 16 và H2. |
| **L7** | **Quy hoạch cổng & số lượng DB (`00-quyet-dinh.md` vs thực tế & `06`)** | `00-quyet-dinh.md` mục 5 & 21 ghi 6 DB, cổng `8091..8096`; thực tế Lab 1–4 đang chạy 5 DB ở `8081..8084, 8092`; `06-dac-ta-dich.md` B2 thêm `loyalty_db` thành **8 DB** và đề xuất `auth:8085, payment:8086, loyalty:8087`. | Chốt theo `06-dac-ta-dich.md` B2: giữ `8081..8084, 8092` (không phá Lab 1–4) + thêm `8085, 8086, 8087`. Ghi rõ giải trình vào `nhat-ky.md`. |
| **L8** | **Payload mã QR bàn (`COFFEE_QR\|...` vs URL Web `/t/{id}?s=...`)** | Mobile app dùng chuỗi `COFFEE_QR\|{token}`; Web Lab 1–4 dùng URL `/t/{id}?s={qr_secret}`. | Frontend in URL đầy đủ để camera quét mở trình duyệt trực tiếp; API `verify-qr` và màn quét QR trong app Web chấp nhận cả 2 định dạng. |
