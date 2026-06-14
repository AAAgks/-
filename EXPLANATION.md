# 电商购物平台 - 完整技术说明文档

> 整合四大需求的统一成品：Spring Boot 3 后端 + 前端 request.js + JWT 认证 + 订单 CRUD + 远程仓库

---

## 需求一：前端异步请求工具 (request.js) 实现思路

### （1）实现思路

**设计目标**：封装独立、可复用的 HTTP 请求工具，实现商品分页查询和分类筛选。

**架构设计**：
```
页面组件 (pages/*.js)
    ↓ 调用 API.products.list({page, keyword, category, ...})
API 模块 (request.js 内)
    ↓ 调用 request(url, options)
request() 核心函数
    ↓ 统一处理：Token 注入 → fetch 请求 → 响应解析 → 401 拦截
Spring Boot 后端
    ↓ 参数校验 → 动态 SQL → COUNT + LIMIT/OFFSET → JSON 响应
```

**分页查询原理**：
- 每次翻页触发**一次独立的 HTTP GET 请求**
- 请求携带 `page` 和 `pageSize` 参数
- 后端执行 `SELECT COUNT(*)` 获取总数 + `SELECT ... LIMIT ? OFFSET ?` 获取当前页
- 前端接收 `{ list, pagination: { total, page, totalPages } }` 后重新渲染

**分类筛选原理**：
- 用户选择分类下拉框 → `onchange` 事件触发 `applyFilters()`
- 收集所有筛选条件（keyword + category + sortBy + order）拼接 URL Query String
- 发起 GET 请求到 `/api/products?category=1&sortBy=price&order=asc`
- 后端 `WHERE category_id = ?` 精确筛选
- 每次切换分类 = 一次独立 HTTP 请求

**Token 管理**：
- 登录成功 → `localStorage.setItem('auth_token', token)`
- 每次请求 → `TokenManager.get()` → 注入 `Authorization: Bearer <token>`
- Token 过期 → 后端返回 401 → 前端清除 Token → 跳转登录页

**关键代码位置**：[src/main/resources/static/js/request.js](src/main/resources/static/js/request.js)

---

## 需求二：Spring Boot 3 + MyBatis Plus 订单 CRUD 实现

### （1）实现思路

**技术选型**：Spring Boot 3.5.0 + MyBatis Plus 3.5.11 + H2/MySQL

**订单模块架构**：
```
Controller (OrderController.java)
    ↓ @RestController + @RequestMapping("/api/orders")
Service (OrderService.java)
    ↓ @Service + @Transactional
Mapper (OrderMapper.java + OrderItemMapper.java)
    ↓ MyBatis Plus BaseMapper + 自定义 SQL
Entity (Order.java + OrderItem.java)
    ↓ @TableName("orders") / @TableName("order_items")
```

**CRUD 操作设计**：
| 操作 | 接口 | 说明 |
|------|------|------|
| **C**reate | POST /api/orders | 事务：创建订单+明细+扣库存+清空购物车 |
| **R**ead (列表) | GET /api/orders | 分页+状态筛选，LambdaQueryWrapper 构建条件 |
| **R**ead (详情) | GET /api/orders/{id} | 查询订单+关联查询明细 |
| **U**pdate | PUT /api/orders/{id}/cancel | 事务：更新状态+恢复库存 |
| **D**elete | - | 本项目不支持删除，通过取消实现 |

### （2）表结构 SQL

```sql
-- 订单表
CREATE TABLE IF NOT EXISTS orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    order_no VARCHAR(30) NOT NULL UNIQUE,
    total_amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending'
        CHECK (status IN ('pending','paid','shipped','completed','cancelled')),
    address VARCHAR(255) DEFAULT '',
    remark VARCHAR(500) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 订单明细表
CREATE TABLE IF NOT EXISTS order_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    product_name VARCHAR(200) NOT NULL,   -- 快照商品名称
    product_price DECIMAL(10, 2) NOT NULL, -- 快照商品价格
    quantity INT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
```

完整 SQL 见：[src/main/resources/db/schema.sql](src/main/resources/db/schema.sql)

### （3）接口代码（关键片段）

```java
// 创建订单（事务保证一致性）
@Transactional
public Map<String, Object> createOrder(String address, String remark) {
    // 1. 查询购物车 → 2. 校验库存 → 3. 创建订单 → 4. 创建明细
    // → 5. 扣减库存 → 6. 清空购物车 → 全部成功或全部回滚
    Order order = new Order();
    order.setOrderNo(generateOrderNo());  // 202606141512041234
    order.setTotalAmount(totalAmount);
    orderMapper.insert(order);
    // ... 明细、库存操作
}

// 订单列表（分页+筛选）
public PageResult<Order> getOrders(String status, long page, long pageSize) {
    LambdaQueryWrapper<Order> wrapper = new LambdaQueryWrapper<>();
    wrapper.eq(Order::getUserId, userId);          // 用户隔离
    if (status != null) wrapper.eq(Order::getStatus, status); // 状态筛选
    wrapper.orderByDesc(Order::getCreatedAt);       // 按时间倒序
    // 手动分页：COUNT + LIMIT/OFFSET
}
```

### （4）测试报告

| 测试项 | 接口 | 预期 | 实际 | 状态 |
|--------|------|------|------|------|
| 商品列表分页 | GET /api/products?page=1&pageSize=3 | 返回3条 | 返回3条，total=12 | ✅ |
| 商品第2页 | GET /api/products?page=2&pageSize=3 | 不同3条 | 不同3条商品 | ✅ |
| 分类筛选 | GET /api/products?category=1 | 电子类4件 | total=4 | ✅ |
| 用户登录 | POST /api/auth/login | 返回JWT | Token获取成功 | ✅ |
| 添加购物车 | POST /api/cart | 已添加 | "已添加到购物车" | ✅ |
| 创建订单 | POST /api/orders | 订单创建 | 订单号+金额正确 | ✅ |
| 订单列表 | GET /api/orders | 分页列表 | total=1, 状态pending | ✅ |
| 统一格式 | 全部接口 | {code,message,data} | 格式统一 | ✅ |

---

## 需求三：登录验证 + 订单查询前后端交互

### （1）登录验证原理说明

**JWT Token 认证流程**：

```
客户端                                    服务端
  │                                         │
  │  POST /api/auth/login                   │
  │  { username, password }                 │
  │ ──────────────────────────────────>    │
  │                                         │ 1. 查询用户（MyBatis Plus LambdaQueryWrapper）
  │                                         │ 2. BCryptPasswordEncoder.matches() 验证密码
  │                                         │ 3. JwtUtils.generateToken(userId, username)
  │                                         │    - Header: { alg: "HS384", typ: "JWT" }
  │                                         │    - Payload: { userId, username, iat, exp }
  │                                         │    - Signature: HMAC-SHA384(base64(Header).base64(Payload), secret)
  │  { token: "eyJ...", user: {...} }      │
  │ <──────────────────────────────────    │
  │                                         │
  │  localStorage.setItem('auth_token', token)
  │                                         │
  │  GET /api/orders                        │
  │  Authorization: Bearer eyJ...          │
  │ ──────────────────────────────────>    │
  │                                         │ JwtInterceptor.preHandle():
  │                                         │ 1. 提取 Authorization 头
  │                                         │ 2. 拆分 "Bearer <token>"
  │                                         │ 3. JwtUtils.parseToken(token)
  │                                         │    - 签名验证：HMAC-SHA384 比对
  │                                         │    - 过期验证：exp 与当前时间比较
  │                                         │ 4. UserContext.setUserId(decoded.userId)
  │                                         │ 5. return true (放行)
  │  { code: 200, data: { list: [...] } }  │
  │ <──────────────────────────────────    │
```

**安全性保障机制**：
- **签名验证**：HMAC-SHA384 签名，任何篡改导致验证失败
- **过期机制**：Token 24小时后自动失效
- **密码哈希**：BCrypt (cost=10)，数据库不存明文
- **密钥隔离**：secret 仅服务端持有
- **无状态设计**：不存储 Session，天然支持水平扩展

### （2）查询功能前后端工作过程说明

**分页查询完整数据流（以"第2页，每页3件"为例）**：

```
前端操作：
  用户点击"第2页" → applyFilters() → URL变为 #/products?page=2&pageSize=3
  → renderProducts() 被调用 → API.products.list({page:2, pageSize:3})
  → request('/products?page=2&pageSize=3')
  → GET http://localhost:8080/api/products?page=2&pageSize=3

后端处理：
  ProductController.list(page=2, pageSize=3, ...)
  → ProductService.list(keyword=null, category=null, sortBy="id", order="desc", page=2, pageSize=3)
  → LambdaQueryWrapper<Product> wrapper;
  → long total = productMapper.selectCount(wrapper);     // SELECT COUNT(*)
  → wrapper.last("ORDER BY id DESC LIMIT 3 OFFSET 3");  // 手动分页
  → List<Product> list = productMapper.selectList(wrapper); // 第4-6条数据
  → PageResult.of(list, total=12, page=2, pageSize=3)

前端渲染：
  { list: [商品4, 商品5, 商品6], pagination: { total: 12, page: 2, totalPages: 4 } }
  → 渲染3张商品卡片 + 分页控件(页码1 2 3 4)
  → 每次翻页 = 一次独立 HTTP 请求 = 一次独立 DB 查询
```

---

## 需求四：AI 决策记录

以下为完成本任务的完整 AI 决策过程：

### 决策1：四个需求能否合并？
- **问题**：四个简答题是否合并为一个统一成品？
- **推理**：需求覆盖前端请求工具、后端Spring Boot CRUD、JWT认证、远程仓库，它们共同构成一个完整的电商项目。分别做会造成重复和割裂。
- **决策**：合并为一个统一的 Spring Boot 3 + 静态前端项目。

### 决策2：Spring Boot 版本选择
- **问题**：用哪个 Spring Boot 版本？
- **推理**：JDK 25 是最新的 LTS 版本，Spring Boot 3.5.0 是其匹配的最新版。
- **决策**：Spring Boot 3.5.0 + JDK 25。

### 决策3：数据库选择
- **问题**：如何保证零配置可运行？
- **推理**：MySQL 需要额外安装配置。H2 是内嵌数据库，支持 MySQL 兼容模式，零配置启动，同时保留 MySQL profile 用于生产。
- **决策**：开发环境使用 H2（MySQL 兼容模式），生产可切换 MySQL。

### 决策4：分页实现方式
- **问题**：MyBatis Plus PaginationInnerInterceptor 不可用怎么办？
- **推理**：在 MyBatis Plus 3.5.11 中，`PaginationInnerInterceptor` 类已被移除。改用手动分页：先 `selectCount()` 获取总数，再通过 `wrapper.last("LIMIT ? OFFSET ?")` 实现分页查询。
- **决策**：手动分页，不依赖分页插件。

### 决策5：前端 request.js 设计
- **问题**：如何设计独立的请求工具？
- **推理**：需要统一管理 Token 注入、错误拦截、请求序列化。分为三层：TokenManager（存储层）→ request()（核心函数）→ API（业务接口集合）。
- **决策**：全局 request.js 模块，暴露 TokenManager、API 对象。

### 决策6：BCrypt 实现选择
- **问题**：如何实现密码加密？
- **推理**：完整的 Spring Security 会引入复杂的认证链，与 JWT 无状态认证可能冲突。`spring-security-crypto` 是独立模块，只提供加密功能。
- **决策**：使用 `spring-security-crypto` 独立模块，避免引入完整 Spring Security。

### 决策7：统一响应格式
- **问题**：API 返回格式如何统一？
- **推理**：统一的 `{ code, message, data }` 格式便于前端统一处理。
- **决策**：所有接口返回 `Result<T>`，分页返回 `Result<PageResult<T>>`。

### 决策8：订单商品快照
- **问题**：订单明细存储什么？
- **推理**：商品名称和价格会变化，订单必须快照下单时的数据，否则历史订单信息失真。
- **决策**：`order_items` 表存储 `product_name` 和 `product_price` 快照字段。

---

## 项目仓库

**GitHub**: https://github.com/AAAgks/-.git

**启动命令**:
```bash
git clone https://github.com/AAAgks/-.git
cd -
mvn clean package -DskipTests
java -jar target/ecommerce-platform-1.0.0.jar
# 访问 http://localhost:8080
```
