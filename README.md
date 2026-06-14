# 🛒 优选商城 — 全栈电商平台

Spring Boot 3 + MyBatis Plus 全栈电商应用，含 H2 内嵌数据库零配置开发模式，支持一键切换 MySQL 生产部署。

[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5.0-brightgreen)](https://spring.io/projects/spring-boot)
[![MyBatis Plus](https://img.shields.io/badge/MyBatis%20Plus-3.5.11-blue)](https://baomidou.com/)
[![Java](https://img.shields.io/badge/Java-25-orange)](https://jdk.java.net/25/)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

---

## 快速开始

```bash
# 1. 克隆仓库
git clone https://github.com/AAAgks/-.git
cd -

# 2. 启动（需 JDK 25，系统已配置 start.bat）
#    Windows: 双击 start.bat
#    命令行: JAVA_HOME="D:/java jdk/jdk-25.0.1" mvn spring-boot:run

# 3. 浏览器访问
#    http://localhost:8081
```

**测试账号**：`testuser` / `123456`

---

## 技术栈

| 层 | 技术 | 版本 |
|---|------|------|
| 框架 | Spring Boot | 3.5.0 |
| ORM | MyBatis Plus | 3.5.11 |
| 数据库 | H2 (开发) / MySQL 8.x (生产) | — |
| 认证 | JWT (jjwt) | 0.12.6 |
| 密码 | BCrypt (spring-security-crypto) | — |
| 前端 | Vanilla JS SPA + Hash Router | — |
| 构建 | Maven | 3.x |

---

## 架构亮点

### 并发安全 — 原子化库存扣减

```sql
-- 防超卖：WHERE stock >= qty 保证并发下数据正确
UPDATE products SET stock = stock - #{qty}, sales = sales + #{qty}
WHERE id = #{id} AND stock >= #{qty}
```

受影响行数为 0 → 库存不足 → `@Transactional` 回滚全部操作，不会出现超卖。

### 无状态认证 — JWT + ThreadLocal

```
客户端                   JwtInterceptor               Service
  │                         │                          │
  │ Bearer <token> ────────►│ 解析 + 验签              │
  │                         │ UserContext.setUserId()   │
  │                         │ ─────────────────────────►│ UserContext.getUserId()
  │                         │                          │
  │                         │ afterCompletion: clear()  │
```

- JWT 24h 过期，天然支持水平扩展
- `UserContext` (ThreadLocal) 隔离请求间用户数据，避免层层传参

### 批量加载 — 消除 N+1 查询

```java
// ❌ 原实现：N 个订单 = N 次 item 查询
// ✅ 优化后：1 次批量 IN 查询 + 内存分组
List<OrderItem> all = orderItemMapper.selectByOrderIds(orderIds);
Map<Long, List<OrderItem>> map = all.stream()
        .collect(Collectors.groupingBy(OrderItem::getOrderId));
```

### 购物车 → 订单实时计价

订单总金额始终从 `products` 表实时价格计算，不依赖购物车关联查询中的缓存小计，保证价格准确性。

---

## 项目结构

```
src/main/java/com/ecommerce/
├── EcommerceApplication.java          # 启动入口
├── config/
│   ├── WebMvcConfig.java              # CORS + JWT 拦截器注册
│   ├── DataInitializer.java           # 种子数据（用户/分类/商品）
│   └── MyMetaObjectHandler.java       # MyBatis Plus 自动填充 createdAt
├── common/
│   ├── Result.java                    # 统一响应 {code, message, data}
│   ├── PageResult.java                # 分页响应 {list, pagination}
│   ├── JwtUtils.java                  # JWT 签发 + 验证
│   └── UserContext.java               # ThreadLocal 用户上下文
├── interceptor/
│   └── JwtInterceptor.java            # 请求级 Token 校验
├── exception/
│   ├── BusinessException.java         # 业务异常（code + message）
│   └── GlobalExceptionHandler.java    # @RestControllerAdvice
├── entity/                            # 实体：User, Product, Order, OrderItem, CartItem, Category
├── dto/                               # 请求体：LoginRequest, RegisterRequest, CartAddRequest 等
├── mapper/                            # MyBatis Plus BaseMapper + 自定义 SQL
│   ├── ProductMapper.java             #   + deductStock / restoreStock (原子化)
│   └── OrderItemMapper.java           #   + selectByOrderIds / insertBatch (批量)
├── service/                           # 业务逻辑层
│   ├── OrderService.java              #   订单核心：创建/支付/取消（@Transactional）
│   ├── CartService.java               #   购物车 CRUD
│   ├── ProductService.java            #   商品列表：分页/搜索/排序
│   └── UserService.java               #   注册/登录/个人信息
└── controller/                        # REST 接口层
    ├── AuthController.java            #   /api/auth/*
    ├── ProductController.java         #   /api/products/*
    ├── CartController.java            #   /api/cart/*
    └── OrderController.java           #   /api/orders/*

src/main/resources/
├── application.yml                    # 主配置（H2 默认 + MySQL profile）
├── db/schema.sql                      # DDL
├── db/data.sql                        # 种子数据
└── static/                            # 前端 SPA
    ├── index.html
    ├── css/style.css
    └── js/
        ├── request.js                 # HTTP 请求工具（自动注入 Token）
        ├── router.js                  # Hash 路由
        ├── app.js                     # 应用入口
        ├── components/                # 导航栏等通用组件
        └── pages/                     # 8 个页面模块
```

---

## API 参考

### 公开接口

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/api/auth/register` | 用户注册 |
| `POST` | `/api/auth/login` | 用户登录，返回 JWT |
| `GET` | `/api/products` | 商品列表（分页、搜索、排序） |
| `GET` | `/api/products/{id}` | 商品详情 |
| `GET` | `/api/products/categories/all` | 分类列表 |

### 需登录（Header: `Authorization: Bearer <token>`）

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/auth/me` | 当前用户信息 |
| `PUT` | `/api/auth/profile` | 更新个人信息 |
| `GET` | `/api/cart` | 购物车列表 |
| `POST` | `/api/cart` | 添加到购物车 |
| `PUT` | `/api/cart/{id}` | 更新购物车数量 |
| `DELETE` | `/api/cart/{id}` | 删除购物车商品 |
| `POST` | `/api/orders` | **创建订单**（从购物车结算） |
| `GET` | `/api/orders` | 订单列表（分页 + status 筛选） |
| `GET` | `/api/orders/{id}` | 订单详情 |
| `PUT` | `/api/orders/{id}/pay` | 模拟支付 |
| `PUT` | `/api/orders/{id}/cancel` | 取消订单（恢复库存） |

### 商品查询参数

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `page` | 1 | 页码 |
| `pageSize` | 12 | 每页数量（最大 50） |
| `keyword` | — | 模糊搜索名称+描述 |
| `category` | — | 分类 ID |
| `sortBy` | id | price / sales / created_at / name |
| `order` | desc | asc / desc |

---

## 数据库

### H2（默认，零配置）

启动即用，数据持久化到 `data/ecommerce.mv.db`，H2 Console 访问：

```
http://localhost:8081/h2-console
JDBC URL: jdbc:h2:file:./data/ecommerce
用户名: sa  密码: (空)
```

### 切换到 MySQL

```bash
# 1. 创建数据库
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ecommerce DEFAULT CHARSET utf8mb4"

# 2. 启动（application.yml 已预置 mysql profile）
JAVA_HOME="D:/java jdk/jdk-25.0.1" mvn spring-boot:run -Dspring-boot.run.profiles=mysql
# 或: java -jar target/ecommerce-platform-1.0.0.jar --spring.profiles.active=mysql
```

修改 `application.yml` 中 mysql profile 的连接信息（用户名/密码）以匹配实际环境。

---

## 订单状态流转

```
pending ──pay──► paid
   │
   └──cancel──► cancelled (恢复库存)
```

---

## 优化日志

相比初始版本的核心改进：

- 🔒 **原子化库存扣减**：`UPDATE ... WHERE stock >= qty` 消除 TOCTOU 竞态条件
- ⚡ **批量查询**：订单列表 N+1 → 2 次 SQL（`selectByOrderIds` + 内存分组）
- 💰 **实时计价**：订单金额从商品表当前价格计算，非购物车缓存小计
- 📦 **批量写入**：OrderItem `insertBatch` 单次 INSERT 替代逐条插入
- 🔑 **订单号强化**：毫秒级时间戳 + userId 后缀 + 随机数，降低碰撞概率
- 🛡️ **排序安全**：Lambda 表达式 `Product::getPrice` 替代字符串拼接，编译期防注入
