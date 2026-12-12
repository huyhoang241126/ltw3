package com.coffeeqr.auth;

import com.coffeeqr.auth.AuthDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Map;
import java.util.Set;

@RestController
public class AuthController {

    private static final Set<String> STAFF_ROLES = Set.of("ADMIN", "STAFF", "KITCHEN");

    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;
    private final TokenBlacklist tokenBlacklist;

    public AuthController(AccountRepository accountRepository,
                          PasswordEncoder passwordEncoder,
                          JwtTokenService jwtTokenService,
                          TokenBlacklist tokenBlacklist) {
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
        this.tokenBlacklist = tokenBlacklist;
    }

    @GetMapping("/api/ping")
    public Map<String, Object> ping() {
        return Map.of(
                "status", "ok",
                "service", "auth-service",
                "timestamp", Instant.now().toString()
        );
    }

    @PostMapping("/api/auth/login")
    public ResponseEntity<StaffLoginResponse> staffLogin(@Valid @RequestBody StaffLoginRequest req) {
        String email = req.email().trim().toLowerCase();
        Account account = accountRepository.findByUsernameAndActiveKey(email, (short) 1)
                .filter(a -> STAFF_ROLES.contains(a.getRole()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,
                        "Đăng nhập thất bại", "Email hoặc mật khẩu không đúng"));

        if (!passwordEncoder.matches(req.password(), account.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED,
                    "Đăng nhập thất bại", "Email hoặc mật khẩu không đúng");
        }

        if (!Boolean.TRUE.equals(account.getActive())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Tài khoản bị khóa", "Tài khoản của bạn đã bị khóa bởi quản trị viên");
        }

        JwtTokenService.IssuedToken issued = jwtTokenService.issueForAccount(account);
        return ResponseEntity.ok(new StaffLoginResponse(
                issued.token(), "Bearer", issued.expiresInSeconds(), StaffUserView.from(account)));
    }

    @PostMapping("/api/auth/logout")
    public ResponseEntity<Void> staffLogout(@AuthenticationPrincipal Jwt jwt) {
        if (jwt.getId() != null && jwt.getExpiresAt() != null) {
            tokenBlacklist.revokeToken(jwt.getId(), jwt.getExpiresAt());
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/me")
    public StaffUserView getMe(@AuthenticationPrincipal Jwt jwt) {
        Account account = requireActiveAccount(jwt);
        return StaffUserView.from(account);
    }

    @PutMapping("/api/me")
    public StaffUserView updateMe(@AuthenticationPrincipal Jwt jwt,
                                  @Valid @RequestBody UpdateMeRequest req) {
        Account account = requireActiveAccount(jwt);
        account.setFullName(req.fullName().trim());
        account.touch();
        accountRepository.save(account);
        return StaffUserView.from(account);
    }

    @PutMapping("/api/me/password")
    public ResponseEntity<Map<String, String>> changePassword(@AuthenticationPrincipal Jwt jwt,
                                                              @Valid @RequestBody ChangePasswordRequest req) {
        Account account = requireActiveAccount(jwt);
        if (!passwordEncoder.matches(req.currentPassword(), account.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Mật khẩu không đúng", "Mật khẩu hiện tại không chính xác");
        }
        account.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        account.touch();
        accountRepository.save(account);
        return ResponseEntity.ok(Map.of("message", "Đã đổi mật khẩu thành công"));
    }

    private Account requireActiveAccount(Jwt jwt) {
        Long accountId = Long.valueOf(jwt.getSubject());
        return accountRepository.findByIdAndActiveKey(accountId, (short) 1)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,
                        "Chưa xác thực", "Không tìm thấy tài khoản"));
    }
}

