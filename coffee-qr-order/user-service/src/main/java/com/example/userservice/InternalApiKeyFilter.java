package com.example.userservice;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Bảo vệ mọi endpoint /internal/** của user-service bằng header X-Internal-Key (INTERNAL_API_KEY). */
@Component
public class InternalApiKeyFilter extends OncePerRequestFilter {

    public static final String HEADER_NAME = "X-Internal-Key";

    private final byte[] expectedKeyBytes;
    private final ObjectMapper objectMapper;

    public InternalApiKeyFilter(@Value("${app.internal.api-key}") String apiKey,
                                ObjectMapper objectMapper) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("INTERNAL_API_KEY không được để trống");
        }
        this.expectedKeyBytes = apiKey.getBytes(StandardCharsets.UTF_8);
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri == null || !uri.startsWith("/internal/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String provided = request.getHeader(HEADER_NAME);
        if (provided == null || !MessageDigest.isEqual(
                expectedKeyBytes, provided.getBytes(StandardCharsets.UTF_8))) {
            response.setStatus(HttpStatus.FORBIDDEN.value());
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                    HttpStatus.FORBIDDEN, "Thiếu hoặc sai khóa nội bộ X-Internal-Key");
            pd.setTitle("Truy cập nội bộ bị từ chối");
            pd.setInstance(URI.create(request.getRequestURI()));
            objectMapper.writeValue(response.getWriter(), pd);
            return;
        }
        filterChain.doFilter(request, response);
    }
}

