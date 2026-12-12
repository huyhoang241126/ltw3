package com.coffeeqr.auth;

import com.coffeeqr.auth.AuthDtos.*;
import feign.FeignException;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/customer")
public class CustomerAuthController {

    private static final Logger log = LoggerFactory.getLogger(CustomerAuthController.class);

    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;
    private final TokenBlacklist tokenBlacklist;
    private final UserServiceClient userServiceClient;

    public CustomerAuthController(AccountRepository accountRepository,
                                  PasswordEncoder passwordEncoder,
                                  JwtTokenService jwtTokenService,
                                  TokenBlacklist tokenBlacklist,
                                  UserServiceClient userServiceClient) {
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
        this.tokenBlacklist = tokenBlacklist;
        this.userServiceClient = userServiceClient;
    }

    @PostMapping("/register")
    public ResponseEntity<CustomerLoginResponse> register(@Valid @RequestBody CustomerRegisterRequest req) {
        String phone = req.phone().trim();
        String name = req.name().trim();

        if (accountRepository.existsByUsernameAndActiveKey(phone, (short) 1)) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Trùng số điện thoại", "Số điện thoại này đã được đăng ký");
        }

        // Bước 1: Tạo hồ sơ khách ở user-service trước
        UserServiceClient.CustomerProfileDto profile;
        try {
            profile = userServiceClient.createCustomer(
                    new UserServiceClient.CreateCustomerInternalRequest(name, phone, req.birthday()));
        } catch (FeignException.Conflict ex) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Trùng số điện thoại", "Số điện thoại này đã tồn tại");
        }

        // Bước 2: Lưu tài khoản auth_db; lỗi thì gọi bù trừ xóa hồ sơ vừa tạo ở user-service
        Account saved;
        try {
            Account account = new Account();
            account.setUsername(phone);
            account.setFullName(name);
            account.setPasswordHash(passwordEncoder.encode(req.password()));
            account.setRole("CUSTOMER");
            account.setCustomerId(profile.id());
            account.setActive(true);
            saved = accountRepository.save(account);
        } catch (RuntimeException ex) {
            log.warn("Lưu tài khoản thất bại sau khi tạo hồ sơ customerId={}, thực hiện bù trừ", profile.id(), ex);
            try {
                userServiceClient.compensateDeleteCustomer(profile.id());
            } catch (Exception compEx) {
                log.error("Bù trừ xóa hồ sơ customerId={} thất bại", profile.id(), compEx);
            }
            throw ex;
        }

        JwtTokenService.IssuedToken issued = jwtTokenService.issueForAccount(saved);
        CustomerView customerView = new CustomerView(
                profile.id(), profile.name(), profile.phone(), profile.birthday(), profile.status());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new CustomerLoginResponse(issued.token(), "Bearer", issued.expiresInSeconds(), customerView));
    }

    @PostMapping("/login")
    public ResponseEntity<CustomerLoginResponse> login(@Valid @RequestBody CustomerLoginRequest req) {
        String phone = req.phone().trim();
        Account account = accountRepository.findByUsernameAndActiveKey(phone, (short) 1)
                .filter(a -> "CUSTOMER".equals(a.getRole()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,
                        "Đăng nhập thất bại", "Số điện thoại hoặc mật khẩu không đúng"));

        if (!passwordEncoder.matches(req.password(), account.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED,
                    "Đăng nhập thất bại", "Số điện thoại hoặc mật khẩu không đúng");
        }

        if (!Boolean.TRUE.equals(account.getActive())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Tài khoản bị khóa", "Tài khoản khách hàng của bạn đã bị khóa");
        }

        CustomerView customerView = loadCustomerView(account);
        if ("LOCKED".equalsIgnoreCase(customerView.status())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Tài khoản bị khóa", "Tài khoản khách hàng của bạn đã bị khóa");
        }

        JwtTokenService.IssuedToken issued = jwtTokenService.issueForAccount(account);
        return ResponseEntity.ok(new CustomerLoginResponse(
                issued.token(), "Bearer", issued.expiresInSeconds(), customerView));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal Jwt jwt) {
        if (jwt.getId() != null && jwt.getExpiresAt() != null) {
            tokenBlacklist.revokeToken(jwt.getId(), jwt.getExpiresAt());
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/profile")
    public CustomerView getProfile(@AuthenticationPrincipal Jwt jwt) {
        Long customerId = requireCustomerIdFromJwt(jwt);
        UserServiceClient.CustomerProfileDto profile = userServiceClient.getCustomer(customerId);
        return new CustomerView(profile.id(), profile.name(), profile.phone(), profile.birthday(), profile.status());
    }

    @PutMapping("/profile")
    public CustomerView updateProfile(@AuthenticationPrincipal Jwt jwt,
                                      @Valid @RequestBody UpdateCustomerProfileRequest req) {
        // Bắt buộc lấy customerId từ JWT, không lấy từ body
        Long customerId = requireCustomerIdFromJwt(jwt);
        UserServiceClient.CustomerProfileDto updated = userServiceClient.updateCustomer(
                customerId, new UserServiceClient.UpdateCustomerInternalRequest(req.name().trim(), req.birthday()));

        accountRepository.findFirstByCustomerIdAndActiveKey(customerId, (short) 1).ifPresent(acc -> {
            acc.setFullName(updated.name());
            acc.touch();
            accountRepository.save(acc);
        });
        return new CustomerView(updated.id(), updated.name(), updated.phone(), updated.birthday(), updated.status());
    }

    private Long requireCustomerIdFromJwt(Jwt jwt) {
        Number claim = jwt.getClaim("customerId");
        if (claim == null) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Không có hồ sơ thành viên", "Phiên khách vãng lai không có hồ sơ thành viên");
        }
        return claim.longValue();
    }

    private CustomerView loadCustomerView(Account account) {
        if (account.getCustomerId() == null) {
            return new CustomerView(null, account.getFullName(), account.getUsername(), null, "ACTIVE");
        }
        try {
            UserServiceClient.CustomerProfileDto p = userServiceClient.getCustomer(account.getCustomerId());
            return new CustomerView(p.id(), p.name(), p.phone(), p.birthday(), p.status());
        } catch (FeignException.NotFound ex) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Tài khoản không khả dụng", "Hồ sơ khách hàng đã bị xóa hoặc không tồn tại");
        }
    }
}

