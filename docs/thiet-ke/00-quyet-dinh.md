# 00 – Bảng Quyết Định Kiến Trúc & Phạm Vi Đồ Án

Tài liệu này tổng hợp các quyết định kỹ thuật của đồ án "Gọi món qua QR tại quán cà phê", ghi rõ nguồn của từng quyết định để thống nhất thiết kế và làm căn cứ trả lời phản biện.

**Quy ước cột Nguồn:**
- **Yêu cầu môn:** trích từ tài liệu Yêu cầu đồ án cuối kỳ.
- **Bài giảng:** trích từ slide môn học, ghi rõ chương.
- **Đề tài:** trích từ mô tả nghiệp vụ của đề tài.
- **Lab chương 1:** trích từ đề bài thực hành chương 1.
- **Nhóm đề xuất:** quyết định kỹ thuật do nhóm chọn; cần giải trình lý do trong báo cáo.

---

## 1. Bảng quyết định kỹ thuật (21 mục)

| STT | Hạng mục | Quyết định | Nguồn |
|---|---|---|---|
| 1 | Ngôn ngữ và build | Java 21; Maven multi-module (parent POM và các module con); Spring Boot 3.5.0; Spring Cloud 2025.0.0. | Spring Boot: Yêu cầu môn. Maven: Lab chương 1. Java 21, multi-module và phiên bản cụ thể: Nhóm đề xuất. |
| 2 | Service Discovery | Eureka Server. Các service tự đăng ký (register), gửi tín hiệu sống (heartbeat) và tìm nhau qua Eureka. | Yêu cầu môn; Bài giảng chương 3. |
| 3 | API Gateway | Spring Cloud Gateway là điểm vào duy nhất, định tuyến theo `lb://<tên-service>`. Không dùng Netflix Zuul và Ribbon: Zuul đã cũ, Spring khuyến nghị Spring Cloud Gateway; Ribbon được thay bằng Spring Cloud LoadBalancer. "Mô hình tham khảo" của đề dùng Zuul, Ribbon và Java 11 chỉ để tham khảo, không bắt buộc. | Yêu cầu môn; Bài giảng chương 3. Quyết định không dùng Zuul và Ribbon: Nhóm đề xuất. |
| 4 | Cấu hình tập trung | Config Server chạy chế độ `native`, đọc cấu hình từ `classpath:/config-repo`. Mật khẩu DB và khóa bí mật JWT đặt ở `config-server` hoặc biến môi trường, không ghi cứng trong mã nguồn. | Bài giảng chương 1 (slide "Config Server quản lý cấu hình tập trung"); slide giới thiệu môn ghi chương 5 là "Bảo mật và cấu hình tập trung". Cách triển khai: Nhóm đề xuất. |
| 5 | Cơ sở dữ liệu | PostgreSQL 16 trong một container Docker, gồm 6 database độc lập: `auth_db`, `table_db`, `menu_db`, `order_db`, `kitchen_db`, `payment_db`. Không có khóa ngoại giữa các database. Mỗi database có index cho khóa ngoại nội bộ của chính nó. | SQL: Yêu cầu môn. Database per service: Bài giảng chương 4. Gộp một container và đặt tên database: Nhóm đề xuất. |
| 6 | Tiền và chụp giá | Tiền lưu kiểu `BIGINT` theo VND, tránh sai số của số thực. Giá và tên món được chụp vào chi tiết đơn lúc đặt (`unit_price`, `product_name`), để sửa menu sau này không làm sai đơn cũ. | Chụp giá lúc đặt (`price_at_order_time`): Bài giảng chương 4. Kiểu `BIGINT`: Nhóm đề xuất. |
| 7 | Redis | Dùng cho 4 việc: (1) cache menu, (2) giỏ hàng theo phiên bàn, (3) rate limit ở API Gateway, (4) blacklist token đã đăng xuất. | NoSQL, Caching, Rate Limiting: Yêu cầu môn. Redis cho giỏ hàng và session: Bài giảng chương 4 bài 2. Bốn việc cụ thể và blacklist: Nhóm đề xuất. |
| 8 | Sự kiện (RabbitMQ) | RabbitMQ với topic exchange `coffee.events`. Năm routing key: `order.created`, `order.status.changed`, `payment.completed`, `payment.failed`, `order.cancelled`. Mỗi sự kiện mang `eventId` (UUID) để chống xử lý trùng. | RabbitMQ: Yêu cầu môn. Event-driven: Bài giảng chương 2. Tên exchange, routing key và `eventId`: Nhóm đề xuất. |
| 9 | Gọi đồng bộ và realtime | OpenFeign cho gọi đồng bộ giữa các service. SSE (Server-Sent Events) cho cập nhật realtime ở màn bếp và màn khách. **Hạn chế:** API `EventSource` của trình duyệt không gửi được header tùy ý, nên truyền token qua query string chỉ chấp nhận khi demo, và phải ghi rõ trong báo cáo. | OpenFeign: Yêu cầu môn. Realtime: Đề tài. Chọn SSE: Nhóm đề xuất. |
| 10 | Giao dịch phân tán (Saga) | Saga kiểu choreography: `order-service` và `payment-service` phối hợp qua sự kiện, không có service điều phối trung tâm. Khi thanh toán lỗi hoặc khách hủy đơn, có bước bù (compensating action). | Saga và eventual consistency: Bài giảng chương 4. Chi tiết các bước bù: Nhóm đề xuất. |
| 11 | JWT và phân quyền | `auth-service` cấp JWT. Ba role của đề: `ADMIN`, `STAFF`, `KITCHEN`. Thêm role `CUSTOMER` cho khách quét QR tại bàn, phải ghi rõ là phần mở rộng trong báo cáo. | JWT và ba role: Yêu cầu môn và Đề tài. Role `CUSTOMER`: Nhóm đề xuất. |
| 12 | Token khách (nội bộ) | Endpoint `POST /internal/auth/guest-token` do `table-service` gọi qua OpenFeign sau khi xác thực mã QR. API Gateway không route `/internal/**`. `docker-compose` không publish cổng của `auth-service` ra máy host. **Giới hạn:** các service khác trong mạng Docker vẫn gọi được endpoint này; phải ghi rõ trong báo cáo. | Nhóm đề xuất. |
| 13 | Mã QR trên bàn | Mã QR chứa `tableId` và `qr_secret` (chuỗi ngẫu nhiên, lưu trong `table_db`), để người ngoài không đoán được ID bàn và mở phiên trái phép. | Nhóm đề xuất. |
| 14 | Nguồn sự thật đơn hàng | `order-service` là nguồn sự thật về trạng thái đơn. `kitchen-service` giữ bản sao phiếu bếp để hiển thị và thao tác. | Nhóm đề xuất, bám nguyên lý database per service. |
| 15 | Schema cơ sở dữ liệu | Các file SQL trong `sql/` là nguồn sự thật cho cấu trúc bảng. Mỗi service đặt `spring.jpa.hibernate.ddl-auto: validate`, để Hibernate chỉ kiểm tra entity khớp với bảng, không tự tạo hay sửa bảng. | Nhóm đề xuất. |
| 16 | Logging và xử lý lỗi | Log theo mức INFO, WARN, ERROR. Mọi service trả lỗi theo chuẩn ProblemDetail (RFC 9457) qua `@RestControllerAdvice`. Mã HTTP có ý nghĩa rõ: 401, 403, 409, 429. | Logging & Error Handling: Yêu cầu môn. ProblemDetail: Nhóm đề xuất. |
| 17 | Docker | `docker-compose` chạy PostgreSQL, Redis, RabbitMQ, các microservice và frontend. Trong mạng container, các service gọi nhau bằng tên service, không dùng `localhost`. `depends_on` kèm `healthcheck`. | Yêu cầu môn. |
| 18 | Frontend | React với Vite, gồm 3 giao diện: khách trên điện thoại, màn hình bếp, trang quản trị. Frontend chỉ gọi API qua API Gateway. | React: Yêu cầu môn. Vite: Nhóm đề xuất. |
| 19 | Không dùng Spring Session | Hệ thống dùng JWT theo nguyên lý stateless, không lưu phiên đăng nhập trên server. **Ngoại lệ có chủ đích:** Redis giữ danh sách đen token đã đăng xuất, đến khi token hết hạn. Giỏ hàng lưu ở Redis; đơn hàng và trạng thái lưu ở PostgreSQL. Bài giảng chương 4 bài 2 có nhắc Spring Session, nên báo cáo phải giải thích lý do không dùng. | Nhóm đề xuất. |
| 20 | HTTPS | Không cấu hình HTTPS trong demo chạy local. Ghi nhận đây là hạn chế, đề xuất bật TLS ở reverse proxy khi triển khai thực tế. | Nhóm đề xuất. HTTPS có trong phần ôn tập Bài giảng chương 5. |
| 21 | Quy hoạch cổng | `discovery-server`: 8761; `config-server`: 8888; `api-gateway`: 8080; `auth-service`: 8091; `table-service`: 8092; `menu-service`: 8093; `order-service`: 8094; `kitchen-service`: 8095; `payment-service`: 8096. Tránh 8081 và 8082 của lab để không xung đột khi chạy đồng thời lab và đồ án. | Nhóm đề xuất. |

---

## 2. Phạm vi

**Loại trừ, không triển khai:**
- Kafka: đề cho phép RabbitMQ hoặc Kafka, nhóm chọn RabbitMQ.
- MongoDB: đề cho phép Redis hoặc MongoDB, nhóm chọn Redis.
- Kubernetes và triển khai lên cloud: không nằm trong yêu cầu bắt buộc.
- Cloud & Compute: tùy chọn của đề, hiện không làm.

**Tùy chọn, có thể làm ở Giai đoạn 7 nếu phần lõi đã ổn định:**
- Availability & Recovery: timeout, retry và circuit breaker bằng Resilience4j. Đề ghi "nếu có".

---

## 3. Các quyết định mở trong Giai đoạn 1

| Mã | Hạng mục | Quyết định | Nguồn | Trạng thái |
|---|---|---|---|---|
| M1 | Thời hạn token khách (TTL) | 4 giờ, đủ cho một lượt ngồi quán và không để token tồn tại quá lâu. | Nhóm đề xuất | Đã chốt |
| M2 | Số lần thử thanh toán tối đa cho một đơn | 3 lần, cho phép thử lại khi lỗi nhưng hạn chế spam giao dịch. | Nhóm đề xuất | Đã chốt |
| M3 | Bước 3 trong 6 bước thiết kế DB | Chưa có. Bài giảng chương 4 chỉ có Bước 1, 2, 4, 5, 6. Không tự điền, cần hỏi giảng viên trước khi hoàn thiện `02-er.md`. | Bài giảng chương 4 (thiếu) | Chờ xác nhận |

---

## 4. Ghi chú cho báo cáo

- **Số chương:** bài giảng đánh số theo tên file (Discovery là chương 3, Dữ liệu là chương 4), còn slide giới thiệu đánh ngược. Chọn một cách thống nhất trong báo cáo và hỏi giảng viên trước khi nộp.
- **Config Server:** slide chương 5 chỉ dạy JWT. Config Server chỉ được nhắc ở chương 1 và trong tên chương 5 của slide giới thiệu. Cần đọc tài liệu chính thức của Spring Cloud Config khi làm Giai đoạn 2.
- **Java trong pom:** pom của bản cũ (trong `ltw3.zip`) ghi `java.version` 17. Bản tạo mới ở Giai đoạn 2 dùng 21 theo mục 1.
- **Lab chương 1:** làm riêng ở `~/ltw3/microservice-demo`, không thuộc tài liệu này.
