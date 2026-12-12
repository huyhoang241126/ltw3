package com.example.userservice;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Bảo vệ /api/admin/customers/** bằng JWT HS256 dùng chung JWT_SECRET và kiểm tra danh sách thu hồi Redis.
 * Bảo vệ /internal/** bằng InternalApiKeyFilter (X-Internal-Key).
 * Giữ mở /users/** để 8 kịch bản Lab 1–4 và order-service tiếp tục hoạt động.
 */
@Configuration
@EnableWebSecurity
public class UserSecurityConfig {

    @Bean
    public JwtDecoder jwtDecoder(@Value("${app.jwt.secret}") String secret,
                                 TokenBlacklist tokenBlacklist) {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("JWT_SECRET phải có ít nhất 32 byte");
        }
        SecretKeySpec key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key)
                .macAlgorithm(MacAlgorithm.HS256)
                .build();

        OAuth2TokenValidator<Jwt> revocationValidator = jwt -> {
            String jti = jwt.getId();
            if (jti != null && tokenBlacklist.isTokenRevoked(jti)) {
                return OAuth2TokenValidatorResult.failure(
                        new OAuth2Error("invalid_token", "Token đã đăng xuất hoặc bị thu hồi", null));
            }
            Long accountId = parseAccountId(jwt.getSubject());
            if (accountId != null) {
                Integer minVersion = tokenBlacklist.getMinTokenVersion(accountId);
                if (minVersion != null) {
                    Number tvClaim = jwt.getClaim("tv");
                    int tokenVersion = tvClaim == null ? 0 : tvClaim.intValue();
                    if (tokenVersion < minVersion) {
                        return OAuth2TokenValidatorResult.failure(
                                new OAuth2Error("invalid_token", "Phiên đăng nhập đã bị thu hồi", null));
                    }
                }
            }
            return OAuth2TokenValidatorResult.success();
        };

        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefault(), revocationValidator));
        return decoder;
    }

    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            String role = jwt.getClaimAsString("role");
            if (role == null || role.isBlank()) {
                return List.of();
            }
            return List.of(new SimpleGrantedAuthority("ROLE_" + role.toUpperCase()));
        });
        return converter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   JwtAuthenticationConverter jwtAuthConverter,
                                                   InternalApiKeyFilter internalApiKeyFilter,
                                                   ObjectMapper objectMapper) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .addFilterBefore(internalApiKeyFilter, UsernamePasswordAuthenticationFilter.class)
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/actuator/health", "/actuator/info").permitAll()
                .requestMatchers("/users", "/users/**").permitAll()
                .requestMatchers("/internal/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/admin/customers/trash").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/admin/customers", "/api/admin/customers/{id}")
                    .hasAnyRole("ADMIN", "STAFF")
                .requestMatchers("/api/admin/customers/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            .oauth2ResourceServer(oauth2 -> oauth2
                .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthConverter))
                .authenticationEntryPoint((req, res, ex) ->
                        writeProblem(res, objectMapper, HttpStatus.UNAUTHORIZED,
                                "Chưa xác thực", "Token không hợp lệ, đã hết hạn hoặc đã bị thu hồi", req.getRequestURI()))
            )
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((req, res, authEx) ->
                        writeProblem(res, objectMapper, HttpStatus.UNAUTHORIZED,
                                "Chưa xác thực", "Vui lòng đăng nhập để tiếp tục", req.getRequestURI()))
                .accessDeniedHandler((req, res, accessEx) ->
                        writeProblem(res, objectMapper, HttpStatus.FORBIDDEN,
                                "Không có quyền truy cập", "Tài khoản không có quyền thực hiện thao tác này", req.getRequestURI()))
            );
        return http.build();
    }

    private static Long parseAccountId(String subject) {
        try {
            return subject == null ? null : Long.valueOf(subject);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static void writeProblem(HttpServletResponse response,
                                     ObjectMapper objectMapper,
                                     HttpStatus status,
                                     String title,
                                     String detail,
                                     String instance) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(status, detail);
        pd.setTitle(title);
        pd.setInstance(URI.create(instance));
        objectMapper.writeValue(response.getWriter(), pd);
    }
}
