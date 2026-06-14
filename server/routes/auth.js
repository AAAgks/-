/**
 * 认证路由
 * 挂载点: /api/auth
 */

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authMiddleware } = require('../middleware/auth');

// POST /api/auth/register - 用户注册（公开）
router.post('/register', authController.register);

// POST /api/auth/login - 用户登录（公开）
router.post('/login', authController.login);

// GET /api/auth/me - 获取当前用户信息（需认证）
router.get('/me', authMiddleware, authController.getCurrentUser);

// PUT /api/auth/profile - 更新用户信息（需认证）
router.put('/profile', authMiddleware, authController.updateProfile);

module.exports = router;
