# 电商购物平台 - 技术说明文档

---

## （1）登录验证原理说明

### 1.1 JWT Token 认证流程

本项目采用 **JWT（JSON Web Token）** 实现无状态用户认证。JWT 是一种基于 JSON 的开放标准（RFC 7519），用于在各方之间安全地传输信息。

#### 登录时序图

```
┌──────────┐                    ┌──────────────┐                    ┌──────────┐
│  客户端   │                    │   服务端       │                    │  数据库   │
│ (Browser) │                    │  (Express)    │                    │ (SQLite)  │
└─────┬─────┘                    └──────┬───────┘                    └─────┬─────┘
      │                                 │                                  │
      │  1. POST /api/auth/login        │                                  │
      │  { username, password }         │                                  │
      │ ──────────────────────────────> │                                  │
      │                                 │                                  │
      │                                 │  2. SELECT * FROM users          │
      │                                 │     WHERE username = ?           │
      │                                 │ ──────────────────────────────> │
      │                                 │                                  │
      │                                 │  3. 返回用户记录（含密码哈希）     │
      │                                 │ <────────────────────────────── │
      │                                 │                                  │
      │                                 │  4. bcrypt.compare(password, hash)
      │                                 │     验证密码是否正确              │
      │                                 │                                  │
      │                                 │  5. jwt.sign(payload, secret,    │
      │                                 │     { expiresIn: '24h' })        │
      │                                 │     生成 JWT Token               │
      │                                 │                                  │
      │  6. 返回 { token, user }        │                                  │
      │ <────────────────────────────── │                                  │
      │                                 │                                  │
      │  7. localStorage.setItem        │                                  │
      │     ('auth_token', token)       │                                  │
      │                                 │                                  │
```

#### 认证请求流程

```
┌──────────┐                    ┌──────────────┐
│  客户端   │                    │   服务端       │
│ (Browser) │                    │  (Express)    │
└─────┬─────┘                    └──────┬───────┘
      │                                 │
      │  GET /api/orders                │
      │  Authorization: Bearer <token>  │
      │ ──────────────────────────────> │
      │                                 │
      │                  ┌──────────────┴──────────────┐
      │                  │  authMiddleware 中间件        │
      │                  │                              │
      │                  │  1. 从 Header 提取 Token      │
      │                  │  2. 拆分 "Bearer <token>"     │
      │                  │  3. jwt.verify(token, secret) │
      │                  │     ├─ 签名验证：防篡改       │
      │                  │     ├─ 有效期验证：防过期      │
      │                  │     └─ 解码得到 {userId, ...} │
      │                  │  4. req.user = decoded        │
      │                  │  5. next() 放行               │
      │                  └──────────────┬──────────────┘
      │                                 │
      │                                 │  Controller 处理业务
      │                                 │  req.user.userId 获取用户身份
      │                                 │
      │  返回数据                        │
      │ <────────────────────────────── │
```

### 1.2 JWT Token 结构

JWT 由三部分组成，用 `.` 分隔：

```
Header.Payload.Signature
```

**Header（头部）**：指定签名算法
```json
{
  "alg": "HS256",
  "typ": "JWT"
}
```

**Payload（载荷）**：存储用户标识信息
```json
{
  "userId": 1,
  "username": "testuser",
  "iat": 1781421066,
  "exp": 1781507466
}
```

**Signature（签名）**：防止篡改的核心
```
HMACSHA256(
  base64UrlEncode(header) + "." + base64UrlEncode(payload),
  secret
)
```

### 1.3 安全性保障机制

| 安全机制 | 实现方式 | 防护目标 |
|---------|---------|---------|
| **签名验证** | HMAC-SHA256 签名 | 防止 Token 被篡改（任何修改都会导致签名不匹配） |
| **过期机制** | exp 字段设置 24h 有效期 | 降低 Token 泄露后的风险窗口 |
| **密码哈希** | bcrypt (saltRounds=10) | 数据库泄露也不会暴露明文密码 |
| **密钥隔离** | secret 仅存储在服务端 | 客户端无法伪造 Token |
| **无状态设计** | 不存储 Session | 水平扩展友好，不依赖共享存储 |

### 1.4 Token 存储方案对比

| 方案 | 优点 | 缺点 | 适用场景 |
|------|------|------|---------|
| **localStorage**（本项目使用） | 实现简单，不随请求自动发送 | 存在 XSS 攻击风险 | 教学演示、低敏感度应用 |
| **httpOnly Cookie** | 防 XSS（JS 无法读取） | 需防 CSRF | 生产环境推荐 |
| **Authorization Header** | 移动端友好，跨域简单 | 需手动管理 | API 服务 |

### 1.5 关键代码位置

- **登录接口**：[server/controllers/authController.js:54-91](server/controllers/authController.js#L54-L91)
- **JWT 中间件**：[server/middleware/auth.js:57-92](server/middleware/auth.js#L57-L92)
- **Token 配置**：[server/config/db.js:16-21](server/config/db.js#L16-L21)
- **前端 Token 管理**：[public/js/api.js:20-48](public/js/api.js#L20-L48)

---

## （2）查询功能的前后端工作过程说明

### 2.1 商品列表查询 - 完整数据流

以用户搜索"iPhone"并按价格排序为例，展示完整的前后端交互过程：

#### 第一阶段：前端发起请求

```
用户操作：在搜索框输入"iPhone" → 选择"价格从低到高"排序 → 点击搜索

前端执行 (public/js/pages/products.js):

1. applyFilters() 函数收集所有筛选条件：
   const keyword = document.getElementById('productSearch').value;  // "iPhone"
   const category = document.getElementById('categoryFilter').value; // ""
   const sortValue = document.getElementById('sortFilter').value;     // "price-asc"

2. 拼接 URL Query String：
   #/products?keyword=iPhone&sortBy=price&order=asc&page=1

3. 触发路由导航 → renderProducts() 被调用
   - 从 query 参数中提取 keyword, sortBy, order, page 等
   - 调用 API.products.list(state)

4. API 模块 (public/js/api.js) 封装 HTTP 请求：
   GET /api/products?keyword=iPhone&sortBy=price&order=asc&page=1&pageSize=12
   Headers: { "Content-Type": "application/json" }
```

#### 第二阶段：后端接收与处理

```
服务端处理 (server/controllers/productController.js):

1. Express 路由分发：
   GET /api/products → productController.list()

2. 参数提取与校验：
   page     = Math.max(1, parseInt(req.query.page) || 1);      // 1
   pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize) || 12)); // 12
   keyword  = req.query.keyword.trim();                          // "iPhone"
   sortBy   = 'price' (白名单校验通过)
   order    = 'ASC'  (白名单校验通过)

3. 动态构建 SQL（参数化查询，防 SQL 注入）：
   
   -- 查询总数（用于分页计算）
   SELECT COUNT(*) as total FROM products p
   WHERE 1=1
     AND (p.name LIKE '%iPhone%' OR p.description LIKE '%iPhone%')
   
   -- 查询当前页数据
   SELECT p.*, c.name as category_name
   FROM products p
   LEFT JOIN categories c ON p.category_id = c.id
   WHERE 1=1
     AND (p.name LIKE '%iPhone%' OR p.description LIKE '%iPhone%')
   ORDER BY p.price ASC
   LIMIT 12 OFFSET 0

4. 执行查询：
   ┌─────────────────────────────────────┐
   │ db.prepare(countSql).get('%iPhone%') │ → { total: 1 }
   │ db.prepare(dataSql).all('%iPhone%')  │ → [{ id:1, name:"iPhone 15...", ... }]
   └─────────────────────────────────────┘

5. 包装响应：
   {
     code: 200,
     message: "success",
     data: {
       list: [...],           // 商品数组
       pagination: {
         total: 1,            // 总记录数
         page: 1,             // 当前页
         pageSize: 12,        // 每页数量
         totalPages: 1        // 总页数
       }
     }
   }
```

#### 第三阶段：前端渲染

```
前端处理响应:

1. 解析 JSON 响应：
   const res = await API.products.list(state);
   const products = res.data.list;          // 商品数组
   const pagination = res.data.pagination;  // 分页信息

2. 渲染商品卡片网格：
   <div class="product-grid">
     <div class="product-card" onclick="...">
       <div class="product-image">📱</div>
       <div class="product-info">
         <h3>iPhone 15 Pro Max</h3>
         <span class="product-price">¥9999.00</span>
         <span class="product-sales">已售 256</span>
       </div>
     </div>
   </div>

3. 渲染搜索结果摘要：
   "共找到 1 件商品，关键词"iPhone""

4. 绑定分页控件事件（本例只有1页，不显示分页）
```

### 2.2 安全性保障 - SQL 注入防护

所有用户输入通过**参数化查询**（Prepared Statement）处理，而非字符串拼接：

```javascript
// ✅ 安全做法：参数化查询
const sql = 'SELECT * FROM products WHERE name LIKE ?';
db.prepare(sql).get(`%${keyword}%`);  // keyword 被当作数据，而非 SQL 代码

// ❌ 危险做法：字符串拼接（本项目绝不使用）
const sql = `SELECT * FROM products WHERE name LIKE '%${keyword}%'`;
// 如果 keyword = "'; DROP TABLE products; --"，则数据库被删除
```

### 2.3 参数白名单校验

排序字段和排序方向使用白名单机制，防止注入：

```javascript
// server/controllers/productController.js:63-64
const sortBy = ['price', 'sales', 'created_at', 'name'].includes(req.query.sortBy)
  ? req.query.sortBy
  : 'id';  // 不在白名单则使用默认值
const order = req.query.order === 'asc' ? 'ASC' : 'DESC';  // 仅接受 asc/desc
```

### 2.4 创建订单的完整数据流

```
POST /api/orders + Token → 创建订单

客户端                                    服务端
  │                                         │
  │  1. 用户点击"提交订单"                    │
  │     - 收集收货地址                       │
  │     - 发送 POST /api/orders              │
  │ ────────────────────────────────────>   │
  │                                         │  2. authMiddleware 验证 Token
  │                                         │     → req.user = { userId: 1 }
  │                                         │
  │                                         │  3. 查询用户购物车
  │                                         │     SELECT ... FROM cart_items
  │                                         │     WHERE user_id = 1
  │                                         │
  │                                         │  4. 校验购物车不为空 ✓
  │                                         │
  │                                         │  5. 校验所有商品库存充足 ✓
  │                                         │
  │                                         │  6. 事务开始 (BEGIN TRANSACTION)
  │                                         │     ├─ INSERT INTO orders ...
  │                                         │     ├─ INSERT INTO order_items ...
  │                                         │     ├─ UPDATE products SET stock = stock - ?
  │                                         │     ├─ UPDATE products SET sales = sales + ?
  │                                         │     └─ DELETE FROM cart_items WHERE user_id = 1
  │                                         │     事务提交 (COMMIT)
  │                                         │
  │  7. 返回订单信息                          │
  │ <────────────────────────────────────  │
  │                                         │
  │  8. 显示订单成功页面                      │
  │  9. 跳转到订单详情                        │
```

### 2.5 事务保证数据一致性

订单创建使用数据库事务，确保以下操作**全部成功或全部回滚**：

```
BEGIN TRANSACTION
  ① 创建订单记录      → orders 表
  ② 创建订单明细      → order_items 表（快照商品名称和价格）
  ③ 扣减商品库存      → UPDATE products SET stock = stock - n
  ④ 增加商品销量      → UPDATE products SET sales = sales + n
  ⑤ 清空购物车        → DELETE FROM cart_items
COMMIT

若任何一步失败 → ROLLBACK（回滚所有操作）
```

---

## （3）完成本任务的所有 AI 决策与推理过程

以下记录了 AI 在完成本任务过程中的关键技术决策和推理过程：

### 决策 1：技术栈选型
- **问题**：选择什么后端框架和数据库？
- **推理**：需要零配置、开箱即用的方案。Express 是最流行的 Node.js 框架，生态完善。SQLite 是嵌入式数据库，无需安装 MySQL/PostgreSQL 服务。JWT 是无状态认证的标准方案。
- **决策**：Node.js + Express + SQLite + JWT。纯 JS 全栈方案。

### 决策 2：数据库驱动选择
- **问题**：better-sqlite3 vs sql.js？
- **推理**：better-sqlite3 是同步 API，性能更好，但需要原生 C++ 编译（node-gyp），在 Windows 环境缺少 VS C++ 工具时安装失败。sql.js 是 SQLite 编译到 WebAssembly 的纯 JS 实现，零原生依赖，跨平台兼容。
- **决策**：初始选择 better-sqlite3，安装失败后切换为 sql.js，编写适配层保持 API 兼容。

### 决策 3：前端架构
- **问题**：React/Vue 框架 vs 原生 JS？
- **推理**：框架需要构建工具链（Webpack/Vite），增加项目复杂度。原生 JS SPA 方案更适合演示和教学，零构建步骤，直接运行。
- **决策**：Vanilla JS SPA，基于 Hash 路由，模块化组织。

### 决策 4：项目结构
- **问题**：如何组织代码结构？
- **推理**：需要遵循工程化规范，分层架构：路由层（routes）→ 控制器层（controllers）→ 模型层（models）。前端按功能拆分页面组件和通用组件。
- **决策**：标准 MVC 分层，前后端分离。

### 决策 5：API 响应格式
- **问题**：如何统一 API 返回格式？
- **推理**：统一的响应格式便于前端统一处理错误和成功状态。
- **决策**：统一 `{ code, message, data }` 格式，code 使用 HTTP 状态码。

### 决策 6：SQL 注入防护
- **问题**：如何防止 SQL 注入？
- **推理**：参数化查询是最有效的防注入方案，所有用户输入通过占位符传入而非字符串拼接。排序字段使用白名单校验。
- **决策**：全部使用 Prepared Statement + 白名单校验。

### 决策 7：前端 Token 存储
- **问题**：Token 存储在哪里？
- **推理**：localStorage 最简单，适合教学演示。生产环境推荐 httpOnly Cookie。
- **决策**：localStorage + Authorization Header。

### 决策 8：AI 提问策略
- **问题**：是否需要向用户确认技术方案？
- **推理**：用户给出了明确的功能需求，且项目从零开始，技术选型属于工程决策范畴。用户期望一个完整可运行的项目。
- **决策**：不做过多询问，直接实施最优方案。用户如有不同偏好可以后续调整。

---

## （4）项目启动与验证

### 安装与运行

```bash
# 1. 进入项目目录
cd 电商

# 2. 安装依赖（纯 JS，无需编译环境）
npm install

# 3. 启动服务
npm start

# 4. 打开浏览器访问
# http://localhost:3000
```

### 测试账号

- **用户名**：`testuser`
- **密码**：`123456`

### API 测试结果（自动化验证通过）

| 测试项 | 接口 | 结果 |
|--------|------|------|
| 用户登录 | POST /api/auth/login | ✅ 返回 JWT Token |
| 商品列表搜索 | GET /api/products?keyword=iPhone | ✅ 找到 1 件 |
| 获取当前用户 | GET /api/auth/me | ✅ 返回用户信息 |
| 添加购物车 | POST /api/cart | ✅ 已添加到购物车 |
| 查看购物车 | GET /api/cart | ✅ 2 件，¥19998 |
| 创建订单 | POST /api/orders | ✅ 订单创建成功 |
| 订单列表 | GET /api/orders | ✅ 1 个订单 |
| 商品分类 | GET /api/products/categories/all | ✅ 5 个分类 |
