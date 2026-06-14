/**
 * 数据库模型层
 *
 * 使用 sql.js (SQLite compiled to WebAssembly) 作为嵌入式数据库引擎。
 * sql.js 是纯 JavaScript 实现，无需原生编译，跨平台兼容。
 *
 * 为保持与 better-sqlite3 相似的 API 风格，封装了一个轻量级适配层，
 * 提供 prepare().run() / .get() / .all() 接口。
 */

const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const config = require('../config/db');

const dataDir = path.join(__dirname, '..', '..', 'db');
const dbFilePath = config.dbPath;

// 数据库实例（异步初始化完成后赋值）
let db = null;

/**
 * SQL.js 适配器 - 提供类似 better-sqlite3 的 API
 *
 * sql.js 原生 API 与 better-sqlite3 的差异：
 * - sql.js: stmt.bind(params); stmt.step(); stmt.getAsObject()
 * - better-sqlite3: stmt.get(params) / stmt.all(params) / stmt.run(params)
 *
 * 本适配器封装 Statement 对象，使其支持 .run()/.get()/.all() 调用模式，
 * 这样业务 Controller 层代码无需修改。
 */
class StatementAdapter {
  constructor(database, sql) {
    this.database = database;
    this.sql = sql;
  }

  /**
   * 执行 INSERT/UPDATE/DELETE
   * 返回 { changes: number, lastInsertRowid: number }
   */
  run(...params) {
    const flatParams = this._flattenParams(params);
    this.database.run(this.sql, flatParams);
    // 获取最后插入的 rowid
    const result = this.database.exec('SELECT last_insert_rowid() as id');
    const lastInsertRowid = result.length > 0 ? result[0].values[0][0] : 0;
    return {
      changes: this.database.getRowsModified(),
      lastInsertRowid: lastInsertRowid,
    };
  }

  /**
   * 查询单行数据
   * 返回对象 { col1: val1, col2: val2 } 或 undefined
   */
  get(...params) {
    const flatParams = this._flattenParams(params);
    const stmt = this.database.prepare(this.sql);
    if (flatParams.length > 0) {
      stmt.bind(flatParams);
    }
    let result = undefined;
    if (stmt.step()) {
      const cols = stmt.getColumnNames();
      const vals = stmt.get();
      result = {};
      cols.forEach((col, i) => {
        result[col] = vals[i];
      });
    }
    stmt.free();
    return result;
  }

  /**
   * 查询多行数据
   * 返回对象数组 [{ col1: val1 }, ...]
   */
  all(...params) {
    const flatParams = this._flattenParams(params);
    const stmt = this.database.prepare(this.sql);
    if (flatParams.length > 0) {
      stmt.bind(flatParams);
    }
    const rows = [];
    const cols = stmt.getColumnNames();
    while (stmt.step()) {
      const vals = stmt.get();
      const row = {};
      cols.forEach((col, i) => {
        row[col] = vals[i];
      });
      rows.push(row);
    }
    stmt.free();
    return rows;
  }

  /**
   * 展平参数（兼容 ...spread 和数组两种传参方式）
   */
  _flattenParams(params) {
    if (params.length === 0) return [];
    if (Array.isArray(params[0])) return params[0];
    return params;
  }
}

/**
 * 数据库包装器
 * 对外暴露与 better-sqlite3 兼容的 prepare() 和 exec() 接口
 */
class DatabaseWrapper {
  constructor(sqlDb) {
    this._db = sqlDb;
  }

  /**
   * 准备 SQL 语句
   */
  prepare(sql) {
    return new StatementAdapter(this._db, sql);
  }

  /**
   * 直接执行 SQL（DDL 语句等）
   */
  exec(sql) {
    this._db.run(sql);
  }

  /**
   * 事务支持
   * 传入一个函数，在事务中执行
   */
  transaction(fn) {
    return (...args) => {
      this._db.run('BEGIN TRANSACTION');
      try {
        const result = fn(...args);
        this._db.run('COMMIT');
        return result;
      } catch (err) {
        this._db.run('ROLLBACK');
        throw err;
      }
    };
  }

  /**
   * 获取原始 sql.js 实例（用于适配器中）
   */
  getRaw() {
    return this._db;
  }

  /**
   * 保存数据库到磁盘
   */
  save() {
    const data = this._db.export();
    const buffer = Buffer.from(data);
    // 确保目录存在
    const dir = path.dirname(dbFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(dbFilePath, buffer);
  }
}

/**
 * 自动保存（写操作后调用）
 */
let saveTimer = null;
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (db) {
      db.save();
    }
  }, 500);
}

/**
 * 初始化数据库
 * 异步加载 sql.js WASM，创建/加载数据库文件，建表，填充种子数据
 */
async function initDatabase() {
  console.log('[DB] 正在初始化数据库...');

  // 初始化 sql.js（加载 WASM 模块）
  const SQL = await initSqlJs();

  // 从文件加载或创建新数据库
  if (fs.existsSync(dbFilePath)) {
    console.log('[DB] 从文件加载已有数据库');
    const fileBuffer = fs.readFileSync(dbFilePath);
    db = new DatabaseWrapper(new SQL.Database(fileBuffer));
  } else {
    console.log('[DB] 创建新数据库');
    db = new DatabaseWrapper(new SQL.Database());
  }

  // 创建表结构
  createTables();

  // 填充种子数据
  seedDatabase();

  // 立即保存一次
  db.save();
  console.log('[DB] 数据库初始化完成');

  return db;
}

/**
 * 创建表结构
 */
function createTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      created_at DATETIME DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      price REAL NOT NULL CHECK(price >= 0),
      image TEXT DEFAULT '',
      category_id INTEGER DEFAULT 0,
      stock INTEGER DEFAULT 0 CHECK(stock >= 0),
      sales INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER DEFAULT 1 CHECK(quantity > 0),
      created_at DATETIME DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      order_no TEXT UNIQUE NOT NULL,
      total_amount REAL NOT NULL,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','paid','shipped','completed','cancelled')),
      address TEXT DEFAULT '',
      remark TEXT DEFAULT '',
      created_at DATETIME DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      product_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
  `);

  console.log('[DB] 数据表结构已就绪');
}

/**
 * 插入种子数据
 */
function seedDatabase() {
  const bcrypt = require('bcryptjs');

  // 检查是否需要插入种子数据
  const existingUser = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existingUser.count === 0) {
    const hashedPassword = bcrypt.hashSync('123456', 10);
    db.prepare(
      'INSERT INTO users (username, password, email, phone, address) VALUES (?, ?, ?, ?, ?)'
    ).run('testuser', hashedPassword, 'test@example.com', '13800138000', '北京市朝阳区');
    console.log('[DB] 测试用户已创建 (testuser / 123456)');
    scheduleSave();
  }

  const existingCat = db.prepare('SELECT COUNT(*) as count FROM categories').get();
  if (existingCat.count === 0) {
    const categories = [
      ['电子产品', '手机、电脑、数码配件等'],
      ['服装鞋帽', '男女服装、鞋类、帽子等'],
      ['食品饮料', '零食、饮品、生鲜等'],
      ['家居生活', '家具、厨具、日用品等'],
      ['图书教育', '书籍、教材、文具等'],
    ];
    const stmt = db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)');
    for (const [name, desc] of categories) {
      stmt.run(name, desc);
    }
    console.log('[DB] 商品分类数据已初始化');
    scheduleSave();
  }

  const existingProd = db.prepare('SELECT COUNT(*) as count FROM products').get();
  if (existingProd.count === 0) {
    const products = [
      ['iPhone 15 Pro Max', 'Apple 最新旗舰手机，A17 Pro 芯片，钛金属设计', 9999.00, '📱', 1, 100, 256],
      ['MacBook Pro 14"', 'M3 Pro 芯片，18GB 内存，512GB 存储', 14999.00, '💻', 1, 50, 128],
      ['AirPods Pro 2', '主动降噪，自适应音频，USB-C 充电', 1899.00, '🎧', 1, 200, 512],
      ['Nike Air Max 270', '经典气垫跑鞋，舒适透气', 899.00, '👟', 2, 300, 89],
      ["Levi's 501 经典牛仔裤", '原色牛仔，直筒版型', 599.00, '👖', 2, 150, 67],
      ['三只松鼠坚果礼盒', '每日坚果混合装，30袋', 139.00, '🥜', 3, 500, 1024],
      ['星巴克咖啡豆', '深度烘焙，阿拉比卡咖啡豆 1kg', 198.00, '☕', 3, 200, 345],
      ['MUJI 超声波香薰机', '静音加湿，定时功能，LED 暖光', 350.00, '🕯️', 4, 80, 234],
      ['人体工学办公椅', '可调节腰靠，透气网布，承重150kg', 1299.00, '💺', 4, 30, 56],
      ['《JavaScript 高级程序设计》', '第4版，前端开发权威指南', 129.00, '📚', 5, 400, 789],
      ['《深入理解计算机系统》', 'CS:APP 第三版，程序员必读经典', 139.00, '📖', 5, 350, 456],
      ['iPad Air M2', '11英寸 Liquid Retina 显示屏，支持 Apple Pencil', 4799.00, '📲', 1, 80, 178],
    ];
    const stmt = db.prepare(
      'INSERT INTO products (name, description, price, image, category_id, stock, sales) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const prod of products) {
      stmt.run(...prod);
    }
    console.log(`[DB] ${products.length} 件商品数据已初始化`);
    scheduleSave();
  }

  // 确保保存
  if (db) db.save();
}

/**
 * 获取数据库实例
 */
function getDb() {
  if (!db) {
    throw new Error('数据库尚未初始化，请等待 initDatabase() 完成');
  }
  return db;
}

module.exports = { initDatabase, getDb };
