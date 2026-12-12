package com.coffeeqr.auth;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** Ký và cấp JWT HS256 dùng khóa JWT_SECRET từ biến môi trường. */
@Service
public class JwtTokenService {

    private final JwtEncoder jwtEncoder;
    private final SecretKey secretKey;
    private final long staffTtlMinutes;
    private final long customerTtlMinutes;

    public JwtTokenService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.staff-ttl-minutes:480}") long staffTtlMinutes,
            @Value("${app.jwt.customer-ttl-minutes:240}") long customerTtlMinutes) {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("JWT_SECRET phải có ít nhất 32 byte để ký HS256");
        }
        this.secretKey = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        this.jwtEncoder = new NimbusJwtEncoder(new ImmutableSecret<>(this.secretKey));
        this.staffTtlMinutes = staffTtlMinutes;
        this.customerTtlMinutes = customerTtlMinutes;
    }

    public SecretKey getSecretKey() {
        return secretKey;
    }

    public IssuedToken issueForAccount(Account account) {
        Instant now = Instant.now();
        long ttlMinutes = "CUSTOMER".equals(account.getRole()) ? customerTtlMinutes : staffTtlMinutes;
        Instant expiresAt = now.plus(Duration.ofMinutes(ttlMinutes));
        String jti = UUID.randomUUID().toString();

        JwtClaimsSet.Builder builder = JwtClaimsSet.builder()
                .issuer("coffee-qr-auth")
                .issuedAt(now)
                .expiresAt(expiresAt)
                .id(jti)
                .subject(String.valueOf(account.getId()))
                .claim("username", account.getUsername())
                .claim("fullName", account.getFullName())
                .claim("role", account.getRole())
                .claim("tv", account.getTokenVersion());

        if (account.getCustomerId() != null) {
            builder.claim("customerId", account.getCustomerId());
        }

        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(header, builder.build())).getTokenValue();
        return new IssuedToken(token, ttlMinutes * 60, jti, expiresAt);
    }

    /** Cấp JWT ngắn hạn cho khách vãng lai quét QR tại bàn (role CUSTOMER). */
    public IssuedToken issueGuestToken(Long tableId, Long sessionId, String tableCode) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(Duration.ofMinutes(customerTtlMinutes));
        String jti = UUID.randomUUID().toString();

        JwtClaimsSet.Builder builder = JwtClaimsSet.builder()
                .issuer("coffee-qr-auth")
                .issuedAt(now)
                .expiresAt(expiresAt)
                .id(jti)
                .subject("guest:" + tableId + ":" + sessionId)
                .claim("role", "CUSTOMER")
                .claim("guest", true)
                .claim("tableId", tableId)
                .claim("sessionId", sessionId);

        if (tableCode != null && !tableCode.isBlank()) {
            builder.claim("tableCode", tableCode);
        }

        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(header, builder.build())).getTokenValue();
        return new IssuedToken(token, customerTtlMinutes * 60, jti, expiresAt);
    }

    public record IssuedToken(String token, long expiresInSeconds, String jti, Instant expiresAt) {
    }
}

