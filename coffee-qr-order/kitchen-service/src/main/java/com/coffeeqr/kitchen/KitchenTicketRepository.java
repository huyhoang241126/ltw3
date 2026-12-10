package com.coffeeqr.kitchen;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface KitchenTicketRepository extends JpaRepository<KitchenTicket, Long> {
    List<KitchenTicket> findAllByOrderByIdDesc();
    boolean existsByOrderId(Long orderId);
}

