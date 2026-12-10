package com.coffeeqr.kitchen;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Phiếu bếp lưu bản sao thông tin đơn hàng phục vụ màn hình bếp.
 */
@Entity
@Table(name = "kitchen_tickets")
public class KitchenTicket {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_id", nullable = false, unique = true)
    @JsonProperty("order_id")
    private Long orderId;

    @Column(name = "event_id", nullable = false, length = 100)
    @JsonProperty("event_id")
    private String eventId;

    @Column(name = "customer_name", length = 150)
    @JsonProperty("customer_name")
    private String customerName;

    @Column(name = "table_code", nullable = false, length = 20)
    @JsonProperty("table_code")
    private String tableCode;

    @Column(name = "total_amount", nullable = false)
    @JsonProperty("total_amount")
    private Long totalAmount = 0L;

    @Column(nullable = false, length = 20)
    private String status = "NEW";

    @Column(name = "created_at", nullable = false)
    @JsonProperty("created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @OneToMany(mappedBy = "ticket", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    private List<KitchenTicketItem> items = new ArrayList<>();

    public void addItem(KitchenTicketItem item) {
        items.add(item);
        item.setTicket(this);
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getOrderId() {
        return orderId;
    }

    public void setOrderId(Long orderId) {
        this.orderId = orderId;
    }

    public String getEventId() {
        return eventId;
    }

    public void setEventId(String eventId) {
        this.eventId = eventId;
    }

    public String getCustomerName() {
        return customerName;
    }

    public void setCustomerName(String customerName) {
        this.customerName = customerName;
    }

    public String getTableCode() {
        return tableCode;
    }

    public void setTableCode(String tableCode) {
        this.tableCode = tableCode;
    }

    public Long getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(Long totalAmount) {
        this.totalAmount = totalAmount;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public List<KitchenTicketItem> getItems() {
        return items;
    }

    public void setItems(List<KitchenTicketItem> items) {
        this.items = items;
    }
}

