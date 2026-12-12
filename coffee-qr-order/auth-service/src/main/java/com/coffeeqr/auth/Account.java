package com.coffeeqr.auth;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Tài khoản đăng nhập (bảng users của auth_db): nhân sự (email) và khách (SĐT).
 * Xóa mềm bằng deleted_at + active_key (NULL khi đã xóa) để tạo lại được cùng username.
 */
@Entity
@Table(name = "users",
        uniqueConstraints = @UniqueConstraint(name = "uq_users_username_active", columnNames = {"username", "active_key"}))
public class Account {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String username;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    @Column(nullable = false, length = 20)
    private String role;

    /** Tham chiếu logic tới user_db.customers.id (không FK chéo DB); null với nhân sự. */
    @Column(name = "customer_id")
    private Long customerId;

    @Column(nullable = false)
    private Boolean active = true;

    @Column(name = "token_version", nullable = false)
    private Integer tokenVersion = 1;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Column(name = "active_key")
    private Short activeKey = 1;

    public Account() {
    }

    public boolean isDeleted() {
        return deletedAt != null;
    }

    public void softDelete() {
        this.deletedAt = LocalDateTime.now();
        this.activeKey = null;
        touch();
    }

    public void restore() {
        this.deletedAt = null;
        this.activeKey = 1;
        touch();
    }

    public void bumpTokenVersion() {
        this.tokenVersion = this.tokenVersion + 1;
        touch();
    }

    public void touch() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public Long getCustomerId() { return customerId; }
    public void setCustomerId(Long customerId) { this.customerId = customerId; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }
    public Integer getTokenVersion() { return tokenVersion; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public LocalDateTime getDeletedAt() { return deletedAt; }
}

