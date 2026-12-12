# 04 – Sơ đồ Tuần tự, Máy Trạng thái & Sự kiện RabbitMQ (`04-tuan-tu-va-su-kien`)

> Đặc tả vòng đời đơn hàng trả trước, kiến trúc Saga choreography trên exchange `coffee.events` (durable, idempotent theo `eventId`) và các luồng tương tác liên service theo [06-dac-ta-dich.md](file:///home/hoangclt/ltw3/docs/thiet-ke/06-dac-ta-dich.md) (mục B4–B6).

---

## 1. Máy Trạng thái Đơn hàng & Ánh xạ KDS

### 1.1. Máy trạng thái Đơn hàng (`order-service`)

```mermaid
stateDiagram-v2
    [*] --> UNPAID : "Dat don VIETQR / CASH > 0d"
    [*] --> PENDING : "Don 0d (VOUCHER) hoac don Lab /orders"

    UNPAID --> PENDING : "payment.completed (Barista xac nhan / Demo auto-approve)"
    UNPAID --> CANCELLED : "Khach/Staff huy hoac orders:expire-unpaid"

    PENDING --> PREPARING : "Barista bam Bat dau pha che"
    PREPARING --> SERVED : "Barista bam Da len mon"

    PENDING --> CANCELLED : "Huy boi payment.failed (neu co)"
    SERVED --> [*]
    CANCELLED --> [*]
```

- **Luồng hoàn tiền (`payment_status`):** Khi đơn đang ở `PENDING | PREPARING | SERVED` và `payment_status == PAID`, nhân viên/admin thực hiện hoàn tiền nội bộ → `payment_status = REFUNDED` (và cập nhật đánh dấu hoàn tiền không cho hoàn lần thứ hai).
- **Khách bấm *"Tôi đã chuyển khoản"*:** chỉ đặt `transfer_claimed_at = now` và xóa `expires_at = null` (chống tác vụ quá hạn hủy nhầm), **không** tự chuyển sang `PAID` trừ khi bật `demo_auto_approve = true`.

### 1.2. Ánh xạ Trạng thái Đơn vs Kanban Bếp (`kitchen-service`)

| Khu vực Barista (`B5/B8`, `barista/index.blade.php`) | Trạng thái `kitchen_tickets.status` (mới) | Trạng thái tương thích Lab 3–4 | Ý nghĩa |
|---|---|---|---|
| **Cột 1: Chờ thu tiền (VietQR / Tiền mặt)** | `WAITING_PAYMENT` | — | Chờ VietQR / tiền mặt; hiện nhãn cam *"Khách báo đã CK"* khi `transfer_claimed = true` |
| **Cột 2: Chờ pha chế (Đã thu tiền)** | `PENDING` | `NEW`, `CONFIRMED` | Đã thu tiền / đơn `0đ` / đơn Lab 1–4, sẵn sàng pha chế |
| **Cột 3: Đang pha chế** | `PREPARING` | `PREPARING` | Barista đang thực hiện |
| **Bảng dưới: Đơn vừa lên món hôm nay (10 đơn gần nhất)** | `SERVED` | `READY` | Đã lên món cho khách, kèm nút in bill/tem và hoàn tiền |
| *(Thu gọn / lọc lịch sử)* | `CANCELLED` | `CANCELLED` | Đơn bị hủy trước khi pha chế |

---

## 2. Danh mục Sự kiện RabbitMQ (`exchange: coffee.events`, `type: topic`, `durable: true`)

Mọi thông điệp JSON đều mang `eventId` (UUID v4) và `occurredAt` (ISO-8601). Mọi consumer đều bọc trong transaction và chèn bản ghi vào bảng `processed_events(event_id)` để bảo đảm **idempotent**: nhận trùng `eventId` → bỏ qua an toàn.

| Routing key | Service phát | Queue durable & Service tiêu thụ | Hành động |
|---|---|---|---|
| `order.created` *(giữ)* | `order-service` | - `kitchen.order-created.queue` (`kitchen-service`)<br/>- `payment.order-created.queue` (`payment-service`) | `kitchen` tạo phiếu (`PENDING` nếu đơn Lab/`0đ` đã trả, hoặc `WAITING_PAYMENT`); `payment` tạo `payments` & VietQR (bỏ qua nếu đã `PAID`) |
| `payment.transfer_claimed` | `payment-service` | - `kitchen.transfer-claimed.queue` (`kitchen-service`)<br/>- `order.transfer-claimed.queue` (`order-service`) | `kitchen` bật `transfer_claimed=true` + phát SSE + âm báo; `order` ghi `transfer_claimed_at` & xóa `expires_at` |
| `payment.completed` | `payment-service` | - `order.payment-completed.queue` (`order-service`)<br/>- `kitchen.payment-completed.queue` (`kitchen-service`)<br/>- `loyalty.payment-completed.queue` (`loyalty-service`)<br/>- `table.payment-completed.queue` (`table-service`) | `order` chuyển `PENDING` + `PAID`; `kitchen` chuyển cột `Chờ pha chế`; `loyalty` cộng điểm (`x1.0/1.2/1.5`) + chuyển voucher `RESERVED→USED`; `table` đánh dấu `OCCUPIED/SERVING` nếu `DINE_IN` |
| `payment.failed` | `payment-service` | - `order.payment-failed.queue` (`order-service`) | `order` chuyển `CANCELLED` nếu thanh toán thất bại |
| `order.status_changed` *(và `kitchen.ticket.status-changed`)* | `order-service` / `kitchen-service` | - `kitchen.order-status.queue` (`kitchen-service`)<br/>- `order.kitchen-status.queue` (`order-service`) | Đồng bộ `PREPARING` / `SERVED` và đẩy SSE tới Khách + Barista |
| `order.cancelled` | `order-service` | - `loyalty.order-cancelled.queue` (`loyalty-service`)<br/>- `kitchen.order-cancelled.queue` (`kitchen-service`)<br/>- `payment.order-cancelled.queue` (`payment-service`) | `loyalty` nhả voucher `RESERVED→AVAILABLE`; `kitchen` hủy phiếu; `payment` đóng `payments` sang `FAILED` |
| `payment.refunded` | `payment-service` | - `order.payment-refunded.queue` (`order-service`)<br/>- `loyalty.payment-refunded.queue` (`loyalty-service`)<br/>- `kitchen.payment-refunded.queue` (`kitchen-service`) | `order` cập nhật `payment_status=REFUNDED`; `loyalty` thu hồi điểm `min(balance, earned)` không âm + trả voucher về `AVAILABLE` |

### Mẫu Payload JSON Cốt lõi

```json
// 1. order.created
{
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "occurredAt": "2026-12-11T10:30:00",
  "orderId": 101,
  "orderCode": "HD20261211-0001",
  "queueNumber": 1,
  "serviceType": "DINE_IN",
  "userId": 1,
  "customerName": "Trần Đinh Huy Hoàng",
  "tableId": 1,
  "tableCode": "B01",
  "subtotal": 44000,
  "discountAmount": 32000,
  "totalAmount": 12000,
  "voucherCode": "FREE_CFSD",
  "customerVoucherId": 15,
  "paymentMethod": "VIETQR",
  "paymentStatus": "UNPAID",
  "note": "Ít đá",
  "createdAt": "2026-12-11T10:30:00",
  "items": [
    {
      "orderItemId": 201,
      "productId": 5,
      "productName": "Cà phê sữa đá",
      "unitPrice": 32000,
      "optionsTotal": 12000,
      "quantity": 1,
      "lineTotal": 44000,
      "isFreeItem": true,
      "note": "",
      "optionsText": "Size L (+7.000đ), Kem cheese (+5.000đ)",
      "options": [
        { "groupName": "Chọn Size", "optionName": "Size L", "extraPrice": 7000 },
        { "groupName": "Topping thêm", "optionName": "Kem cheese", "extraPrice": 5000 }
      ]
    }
  ]
}
```

```json
// 2. payment.completed
{
  "eventId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  "occurredAt": "2026-12-11T10:31:15",
  "orderId": 101,
  "orderCode": "HD20261211-0001",
  "customerId": 1,
  "customerVoucherId": 15,
  "tableId": 1,
  "serviceType": "DINE_IN",
  "method": "VIETQR",
  "amount": 12000,
  "confirmedBy": 10
}
```

```json
// 3. order.cancelled & 4. payment.refunded
{
  "eventId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "occurredAt": "2026-12-11T10:41:00",
  "orderId": 101,
  "customerId": 1,
  "customerVoucherId": 15,
  "tableId": 1,
  "reason": "Quá hạn thanh toán"
}
```

---

## 3. Các Sơ đồ Tuần tự Cốt lõi

### 3.1. Luồng 1 — Đặt đơn trả trước VietQR & Voucher `FREE_CFSD` (nâng Size L + Kem cheese)

```mermaid
sequenceDiagram
    actor K as "Khách (/c/*)"
    participant GW as "API Gateway :8080"
    participant ORD as "order-service :8082"
    participant TBL as "table-service :8092"
    participant MNU as "menu-service :8081"
    participant LOY as "loyalty-service :8087"
    participant MQ as "RabbitMQ coffee.events"
    participant PAY as "payment-service :8086"
    participant KIT as "kitchen-service :8084"

    K->>GW: "POST /api/customer/orders (JWT, product+options, FREE_CFSD)"
    GW->>ORD: "Forward + X-Customer-Id"
    ORD->>TBL: "Feign: Kiem tra ban & phien ACTIVE"
    TBL-->>ORD: "OK (B01, session ACTIVE)"
    ORD->>MNU: "Feign: Lay gia goc, phu phi, min/max_select, available"
    MNU-->>ORD: "Cafe sua da 32.000 + Size L 7.000 + Kem cheese 5.000"
    ORD->>LOY: "Feign: Quote & Reserve voucher FREE_CFSD"
    LOY-->>ORD: "Giam 32.000d (khach tra 12.000d phu phi), voucher=RESERVED"
    ORD->>ORD: "Luu don (UNPAID, expiresAt=+10m) + snapshot order_item_options"
    ORD->>MQ: "Publish order.created (eventId UUID)"
    ORD-->>K: "201 Created (orderCode, totalAmount=12000, VietQR info)"

    MQ->>PAY: "Consume order.created (processed_events)"
    PAY->>PAY: "Tao payment PENDING + transfer_content COFFEE HD..."
    MQ->>KIT: "Consume order.created (processed_events)"
    KIT->>KIT: "Tao phieu WAITING_PAYMENT + snapshot options"
```

### 3.2. Luồng 2 — Khách báo đã CK & Barista xác nhận thu tiền (`payment.completed`)

```mermaid
sequenceDiagram
    actor K as "Khách"
    actor B as "Barista (/project/barista)"
    participant PAY as "payment-service"
    participant MQ as "RabbitMQ coffee.events"
    participant KIT as "kitchen-service"
    participant ORD as "order-service"
    participant LOY as "loyalty-service"

    K->>PAY: "POST /api/customer/orders/{id}/confirm-transfer"
    PAY->>PAY: "Dat claimed_at=now"
    PAY->>MQ: "Publish payment.transfer_claimed"
    MQ->>ORD: "Xoa expires_at=null, ghi transfer_claimed_at"
    MQ->>KIT: "Bat transfer_claimed=true -> SSE + Am bao den Barista"

    B->>PAY: "POST /api/admin/barista/orders/{id}/confirm-payment"
    PAY->>PAY: "Cap nhat payment SUCCESS + paid_at"
    PAY->>MQ: "Publish payment.completed (eventId)"

    par "Saga Choreography (moi consumer ghi processed_events)"
        MQ->>ORD: "status=PENDING, payment_status=PAID"
    and
        MQ->>KIT: "status=PENDING -> nhay sang cot Cho pha che (SSE)"
    and
        MQ->>LOY: "Lock PESSIMISTIC_WRITE: cong diem floor(floor(amount/10000)*multiplier), voucher=USED"
    end
```

### 3.3. Luồng 3 — Pha chế cập nhật tiến trình & SSE về Khách

```mermaid
sequenceDiagram
    actor B as "Barista"
    participant ORD as "order-service"
    participant MQ as "RabbitMQ coffee.events"
    participant KIT as "kitchen-service"
    actor K as "Khách (SSE / Polling)"

    B->>ORD: "POST /api/admin/barista/orders/{id}/start"
    ORD->>ORD: "Cap nhat status=PREPARING"
    ORD->>MQ: "Publish order.status_changed (PREPARING)"
    MQ->>KIT: "Cap nhat phieu PREPARING + day SSE"
    ORD-->>K: "SSE event: PREPARING (khach thay buoc 3)"

    B->>ORD: "POST /api/admin/barista/orders/{id}/serve"
    ORD->>ORD: "Cap nhat status=SERVED"
    ORD->>MQ: "Publish order.status_changed (SERVED)"
    MQ->>KIT: "Cap nhat phieu SERVED -> cot Hoan tat"
    ORD-->>K: "SSE event: SERVED (khach thay Da len mon)"
```

### 3.4. Luồng 4 — Scheduler Quá hạn Thanh toán & Chống Race Condition

```mermaid
sequenceDiagram
    participant SCH as "Scheduler (@Scheduled 1m)"
    participant ORD as "order-service"
    participant MQ as "RabbitMQ coffee.events"
    participant LOY as "loyalty-service"
    participant KIT as "kitchen-service"

    SCH->>ORD: "Quet don UNPAID co expires_at <= now AND transfer_claimed_at IS NULL"
    ORD->>ORD: "Mo TX + PESSIMISTIC_WRITE, kiem tra lai trang thai chua doi"
    ORD->>ORD: "Chuyen status=CANCELLED, cancel_reason='Qua han thanh toan'"
    ORD->>MQ: "Publish order.cancelled (eventId)"
    MQ->>LOY: "Nha voucher RESERVED -> AVAILABLE"
    MQ->>KIT: "Chuyen phieu -> CANCELLED"
```

### 3.5. Luồng 5 — Hoàn tiền Nội bộ (`payment.refunded`) & Chịu lỗi Lab 3

```mermaid
sequenceDiagram
    actor A as "Admin / Staff"
    participant PAY as "payment-service"
    participant MQ as "RabbitMQ coffee.events"
    participant ORD as "order-service"
    participant LOY as "loyalty-service"
    participant KIT as "kitchen-service"

    A->>PAY: "POST /api/admin/barista/orders/{id}/refund (reason)"
    PAY->>PAY: "Kiem tra SUCCESS & chua tung refund -> doi status=REFUNDED"
    PAY->>MQ: "Publish payment.refunded (eventId)"
    par "Bu tru Saga"
        MQ->>ORD: "payment_status=REFUNDED, refunded_at=now"
    and
        MQ->>LOY: "Lock PESSIMISTIC_WRITE: thu hoi min(balance, earned) >= 0, tra voucher -> AVAILABLE"
    and
        MQ->>KIT: "Cap nhat payment_status=REFUNDED"
    end
```

- **Chịu lỗi Lab 3 (tắt `kitchen-service`):** Khi `kitchen-service` dừng, `POST /orders` và `POST /api/customer/orders` vẫn thành công (`201 Created`) vì giao tiếp sang bếp đi qua topic exchange durable `coffee.events`; thông điệp nằm trong queue `kitchen.order-created.queue` và tự động được tạo thành phiếu bếp ngay khi `kitchen-service` khởi động lại.

### 3.6. Luồng 6 — POS Tại quầy (`L-F1`) Đổi điểm tối đa 50% theo Cơ chế Bù trừ

```mermaid
sequenceDiagram
    actor S as "Thu ngân (/project/pos)"
    participant ORD as "order-service :8082"
    participant LOY as "loyalty-service :8087"
    participant MQ as "RabbitMQ coffee.events"

    S->>ORD: "POST /api/admin/pos/orders (clientRequestId, pointsRedeemed)"
    ORD->>ORD: "Kiem tra trung clientRequestId & tinh gia + tran 50% diem"
    ORD->>LOY: "Feign TX1: POST /internal/loyalty/points/redeem (PESSIMISTIC_WRITE)"
    LOY-->>ORD: "200 OK (da tru pointsRedeemed, ghi point_transactions REDEEM)"

    alt "Luu don + xac nhan thanh toan THANH CONG"
        ORD->>ORD: "Luu orders (table_session_id, points_redeemed) & items"
        ORD->>MQ: "Publish order.created (+ payment.completed neu CASH)"
        ORD-->>S: "201 Created"
    else "Luu don hoac buoc ke tiep LOI"
        ORD->>LOY: "Feign Bu tru: POST /internal/loyalty/points/compensate (idempotent)"
        LOY-->>ORD: "Hoan lai dung so diem da tru (ghi point_transactions)"
        ORD-->>S: "Tra loi 500/503 (so du diem van chinh xac)"
    end
```

