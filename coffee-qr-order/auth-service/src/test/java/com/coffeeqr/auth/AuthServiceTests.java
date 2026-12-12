package com.coffeeqr.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class AuthServiceTests {

    private static final String INTERNAL_KEY = "test-internal-key-phase1";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private UserServiceClient userServiceClient;

    private String loginStaff(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s"}
                                """.formatted(email, password)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void staffLoginWrongPasswordReturns401ProblemDetail() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"admin@coffee.test","password":"wrong"}
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.title").exists());
    }

    @Test
    void roleAuthorizationEnforcesAdminStaffCustomerIsolation() throws Exception {
        String adminToken = loginStaff("admin@coffee.test", "AdminTest#1");
        String staffToken = loginStaff("staff1@coffee.test", "StaffTest#1");

        // Admin truy cập danh sách nhân sự -> 200
        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].username").exists());

        // Staff bị chặn ở /api/admin/users -> 403
        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        // Staff bị chặn ở /api/customer/profile -> 403
        mockMvc.perform(get("/api/customer/profile")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        // Customer đăng nhập bằng SĐT
        when(userServiceClient.getCustomer(1L)).thenReturn(
                new UserServiceClient.CustomerProfileDto(1L, "Trần Đinh Huy Hoàng", "0912345678", null, "ACTIVE"));

        MvcResult custRes = mockMvc.perform(post("/api/customer/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"0912345678","password":"CustTest#1"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.customer.id").value(1))
                .andReturn();
        String customerToken = objectMapper.readTree(custRes.getResponse().getContentAsString())
                .get("accessToken").asText();

        // Customer xem profile của chính mình (customerId từ JWT) -> 200
        mockMvc.perform(get("/api/customer/profile")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phone").value("0912345678"));

        // Customer bị chặn ở /api/admin/users và /api/me -> 403
        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/me")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void lockAccountAndLogoutImmediatelyRevokeJwt() throws Exception {
        String adminToken = loginStaff("admin@coffee.test", "AdminTest#1");

        // Tạo nhân sự mới để khóa không ảnh hưởng test khác
        MvcResult createdRes = mockMvc.perform(post("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Pha chế A","email":"kitchen.a@coffee.test","password":"Kitchen#1","role":"KITCHEN","active":true}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long kitchenId = objectMapper.readTree(createdRes.getResponse().getContentAsString()).get("id").asLong();

        String kitchenToken = loginStaff("kitchen.a@coffee.test", "Kitchen#1");
        mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + kitchenToken))
                .andExpect(status().isOk());

        // Admin khóa tài khoản -> token cũ lập tức trả 401 và đăng nhập lại trả 403
        mockMvc.perform(patch("/api/admin/users/" + kitchenId + "/toggle-lock")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + kitchenToken))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"kitchen.a@coffee.test","password":"Kitchen#1"}
                                """))
                .andExpect(status().isForbidden());

        // Logout đưa jti vào blacklist -> dùng lại token trả 401
        String staff2Token = loginStaff("staff2@coffee.test", "StaffTest#1");
        mockMvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + staff2Token))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + staff2Token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void customerRegisterDuplicateAndReRegisterAfterSoftDelete() throws Exception {
        when(userServiceClient.createCustomer(any()))
                .thenReturn(new UserServiceClient.CustomerProfileDto(100L, "Khách Mới", "0977111222", LocalDate.of(2000, 5, 10), "ACTIVE"))
                .thenReturn(new UserServiceClient.CustomerProfileDto(101L, "Khách Mới 2", "0977111222", null, "ACTIVE"));
        when(userServiceClient.getCustomer(eq(100L)))
                .thenReturn(new UserServiceClient.CustomerProfileDto(100L, "Khách Mới", "0977111222", LocalDate.of(2000, 5, 10), "ACTIVE"));

        MvcResult reg1 = mockMvc.perform(post("/api/customer/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Khách Mới","phone":"0977111222","password":"password1","birthday":"2000-05-10"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.customer.id").value(100))
                .andReturn();
        String token1 = objectMapper.readTree(reg1.getResponse().getContentAsString()).get("accessToken").asText();

        // Trùng SĐT đang hoạt động -> 409
        mockMvc.perform(post("/api/customer/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Khách Trùng","phone":"0977111222","password":"password1"}
                                """))
                .andExpect(status().isConflict());

        // Xóa mềm tài khoản khách qua internal revoke (kèm X-Internal-Key) -> token cũ bị 401
        mockMvc.perform(post("/internal/auth/users/100/revoke")
                        .header(InternalApiKeyFilter.HEADER_NAME, INTERNAL_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"softDelete":true,"lock":true}
                                """))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/customer/profile").header("Authorization", "Bearer " + token1))
                .andExpect(status().isUnauthorized());

        // Đăng ký lại cùng SĐT sau khi xóa mềm -> 201 thành công
        mockMvc.perform(post("/api/customer/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Khách Mới 2","phone":"0977111222","password":"password2"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.customer.id").value(101));
    }

    @Test
    void internalEndpointsRejectMissingOrWrongInternalKeyAndAllowValidKey() throws Exception {
        // Thiếu X-Internal-Key -> 403
        mockMvc.perform(post("/internal/auth/guest-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tableId":1,"sessionId":10,"tableCode":"B01"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Sai X-Internal-Key -> 403 trên cả guest-token và revoke
        mockMvc.perform(post("/internal/auth/users/1/revoke")
                        .header(InternalApiKeyFilter.HEADER_NAME, "wrong-key")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"lock":true}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Đúng X-Internal-Key -> 200
        MvcResult res = mockMvc.perform(post("/internal/auth/guest-token")
                        .header(InternalApiKeyFilter.HEADER_NAME, INTERNAL_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tableId":1,"sessionId":10,"tableCode":"B01"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        assertThat(json.get("accessToken").asText()).isNotBlank();
    }
}

