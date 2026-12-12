# 03 – Đặc tả Hợp đồng API & Định tuyến Gateway (`03-api.md`)

> Tài liệu chuẩn hóa toàn bộ API đi qua **API Gateway `http://localhost:8080`** và các endpoint nội bộ **OpenFeign (`/internal/**`)** cho hệ thống `ltw3` theo [06-dac-ta-dich.md](file:///home/hoangclt/ltw3/docs/thiet-ke/06-dac-ta-dich.md) (mục B7).

---

## 1. Quy ước Chung, Xác thực & Định dạng Lỗi

1. **Điểm vào duy nhất:** Frontend (`coffee-qr-frontend`) và ứng dụng bên ngoài **chỉ gọi `http://localhost:8080`**. Gateway không lộ `/internal/**` và các service backend không cần mở port ra ngoài ở môi trường triển khai.
2. **Định dạng JSON:** Thống nhất `camelCase` cho các field mới; giữ nguyên alias `snake_case` ở các endpoint Lab 1–4 đã có trong Postman (`qr_secret` ở `table-service`).
3. **Định dạng lỗi RFC 9457 `ProblemDetail` (`@RestControllerAdvice`):**
   ```json
   {
     "type": "about:blank",
     "title": "Xung đột dữ liệu",
     "status": 409,
     "detail": "Món Cold Brew Cam Vàng hiện đã hết hàng",
     "instance": "/api/customer/orders"
   }
   ```
   - `400`: Dữ liệu không hợp lệ / vi phạm `min_select`, `max_select` / phiên bàn sai / không đủ điểm đổi voucher.
   - `401`: Thiếu hoặc JWT hết hạn / nằm trong Redis blacklist.
   - `403`: Không đúng role (`ADMIN`, `STAFF`, `KITCHEN`, `CUSTOMER`), tài khoản bị khóa hoặc sai `qr_secret`.
   - `404`: Không tìm thấy bản ghi.
   - `409`: Món hết (`available=false`), trùng mã/tên/SĐT đang hoạt động, hoặc đơn không còn ở trạng thái hợp lệ để hủy/hoàn tiền.
   - `429`: Vượt rate limit tại API Gateway.
   - `503`: Service phụ thuộc qua OpenFeign ngắt kết nối hoặc quá thời gian chờ.
4. **JWT & Phân quyền 4 Role:**
   - Header chuẩn: `Authorization: Bearer <accessToken>`.
   - Ngoại lệ SSE theo `00-quyet-dinh.md` mục 9: `EventSource` của trình duyệt không gắn được header tùy ý nên các endpoint `/kitchen/stream` và `/api/customer/orders/{id}/stream` chấp nhận query `?token=<accessToken>` khi demo.
   - **Ma trận phân quyền:**
     - `CUSTOMER`: Chỉ được phép gọi `/api/customer/*` (trừ nhóm công khai). `customerId` **bắt buộc đọc từ JWT claims**, tuyệt đối không tin `customerId` từ request body.
     - `KITCHEN`: Gọi các API xem & cập nhật trạng thái pha chế (`/kitchen/**`, `/api/admin/barista/feed`, `start`, `serve`).
     - `STAFF`: Vào khu Pha chế (`confirm-payment`, `start`, `serve`, `cancel`, `refund`), Bàn & Đặt bàn (`/api/admin/tables/**`, `/api/admin/reservations/**`), lịch sử đơn/in bill; **cấm** vào Cấu hình ngân hàng, Voucher, Điều chỉnh điểm, Nhân sự, Xóa/Thùng rác.
     - `ADMIN`: Toàn quyền trên tất cả endpoint `/api/admin/**` và `/kitchen/**`.

---

## 2. Bảng Định tuyến API Gateway (`api-gateway.yml` cho Phase 7)

| Đường dẫn qua Gateway `:8080` | Service đích (`lb://`) | Quyền truy cập | Ghi chú |
|---|---|---|---|
| `/api/ping` | `api-gateway` / `menu-service` | Công khai | Kiểm tra kết nối Gateway |
| `/api/auth/**`, `/api/me/**` | `lb://auth-service` | Công khai (`login`) / JWT | Đăng nhập, đăng xuất, đổi mật khẩu nhân sự |
| `/api/customer/register`, `/api/customer/login` | `lb://auth-service` | Công khai | Đăng ký / đăng nhập khách hàng theo SĐT |
| `/api/customer/logout`, `/api/customer/profile` | `lb://auth-service` / `lb://user-service` | `CUSTOMER` | Đăng xuất ghi Redis blacklist; cập nhật hồ sơ |
| `/api/customer/tables/**` | `lb://table-service` | Công khai / `CUSTOMER` | `verify-qr` (hỗ trợ cả khách chưa login để mở thực đơn bàn) |
| `/api/customer/categories/**`, `/api/customer/products/**`, `/images/**` | `lb://menu-service` | Công khai / `CUSTOMER` | Xem danh mục, món, nhóm tùy chọn, tải ảnh món |
| `/api/customer/loyalty/**`, `/api/customer/vouchers/**`, `/api/customer/my-vouchers`, `/api/customer/point-transactions` | `lb://loyalty-service` | `CUSTOMER` *(hoặc công khai xem danh sách voucher)* | Đổi điểm, xem ví voucher và sổ cái điểm của chính mình |
| `/api/customer/orders/**` | `lb://order-service` | `CUSTOMER` | Đặt đơn trả trước, xem đơn, confirm-transfer (chuyển tiếp `payment-service`), hủy đơn, SSE stream (tắt buffering) |
| `/api/admin/barista/**`, `/kitchen/**` | `lb://kitchen-service` / `lb://order-service` | `ADMIN`, `STAFF`, `KITCHEN` *(giữ mở cho Lab 3–4 khi flag auth tắt)* | Kanban, `/kitchen/stream` (SSE không buffer), `/kitchen/feed`, confirm-payment, pha chế, hoàn tiền |
| `/api/admin/tables/**`, `/api/admin/reservations/**` | `lb://table-service` | `ADMIN`, `STAFF` | Sơ đồ bàn, release, regenerate-qr, đặt bàn |
| `/api/admin/products/**`, `/api/admin/categories/**`, `/api/admin/option-groups/**`, `/api/admin/suggestions/**` | `lb://menu-service` | `ADMIN` | CRUD thực đơn, upload ảnh, gợi ý tạo món, thùng rác |
| `/api/admin/vouchers/**`, `/api/admin/loyalty/**` | `lb://loyalty-service` | `ADMIN` | CRUD voucher, thùng rác, điều chỉnh điểm, cấu hình hạng |
| `/api/admin/customers/**` | `lb://user-service` / `lb://loyalty-service` | `ADMIN` *(Staff chỉ GET tìm khách cơ bản)* | Quản lý khách hàng, khóa/mở khóa, thùng rác |
| `/api/admin/users/**` | `lb://auth-service` | `ADMIN` | Quản lý nhân sự, `toggle-lock` |
| `/api/admin/bank-settings/**` | `lb://payment-service` | `ADMIN` | Cấu hình ngân hàng VietQR & `demoAutoApprove` |
| `/api/admin/orders/**`, `/api/admin/dashboard` | `lb://order-service` | `ADMIN`, `STAFF` *(dashboard chỉ `ADMIN`)* | Thống kê, lịch sử đơn, dữ liệu in 80mm / tem 50x30mm |
| `/products/**`, `/categories/**`, `/option-groups/**`, `/users/**`, `/orders/**`, `/tables/**`, `/config/**` | Giữ nguyên theo `api-gateway.yml` hiện tại | Tương thích Lab 1–4 | Bảo toàn 8 kịch bản Postman Lab 1–4 |
| `/internal/**` | **CHẶN TẠI GATEWAY** (`404`/`403`) | Chỉ mạng nội bộ Docker | Chỉ phục vụ OpenFeign giữa các microservice |

---

## 3. Nhóm 0 — Các Endpoint Lab 1–4 (Giữ nguyên Tương thích Ngược 100%)

- `menu-service`: `GET /products`, `GET /products/{id}`, `POST /products`, `PUT /products/{id}`, `DELETE /products/{id}`, `GET /categories`, `POST /categories`, `GET /option-groups/**`.
- `user-service`: `GET /users`, `GET /users/{id}`, `POST /users`.
- `order-service`: `POST /orders` (khi item không gửi `optionIds`, backend tự áp tùy chọn `isDefault=true` `+0đ` để đơn giá khớp `25.000đ`/`32.000đ` của kịch bản Lab 2), `GET /orders`, `GET /orders/{id}`.
- `kitchen-service`: `GET /kitchen/tickets`, `GET /kitchen/tickets/{id}`, `PUT /kitchen/tickets/{id}/status` (chấp nhận cả enum cũ `NEW/CONFIRMED/PREPARING/READY/CANCELLED` và enum mới `WAITING_PAYMENT/PENDING/PREPARING/SERVED`), `GET /kitchen/events`.
- `table-service`: `GET /tables`, `GET /tables/{id}`, `POST /tables`, `POST /tables/{id}/open-session` (bắt buộc `qr_secret`), `POST /tables/{id}/close-session`.

---

## 4. Nhóm 1 — Công khai & Xác thực (`/api/ping`, `/api/auth/*`, `/api/customer/*`)

| Method & Path | Request Body / Query | Response chính (`200`/`201`) |
|---|---|---|
| `GET /api/ping` | — | `{ "status": "ok", "service": "api-gateway", "timestamp": "..." }` |
| `POST /api/auth/login` | `{ "email": "admin@coffee.test", "password": "..." }` | `{ "accessToken", "tokenType": "Bearer", "expiresIn", "user": { "id", "username", "fullName", "role" } }` |
| `POST /api/auth/logout` | Header `Authorization` | `204 No Content` (ghi `jti` vào Redis blacklist) |
| `GET /api/me` / `PUT /api/me` | `{ "fullName" }` | `{ "id", "username", "fullName", "role", "active" }` |
| `PUT /api/me/password` | `{ "currentPassword", "newPassword" }` | `200 OK` |
| `POST /api/customer/register` | `{ "name", "phone", "password", "birthday" }` | `201 Created` trả `{ "accessToken", "customer": { "id", "name", "phone", "birthday", "tier", "pointsBalance" } }` (`409` nếu SĐT đã tồn tại chưa xóa mềm) |
| `POST /api/customer/login` | `{ "phone": "0912345678", "password": "..." }` | `{ "accessToken", "customer": { ... } }` (`403` nếu tài khoản bị khóa) |
| `POST /api/customer/logout` | Header `Authorization` | `204 No Content` |
| `GET /api/customer/profile` / `PUT /api/customer/profile` | `PUT`: `{ "name", "birthday" }` | `{ "id", "name", "phone", "birthday", "status" }` |

---

## 5. Nhóm 2 — Khu Khách hàng (`/api/customer/*`)

| Method & Path | Request / Query | Response & Mã lỗi chính |
|---|---|---|
| `GET /api/customer/tables/verify-qr` | Query `token` *(chấp nhận chuỗi `COFFEE_QR\|...`, URL `/t/{id}?s=...` hoặc token thuần)* | `{ "tableId", "code", "seats", "sessionId", "status" }` (`403` sai token, `404` không thấy bàn) |
| `GET /api/customer/categories` | — | Mảng `{ "id", "name", "description", "sortOrder", "productCount" }` |
| `GET /api/customer/products` | `?categoryId=&q=&bestSeller=true` | Mảng `{ "id", "categoryId", "categoryName", "name", "description", "price", "imageUrl", "available", "hasOptions" }` |
| `GET /api/customer/products/{id}` | — | Chi tiết món + `optionGroups: [{ id, name, type, required, minSelect, maxSelect, sortOrder, options: [{ id, name, extraPrice, isDefault, available, sortOrder }] }]` |
| `GET /api/customer/loyalty/summary` | JWT `CUSTOMER` | `{ "pointsBalance", "lifetimePoints", "tier", "tierLabel", "multiplier", "nextTier", "pointsToNextTier", "progressPercent", "unusedVouchersCount" }` |
| `GET /api/customer/vouchers` | — | Danh sách voucher đang mở đổi điểm: `{ "id", "code", "name", "type", "value", "maxDiscount", "minOrder", "freeProductId", "freeProductName", "pointsCost", "validDays" }` |
| `POST /api/customer/vouchers/{id}/redeem` | JWT `CUSTOMER` | `201 Created`: `{ "customerVoucherId", "voucherCode", "expiresAt", "pointsBalance" }` (`400` không đủ điểm hoặc hết lượt) |
| `GET /api/customer/my-vouchers` | `?status=AVAILABLE\|USED\|EXPIRED` | Danh sách voucher trong ví của khách kèm thông tin món tặng nếu `FREE_ITEM` |
| `GET /api/customer/point-transactions` | `?type=` | Lịch sử giao dịch điểm (`id, type, points, balanceAfter, orderId, note, createdAt`) |
| `POST /api/customer/orders` | `{ "serviceType": "DINE_IN"\|"TAKEAWAY", "tableId", "sessionId", "customerVoucherId", "paymentMethod": "VIETQR"\|"CASH", "note", "items": [{ "productId", "quantity", "optionIds": [1,3], "note" }] }` | `201 Created`: `{ "id", "orderCode", "queueNumber", "status", "paymentStatus", "paymentMethod", "subtotal", "discountAmount", "totalAmount", "expiresAt", "serverTime", "estimatedReadyAt", "items": [...], "vietqr": { "qrUrl", "bankCode", "accountNo", "accountName", "amount", "transferContent" } }`. Lỗi: `400` dữ liệu/tùy chọn/voucher sai; `409` món hết hàng; `503` service phụ thuộc lỗi |
| `GET /api/customer/orders` | JWT `CUSTOMER` | Danh sách đơn của chính khách, mới nhất trước |
| `GET /api/customer/orders/{id}` | JWT `CUSTOMER` | Chi tiết đầy đủ đơn, snapshot tùy chọn, `vietqr` (nếu `VIETQR`), `transferClaimedAt`, `expiresAt`, `serverTime`, `estimatedReadyAt` |
| `POST /api/customer/orders/{id}/confirm-transfer` | JWT `CUSTOMER` | `{ "orderId", "paymentStatus", "transferClaimedAt", "autoApproved" }` |
| `POST /api/customer/orders/{id}/cancel` | `{ "reason"? }` | Chỉ hủy được khi `status == UNPAID` (`409` nếu đã `PAID`); nhả voucher qua `order.cancelled` |
| `GET /api/customer/orders/{id}/stream` | `?token=<jwt>` | `text/event-stream` đẩy sự kiện cập nhật `paymentStatus` & `status` |

---

## 6. Nhóm 3 — Khu Pha chế, Bàn & Đặt bàn (`/kitchen/*`, `/api/admin/barista/*`, `/api/admin/tables/*`)

| Method & Path | Request / Query | Response & Hành vi |
|---|---|---|
| `GET /kitchen/stream` | `?token=<jwt>` | `text/event-stream`: đẩy sự kiện `ticket.created`, `payment.transfer_claimed`, `ticket.updated` |
| `GET /kitchen/feed` & `GET /api/admin/barista/feed` | `?date=YYYY-MM-DD` | Kanban 3 cột `{ "waitingPayment": [...], "pending": [...], "preparing": [...] }` + `"served": [...]` (10 đơn vừa lên món hôm nay ở bảng dưới), `"cancelled": [...]`, `"serverTime"` |
| `POST /api/admin/pos/orders` | `{ "orderType": "DINE_IN"\|"TAKEAWAY", "tableId"?, "customerId"?, "items": [...], "pointsRedeemed"?: 0, "paymentMethod": "CASH"\|"VIETQR", "amountReceived"?, "clientRequestId" }` | **(`L-F1`, cuối Phase 5)** POS tại quầy cho `STAFF`/`ADMIN`. Chống gửi đúp theo `clientRequestId`, đổi điểm tối đa 50% bằng cơ chế bù trừ (`redeem` trước → lưu đơn → lỗi thì hoàn điểm) |
| `POST /api/admin/barista/orders/{orderId}/confirm-payment` | `{ "method"?: "VIETQR"\|"CASH", "amountReceived"?: 100000 }` | Đánh dấu `PAID`, tính `changeAmount` nếu tiền mặt, phát `payment.completed` → chuyển cột *Chờ pha chế* và cộng điểm Loyalty |
| `POST /api/admin/barista/orders/{orderId}/start` | — | Chuyển `PENDING → PREPARING`, phát `order.status_changed` |
| `POST /api/admin/barista/orders/{orderId}/serve` | — | Chuyển `PREPARING → SERVED`, phát `order.status_changed` |
| `POST /api/admin/barista/orders/{orderId}/cancel` | `{ "reason": "..." }` | Chỉ hủy đơn `UNPAID`, phát `order.cancelled` (`409` nếu đã `PAID`) |
| `POST /api/admin/barista/orders/{orderId}/refund` | `{ "reason": "..." }` | Chỉ hoàn tiền đơn `PAID` chưa từng hoàn (`409` nếu hoàn rồi), phát `payment.refunded` để thu hồi điểm không âm & trả voucher |
| `GET/POST/PUT/DELETE /api/admin/tables/**` | `{ "code", "seats", "qrSecret"? }` | Quản lý bàn (trả kèm `occupiedAt` và `activeSessionId` cho `L-F3`; không join chéo DB) |
| `GET /api/admin/orders?tableSessionId=...` | Query `tableSessionId` | **(`L-F3`)** Lấy danh sách đơn đang gọi và chi tiết món/tùy chọn trong phiên bàn hiện tại từ `order-service` |
| `POST /api/admin/tables/{id}/regenerate-qr` | — | Sinh `qr_secret`/`qr_token` mới, vô hiệu hóa mã QR cũ |
| `POST /api/admin/tables/{id}/release` | — | Trả bàn về `EMPTY` và đóng phiên `ACTIVE` (`409` nếu bàn đang còn đơn `UNPAID/PENDING/PREPARING` chưa xong) |
| `GET/POST /api/admin/reservations`, `PUT /api/admin/reservations/{id}/status` | `{ "tableId", "customerName", "phone", "partySize", "reservedAt", "note" }` | Quản lý đặt bàn (`CONFIRMED`, `CANCELLED`, `COMPLETED`) |

---

## 7. Nhóm 4 — Khu Quản trị Admin (`/api/admin/*`)

- **Dashboard:** `GET /api/admin/dashboard` → KPI hôm nay (`todayRevenue`, `todayOrdersCount`, `waitingCount`, `activeTables`, `totalTables`, `customersCount`), `revenueLast7Days[]`, `topProducts[]`, `recentOrders[]`.
- **Sản phẩm, Ảnh, Tùy chọn & Gợi ý:**
  - `GET/POST/PUT/DELETE /api/admin/products/**`, `PATCH /api/admin/products/{id}/toggle-status`.
  - `POST /api/admin/products/{id}/image`: `multipart/form-data` (`file`), chỉ nhận JPEG/JPG/PNG/WEBP `<= 2MB`, kiểm tra magic bytes / `ImageIO`, trả `400` cho `.svg` hoặc sai định dạng.
  - `POST/PUT/DELETE /api/admin/products/{id}/option-groups/**`, `POST/PUT/DELETE /api/admin/option-groups/{groupId}/options/**`.
  - `GET /api/admin/suggestions/{dishes,toppings,sizes,options}` & `POST /api/admin/products/draft` (lưu món + toàn bộ nhóm tùy chọn trong 1 transaction).
  - Thùng rác: `GET /api/admin/products/trash`, `POST /api/admin/products/{id}/restore`, `DELETE /api/admin/products/{id}/force` (`409` nếu còn trong đơn cũ).
- **Danh mục & Voucher:** CRUD + `trash`, `restore`, `force` cho `/api/admin/categories/**` và `/api/admin/vouchers/**` (+ `PATCH /api/admin/vouchers/{id}/toggle`).
- **Cấu hình VietQR:** `GET /api/admin/bank-settings`, `PUT /api/admin/bank-settings` (`bankCode`, `bankName`, `accountNo`, `accountName`, `qrTemplate`, `demoAutoApprove`).
- **Khách hàng, Sổ điểm & Nhân sự:**
  - `GET/POST/PUT/DELETE /api/admin/customers/**`, `trash/restore/force`, `PATCH /api/admin/customers/{id}/toggle-lock` (khóa khách đồng thời thu hồi JWT qua `auth-service`).
  - `GET /api/admin/customers/{id}/points` (sổ cái điểm), `POST /api/admin/customers/{id}/points/adjust` (`{ "points", "note" }`, `note` bắt buộc `>= 3` ký tự).
  - `GET/PUT /api/admin/loyalty/settings`.
  - `GET/POST/PUT /api/admin/users/**`, `PATCH /api/admin/users/{id}/toggle-lock` (`ADMIN`, `STAFF`, `KITCHEN`).
- **Đơn hàng & Dữ liệu In:** `GET /api/admin/orders` (`?date=&status=&paymentStatus=&tableSessionId=&q=`), `GET /api/admin/orders/{id}`, `GET /api/admin/orders/{id}/print-data` (trả cấu trúc đầy đủ cho bill 80mm & từng tem ly 50x30mm). Ghi chú: trang thực đơn quầy `/menu` (`L-F2`, Phase 8b) dùng trực tiếp `GET /products` công khai, không tạo endpoint backend mới.

---

## 8. Nhóm 5 — API Nội bộ OpenFeign (`/internal/**`, Không mở qua Gateway)

| Service cung cấp | Endpoint nội bộ | Service gọi | Mục đích |
|---|---|---|---|
| `auth-service` | `POST /internal/auth/guest-token` | `table-service` | Cấp JWT role `CUSTOMER` ngắn hạn khi khách vãng lai quét QR bàn |
| `auth-service` | `POST /internal/auth/accounts/sync`, `POST /internal/auth/users/{customerId}/revoke` | `user-service` | Đồng bộ hoặc thu hồi token khi Admin khóa/xóa mềm khách |
| `menu-service` | `GET /internal/menu/products/{id}`, `POST /internal/menu/products/quote` | `order-service`, `loyalty-service` | Đọc giá gốc, trạng thái `available` (cả bản đã xóa mềm khi in lại), kiểm tra danh sách tùy chọn |
| `table-service` | `GET /internal/tables/{id}` | `order-service` | Xác minh bàn & phiên `ACTIVE` khi đặt `DINE_IN` |
| `loyalty-service` | `POST /internal/loyalty/vouchers/quote-and-reserve`, `POST /internal/loyalty/vouchers/release`, `POST /internal/loyalty/points/redeem`, `POST /internal/loyalty/points/compensate` | `order-service` | Giữ/nhả voucher `RESERVED`; trừ điểm trước (tối đa 50%, khóa bi quan, idempotent) và bù trừ hoàn điểm khi tạo đơn POS `L-F1` thất bại |
| `user-service` | `GET /internal/users/customers/{id}`, `GET /internal/users/customers/birthdays` | `order-service`, `loyalty-service` | Lấy tên/SĐT khách khi đặt đơn; quét danh sách sinh nhật ngày hôm nay (gồm 29/02 ở năm thường) |
| `order-service` | `GET /internal/orders/{id}` | `payment-service` | Kiểm tra `totalAmount`, `orderCode`, trạng thái đơn trước khi tạo QR hoặc thu tiền |

