package com.coffeeqr.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;
import java.net.URI;
import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public JwtDecoder jwtDecoder(JwtTokenService jwtTokenService,
                                 TokenBlacklist tokenBlacklist,
                                 AccountRepository accountRepository) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(jwtTokenService.getSecretKey())
                .macAlgorithm(MacAlgorithm.HS256)
                .build();

        OAuth2TokenValidator<Jwt> revocationValidator = jwt -> {
            String jti = jwt.getId();
            if (jti != null && tokenBlacklist.isTokenRevoked(jti)) {
                return OAuth2TokenValidatorResult.failure(
                        new OAuth2Error("invalid_token", "Token đã đăng xuất hoặc bị thu hồi", null));
            }
            if (Boolean.TRUE.equals(jwt.getClaim("guest"))) {
                return OAuth2TokenValidatorResult.success();
            }
            Long accountId = parseAccountId(jwt.getSubject());
            if (accountId == null) {
                return OAuth2TokenValidatorResult.failure(
                        new OAuth2Error("invalid_token", "Subject của token không hợp lệ", null));
            }
            Number tvClaim = jwt.getClaim("tv");
            int tokenVersion = tvClaim == null ? 0 : tvClaim.intValue();

            Integer minVersion = tokenBlacklist.getMinTokenVersion(accountId);
            if (minVersion != null && tokenVersion < minVersion) {
                return OAuth2TokenValidatorResult.failure(
                        new OAuth2Error("invalid_token", "Phiên đăng nhập đã bị thu hồi", null));
            }

            // Kiểm tra trực tiếp trạng thái tài khoản trong auth_db để thu hồi tức thì
            Account acc = accountRepository.findByIdAndActiveKey(accountId, (short) 1).orElse(null);
            if (acc == null || !Boolean.TRUE.equals(acc.getActive()) || acc.getTokenVersion() > tokenVersion) {
                return OAuth2TokenValidatorResult.failure(
                        new OAuth2Error("invalid_token", "Tài khoản đã bị khóa hoặc phiên đã hết hiệu lực", null));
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
                .requestMatchers("/api/ping", "/api/auth/login", "/api/customer/register", "/api/customer/login").permitAll()
                .requestMatchers("/internal/**").permitAll()
                .requestMatchers("/api/customer/**").hasRole("CUSTOMER")
                .requestMatchers("/api/admin/users/**").hasRole("ADMIN")
                .requestMatchers("/api/auth/logout", "/api/me", "/api/me/**").hasAnyRole("ADMIN", "STAFF", "KITCHEN")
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

