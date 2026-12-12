package com.coffeeqr.auth;

import com.coffeeqr.auth.AuthDtos.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Endpoint nội bộ dành cho các microservice trong mạng Docker (Gateway KHÔNG định tuyến /internal/**).
 */
@RestController
@RequestMapping("/internal/auth")
public class InternalAuthController {

    private final AccountRepository accountRepository;
    private final JwtTokenService jwtTokenService;
    private final TokenBlacklist tokenBlacklist;
    private final PasswordEncoder passwordEncoder;

    public InternalAuthController(AccountRepository accountRepository,
                                  JwtTokenService jwtTokenService,
                                  TokenBlacklist tokenBlacklist,
                                  PasswordEncoder passwordEncoder) {
        this.accountRepository = accountRepository;
        this.jwtTokenService = jwtTokenService;
        this.tokenBlacklist = tokenBlacklist;
        this.passwordEncoder = passwordEncoder;
    }

    /** table-service gọi sau khi xác thực QR bàn để cấp JWT ngắn hạn cho khách vãng lai. */
    @PostMapping("/guest-token")
    public GuestTokenResponse issueGuestToken(@RequestBody GuestTokenRequest req) {
        if (req.tableId() == null || req.sessionId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Thiếu thông tin phiên bàn", "tableId và sessionId không được để trống");
        }
        JwtTokenService.IssuedToken issued = jwtTokenService.issueGuestToken(
                req.tableId(), req.sessionId(), req.tableCode());
        return new GuestTokenResponse(issued.token(), "Bearer", issued.expiresInSeconds());
    }

    /** user-service gọi khi Admin khóa, mở khóa hoặc xóa mềm khách hàng. */
    @PostMapping("/users/{customerId}/revoke")
    public ResponseEntity<Void> revokeCustomerTokens(
            @PathVariable Long customerId,
            @RequestBody(required = false) RevokeCustomerRequest req) {
        List<Account> accounts = accountRepository.findByCustomerId(customerId);
        for (Account acc : accounts) {
            if (req != null && Boolean.TRUE.equals(req.softDelete())) {
                acc.setActive(false);
                acc.bumpTokenVersion();
                acc.softDelete();
                accountRepository.save(acc);
                tokenBlacklist.setMinTokenVersion(acc.getId(), acc.getTokenVersion());
                continue;
            }
            if (req != null && req.lock() != null) {
                boolean locked = Boolean.TRUE.equals(req.lock());
                acc.setActive(!locked);
                if (locked) {
                    acc.bumpTokenVersion();
                    tokenBlacklist.setMinTokenVersion(acc.getId(), acc.getTokenVersion());
                } else {
                    acc.touch();
                }
                accountRepository.save(acc);
                continue;
            }
            acc.bumpTokenVersion();
            accountRepository.save(acc);
            tokenBlacklist.setMinTokenVersion(acc.getId(), acc.getTokenVersion());
        }
        return ResponseEntity.noContent().build();
    }

    /** user-service gọi khi Admin tạo/sửa/khôi phục hồ sơ khách để đồng bộ tài khoản đăng nhập. */
    @PostMapping("/accounts/sync")
    public ResponseEntity<Void> syncCustomerAccount(@RequestBody SyncCustomerAccountRequest req) {
        if (req.customerId() == null || req.phone() == null || req.phone().isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        String phone = req.phone().trim();

        if (Boolean.TRUE.equals(req.restore())) {
            List<Account> list = accountRepository.findByCustomerId(req.customerId());
            for (Account acc : list) {
                if (acc.isDeleted()) {
                    if (accountRepository.existsByUsernameAndActiveKey(phone, (short) 1)) {
                        throw new ApiException(HttpStatus.CONFLICT,
                                "Trùng số điện thoại", "Số điện thoại đã thuộc về tài khoản đang hoạt động");
                    }
                    acc.setUsername(phone);
                    if (req.name() != null) acc.setFullName(req.name().trim());
                    acc.setActive(req.active() == null || req.active());
                    acc.restore();
                    accountRepository.save(acc);
                }
            }
            return ResponseEntity.noContent().build();
        }

        Account existing = accountRepository.findFirstByCustomerIdAndActiveKey(req.customerId(), (short) 1)
                .orElse(null);
        if (existing != null) {
            if (!phone.equals(existing.getUsername())
                    && accountRepository.existsByUsernameAndActiveKey(phone, (short) 1)) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "Trùng số điện thoại", "Số điện thoại đã thuộc về tài khoản khác");
            }
            existing.setUsername(phone);
            if (req.name() != null) existing.setFullName(req.name().trim());
            if (req.password() != null && !req.password().isBlank()) {
                existing.setPasswordHash(passwordEncoder.encode(req.password()));
            }
            if (req.active() != null) {
                boolean wasActive = Boolean.TRUE.equals(existing.getActive());
                existing.setActive(req.active());
                if (wasActive && !req.active()) {
                    existing.bumpTokenVersion();
                    tokenBlacklist.setMinTokenVersion(existing.getId(), existing.getTokenVersion());
                }
            }
            existing.touch();
            accountRepository.save(existing);
            return ResponseEntity.noContent().build();
        }

        if (req.password() == null || req.password().isBlank()) {
            return ResponseEntity.noContent().build();
        }
        if (accountRepository.existsByUsernameAndActiveKey(phone, (short) 1)) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Trùng số điện thoại", "Số điện thoại đã được đăng ký");
        }
        Account created = new Account();
        created.setUsername(phone);
        created.setFullName(req.name() == null ? phone : req.name().trim());
        created.setPasswordHash(passwordEncoder.encode(req.password()));
        created.setRole("CUSTOMER");
        created.setCustomerId(req.customerId());
        created.setActive(req.active() == null || req.active());
        accountRepository.save(created);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }
}

