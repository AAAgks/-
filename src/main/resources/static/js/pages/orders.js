/**
 * 订单列表页
 * 路由: #/orders
 *
 * 功能：
 * - 展示用户所有订单
 * - 按状态筛选（全部/待支付/已支付/已发货/已完成/已取消）
 * - 分页浏览
 * - 点击进入订单详情
 */

// 订单状态映射
const ORDER_STATUS_MAP = {
  pending: { label: '待支付', color: '#f0ad4e' },
  paid: { label: '已支付', color: '#5bc0de' },
  shipped: { label: '已发货', color: '#337ab7' },
  completed: { label: '已完成', color: '#5cb85c' },
  cancelled: { label: '已取消', color: '#999' },
};

async function renderOrders(params, query) {
  const app = document.getElementById('app');

  // 未登录跳转
  if (!TokenManager.has()) {
    app.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <p>😊 请先登录后查看订单</p>
          <a href="#/login" class="btn btn-primary">去登录</a>
        </div>
      </div>`;
    return;
  }

  const state = {
    page: parseInt(query.page) || 1,
    pageSize: 10,
    status: query.status || '',
  };

  showLoading();
  const res = await API.orders.list(state);
  hideLoading();
  const orders = res.code === 200 ? res.data.list : [];
  const pagination = res.code === 200 ? res.data.pagination : { total: 0, page: 1, totalPages: 0 };

  app.innerHTML = `
    <div class="container orders-page">
      <h1 class="page-title">📋 我的订单</h1>

      <!-- 状态筛选标签 -->
      <div class="order-tabs">
        <a href="#/orders" class="order-tab ${state.status === '' ? 'active' : ''}">全部</a>
        ${Object.entries(ORDER_STATUS_MAP).map(([key, val]) => `
          <a href="#/orders?status=${key}" class="order-tab ${state.status === key ? 'active' : ''}">
            ${val.label}
          </a>
        `).join('')}
      </div>

      ${orders.length > 0 ? `
        <div class="order-list">
          ${orders.map(order => renderOrderCard(order)).join('')}
        </div>

        ${pagination.totalPages > 1 ? `
          <div class="pagination">
            ${state.page > 1 ? `<a href="#/orders?status=${state.status}&page=${state.page - 1}" class="page-btn">上一页</a>` : ''}
            <span class="page-info">第 ${pagination.page}/${pagination.totalPages} 页，共 ${pagination.total} 条</span>
            ${state.page < pagination.totalPages ? `<a href="#/orders?status=${state.status}&page=${state.page + 1}" class="page-btn">下一页</a>` : ''}
          </div>
        ` : ''}
      ` : `
        <div class="empty-state">
          <p>📭 暂无${state.status ? ORDER_STATUS_MAP[state.status]?.label : ''}订单</p>
          <a href="#/products" class="btn btn-primary">去购物</a>
        </div>
      `}
    </div>
  `;
}

/**
 * 渲染单个订单卡片
 */
function renderOrderCard(order) {
  const statusInfo = ORDER_STATUS_MAP[order.status] || { label: order.status, color: '#999' };
  const itemCount = order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;

  return `
    <div class="order-card" onclick="window.location.hash='#/orders/${order.id}'">
      <div class="order-card-header">
        <span class="order-no">订单号：${order.order_no}</span>
        <span class="order-status" style="color: ${statusInfo.color}">${statusInfo.label}</span>
      </div>

      <div class="order-card-body">
        <div class="order-items-preview">
          ${order.items?.slice(0, 3).map(item => `
            <span class="order-item-name">${escapeHtml(item.product_name)} ×${item.quantity}</span>
          `).join('')}
          ${order.items?.length > 3 ? `<span class="order-more">等 ${order.items.length} 件商品</span>` : ''}
        </div>
        <div class="order-card-info">
          <span>共 ${itemCount} 件</span>
        </div>
      </div>

      <div class="order-card-footer">
        <span class="order-time">${order.created_at}</span>
        <span class="order-total">合计：<strong>¥${order.total_amount.toFixed(2)}</strong></span>
      </div>

      ${order.status === 'pending' ? `
        <div class="order-card-actions" onclick="event.stopPropagation()">
          <button class="btn btn-sm btn-primary" onclick="event.stopPropagation(); window.location.hash='#/orders/${order.id}'">
            去支付
          </button>
          <button class="btn btn-sm btn-outline" onclick="event.stopPropagation(); cancelOrder(${order.id})">
            取消订单
          </button>
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * 取消订单
 */
async function cancelOrder(orderId) {
  if (!confirm('确定要取消此订单吗？')) return;

  const res = await API.orders.cancel(orderId);
  if (res.code === 200) {
    Toast.success('订单已取消');
    // 触发路由重新渲染当前页面
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    Toast.error(res.message);
  }
}

// 注册路由
router.add('/orders', renderOrders);

window.cancelOrder = cancelOrder;
