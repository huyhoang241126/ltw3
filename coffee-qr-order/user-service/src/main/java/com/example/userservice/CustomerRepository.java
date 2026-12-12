package com.example.userservice;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Long> {

    Optional<Customer> findByPhone(String phone);

    boolean existsByPhone(String phone);

    boolean existsByEmailIgnoreCase(String email);

    List<Customer> findAllByOrderByIdAsc();

    /** Đọc cả bản đã xóa mềm (tương đương withTrashed). */
    @Query(value = "SELECT * FROM customers WHERE id = :id", nativeQuery = true)
    Optional<Customer> findByIdIncludingDeleted(@Param("id") Long id);

    /** Chỉ bản ghi nằm trong thùng rác (tương đương onlyTrashed). */
    @Query(value = "SELECT * FROM customers WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC", nativeQuery = true)
    List<Customer> findAllDeleted();

    @Query(value = "SELECT * FROM customers WHERE id = :id AND deleted_at IS NOT NULL", nativeQuery = true)
    Optional<Customer> findDeletedById(@Param("id") Long id);

    @Modifying
    @Transactional
    @Query(value = "UPDATE customers SET deleted_at = NULL, active_key = 1, updated_at = CURRENT_TIMESTAMP WHERE id = :id", nativeQuery = true)
    int restoreById(@Param("id") Long id);

    @Modifying
    @Transactional
    @Query(value = "DELETE FROM customers WHERE id = :id", nativeQuery = true)
    int forceDeleteById(@Param("id") Long id);
}

