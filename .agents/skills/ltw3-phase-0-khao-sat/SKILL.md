---
name: ltw3-phase-0-khao-sat
description: Khảo sát chỉ đọc laptrinhungdung/ và ltw3/, lập bảng ánh xạ và trọn bộ tài liệu thiết kế Phase 0 trước khi viết code.
---

# Phase 0 — Khảo sát & Thiết kế Tổng thể (`ltw3-phase-0-khao-sat`)

## Đọc trước
- `AGENTS.md` (toàn bộ quy tắc bất biến)
- `docs/thiet-ke/06-dac-ta-dich.md` (B1–B12)
- `docs/thiet-ke/00-quyet-dinh.md`, `docs/thiet-ke/01-kien-truc.md`, `coffee-qr-order/sql/*.sql`
- Repo tham chiếu `../laptrinhungdung/` (chỉ đọc: `migrations/`, `Models/`, `Services/`, `Console/`, `routes/`, `Controllers/`, `resources/views/`, `seeders/`, `tests/`, `mobile-app/src/`)

## Phạm vi thực hiện
- **Chỉ tạo/cập nhật tài liệu trong `docs/thiet-ke/`**:
  - `docs/thiet-ke/05-anh-xa-laptrinhungdung.md`
  - `docs/thiet-ke/02-er.md`
  - `docs/thiet-ke/03-api.md`
  - `docs/thiet-ke/04-tuan-tu-va-su-kien.md`
  - `docs/thiet-ke/nhat-ky.md`
- **Không sửa bất kỳ file nào trong `coffee-qr-order/`, `coffee-qr-frontend/`, `README.md`, hoặc `../laptrinhungdung/`.**

## Xong khi
- Xuất đủ 5 tài liệu trên trong `docs/thiet-ke/`, nhất quán kiến trúc 8 DB (`menu_db`, `order_db`, `user_db`, `kitchen_db`, `table_db`, `auth_db`, `payment_db`, `loyalty_db`) và 15 container.
- Ghi rõ mọi điểm lệch README–code trong mục "Điểm lệch" của `05-anh-xa-laptrinhungdung.md` kèm đường dẫn file chứng minh.
- Không có file nào trong `coffee-qr-order/` bị thay đổi; đã commit riêng nhánh `feature/align-with-laptrinhungdung`.

