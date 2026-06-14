/**
 * 首页
 * 路由: #/
 *
 * 展示：
 * - 搜索横幅（Hero Banner）
 * - 热门商品推荐（按销量排序前4件）
 * - 分类快捷入口
 */

async function renderHome(params, query) {
  const app = document.getElementById('app');

  // 先加载热门商品
  const res = await API.products.list({ sortBy: 'sales', order: 'desc', pageSize: 4 });
  const hotProducts = res.code === 200 ? res.data.list : [];

  // 加载分类
  const catRes = await API.products.categories();
  const categories = catRes.code === 200 ? catRes.data.categories : [];

  app.innerHTML = `
    <!-- Hero Banner -->
    <section class="hero">
      <div class="hero-content">
        <h1>品质生活，从这里开始</h1>
        <p>精选好物，尽在优选商城</p>
        <div class="hero-search">
          <input type="text" id="heroSearchInput" placeholder="🔍 搜索你想要的商品..." />
          <button onclick="handleHeroSearch()" class="btn btn-primary">搜索</button>
        </div>
      </div>
    </section>

    <!-- 分类入口 -->
    <section class="section">
      <div class="container">
        <h2 class="section-title">商品分类</h2>
        <div class="category-grid">
          ${categories.map(cat => `
            <a href="#/products?category=${cat.id}" class="category-card">
              <span class="category-name">${cat.name}</span>
              <span class="category-desc">${cat.description}</span>
            </a>
          `).join('')}
        </div>
      </div>
    </section>

    <!-- 热门商品 -->
    <section class="section section-bg">
      <div class="container">
        <div class="section-header">
          <h2 class="section-title">🔥 热销推荐</h2>
          <a href="#/products?sortBy=sales&order=desc" class="section-more">查看更多 →</a>
        </div>
        <div class="product-grid">
          ${hotProducts.map(product => renderProductCard(product)).join('')}
        </div>
      </div>
    </section>
  `;

  // 绑定搜索回车事件
  const searchInput = document.getElementById('heroSearchInput');
  if (searchInput) {
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleHeroSearch();
    });
  }
}

/**
 * 渲染商品卡片 HTML
 */
function renderProductCard(product) {
  return `
    <div class="product-card" onclick="window.location.hash='#/products/${product.id}'">
      <div class="product-image">${product.image || '📦'}</div>
      <div class="product-info">
        <h3 class="product-name">${escapeHtml(product.name)}</h3>
        <p class="product-desc">${escapeHtml(product.description).substring(0, 40)}...</p>
        <div class="product-footer">
          <span class="product-price">¥${product.price.toFixed(2)}</span>
          <span class="product-sales">已售 ${product.sales || 0}</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * 处理首页搜索
 */
function handleHeroSearch() {
  const input = document.getElementById('heroSearchInput');
  const keyword = input.value.trim();
  if (keyword) {
    window.location.hash = `#/products?keyword=${encodeURIComponent(keyword)}`;
  } else {
    window.location.hash = '#/products';
  }
}

/**
 * HTML 转义（防 XSS）
 */
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 注册路由
router.add('/', renderHome);

// 暴露到全局
window.renderProductCard = renderProductCard;
window.escapeHtml = escapeHtml;
window.handleHeroSearch = handleHeroSearch;
