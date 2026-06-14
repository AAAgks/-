package com.ecommerce.common;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

/**
 * JWT 工具类
 *
 * ============================================================
 * 登录验证原理说明：
 * ============================================================
 *
 * 1. 用户登录流程：
 *    a) 客户端 POST /api/auth/login { username, password }
 *    b) 服务端验证用户名密码（BCryptPasswordEncoder 比对哈希）
 *    c) 验证通过后，调用 generateToken() 生成 JWT：
 *       - Header：{ alg: "HS256", typ: "JWT" }
 *       - Payload：{ userId, username, iat（签发时间）, exp（过期时间）}
 *       - Signature：HMAC-SHA256(base64(Header).base64(Payload), secret)
 *    d) 服务端返回 Token 给客户端
 *    e) 客户端存储在 localStorage 中
 *
 * 2. 请求验证流程：
 *    a) 客户端每次请求携带 Authorization: Bearer <token>
 *    b) JwtInterceptor 拦截请求，提取 Token
 *    c) 调用 parseToken() 验证签名和有效期
 *    d) 验证通过 → 将 userId/username 存入 ThreadLocal
 *    e) 验证失败 → 返回 401 Unauthorized
 *
 * 3. JWT 安全机制：
 *    - 签名验证：HMAC-SHA256 签名防篡改
 *    - 过期机制：Token 24h 后自动失效
 *    - 无状态：服务端不存储 Session，天然支持水平扩展
 *    - 密钥保护：secret 仅服务端持有，不可泄露
 */
@Component
public class JwtUtils {

    @Value("${jwt.secret:ecommerce_jwt_secret_key_2024_must_be_at_least_256_bits_long!!!}")
    private String secret;

    @Value("${jwt.expiration:86400000}")
    private long expiration; // 默认 24 小时 (毫秒)

    private SecretKey getKey() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    /**
     * 生成 JWT Token
     * @param userId   用户ID
     * @param username 用户名
     * @return JWT Token 字符串
     */
    public String generateToken(Long userId, String username) {
        Date now = new Date();
        Date exp = new Date(now.getTime() + expiration);

        return Jwts.builder()
                .subject(String.valueOf(userId))
                .claim("userId", userId)
                .claim("username", username)
                .issuedAt(now)
                .expiration(exp)
                .signWith(getKey())
                .compact();
    }

    /**
     * 解析并验证 JWT Token
     * @param token JWT Token 字符串
     * @return Claims 对象（包含 userId, username 等）
     * @throws io.jsonwebtoken.JwtException Token 无效或过期时抛出
     */
    public Claims parseToken(String token) {
        return Jwts.parser()
                .verifyWith(getKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    /**
     * 从 Token 中提取用户 ID
     */
    public Long getUserId(String token) {
        return parseToken(token).get("userId", Long.class);
    }

    /**
     * 从 Token 中提取用户名
     */
    public String getUsername(String token) {
        return parseToken(token).get("username", String.class);
    }
}
