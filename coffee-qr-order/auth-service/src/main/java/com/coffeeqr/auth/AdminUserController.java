package com.coffeeqr.auth;

import com.coffeeqr.auth.AuthDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;

/** Quản trị tài khoản nhân sự (chỉ ADMIN). */
@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {

    private static final Set<String> STAFF_ROLES = Set.of("ADMIN", "STAFF", "KITCHEN");

    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenBlacklist tokenBlacklist;

    public AdminUserController(AccountRepository accountRepository,
                               PasswordEncoder passwordEncoder,
                               TokenBlacklist tokenBlacklist) {
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenBlacklist = tokenBlacklist;
    }

    @GetMapping
    public List<StaffUserView> listStaff(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status) {
        String q = search == null ? "" : search.trim().toLowerCase();
        String roleFilter = role == null ? "" : role.trim().toUpperCase();
        String statusFilter = status == null ? "" : status.trim().toUpperCase();

        return accountRepository.findByRoleNotAndActiveKeyOrderByRoleAscIdAsc("CUSTOMER", (short) 1)
                .stream()
                .filter(a -> q.isEmpty()
                        || a.getFullName().toLowerCase().contains(q)
                        || a.getUsername().toLowerCase().contains(q))
                .filter(a -> roleFilter.isEmpty() || a.getRole().equalsIgnoreCase(roleFilter))
                .filter(a -> statusFilter.isEmpty()
                        || ("ACTIVE".equals(statusFilter) && Boolean.TRUE.equals(a.getActive()))
                        || ("LOCKED".equals(statusFilter) && !Boolean.TRUE.equals(a.getActive())))
                .map(StaffUserView::from)
                .toList();
    }

    @PostMapping
    public ResponseEntity<StaffUserView> createStaff(@Valid @RequestBody CreateStaffRequest req) {
        String role = normalizeStaffRole(req.role());
        String email = req.email().trim().toLowerCase();

        if (accountRepository.existsByUsernameAndActiveKey(email, (short) 1)) {
            throw new ApiException(HttpStatus.CONFLICT, "Trùng email", "Email này đã được sử dụng");
        }

        Account account = new Account();
        account.setUsername(email);
        account.setFullName(req.fullName().trim());
        account.setPasswordHash(passwordEncoder.encode(req.password()));
        account.setRole(role);
        account.setActive(req.active() == null || req.active());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(StaffUserView.from(accountRepository.save(account)));
    }

    @PutMapping("/{id}")
    public StaffUserView updateStaff(@PathVariable Long id,
                                     @AuthenticationPrincipal Jwt jwt,
                                     @Valid @RequestBody UpdateStaffRequest req) {
        Account account = requireStaffAccount(id);
        Long selfId = Long.valueOf(jwt.getSubject());
        boolean nextActive = req.active() == null ? Boolean.TRUE.equals(account.getActive()) : req.active();

        if (account.getId().equals(selfId) && !nextActive) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Không hợp lệ", "Bạn không thể tự khóa tài khoản của chính mình");
        }

        String role = normalizeStaffRole(req.role());
        String email = req.email().trim().toLowerCase();
        if (!email.equalsIgnoreCase(account.getUsername())
                && accountRepository.existsByUsernameAndActiveKey(email, (short) 1)) {
            throw new ApiException(HttpStatus.CONFLICT, "Trùng email", "Email này đã thuộc về tài khoản khác");
        }

        boolean wasActive = Boolean.TRUE.equals(account.getActive());
        account.setFullName(req.fullName().trim());
        account.setUsername(email);
        account.setRole(role);
        account.setActive(nextActive);
        if (req.password() != null && !req.password().isBlank()) {
            account.setPasswordHash(passwordEncoder.encode(req.password()));
        }

        if (wasActive && !nextActive) {
            account.bumpTokenVersion();
            tokenBlacklist.setMinTokenVersion(account.getId(), account.getTokenVersion());
        } else {
            account.touch();
        }
        return StaffUserView.from(accountRepository.save(account));
    }

    @PatchMapping("/{id}/toggle-lock")
    public StaffUserView toggleLock(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        Account account = requireStaffAccount(id);
        Long selfId = Long.valueOf(jwt.getSubject());
        if (account.getId().equals(selfId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Không hợp lệ", "Bạn không thể khóa tài khoản đang đăng nhập của chính mình");
        }

        boolean nextActive = !Boolean.TRUE.equals(account.getActive());
        account.setActive(nextActive);
        if (!nextActive) {
            account.bumpTokenVersion();
            tokenBlacklist.setMinTokenVersion(account.getId(), account.getTokenVersion());
        } else {
            account.touch();
        }
        return StaffUserView.from(accountRepository.save(account));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteStaff(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        Account account = requireStaffAccount(id);
        Long selfId = Long.valueOf(jwt.getSubject());
        if (account.getId().equals(selfId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Không hợp lệ", "Bạn không thể xóa tài khoản đang đăng nhập của chính mình");
        }
        account.setActive(false);
        account.bumpTokenVersion();
        account.softDelete();
        accountRepository.save(account);
        tokenBlacklist.setMinTokenVersion(account.getId(), account.getTokenVersion());
        return ResponseEntity.noContent().build();
    }

    private Account requireStaffAccount(Long id) {
        return accountRepository.findByIdAndActiveKey(id, (short) 1)
                .filter(a -> STAFF_ROLES.contains(a.getRole()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy nhân sự", "Không tìm thấy tài khoản nhân sự với id = " + id));
    }

    private String normalizeStaffRole(String raw) {
        String role = raw == null ? "" : raw.trim().toUpperCase();
        if (!STAFF_ROLES.contains(role)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Vai trò không hợp lệ", "Vai trò nhân sự chỉ chấp nhận: ADMIN, STAFF, KITCHEN");
        }
        return role;
    }
}

