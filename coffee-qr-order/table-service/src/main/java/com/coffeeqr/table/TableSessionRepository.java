package com.coffeeqr.table;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface TableSessionRepository extends JpaRepository<TableSession, Long> {
    Optional<TableSession> findFirstByTableIdAndStatus(Long tableId, String status);
}

