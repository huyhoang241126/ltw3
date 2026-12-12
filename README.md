# Hệ Thống Gọi Món Qua Mã QR Tại Quán Cà Phê (`coffee-qr-order`)

- **Môn học:** Lập trình Web (Microservice)
- **Lớp:** `CCQ2411E` · **Nhóm:** Nhóm 8
- **Thành viên:**
  - **Trần Đinh Huy Hoàng** – MSSV: `2124110144`
  - **Dương Hoàng Sơn** – MSSV: `2124110173`
- **Công nghệ nền tảng:** Java 21 (OpenJDK 21), Maven Multi-module, Spring Boot `3.5.0`, Spring Cloud `2025.0.0`, OpenFeign, RabbitMQ, PostgreSQL 16 (và H2 in-memory mặc định khi chạy lẻ), Docker & Docker Compose.

---

## 1. Hiện trạng dự án trong workspace (`~/ltw3`)

### 1.1. Những phần đã triển khai (Lab 1 – Lab 4)
1. **8 module Spring Boot Maven Multi-module** trong `coffee-qr-order/`:
   - **3 module hạ tầng:** `discovery-server` (`8761`), `config-server` (`8888`), `api-gateway` (`8080`).
   - **5 module nghiệp vụ:** `menu-service` (`8081`), `order-service` (`8082`), `user-service` (`8083`), `kitchen-service` (`8084`), `table-service` (`8092`).
2. **Giao tiếp đồng bộ (OpenFeign + Service Discovery):** `order-service` sử dụng `@FeignClient` chỉ khai báo tên dịch vụ (`UserClient` -> `user-service`, `MenuClient` -> `menu-service`; `TableClient` đã khai báo interface nhưng chưa được `OrderController` gọi khi đặt đơn) để xác minh người dùng và từng món qua Eureka + Spring Cloud LoadBalancer, cấu hình `connectTimeout: 3000` ms và `readTimeout: 5000` ms.
3. **Giao tiếp bất đồng bộ hướng sự kiện (RabbitMQ – Lab 3):**
   - `order-service` phát sự kiện `OrderCreatedEvent` (kèm `eventId` UUID) lên topic exchange durable `coffee.events` với routing key `order.created`.
   - `kitchen-service` lắng nghe queue durable `kitchen.order.created.queue`, lưu phiếu bếp (`kitchen_tickets`, `kitchen_ticket_items`) và ghi nhận `eventId` vào `processed_events` để chống xử lý trùng lặp (*idempotency*).
4. **Đóng gói và triển khai Docker Compose (Lab 4):**
   - Đủ 8 `Dockerfile` (`eclipse-temurin:21-jre-alpine`) cho 8 service Spring Boot.
   - File `coffee-qr-order/compose.yaml` khởi chạy **10 container** (`postgres`, `rabbitmq`, `discovery-server`, `config-server`, `api-gateway`, `menu-service`, `order-service`, `user-service`, `kitchen-service`, `table-service`) trên mạng riêng `coffee-net`.
   - Lưu trữ bền vững với named volumes `pg_data` (5 database PostgreSQL độc lập khởi tạo qua `docker/postgres/init-databases.sql`) và `rabbitmq_data`.
   - Thứ tự khởi động an toàn qua `depends_on` (`condition: service_healthy`) kết hợp `healthcheck` (`/actuator/health`, `pg_isready`, `rabbitmq-diagnostics -q ping`).
   - Dữ liệu mẫu khởi tạo an toàn (*idempotent*) qua `CommandLineRunner` (`MenuDataSeeder`, `UserDataSeeder`, `TableDataSeeder`) khi bảng còn trống (`count() == 0`).
   - Bảo mật biến môi trường qua `.env.example` (không chứa mật khẩu thật) và `.env` (đã đưa vào `.gitignore`).
5. **Tài liệu, Postman & Báo cáo hiện có:**
   - Tài liệu thiết kế kiến trúc: `docs/thiet-ke/00-quyet-dinh.md` và `docs/thiet-ke/01-kien-truc.md`.
   - Tài liệu Lab 2: `README-LAB2.md`.
   - Tham khảo SQL 6 database đầy đủ của đồ án: `coffee-qr-order/sql/*.sql`.
   - Bộ Postman Collection: `CoffeeQR_Lab1_to_Lab4_Full_Postman_Collection.postman_collection.json` (đầy đủ 8 kịch bản Chương 5) và `Lab3_Lab4_RabbitMQ_Docker_Postman_Collection.postman_collection.json`.
   - Báo cáo Word đã chèn đủ ảnh minh chứng: `Bao_cao_Lab1-4_coffee-qr-order_CoAnh.docx`.

### 1.2. Lộ trình tiếp theo (Hoàn thiện đồ án cuối kỳ)
- **Bảo mật & Redis:** `auth-service` (JWT + BCrypt, 4 role `ADMIN`, `STAFF`, `KITCHEN`, `CUSTOMER`), `GlobalFilter` kiểm tra JWT ở API Gateway, `RequestRateLimiter` (`429`), blacklist token khi đăng xuất và `@Cacheable` menu trên Redis.
- **Thanh toán & Realtime:** `payment-service` (Saga choreography `payment.completed`, `payment.failed`, `order.cancelled`) và SSE realtime cho màn hình bếp / điện thoại khách.
- **Frontend & Tài liệu thiết kế còn lại:** Giao diện React (Vite) gồm 3 màn hình (Khách, Bếp, Admin), cùng `02-er.md`, `03-api.md`, `04-tuan-tu-va-su-kien.md` và `nhat-ky.md`.

---

## 2. Kiến trúc hệ thống hiện tại (10 Container)

```mermaid
flowchart LR
    Client["Client (Postman / Trình duyệt)"] -->|HTTP| GW["api-gateway :8080"]

    subgraph Network["Docker Network: coffee-net"]
        EUR["discovery-server<br/>Eureka :8761"]
        CFG["config-server<br/>Native :8888"]
        GW

        subgraph Services["Microservices Nghiệp vụ"]
            TBL["table-service :8092"]
            MNU["menu-service :8081"]
            USR["user-service :8083"]
            ORD["order-service :8082"]
            KIT["kitchen-service :8084"]
        end

        MQ["RabbitMQ :5672 / UI :15672<br/>Exchange: coffee.events<br/>Queue: kitchen.order.created.queue"]
        PG["PostgreSQL 16 :5432<br/>(5 DB độc lập, Volume: pg_data)"]
    end

    GW -->|lb://| TBL & MNU & USR & ORD & KIT & CFG
    ORD -.->|"OpenFeign + LoadBalancer (GET /users/{id})"| USR
    ORD -.->|"OpenFeign + LoadBalancer (GET /products/{id})"| MNU

    ORD -->|"order.created (eventId UUID)"| MQ
    MQ -->|"order.created"| KIT

    TBL & MNU & USR & ORD & KIT --> PG
```

---

## 3. Cấu trúc thư mục thực tế

```text
ltw3/
├── README.md                                                      # Tài liệu tổng hợp hiện trạng dự án
├── README-LAB2.md                                                 # Tài liệu chi tiết Lab 2 (OpenFeign)
├── Bao_cao_Lab1-4_coffee-qr-order_CoAnh.docx                      # Báo cáo Word Lab 1–4 đã chèn đủ ảnh minh chứng
├── .gitignore                                                     # Loại trừ target/, .idea/, .vscode/, .env...
├── docs/
│   └── thiet-ke/
│       ├── 00-quyet-dinh.md                                       # 21 quyết định kiến trúc và phạm vi đồ án
│       └── 01-kien-truc.md                                        # Kiến trúc tổng thể & ranh giới service
└── coffee-qr-order/
    ├── pom.xml                                                    # Parent POM (Java 21, Boot 3.5.0, Cloud 2025.0.0)
    ├── compose.yaml                                               # Cấu hình Docker Compose (10 container)
    ├── .env.example                                               # Mẫu biến môi trường cho Docker Compose
    ├── CoffeeQR_Lab1_to_Lab4_Full_Postman_Collection.postman_collection.json
    ├── Lab3_Lab4_RabbitMQ_Docker_Postman_Collection.postman_collection.json
    ├── docker/
    │   └── postgres/
    │       └── init-databases.sql                                 # Tạo 5 DB: menu_db, order_db, user_db, table_db, kitchen_db
    ├── sql/                                                       # Thiết kế SQL tham khảo cho 6 DB đồ án
    │   ├── auth_db.sql
    │   ├── kitchen_db.sql
    │   ├── menu_db.sql
    │   ├── order_db.sql
    │   ├── payment_db.sql
    │   └── table_db.sql
    ├── discovery-server/                                          # Eureka Server (:8761) + Dockerfile
    ├── config-server/                                             # Config Server native (:8888, config-repo/) + Dockerfile
    ├── api-gateway/                                               # Spring Cloud Gateway WebFlux (:8080) + Dockerfile
    ├── menu-service/                                              # Quản lý danh mục & món (:8081) + Dockerfile
    ├── order-service/                                             # Tạo đơn, OpenFeign, RabbitMQ Producer (:8082) + Dockerfile
    ├── user-service/                                              # Quản lý người dùng (:8083) + Dockerfile
    ├── kitchen-service/                                           # RabbitMQ Consumer & phiếu bếp (:8084) + Dockerfile
    └── table-service/                                             # Quản lý bàn & phiên QR (:8092) + Dockerfile
```

---

## 4. Chi tiết các Module, Cổng và API Endpoints

### 4.1. Bảng quy hoạch cổng & cơ sở dữ liệu
| Module | Cổng | Database (Docker / Local H2) | Dữ liệu mẫu khởi tạo (`CommandLineRunner`) |
|---|---|---|---|
| `discovery-server` | `8761` | Không dùng DB | Eureka Server (`register-with-eureka: false`) |
| `config-server` | `8888` | Không dùng DB | Profile `native`, đọc `classpath:/config-repo` |
| `api-gateway` | `8080` | Không dùng DB | Đọc route từ `config-server` (`api-gateway.yml`) |
| `menu-service` | `${MENU_SERVICE_PORT:-8081}` (nội bộ, truy cập qua Gateway `:8080`) | `menu_db` / H2 `product_db` | 3 danh mục, 4 món (`id=4` *Cold Brew Cam Vàng* đặt `available=false`) |
| `order-service` | `8082` | `order_db` / H2 `order_db` | Trống lúc khởi động để đơn đầu tiên có `id=1` |
| `user-service` | `8083` | `user_db` / H2 `user_db` | 2 user: Trần Đinh Huy Hoàng (`id=1`), Dương Hoàng Sơn (`id=2`) |
| `kitchen-service` | `8084` | `kitchen_db` / H2 `kitchen_db` | Nhận phiếu tự động qua RabbitMQ `order.created` |
| `table-service` | `8092` | `table_db` / H2 `table_db` | 3 bàn (`B01`, `B02`, `B03`) + 1 phiên `ACTIVE` ở `B01` |

### 4.2. Danh sách API Endpoints từng Service

#### A. `menu-service` (qua API Gateway `http://localhost:8080/products/**` hoặc `/api/menu/**`)
| Method | Endpoint | Mô tả | Mã trả về |
|---|---|---|---|
| `GET` | `/products` | Lấy danh sách toàn bộ món kèm tên danh mục | `200 OK` |
| `GET` | `/products/{id}` | Xem chi tiết món theo ID (`order-service` gọi qua OpenFeign) | `200 OK` / `404` (`ProblemDetail`) |
| `POST` | `/products` | Thêm món mới | `201 Created` |
| `PUT` | `/products/{id}` | Cập nhật thông tin, giá hoặc `available` | `200 OK` / `404` |
| `DELETE` | `/products/{id}` | Xóa món khỏi thực đơn | `200 OK` / `404` |
| `GET` | `/categories` | Lấy danh sách danh mục | `200 OK` |
| `POST` | `/categories` | Tạo danh mục mới | `201 Created` |

#### B. `user-service` (`http://localhost:8083` hoặc qua Gateway `/users/**`, `/api/users/**`)
| Method | Endpoint | Mô tả | Mã trả về |
|---|---|---|---|
| `GET` | `/users` | Lấy danh sách người dùng | `200 OK` |
| `GET` | `/users/{id}` | Lấy thông tin khách hàng theo ID (`order-service` gọi qua OpenFeign) | `200 OK` / `404 Not Found` |
| `POST` | `/users` | Tạo người dùng mới | `201 Created` |

#### C. `order-service` (`http://localhost:8082` hoặc qua Gateway `/orders/**`, `/api/orders/**`)
| Method | Endpoint | Mô tả | Mã trả về |
|---|---|---|---|
| `POST` | `/orders` | Đặt đơn mới: xác minh user & món qua OpenFeign → lưu `orders`/`order_items` (chụp `product_name`, `unit_price`) → phát `order.created` lên RabbitMQ | `201 Created` / `400` / `409` / `503` |
| `GET` | `/orders` | Lấy danh sách tất cả đơn hàng | `200 OK` |
| `GET` | `/orders/{id}` | Xem chi tiết một đơn hàng theo ID | `200 OK` / `404 Not Found` |

#### D. `kitchen-service` (`http://localhost:8084` hoặc qua Gateway `/kitchen/**`, `/api/kitchen/**`)
| Method | Endpoint | Mô tả | Mã trả về |
|---|---|---|---|
| `GET` | `/kitchen/tickets` | Xem danh sách phiếu bếp (mới nhất trước) | `200 OK` |
| `GET` | `/kitchen/tickets/{id}` | Xem chi tiết một phiếu bếp | `200 OK` / `404 Not Found` |
| `PUT` | `/kitchen/tickets/{id}/status` | Đổi trạng thái phiếu (`NEW`, `CONFIRMED`, `PREPARING`, `READY`, `CANCELLED`) | `200 OK` / `400` / `404` |
| `GET` | `/kitchen/events` | Xem bảng `processed_events` đã xử lý từ RabbitMQ | `200 OK` |

#### E. `table-service` (`http://localhost:8092` hoặc qua Gateway `/tables/**`, `/api/tables/**`)
| Method | Endpoint | Mô tả | Mã trả về |
|---|---|---|---|
| `GET` | `/tables` | Lấy danh sách bàn và `qr_secret` | `200 OK` |
| `GET` | `/tables/{id}` | Xem chi tiết bàn kèm `active_session_id` | `200 OK` / `404` (`ProblemDetail`) |
| `POST` | `/tables` | Tạo bàn mới (tự sinh `qr_secret` nếu bỏ trống) | `201 Created` |
| `POST` | `/tables/{id}/open-session` | Mở phiên ngồi bàn khi quét QR (kiểm tra `qr_secret`) | `201` / `200` / `403` / `404` |
| `POST` | `/tables/{id}/close-session` | Đóng phiên ngồi bàn và trả bàn về `EMPTY` | `200 OK` / `404` |

#### F. Healthcheck & Hạ tầng
- Tất cả 8 service Spring Boot đều bật Spring Boot Actuator tại `GET /actuator/health` (`{"status":"UP"}`).
- `api-gateway` (`8080`) định tuyến `/config/**` → `lb://config-server` (`StripPrefix=1`) để kiểm tra cấu hình tập trung qua `http://localhost:8080/config/application/dev`.

---

## 5. Cơ chế giao tiếp OpenFeign & RabbitMQ

### 5.1. Xử lý lỗi đồng bộ (OpenFeign) tại `order-service`
- `connectTimeout: 3000` ms, `readTimeout: 5000` ms.
- Nếu `user_id` hoặc `product_id` không tồn tại (`404` từ service đích) hoặc số lượng `<= 0` → trả `400 Bad Request` và **không lưu đơn**.
- Nếu sản phẩm có `available == false` → trả `409 Conflict` và **không lưu đơn**.
- Nếu `user-service` hoặc `menu-service` tắt, hết instance trên Eureka (`FeignException.ServiceUnavailable`) hoặc quá timeout (`RetryableException`) → trả `503 Service Unavailable` và **không lưu đơn**.

### 5.2. Cấu trúc sự kiện RabbitMQ (`OrderCreatedEvent`)
- **Exchange:** `coffee.events` (type: `topic`, `durable: true`)
- **Routing key:** `order.created`
- **Queue:** `kitchen.order.created.queue` (`durable: true`)
- **Serialization:** `Jackson2JsonMessageConverter` đăng ký `JavaTimeModule` (tắt `WRITE_DATES_AS_TIMESTAMPS`), phía Consumer đặt `TypePrecedence.INFERRED`.

```json
{
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "orderId": 1,
  "userId": 1,
  "customerName": "Trần Đinh Huy Hoàng",
  "tableId": null,
  "totalAmount": 82000,
  "createdAt": "2026-12-02T09:30:00",
  "items": [
    {
      "productId": 1,
      "productName": "Cà phê đen đá",
      "unitPrice": 25000,
      "quantity": 2,
      "lineTotal": 50000,
      "note": "Ít đá"
    }
  ]
}
```

---

## 6. Hướng dẫn Build, Khởi chạy & Kiểm thử

### 6.1. Cách 1 – Chạy trọn bộ bằng Docker Compose (Khuyên dùng – 10 Container)

1. **Chuẩn bị file `.env`** (nếu chưa có trong `coffee-qr-order/`):
   ```zsh
   cd ~/ltw3/coffee-qr-order
   cp .env.example .env
   # Sửa POSTGRES_USER, POSTGRES_PASSWORD, RABBITMQ_USER, RABBITMQ_PASSWORD trong .env nếu muốn
   ```

2. **Đóng gói toàn bộ 8 module Maven:**
   ```zsh
   cd ~/ltw3/coffee-qr-order
   mvn clean package -DskipTests
   ```

3. **Build image và khởi chạy 10 container:**
   ```zshz
   docker compose up -d --build
   docker compose ps
   ```
   *(Chờ toàn bộ 10 container đạt `Up (healthy)`. Lưu ý: nếu terminal báo `permission denied` với Docker, chạy `newgrp docker` hoặc đăng nhập lại).*

4. **Truy cập các giao diện quản trị:**
   - **Eureka Dashboard:** `http://localhost:8761`
   - **RabbitMQ Management UI:** `http://localhost:15672` (tài khoản mặc định trong `.env`: `coffee` / `coffee_rabbit_pass`)
   - **API Gateway:** `http://localhost:8080`

### 6.2. Cách 2 – Chạy lẻ trực tiếp trên máy (dùng H2 in-memory, không cần PostgreSQL/Eureka)
Khi chỉ cần demo nhanh các endpoint của Lab 1 & Lab 2 (`8081`, `8082`, `8083`), bật thêm profile `local` (`SimpleDiscoveryClient` trong `application-local.yml`) cho `order-service` để phân giải tên dịch vụ mà không cần gắn URL cứng vào code Java:
```zsh
cd ~/ltw3/coffee-qr-order
java -jar menu-service/target/menu-service-1.0.0-SNAPSHOT.jar --eureka.client.enabled=false > /tmp/menu.log 2>&1 &
java -jar user-service/target/user-service-1.0.0-SNAPSHOT.jar --eureka.client.enabled=false > /tmp/user.log 2>&1 &
java -jar order-service/target/order-service-1.0.0-SNAPSHOT.jar --spring.profiles.active=local > /tmp/order.log 2>&1 &
```

### 6.3. Kiểm thử bằng Postman & 8 Kịch bản Chương 5
1. Mở **Postman** → **Import** file `coffee-qr-order/CoffeeQR_Lab1_to_Lab4_Full_Postman_Collection.postman_collection.json`.
2. Thực hiện lần lượt 8 thư mục tương ứng 8 kịch bản trong `Bao_cao_Lab1-4_coffee-qr-order_CoAnh.docx`:
   - **Kịch bản 1–3 (Lab 1 & 2):** Kiểm tra `GET http://localhost:8080/products`, `GET :8083/users/1` (`200`), `GET :8083/users/9999` (`404`), `POST :8082/orders` thành công (`201`, `total_amount = 82000`) và lỗi `400` không lưu đơn rác.
   - **Kịch bản 4–5 (Lab 3 – RabbitMQ):** Kiểm tra `GET :8084/kitchen/tickets` và `GET :8084/kitchen/events`; thử `docker compose stop kitchen-service` → `POST :8082/orders` (vẫn `201`) → `docker compose start kitchen-service` → phiếu bếp tự động được xử lý từ queue.
   - **Kịch bản 6–8 (Lab 4 – Docker):**
     - Kiểm tra `docker compose ps`, Eureka Dashboard và gọi qua API Gateway (`http://localhost:8080/products`).
     - Test giữ Volume PostgreSQL (**không** dùng `docker compose down -v` vì sẽ xóa mất `pg_data`):
       ```zsh
       docker compose rm -sf postgres && docker compose up -d postgres
       curl -s http://localhost:8082/orders ; echo
       curl -s http://localhost:8084/kitchen/tickets ; echo
       ```
     - Test lỗi khi phụ thuộc ngừng hoạt động:
       ```zsh
       docker compose stop menu-service
       # Gửi POST http://localhost:8082/orders -> trả 503 Service Unavailable
       docker compose start menu-service
       # Gửi lại POST http://localhost:8082/orders -> trả 201 Created
       ```
