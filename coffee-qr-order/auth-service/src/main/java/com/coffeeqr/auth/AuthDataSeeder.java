package com.coffeeqr.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Seed tài khoản dev idempotent (chỉ chạy khi SEED_DEV_ACCOUNTS=true; mật khẩu lấy từ .env).
 */
@Component
public class AuthDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(AuthDataSeeder.class);

    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final boolean seedDevAccounts;
    private final String adminPassword;
    private final String staffPassword;
    private final String customerPassword;

    public AuthDataSeeder(AccountRepository accountRepository,
                          PasswordEncoder passwordEncoder,
                          @Value("${app.seed.dev-accounts:false}") boolean seedDevAccounts,
                          @Value("${app.seed.admin-password:}") String adminPassword,
                          @Value("${app.seed.staff-password:}") String staffPassword,
                          @Value("${app.seed.customer-password:}") String customerPassword) {
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
        this.seedDevAccounts = seedDevAccounts;
        this.adminPassword = adminPassword;
        this.staffPassword = staffPassword;
        this.customerPassword = customerPassword;
    }

    @Override
    public void run(String... args) {
        if (!seedDevAccounts) {
            return;
        }
        seedIfMissing("admin@coffee.test", "Quản trị viên", "ADMIN", null, adminPassword);
        seedIfMissing("staff1@coffee.test", "Nhân viên 1", "STAFF", null, staffPassword);
        seedIfMissing("staff2@coffee.test", "Nhân viên 2", "STAFF", null, staffPassword);
        seedIfMissing("0912345678", "Trần Đinh Huy Hoàng", "CUSTOMER", 1L, customerPassword);
        seedIfMissing("0901234567", "Dương Hoàng Sơn", "CUSTOMER", 2L, customerPassword);
    }

    private void seedIfMissing(String username, String fullName, String role, Long customerId, String rawPassword) {
        if (rawPassword == null || rawPassword.isBlank()) {
            log.warn("Bỏ qua seed tài khoản {} vì biến mật khẩu trong .env đang trống", username);
            return;
        }
        if (accountRepository.existsByUsernameAndActiveKey(username, (short) 1)) {
            return;
        }
        Account account = new Account();
        account.setUsername(username);
        account.setFullName(fullName);
        account.setPasswordHash(passwordEncoder.encode(rawPassword));
        account.setRole(role);
        account.setCustomerId(customerId);
        account.setActive(true);
        accountRepository.save(account);
        log.info("Đã khởi tạo tài khoản dev {} (role={})", username, role);
    }
}

