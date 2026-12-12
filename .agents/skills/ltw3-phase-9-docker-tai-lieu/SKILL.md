---
name: ltw3-phase-9-docker-tai-lieu
description: Hoàn thiện Docker Compose (15 container, 8 DB), cập nhật Postman và chạy nghiệm thu đủ 12 bước B12 + 8 kịch bản Lab 1-4.
---

# Phase 9 — Docker Compose, Kiểm thử E2E & Tài liệu (`ltw3-phase-9-docker-tai-lieu`)

## Đọc trước
- `docs/thiet-ke/06-dac-ta-dich.md`: mục B10, B11, B12
- `coffee-qr-order/compose.yaml`, `coffee-qr-order/docker/postgres/init-databases.sql`, `.env.example`

## Phạm vi thực hiện
- Chỉnh sửa hạ tầng Docker & tài liệu:
  - `coffee-qr-order/docker/postgres/init-databases.sql`: đủ 8 database (`menu_db`, `order_db`, `user_db`, `kitchen_db`, `table_db`, `auth_db`, `payment_db`, `loyalty_db`).
  - `coffee-qr-order/compose.yaml`: đủ 15 container trên `coffee-net` (`postgres`, `rabbitmq`, `redis`, `discovery-server`, `config-server`, `api-gateway`, `auth-service`, `user-service`, `menu-service`, `table-service`, `loyalty-service`, `order-service`, `payment-service`, `kitchen-service`, `frontend`), volume `pg_data`, `rabbitmq_data`, `menu_images`, healthcheck `/actuator/health`.
  - Cập nhật `nginx.conf` (tắt `proxy_buffering` cho SSE, proxy `/api`, `/uploads`/`/images`, SPA fallback) và `.env.example` (không ghi bí mật thật vào Git).
  - Cập nhật `CoffeeQR_Lab1_to_Lab4_Full_Postman_Collection.postman_collection.json` bổ sung bộ test cho các luồng mới mà vẫn giữ pass 8 kịch bản Lab 1–4.
  - Hoàn thiện `README` / hướng dẫn chạy & `docs/thiet-ke/nhat-ky.md`.

## Xong khi
- `mvn clean verify` xanh, `npm run lint && npm run build` xanh.
- `docker compose up -d --build` (không dùng `down -v`) tất cả 15 container lên `healthy`.
- Chạy thành công **đủ 12 kịch bản B12** và **8 kịch bản Postman Lab 1–4**.
- Đã commit hoàn chỉnh trên `feature/align-with-laptrinhungdung`.

