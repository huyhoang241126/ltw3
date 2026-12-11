package com.coffeeqr.auth;

import java.time.Instant;

/** Danh sách đen JWT (jti) và phiên bản token tối thiểu theo người dùng (cho Gateway ở Phase 7). */
public interface TokenBlacklist {

    /** Đánh dấu một token (theo jti) đã đăng xuất, giữ đến khi token hết hạn. */
    void revokeToken(String jti, Instant expiresAt);

    boolean isTokenRevoked(String jti);

    /** Ghi token_version tối thiểu còn hợp lệ của một tài khoản (khóa/xóa/đổi mật khẩu). */
    void setMinTokenVersion(Long accountId, int minVersion);

    /** Trả null nếu chưa có bản ghi. */
    Integer getMinTokenVersion(Long accountId);
}

