package com.coffeeqr.order;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Consumer lắng nghe sự kiện kitchen.ticket.status-changed để đồng bộ orders.status và chống xử lý trùng.
 */
@Component
public class KitchenStatusEventListener {

    private static final Logger log = LoggerFactory.getLogger(KitchenStatusEventListener.class);

    private final OrderRepository orderRepository;
    private final ProcessedEventRepository processedEventRepository;

    public KitchenStatusEventListener(OrderRepository orderRepository,
                                      ProcessedEventRepository processedEventRepository) {
        this.orderRepository = orderRepository;
        this.processedEventRepository = processedEventRepository;
    }

    @RabbitListener(queues = RabbitMQConfig.ORDER_KITCHEN_STATUS_QUEUE)
    @Transactional
    public void handleKitchenStatusChanged(KitchenTicketStatusChangedEvent event) {
        if (event == null || event.getEventId() == null || event.getOrderId() == null || event.getStatus() == null) {
            log.warn("Nhận sự kiện kitchen.ticket.status-changed không hợp lệ, bỏ qua.");
            return;
        }

        if (processedEventRepository.existsById(event.getEventId())) {
            log.info("Sự kiện status-changed eventId={} đã xử lý trước đó, bỏ qua.", event.getEventId());
            return;
        }

        String normalized = event.getStatus().trim().toUpperCase();
        String orderStatus = "NEW".equals(normalized) ? "PENDING" : normalized;

        orderRepository.findById(event.getOrderId()).ifPresentOrElse(order -> {
            order.setStatus(orderStatus);
            order.setUpdatedAt(event.getChangedAt() != null ? event.getChangedAt() : LocalDateTime.now());
            orderRepository.save(order);
            log.info("Đã đồng bộ trạng thái đơn orderId={} -> status={} (ticketId={}, eventId={})",
                    order.getId(), orderStatus, event.getTicketId(), event.getEventId());
        }, () -> log.warn("Không tìm thấy đơn orderId={} khi nhận sự kiện eventId={}",
                event.getOrderId(), event.getEventId()));

        processedEventRepository.save(
                new ProcessedEvent(event.getEventId(), RabbitMQConfig.KITCHEN_STATUS_CHANGED_ROUTING_KEY));
    }
}

