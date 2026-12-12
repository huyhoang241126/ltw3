package com.example.userservice;

import com.example.userservice.CustomerDtos.LegacyCreateUserRequest;
import com.example.userservice.CustomerDtos.LegacyUserView;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Giữ nguyên hợp đồng GET/POST /users của Lab 1–4, đọc/ghi trên bảng customers mới.
 */
@RestController
@RequestMapping("/users")
public class UserController {

    private final CustomerRepository customerRepository;

    public UserController(CustomerRepository customerRepository) {
        this.customerRepository = customerRepository;
    }

    @GetMapping
    public List<LegacyUserView> getAllUsers() {
        return customerRepository.findAllByOrderByIdAsc()
                .stream()
                .map(LegacyUserView::from)
                .toList();
    }

    @GetMapping("/{id}")
    public ResponseEntity<LegacyUserView> getUserById(@PathVariable Long id) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "User Not Found", "Không tìm thấy người dùng với id = " + id));
        return ResponseEntity.ok(LegacyUserView.from(customer));
    }

    @PostMapping
    public ResponseEntity<LegacyUserView> createUser(@RequestBody LegacyCreateUserRequest req) {
        if (req.fullName() == null || req.fullName().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid User", "Họ tên (full_name) không được để trống");
        }
        if (req.email() == null || req.email().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid User", "Email không được để trống");
        }
        String email = req.email().trim();
        if (customerRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "User Conflict", "Email người dùng đã tồn tại");
        }
        String phone = req.phone() == null || req.phone().isBlank() ? null : req.phone().trim();
        if (phone != null && customerRepository.existsByPhone(phone)) {
            throw new ApiException(HttpStatus.CONFLICT, "User Conflict", "Số điện thoại đã tồn tại");
        }

        Customer customer = new Customer();
        customer.setName(req.fullName().trim());
        customer.setEmail(email);
        customer.setPhone(phone);
        customer.setStatus(Boolean.FALSE.equals(req.active()) ? "LOCKED" : "ACTIVE");

        Customer saved = customerRepository.save(customer);
        return ResponseEntity.status(HttpStatus.CREATED).body(LegacyUserView.from(saved));
    }
}
