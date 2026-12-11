# ltw3 / coffee-qr-order: quy tắc cho agent

## Mục tiêu
Nâng cấp `coffee-qr-order/` (Java 21, Spring Boot 3.5.0, Spring Cloud 2025.0.0, microservice) để có nghiệp vụ, mô hình dữ liệu và luồng màn hình của repo tham chiếu `laptrinhungdung/` (Laravel 13 + app mobile). **Giữ kiến trúc microservice của ltw3; chỉ chuyển nghiệp vụ, không chuyển công nghệ.** Phạm vi: backend + web React (khu Khách, Pha chế, Admin). Không port `mobile-app/`.

## Tài liệu: đọc đúng chỗ, đừng đọc hết mỗi lượt
- Đặc tả đích: `docs/thiet-ke/06-dac-ta-dich.md` (các mục B1–B12). Mỗi skill phase nói rõ cần đọc mục nào.
- Thiết kế sẵn có: `docs/thiet-ke/00-quyet-dinh.md`, `01-kien-truc.md`, `coffee-qr-order/sql/*.sql` (đã có `auth_db.sql`, `payment_db.sql`: tái sử dụng, không thiết kế lại).
- Repo tham chiếu: thư mục `laptrinhungdung/` trong project. **Chỉ đọc**, không sửa, không tạo file trong đó. Nếu không thấy thư mục này, dừng và nhờ người dùng thêm vào project; không tự `git clone` (sandbox không có mạng).
- Phase: skill `/ltw3-phase-0-khao-sat` đến `/ltw3-phase-9-docker-tai-lieu`. Chỉ làm phase người dùng yêu cầu.

## Quy tắc bất biến
1. Không phá Lab 1–4: 8 kịch bản Postman cũ phải còn đạt, trừ chỗ cố ý đổi (khi đó sửa Postman và ghi `docs/thiet-ke/nhat-ky.md`).
2. Giữ ID mẫu: `user id=1,2`; `product id=1..4` (`id=4` có `available=false`, kịch bản `409` dựa vào đó); bàn `B01..B03` và phiên `ACTIVE` ở `B01`. Dữ liệu mới thêm từ ID kế tiếp.
3. Database per service; không join chéo DB. Dữ liệu của service khác lấy qua Feign hoặc sự kiện.
4. Server tự tính tiền; bỏ qua mọi số tiền, đơn giá, phụ phí, mức giảm do client gửi.
5. Snapshot bất biến: tên món, đơn giá, tên nhóm/lựa chọn, phụ phí được chép cứng vào đơn.
6. Consumer RabbitMQ idempotent theo `eventId` (pattern `processed_events`). Event mới đều có `eventId` UUID.
7. Mọi cộng/trừ/hoàn điểm chạy trong một transaction có khóa bi quan và ghi một dòng `point_transactions`; số dư không bao giờ âm.
8. Không commit bí mật. Mật khẩu, JWT secret, thông tin ngân hàng nằm trong `.env`; chỉ cập nhật `.env.example`.
9. Một phase kết thúc khi: `mvn clean verify` xanh, `docker compose up -d --build` đủ `healthy`, đã commit.
10. Không bịa. README và code lệch nhau thì code là sự thật; ghi vào mục "Điểm lệch" của `docs/thiet-ke/05-anh-xa-laptrinhungdung.md`. Chức năng README có mà code gốc không có thì bỏ qua và ghi lại.
11. Chạy lẻ bằng H2 (profile `local`) vẫn phải dùng được; cú pháp riêng của PostgreSQL phải có phương án cho H2 hoặc tách theo profile.

## Cách làm việc
- Mỗi phase một hội thoại. Bắt đầu bằng kế hoạch, chờ người dùng duyệt rồi mới sửa file.
- Làm trên nhánh `feature/align-with-laptrinhungdung`; commit nhỏ, theo phase.
- Tiết kiệm quota: đọc theo phạm vi (đúng mục đặc tả, đúng file cần), không quét lại toàn bộ repo mỗi lượt, không dán lại nội dung file dài vào hội thoại.
- Không chạy `git push`, `docker compose down -v` (mất `pg_data`), `rm -rf`.
- Số liệu dùng trong test (điểm, phụ phí, tổng tiền) phải tính độc lập bằng một lệnh trước khi đưa vào assertion. Không sửa test cho "khớp" khi chưa chứng minh được kết quả đúng.
- Báo cáo cuối phase gồm 6 mục: (1) đã làm gì, đối chiếu "Xong khi"; (2) file/module chính đã thêm hoặc sửa; (3) kết quả build và test; (4) điểm lệch README–code; (5) quyết định thiết kế đã tự chọn; (6) việc còn lại và rủi ro.
