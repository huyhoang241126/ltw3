package com.coffeeqr.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/**
 * Bản Docker: lưu trên Redis.
 * - auth:blacklist:{jti}: token đã đăng xuất (TTL = thời gian còn lại của token)
 * - auth:revoked-user:{accountId}: token_version tối thiểu còn hợp lệ (Gateway Phase 7 sẽ đọc)
 */
@Component
@ConditionalOnProperty(name = "app.blacklist.type", havingValue = "redis")
public class RedisTokenBlacklist implements TokenBlacklist {

    private final StringRedisTemplate redis;
    private final Duration userKeyTtl;

    public RedisTokenBlacklist(StringRedisTemplate redis,
                               @Value("${app.jwt.staff-ttl-minutes:480}") long staffTtlMinutes) {
        this.redis = redis;
        // Giữ bản ghi lâu hơn TTL tối đa của token một chút
        this.userKeyTtl = Duration.ofMinutes(staffTtlMinutes + 60);
    }

    @Override
    public void revokeToken(String jti, Instant expiresAt) {
        Duration ttl = Duration.between(Instant.now(), expiresAt);
        if (ttl.isNegative() || ttl.isZero()) {
            return;
        }
        redis.opsForValue().set("auth:blacklist:" + jti, "1", ttl);
    }

    @Override
    public boolean isTokenRevoked(String jti) {
        return Boolean.TRUE.equals(redis.hasKey("auth:blacklist:" + jti));
    }

    @Override
    public void setMinTokenVersion(Long accountId, int minVersion) {
        redis.opsForValue().set("auth:revoked-user:" + accountId, String.valueOf(minVersion), userKeyTtl);
    }

    @Override
    public Integer getMinTokenVersion(Long accountId) {
        String v = redis.opsForValue().get("auth:revoked-user:" + accountId);
        return v == null ? null : Integer.valueOf(v);
    }
}

