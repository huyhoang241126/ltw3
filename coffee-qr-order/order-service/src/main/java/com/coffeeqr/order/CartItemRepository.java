package com.coffeeqr.order;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CartItemRepository extends JpaRepository<CartItem, Long> {
    List<CartItem> findByCustomerName(String customerName);
    Optional<CartItem> findByCustomerNameAndProductId(String customerName, Long productId);
    Optional<CartItem> findFirstByProductId(Long productId);
}

