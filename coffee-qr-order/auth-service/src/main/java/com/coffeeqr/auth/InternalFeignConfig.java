package com.coffeeqr.auth;

import feign.RequestInterceptor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Tự động gắn header X-Internal-Key khi gọi Feign sang endpoint /internal/** của service khác. */
@Configuration
public class InternalFeignConfig {

    @Bean
    public RequestInterceptor internalKeyFeignInterceptor(@Value("${app.internal.api-key}") String apiKey) {
        return template -> {
            if (template.url() != null && template.url().startsWith("/internal/")) {
                template.header(InternalApiKeyFilter.HEADER_NAME, apiKey);
            }
        };
    }
}

