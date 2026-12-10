package com.coffeeqr.order;

import com.fasterxml.jackson.annotation.JsonAlias;
import feign.FeignException;
import feign.RetryableException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@RestController
public class OrderController {

    private static final Logger log = LoggerFactory.getLogger(OrderController.class);

    private final OrderRepository orderRepository;
    private final CartItemRepository cartItemRepository;
    private final MenuClient menuClient;
    private final UserClient userClient;
    private final TableClient tableClient;
    private final RabbitTemplate rabbitTemplate;

    public OrderController(OrderRepository orderRepository,
                           CartItemRepository cartItemRepository,
                           MenuClient menuClient,
                           UserClient userClient,
                           TableClient tableClient,
                           RabbitTemplate rabbitTemplate) {
        this.orderRepository = orderRepository;
        this.cartItemRepository = cartItemRepository;
        this.menuClient = menuClient;
        this.userClient = userClient;
        this.tableClient = tableClient;
        this.rabbitTemplate = rabbitTemplate;
    }

    public static class CreateOrderRequest {
        @JsonAlias({"user_id", "userId"})
        private Long userId;

        @JsonAlias({"table_id", "tableId"})
        private Long tableId;

        @JsonAlias({"session_id", "sessionId"})
        private Long sessionId;

        @JsonAlias({"customer_name", "customerName"})
        private String customerName;

        private List<OrderItemRequest> items;

        public Long getUserId() {
            return userId;
        }

        public void setUserId(Long userId) {
            this.userId = userId;
        }

        public Long getTableId() {
            return tableId;
        }

        public void setTableId(Long tableId) {
            this.tableId = tableId;
        }

        public Long getSessionId() {
            return sessionId;
        }

        public void setSessionId(Long sessionId) {
            this.sessionId = sessionId;
        }

        public String getCustomerName() {
            return customerName;
        }

        public void setCustomerName(String customerName) {
            this.customerName = customerName;
        }

        public List<OrderItemRequest> getItems() {
            return items;
        }

        public void setItems(List<OrderItemRequest> items) {
            this.items = items;
        }
    }

    public static class OrderItemRequest {
        @JsonAlias({"product_id", "productId"})
        private Long productId;
        private Integer quantity;
        private String note;

        public Long getProductId() {
            return productId;
        }

        public void setProductId(Long productId) {
            this.productId = productId;
        }

        public Integer getQuantity() {
            return quantity;
        }

        public void setQuantity(Integer quantity) {
            this.quantity = quantity;
        }

        public String getNote() {
            return note;
        }

        public void setNote(String note) {
            this.note = note;
        }
    }

    // POST /orders - Xác minh đồng bộ qua OpenFeign (User, Table, Menu), lưu DB rồi phát sự kiện order.created
    @PostMapping("/orders")
    public ResponseEntity<Order> createOrder(@RequestBody CreateOrderRequest request) {
        if (request == null || request.getItems() == null || request.getItems().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Order", "Đơn hàng phải có ít nhất 1 sản phẩm");
        }

        Order order = new Order();
        // Trong MỌI nhánh tạo đơn, luôn gán tableId và sessionId từ request vào Order
        order.setTableId(request.getTableId());
        order.setSessionId(request.getSessionId());

        if (request.getUserId() != null) {
            try {
                UserClient.UserDto user = userClient.getUserById(request.getUserId());
                if (user == null || Boolean.FALSE.equals(user.getActive())) {
                    throw new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "Invalid User",
                            "Tài khoản người dùng không hợp lệ hoặc đã bị khóa");
                }
                order.setUserId(user.getId());
                order.setCustomerName(user.getFullName());
                order.setCustomerPhone(user.getPhone());
            } catch (FeignException.NotFound e) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "User Verification Failed",
                        "Xác minh thất bại: Người dùng không tồn tại (user_id = " + request.getUserId() + ")");
            } catch (FeignException.ServiceUnavailable e) {
                log.error("Không còn instance user-service khả dụng trên Eureka [{}]: {}",
                        e.getClass().getName(), e.getMessage());
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "User Service Unavailable",
                        "User Service hiện không có instance khả dụng, vui lòng thử lại sau");
            } catch (RetryableException e) {
                log.error("Lỗi kết nối/timeout khi gọi user-service [{}]: {}",
                        e.getClass().getName(), e.getMessage());
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "User Service Unavailable",
                        "User Service hiện không phản hồi, vui lòng thử lại sau");
            } catch (FeignException e) {
                log.error("Lỗi Feign khi gọi user-service [{}]: {}",
                        e.getClass().getName(), e.getMessage());
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "User Service Unavailable",
                        "User Service gặp lỗi, vui lòng thử lại sau");
            }
        } else if (request.getCustomerName() != null && !request.getCustomerName().isBlank()) {
            order.setCustomerName(request.getCustomerName().trim());
        }

        String resolvedTableCode = null;
        if (request.getTableId() != null) {
            try {
                TableClient.TableDto table = tableClient.getTableById(request.getTableId());
                if (table == null
                        || table.getActiveSessionId() == null
                        || table.getActiveSessionId() <= 0
                        || request.getSessionId() == null
                        || !table.getActiveSessionId().equals(request.getSessionId())) {
                    throw new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "Invalid Table Session",
                            "Phiên bàn không hợp lệ hoặc đã đóng");
                }
                resolvedTableCode = table.getCode();
            } catch (FeignException.NotFound e) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid Table Session",
                        "Phiên bàn không hợp lệ hoặc đã đóng");
            } catch (FeignException.ServiceUnavailable e) {
                log.error("Không còn instance table-service khả dụng trên Eureka [{}]: {}",
                        e.getClass().getName(), e.getMessage());
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Table Service Unavailable",
                        "Table Service hiện không có instance khả dụng, không thể tạo đơn hàng");
            } catch (RetryableException e) {
                log.error("Lỗi kết nối/timeout khi gọi table-service [{}]: {}",
                        e.getClass().getName(), e.getMessage());
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Table Service Unavailable",
                        "Table Service hiện không phản hồi, không thể tạo đơn hàng");
            } catch (FeignException e) {
                log.error("Lỗi Feign khi gọi table-service [{}]: {}",
                        e.getClass().getName(), e.getMessage());
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Table Service Unavailable",
                        "Table Service hiện không phản hồi, không thể tạo đơn hàng");
            }
        }

        if (order.getCustomerName() == null || order.getCustomerName().isBlank()) {
            order.setCustomerName(resolvedTableCode != null ? "Khách bàn " + resolvedTableCode : "Khách lẻ");
        }

        order.setStatus("PENDING");
        order.setCreatedAt(LocalDateTime.now());

        long totalAmount = 0L;
        List<String> menuInstances = new ArrayList<>();

        for (OrderItemRequest itemReq : request.getItems()) {
            if (itemReq.getProductId() == null || itemReq.getQuantity() == null || itemReq.getQuantity() <= 0) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid Order Item",
                        "product_id không được trống và số lượng phải lớn hơn 0");
            }
            try {
                ResponseEntity<MenuClient.ProductDto> productResp = menuClient.getProductById(itemReq.getProductId());
                MenuClient.ProductDto product = productResp.getBody();
                String servedBy = productResp.getHeaders().getFirst("X-Instance-Id");
                if (servedBy != null && !servedBy.isBlank()) {
                    menuInstances.add(servedBy);
                }
                log.info("OrderController gọi menu-service (productId={}) -> instance={}",
                        itemReq.getProductId(), servedBy);

                if (product == null) {
                    throw new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "Product Verification Failed",
                            "Xác minh thất bại: Sản phẩm không tồn tại (product_id = " + itemReq.getProductId() + ")");
                }

                if (Boolean.FALSE.equals(product.getAvailable())) {
                    throw new ApiException(
                            HttpStatus.CONFLICT,
                            "Product Unavailable",
                            "Sản phẩm '" + product.getName() + "' hiện đã hết hàng");
                }

                long lineTotal = product.getPrice() * itemReq.getQuantity();

                OrderItem item = new OrderItem();
                item.setProductId(product.getId());
                item.setProductName(product.getName());
                item.setUnitPrice(product.getPrice());
                item.setQuantity(itemReq.getQuantity());
                item.setLineTotal(lineTotal);
                item.setNote(itemReq.getNote());
                order.addItem(item);

                totalAmount += lineTotal;
            } catch (FeignException.NotFound e) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Product Verification Failed",
                        "Xác minh thất bại: Sản phẩm không tồn tại (product_id = " + itemReq.getProductId() + ")");
            } catch (FeignException.ServiceUnavailable e) {
                log.error("Không còn instance menu-service khả dụng trên Eureka [{}]: {}",
                        e.getClass().getName(), e.getMessage());
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Product Service Unavailable",
                        "Product Service hiện không có instance khả dụng, không thể tạo đơn hàng");
            } catch (RetryableException e) {
                log.error("Lỗi kết nối/timeout khi gọi menu-service [{}]: {}",
                        e.getClass().getName(), e.getMessage());
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Product Service Unavailable",
                        "Product Service hiện không phản hồi, không thể tạo đơn hàng");
            } catch (FeignException e) {
                log.error("Lỗi Feign khi gọi menu-service [{}]: {}",
                        e.getClass().getName(), e.getMessage());
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Product Service Unavailable",
                        "Product Service hiện không phản hồi, không thể tạo đơn hàng");
            }
        }

        order.setTotalAmount(totalAmount);
        Order savedOrder = orderRepository.save(order);

        // Phát sự kiện bất đồng bộ sang RabbitMQ, không chờ consumer xử lý xong
        publishOrderCreatedEvent(savedOrder, resolvedTableCode);

        ResponseEntity.BodyBuilder responseBuilder = ResponseEntity.status(HttpStatus.CREATED);
        if (!menuInstances.isEmpty()) {
            responseBuilder.header("X-Menu-Instance", String.join(",", menuInstances));
        }
        return responseBuilder.body(savedOrder);
    }

    private void publishOrderCreatedEvent(Order savedOrder, String resolvedTableCode) {
        OrderCreatedEvent event = new OrderCreatedEvent();
        event.setEventId(UUID.randomUUID().toString());
        event.setOrderId(savedOrder.getId());
        event.setUserId(savedOrder.getUserId());
        event.setCustomerName(savedOrder.getCustomerName());
        event.setTableId(savedOrder.getTableId());
        event.setTableCode(resolvedTableCode);
        event.setTotalAmount(savedOrder.getTotalAmount());
        event.setCreatedAt(savedOrder.getCreatedAt());
        event.setItems(savedOrder.getItems().stream().map(oi -> {
            OrderCreatedEvent.ItemDto dto = new OrderCreatedEvent.ItemDto();
            dto.setProductId(oi.getProductId());
            dto.setProductName(oi.getProductName());
            dto.setUnitPrice(oi.getUnitPrice());
            dto.setQuantity(oi.getQuantity());
            dto.setLineTotal(oi.getLineTotal());
            dto.setNote(oi.getNote());
            return dto;
        }).toList());

        try {
            rabbitTemplate.convertAndSend(
                    RabbitMQConfig.EXCHANGE_NAME,
                    RabbitMQConfig.ORDER_CREATED_ROUTING_KEY,
                    event
            );
            log.info("Đã phát sự kiện order.created lên RabbitMQ: eventId={}, orderId={}, tableCode={}",
                    event.getEventId(), event.getOrderId(), event.getTableCode());
        } catch (Exception ex) {
            log.error("Không thể gửi sự kiện order.created cho orderId={} lên RabbitMQ: {}",
                    savedOrder.getId(), ex.getMessage());
        }
    }

    @GetMapping("/orders")
    public List<Order> getAllOrders() {
        return orderRepository.findAll();
    }

    @GetMapping("/orders/{id}")
    public ResponseEntity<Order> getOrderById(@PathVariable Long id) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Order Not Found", "Không tìm thấy đơn hàng với id = " + id));
        return ResponseEntity.ok(order);
    }
}
