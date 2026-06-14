/**
 * 数据库配置文件
 * 使用 better-sqlite3 作为嵌入式数据库引擎
 * 无需额外安装数据库服务，数据存储在 db/ecommerce.db 文件中
 */

const path = require('path');
const fs = require('fs');

// 确保数据目录存在
const dataDir = path.join(__dirname, '..', '..', 'db');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

module.exports = {
  dbPath: path.join(dataDir, 'ecommerce.db'),

  // JWT 配置
  jwt: {
    // 密钥（生产环境应使用环境变量）
    secret: process.env.JWT_SECRET || 'ecommerce_jwt_secret_key_2024',
    // Token 有效期：24 小时
    expiresIn: '24h',
  },

  // 服务端口
  port: process.env.PORT || 3000,
};
