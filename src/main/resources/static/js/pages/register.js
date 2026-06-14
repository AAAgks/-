/**
 * 注册页
 * 路由: #/register
 *
 * 功能：
 * - 用户名、密码、确认密码注册
 * - 注册成功后自动登录
 * - 提供登录页链接
 */

async function renderRegister() {
  const app = document.getElementById('app');

  // 已登录则跳转首页
  if (TokenManager.has()) {
    window.location.hash = '#/';
    return;
  }

  app.innerHTML = `
    <div class="auth-page">
      <div class="auth-card">
        <h1 class="auth-title">📝 用户注册</h1>
        <p class="auth-subtitle">创建账号，开启品质购物之旅</p>

        <form id="registerForm" class="auth-form">
          <div class="form-group">
            <label for="username">用户名 <span class="required">*</span></label>
            <input
              type="text"
              id="username"
              placeholder="3-20位字符"
              minlength="3"
              maxlength="20"
              autocomplete="username"
              required
            />
            <span class="form-hint">用户名长度 3-20 个字符</span>
          </div>

          <div class="form-group">
            <label for="password">密码 <span class="required">*</span></label>
            <input
              type="password"
              id="password"
              placeholder="至少6位"
              minlength="6"
              autocomplete="new-password"
              required
            />
            <span class="form-hint">密码长度至少 6 位</span>
          </div>

          <div class="form-group">
            <label for="confirmPassword">确认密码 <span class="required">*</span></label>
            <input
              type="password"
              id="confirmPassword"
              placeholder="请再次输入密码"
              autocomplete="new-password"
              required
            />
          </div>

          <div class="form-group">
            <label for="email">邮箱</label>
            <input type="email" id="email" placeholder="选填" />
          </div>

          <div class="form-group">
            <label for="phone">手机号</label>
            <input type="tel" id="phone" placeholder="选填" />
          </div>

          <button type="submit" class="btn btn-primary btn-block" id="registerBtn">
            注 册
          </button>
        </form>

        <p class="auth-footer">
          已有账号？<a href="#/login">立即登录 →</a>
        </p>
      </div>
    </div>
  `;

  // 绑定注册表单提交
  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const email = document.getElementById('email').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const btn = document.getElementById('registerBtn');

    // 前端校验
    if (username.length < 3 || username.length > 20) {
      Toast.warning('用户名长度应为 3-20 个字符');
      return;
    }
    if (password.length < 6) {
      Toast.warning('密码长度至少 6 位');
      return;
    }
    if (password !== confirmPassword) {
      Toast.warning('两次输入的密码不一致');
      return;
    }

    btn.disabled = true;
    btn.textContent = '注册中...';

    try {
      const res = await API.auth.register({ username, password, email, phone });

      if (res.code === 200) {
        Toast.success('注册成功！正在为您自动登录...');

        // 自动登录
        const loginRes = await API.auth.login({ username, password });
        if (loginRes.code === 200) {
          TokenManager.set(loginRes.data.token);
          UserManager.set(loginRes.data.user);
          renderNavbar();
          setTimeout(() => {
            const redirect = sessionStorage.getItem('loginRedirect');
            sessionStorage.removeItem('loginRedirect');
            window.location.hash = redirect || '#/';
          }, 500);
        }
      } else {
        Toast.error(res.message || '注册失败');
      }
    } catch (err) {
      Toast.error('网络错误，请稍后重试');
    } finally {
      btn.disabled = false;
      btn.textContent = '注 册';
    }
  });
}

// 注册路由
router.add('/register', renderRegister);
