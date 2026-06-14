/**
 * 登录页
 * 路由: #/login
 *
 * 功能：
 * - 用户名密码登录
 * - 登录成功后保存 Token 和用户信息
 * - 自动跳转到上一页或首页
 * - 提供注册页链接
 */

async function renderLogin() {
  const app = document.getElementById('app');

  // 已登录则跳转首页
  if (TokenManager.has()) {
    window.location.hash = '#/';
    return;
  }

  app.innerHTML = `
    <div class="auth-page">
      <div class="auth-card">
        <h1 class="auth-title">👤 用户登录</h1>
        <p class="auth-subtitle">欢迎回来，请登录您的账号</p>

        <form id="loginForm" class="auth-form">
          <div class="form-group">
            <label for="username">用户名</label>
            <input
              type="text"
              id="username"
              placeholder="请输入用户名"
              autocomplete="username"
              required
            />
          </div>

          <div class="form-group">
            <label for="password">密码</label>
            <input
              type="password"
              id="password"
              placeholder="请输入密码"
              autocomplete="current-password"
              required
            />
          </div>

          <button type="submit" class="btn btn-primary btn-block" id="loginBtn">
            登 录
          </button>
        </form>

        <p class="auth-footer">
          还没有账号？<a href="#/register">立即注册 →</a>
        </p>

        <div class="auth-hint">
          <p>💡 测试账号：testuser / 123456</p>
        </div>
      </div>
    </div>
  `;

  // 绑定登录表单提交事件
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const btn = document.getElementById('loginBtn');

    if (!username || !password) {
      Toast.warning('请填写用户名和密码');
      return;
    }

    // 显示加载状态
    btn.disabled = true;
    btn.textContent = '登录中...';

    try {
      const res = await API.auth.login({ username, password });

      if (res.code === 200) {
        // 保存 Token 和用户信息
        TokenManager.set(res.data.token);
        UserManager.set(res.data.user);

        Toast.success('登录成功！欢迎回来');

        // 重新渲染导航栏（显示用户信息和购物车入口）
        renderNavbar();

        // 跳转到来源页面或首页
        setTimeout(() => {
          const redirect = sessionStorage.getItem('loginRedirect');
          sessionStorage.removeItem('loginRedirect');
          window.location.hash = redirect || '#/';
        }, 500);
      } else {
        Toast.error(res.message || '登录失败');
      }
    } catch (err) {
      Toast.error('网络错误，请稍后重试');
    } finally {
      btn.disabled = false;
      btn.textContent = '登 录';
    }
  });
}

// 注册路由
router.add('/login', renderLogin);
