# 🎁 优选商城 - 电商购物平台

基于 **Spring Boot 3 + MyBatis Plus + H2/MySQL** 的完整电商平台，含前后端。

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| **后端框架** | Spring Boot 3.5.0 | Java 25 |
| **ORM** | MyBatis Plus 3.5.11 | 分页、Lambda 查询 |
| **数据库** | H2 (开发) / MySQL (生产) | 内嵌数据库零配置 |
| **认证** | JWT (jjwt 0.12.6) | 无状态 Token 认证 |
| **密码加密** | BCrypt (Spring Security Crypto) | 密码哈希存储 |
| **前端** | HTML5 + CSS3 + Vanilla JS | SPA 单页应用，Hash 路由 |
| **构建工具** | Maven | |

## 功能特性

- ✅ 用户注册 / 登录（JWT Token）
- ✅ 商品列表（分页、搜索、分类筛选、排序）
- ✅ 商品详情
- ✅ 购物车（添加、修改数量、删除）
- ✅ 订单创建（购物车结算，事务保证一致性）
- ✅ 订单列表（分页 + 状态筛选）
- ✅ 订单详情（状态时间线）
- ✅ 订单取消（恢复库存）
- ✅ 前端独立请求工具 request.js
- ✅ 响应式 UI（PC + 移动端）

## 快速开始

```bash
# 1. 克隆仓库
git clone https://github.com/AAAgks/-.git
cd -

# 2. 编译运行（需要 JDK 17+）
mvn clean package -DskipTests
java -jar target/ecommerce-platform-1.0.0.jar

# 3. 浏览器访问
# http://localhost:8080
```

## 测试账号

- 用户名：`testuser`
- 密码：`123456`

## 项目结构

```
电商/
├── pom.xml                              # Maven 配置
├── src/main/java/com/ecommerce/
│   ├── EcommerceApplication.java        # 应用入口
│   ├── config/
│   │   ├── WebMvcConfig.java            # CORS + 拦截器配置
│   │   └── DataInitializer.java         # 种子数据初始化
│   ├── common/
│   │   ├── Result.java                  # 统一响应格式
│   │   ├── PageResult.java              # 分页响应
│   │   ├── JwtUtils.java                # JWT 工具类
│   │   └── UserContext.java             # 用户上下文（ThreadLocal）
│   ├── interceptor/
│   │   └── JwtInterceptor.java          # JWT 认证拦截器
│   ├── exception/
│   │   ├── BusinessException.java       # 业务异常
│   │   └── GlobalExceptionHandler.java  # 全局异常处理
│   ├── entity/                          # 实体类（User, Product, Order 等）
│   ├── dto/                             # 请求/响应 DTO
│   ├── mapper/                          # MyBatis Plus Mapper
│   ├── service/                         # 业务逻辑层
│   └── controller/                      # RESTful API 控制器
├── src/main/resources/
│   ├── application.yml                  # 应用配置（H2/MySQL）
│   ├── db/schema.sql                    # 数据库表结构 SQL
│   ├── db/data.sql                      # 种子数据
│   └── static/                          # 前端静态资源
│       ├── index.html
│       ├── css/style.css
│       └── js/
│           ├── request.js               # ★ 独立异步请求工具
│           ├── router.js                # SPA Hash 路由
│           ├── app.js                   # 应用入口
│           ├── components/              # 通用组件
│           └── pages/                   # 页面组件 (8个)
└── data/                                # H2 数据库文件（自动生成）
```

## API 接口

### 认证 `/api/auth`
| 方法 | 路径 | 认证 | 说明 |
|------|------|------|------|
| POST | `/api/auth/register` | 否 | 用户注册 |
| POST | `/api/auth/login` | 否 | 用户登录 |
| GET | `/api/auth/me` | 是 | 获取当前用户 |

### 商品 `/api/products`
| 方法 | 路径 | 参数 | 说明 |
|------|------|------|------|
| GET | `/api/products` | page, pageSize, keyword, category, sortBy, order | 商品列表 |
| GET | `/api/products/{id}` | | 商品详情 |
| GET | `/api/products/categories/all` | | 分类列表 |

### 购物车 `/api/cart`（需登录）
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/cart` | 购物车列表 |
| POST | `/api/cart` | 添加商品 |
| PUT | `/api/cart/{id}` | 更新数量 |
| DELETE | `/api/cart/{id}` | 删除商品 |

### 订单 `/api/orders`（需登录）
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/orders` | 创建订单 |
| GET | `/api/orders` | 订单列表(分页+筛选) |
| GET | `/api/orders/{id}` | 订单详情 |
| PUT | `/api/orders/{id}/cancel` | 取消订单 |

## 切换到 MySQL

```bash
# 先创建数据库
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ecommerce DEFAULT CHARSET utf8mb4"

# 使用 MySQL profile 启动
java -jar target/ecommerce-platform-1.0.0.jar --spring.profiles.active=mysql
```
