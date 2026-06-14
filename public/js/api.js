/**
 * API 客户端模块
 *
 * 封装所有后端 API 调用，统一管理：
 * - Token 的存储与注入
 * - 请求/响应的拦截处理
 * - 错误统一处理
 *
 * 前端通过此模块与后端进行所有数据交互。
 * 每次请求自动从 localStorage 读取 Token 并注入 Authorization 头。
 */

// API 基础地址（开发环境与前端同域，生产可配置为独立域名）
const API_BASE = '/api';

/**
 * Token 管理
 */
const TokenManager = {
  // 从 localStorage 获取 Token
  get() {
    return localStorage.getItem('auth_token');
  },

  // 保存 Token 到 localStorage
  set(token) {
    localStorage.setItem('auth_token', token);
  },

  // 删除 Token
  remove() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_info');
  },

  // 是否有 Token
  has() {
    return !!this.get();
  },
};

/**
 * 用户信息管理
 */
const UserManager = {
  get() {
    try {
      return JSON.parse(localStorage.getItem('user_info'));
    } catch {
      return null;
    }
  },

  set(user) {
    localStorage.setItem('user_info', JSON.stringify(user));
  },

  remove() {
    localStorage.removeItem('user_info');
  },
};

/**
 * 统一请求封装
 * @param {string} url - API 路径
 * @param {Object} options - fetch 配置项
 * @returns {Promise<Object>} 响应数据
 */
async function request(url, options = {}) {
  const config = {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  };

  // 自动注入 Authorization Token
  const token = TokenManager.get();
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }

  // 如果有 body 且是对象，序列化为 JSON
  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(`${API_BASE}${url}`, config);
    const data = await response.json();

    // 如果返回 401，清除过期 Token
    if (data.code === 401) {
      TokenManager.remove();
      UserManager.remove();
      // 如果当前不在登录/注册页，跳转到登录页
      if (!['/login', '/register'].includes(window.location.hash.slice(1))) {
        window.location.hash = '#/login';
      }
    }

    return data;
  } catch (err) {
    console.error('[API] 请求失败:', err.message);
    return {
      code: 0,
      message: '网络请求失败，请检查网络连接',
      data: null,
    };
  }
}

/**
 * API 接口集合
 * 按模块组织，每个方法返回 Promise
 */
const API = {
  // ========== 认证模块 ==========
  auth: {
    /** 用户注册 */
    register(data) {
      return request('/auth/register', { method: 'POST', body: data });
    },
    /** 用户登录 */
    login(data) {
      return request('/auth/login', { method: 'POST', body: data });
    },
    /** 获取当前用户信息 */
    getMe() {
      return request('/auth/me');
    },
    /** 更新用户信息 */
    updateProfile(data) {
      return request('/auth/profile', { method: 'PUT', body: data });
    },
  },

  // ========== 商品模块 ==========
  products: {
    /** 获取商品列表（分页+搜索+分类+排序） */
    list(params = {}) {
      const query = new URLSearchParams(params).toString();
      return request(`/products?${query}`);
    },
    /** 获取商品详情 */
    detail(id) {
      return request(`/products/${id}`);
    },
    /** 获取所有分类 */
    categories() {
      return request('/products/categories/all');
    },
  },

  // ========== 购物车模块 ==========
  cart: {
    /** 获取购物车 */
    get() {
      return request('/cart');
    },
    /** 添加到购物车 */
    add(productId, quantity = 1) {
      return request('/cart', { method: 'POST', body: { productId, quantity } });
    },
    /** 更新商品数量 */
    update(id, quantity) {
      return request(`/cart/${id}`, { method: 'PUT', body: { quantity } });
    },
    /** 删除商品 */
    remove(id) {
      return request(`/cart/${id}`, { method: 'DELETE' });
    },
    /** 清空购物车 */
    clear() {
      return request('/cart', { method: 'DELETE' });
    },
  },

  // ========== 订单模块 ==========
  orders: {
    /** 创建订单 */
    create(data) {
      return request('/orders', { method: 'POST', body: data });
    },
    /** 获取订单列表 */
    list(params = {}) {
      const query = new URLSearchParams(params).toString();
      return request(`/orders?${query}`);
    },
    /** 获取订单详情 */
    detail(id) {
      return request(`/orders/${id}`);
    },
    /** 取消订单 */
    cancel(id) {
      return request(`/orders/${id}/cancel`, { method: 'PUT' });
    },
  },
};

// 暴露到全局作用域（模块化加载方案）
window.TokenManager = TokenManager;
window.UserManager = UserManager;
window.API = API;
window.request = request;
