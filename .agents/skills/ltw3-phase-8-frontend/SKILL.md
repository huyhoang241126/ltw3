---
name: ltw3-phase-8-frontend
description: Nâng cấp frontend React + Vite thành 3 khu hoàn chỉnh: 8a Khách (/c/*), 8b Pha chế (/project/barista), 8c Admin (/project/*) kèm in 80mm/50x30mm.
---

# Phase 8 — Giao diện Web React: Khách, Pha chế & Admin (`ltw3-phase-8-frontend`)

## Đọc trước
- `docs/thiet-ke/06-dac-ta-dich.md`: mục B7, B8, B12
- `docs/thiet-ke/03-api.md` và `docs/thiet-ke/05-anh-xa-laptrinhungdung.md` (Mục 5)
- Tham chiếu `../laptrinhungdung/mobile-app/src/` và `../laptrinhungdung/backend-admin/resources/views/admin/`

## Phạm vi thực hiện (tách thành 3 lần commit nhỏ)
- **8a — Khu Khách (`/c/*` + giữ tương thích `/t/:tableId`):**
  - 12 màn hình (bỏ `ServerConfigScreen`): Đăng nhập/Đăng ký SĐT (nút điền nhanh dev), Trang chủ (điểm, hạng Đồng/Bạc/Vàng, thanh tiến độ, Best-seller), Quét QR (`html5-qrcode` hoặc chọn bàn, Tại bàn / Mang đi), Thực đơn (ảnh, nhóm tùy chọn động `single`/`multi` + giá realtime + ghi chú), Giỏ hàng (gộp dòng, chọn voucher `fixed`/`percent`/`free_item`, VietQR/Tiền mặt), Thanh toán VietQR (ảnh QR, sao chép, đếm ngược, "Tôi đã chuyển khoản"), Đơn của tôi & Chi tiết đơn (4 bước, SSE + fallback polling), Ví Voucher & Đổi điểm, Sổ điểm, Hồ sơ (họ tên, ngày sinh, Dark mode).
- **8b — Khu Pha chế (`/project/barista`, `/project/tables`, `/project/orders/:id/print`, `/project/orders/:id/labels`, `/menu`, `/project/pos`, giữ `/kitchen`):**
  - Kanban **3 cột** theo code gốc (**1. Chờ thu tiền (VietQR / Tiền mặt)** → **2. Chờ pha chế** → **3. Đang pha chế**) + bảng phía dưới **Đơn vừa lên món hôm nay (10 đơn gần nhất)**, SSE `/kitchen/stream` + fallback `/kitchen/feed`, âm báo, nhãn cam "Khách báo đã CK", thao tác 1 chạm, thu tiền mặt tính tiền thối, modal hoàn tiền.
  - Bản in CSS `@page { size: 80mm auto; margin: 0 }` (bill 80mm) và `@page { size: 50mm 30mm; margin: 0 }` (tem từng ly).
  - Sơ đồ bàn `/project/tables`: hiển thị `occupied_at` & xem đơn đang gọi theo `table_session_id` (`B13.2` `L-F3`), in QR 1 bàn & tất cả bàn, regenerate QR, giải phóng bàn, đặt bàn.
  - Thực đơn công khai `/menu` + In A4 (`B13.1` `L-F2`, **chỉ Frontend**, gọi `GET /products`) và màn POS tối thiểu `/project/pos` (`B13.3` `L-F1`).
- **8c — Khu Admin (`/project/*`):**
  - Dashboard (KPI, top món, doanh thu 7 ngày), Sản phẩm (CRUD, upload ảnh <=2MB, tùy chọn con, gợi ý tạo món), Danh mục, Voucher, Bank Settings (Live Preview QR + Demo toggle), Khách hàng (sổ điểm, điều chỉnh điểm bắt buộc ghi chú, cấu hình hạng), Nhân sự, Lịch sử đơn, Thùng rác 4 phân hệ.

## Xong khi
- `npm run lint` và `npm run build` tại `coffee-qr-frontend/` không có lỗi TypeScript hay ESLint.
- Commit riêng 8a, 8b, 8c; cập nhật `docs/thiet-ke/nhat-ky.md`.

