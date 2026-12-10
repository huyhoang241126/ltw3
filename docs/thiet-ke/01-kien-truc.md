# 01 – Kiến trúc tổng thể

Tài liệu này mô tả các thành phần của hệ thống, ranh giới từng service, cách các service giao tiếp và đối chiếu với yêu cầu của đề. Quyết định gốc nằm ở `00-quyet-dinh.md`. Tài liệu này chỉ triển khai các quyết định đó, trừ những điểm được đánh dấu "Nhóm đề xuất" ở mục 6.

## 1. Sơ đồ tổng thể

```mermaid
flowchart LR
    subgraph Client["Client"]
        K["Khách<br/>điện thoại (quét QR)"]
        B["Bếp<br/>màn hình"]
        A["Admin<br/>quản trị"]
    end

    GW["API Gateway :8080<br/>kiểm tra JWT, rate limit, route lb://"]

    subgraph Services["Microservices"]
        AUTH["auth-service :8091"]
        TBL["table-service :8092"]
        MNU["menu-service :8093"]
        ORD["order-service :8094"]
        KIT["kitchen-service :8095"]
        PAY["payment-service :8096"]
    end

    subgraph Infra["Hạ tầng"]
        EUR["Eureka :8761<br/>danh bạ service"]
        CFG["Config Server :8888<br/>cấu hình tập trung"]
        MQ["RabbitMQ<br/>exchange coffee.events"]
        RDS["Redis<br/>cache, giỏ hàng, rate limit, blacklist"]
    end

    subgraph PG["PostgreSQL 16 (6 database)"]
        DB_AUTH[("auth_db")]
        DB_TBL[("table_db")]
        DB_MNU[("menu_db")]
        DB_ORD[("order_db")]
        DB_KIT[("kitchen_db")]
        DB_PAY[("payment_db")]
    end

    K --> GW
    B --> GW
    A --> GW
    GW --> AUTH
    GW --> TBL
    GW --> MNU
    GW --> ORD
    GW --> KIT
    GW --> PAY

    ORD -. "Feign" .-> TBL
    ORD -. "Feign" .-> MNU
    TBL -. "Feign /internal/auth/guest-token" .-> AUTH
    PAY -. "Feign" .-> ORD

    ORD -->|"order.created"| MQ
    MQ -->|"order.created"| KIT
    KIT -->|"order.status.changed"| MQ
    MQ -->|"order.status.changed"| ORD
    ORD -->|"order.cancelled"| MQ
    MQ -->|"order.cancelled"| KIT
    PAY -->|"payment.completed / payment.failed"| MQ
    MQ -->|"payment.completed"| ORD
    MQ -->|"payment.completed"| TBL
    MQ -->|"payment.failed"| ORD

    KIT -. "SSE" .-> B
    ORD -. "SSE" .-> K

    AUTH --> DB_AUTH
    TBL --> DB_TBL
    MNU --> DB_MNU
    ORD --> DB_ORD
    KIT --> DB_KIT
    PAY --> DB_PAY

    GW --> RDS
    AUTH --> RDS
    MNU --> RDS
    ORD --> RDS
```

Sơ đồ không vẽ nối từ mọi service đến Eureka và Config Server để khỏi rối. Thực tế: mọi service đăng ký với Eureka khi khởi động và đọc cấu hình từ Config Server.

## 2. Ranh giới từng service

| Service | Nhiệm vụ | Dữ liệu sở hữu | Nhận vào | Gọi hoặc phát ra |
|---|---|---|---|---|
| auth-service | Đăng nhập nhân viên, cấp JWT cho mọi role, đăng xuất | `auth_db`: users | REST qua gateway (đăng nhập, đăng xuất); Feign nội bộ từ table-service (guest-token) | Ghi token vào blacklist trên Redis khi đăng xuất |
| table-service | Quản lý bàn, sinh và kiểm tra QR, mở và đóng phiên | `table_db`: dining_tables, table_sessions | REST qua gateway (quản lý bàn, quét QR); Feign từ order-service (kiểm tra bàn và phiên); nhận `payment.completed` | Feign đến auth-service để lấy token khách; không phát sự kiện |
| menu-service | Danh mục, món, giá, nhóm tùy chọn, còn hết | `menu_db`: categories, products, option_groups, option_items | REST qua gateway (xem và sửa menu); Feign từ order-service (kiểm tra món, giá, tình trạng) | Cache menu trên Redis |
| order-service | Giỏ hàng, tạo đơn, vòng đời trạng thái, hủy đơn | `order_db`: orders, order_items, order_item_options, processed_events | REST qua gateway (giỏ, đặt, hủy, xem đơn); nhận `order.status.changed`, `payment.completed`, `payment.failed`; Feign từ payment-service | Feign đến table-service và menu-service; phát `order.created`, `order.cancelled`; SSE cho khách |
| kitchen-service | Hàng đợi món, thao tác của bếp | `kitchen_db`: kitchen_tickets, kitchen_ticket_items, processed_events | Nhận `order.created`, `order.cancelled`; REST qua gateway (bếp đổi trạng thái) | Phát `order.status.changed`; SSE cho màn bếp |
| payment-service | Thanh toán tiền mặt và chuyển khoản giả lập, hóa đơn | `payment_db`: payments, invoices | REST qua gateway (yêu cầu thanh toán) | Feign đến order-service (lấy tổng tiền, kiểm tra trạng thái); phát `payment.completed`, `payment.failed` |

Discovery-server, config-server và api-gateway không sở hữu nghiệp vụ. Gateway chỉ giữ cấu hình route và đọc Redis để kiểm tra rate limit và blacklist.

## 3. Vì sao tách thành nhiều service (Chương 1)

| Tiêu chí | Monolith | Microservice |
|---|---|---|
| Triển khai | Sửa một chỗ phải build và deploy cả hệ thống | Deploy riêng từng service |
| Khi có lỗi | Một lỗi có thể làm sập cả ứng dụng | Lỗi được khoanh vùng, nhưng các lời gọi đồng bộ vẫn lan lỗi |
| Mở rộng | Nhân bản cả khối | Chỉ nhân bản service đang quá tải |
| Dữ liệu | Một database, dễ join và transaction | Mỗi service một database, cần Saga và nhất quán cuối cùng |
| Độ phức tạp | Thấp | Cao: mạng, cấu hình, khởi động theo thứ tự, giám sát |

Ranh giới được chọn theo tốc độ thay đổi và yêu cầu của từng phần. Menu ít thay đổi. Bếp cần realtime và ổn định giờ cao điểm. Thanh toán cần tách riêng để kiểm soát chặt hơn. Order là nơi điều phối trạng thái đơn.

Với quy mô đồ án, monolith làm nhanh hơn. Nhóm chọn microservice vì yêu cầu của môn. Khi bảo vệ, cần nêu được cả ưu điểm lẫn nhược điểm.

## 4. Cách các service giao tiếp (Chương 2)

| Tình huống | Kiểu | Lý do |
|---|---|---|
| order kiểm tra bàn, món, giá và tình trạng còn hàng trước khi lưu đơn | Đồng bộ (OpenFeign) | Cần câu trả lời ngay. Nếu hết món, khách phải biết trước khi đơn được tạo |
| table xin token khách sau khi xác thực QR | Đồng bộ (OpenFeign) | Khách đang chờ để vào menu |
| payment lấy tổng tiền đơn trước khi thu | Đồng bộ (OpenFeign) | Cần số liệu hiện tại của đơn, không dùng bản sao cũ |
| order báo bếp có đơn mới | Bất đồng bộ (RabbitMQ) | Order không cần chờ bếp. Nếu màn bếp tắt, tin nằm trong queue đến khi bếp bật lại |
| bếp đổi trạng thái, order cập nhật | Bất đồng bộ (RabbitMQ) | Mỗi bên cập nhật phần của mình |
| thanh toán thành công: order chuyển PAID, table đóng phiên | Bất đồng bộ (RabbitMQ), Saga choreography | Không có service điều phối; nhất quán cuối cùng |
| màn bếp nhận đơn mới ngay | Realtime (SSE) | Server đẩy một chiều xuống trình duyệt |
| khách thấy trạng thái món đổi | Realtime (SSE) | Như trên |

Chọn SSE thay WebSocket vì luồng dữ liệu chỉ đi một chiều. Thao tác của bếp và khách gửi bằng REST thông thường. WebSocket hai chiều cần thêm cấu hình, chỉ đáng dùng khi client phải gửi liên tục qua cùng kênh. Chi tiết và hạn chế của SSE nằm ở `00-quyet-dinh.md`, mục 9.

Rủi ro của gọi đồng bộ: nếu menu-service không phản hồi, việc đặt món thất bại. Nên đặt timeout cho Feign từ đầu. Retry và circuit breaker là phần tùy chọn ở Giai đoạn 7.

## 5. Đối chiếu yêu cầu của đề

| Yêu cầu của đề | Thành phần trong thiết kế | Ghi chú |
|---|---|---|
| Spring Boot | Mọi service | Spring Boot 3.5.0, Java 21 |
| Kiến trúc microservice | 9 module: discovery, config, gateway và 6 service nghiệp vụ | Mục 2 |
| Frontend | React với Vite: khách, bếp, admin | Giai đoạn 8. Chỉ gọi qua gateway |
| SQL | PostgreSQL 16, 6 database | `02-er.md` |
| NoSQL | Redis | Cache, giỏ hàng, rate limit, blacklist |
| JWT Security | auth-service cấp token; gateway kiểm tra; service bên trong kiểm tra role | Giai đoạn 5 |
| Phân quyền | ADMIN, STAFF, KITCHEN; CUSTOMER là mở rộng | `00-quyet-dinh.md`, mục 11 |
| Eureka Server | discovery-server | Mục 2 |
| API Gateway | Spring Cloud Gateway, điểm vào duy nhất | Mục 2 |
| Load balancing và scaling | Route `lb://`; chạy 2 instance của menu-service | Mục 6, điểm cần xác nhận |
| OpenFeign | order gọi table và menu; table gọi auth; payment gọi order | Mục 4 |
| RabbitMQ | Exchange `coffee.events` | Mục 4 |
| Logging và Error Handling | Log theo mức; ProblemDetail qua @RestControllerAdvice | `00-quyet-dinh.md`, mục 16 |
| Rate Limiting | RequestRateLimiter ở gateway, lưu trên Redis, trả 429 | Giai đoạn 5 |
| Caching | `@Cacheable` cho menu, lưu trên Redis | Giai đoạn 7: đo trước và sau khi bật cache |
| Docker | docker-compose cho mọi thành phần | Giai đoạn 9 |
| Availability (tùy chọn) | Timeout, retry, circuit breaker bằng Resilience4j | Giai đoạn 7 |
| Báo cáo, demo, phản biện | Thư mục `docs/`, `nhat-ky.md` | Giai đoạn 10 |

## 6. Quyết định của nhóm trong tài liệu này

- **Giỏ hàng thuộc order-service (Nhóm đề xuất).** Giỏ lưu trên Redis theo phiên bàn. Khi khách gửi đơn, giỏ chuyển thành `order_items` trong `order_db`. Lý do: order đã giữ thông tin đơn, không cần thêm một service chỉ để quản lý giỏ.
- **Instance thứ hai của menu-service (Nhóm đề xuất).** Dùng để chứng minh load balancing. Chạy instance này ở cổng 8100. Cổng 8100 cần bổ sung vào bảng quy hoạch cổng ở `00-quyet-dinh.md`, mục 21.
- **Gateway đọc Redis (Nhóm đề xuất).** Gateway kiểm tra blacklist token và rate limit trên Redis. auth-service ghi token vào blacklist khi đăng xuất.

## 7. Điều cần xác nhận

1. Giỏ hàng thuộc order-service như mục 6?
2. Cổng 8100 cho instance thứ hai của menu-service có được bổ sung vào mục 21?
