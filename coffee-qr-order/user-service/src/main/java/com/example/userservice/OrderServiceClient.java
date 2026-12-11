package com.example.userservice;

import com.fasterxml.jackson.annotation.JsonAlias;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.List;

/** Gọi order-service kiểm tra đơn hàng liên quan trước khi cho phép xóa vĩnh viễn khách hàng. */
@FeignClient(name = "order-service")
public interface OrderServiceClient {

    @GetMapping("/orders")
    List<OrderSummaryDto> getAllOrders();

    record OrderSummaryDto(
            Long id,
            @JsonAlias({"user_id", "userId"}) Long userId
    ) {}
}

