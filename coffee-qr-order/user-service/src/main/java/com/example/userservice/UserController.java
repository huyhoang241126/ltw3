package com.example.userservice;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/users")
public class UserController {

    private final UserRepository userRepository;

    public UserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping
    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<User> getUserById(@PathVariable Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "User Not Found", "Không tìm thấy người dùng với id = " + id));
        return ResponseEntity.ok(user);
    }

    @PostMapping
    public ResponseEntity<User> createUser(@RequestBody User user) {
        if (user.getFullName() == null || user.getFullName().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid User", "Họ tên (full_name) không được để trống");
        }
        if (user.getEmail() == null || user.getEmail().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid User", "Email không được để trống");
        }
        user.setId(null);
        user.setFullName(user.getFullName().trim());
        user.setEmail(user.getEmail().trim());
        if (user.getActive() == null) {
            user.setActive(true);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(userRepository.save(user));
    }
}
