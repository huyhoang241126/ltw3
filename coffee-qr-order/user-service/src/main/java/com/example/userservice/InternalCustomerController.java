package com.example.userservice;

import com.example.userservice.CustomerDtos.InternalCreateCustomerRequest;
import com.example.userservice.CustomerDtos.InternalCustomerDto;
import com.example.userservice.CustomerDtos.InternalUpdateCustomerRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** Endpoint nội bộ cho auth-service và loyalty-service (Gateway KHÔNG định tuyến /internal/**). */
@RestController
@RequestMapping("/internal/users/customers")
public class InternalCustomerController {

    private final CustomerRepository customerRepository;

    public InternalCustomerController(CustomerRepository customerRepository) {
        this.customerRepository = customerRepository;
    }

    @PostMapping
    public ResponseEntity<InternalCustomerDto> createInternal(@RequestBody InternalCreateCustomerRequest req) {
        if (req.name() == null || req.name().isBlank() || req.phone() == null || req.phone().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Dữ liệu không hợp lệ", "Thiếu họ tên hoặc số điện thoại");
        }
        String phone = req.phone().trim();
        if (customerRepository.existsByPhone(phone)) {
            throw new ApiException(HttpStatus.CONFLICT, "Trùng số điện thoại", "Số điện thoại đã tồn tại");
        }

        Customer customer = new Customer();
        customer.setName(req.name().trim());
        customer.setPhone(phone);
        customer.setBirthday(req.birthday());
        customer.setStatus("ACTIVE");
        Customer saved = customerRepository.save(customer);
        return ResponseEntity.status(HttpStatus.CREATED).body(InternalCustomerDto.from(saved));
    }

    @GetMapping("/{id}")
    public InternalCustomerDto getInternal(@PathVariable Long id,
                                           @RequestParam(defaultValue = "false") boolean includeTrashed) {
        Customer customer = (includeTrashed
                ? customerRepository.findByIdIncludingDeleted(id)
                : customerRepository.findById(id))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Không tìm thấy khách hàng", "Không tìm thấy khách hàng id = " + id));
        return InternalCustomerDto.from(customer);
    }

    @PutMapping("/{id}")
    public InternalCustomerDto updateInternal(@PathVariable Long id,
                                              @RequestBody InternalUpdateCustomerRequest req) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Không tìm thấy khách hàng", "Không tìm thấy khách hàng id = " + id));
        if (req.name() != null && !req.name().isBlank()) {
            customer.setName(req.name().trim());
        }
        customer.setBirthday(req.birthday());
        customer.touch();
        return InternalCustomerDto.from(customerRepository.save(customer));
    }

    /** Bù trừ khi auth-service đăng ký lỗi sau khi đã tạo hồ sơ ở user-service. */
    @DeleteMapping("/{id}/compensate")
    public ResponseEntity<Void> compensateDelete(@PathVariable Long id) {
        customerRepository.forceDeleteById(id);
        return ResponseEntity.noContent().build();
    }

    /** Phục vụ scheduler tặng voucher sinh nhật của loyalty-service ở Phase 4. */
    @GetMapping("/birthdays")
    public List<InternalCustomerDto> findBirthdays(@RequestParam int month,
                                                   @RequestParam int day,
                                                   @RequestParam(defaultValue = "false") boolean includeFeb29) {
        return customerRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(Customer::isActive)
                .filter(c -> {
                    LocalDate b = c.getBirthday();
                    if (b == null) return false;
                    if (b.getMonthValue() == month && b.getDayOfMonth() == day) return true;
                    return includeFeb29 && month == 2 && day == 28 && b.getMonthValue() == 2 && b.getDayOfMonth() == 29;
                })
                .map(InternalCustomerDto::from)
                .toList();
    }
}

