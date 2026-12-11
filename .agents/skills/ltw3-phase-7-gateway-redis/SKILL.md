---
name: ltw3-phase-7-gateway-redis
description: Cấu hình api-gateway (:8080), config-server và Redis cho route mới, JWT filter, blacklist, rate limiter, CORS và SSE không buffer.
---

# Phase 7 — API Gateway, Bảo mật JWT, Redis, CORS & SSE (`ltw3-phase-7-gateway-redis`)

## Đọc trước
- `docs/thiet-ke/06-dac-ta-dich.md`: mục B2, B7, B10, B11
- `coffee-qr-order/config-server/src/main/resources/config-repo/api-gateway.yml`
- `docs/thiet-ke/03-api.md` (Bảng định tuyến & Ma trận phân quyền 4 role)

## Phạm vi thực hiện
- Chỉnh sửa `coffee-qr-order/config-server` và `coffee-qr-order/api-gateway`:
  - Khai báo đầy đủ route `lb://<service>` cho `auth-service`, `payment-service`, `loyalty-service` và toàn bộ `/api/ping`, `/api/auth/**`, `/api/customer/**`, `/api/admin/**`, `/api/public/**`, `/kitchen/**`, giữ nguyên route Lab 1–4.
  - Chặn tuyệt đối `/internal/**` không cho truy cập từ bên ngoài qua Gateway.
  - Bật JWT verification filter, kiểm tra Redis token blacklist (`auth:blacklist:*` / `auth:revoked-user:*`), chuyển tiếp header danh tính (`X-User-Id`, `X-User-Role`, `X-Customer-Id`) cho downstream; hỗ trợ `?token=` cho SSE `EventSource` khi demo.
  - Cấu hình `RequestRateLimiter` trên Redis (trả `429` ProblemDetail khi vượt ngưỡng).
  - Cấu hình `globalcors` cho origin Frontend (`http://localhost:5173`, `http://localhost:3000`).
  - Tắt buffering / timeout hợp lý cho các route SSE (`/kitchen/stream`, `/api/customer/orders/*/stream`).
- Bật `@Cacheable` trên Redis cho menu ở `menu-service` (xóa cache khi sửa/xóa món hoặc danh mục) nếu chưa bật ở Phase 2.

## Xong khi
- Test tích hợp Gateway (401 thiếu token, 403 sai role, 403 token đã blacklist, 429 rate limit, `/internal/**` bị chặn, CORS preflight, SSE stream giữ kết nối) xanh.
- `mvn clean verify` xanh, `docker compose up -d --build` đủ `healthy`, cập nhật `nhat-ky.md` và commit.

