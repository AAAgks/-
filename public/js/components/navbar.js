/**
 * 导航栏组件
 *
 * 根据登录状态动态渲染导航菜单：
 * - 未登录：显示首页、商品、登录、注册
 * - 已登录：显示首页、商品、购物车(含数量徽标)、订单、用户名、退出
 * - 购物车徽标实时更新
 */

function renderNavbar() {
  const navbar = document.getElementById('navbar');
  const isLoggedIn = TokenManager.has();
  const user = UserManager.get();

  navbar.innerHTML = `
    <div class="nav-container">
      <a href="#/" class="nav-brand">🎁 优选商城</a>

      <button class="nav-toggle" onclick="document.getElementById('navLinks').classList.toggle('active')">
        <span></span><span></span><span></span>
      </button>

      <div class="nav-links" id="navLinks">
        <a href="#/" class="nav-link">首页</a>
        <a href="#/products" class="nav-link">商品</a>

        ${isLoggedIn ? `
          <a href="#/cart" class="nav-link nav-cart-link">
            购物车
            <span class="cart-badge" id="cartBadge" style="display:none">0</span>
          </a>
          <a href="#/orders" class="nav-link">我的订单</a>
          <span class="nav-user">👤 ${user?.username || ''}</span>
          <a href="#" class="nav-link nav-logout" onclick="handleLogout()">退出</a>
        ` : `
          <a href="#/login" class="nav-link">登录</a>
          <a href="#/register" class="nav-link nav-link-register">注册</a>
        `}
      </div>
    </div>
  `;

  // 登录状态下加载购物车数量
  if (isLoggedIn) {
    updateCartBadge();
  }
}

/**
 * 更新购物车徽标数量
 */
async function updateCartBadge() {
  const badge = document.getElementById('cartBadge');
  if (!badge) return;

  try {
    const res = await API.cart.get();
    if (res.code === 200 && res.data.totalCount > 0) {
      badge.textContent = res.data.totalCount > 99 ? '99+' : res.data.totalCount;
      badge.style.display = 'inline-flex';
    } else {
      badge.style.display = 'none';
    }
  } catch {
    badge.style.display = 'none';
  }
}

/**
 * 退出登录
 */
function handleLogout() {
  TokenManager.remove();
  UserManager.remove();
  Toast.success('已退出登录');
  window.location.hash = '#/';
  renderNavbar();
}

window.renderNavbar = renderNavbar;
window.updateCartBadge = updateCartBadge;
window.handleLogout = handleLogout;
