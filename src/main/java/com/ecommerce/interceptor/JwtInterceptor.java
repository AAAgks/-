package com.ecommerce.interceptor;

import com.ecommerce.common.JwtUtils;
import com.ecommerce.common.UserContext;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * JWT 认证拦截器
 *
 * 拦截 /api/** 请求（排除登录/注册/商品查询等公开接口），
 * 从请求头 Authorization 中提取 Bearer Token 并验证。
 *
 * 验证流程：
 * 1. 检查 Authorization 头是否存在
 * 2. 提取 Bearer Token
 * 3. 调用 JwtUtils.parseToken() 验证签名 + 有效期
 * 4. 将 userId/username 存入 UserContext (ThreadLocal)
 * 5. 放行请求
 * 6. 请求结束后清除 ThreadLocal
 */
@Component
public class JwtInterceptor implements HandlerInterceptor {

    private final JwtUtils jwtUtils;

    public JwtInterceptor(JwtUtils jwtUtils) {
        this.jwtUtils = jwtUtils;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response,
                             Object handler) throws Exception {
        // 预检请求直接放行
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        String authHeader = request.getHeader("Authorization");

        // 检查 Authorization 头
        if (authHeader == null || authHeader.isEmpty()) {
            sendError(response, 401, "未提供认证令牌");
            return false;
        }

        // 解析 Bearer Token
        if (!authHeader.startsWith("Bearer ")) {
            sendError(response, 401, "认证令牌格式错误，应为 Bearer <token>");
            return false;
        }

        String token = authHeader.substring(7);

        try {
            // 验证 Token（签名 + 有效期）
            Claims claims = jwtUtils.parseToken(token);

            // 将用户信息存入 ThreadLocal
            UserContext.setUserId(claims.get("userId", Long.class));
            UserContext.setUsername(claims.get("username", String.class));

            return true;

        } catch (ExpiredJwtException e) {
            sendError(response, 401, "登录已过期，请重新登录");
            return false;
        } catch (JwtException e) {
            sendError(response, 401, "无效的认证令牌");
            return false;
        }
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response,
                                Object handler, Exception ex) {
        // 清除 ThreadLocal，防止内存泄漏
        UserContext.clear();
    }

    private void sendError(HttpServletResponse response, int code, String message) throws Exception {
        response.setStatus(code);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(
                String.format("{\"code\":%d,\"message\":\"%s\",\"data\":null}", code, message)
        );
    }
}
