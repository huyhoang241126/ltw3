package com.coffeeqr.kitchen;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * REST Controller phục vụ xem phiếu bếp, cập nhật trạng thái chế biến và kiểm tra processed_events.
 */
@RestController
public class KitchenController {

    private static final Logger log = LoggerFactory.getLogger(KitchenController.class);
    private static final Set<String> ALLOWED_STATUSES = Set.of("NEW", "CONFIRMED", "PREPARING", "READY", "CANCELLED");

    private final KitchenTicketRepository ticketRepository;
    private final ProcessedEventRepository processedEventRepository;
    private final RabbitTemplate rabbitTemplate;

    public KitchenController(KitchenTicketRepository ticketRepository,
                             ProcessedEventRepository processedEventRepository,
                             RabbitTemplate rabbitTemplate) {
        this.ticketRepository = ticketRepository;
        this.processedEventRepository = processedEventRepository;
        this.rabbitTemplate = rabbitTemplate;
    }

    @GetMapping("/kitchen/tickets")
    public List<KitchenTicket> getAllTickets() {
        return ticketRepository.findAllByOrderByIdDesc();
    }

    @GetMapping("/kitchen/tickets/{id}")
    public ResponseEntity<KitchenTicket> getTicketById(@PathVariable Long id) {
        KitchenTicket ticket = ticketRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Ticket Not Found", "Không tìm thấy phiếu bếp với id = " + id));
        return ResponseEntity.ok(ticket);
    }

    @PutMapping("/kitchen/tickets/{id}/status")
    public ResponseEntity<KitchenTicket> updateTicketStatus(@PathVariable Long id,
                                                            @RequestBody(required = false) Map<String, String> body) {
        String rawStatus = body != null ? body.get("status") : null;
        if (rawStatus == null || !ALLOWED_STATUSES.contains(rawStatus.trim().toUpperCase())) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid Ticket Status",
                    "Trạng thái không hợp lệ. Chỉ chấp nhận: " + ALLOWED_STATUSES);
        }

        KitchenTicket ticket = ticketRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Ticket Not Found", "Không tìm thấy phiếu bếp với id = " + id));

        String nextStatus = rawStatus.trim().toUpperCase();
        ticket.setStatus(nextStatus);
        KitchenTicket saved = ticketRepository.save(ticket);

        publishTicketStatusChanged(saved);
        return ResponseEntity.ok(saved);
    }

    private void publishTicketStatusChanged(KitchenTicket saved) {
        KitchenTicketStatusChangedEvent event = new KitchenTicketStatusChangedEvent();
        event.setEventId(UUID.randomUUID().toString());
        event.setOrderId(saved.getOrderId());
        event.setTicketId(saved.getId());
        event.setStatus(saved.getStatus());
        event.setChangedAt(LocalDateTime.now());

        try {
            rabbitTemplate.convertAndSend(
                    RabbitMQConfig.EXCHANGE_NAME,
                    RabbitMQConfig.KITCHEN_STATUS_CHANGED_ROUTING_KEY,
                    event
            );
            log.info("Đã phát sự kiện kitchen.ticket.status-changed: eventId={}, ticketId={}, orderId={}, status={}",
                    event.getEventId(), event.getTicketId(), event.getOrderId(), event.getStatus());
        } catch (Exception ex) {
            log.error("Không thể gửi sự kiện kitchen.ticket.status-changed cho ticketId={}: {}",
                    saved.getId(), ex.getMessage());
        }
    }

    @GetMapping("/kitchen/events")
    public List<ProcessedEvent> getProcessedEvents() {
        return processedEventRepository.findAll();
    }
}
