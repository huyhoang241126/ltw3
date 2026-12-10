package com.example.userservice;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

/**
 * Khởi tạo dữ liệu khách hàng mẫu idempotent cho user_db (chỉ chèn khi bảng còn trống).
 */
@Component
public class UserDataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;

    public UserDataSeeder(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;
        }

        User u1 = new User();
        u1.setFullName("Trần Đinh Huy Hoàng");
        u1.setEmail("hoang.tran@coffeeqr.vn");
        u1.setPhone("0901234567");
        u1.setActive(true);
        userRepository.save(u1);

        User u2 = new User();
        u2.setFullName("Dương Hoàng Sơn");
        u2.setEmail("son.duong@coffeeqr.vn");
        u2.setPhone("0907654321");
        u2.setActive(true);
        userRepository.save(u2);
    }
}

