/**
 * 购物车页
 * 路由: #/cart
 *
 * 功能：
 * - 展示购物车商品列表
 * - 修改商品数量
 * - 删除商品
 * - 计算总金额
 * - 提交订单
 */

async function renderCart() {
  const app = document.getElementById('app');

  // 未登录跳转
  if (!TokenManager.has()) {
    app.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <p>😊 请先登录后查看购物车</p>
          <a href="#/login" class="btn btn-primary">去登录</a>
        </div>
      </div>`;
    return;
  }

  // 加载购物车数据
  showLoading();
  const res = await API.cart.get();
  hideLoading();

  if (res.code !== 200) {
    app.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <p>😔 加载购物车失败</p>
          <p class="text-muted">${res.message}</p>
        </div>
      </div>`;
    return;
  }

  const { items, totalAmount, totalCount } = res.data;

  if (items.length === 0) {
    app.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <p>🛒 购物车是空的</p>
          <a href="#/products" class="btn btn-primary">去逛逛</a>
        </div>
      </div>`;
    return;
  }

  app.innerHTML = `
    <div class="container cart-page">
      <h1 class="page-title">🛒 我的购物车 <span class="cart-count">(${totalCount} 件)</span></h1>

      <div class="cart-layout">
        <!-- 购物车列表 -->
        <div class="cart-items">
          ${items.map(item => `
            <div class="cart-item" id="cartItem${item.id}">
              <div class="cart-item-image" onclick="window.location.hash='#/products/${item.product_id}'">
                ${item.image || '📦'}
              </div>
              <div class="cart-item-info">
                <h3 class="cart-item-name" onclick="window.location.hash='#/products/${item.product_id}'">
                  ${escapeHtml(item.product_name)}
                </h3>
                <p class="cart-item-price">¥${item.price.toFixed(2)}</p>
              </div>
              <div class="cart-item-quantity">
                <button onclick="cartChangeQuantity(${item.id}, ${item.quantity - 1})" ${item.quantity <= 1 ? 'disabled' : ''}>−</button>
                <span>${item.quantity}</span>
                <button onclick="cartChangeQuantity(${item.id}, ${item.quantity + 1})" ${item.quantity >= item.stock ? 'disabled' : ''}>+</button>
              </div>
              <div class="cart-item-subtotal">
                ¥${item.subtotal.toFixed(2)}
              </div>
              <button class="cart-item-remove" onclick="cartRemoveItem(${item.id})" title="删除">
                ✕
              </button>
            </div>
          `).join('')}
        </div>

        <!-- 订单结算栏 -->
        <div class="cart-summary">
          <h3>订单摘要</h3>
          <div class="summary-row">
            <span>商品总数</span>
            <span>${totalCount} 件</span>
          </div>
          <div class="summary-row">
            <span>商品金额</span>
            <span>¥${totalAmount.toFixed(2)}</span>
          </div>
          <div class="summary-row">
            <span>运费</span>
            <span class="free-shipping">免运费</span>
          </div>
          <div class="summary-total">
            <span>合计</span>
            <span class="total-price">¥${totalAmount.toFixed(2)}</span>
          </div>

          <div class="form-group">
            <label for="orderAddress">收货地址</label>
            <input type="text" id="orderAddress" placeholder="请输入收货地址" value="${UserManager.get()?.address || ''}" />
          </div>
          <div class="form-group">
            <label for="orderRemark">备注</label>
            <textarea id="orderRemark" placeholder="选填" rows="2"></textarea>
          </div>

          <button id="btnSubmitOrder" class="btn btn-primary btn-block btn-lg" onclick="handleCreateOrder()">
            💳 提交订单
          </button>
        </div>
      </div>
    </div>
  `;

  updateCartBadge();
}

/**
 * 修改购物车商品数量
 */
async function cartChangeQuantity(cartItemId, newQuantity) {
  if (newQuantity < 1) return;

  const res = await API.cart.update(cartItemId, newQuantity);
  if (res.code === 200) {
    // 重新渲染购物车
    await renderCart();
  } else {
    Toast.error(res.message);
  }
}

/**
 * 删除购物车商品
 */
async function cartRemoveItem(cartItemId) {
  if (!confirm('确定要删除该商品吗？')) return;

  const res = await API.cart.remove(cartItemId);
  if (res.code === 200) {
    Toast.success('已移除');
    await renderCart();
    updateCartBadge();
  } else {
    Toast.error(res.message);
  }
}

/**
 * 提交订单
 * 收集收货地址和备注，调用 API 创建订单
 */
async function handleCreateOrder() {
  const address = document.getElementById('orderAddress')?.value?.trim();
  const remark = document.getElementById('orderRemark')?.value?.trim();

  if (!address) {
    Toast.warning('请填写收货地址');
    return;
  }

  // 防重复提交：禁用按钮
  const btn = document.getElementById('btnSubmitOrder');
  if (!btn) return;
  const originalText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '⏳ 提交中...';
  btn.style.opacity = '0.7';

  try {
    showLoading();
    const res = await API.orders.create({ address, remark });
    hideLoading();

    if (res.code === 200) {
      Toast.success('🎉 订单创建成功！');
      updateCartBadge();
      // 跳转到订单详情
      setTimeout(() => {
        window.location.hash = `#/orders/${res.data.order.id}`;
      }, 800);
    } else {
      Toast.error(res.message || '创建订单失败');
      // 恢复按钮
      btn.disabled = false;
      btn.innerHTML = originalText;
      btn.style.opacity = '1';
    }
  } catch (err) {
    hideLoading();
    btn.disabled = false;
    btn.innerHTML = originalText;
    btn.style.opacity = '1';
    Toast.error('网络错误，请稍后重试');
  }
}

// 注册路由
router.add('/cart', renderCart);

window.cartChangeQuantity = cartChangeQuantity;
window.cartRemoveItem = cartRemoveItem;
window.handleCreateOrder = handleCreateOrder;
