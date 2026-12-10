package com.coffeeqr.menu;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.InetAddress;
import java.net.UnknownHostException;

/**
 * Filter gắn header X-Instance-Id vào mọi phản hồi HTTP và ghi log instance
 * đã xử lý request, phục vụ kiểm chứng cân bằng tải và đổi port ở Lab 5.
 */
@Component
public class InstanceIdHeaderFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(InstanceIdHeaderFilter.class);

    private final String instanceId;
    private final String hostName;

    public InstanceIdHeaderFilter(
            @Value("${spring.application.name:menu-service}") String appName,
            @Value("${server.port:8081}") String serverPort) {
        String ip = "unknown";
        String host = "unknown";
        try {
            InetAddress localHost = InetAddress.getLocalHost();
            ip = localHost.getHostAddress();
            host = localHost.getHostName();
        } catch (UnknownHostException ignored) {
        }
        this.hostName = host;
        this.instanceId = appName + ":" + ip + ":" + serverPort;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        response.setHeader("X-Instance-Id", instanceId);
        if (!"/actuator/health".equals(request.getRequestURI())) {
            log.info("[instance={} host={}] {} {}", instanceId, hostName,
                    request.getMethod(), request.getRequestURI());
        }
        filterChain.doFilter(request, response);
    }
}

