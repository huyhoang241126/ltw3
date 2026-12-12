package com.example.userservice;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/** Đọc cùng key Redis auth:blacklist:{jti} và auth:revoked-user:{accountId} do auth-service ghi. */
@Component
@ConditionalOnProperty(name = "app.blacklist.type", havingValue = "redis")
public class RedisTokenBlacklist implements TokenBlacklist {

    private final StringRedisTemplate redis;

    public RedisTokenBlacklist(StringRedisTemplate redis) {
        this.redis = redis;
    }

    @Override
    public boolean isTokenRevoked(String jti) {
        return Boolean.TRUE.equals(redis.hasKey("auth:blacklist:" + jti));
    }

    @Override
    public Integer getMinTokenVersion(Long accountId) {
        String v = redis.opsForValue().get("auth:revoked-user:" + accountId);
        return v == null ? null : Integer.valueOf(v);
    }
}

