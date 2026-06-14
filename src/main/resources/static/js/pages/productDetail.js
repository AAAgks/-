/**
 * 商品详情页
 * 路由: #/products/:id
 *
 * 功能：
 * - 展示商品详细信息
 * - 数量选择器
 * - 添加到购物车（需登录）
 * - 立即购买（需登录）
 */

async function renderProductDetail(params) {
  const app = document.getElementById('app');
  const productId = params.id;

  const res = await API.products.detail(productId);

  if (res.code !== 200) {
    app.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <p>😔 商品不存在或已下架</p>
          <a href="#/products" class="btn btn-primary">返回商品列表</a>
        </div>
      </div>`;
    return;
  }

  const product = res.data.product;

  app.innerHTML = `
    <div class="container product-detail-page">
      <div class="breadcrumb">
        <a href="#/">首页</a> / <a href="#/products">商品列表</a> / <span>${escapeHtml(product.name)}</span>
      </div>

      <div class="product-detail">
        <div class="product-detail-image">
          ${product.image || '📦'}
        </div>

        <div class="product-detail-info">
          <h1 class="product-detail-name">${escapeHtml(product.name)}</h1>
          <p class="product-detail-category">
            分类：${escapeHtml(product.category_name || '未分类')}
          </p>

          <div class="product-detail-price">
            <span class="price-current">¥${product.price.toFixed(2)}</span>
          </div>

          <div class="product-detail-meta">
            <span>📦 库存：${product.stock} 件</span>
            <span>📈 已售：${product.sales || 0} 件</span>
          </div>

          <div class="product-detail-desc">
            <h3>商品描述</h3>
            <p>${escapeHtml(product.description)}</p>
          </div>

          ${product.stock > 0 ? `
            <div class="product-detail-actions">
              <div class="quantity-control">
                <button onclick="changeQuantity(-1)">−</button>
                <input type="number" id="buyQuantity" value="1" min="1" max="${product.stock}" readonly />
                <button onclick="changeQuantity(1)">+</button>
              </div>

              <button class="btn btn-primary" onclick="addToCartFromDetail(${product.id})">
                🛒 加入购物车
              </button>
              <button class="btn btn-success" onclick="buyNow(${product.id})">
                ⚡ 立即下单
              </button>
            </div>
          ` : `
            <div class="product-detail-actions">
              <p class="out-of-stock">该商品暂时缺货</p>
            </div>
          `}
        </div>
      </div>
    </div>
  `;
}

/**
 * 修改购买数量
 */
function changeQuantity(delta) {
  const input = document.getElementById('buyQuantity');
  let value = parseInt(input.value) + delta;
  const max = parseInt(input.max);
  if (value < 1) value = 1;
  if (value > max) value = max;
  input.value = value;
}

/**
 * 从详情页添加到购物车
 */
async function addToCartFromDetail(productId) {
  if (!TokenManager.has()) {
    Toast.warning('请先登录');
    sessionStorage.setItem('loginRedirect', '#' + window.location.hash.slice(1));
    window.location.hash = '#/login';
    return;
  }

  const quantity = parseInt(document.getElementById('buyQuantity').value);

  const res = await API.cart.add(productId, quantity);
  if (res.code === 200) {
    Toast.success('已添加到购物车 🛒');
    updateCartBadge();
  } else {
    Toast.error(res.message);
  }
}

/**
 * 立即下单 - 添加商品到购物车后直接跳转购物车结算
 */
async function buyNow(productId) {
  if (!TokenManager.has()) {
    Toast.warning('请先登录后下单');
    sessionStorage.setItem('loginRedirect', '#' + window.location.hash.slice(1));
    window.location.hash = '#/login';
    return;
  }

  const quantity = parseInt(document.getElementById('buyQuantity').value);

  // 先添加到购物车
  showLoading();
  const addRes = await API.cart.add(productId, quantity);
  hideLoading();

  if (addRes.code !== 200) {
    Toast.error(addRes.message || '添加失败');
    return;
  }

  Toast.success('已添加，即将跳转下单');
  updateCartBadge();
  // 跳转到购物车页面进行结算
  setTimeout(() => {
    window.location.hash = '#/cart';
  }, 500);
}

// 注册路由
router.add('/products/:id', renderProductDetail);

window.changeQuantity = changeQuantity;
window.addToCartFromDetail = addToCartFromDetail;
window.buyNow = buyNow;
