/**
 * JWT 认证中间件
 *
 * ============================================================
 * 登录验证原理说明：
 * ============================================================
 *
 * 1. 用户登录流程：
 *    a) 客户端将用户名和密码通过 POST 请求发送到 /api/auth/login
 *    b) 服务端验证用户名和密码（bcrypt.compare 比对密码哈希）
 *    c) 验证通过后，服务端使用 jsonwebtoken 库生成 JWT Token
 *       - Token 载荷（Payload）包含：{ userId, username }
 *       - 使用服务端密钥（secret）进行 HMAC-SHA256 签名
 *       - 设置过期时间（expiresIn: 24h）
 *    d) 服务端将 Token 返回给客户端
 *    e) 客户端将 Token 存储在 localStorage 中
 *
 * 2. 请求验证流程：
 *    a) 客户端每次请求时，在 HTTP 请求头中携带 Token：
 *       Authorization: Bearer <token>
 *    b) 服务端中间件从请求头中提取 Token
 *    c) 使用 jwt.verify() 验证 Token 的签名和有效期
 *    d) 验证通过 → 将用户信息挂载到 req.user，放行请求
 *    e) 验证失败 → 返回 401 Unauthorized
 *
 * 3. JWT 的安全性保障：
 *    - 签名验证：防止 Token 被篡改（任何修改都会导致签名不匹配）
 *    - 过期机制：Token 有过期时间，降低泄露风险
 *    - 无状态：服务端无需存储 Session，水平扩展友好
 *    - 密钥保护：secret 仅存储在服务端，绝不暴露给客户端
 *
 * 4. Token 存储方案对比：
 *    localStorage：简单但有 XSS 风险（本项目使用，便于教学演示）
 *    httpOnly Cookie：防 XSS，但需防 CSRF（生产环境推荐）
 *    Authorization Header：标准做法，移动端友好
 * ============================================================
 */

const jwt = require('jsonwebtoken');
const config = require('../config/db');
const ResponseUtil = require('../utils/response');

/**
 * 验证 Token 中间件
 * 从请求头 Authorization 中提取 Bearer Token 并验证
 */
function authMiddleware(req, res, next) {
  // 从请求头获取 Token
  const authHeader = req.headers.authorization;

  // 检查 Authorization 头是否存在
  if (!authHeader) {
    return ResponseUtil.unauthorized(res, '未提供认证令牌');
  }

  // 解析 Bearer Token 格式
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return ResponseUtil.unauthorized(res, '认证令牌格式错误，应为 Bearer <token>');
  }

  const token = parts[1];

  try {
    // 验证 Token（签名 + 有效期）
    const decoded = jwt.verify(token, config.jwt.secret);

    // 将解码后的用户信息挂载到请求对象上
    // 后续的 Controller 可以通过 req.user 获取当前登录用户信息
    req.user = {
      userId: decoded.userId,
      username: decoded.username,
    };

    // 放行请求
    next();
  } catch (err) {
    // 区分不同的 JWT 验证错误
    if (err.name === 'TokenExpiredError') {
      return ResponseUtil.unauthorized(res, '登录已过期，请重新登录');
    }
    if (err.name === 'JsonWebTokenError') {
      return ResponseUtil.unauthorized(res, '无效的认证令牌');
    }
    return ResponseUtil.unauthorized(res, '认证失败');
  }
}

/**
 * 可选认证中间件
 * 如果提供了 Token 则验证并挂载用户信息，未提供也不拦截
 * 用于首页等需要区分登录/未登录状态的页面
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    req.user = null;
    return next();
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(parts[1], config.jwt.secret);
    req.user = { userId: decoded.userId, username: decoded.username };
  } catch (err) {
    req.user = null;
  }
  next();
}

module.exports = { authMiddleware, optionalAuth };
