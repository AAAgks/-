/**
 * 电商平台 - 服务入口
 *
 * 启动方式：
 *   npm start
 *   或
 *   node server/app.js
 *
 * 服务默认运行在 http://localhost:3000
 * 前端静态文件通过 Express 托管在 public/ 目录
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config/db');
const { initDatabase } = require('./models/database');

const app = express();

// ============================================================
// 全局中间件
// ============================================================

// CORS 跨域（允许前端开发时独立运行）
app.use(cors());

// 解析 JSON 请求体
app.use(express.json());

// 解析 URL 编码的请求体
app.use(express.urlencoded({ extended: false }));

// 托管静态文件（前端页面）
app.use(express.static(path.join(__dirname, '..', 'public')));

// 请求日志中间件
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });
  next();
});

// ============================================================
// API 路由
// ============================================================

// 认证相关
app.use('/api/auth', require('./routes/auth'));

// 商品相关
app.use('/api/products', require('./routes/products'));

// 购物车相关（需认证）
app.use('/api/cart', require('./routes/cart'));

// 订单相关（需认证）
app.use('/api/orders', require('./routes/orders'));

// ============================================================
// SPA 前端路由回退（所有非 API 请求返回 index.html）
// ============================================================
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
  }
});

// ============================================================
// 全局错误处理中间件
// ============================================================
app.use((err, req, res, _next) => {
  console.error('[Error]', err.stack);
  res.status(500).json({
    code: 500,
    message: process.env.NODE_ENV === 'production' ? '服务器内部错误' : err.message,
    data: null,
  });
});

// ============================================================
// 异步启动服务（等待数据库初始化完成后开始监听）
// ============================================================
const PORT = config.port;

async function start() {
  try {
    // 初始化数据库（加载 WASM、建表、填充数据）
    await initDatabase();

    app.listen(PORT, () => {
      console.log('============================================================');
      console.log('   🎁 优选商城 电商购物平台已启动');
      console.log('   📍 地址: http://localhost:' + PORT);
      console.log('   👤 测试账号: testuser / 123456');
      console.log('============================================================');
    });
  } catch (err) {
    console.error('[Startup] 启动失败:', err);
    process.exit(1);
  }
}

start();
