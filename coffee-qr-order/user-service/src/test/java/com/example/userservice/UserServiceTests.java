package com.example.userservice;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import feign.FeignException;
import feign.Request;
import feign.RequestTemplate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class UserServiceTests {

    private static final String INTERNAL_KEY = "test-internal-key-phase1";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private InMemoryTokenBlacklist tokenBlacklist;

    @Autowired
    private ObjectMapper objectMapper;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @MockitoBean
    private AuthServiceClient authServiceClient;

    @MockitoBean
    private OrderServiceClient orderServiceClient;

    private String mintJwt(String role) {
        return mintJwt("999", role, "jti-" + role + "-" + System.nanoTime(), 1);
    }

    private String mintJwt(String subject, String role, String jti, int tv) {
        SecretKeySpec key = new SecretKeySpec(jwtSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        NimbusJwtEncoder encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(subject)
                .id(jti)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(3600))
                .claim("role", role)
                .claim("tv", tv)
                .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    @Test
    void lab1To4UsersEndpointsRemainCompatible() throws Exception {
        mockMvc.perform(get("/users/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.full_name").value("Trần Đinh Huy Hoàng"))
                .andExpect(jsonPath("$.phone").value("0912345678"))
                .andExpect(jsonPath("$.active").value(true));

        mockMvc.perform(get("/users/2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(2))
                .andExpect(jsonPath("$.full_name").value("Dương Hoàng Sơn"))
                .andExpect(jsonPath("$.phone").value("0901234567"));

        mockMvc.perform(get("/users/9999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.title").value("User Not Found"));

        mockMvc.perform(post("/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"full_name":"","email":"bad@coffeeqr.vn"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"full_name":"Khách Lab","email":"lab.user@coffeeqr.vn","phone":"0933000111"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.full_name").value("Khách Lab"))
                .andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void adminCustomerAuthorizationMatrix() throws Exception {
        String adminJwt = mintJwt("ADMIN");
        String staffJwt = mintJwt("STAFF");
        String customerJwt = mintJwt("CUSTOMER");

        // Thiếu token -> 401
        mockMvc.perform(get("/api/admin/customers"))
                .andExpect(status().isUnauthorized());

        // Customer -> 403
        mockMvc.perform(get("/api/admin/customers").header("Authorization", "Bearer " + customerJwt))
                .andExpect(status().isForbidden());

        // Staff được GET danh sách nhưng bị chặn POST và /trash -> 403
        mockMvc.perform(get("/api/admin/customers").header("Authorization", "Bearer " + staffJwt))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/customers/trash").header("Authorization", "Bearer " + staffJwt))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/customers")
                        .header("Authorization", "Bearer " + staffJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"A","phone":"0911222333"}
                                """))
                .andExpect(status().isForbidden());

        // Admin được GET /trash -> 200
        mockMvc.perform(get("/api/admin/customers/trash").header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk());
    }

    @Test
    void softDeleteRecreateSamePhoneRestoreConflictAndForceDeleteGuards() throws Exception {
        String adminJwt = mintJwt("ADMIN");

        // Tạo khách hàng
        MvcResult c1 = mockMvc.perform(post("/api/admin/customers")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Nguyễn Văn A","phone":"0988777666","birthday":"1998-08-20"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long id1 = objectMapper.readTree(c1.getResponse().getContentAsString()).get("id").asLong();

        // Xóa mềm -> thu hồi token và xuất hiện trong thùng rác
        mockMvc.perform(delete("/api/admin/customers/" + id1)
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNoContent());
        verify(authServiceClient).revokeCustomerTokens(eq(id1), any());

        // Tạo lại khách mới trùng SĐT 0988777666 -> 201 thành công nhờ active_key = NULL
        MvcResult c2 = mockMvc.perform(post("/api/admin/customers")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Nguyễn Văn B","phone":"0988777666"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long id2 = objectMapper.readTree(c2.getResponse().getContentAsString()).get("id").asLong();

        // Khôi phục khách cũ bị xung đột SĐT -> 409
        mockMvc.perform(post("/api/admin/customers/" + id1 + "/restore")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isConflict());

        // Force-delete bị chặn khi còn đơn hàng liên quan -> 409
        when(orderServiceClient.getAllOrders()).thenReturn(List.of(new OrderServiceClient.OrderSummaryDto(50L, id1)));
        mockMvc.perform(delete("/api/admin/customers/" + id1 + "/force")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isConflict());

        // Force-delete fail-closed khi order-service lỗi -> 503
        Request dummyReq = Request.create(Request.HttpMethod.GET, "/orders", Map.of(), null, StandardCharsets.UTF_8, new RequestTemplate());
        when(orderServiceClient.getAllOrders()).thenThrow(new FeignException.ServiceUnavailable("down", dummyReq, null, Map.of()));
        mockMvc.perform(delete("/api/admin/customers/" + id1 + "/force")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isServiceUnavailable());

        // Force-delete sạch khi không còn tham chiếu -> 204
        doReturn(List.of(new OrderServiceClient.OrderSummaryDto(51L, id2)))
                .when(orderServiceClient).getAllOrders();
        mockMvc.perform(delete("/api/admin/customers/" + id1 + "/force")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNoContent());
    }

    @Test
    void revokedTokenAndMissingInternalKeyAreRejected() throws Exception {
        // 1. Token đã logout (jti nằm trong blacklist) -> 401
        String revokedJti = "revoked-admin-jti-1";
        String adminJwt = mintJwt("10", "ADMIN", revokedJti, 1);
        mockMvc.perform(get("/api/admin/customers").header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk());

        tokenBlacklist.revokeToken(revokedJti, Instant.now().plusSeconds(600));
        mockMvc.perform(get("/api/admin/customers").header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isUnauthorized());

        // 2. Tài khoản bị tăng minTokenVersion (khóa/thu hồi phiên) -> 401
        String lockedAdminJwt = mintJwt("11", "ADMIN", "jti-locked-11", 1);
        tokenBlacklist.setMinTokenVersion(11L, 2);
        mockMvc.perform(get("/api/admin/customers").header("Authorization", "Bearer " + lockedAdminJwt))
                .andExpect(status().isUnauthorized());

        // 3. /internal/** thiếu hoặc sai X-Internal-Key -> 403; đúng key -> 200
        mockMvc.perform(get("/internal/users/customers/1"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/internal/users/customers/1")
                        .header(InternalApiKeyFilter.HEADER_NAME, "wrong-key"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/internal/users/customers/1")
                        .header(InternalApiKeyFilter.HEADER_NAME, INTERNAL_KEY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phone").value("0912345678"));
    }
}

