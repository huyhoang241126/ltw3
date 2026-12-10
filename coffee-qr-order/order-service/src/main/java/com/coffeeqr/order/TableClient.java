package com.coffeeqr.order;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import java.util.Map;

// Chỉ khai báo tên service; hiện chưa được OrderController gọi trong luồng POST /orders
@FeignClient(name = "table-service")
public interface TableClient {

    @GetMapping("/tables/{id}")
    Map<String, Object> getTableById(@PathVariable("id") Long id);
}

