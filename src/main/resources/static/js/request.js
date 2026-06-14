/**
 * ============================================================
 * request.js - 电商前端独立异步请求工具
 * ============================================================
 *
 * ## 实现思路说明
 *
 * ### 1. 设计目标
 * 封装一个独立的、可复用的 HTTP 请求工具模块，统一管理：
 *   - API 基础地址配置
 *   - JWT Token 自动注入
 *   - 请求/响应拦截处理
 *   - 统一的错误处理与用户提示
 *   - 凭证过期自动跳转登录
 *
 * ### 2. 核心架构
 *
 * ```
 * 页面组件 (pages/*.js)
 *     │
 *     ├─ 调用 API 模块方法（如 API.products.list(params)）
 *     │
 *     ▼
 * API 模块 (按业务领域分组：auth / products / cart / orders)
 *     │
 *     ├─ 调用 request(url, options)
 *     │
 *     ▼
 * request() 核心函数
 *     ├─ 1. 自动注入 Authorization: Bearer <token>
 *     ├─ 2. 序列化请求体为 JSON
 *     ├─ 3. 发送 fetch 请求
 *     ├─ 4. 解析 JSON 响应
 *     ├─ 5. 处理 401 未授权（清除 Token，跳转登录）
 *     └─ 6. 网络异常兜底处理
 * ```
 *
 * ### 3. 分页查询实现原理
 *
 * 每次翻页触发一次独立的 HTTP 请求：
 *
 * ┌─────────────┐     GET /api/products?page=1&pageSize=12     ┌─────────────┐
 * │  用户点击    │ ──────────────────────────────────────────> │  Spring Boot │
 * │  "第2页"    │ <────────────────────────────────────────── │  后端        │
 * └─────────────┘     { list: [...], pagination: { total,      └─────────────┘
 *                                                page, ... } }
 *
 * 关键流程：
 *   a) 前端收集筛选条件（keyword, category, sortBy, order）
 *   b) 将 page 参数附加到 Query String
 *   c) 通过 request.js 发起 GET 请求
 *   d) 后端执行 COUNT 查询获取总数 + LIMIT/OFFSET 查询当前页
 *   e) 前端接收分页数据，重新渲染商品列表和分页控件
 *   f) 每次翻页 = 一次独立的 HTTP 请求 → 实现真正的服务端分页
 *
 * ### 4. 分类筛选实现原理
 *
 * 用户在商品列表页选择分类下拉框时：
 *   a) onchange 事件触发 applyFilters() 函数
 *   b) 读取当前所有筛选状态（keyword + category + sortBy + order）
 *   c) 拼接为 URL Query String
 *   d) 通过 Hash 路由导航（触发页面重新渲染）
 *   e) 页面渲染时调用 API.products.list(params)
 *   f) 请求发送到后端 → 后端 WHERE category_id = ? 精确筛选
 *   g) 每次切换分类 = 一次独立的 HTTP 请求
 *
 * ### 5. JWT Token 管理流程
 *
 * 登录成功后：
 *   TokenManager.set(token)  →  localStorage.setItem('auth_token', token)
 *
 * 每次请求时：
 *   request() → TokenManager.get() → localStorage.getItem('auth_token')
 *             → headers['Authorization'] = `Bearer ${token}`
 *
 * Token 过期时：
 *   服务端返回 401 → request() 拦截 → TokenManager.remove()
 *   → 跳转登录页
 *
 * ### 6. Mock 数据模式（可选切换）
 *
 * 如需使用 Mock 数据替代真实 API：
 *   1. 将 API_BASE 改为 '/mock'
 *   2. 在 mock/ 目录下创建对应的 JSON 响应文件
 *   3. 或使用 Mock.js / MSW 等 Mock 库拦截请求
 *   当前项目直接对接 Spring Boot 后端真实 API，API_BASE = '/api'
 *
 * ============================================================
 */

// API 基础地址
// 前后端同域部署时使用相对路径 '/api'
// 前后端分离开发时可改为绝对路径，如 'http://localhost:8080/api'
var API_BASE = '/api';

/**
 * Token 管理器
 *
 * 负责 JWT Token 的存储、读取和清除。
 * 使用 localStorage 存储，每次请求时自动读取并注入请求头。
 *
 * -------------------------------------------------------
 * Token 存储方案选择：
 *
 * 方案 A - localStorage（当前使用）：
 *   ✓ 实现简单，不随请求自动发送
 *   ✓ 跨标签页共享
 *   ✗ 存在 XSS 风险（恶意脚本可读取）
 *   适用：教学演示、内部系统
 *
 * 方案 B - httpOnly Cookie：
 *   ✓ 防 XSS（JS 无法读取）
 *   ✗ 需防 CSRF
 *   适用：生产环境
 *
 * 方案 C - SessionStorage：
 *   ✓ 关闭标签页自动清除
 *   ✗ 不跨标签页共享
 *   适用：高安全需求场景
 * -------------------------------------------------------
 */
var TokenManager = {
  /**
   * 获取存储的 JWT Token
   * @returns {string|null} Token 字符串或 null
   */
  get: function () {
    return localStorage.getItem('auth_token');
  },

  /**
   * 保存 JWT Token
   * @param {string} token - JWT Token 字符串
   */
  set: function (token) {
    localStorage.setItem('auth_token', token);
  },

  /**
   * 删除 Token（退出登录或 Token 过期时调用）
   */
  remove: function () {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_info');
  },

  /**
   * 检查是否已登录（Token 是否存在）
   * @returns {boolean}
   */
  has: function () {
    return !!this.get();
  },
};

/**
 * 用户信息管理器
 */
var UserManager = {
  get: function () {
    try {
      return JSON.parse(localStorage.getItem('user_info'));
    } catch (e) {
      return null;
    }
  },

  set: function (user) {
    localStorage.setItem('user_info', JSON.stringify(user));
  },

  remove: function () {
    localStorage.removeItem('user_info');
  },
};

/**
 * 核心请求函数
 *
 * 所有 API 调用都经过此函数，实现统一的：
 * - Token 注入
 * - 请求体序列化
 * - 响应解析
 * - 401 拦截
 * - 异常兜底
 *
 * @param {string} url    - API 路径（如 '/products?page=1'）
 * @param {Object} options - fetch 配置项 { method, body, headers, ... }
 * @returns {Promise<Object>} 统一格式的响应 { code, message, data }
 */
async function request(url, options) {
  // 合并默认配置
  var config = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  // 合并用户传入的 options
  if (options) {
    if (options.method) config.method = options.method;
    if (options.headers) {
      Object.assign(config.headers, options.headers);
    }
    if (options.body) config.body = options.body;
  }

  // ★ 自动注入 JWT Token（如果已登录）
  var token = TokenManager.get();
  if (token) {
    config.headers['Authorization'] = 'Bearer ' + token;
  }

  // 序列化请求体
  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  try {
    // ★ 发起 HTTP 请求（每个分页/筛选操作 = 一次独立请求）
    var response = await fetch(API_BASE + url, config);

    // 解析 JSON 响应
    var data = await response.json();

    // ★ 401 拦截：Token 过期或无效
    if (data.code === 401) {
      TokenManager.remove();
      UserManager.remove();
      // 避免在登录/注册页重复跳转
      var hash = window.location.hash.slice(1);
      if (hash !== '/login' && hash !== '/register') {
        // 保存来源路径，登录后跳回
        sessionStorage.setItem('loginRedirect', window.location.hash);
        window.location.hash = '#/login';
      }
    }

    return data;
  } catch (err) {
    // ★ 网络异常兜底
    console.error('[request] 请求失败:', err.message);
    return {
      code: 0,
      message: '网络请求失败，请检查网络连接',
      data: null,
    };
  }
}

/**
 * API 接口集合
 *
 * 按业务模块组织，每个方法返回 Promise，
 * 前端页面通过 API.xxx.yyy() 调用，无需关心底层 HTTP 细节。
 *
 * 使用示例：
 *   // 分页查询商品（第2页，每页12条，按价格升序）
 *   var res = await API.products.list({
 *     page: 2,
 *     pageSize: 12,
 *     sortBy: 'price',
 *     order: 'asc',
 *     keyword: '手机',
 *     category: 1
 *   });
 *   // res = { code: 200, data: { list: [...], pagination: {...} } }
 *
 *   // 用户登录
 *   var loginRes = await API.auth.login({ username: 'test', password: '123456' });
 *   if (loginRes.code === 200) {
 *     TokenManager.set(loginRes.data.token);
 *   }
 */
var API = {
  // ========== 认证模块 ==========
  auth: {
    register: function (data) {
      return request('/auth/register', { method: 'POST', body: data });
    },
    login: function (data) {
      return request('/auth/login', { method: 'POST', body: data });
    },
    getMe: function () {
      return request('/auth/me');
    },
    updateProfile: function (data) {
      return request('/auth/profile', { method: 'PUT', body: data });
    },
  },

  // ========== 商品模块 ==========
  products: {
    /**
     * 商品列表（分页 + 搜索 + 分类筛选 + 排序）
     *
     * 每次调用发起一次 GET 请求，后端返回当前页数据。
     * 翻页时修改 page 参数重新调用即可。
     *
     * @param {Object} params - 查询参数
     * @param {number} params.page     - 页码（默认1）
     * @param {number} params.pageSize - 每页数量（默认12）
     * @param {string} params.keyword  - 搜索关键词
     * @param {number} params.category - 分类ID
     * @param {string} params.sortBy   - 排序字段
     * @param {string} params.order    - 排序方向
     * @returns {Promise<Object>} 分页响应
     */
    list: function (params) {
      var query = new URLSearchParams(params).toString();
      return request('/products?' + query);
    },
    detail: function (id) {
      return request('/products/' + id);
    },
    categories: function () {
      return request('/products/categories/all');
    },
  },

  // ========== 购物车模块 ==========
  cart: {
    get: function () {
      return request('/cart');
    },
    add: function (productId, quantity) {
      if (!quantity) quantity = 1;
      return request('/cart', {
        method: 'POST',
        body: { productId: productId, quantity: quantity },
      });
    },
    update: function (id, quantity) {
      return request('/cart/' + id, {
        method: 'PUT',
        body: { quantity: quantity },
      });
    },
    remove: function (id) {
      return request('/cart/' + id, { method: 'DELETE' });
    },
    clear: function () {
      return request('/cart', { method: 'DELETE' });
    },
  },

  // ========== 订单模块 ==========
  orders: {
    create: function (data) {
      return request('/orders', { method: 'POST', body: data });
    },
    list: function (params) {
      var query = new URLSearchParams(params).toString();
      return request('/orders?' + query);
    },
    detail: function (id) {
      return request('/orders/' + id);
    },
    cancel: function (id) {
      return request('/orders/' + id + '/cancel', { method: 'PUT' });
    },
    pay: function (id) {
      return request('/orders/' + id + '/pay', { method: 'PUT' });
    },
  },
};

// 暴露到全局作用域
window.TokenManager = TokenManager;
window.UserManager = UserManager;
window.API = API;
window.request = request;
