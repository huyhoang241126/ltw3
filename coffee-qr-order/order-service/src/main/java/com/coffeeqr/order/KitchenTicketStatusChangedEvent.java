package com.coffeeqr.order;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.time.LocalDateTime;

/**
 * Sự kiện kitchen.ticket.status-changed nhận từ kitchen-service khi bếp đổi trạng thái phiếu.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public class KitchenTicketStatusChangedEvent {
    private String eventId;
    private Long orderId;
    private Long ticketId;
    private String status;
    private LocalDateTime changedAt;

    public String getEventId() {
        return eventId;
    }

    public void setEventId(String eventId) {
        this.eventId = eventId;
    }

    public Long getOrderId() {
        return orderId;
    }

    public void setOrderId(Long orderId) {
        this.orderId = orderId;
    }

    public Long getTicketId() {
        return ticketId;
    }

    public void setTicketId(Long ticketId) {
        this.ticketId = ticketId;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDateTime getChangedAt() {
        return changedAt;
    }

    public void setChangedAt(LocalDateTime changedAt) {
        this.changedAt = changedAt;
    }
}

