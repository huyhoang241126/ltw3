# README-FRONTEND — Giao diện Hệ thống Gọi món qua Mã QR (`coffee-qr-frontend`)

**Đồ án:** Hệ thống gọi món qua mã QR tại quán cà phê (`coffee-qr-order`)  
**Học phần:** Lập trình Web (Microservice) · **Nhóm 8** · **Lớp CCQ2411E**

---

## 1. Kiến trúc & Công nghệ

- **Stack:** React 18, Vite 6, TypeScript (`strict: true`, không dùng `any`), React Router v6, TanStack Query v5, Axios, Tailwind CSS v4, `react-hook-form` + `zod`, `qrcode.react`, `lucide-react`, `sonner`.
- **Điểm vào duy nhất:** Toàn bộ request từ trình duyệt đi qua **API Gateway (`http://localhost:8080`)**, tuyệt đối không gọi trực tiếp các cổng `8081–8092`.
  - Khi chạy dev (`:5173`): Vite dev proxy chuyển các tiền tố `/products`, `/categories`, `/users`, `/orders`, `/kitchen`, `/tables` sang `http://localhost:8080` để tránh lỗi CORS, đồng thời `bypass` các điều hướng HTML (`Accept: text/html`) về `/index.html`.
  - Khi chạy Docker (`:3000`): Nginx trong container `coffee-frontend` đóng vai trò static server kiêm reverse-proxy sang `http://api-gateway:8080` trên mạng `coffee-net`.
- **Chuẩn hóa dữ liệu:** Backend trả JSON `snake_case`, tầng `src/api/mappers.ts` chuyển toàn bộ sang `camelCase` trước khi đưa lên UI. Interceptor lỗi chuẩn hóa cả `ProblemDetail` (RFC 7807/9457) lẫn `{ error }` về `ApiError { status, title, message }` bằng tiếng Việt.

### Cấu trúc thư mục (`coffee-qr-frontend/src/`)

```text
src/
├── api/            # axiosClient, mappers (snake_case → camelCase), queryKeys, *Api.ts
├── auth/           # Khung giai đoạn JWT: roles, tokenStore, AuthProvider, ProtectedRoute
├── components/ui/  # Button, Badge, Modal, ConfirmDialog, Drawer, Switch, Field, Skeleton, EmptyState, ErrorState...
├── features/
│   ├── common/     # Trang chọn vai trò (/), StatusPage, NotFoundPage (404)
│   ├── customer/   # Mở phiên QR, hỏi tên khách, thực đơn, giỏ hàng, đơn của tôi, stepper theo dõi đơn
│   ├── kitchen/    # Màn hình bếp KDS Kanban 4 cột, âm báo, bảng processed_events
│   ├── admin/      # Dashboard, Quản lý món, Danh mục, Bàn & in/tải QR, Đơn hàng + Drawer, Người dùng
│   └── auth/       # Trang /login (dựng khung cho giai đoạn auth-service)
├── hooks/          # useProducts, useCart, useCustomer, useTableSession, useOrderTracking, useKitchenTickets...
│   └── sources/    # kitchenTicketSource.ts (tách riêng nguồn polling để thay bằng SSE sau này)
├── layouts/        # CustomerLayout, KitchenLayout (mặc định tối), AdminLayout
├── types/          # product, user, order, kitchen, table, problem
├── utils/          # format (VND, LocalDateTime không đổi UTC), problemDetail, storage, env, cn
├── router.tsx
└── main.tsx
```

---

## 2. Cài đặt & Chạy chế độ phát triển (Dev)

### Yêu cầu trước
- Node.js `>= 20` và npm.
- Backend `coffee-qr-order` đang chạy và API Gateway sẵn sàng tại `http://localhost:8080`:
  ```bash
  cd coffee-qr-order
  docker compose up -d postgres rabbitmq discovery-server config-server api-gateway menu-service user-service order-service kitchen-service table-service
  ```

### Khởi chạy Frontend
```bash
cd coffee-qr-frontend
cp .env.example .env
npm install
npm run dev
```
Mở trình duyệt tại: **http://localhost:5173**

### Demo quét QR thật bằng điện thoại cùng mạng Wi-Fi (LAN)
1. Xem IP LAN của máy tính (ví dụ `192.168.1.10` qua lệnh `hostname -I`).
2. Sửa file `coffee-qr-frontend/.env`:
   ```env
   VITE_API_BASE_URL=
   VITE_PUBLIC_ORIGIN=http://192.168.1.10:5173
   VITE_AUTH_ENABLED=false
   ```
3. Chạy Vite mở cổng LAN:
   ```bash
   npm run dev:lan
   ```
4. Mở `/admin/tables`, bấm **Mã QR** trên bất kỳ bàn nào và dùng camera điện thoại quét trực tiếp.

### Kiểm tra chất lượng mã nguồn
```bash
npm run lint    # ESLint + typescript-eslint (không cho phép any)
npm run build   # tsc -b && vite build
```

---

## 3. Chạy trọn bộ bằng Docker Compose (11 service)

`coffee-qr-order/compose.yaml` đã tích hợp service thứ 11 là `frontend` (`container_name: coffee-frontend`, cổng `3000:80`, phụ thuộc `api-gateway` ở trạng thái `service_healthy`).

```bash
cd coffee-qr-order

# Chạy trên máy cục bộ
docker compose up -d --build

# Hoặc truyền IP LAN để mã QR in ra quét được từ điện thoại (cổng 3000)
VITE_PUBLIC_ORIGIN=http://192.168.1.10:3000 docker compose up -d --build frontend
```

Sau khi tất cả container `healthy`:
- **Frontend (Khách / Bếp / Admin):** http://localhost:3000
- **API Gateway:** http://localhost:8080
- **Eureka Discovery:** http://localhost:8761
- **RabbitMQ Management UI:** http://localhost:15672

---

## 4. Bảng định tuyến giao diện

| Đường dẫn | Vai trò | Mô tả |
|---|---|---|
| `/` | Demo | Trang chọn nhanh vai trò (Khách quét QR mẫu / Bếp / Quản trị) |
| `/t/:tableId?s=<qrSecret>` | Khách | Mở phiên bàn (`POST /tables/{id}/open-session`), lưu phiên vào `localStorage` |
| `/t/:tableId/menu` | Khách | Thực đơn nhóm theo danh mục, tìm kiếm, chặn món `available=false` |
| `/t/:tableId/cart` | Khách | Giỏ hàng theo bàn, ghi chú tối đa 100 ký tự, đặt đơn xử lý đủ `201 / 400 / 409 / 503` |
| `/t/:tableId/orders` | Khách | Danh sách đơn đã đặt trong phiên hiện tại |
| `/t/:tableId/orders/:id` | Khách | Theo dõi đơn + stepper 5 bước đồng bộ từ `kitchen-service` mỗi 5 giây |
| `/kitchen` | Bếp | Màn hình KDS giao diện tối, Kanban 4 cột, poll 3 giây, cảnh báo chờ >5/>10 phút, âm báo |
| `/kitchen/events` | Bếp | Bảng `processed_events` minh họa cơ chế Idempotency chống xử lý trùng sự kiện |
| `/admin` | Admin | Dashboard tổng đơn, doanh thu, bàn đang phục vụ, thống kê bếp, 5 đơn mới nhất |
| `/admin/menu` | Admin | Thêm/sửa/xóa món, lọc danh mục, công tắc Còn/Hết món cập nhật lạc quan |
| `/admin/categories` | Admin | Danh sách và tạo danh mục mới |
| `/admin/tables` | Admin | Lưới thẻ bàn, ẩn/hiện `qr_secret`, tạo bàn tự sinh secret, in/tải PNG mã QR, đóng phiên |
| `/admin/orders` | Admin | Bảng đơn hàng mới nhất trước, bấm dòng mở Drawer xem snapshot món & trạng thái bếp |
| `/admin/users` | Admin | Danh sách và tạo mới người dùng |
| `/login` | Chung | Khung đăng nhập chuẩn bị cho giai đoạn `auth-service` (JWT) |

---

## 5. Kịch bản Demo Nghiệm thu (11 bước)

1. **Quét QR hợp lệ & QR sai:**
   - Từ trang `/` bấm **Bàn B01** (`/t/1?s=qr-secret-b01`) → mở phiên thành công, nhập tên khách → vào thực đơn.
   - Mở `/t/1?s=sai-ma-qr` hoặc `/t/1` (thiếu `s`) → hiện trang *"Mã QR không hợp lệ, vui lòng gọi nhân viên"*. Mở `/t/999?s=abc` → *"Bàn không tồn tại"*.
2. **Kiểm tra dữ liệu thực đơn mẫu:**
   - Thực đơn hiển thị 4 món thuộc danh mục tương ứng; món **Cold Brew Cam Vàng** mờ đi, có nhãn **Hết món** và nút bị khóa.
3. **Đặt đơn có ghi chú:**
   - Thêm 2 × **Cà phê đen đá**, mở giỏ hàng, nhập ghi chú `"Ít đá"` → bấm **Đặt món ngay** → nhận `201`, giỏ tự xóa, chuyển sang trang theo dõi hiển thị tổng tiền chính thức `50.000 ₫` từ server.
4. **Bếp nhận phiếu qua RabbitMQ:**
   - Mở tab `/kitchen` → trong vòng 3–5 giây phiếu mới nhấp nháy ở cột **Mới**, dòng `"Ghi chú: Ít đá"` nổi bật trên nền vàng. Mở `/kitchen/events` để thấy `event_id` vừa được ghi nhận.
5. **Chuyển bước chế biến đồng bộ sang điện thoại khách:**
   - Trên `/kitchen`, bấm lần lượt **Xác nhận** (`CONFIRMED`) → **Bắt đầu pha** (`PREPARING`) → **Hoàn thành** (`READY`). Stepper bên tab khách tự động tiến lên từng nấc và dừng polling khi đạt `READY`.
6. **Xử lý xung đột hết hàng (`409 Conflict`):**
   - Tab khách thêm sẵn **Bạc xỉu** vào giỏ (chưa bấm đặt). Sang `/admin/menu` gạt công tắc **Bạc xỉu** sang **Hết món**. Quay lại tab khách bấm **Đặt món ngay** → nhận `409`, thực đơn tự tải lại, dòng **Bạc xỉu** trong giỏ được viền đỏ yêu cầu xóa ra.
7. **Chịu lỗi khi dịch vụ đồng bộ sập (`503 Service Unavailable`):**
   - Chạy `docker compose stop menu-service` → khách bấm đặt món → thông báo cam *"Hệ thống đang bận, vui lòng thử lại sau ít phút"* kèm nút **Thử lại**, giỏ hàng giữ nguyên. Chạy `docker compose start menu-service`, đợi vài giây cho Eureka cập nhật rồi bấm **Thử lại** → đặt đơn thành công.
8. **Tách rời bất đồng bộ qua RabbitMQ khi bếp sập:**
   - Chạy `docker compose stop kitchen-service` → màn hình `/kitchen` bật đèn đỏ **"Mất kết nối bếp"** nhưng vẫn giữ các phiếu cũ trên màn hình; khách đặt đơn mới vẫn nhận `201` bình thường và thấy bước *"Đang chuyển đơn tới bếp"*. Chạy `docker compose start kitchen-service` → RabbitMQ giao lại message, phiếu mới tự xuất hiện trên màn bếp.
9. **Tạo bàn mới & in mã QR:**
   - Mở `/admin/tables`, nhập mã bàn `B04`, số ghế `4`, để trống ô `qr_secret` → bấm **Tạo bàn** → modal hiện ngay thẻ QR chứa secret backend vừa sinh; thử nút **Tải PNG** và **In thẻ QR**.
10. **Đóng phiên bàn:**
    - Trên thẻ bàn đang `SERVING`, bấm **Đóng phiên** → xác nhận → trạng thái bàn chuyển về `Trống (EMPTY)`, `active_session_id` trở về `Không có`.
