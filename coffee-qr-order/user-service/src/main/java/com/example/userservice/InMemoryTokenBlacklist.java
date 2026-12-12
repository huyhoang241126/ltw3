package com.example.userservice;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Bản chạy lẻ (H2/local) và test. */
@Component
@ConditionalOnProperty(name = "app.blacklist.type", havingValue = "memory", matchIfMissing = true)
public class InMemoryTokenBlacklist implements TokenBlacklist {

    private final Map<String, Instant> revokedTokens = new ConcurrentHashMap<>();
    private final Map<Long, Integer> minVersions = new ConcurrentHashMap<>();

    public void revokeToken(String jti, Instant expiresAt) {
        revokedTokens.put(jti, expiresAt);
    }

    public void setMinTokenVersion(Long accountId, int minVersion) {
        minVersions.put(accountId, minVersion);
    }

    @Override
    public boolean isTokenRevoked(String jti) {
        Instant exp = revokedTokens.get(jti);
        return exp != null && exp.isAfter(Instant.now());
    }

    @Override
    public Integer getMinTokenVersion(Long accountId) {
        return minVersions.get(accountId);
    }
}

