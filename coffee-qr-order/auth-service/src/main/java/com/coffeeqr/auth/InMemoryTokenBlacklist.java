package com.coffeeqr.auth;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Bản chạy lẻ (H2/local) và test: lưu trong bộ nhớ, không cần Redis. */
@Component
@ConditionalOnProperty(name = "app.blacklist.type", havingValue = "memory", matchIfMissing = true)
public class InMemoryTokenBlacklist implements TokenBlacklist {

    private final Map<String, Instant> revokedTokens = new ConcurrentHashMap<>();
    private final Map<Long, Integer> minVersions = new ConcurrentHashMap<>();

    @Override
    public void revokeToken(String jti, Instant expiresAt) {
        Instant now = Instant.now();
        revokedTokens.values().removeIf(exp -> exp.isBefore(now));
        revokedTokens.put(jti, expiresAt);
    }

    @Override
    public boolean isTokenRevoked(String jti) {
        Instant exp = revokedTokens.get(jti);
        return exp != null && exp.isAfter(Instant.now());
    }

    @Override
    public void setMinTokenVersion(Long accountId, int minVersion) {
        minVersions.put(accountId, minVersion);
    }

    @Override
    public Integer getMinTokenVersion(Long accountId) {
        return minVersions.get(accountId);
    }
}

