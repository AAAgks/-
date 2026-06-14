package com.ecommerce.common;

/**
 * 用户上下文（ThreadLocal）
 *
 * 在 JwtInterceptor 中解析 Token 后将用户信息存入 ThreadLocal，
 * 后续 Controller/Service 可通过 UserContext 获取当前登录用户，
 * 无需层层传递 userId。
 *
 * 请求结束后由拦截器的 afterCompletion 清除，防止内存泄漏。
 */
public class UserContext {

    private static final ThreadLocal<Long> USER_ID = new ThreadLocal<>();
    private static final ThreadLocal<String> USERNAME = new ThreadLocal<>();

    public static void setUserId(Long userId) {
        USER_ID.set(userId);
    }

    public static Long getUserId() {
        return USER_ID.get();
    }

    public static void setUsername(String username) {
        USERNAME.set(username);
    }

    public static String getUsername() {
        return USERNAME.get();
    }

    public static void clear() {
        USER_ID.remove();
        USERNAME.remove();
    }
}
