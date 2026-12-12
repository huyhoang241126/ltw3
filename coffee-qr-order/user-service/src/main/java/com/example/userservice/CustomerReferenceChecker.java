package com.example.userservice;

import feign.FeignException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Kiểm tra khách hàng có còn dữ liệu tham chiếu ở service khác trước khi force-delete.
 * Phase 1 kiểm tra đơn hàng qua order-service (fail-closed: lỗi 503 thì chặn xóa).
 * Phase 4 sẽ mở rộng thêm kiểm tra sổ cái điểm và voucher ở loyalty-service.
 */
public interface CustomerReferenceChecker {
    void assertDeletable(Long customerId);
}

@Component
class OrderCustomerReferenceChecker implements CustomerReferenceChecker {

    private static final Logger log = LoggerFactory.getLogger(OrderCustomerReferenceChecker.class);

    private final OrderServiceClient orderServiceClient;

    OrderCustomerReferenceChecker(OrderServiceClient orderServiceClient) {
        this.orderServiceClient = orderServiceClient;
    }

    @Override
    public void assertDeletable(Long customerId) {
        List<OrderServiceClient.OrderSummaryDto> orders;
        try {
            orders = orderServiceClient.getAllOrders();
        } catch (FeignException ex) {
            log.warn("Không gọi được order-service khi kiểm tra force-delete customerId={}: {}",
                    customerId, ex.getMessage());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Không kiểm tra được dữ liệu liên quan",
                    "Không kết nối được order-service; tạm chặn xóa vĩnh viễn để đảm bảo toàn vẹn dữ liệu");
        }

        long count = orders.stream()
                .filter(o -> customerId.equals(o.userId()))
                .count();
        if (count > 0) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Không thể xóa vĩnh viễn",
                    "Khách hàng còn " + count + " đơn hàng liên quan; giữ lại trong thùng rác để bảo toàn lịch sử");
        }
    }
}

