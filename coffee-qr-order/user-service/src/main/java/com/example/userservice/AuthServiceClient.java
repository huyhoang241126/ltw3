package com.example.userservice;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

/** Gọi nội bộ auth-service để thu hồi hoặc đồng bộ tài khoản khách khi khóa/xóa mềm/khôi phục. */
@FeignClient(name = "auth-service")
public interface AuthServiceClient {

    @PostMapping("/internal/auth/users/{customerId}/revoke")
    void revokeCustomerTokens(@PathVariable("customerId") Long customerId,
                              @RequestBody RevokeCustomerRequest request);

    @PostMapping("/internal/auth/accounts/sync")
    void syncCustomerAccount(@RequestBody SyncCustomerAccountRequest request);

    record RevokeCustomerRequest(Boolean softDelete, Boolean lock) {
    }

    record SyncCustomerAccountRequest(
            Long customerId,
            String name,
            String phone,
            String password,
            Boolean active,
            Boolean restore
    ) {}
}

