---
name: ltw3-phase-2-menu-tuy-chon
description: Mở rộng menu-service (:8081) với nhóm tùy chọn, xóa mềm active_key, upload ảnh an toàn, gợi ý món và 15 món mẫu.
---

# Phase 2 — Thực đơn, Tùy chọn & Ảnh (`ltw3-phase-2-menu-tuy-chon`)

## Đọc trước
- `docs/thiet-ke/06-dac-ta-dich.md`: mục B1, B3 (`menu_db`), B6, B7, B8 (upload ảnh), B9, B11
- `coffee-qr-order/sql/menu_db.sql`
- `docs/thiet-ke/02-er.md` (phần `menu_db`) và `docs/thiet-ke/03-api.md` (Nhóm 2, 4, 5)
- Tham chiếu `../laptrinhungdung/`: `ProductOptionSeeder.php`, `MenuSuggestionSeeder.php`, `MenuSuggestionService.php`, `ProductOptionController.php`

## Phạm vi thực hiện
- Chỉnh sửa trong `coffee-qr-order/menu-service` (cổng `8081`, `menu_db`):
  - Giữ nguyên `categories` `1..3` và `products` `1..4` (`id=4` `available=false` cho kịch bản `409`). Bổ sung danh mục thứ 4 và món `id>=5` (tổng 15 món kèm ảnh JPEG `600x600` từ `laptrinhungdung/backend-admin/database/seed-images/products/`).
  - Bổ sung `option_groups`, `options` (`is_default`, `min_select`, `max_select`, `sort_order`, `available`), seed theo `ProductOptionSeeder`.
  - Xóa mềm + `active_key` cho `Category` và `Product` (hỗ trợ cả Postgres và H2 `local`), endpoint thùng rác / khôi phục / xóa vĩnh viễn + `withTrashed()` cho tra cứu nội bộ.
  - Upload ảnh (`JPEG`, `JPG`, `PNG`, `WEBP` tối đa 2MB, kiểm tra magic bytes / `ImageIO`, **chặn `.svg`**), lưu volume `menu_images`.
  - Bảng & API gợi ý tạo món (`suggestion_dishes`, `suggestion_toppings`, `suggestion_sizes`, `/api/admin/suggestions/*` + lưu món kèm nhóm tùy chọn nguyên tử).

## Xong khi
- JUnit test (option validation, soft delete + recreate cùng tên, chặn `.svg`, gợi ý tạo món) xanh.
- `mvn clean verify` xanh, `docker compose up -d --build` đủ `healthy`, kịch bản `409` Lab 1–4 vẫn đạt.
- Đã cập nhật `docs/thiet-ke/nhat-ky.md` và commit.

