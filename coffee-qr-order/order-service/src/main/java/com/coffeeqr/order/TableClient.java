package com.coffeeqr.order;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

// Chỉ khai báo tên service; OpenFeign tự phân giải qua Eureka + Spring Cloud LoadBalancer
@FeignClient(name = "table-service")
public interface TableClient {

    @GetMapping("/tables/{id}")
    TableDto getTableById(@PathVariable("id") Long id);

    @JsonIgnoreProperties(ignoreUnknown = true)
    class TableDto {
        private Long id;
        private String code;
        private Integer seats;
        private String status;

        @JsonAlias({"active_session_id", "activeSessionId"})
        private Long activeSessionId;

        public Long getId() {
            return id;
        }

        public void setId(Long id) {
            this.id = id;
        }

        public String getCode() {
            return code;
        }

        public void setCode(String code) {
            this.code = code;
        }

        public Integer getSeats() {
            return seats;
        }

        public void setSeats(Integer seats) {
            this.seats = seats;
        }

        public String getStatus() {
            return status;
        }

        public void setStatus(String status) {
            this.status = status;
        }

        public Long getActiveSessionId() {
            return activeSessionId;
        }

        public void setActiveSessionId(Long activeSessionId) {
            this.activeSessionId = activeSessionId;
        }
    }
}
