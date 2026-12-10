package com.coffeeqr.kitchen;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * REST Controller phục vụ xem phiếu bếp, cập nhật trạng thái chế biến và kiểm tra processed_events.
 */
@RestController
public class KitchenController {

    private static final Set<String> ALLOWED_STATUSES = Set.of("NEW", "CONFIRMED", "PREPARING", "READY", "CANCELLED");

    private final KitchenTicketRepository ticketRepository;
    private final ProcessedEventRepository processedEventRepository;

    public KitchenController(KitchenTicketRepository ticketRepository,
                             ProcessedEventRepository processedEventRepository) {
        this.ticketRepository = ticketRepository;
        this.processedEventRepository = processedEventRepository;
    }

    @GetMapping("/kitchen/tickets")
    public List<KitchenTicket> getAllTickets() {
        return ticketRepository.findAllByOrderByIdDesc();
    }

    @GetMapping("/kitchen/tickets/{id}")
    public ResponseEntity<?> getTicketById(@PathVariable Long id) {
        return ticketRepository.findById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "Không tìm thấy phiếu bếp với id = " + id)));
    }

    @PutMapping("/kitchen/tickets/{id}/status")
    public ResponseEntity<?> updateTicketStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String status = body != null ? body.get("status") : null;
        if (status == null || !ALLOWED_STATUSES.contains(status.toUpperCase())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Trạng thái không hợp lệ. Chỉ chấp nhận: " + ALLOWED_STATUSES));
        }
        return ticketRepository.findById(id)
                .<ResponseEntity<?>>map(ticket -> {
                    ticket.setStatus(status.toUpperCase());
                    return ResponseEntity.ok(ticketRepository.save(ticket));
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "Không tìm thấy phiếu bếp với id = " + id)));
    }

    @GetMapping("/kitchen/events")
    public List<ProcessedEvent> getProcessedEvents() {
        return processedEventRepository.findAll();
    }
}

