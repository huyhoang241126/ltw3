package com.coffeeqr.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record StaffLoginRequest(
            @NotBlank(message = "Email không được để trống")
            @Email(message = "Email không đúng định dạng")
            String email,
            @NotBlank(message = "Mật khẩu không được để trống")
            String password
    ) {}

    public record CustomerLoginRequest(
            @NotBlank(message = "Số điện thoại không được để trống")
            String phone,
            @NotBlank(message = "Mật khẩu không được để trống")
            String password
    ) {}

    public record CustomerRegisterRequest(
            @NotBlank(message = "Họ tên không được để trống")
            @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
            String name,
            @NotBlank(message = "Số điện thoại không được để trống")
            @Pattern(regexp = "^[0-9]{9,15}$", message = "Số điện thoại gồm 9-15 chữ số")
            String phone,
            @NotBlank(message = "Mật khẩu không được để trống")
            @Size(min = 6, max = 100, message = "Mật khẩu tối thiểu 6 ký tự")
            String password,
            LocalDate birthday
    ) {}

    public record UpdateMeRequest(
            @NotBlank(message = "Họ tên không được để trống")
            @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
            String fullName
    ) {}

    public record ChangePasswordRequest(
            @NotBlank(message = "Mật khẩu hiện tại không được để trống")
            String currentPassword,
            @NotBlank(message = "Mật khẩu mới không được để trống")
            @Size(min = 6, max = 100, message = "Mật khẩu mới tối thiểu 6 ký tự")
            String newPassword
    ) {}

    public record UpdateCustomerProfileRequest(
            @NotBlank(message = "Họ tên không được để trống")
            @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
            String name,
            LocalDate birthday
    ) {}

    public record CreateStaffRequest(
            @NotBlank(message = "Họ tên không được để trống")
            @Size(max = 100)
            String fullName,
            @NotBlank(message = "Email không được để trống")
            @Email(message = "Email không đúng định dạng")
            @Size(max = 50)
            String email,
            @NotBlank(message = "Mật khẩu không được để trống")
            @Size(min = 6, max = 100)
            String password,
            @NotBlank(message = "Vai trò không được để trống")
            String role,
            Boolean active
    ) {}

    public record UpdateStaffRequest(
            @NotBlank(message = "Họ tên không được để trống")
            @Size(max = 100)
            String fullName,
            @NotBlank(message = "Email không được để trống")
            @Email(message = "Email không đúng định dạng")
            @Size(max = 50)
            String email,
            @Size(min = 6, max = 100)
            String password,
            @NotBlank(message = "Vai trò không được để trống")
            String role,
            Boolean active
    ) {}

    public record GuestTokenRequest(
            Long tableId,
            Long sessionId,
            String tableCode
    ) {}

    public record RevokeCustomerRequest(
            Boolean softDelete,
            Boolean lock
    ) {}

    public record SyncCustomerAccountRequest(
            Long customerId,
            String name,
            String phone,
            String password,
            Boolean active,
            Boolean restore
    ) {}

    public record StaffUserView(
            Long id,
            String username,
            String fullName,
            String role,
            boolean active,
            LocalDateTime createdAt
    ) {
        public static StaffUserView from(Account a) {
            return new StaffUserView(a.getId(), a.getUsername(), a.getFullName(),
                    a.getRole(), Boolean.TRUE.equals(a.getActive()), a.getCreatedAt());
        }
    }

    public record StaffLoginResponse(
            String accessToken,
            String tokenType,
            long expiresIn,
            StaffUserView user
    ) {}

    public record CustomerView(
            Long id,
            String name,
            String phone,
            LocalDate birthday,
            String status
    ) {}

    public record CustomerLoginResponse(
            String accessToken,
            String tokenType,
            long expiresIn,
            CustomerView customer
    ) {}

    public record GuestTokenResponse(
            String accessToken,
            String tokenType,
            long expiresIn
    ) {}
}

