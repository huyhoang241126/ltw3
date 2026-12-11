package com.example.userservice;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.sql.Connection;

/**
 * Di chuyển dữ liệu idempotent từ bảng users cũ sang customers (giữ nguyên id, không xóa bảng users cũ),
 * đồng bộ 2 SĐT mẫu theo B9 (id=1: 0912345678, id=2: 0901234567) nếu vẫn là giá trị seed cũ,
 * và khởi tạo 2 khách mẫu khi DB còn trống (tương thích cả PostgreSQL 16 và H2).
 */
@Component
public class UserDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(UserDataSeeder.class);

    private final CustomerRepository customerRepository;
    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public UserDataSeeder(CustomerRepository customerRepository,
                          JdbcTemplate jdbcTemplate,
                          DataSource dataSource) {
        this.customerRepository = customerRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.dataSource = dataSource;
    }

    @Override
    @Transactional
    public void run(String... args) {
        Long existingCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM customers", Long.class);
        if (existingCount != null && existingCount == 0) {
            int copied = copyFromLegacyUsersIfPresent();
            if (copied > 0) {
                resetCustomersSequence();
                log.info("Đã sao chép {} bản ghi từ bảng users cũ sang customers", copied);
            } else {
                seedFreshCustomers();
            }
        }
        alignLegacySeedPhonesIfNeeded();
    }

    private int copyFromLegacyUsersIfPresent() {
        try {
            Long legacyCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM users", Long.class);
            if (legacyCount == null || legacyCount == 0) {
                return 0;
            }
            return jdbcTemplate.update("""
                    INSERT INTO customers (id, name, email, phone, status, active_key, created_at, updated_at)
                    SELECT id, full_name, email, phone,
                           CASE WHEN active = TRUE THEN 'ACTIVE' ELSE 'LOCKED' END,
                           1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
                    FROM users
                    ORDER BY id
                    """);
        } catch (Exception ex) {
            log.debug("Không sao chép từ bảng users cũ: {}", ex.getMessage());
            return 0;
        }
    }

    private void resetCustomersSequence() {
        Long maxId = jdbcTemplate.queryForObject("SELECT COALESCE(MAX(id), 0) FROM customers", Long.class);
        long nextId = (maxId == null ? 0 : maxId) + 1;
        if (isPostgres()) {
            jdbcTemplate.queryForObject(
                    "SELECT setval(pg_get_serial_sequence('customers', 'id'), ?, false)",
                    Long.class, nextId);
        } else {
            jdbcTemplate.execute("ALTER TABLE customers ALTER COLUMN id RESTART WITH " + nextId);
        }
    }

    private void seedFreshCustomers() {
        Customer c1 = new Customer();
        c1.setName("Trần Đinh Huy Hoàng");
        c1.setEmail("hoang.tran@coffeeqr.vn");
        c1.setPhone("0912345678");
        c1.setStatus("ACTIVE");
        customerRepository.save(c1);

        Customer c2 = new Customer();
        c2.setName("Dương Hoàng Sơn");
        c2.setEmail("son.duong@coffeeqr.vn");
        c2.setPhone("0901234567");
        c2.setStatus("ACTIVE");
        customerRepository.save(c2);
        log.info("Đã khởi tạo 2 khách hàng mẫu trong customers (id=1: 0912345678, id=2: 0901234567)");
    }

    /**
     * Đổi SĐT seed cũ (id=1: 0901234567, id=2: 0907654321) sang B9 (id=1: 0912345678, id=2: 0901234567)
     * theo đúng thứ tự (đổi id=1 trước để tránh đụng unique 0901234567).
     */
    private void alignLegacySeedPhonesIfNeeded() {
        Customer c1 = customerRepository.findById(1L).orElse(null);
        Customer c2 = customerRepository.findById(2L).orElse(null);
        if (c1 == null || c2 == null) {
            return;
        }
        if ("0901234567".equals(c1.getPhone()) && "0907654321".equals(c2.getPhone())
                && !customerRepository.existsByPhone("0912345678")) {
            c1.setPhone("0912345678");
            c1.touch();
            customerRepository.saveAndFlush(c1);

            c2.setPhone("0901234567");
            c2.touch();
            customerRepository.saveAndFlush(c2);
            log.info("Đã đồng bộ SĐT khách mẫu theo B9 (id=1 -> 0912345678, id=2 -> 0901234567)");
        }
    }

    private boolean isPostgres() {
        try (Connection conn = dataSource.getConnection()) {
            String product = conn.getMetaData().getDatabaseProductName();
            return product != null && product.toLowerCase().contains("postgres");
        } catch (Exception ex) {
            return false;
        }
    }
}
