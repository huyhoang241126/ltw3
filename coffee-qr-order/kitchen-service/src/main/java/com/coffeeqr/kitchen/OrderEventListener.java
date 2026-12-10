package com.coffeeqr.kitchen;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Consumer lắng nghe sự kiện order.created từ RabbitMQ để tạo phiếu bếp và ghi nhận idempotency.
 */
@Component
public class OrderEventListener {

    private static final Logger log = LoggerFactory.getLogger(OrderEventListener.class);

    private final KitchenTicketRepository ticketRepository;
    private final ProcessedEventRepository processedEventRepository;

    public OrderEventListener(KitchenTicketRepository ticketRepository,
                              ProcessedEventRepository processedEventRepository) {
        this.ticketRepository = ticketRepository;
        this.processedEventRepository = processedEventRepository;
    }

    @RabbitListener(queues = RabbitMQConfig.KITCHEN_QUEUE)
    @Transactional
    public void handleOrderCreated(OrderCreatedEvent event) {
        if (event == null || event.getEventId() == null) {
            log.warn("Nhận sự kiện order.created không hợp lệ (thiếu eventId), bỏ qua.");
            return;
        }

        // Kiểm tra chống xử lý trùng lặp (Idempotency)
        if (processedEventRepository.existsById(event.getEventId())
                || ticketRepository.existsByOrderId(event.getOrderId())) {
            log.info("Sự kiện eventId={} cho orderId={} đã được xử lý trước đó, bỏ qua.",
                    event.getEventId(), event.getOrderId());
            return;
        }

        String tableCode;
        if (event.getTableCode() != null && !event.getTableCode().isBlank()) {
            tableCode = event.getTableCode().trim();
        } else if (event.getTableId() != null) {
            // Tương thích ngược với event cũ chưa có trường tableCode
            tableCode = "B" + String.format("%02d", event.getTableId());
        } else {
            tableCode = "ONLINE";
        }

        KitchenTicket ticket = new KitchenTicket();
        ticket.setOrderId(event.getOrderId());
        ticket.setEventId(event.getEventId());
        ticket.setCustomerName(event.getCustomerName());
        ticket.setTableCode(tableCode);
        ticket.setTotalAmount(event.getTotalAmount() != null ? event.getTotalAmount() : 0L);
        ticket.setStatus("NEW");
        ticket.setCreatedAt(event.getCreatedAt() != null ? event.getCreatedAt() : LocalDateTime.now());

        if (event.getItems() != null) {
            for (OrderCreatedEvent.ItemDto itemDto : event.getItems()) {
                KitchenTicketItem item = new KitchenTicketItem();
                item.setProductId(itemDto.getProductId());
                item.setProductName(itemDto.getProductName());
                item.setUnitPrice(itemDto.getUnitPrice());
                item.setQuantity(itemDto.getQuantity());
                item.setNote(itemDto.getNote());
                ticket.addItem(item);
            }
        }

        ticketRepository.save(ticket);
        processedEventRepository.save(new ProcessedEvent(event.getEventId(), RabbitMQConfig.ORDER_CREATED_ROUTING_KEY));

        log.info("Bếp đã nhận đơn mới! eventId={}, orderId={}, tableCode='{}', customer='{}', totalAmount={}",
                event.getEventId(), event.getOrderId(), tableCode, event.getCustomerName(), event.getTotalAmount());
    }
}
