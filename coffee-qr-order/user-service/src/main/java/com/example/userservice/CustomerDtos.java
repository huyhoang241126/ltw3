package com.example.userservice;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

public final class CustomerDtos {

    private CustomerDtos() {
    }

    /** DTO tương thích 100% với Lab 1–4 (/users, /users/{id}) và UserClient của order-service. */
    public record LegacyUserView(
            Long id,
            @JsonProperty("full_name") String fullName,
            String email,
            String phone,
            Boolean active
    ) {
        public static LegacyUserView from(Customer c) {
            return new LegacyUserView(c.getId(), c.getName(), c.getEmail(), c.getPhone(), c.isActive());
        }
    }

    public record LegacyCreateUserRequest(
            @JsonProperty("full_name") String fullName,
            String email,
            String phone,
            Boolean active
    ) {}

    public record CustomerView(
            Long id,
            String name,
            String email,
            String phone,
            LocalDate birthday,
            String status,
            LocalDateTime deletedAt,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static CustomerView from(Customer c) {
            return new CustomerView(
                    c.getId(), c.getName(), c.getEmail(), c.getPhone(),
                    c.getBirthday(), c.getStatus(), c.getDeletedAt(), c.getCreatedAt(), c.getUpdatedAt());
        }
    }

    public record CreateCustomerRequest(
            @NotBlank(message = "Họ tên không được để trống")
            @Size(max = 100)
            String name,
            @NotBlank(message = "Số điện thoại không được để trống")
            @Pattern(regexp = "^[0-9]{9,15}$", message = "Số điện thoại gồm 9-15 chữ số")
            String phone,
            String email,
            LocalDate birthday,
            String password
    ) {}

    public record UpdateCustomerRequest(
            @NotBlank(message = "Họ tên không được để trống")
            @Size(max = 100)
            String name,
            @NotBlank(message = "Số điện thoại không được để trống")
            @Pattern(regexp = "^[0-9]{9,15}$", message = "Số điện thoại gồm 9-15 chữ số")
            String phone,
            String email,
            LocalDate birthday
    ) {}

    public record InternalCreateCustomerRequest(
            String name,
            String phone,
            LocalDate birthday
    ) {}

    public record InternalUpdateCustomerRequest(
            String name,
            LocalDate birthday
    ) {}

    public record InternalCustomerDto(
            Long id,
            String name,
            String phone,
            LocalDate birthday,
            String status
    ) {
        public static InternalCustomerDto from(Customer c) {
            return new InternalCustomerDto(c.getId(), c.getName(), c.getPhone(), c.getBirthday(), c.getStatus());
        }
    }
}

