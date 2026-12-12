package com.example.userservice;

import com.example.userservice.AuthServiceClient.RevokeCustomerRequest;
import com.example.userservice.AuthServiceClient.SyncCustomerAccountRequest;
import com.example.userservice.CustomerDtos.CreateCustomerRequest;
import com.example.userservice.CustomerDtos.CustomerView;
import com.example.userservice.CustomerDtos.UpdateCustomerRequest;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Quản trị hồ sơ khách hàng:
 * - GET /api/admin/customers & /{id}: ADMIN, STAFF
 * - CRUD, toggle-lock, trash, restore, force-delete: chỉ ADMIN
 */
@RestController
@RequestMapping("/api/admin/customers")
public class AdminCustomerController {

    private static final Logger log = LoggerFactory.getLogger(AdminCustomerController.class);

    private final CustomerRepository customerRepository;
    private final AuthServiceClient authServiceClient;
    private final CustomerReferenceChecker referenceChecker;

    public AdminCustomerController(CustomerRepository customerRepository,
                                   AuthServiceClient authServiceClient,
                                   CustomerReferenceChecker referenceChecker) {
        this.customerRepository = customerRepository;
        this.authServiceClient = authServiceClient;
        this.referenceChecker = referenceChecker;
    }

    @GetMapping
    public List<CustomerView> listCustomers(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status) {
        String q = search == null ? "" : search.trim().toLowerCase();
        String statusFilter = status == null ? "" : status.trim().toUpperCase();

        return customerRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(c -> q.isEmpty()
                        || c.getName().toLowerCase().contains(q)
                        || (c.getPhone() != null && c.getPhone().contains(q)))
                .filter(c -> statusFilter.isEmpty() || c.getStatus().equalsIgnoreCase(statusFilter))
                .map(CustomerView::from)
                .toList();
    }

    @GetMapping("/trash")
    public List<CustomerView> listTrash() {
        return customerRepository.findAllDeleted()
                .stream()
                .map(CustomerView::from)
                .toList();
    }

    @GetMapping("/{id}")
    public CustomerView getCustomer(@PathVariable Long id,
                                    @RequestParam(defaultValue = "false") boolean includeTrashed) {
        Customer customer = (includeTrashed
                ? customerRepository.findByIdIncludingDeleted(id)
                : customerRepository.findById(id))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Không tìm thấy khách hàng", "Không tìm thấy khách hàng id = " + id));
        return CustomerView.from(customer);
    }

    @PostMapping
    public ResponseEntity<CustomerView> createCustomer(@Valid @RequestBody CreateCustomerRequest req) {
        String phone = req.phone().trim();
        if (customerRepository.existsByPhone(phone)) {
            throw new ApiException(HttpStatus.CONFLICT, "Trùng số điện thoại", "Số điện thoại này đã tồn tại");
        }
        String email = req.email() == null || req.email().isBlank() ? null : req.email().trim();
        if (email != null && customerRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "Trùng email", "Email này đã tồn tại");
        }

        Customer customer = new Customer();
        customer.setName(req.name().trim());
        customer.setPhone(phone);
        customer.setEmail(email);
        customer.setBirthday(req.birthday());
        customer.setStatus("ACTIVE");
        Customer saved = customerRepository.save(customer);

        syncAuthBestEffort(new SyncCustomerAccountRequest(
                saved.getId(), saved.getName(), saved.getPhone(), req.password(), true, false));
        return ResponseEntity.status(HttpStatus.CREATED).body(CustomerView.from(saved));
    }

    @PutMapping("/{id}")
    public CustomerView updateCustomer(@PathVariable Long id,
                                       @Valid @RequestBody UpdateCustomerRequest req) {
        Customer customer = requireActiveCustomer(id);
        String phone = req.phone().trim();
        if (!phone.equals(customer.getPhone()) && customerRepository.existsByPhone(phone)) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Trùng số điện thoại", "Số điện thoại này đã thuộc về khách hàng khác");
        }
        String email = req.email() == null || req.email().isBlank() ? null : req.email().trim();
        if (email != null && !email.equalsIgnoreCase(customer.getEmail())
                && customerRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "Trùng email", "Email này đã thuộc về khách hàng khác");
        }

        customer.setName(req.name().trim());
        customer.setPhone(phone);
        customer.setEmail(email);
        customer.setBirthday(req.birthday());
        customer.touch();
        Customer saved = customerRepository.save(customer);

        syncAuthBestEffort(new SyncCustomerAccountRequest(
                saved.getId(), saved.getName(), saved.getPhone(), null, saved.isActive(), false));
        return CustomerView.from(saved);
    }

    @PatchMapping("/{id}/toggle-lock")
    public CustomerView toggleLock(@PathVariable Long id) {
        Customer customer = requireActiveCustomer(id);
        boolean nextLocked = customer.isActive();
        customer.setStatus(nextLocked ? "LOCKED" : "ACTIVE");
        customer.touch();
        Customer saved = customerRepository.save(customer);

        revokeAuthBestEffort(id, new RevokeCustomerRequest(false, nextLocked));
        return CustomerView.from(saved);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> softDelete(@PathVariable Long id) {
        Customer customer = requireActiveCustomer(id);
        customerRepository.delete(customer);
        revokeAuthBestEffort(id, new RevokeCustomerRequest(true, true));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/restore")
    public CustomerView restore(@PathVariable Long id) {
        Customer trashed = customerRepository.findDeletedById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Không tìm thấy trong thùng rác",
                        "Không tìm thấy khách hàng đã xóa với id = " + id));

        if (trashed.getPhone() != null && customerRepository.existsByPhone(trashed.getPhone())) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Xung đột số điện thoại",
                    "Không thể khôi phục vì số điện thoại " + trashed.getPhone() + " đang thuộc tài khoản khác");
        }

        customerRepository.restoreById(id);
        Customer restored = customerRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,
                        "Lỗi khôi phục", "Khôi phục khách hàng không thành công"));

        syncAuthBestEffort(new SyncCustomerAccountRequest(
                restored.getId(), restored.getName(), restored.getPhone(), null, restored.isActive(), true));
        return CustomerView.from(restored);
    }

    @DeleteMapping("/{id}/force")
    public ResponseEntity<Void> forceDelete(@PathVariable Long id) {
        Customer trashed = customerRepository.findDeletedById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Không tìm thấy trong thùng rác",
                        "Chỉ cho phép xóa vĩnh viễn khách hàng đang nằm trong thùng rác (id = " + id + ")"));

        referenceChecker.assertDeletable(trashed.getId());
        revokeAuthBestEffort(id, new RevokeCustomerRequest(true, true));
        customerRepository.forceDeleteById(id);
        return ResponseEntity.noContent().build();
    }

    private Customer requireActiveCustomer(Long id) {
        return customerRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Không tìm thấy khách hàng", "Không tìm thấy khách hàng id = " + id));
    }

    private void revokeAuthBestEffort(Long customerId, RevokeCustomerRequest request) {
        try {
            authServiceClient.revokeCustomerTokens(customerId, request);
        } catch (Exception ex) {
            log.warn("Không gọi được auth-service để thu hồi token customerId={}: {}", customerId, ex.getMessage());
        }
    }

    private void syncAuthBestEffort(SyncCustomerAccountRequest request) {
        try {
            authServiceClient.syncCustomerAccount(request);
        } catch (Exception ex) {
            log.warn("Không đồng bộ được tài khoản khách sang auth-service customerId={}: {}",
                    request.customerId(), ex.getMessage());
        }
    }
}

