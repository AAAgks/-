/**
 * 商品列表页
 * 路由: #/products
 *
 * 功能：
 * - 商品列表展示（分页）
 * - 关键词搜索
 * - 分类筛选
 * - 价格/销量排序
 * - 添加到购物车（需登录）
 */

async function renderProducts(params, query) {
  const app = document.getElementById('app');

  // 读取 URL 查询参数作为初始状态
  const state = {
    keyword: query.keyword || '',
    category: query.category || '',
    sortBy: query.sortBy || 'id',
    order: query.order || 'desc',
    page: parseInt(query.page) || 1,
    pageSize: 12,
  };

  // 加载分类列表和商品列表
  showLoading();
  const catRes = await API.products.categories();
  const categories = catRes.code === 200 ? catRes.data.categories : [];

  const res = await API.products.list(state);
  hideLoading();
  const products = res.code === 200 ? res.data.list : [];
  const pagination = res.code === 200 ? res.data.pagination : { total: 0, page: 1, totalPages: 0 };

  // 渲染页面
  app.innerHTML = `
    <div class="container products-page">
      <!-- 搜索和筛选栏 -->
      <div class="products-toolbar">
        <div class="toolbar-search">
          <input
            type="text"
            id="productSearch"
            placeholder="🔍 搜索商品..."
            value="${escapeHtml(state.keyword)}"
          />
          <button onclick="applyFilters()" class="btn btn-primary">搜索</button>
        </div>

        <div class="toolbar-filters">
          <select id="categoryFilter" onchange="applyFilters()">
            <option value="">全部分类</option>
            ${categories.map(cat => `
              <option value="${cat.id}" ${state.category == cat.id ? 'selected' : ''}>
                ${cat.name}
              </option>
            `).join('')}
          </select>

          <select id="sortFilter" onchange="applyFilters()">
            <option value="id-desc" ${state.sortBy === 'id' && state.order === 'desc' ? 'selected' : ''}>
              默认排序
            </option>
            <option value="price-asc" ${state.sortBy === 'price' && state.order === 'asc' ? 'selected' : ''}>
              价格从低到高
            </option>
            <option value="price-desc" ${state.sortBy === 'price' && state.order === 'desc' ? 'selected' : ''}>
              价格从高到低
            </option>
            <option value="sales-desc" ${state.sortBy === 'sales' && state.order === 'desc' ? 'selected' : ''}>
              销量优先
            </option>
            <option value="created_at-desc" ${state.sortBy === 'created_at' && state.order === 'desc' ? 'selected' : ''}>
              最新上架
            </option>
          </select>
        </div>
      </div>

      <!-- 搜索结果摘要 -->
      <div class="products-summary">
        共找到 <strong>${pagination.total}</strong> 件商品
        ${state.keyword ? `，关键词"<em>${escapeHtml(state.keyword)}</em>"` : ''}
      </div>

      <!-- 商品列表 -->
      ${products.length > 0 ? `
        <div class="product-grid">
          ${products.map(p => renderProductCard(p)).join('')}
        </div>

        <!-- 分页 -->
        ${pagination.totalPages > 1 ? renderPagination(pagination, state) : ''}
      ` : `
        <div class="empty-state">
          <p>😔 暂无符合条件的商品</p>
          <a href="#/products" class="btn btn-primary">查看全部商品</a>
        </div>
      `}
    </div>
  `;

  // 搜索框回车事件
  document.getElementById('productSearch')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyFilters();
  });
}

/**
 * 应用筛选条件
 * 收集当前筛选状态，拼接 URL 参数后导航
 */
function applyFilters() {
  const keyword = document.getElementById('productSearch')?.value?.trim() || '';
  const category = document.getElementById('categoryFilter')?.value || '';
  const sortValue = (document.getElementById('sortFilter')?.value || 'id-desc').split('-');
  const sortBy = sortValue[0];
  const order = sortValue[1] || 'desc';

  const params = new URLSearchParams();
  if (keyword) params.set('keyword', keyword);
  if (category) params.set('category', category);
  params.set('sortBy', sortBy);
  params.set('order', order);
  params.set('page', '1');

  window.location.hash = `#/products?${params.toString()}`;
}

/**
 * 渲染分页控件
 */
function renderPagination(pagination, state) {
  const { page, totalPages } = pagination;
  let html = '<div class="pagination">';

  // 上一页
  html += `<a href="${buildPageUrl(state, page - 1)}" class="page-btn ${page <= 1 ? 'disabled' : ''}">上一页</a>`;

  // 页码
  for (let i = 1; i <= totalPages; i++) {
    if (
      i === 1 ||
      i === totalPages ||
      (i >= page - 2 && i <= page + 2)
    ) {
      html += `<a href="${buildPageUrl(state, i)}" class="page-btn ${i === page ? 'active' : ''}">${i}</a>`;
    } else if (i === page - 3 || i === page + 3) {
      html += '<span class="page-dots">...</span>';
    }
  }

  // 下一页
  html += `<a href="${buildPageUrl(state, page + 1)}" class="page-btn ${page >= totalPages ? 'disabled' : ''}">下一页</a>`;

  html += `<span class="page-info">第 ${page}/${totalPages} 页，共 ${pagination.total} 件</span>`;
  html += '</div>';
  return html;
}

/**
 * 构建分页 URL
 */
function buildPageUrl(state, page) {
  const params = new URLSearchParams();
  if (state.keyword) params.set('keyword', state.keyword);
  if (state.category) params.set('category', state.category);
  params.set('sortBy', state.sortBy);
  params.set('order', state.order);
  params.set('page', String(page));
  return `#/products?${params.toString()}`;
}

// 注册路由
router.add('/products', renderProducts);

window.applyFilters = applyFilters;
