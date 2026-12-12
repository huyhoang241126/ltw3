package com.coffeeqr.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, Long> {

    /** Chỉ tài khoản chưa xóa mềm (active_key = 1). */
    Optional<Account> findByUsernameAndActiveKey(String username, Short activeKey);

    Optional<Account> findByIdAndActiveKey(Long id, Short activeKey);

    /** Tài khoản khách theo customer_id (kể cả đã xóa mềm - tương đương withTrashed). */
    List<Account> findByCustomerId(Long customerId);

    Optional<Account> findFirstByCustomerIdAndActiveKey(Long customerId, Short activeKey);

    List<Account> findByRoleNotAndActiveKeyOrderByRoleAscIdAsc(String role, Short activeKey);

    boolean existsByUsernameAndActiveKey(String username, Short activeKey);
}

