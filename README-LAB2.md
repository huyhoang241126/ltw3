# BÁO CÁO LAB 2 – GIAO TIẾP ĐỒNG BỘ GIỮA CÁC MICROSERVICE VỚI SPRING CLOUD OPENFEIGN

- **Môn học:** Lập trình Web (Microservice)
- **Lớp:** `CCQ2411E`
- **Thành viên A:** Trần Đinh Huy Hoàng – MSSV: `2124110144`
- **Thành viên B:** Dương Hoàng Sơn – MSSV: `2124110173`
- **Công nghệ giao tiếp đồng bộ lựa chọn:** **Spring Cloud OpenFeign**

---

## MỤC LỤC BÁO CÁO (THEO ĐÚNG 4 YÊU CẦU NỘP `Hovaten_Mssv_Lab2.docx`)

1. [Phần 1. Cấu trúc Project và các Service được bổ sung, chỉnh sửa](#phần-1-cấu-trúc-project-và-các-service-được-bổ-sung-chỉnh-sửa)
2. [Phần 2. Nội dung tìm hiểu từ Documentation, Nguồn tham khảo và Lý do chọn công nghệ](#phần-2-nội-dung-tìm-hiểu-từ-documentation-nguồn-tham-khảo-và-lý-do-chọn-công-nghệ)
3. [Phần 3. Các bước thực hiện và giải thích cách áp dụng vào dự án](#phần-3-các-bước-thực-hiện-và-giải-thích-cách-áp-dụng-vào-dự-án)
4. [Phần 4. Kịch bản và Kết quả kiểm thử từng chức năng bằng Postman](#phần-4-kịch-bản-và-kết-quả-kiểm-thử-từng-chức-năng-bằng-postman)

---

## PHẦN 1. CẤU TRÚC PROJECT VÀ CÁC SERVICE ĐƯỢC BỔ SUNG, CHỈNH SỬA

### 1.1. Tổng quan kiến trúc mở rộng ở Lab 2
Kế thừa hai service từ Lab 1 (**Product/Menu Service** và **Order Service**), ở Lab 2 hệ thống được bổ sung thêm **User Service** có cơ sở dữ liệu độc lập (`user_db`) để quản lý thông tin khách hàng.

Khi khách gửi yêu cầu đặt đơn hàng gồm nhiều sản phẩm (`POST /orders`), **Order Service** sử dụng **Spring Cloud OpenFeign** để thực hiện **2 bước xác minh đồng bộ** trước khi lưu đơn:
1. Gọi `GET /users/{id}` sang **User Service** để kiểm tra khách hàng có tồn tại và đang hoạt động hay không.
2. Gọi `GET /products/{id}` sang **Product/Menu Service** cho từng sản phẩm trong danh sách đặt để kiểm tra sản phẩm hợp lệ, lấy tên và đơn giá gốc tại thời điểm đặt.
3. Chỉ khi **cả khách hàng lẫn toàn bộ sản phẩm trong đơn đều hợp lệ**, Order Service mới tính tổng tiền (`totalAmount`) và lưu `Order` cùng danh sách `OrderItem` vào `order_db`. Nếu bất kỳ bước xác minh nào thất bại hoặc service đích không phản hồi, Order Service trả mã lỗi tương ứng và **tuyệt đối không lưu đơn hàng**.

```text
Khách hàng / Postman
        │
        │  POST /orders (userId, items: [{productId, quantity}, ...])
        ▼
┌─────────────────────────┐
│      order-service      │────── (1) OpenFeign: GET /users/{id} ──────►┌─────────────────────────┐
│       (order_db)        │                                             │      user-service       │
│                         │────── (2) OpenFeign: GET /products/{id} ───►│       (user_db)         │
└─────────────────────────┘                                             └─────────────────────────┘
        │                                                               ┌─────────────────────────┐
        ▼                                                               │ product / menu-service  │
   Lưu orders &                                                         │  (product_db / menu_db) │
   order_items                                                          └─────────────────────────┘
```

### 1.2. Bảng phân bổ các Microservice và Cơ sở dữ liệu (`Database per Service`)

| Tên Service | Trạng thái ở Lab 2 | Cơ sở dữ liệu riêng | Bảng sở hữu | Cổng (Lab / Đồ án) | Trách nhiệm chính |
|---|---|---|---|---|---|
| **user-service** | **Bổ sung mới** | `user_db` | `users` | `8083` *(hoặc `8091`)* | Quản lý thông tin khách hàng (`id`, `fullName`, `email`, `phone`, `active`); cung cấp API `GET /users/{id}` |
| **product-service** *(menu-service)* | Kế thừa từ Lab 1 | `product_db` *(`menu_db`)* | `categories`, `products` | `8081` *(hoặc `8093`)* | Quản lý danh mục và sản phẩm (`id`, `name`, `price`, `available`); cung cấp API `GET /products/{id}` |
| **order-service** | **Chỉnh sửa, nâng cấp** | `order_db` | `orders`, `order_items` | `8082` *(hoặc `8094`)* | Tích hợp **OpenFeign** (`UserClient`, `ProductClient`), xác minh người dùng & nhiều sản phẩm, chụp tên/giá lúc đặt, tính tổng tiền và lưu đơn |

### 1.3. Cấu trúc cây thư mục Project (Các phần bổ sung & chỉnh sửa)

```text
coffee-qr-order/ (hoặc microservice-demo/)
├── pom.xml                                      [CHỈNH SỬA] Khai báo thêm module user-service và BOM spring-cloud-dependencies
├── product-service/ (hoặc menu-service/)        [GIỮ NGUYÊN TỪ LAB 1]
│   ├── pom.xml
│   └── src/main/
│       ├── java/.../Product.java, Category.java, ProductController.java
│       └── resources/application.yml, data.sql
├── user-service/                                [BỔ SUNG MỚI Ở LAB 2]
│   ├── pom.xml                                  (spring-boot-starter-web, spring-boot-starter-data-jpa, h2)
│   └── src/main/
│       ├── java/com/example/userservice/
│       │   ├── UserServiceApplication.java      (Class khởi chạy User Service)
│       │   ├── User.java                        (Entity bảng users: id, fullName, email, phone, active)
│       │   ├── UserRepository.java              (JpaRepository truy vấn user_db)
│       │   └── UserController.java              (GET /users, GET /users/{id}, POST /users)
│       └── resources/
│           ├── application.yml                  (Cấu hình cổng và database riêng user_db)
│           └── data.sql                         (Dữ liệu khách hàng mẫu)
└── order-service/                               [CHỈNH SỬA & NÂNG CẤP Ở LAB 2]
    ├── pom.xml                                  [CHỈNH SỬA] Thêm dependency spring-cloud-starter-openfeign
    └── src/main/
        ├── java/com/example/orderservice/
        │   ├── OrderServiceApplication.java     [CHỈNH SỬA] Thêm annotation @EnableFeignClients
        │   ├── UserClient.java                  [BỔ SUNG MỚI] @FeignClient gọi GET /users/{id}
        │   ├── ProductClient.java               [BỔ SUNG MỚI] @FeignClient gọi GET /products/{id}
        │   ├── Order.java                       [CHỈNH SỬA] Thêm trường userId, customerName, customerPhone, totalAmount
        │   ├── OrderItem.java                   (Lưu productId, productName, unitPrice, quantity, lineTotal)
        │   ├── OrderRepository.java
        │   └── OrderController.java             [CHỈNH SỬA] Xác minh User + danh sách Product qua Feign, xử lý lỗi 400/404/503
        └── resources/
            └── application.yml                  [CHỈNH SỬA] Cấu hình URL Feign client và connectTimeout / readTimeout
```

> **[Vị trí chèn Hình 1 trong file Word]:** *Chụp ảnh cây thư mục project trên IDE hiển thị rõ 3 module (`product-service`/`menu-service`, `user-service`, `order-service`) và các file `UserClient.java`, `ProductClient.java`.*

---

## PHẦN 2. NỘI DUNG TÌM HIỂU TỪ DOCUMENTATION, NGUỒN THAM KHẢO VÀ LÝ DO CHỌN CÔNG NGHỆ

### 2.1. So sánh các công nghệ giao tiếp đồng bộ trong hệ sinh thái Spring
Khi một microservice cần gọi REST API của một microservice khác theo mô hình đồng bộ (*synchronous HTTP request–response*), Spring cung cấp 4 lựa chọn phổ biến:

| Tiêu chí | `RestTemplate` | `RestClient` *(Spring 6.1+)* | `HTTP Service Client` *(`@HttpExchange`)* | `Spring Cloud OpenFeign` *(Lựa chọn)* |
|---|---|---|---|---|
| **Phong cách lập trình** | Imperative (gọi thủ công từng bước URL, method, ép kiểu response) | Fluent API hiện đại, đồng bộ, thay thế cho `RestTemplate` | Khai báo qua interface của Spring 6, nhưng cần tự tạo bean `HttpServiceProxyFactory` | **Declarative (Khai báo hoàn toàn bằng Interface + Annotation `@FeignClient`)** |
| **Lượng mã lặp (Boilerplate)** | Nhiều (phải tự nối chuỗi URL, tự truyền path variable, tự đóng gói request) | Trung bình (dùng chuỗi hàm `.get().uri(...).retrieve().body(...)`) | Ít, nhưng vẫn phải viết code khởi tạo proxy bean trong `@Configuration` | **Rất ít** (chỉ khai báo interface giống hệt `@RestController`, Spring tự sinh class thực thi lúc runtime) |
| **Tích hợp hệ sinh thái Spring Cloud** | Phải gắn `@LoadBalanced` thủ công | Phải cấu hình `RestClient.Builder` kèm `@LoadBalanced` | Không tích hợp trực tiếp với Eureka / Config properties của Spring Cloud | **Tích hợp sẵn (Out-of-the-box) với Eureka Discovery, Spring Cloud LoadBalancer và Circuit Breaker** |
| **Cấu hình Timeout & Xử lý lỗi** | Phải cấu hình qua `ClientHttpRequestFactory` bằng code Java | Cấu hình qua `RequestFactory` bằng code Java | Cấu hình qua `RestClient` / `WebClient` bên dưới | **Cấu hình trực tiếp trong `application.yml` (`connectTimeout`, `readTimeout`) theo từng service** |
| **Khuyến nghị của Spring** | Đã ở chế độ bảo trì (*Maintenance mode*), không khuyến khích cho dự án mới | Khuyến nghị cho lời gọi HTTP đơn lẻ trong Spring Framework thuần | Phù hợp cho ứng dụng không dùng Spring Cloud | **Khuyến nghị hàng đầu cho kiến trúc Microservice dùng Spring Cloud** |

### 2.2. Lý do nhóm lựa chọn Spring Cloud OpenFeign
Nhóm quyết định chọn **Spring Cloud OpenFeign** cho `order-service` vì 4 lý do cốt lõi sau:
1. **Lập trình hướng khai báo (Declarative REST Client):** Theo *Spring in Action (6th ed., mục 7.3)* và *Spring Cloud OpenFeign 4.1 Reference*, thay vì phải viết code gọi HTTP cấp thấp bằng `RestTemplate` hay `RestClient`, lập trình viên chỉ cần định nghĩa một Java `interface` gắn `@FeignClient` và dùng lại chính các annotation quen thuộc của Spring MVC (`@GetMapping`, `@PathVariable`, `@RequestParam`). Điều này giúp code ở `OrderController` ngắn gọn, dễ đọc như đang gọi một phương thức Java nội bộ.
2. **Quản lý cấu hình tập trung bằng thuộc tính (Configuration Properties):** Đường dẫn URL của `user-service`, `product-service` cũng như thời gian chờ kết nối (`connectTimeout`) và thời gian chờ đọc dữ liệu (`readTimeout`) đều được khai báo hoàn toàn trong `application.yml` mà không cần sửa code Java.
3. **Phân loại lỗi HTTP rõ ràng qua `FeignException`:** Khi `user-service` hoặc `product-service` trả về mã lỗi `404 Not Found`, OpenFeign tự động ném ra ngoại lệ chuyên biệt `FeignException.NotFound`. Khi service đích bị tắt hoặc quá thời gian chờ (*timeout*), OpenFeign ném ra `RetryableException`. Nhờ đó `order-service` dễ dàng phân biệt lỗi dữ liệu đầu vào (`400`/`404`) với lỗi hạ tầng mạng (`503 Service Unavailable`) để ngăn chặn việc lưu đơn hàng lỗi.
4. **Sẵn sàng mở rộng sang Service Discovery và Load Balancing:** Khi nâng cấp lên môi trường Eureka Server và API Gateway của đồ án, `@FeignClient(name = "user-service")` tự động tìm địa chỉ service qua Eureka và cân bằng tải bằng *Spring Cloud LoadBalancer* mà không phải viết lại logic gọi API.

### 2.3. Nội dung tìm hiểu chi tiết từ Documentation

#### A. Dependency và quản lý phiên bản (BOM)
Theo tài liệu *Spring Cloud Release Train Compatibility*, phiên bản Spring Cloud phải tương thích với phiên bản Spring Boot đang sử dụng:
- Với **Spring Boot 3.3.x** (ví dụ `3.3.5`): dùng **Spring Cloud `2023.0.x`** (tên mã *Leyton*, chứa **Spring Cloud OpenFeign 4.1.x**).
- Với **Spring Boot 3.5.x** (ví dụ `3.5.0` trong đồ án chính): dùng **Spring Cloud `2025.0.0`** (chứa **Spring Cloud OpenFeign 4.3.x**).

Để không phải chỉ định phiên bản thủ công cho từng thư viện con, ta khai báo khối `<dependencyManagement>` nhập BOM (*Bill of Materials*) `spring-cloud-dependencies` ở `pom.xml`, sau đó thêm dependency `spring-cloud-starter-openfeign` vào `order-service/pom.xml`:

```xml
<!-- 1. Quản lý phiên bản bằng BOM của Spring Cloud -->
<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>org.springframework.cloud</groupId>
            <artifactId>spring-cloud-dependencies</artifactId>
            <version>${spring-cloud.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>

<!-- 2. Dependency khai báo trong order-service/pom.xml -->
<dependency>
    <groupId>org.springframework.cloud</groupId>
    <artifactId>spring-cloud-starter-openfeign</artifactId>
</dependency>
```

#### B. Cách kích hoạt và khai báo Client (`@EnableFeignClients` & `@FeignClient`)
Theo *Spring Cloud OpenFeign Reference Documentation*:
- **`@EnableFeignClients`:** Đặt tại class khởi chạy chính (`OrderServiceApplication`). Khi ứng dụng khởi động, Spring sẽ quét tất cả các interface có gắn `@FeignClient` trong package để tạo Dynamic Proxy Bean nạp vào IoC Container.
- **`@FeignClient`:** Đặt trên interface đại diện cho service đích. Các thuộc tính quan trọng gồm:
  - `name` (hoặc `value`): Tên định danh logic của service đích (dùng để ánh xạ cấu hình trong `application.yml` hoặc tra cứu tên service trên Eureka).
  - `url`: Địa chỉ cơ sở (*Base URL*) của service đích khi gọi trực tiếp hoặc lấy từ biến cấu hình (ví dụ `url = "${user.service.url}"`).
  - `path`: Tiền tố đường dẫn chung cho mọi phương thức trong interface (nếu có).

#### C. Cấu hình Timeout từ *OpenFeign Configuration Properties*
Trong kiến trúc microservice, nếu `user-service` hoặc `product-service` bị treo mà `order-service` không đặt giới hạn thời gian chờ (*timeout*), các luồng xử lý (*threads*) của `order-service` sẽ bị giữ chặt dẫn đến lỗi dây chuyền (*cascading failure*). Theo tài liệu *OpenFeign Configuration Properties*, ta cấu hình 2 thông số:
- `connectTimeout`: Thời gian tối đa (mili-giây) chờ thiết lập kết nối TCP tới service đích (ví dụ `3000` ms = 3 giây).
- `readTimeout`: Thời gian tối đa (mili-giây) chờ service đích xử lý và trả dữ liệu về sau khi đã kết nối (ví dụ `5000` ms = 5 giây).

```yaml
spring:
  cloud:
    openfeign:
      client:
        config:
          default:
            connectTimeout: 3000
            readTimeout: 5000
            loggerLevel: basic
```

#### D. Cơ chế xử lý lỗi (`ErrorDecoder` & `FeignException`)
Mặc định, khi service đích trả về mã HTTP `4xx` hoặc `5xx`, bộ giải mã lỗi mặc định (`ErrorDecoder.Default`) của OpenFeign sẽ chuyển đổi response thành các lớp con của `FeignException`:
- `FeignException.NotFound` (HTTP `404`): Ném ra khi gọi `GET /users/{id}` hoặc `GET /products/{id}` với ID không tồn tại.
- `FeignException.BadRequest` (HTTP `400`) / `FeignException.Conflict` (HTTP `409`).
- `feign.RetryableException`: Ném ra khi không thể kết nối tới cổng của service đích (`Connection refused`) hoặc quá thời gian `connectTimeout` / `readTimeout`.

### 2.4. Tài liệu tham khảo đã sử dụng
1. **Spring Cloud OpenFeign – Reference Documentation:** *Declarative REST Client: Feign (`@FeignClient`, `@EnableFeignClients`, Overriding Feign Defaults, Timeout Handling)* – https://docs.spring.io/spring-cloud-openfeign/reference/spring-cloud-openfeign.html
2. **Spring Cloud OpenFeign – Appendix: Configuration Properties:** *Tra cứu thuộc tính `spring.cloud.openfeign.client.config.*`* – https://docs.spring.io/spring-cloud-openfeign/reference/appendix.html
3. **Spring Cloud Release Train Documentation:** *Bảng tương thích phiên bản Spring Cloud BOM với Spring Boot 3.x* – https://spring.io/projects/spring-cloud
4. **Spring Framework 6.1 Reference Documentation – REST Clients (`RestClient` & `HTTP Interfaces`):** *Tài liệu đối chiếu các giải pháp thay thế* – https://docs.spring.io/spring-framework/reference/integration/rest-clients.html
5. **Craig Walls (2022), *Spring in Action* (6th Edition), Manning Publications:** *Mục 7.3 – Consuming REST services, tr. 180–185.*

---

## PHẦN 3. CÁC BƯỚC THỰC HIỆN VÀ GIẢI THÍCH CÁCH ÁP DỤNG VÀO DỰ ÁN

### Bước 1. Xây dựng `user-service` với cơ sở dữ liệu riêng (`user_db`)

#### 1.1. Cấu hình `user-service/src/main/resources/application.yml`
Mỗi microservice sở hữu một database độc lập. `user-service` kết nối tới database `user_db` và chạy ở cổng riêng (không dùng chung `product_db` hay `order_db`):

```yaml
server:
  port: 8083

spring:
  application:
    name: user-service
  datasource:
    url: jdbc:h2:mem:user_db;DB_CLOSE_DELAY=-1
    driverClassName: org.h2.Driver
    username: sa
    password: ""
  jpa:
    hibernate:
      ddl-auto: update
    defer-datasource-initialization: true
  sql:
    init:
      mode: always
  h2:
    console:
      enabled: true
      path: /h2-console
```

#### 1.2. Entity `User.java` và `UserRepository.java`
Bảng `users` lưu thông tin định danh khách hàng gồm `id`, `fullName`, `email`, `phone` và trạng thái tài khoản `active`:

```java
package com.example.userservice;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;

@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 100)
    @JsonProperty("full_name")
    private String fullName;

    @Column(nullable = false, unique = true, length = 120)
    private String email;

    @Column(length = 20)
    private String phone;

    @Column(nullable = false)
    private Boolean active = true;

    public User() {}

    // Getters và Setters...
}
```

#### 1.3. REST API lấy thông tin người dùng theo ID (`UserController.java`)
Khi `order-service` gọi `GET /users/{id}`, nếu tìm thấy người dùng sẽ trả về `200 OK` kèm đối tượng JSON; nếu không tồn tại sẽ trả về `404 Not Found`:

```java
@RestController
@RequestMapping("/users")
public class UserController {

    private final UserRepository userRepository;

    public UserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping
    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getUserById(@PathVariable Long id) {
        return userRepository.findById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "Không tìm thấy người dùng với id = " + id)));
    }

    @PostMapping
    public ResponseEntity<User> createUser(@RequestBody User user) {
        user.setId(null);
        return ResponseEntity.status(HttpStatus.CREATED).body(userRepository.save(user));
    }
}
```

#### 1.4. Dữ liệu khởi tạo mẫu (`user-service/src/main/resources/data.sql`)
```sql
INSERT INTO users (full_name, email, phone, active)
VALUES ('Trần Đinh Huy Hoàng', 'hoang.tran@coffeeqr.vn', '0901234567', TRUE);

INSERT INTO users (full_name, email, phone, active)
VALUES ('Dương Hoàng Sơn', 'son.duong@coffeeqr.vn', '0907654321', TRUE);
```

---

### Bước 2. Cấu hình OpenFeign trong `order-service`

#### 2.1. Bật `@EnableFeignClients` tại `OrderServiceApplication.java`
```java
@SpringBootApplication
@EnableFeignClients // Quét và khởi tạo các interface @FeignClient
public class OrderServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(OrderServiceApplication.class, args);
    }
}
```

#### 2.2. Khai báo URL và Timeout trong `order-service/src/main/resources/application.yml`
```yaml
user:
  service:
    url: http://localhost:8083

product:
  service:
    url: http://localhost:8081 # (hoặc http://localhost:8093 đối với menu-service)

spring:
  cloud:
    openfeign:
      client:
        config:
          default:
            connectTimeout: 3000
            readTimeout: 5000
```

---

### Bước 3. Xây dựng 2 Feign Client (`UserClient` và `ProductClient`) tại `order-service`

#### 3.1. `UserClient.java` (Giao tiếp đồng bộ với `user-service`)
```java
package com.example.orderservice;

import com.fasterxml.jackson.annotation.JsonAlias;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(name = "user-service", url = "${user.service.url}")
public interface UserClient {

    @GetMapping("/users/{id}")
    UserDto getUserById(@PathVariable("id") Long id);

    class UserDto {
        private Long id;
        @JsonAlias({"full_name", "fullName"})
        private String fullName;
        private String email;
        private String phone;
        private Boolean active;

        // Getters và Setters...
    }
}
```

#### 3.2. `ProductClient.java` / `MenuClient.java` (Giao tiếp đồng bộ với `product-service` / `menu-service`)
```java
package com.example.orderservice;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(name = "product-service", url = "${product.service.url}")
public interface ProductClient {

    @GetMapping("/products/{id}")
    ProductDto getProductById(@PathVariable("id") Long id);

    class ProductDto {
        private Long id;
        private String name;
        private Long price;
        private Boolean available;

        // Getters và Setters...
    }
}
```

---

### Bước 4. Cải tiến luồng đặt hàng nhiều sản phẩm trong `OrderController.java`

Khi nhận request `POST /orders`, `OrderController` thực hiện tuần tự 4 bước kiểm soát chặt chẽ để đảm bảo tính toàn vẹn dữ liệu giữa 3 service:

```java
@PostMapping("/orders")
public ResponseEntity<?> createOrder(@RequestBody CreateOrderRequest request) {
    // 1. Kiểm tra dữ liệu đầu vào cơ bản
    if (request.getUserId() == null) {
        return ResponseEntity.badRequest()
                .body(Map.of("error", "Thiếu thông tin người đặt hàng (user_id)"));
    }
    if (request.getItems() == null || request.getItems().isEmpty()) {
        return ResponseEntity.badRequest()
                .body(Map.of("error", "Đơn hàng phải có ít nhất 1 sản phẩm"));
    }

    // 2. Gọi đồng bộ sang User Service qua OpenFeign để xác minh khách hàng
    UserClient.UserDto user;
    try {
        user = userClient.getUserById(request.getUserId());
        if (user == null || Boolean.FALSE.equals(user.getActive())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Tài khoản người dùng không hợp lệ hoặc đã bị khóa"));
        }
    } catch (FeignException.NotFound e) {
        // Không tìm thấy user -> Trả lỗi 400 và KHÔNG lưu đơn
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("error", "Xác minh thất bại: Người dùng không tồn tại (user_id = " + request.getUserId() + ")"));
    } catch (RetryableException e) {
        // User Service bị tắt hoặc quá timeout -> Trả lỗi 503 và KHÔNG lưu đơn
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("error", "User Service hiện không phản hồi, vui lòng thử lại sau"));
    }

    // 3. Khởi tạo Order và duyệt từng sản phẩm gọi sang Product/Menu Service
    Order order = new Order();
    order.setUserId(user.getId());
    order.setCustomerName(user.getFullName()); // Chụp tên khách hàng từ User Service
    order.setCreatedAt(LocalDateTime.now());

    long totalAmount = 0L;

    for (OrderItemRequest itemReq : request.getItems()) {
        if (itemReq.getQuantity() == null || itemReq.getQuantity() <= 0) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Số lượng sản phẩm phải lớn hơn 0"));
        }
        try {
            ProductClient.ProductDto product = productClient.getProductById(itemReq.getProductId());
            if (Boolean.FALSE.equals(product.getAvailable())) {
                return ResponseEntity.status(HttpStatus.CONFLICT)
                        .body(Map.of("error", "Sản phẩm '" + product.getName() + "' hiện đã hết hàng"));
            }

            long lineTotal = product.getPrice() * itemReq.getQuantity();

            OrderItem item = new OrderItem();
            item.setProductId(product.getId());
            item.setProductName(product.getName()); // Chụp tên sản phẩm tại thời điểm đặt
            item.setUnitPrice(product.getPrice());  // Chụp đơn giá tại thời điểm đặt
            item.setQuantity(itemReq.getQuantity());
            item.setLineTotal(lineTotal);
            order.addItem(item);

            totalAmount += lineTotal;
        } catch (FeignException.NotFound e) {
            // Có bất kỳ sản phẩm nào không tồn tại -> Hủy toàn bộ, KHÔNG lưu đơn
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "Xác minh thất bại: Sản phẩm không tồn tại (product_id = " + itemReq.getProductId() + ")"));
        } catch (RetryableException e) {
            // Product Service không phản hồi -> Trả 503 và KHÔNG lưu đơn
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "Product Service hiện không phản hồi, không thể tạo đơn hàng"));
        }
    }

    // 4. Khi tất cả xác minh đều thành công: Gán tổng tiền và lưu vào order_db
    order.setTotalAmount(totalAmount);
    Order savedOrder = orderRepository.save(order);
    return ResponseEntity.status(HttpStatus.CREATED).body(savedOrder);
}
```

**Giải thích nguyên tắc thiết kế quan trọng:**
- Lệnh `orderRepository.save(order)` chỉ được gọi ở **cuối cùng** sau khi vòng lặp kiểm tra toàn bộ sản phẩm và bước kiểm tra người dùng đã hoàn tất mà không ném ngoại lệ. Nhờ vậy, nếu đơn hàng có 3 món mà món thứ 3 có `product_id` sai, cả đơn hàng đều bị từ chối và không có bản ghi rác nào bị lưu vào `order_db`.
- Bảng `orders` lưu `user_id` kèm bản sao `customer_name`, bảng `order_items` lưu `product_id` kèm bản sao `product_name` và `unit_price`. Không sử dụng khóa ngoại (`FOREIGN KEY`) chéo giữa `order_db`, `user_db` và `product_db`.

---

## PHẦN 4. KỊCH BẢN VÀ KẾT QUẢ KIỂM THỬ TỪNG CHỨC NĂNG BẰNG POSTMAN

### 4.1. Bảng tổng hợp các kịch bản kiểm thử bắt buộc

| STT | Kịch bản kiểm thử | Method & URL | Dữ liệu gửi (Body) | Mã HTTP mong đợi | Kết quả thực tế & Kiểm chứng Database |
|---|---|---|---|---|---|
| **1** | Lấy thông tin người dùng hợp lệ | `GET /users/1` | *(Không có)* | `200 OK` | Trả về JSON của user `id = 1` (`Trần Đinh Huy Hoàng`, `active = true`) |
| **2** | Lấy người dùng không tồn tại | `GET /users/9999` | *(Không có)* | `404 Not Found` | Trả về JSON thông báo lỗi không tìm thấy người dùng `id = 9999` |
| **3** | **Đặt hàng thành công (Đơn nhiều sản phẩm)** | `POST /orders` | `user_id = 1`, `items`: `[{product_id: 1, quantity: 2}, {product_id: 2, quantity: 1}]` | `201 Created` | Xác minh User 1 và Product 1, 2 thành công; tính đúng `total_amount = 82000`; lưu 1 dòng vào `orders` và 2 dòng vào `order_items` |
| **4** | **Dữ liệu không hợp lệ – Người dùng không tồn tại** | `POST /orders` | `user_id = 9999`, `items`: `[{product_id: 1, quantity: 1}]` | `400 Bad Request` | `user-service` trả `404` -> `order-service` bắt `FeignException.NotFound`, trả lỗi `400` và **không lưu đơn** |
| **5** | **Dữ liệu không hợp lệ – Sản phẩm không tồn tại** | `POST /orders` | `user_id = 1`, `items`: `[{product_id: 1, quantity: 2}, {product_id: 9999, quantity: 1}]` | `400 Bad Request` | Món 1 hợp lệ nhưng món 2 trả `404` -> hủy toàn bộ yêu cầu, trả `400` và **không lưu đơn** |
| **6** | **Service không phản hồi – Tắt `user-service` hoặc `product-service`** | `POST /orders` | `user_id = 1`, `items`: `[{product_id: 1, quantity: 1}]` *(khi đã tắt 1 service đích)* | `503 Service Unavailable` | OpenFeign ném `RetryableException`, `order-service` trả `503 Service Unavailable` và **không lưu đơn** |

---

### 4.2. Chi tiết dữ liệu Request và Response cho từng ảnh chụp Postman

#### Kịch bản 1: Kiểm tra API `user-service` (`GET /users/1` và `GET /users/9999`)
- **Request 1A (`200 OK`):** `GET http://localhost:8083/users/1`
```json
{
  "id": 1,
  "full_name": "Trần Đinh Huy Hoàng",
  "email": "hoang.tran@coffeeqr.vn",
  "phone": "0901234567",
  "active": true
}
```
- **Request 1B (`404 Not Found`):** `GET http://localhost:8083/users/9999`
```json
{
  "error": "Không tìm thấy người dùng với id = 9999"
}
```
> **[Vị trí chèn Hình 2 trong file Word]:** *Ảnh chụp Postman kết quả gọi `GET /users/1` (`200 OK`) và `GET /users/9999` (`404 Not Found`).*

---

#### Kịch bản 2: Đặt hàng thành công với nhiều sản phẩm (`POST /orders` → `201 Created`)
- **Request:** `POST http://localhost:8082/orders` *(hoặc `http://localhost:8094/orders`)*
- **Request Body:**
```json
{
  "user_id": 1,
  "items": [
    {
      "product_id": 1,
      "quantity": 2
    },
    {
      "product_id": 2,
      "quantity": 1
    }
  ]
}
```
- **Response (`201 Created`):**
  - Món 1 (`Cà phê đen đá`): `25000 * 2 = 50000`
  - Món 2 (`Bạc xỉu`): `32000 * 1 = 32000`
  - Tổng tiền (`total_amount`): `50000 + 32000 = 82000`
```json
{
  "id": 1,
  "user_id": 1,
  "customer_name": "Trần Đinh Huy Hoàng",
  "status": "PENDING",
  "total_amount": 82000,
  "created_at": "2026-11-27T21:55:00",
  "items": [
    {
      "id": 1,
      "product_id": 1,
      "product_name": "Cà phê đen đá",
      "unit_price": 25000,
      "quantity": 2,
      "line_total": 50000
    },
    {
      "id": 2,
      "product_id": 2,
      "product_name": "Bạc xỉu",
      "unit_price": 32000,
      "quantity": 1,
      "line_total": 32000
    }
  ]
}
```
> **[Vị trí chèn Hình 3 trong file Word]:** *Ảnh chụp Postman gọi `POST /orders` thành công (`201 Created`), hiển thị rõ tên khách hàng lấy từ `user-service`, tên + giá của 2 sản phẩm lấy từ `product-service` và tổng tiền `82000`.*

---

#### Kịch bản 3: Đặt hàng với dữ liệu không hợp lệ (Không lưu đơn khi xác minh thất bại)

**Trường hợp 3A – `user_id` không tồn tại (`user_id = 9999`):**
- **Request Body:**
```json
{
  "user_id": 9999,
  "items": [
    {
      "product_id": 1,
      "quantity": 2
    }
  ]
}
```
- **Response (`400 Bad Request`):**
```json
{
  "error": "Xác minh thất bại: Người dùng không tồn tại (user_id = 9999)"
}
```

**Trường hợp 3B – `product_id` không tồn tại (`product_id = 9999`):**
- **Request Body:**
```json
{
  "user_id": 1,
  "items": [
    {
      "product_id": 1,
      "quantity": 1
    },
    {
      "product_id": 9999,
      "quantity": 1
    }
  ]
}
```
- **Response (`400 Bad Request`):**
```json
{
  "error": "Xác minh thất bại: Sản phẩm không tồn tại (product_id = 9999)"
}
```
> **[Vị trí chèn Hình 4 & Hình 5 trong file Word]:** *Ảnh chụp Postman kết quả trả về `400 Bad Request` khi `user_id = 9999` và khi `product_id = 9999`, kèm ảnh gọi `GET /orders` chứng minh số lượng đơn trong database không tăng lên.*

---

#### Kịch bản 4: Kiểm thử khi Service đích không phản hồi (Tắt `product-service` hoặc `user-service`)
- **Thao tác:** Dừng tiến trình của `product-service` (hoặc `user-service`), sau đó gửi lại request `POST /orders` hợp lệ.
- **Response (`503 Service Unavailable`):**
```json
{
  "error": "Product Service hiện không phản hồi, không thể tạo đơn hàng"
}
```
- **Giải thích kết quả:** Khi service đích ngừng hoạt động, OpenFeign không kết nối được qua socket hoặc hết thời gian chờ (`connectTimeout` / `readTimeout`) nên ném ra `feign.RetryableException`. `OrderController` bắt ngoại lệ này, trả về mã `503 Service Unavailable` và không thực hiện lưu đơn hàng dở dang vào cơ sở dữ liệu.
> **[Vị trí chèn Hình 6 trong file Word]:** *Ảnh chụp Postman trả về `503 Service Unavailable` khi tắt `product-service` hoặc `user-service`.*

