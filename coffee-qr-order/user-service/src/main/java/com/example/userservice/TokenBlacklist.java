package com.example.userservice;

/** Kiểm tra token đã bị thu hồi cùng quy ước key Redis với auth-service. */
public interface TokenBlacklist {

    boolean isTokenRevoked(String jti);

    Integer getMinTokenVersion(Long accountId);
}

