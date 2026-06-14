# 🎁 优选商城 - 电商购物平台

一个完整的电商购物平台，采用前后端分离架构，实现用户认证（JWT Token）、商品浏览/搜索、购物车管理和订单系统。

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| **后端** | Node.js + Express | RESTful API 服务 |
| **数据库** | SQLite (better-sqlite3) | 嵌入式数据库，零配置 |
| **认证** | JWT (jsonwebtoken) | 无状态 Token 认证 |
| **密码加密** | bcryptjs | 密码哈希存储 |
| **前端** | HTML5 + CSS3 + Vanilla JS | SPA 单页应用，Hash 路由 |

## 功能特性

- ✅ 用户注册 / 登录（JWT Token 验证）
- ✅ 商品列表（分页、搜索、分类筛选、排序）
- ✅ 商品详情
- ✅ 购物车（添加、修改数量、删除）
- ✅ 订单创建（购物车结算）
- ✅ 订单列表（分页、状态筛选）
- ✅ 订单详情（状态时间线）
- ✅ 订单取消（恢复库存）
- ✅ 响应式设计（PC + 移动端）

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 启动服务
npm start

# 3. 打开浏览器访问
# http://localhost:3000
```

## 测试账号

- 用户名：`testuser`
- 密码：`123456`

## 项目结构

```
电商/
├── server/                    # 后端服务
│   ├── config/db.js           # 数据库 & JWT 配置
│   ├── middleware/auth.js     # JWT 认证中间件
│   ├── routes/                # 路由层
│   │   ├── auth.js            #   /api/auth/*      认证接口
│   │   ├── products.js        #   /api/products/*  商品接口
│   │   ├── cart.js            #   /api/cart/*      购物车接口
│   │   └── orders.js          #   /api/orders/*    订单接口
│   ├── controllers/           # 控制器层（业务逻辑）
│   │   ├── authController.js
│   │   ├── productController.js
│   │   ├── cartController.js
│   │   └── orderController.js
│   ├── models/database.js     # 数据模型 & 初始化
│   ├── utils/response.js      # 统一响应格式
│   └── app.js                 # 服务入口
├── public/                    # 前端静态资源
│   ├── index.html             # SPA 入口
│   ├── css/style.css          # 全局样式
│   └── js/                    # JavaScript 模块
│       ├── api.js             #   API 客户端 & Token 管理
│       ├── router.js          #   SPA Hash 路由
│       ├── app.js             #   应用入口
│       ├── components/        #   通用组件
│       │   ├── navbar.js      #     导航栏
│       │   └── toast.js       #     消息通知
│       └── pages/             #   页面组件
│           ├── home.js        #     首页
│           ├── login.js       #     登录页
│           ├── register.js    #     注册页
│           ├── products.js    #     商品列表
│           ├── productDetail.js #   商品详情
│           ├── cart.js        #     购物车
│           ├── orders.js      #     订单列表
│           └── orderDetail.js #     订单详情
└── package.json
```

## API 接口文档

### 认证模块 `/api/auth`

| 方法 | 路径 | 认证 | 说明 |
|------|------|------|------|
| POST | `/api/auth/register` | 否 | 用户注册 |
| POST | `/api/auth/login` | 否 | 用户登录 |
| GET | `/api/auth/me` | 是 | 获取当前用户 |
| PUT | `/api/auth/profile` | 是 | 更新用户信息 |

### 商品模块 `/api/products`

| 方法 | 路径 | 认证 | 说明 |
|------|------|------|------|
| GET | `/api/products` | 否 | 商品列表（分页/搜索/分类/排序） |
| GET | `/api/products/:id` | 否 | 商品详情 |
| GET | `/api/products/categories/all` | 否 | 分类列表 |

### 购物车模块 `/api/cart`

| 方法 | 路径 | 认证 | 说明 |
|------|------|------|------|
| GET | `/api/cart` | 是 | 购物车列表 |
| POST | `/api/cart` | 是 | 添加到购物车 |
| PUT | `/api/cart/:id` | 是 | 更新数量 |
| DELETE | `/api/cart/:id` | 是 | 删除商品 |
| DELETE | `/api/cart` | 是 | 清空购物车 |

### 订单模块 `/api/orders`

| 方法 | 路径 | 认证 | 说明 |
|------|------|------|------|
| POST | `/api/orders` | 是 | 创建订单 |
| GET | `/api/orders` | 是 | 订单列表 |
| GET | `/api/orders/:id` | 是 | 订单详情 |
| PUT | `/api/orders/:id/cancel` | 是 | 取消订单 |

## 统一响应格式

```json
{
  "code": 200,
  "message": "success",
  "data": { ... }
}
```

## 登录验证原理

详见 [server/middleware/auth.js](server/middleware/auth.js) 注释文档。

## 查询功能前后端工作过程

详见 [server/controllers/productController.js](server/controllers/productController.js) 注释文档。
