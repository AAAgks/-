/**
 * 应用入口
 *
 * 初始化流程：
 * 1. 渲染导航栏
 * 2. 触发路由处理（加载当前 hash 对应的页面）
 * 3. 如果已登录，更新购物车徽标
 */

(function init() {
  // 渲染导航栏
  renderNavbar();

  // 路由已在各页面模块中注册，router.js 中的 DOMContentLoaded
  // 监听器会自动触发第一次路由处理。但如果 DOM 已经加载完成
  // （脚本放在 body 末尾时可能已触发），需要手动触发一次
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    // 手动触发的路由处理
    setTimeout(() => {
      const hash = window.location.hash.slice(1) || '/';
      // 如果还没处理过路由，手动触发
      if (!router.currentPage) {
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      }
    }, 0);
  }

  // 全局加载中状态控制
  window.showLoading = function () {
    var el = document.getElementById('loading-overlay');
    if (el) el.classList.remove('hidden');
  };
  window.hideLoading = function () {
    var el = document.getElementById('loading-overlay');
    if (el) el.classList.add('hidden');
  };

  // 全局错误捕获
  window.addEventListener('error', (e) => {
    console.error('[App] 全局错误:', e.message);
  });

  // 未处理的 Promise 拒绝
  window.addEventListener('unhandledrejection', (e) => {
    console.error('[App] 未处理的 Promise 拒绝:', e.reason);
    hideLoading();
  });

  console.log('🎁 优选商城前端已初始化');
})();
