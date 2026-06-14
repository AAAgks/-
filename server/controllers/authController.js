/**
 * 认证控制器
 * 处理用户注册、登录、获取当前用户信息等操作
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDb } = require('../models/database');
const config = require('../config/db');
const ResponseUtil = require('../utils/response');

/**
 * 用户注册
 * POST /api/auth/register
 * Body: { username, password, email?, phone? }
 *
 * 流程：
 * 1. 校验必填参数
 * 2. 检查用户名是否已存在
 * 3. 对密码进行 bcrypt 哈希加密（saltRounds=10）
 * 4. 将用户信息写入数据库
 * 5. 返回新创建的用户信息（不含密码）
 */
function register(req, res) {
  try {
    const { username, password, email, phone } = req.body;

    // 参数校验
    if (!username || !password) {
      return ResponseUtil.badRequest(res, '用户名和密码不能为空');
    }
    if (username.length < 3 || username.length > 20) {
      return ResponseUtil.badRequest(res, '用户名长度应为 3-20 个字符');
    }
    if (password.length < 6) {
      return ResponseUtil.badRequest(res, '密码长度不能少于 6 位');
    }

    const db = getDb();

    // 检查用户名是否已存在
    const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existingUser) {
      return ResponseUtil.error(res, '该用户名已被注册', 409);
    }

    // 密码哈希加密
    const saltRounds = 10;
    const hashedPassword = bcrypt.hashSync(password, saltRounds);

    // 插入用户数据
    const result = db.prepare(
      'INSERT INTO users (username, password, email, phone) VALUES (?, ?, ?, ?)'
    ).run(username, hashedPassword, email || '', phone || '');

    // 返回用户信息（不包含密码）
    const newUser = db.prepare(
      'SELECT id, username, email, phone, created_at FROM users WHERE id = ?'
    ).get(result.lastInsertRowid);

    return ResponseUtil.success(res, { user: newUser }, '注册成功', 201);
  } catch (err) {
    console.error('[Auth] 注册失败:', err.message);
    return ResponseUtil.error(res, '注册失败，请稍后重试');
  }
}

/**
 * 用户登录
 * POST /api/auth/login
 * Body: { username, password }
 *
 * 流程（详见 middleware/auth.js 文档）：
 * 1. 根据用户名查找用户
 * 2. 使用 bcrypt.compare 验证密码
 * 3. 生成 JWT Token（载荷包含 userId 和 username）
 * 4. 返回 Token 和用户信息
 */
function login(req, res) {
  try {
    const { username, password } = req.body;

    // 参数校验
    if (!username || !password) {
      return ResponseUtil.badRequest(res, '用户名和密码不能为空');
    }

    const db = getDb();

    // 查找用户
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user) {
      return ResponseUtil.error(res, '用户名或密码错误', 401);
    }

    // 验证密码（bcrypt.compare 是异步操作，这里用同步版本）
    const isPasswordValid = bcrypt.compareSync(password, user.password);
    if (!isPasswordValid) {
      return ResponseUtil.error(res, '用户名或密码错误', 401);
    }

    // 生成 JWT Token
    const payload = {
      userId: user.id,
      username: user.username,
    };
    const token = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });

    // 返回 Token 和用户信息
    const userInfo = {
      id: user.id,
      username: user.username,
      email: user.email,
      phone: user.phone,
    };

    return ResponseUtil.success(
      res,
      {
        token,
        user: userInfo,
      },
      '登录成功'
    );
  } catch (err) {
    console.error('[Auth] 登录失败:', err.message);
    return ResponseUtil.error(res, '登录失败，请稍后重试');
  }
}

/**
 * 获取当前用户信息
 * GET /api/auth/me
 * Headers: Authorization: Bearer <token>
 *
 * 此接口需要经过 authMiddleware 中间件验证
 * req.user 由中间件挂载，包含 userId 和 username
 */
function getCurrentUser(req, res) {
  try {
    const db = getDb();
    const user = db.prepare(
      'SELECT id, username, email, phone, address, created_at FROM users WHERE id = ?'
    ).get(req.user.userId);

    if (!user) {
      return ResponseUtil.notFound(res, '用户不存在');
    }

    return ResponseUtil.success(res, { user });
  } catch (err) {
    console.error('[Auth] 获取用户信息失败:', err.message);
    return ResponseUtil.error(res, '获取用户信息失败');
  }
}

/**
 * 更新用户信息
 * PUT /api/auth/profile
 * Headers: Authorization: Bearer <token>
 * Body: { email?, phone?, address? }
 */
function updateProfile(req, res) {
  try {
    const { email, phone, address } = req.body;
    const db = getDb();

    db.prepare(
      'UPDATE users SET email = COALESCE(?, email), phone = COALESCE(?, phone), address = COALESCE(?, address) WHERE id = ?'
    ).run(email || null, phone || null, address || null, req.user.userId);

    const user = db.prepare(
      'SELECT id, username, email, phone, address, created_at FROM users WHERE id = ?'
    ).get(req.user.userId);

    return ResponseUtil.success(res, { user }, '个人信息更新成功');
  } catch (err) {
    console.error('[Auth] 更新用户信息失败:', err.message);
    return ResponseUtil.error(res, '更新用户信息失败');
  }
}

module.exports = { register, login, getCurrentUser, updateProfile };
