package com.coffeeqr.auth;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

/** Gọi nội bộ user-service quản lý hồ sơ khách hàng (user_db). */
@FeignClient(name = "user-service")
public interface UserServiceClient {

    @PostMapping("/internal/users/customers")
    CustomerProfileDto createCustomer(@RequestBody CreateCustomerInternalRequest request);

    @GetMapping("/internal/users/customers/{id}")
    CustomerProfileDto getCustomer(@PathVariable("id") Long id);

    @PutMapping("/internal/users/customers/{id}")
    CustomerProfileDto updateCustomer(@PathVariable("id") Long id,
                                      @RequestBody UpdateCustomerInternalRequest request);

    /** Bù trừ khi tạo tài khoản ở auth-service thất bại sau khi đã tạo hồ sơ ở user-service. */
    @DeleteMapping("/internal/users/customers/{id}/compensate")
    void compensateDeleteCustomer(@PathVariable("id") Long id);

    record CreateCustomerInternalRequest(String name, String phone, LocalDate birthday) {
    }

    record UpdateCustomerInternalRequest(String name, LocalDate birthday) {
    }

    record CustomerProfileDto(Long id, String name, String phone, LocalDate birthday, String status) {
    }
}

