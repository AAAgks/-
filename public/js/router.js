/**
 * SPA 前端路由模块
 *
 * 基于 Hash 的单页应用路由：
 * - 监听 hashchange 事件
 * - 解析 URL hash 为路由路径和参数
 * - 调用对应的页面渲染函数
 * - 支持路由参数传递（如 /products/123）
 *
 * 路由表：
 *   #/                  → 首页
 *   #/login             → 登录页
 *   #/register          → 注册页
 *   #/products          → 商品列表
 *   #/products/:id      → 商品详情
 *   #/cart              → 购物车
 *   #/orders            → 订单列表
 *   #/orders/:id        → 订单详情
 */

class Router {
  constructor() {
    this.routes = [];
    this.currentPage = null;

    // 监听浏览器 hash 变化
    window.addEventListener('hashchange', () => this.handleRoute());
    // 页面首次加载时也处理一次
    window.addEventListener('DOMContentLoaded', () => this.handleRoute());
  }

  /**
   * 注册路由
   * @param {string} pattern - 路由模式（支持 :param 参数）
   * @param {Function} handler - 页面渲染函数
   */
  add(pattern, handler) {
    // 将路由模式转为正则表达式
    const paramNames = [];
    const regexStr = pattern.replace(/:([^/]+)/g, (_, name) => {
      paramNames.push(name);
      return '([^/]+)';
    });
    this.routes.push({
      pattern,
      regex: new RegExp(`^${regexStr}$`),
      paramNames,
      handler,
    });
  }

  /**
   * 处理当前路由
   */
  async handleRoute() {
    const hash = window.location.hash.slice(1) || '/';
    const path = hash.split('?')[0]; // 分离路径和查询参数

    // 查找匹配的路由
    for (const route of this.routes) {
      const match = path.match(route.regex);
      if (match) {
        // 提取路由参数
        const params = {};
        route.paramNames.forEach((name, index) => {
          params[name] = match[index + 1];
        });

        // 提取查询参数
        const queryParams = {};
        const queryString = hash.split('?')[1];
        if (queryString) {
          new URLSearchParams(queryString).forEach((value, key) => {
            queryParams[key] = value;
          });
        }

        // 隐藏移动端菜单
        const navLinks = document.getElementById('navLinks');
        if (navLinks) navLinks.classList.remove('active');

        // 调用页面渲染函数
        this.currentPage = path;
        await route.handler(params, queryParams);
        return;
      }
    }

    // 未匹配任何路由，显示 404
    this.show404();
  }

  /**
   * 显示 404 页面
   */
  show404() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="page-404">
        <h1>404</h1>
        <p>页面不存在</p>
        <a href="#/" class="btn btn-primary">返回首页</a>
      </div>
    `;
  }
}

// 创建路由实例
const router = new Router();
window.router = router;
