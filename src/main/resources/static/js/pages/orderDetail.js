/**
 * 订单详情页
 * 路由: #/orders/:id
 *
 * 功能：
 * - 展示订单完整信息
 * - 订单状态时间线
 * - 商品明细列表
 * - 取消订单 / 确认支付
 */

// 订单状态映射（独立定义，不依赖 orders.js）
const ORDER_DETAIL_STATUS_MAP = {
  pending: { label: '待支付', color: '#f0ad4e' },
  paid: { label: '已支付', color: '#5bc0de' },
  shipped: { label: '已发货', color: '#337ab7' },
  completed: { label: '已完成', color: '#5cb85c' },
  cancelled: { label: '已取消', color: '#999' },
};

async function renderOrderDetail(params) {
  const app = document.getElementById('app');
  const orderId = params.id;

  if (!TokenManager.has()) {
    window.location.hash = '#/login';
    return;
  }

  showLoading();
  const res = await API.orders.detail(orderId);
  hideLoading();

  if (res.code !== 200) {
    app.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <p>😔 订单不存在</p>
          <a href="#/orders" class="btn btn-primary">返回订单列表</a>
        </div>
      </div>`;
    return;
  }

  const order = res.data.order;
  const statusInfo = ORDER_DETAIL_STATUS_MAP[order.status] || { label: order.status, color: '#999' };
  const statusSteps = ['pending', 'paid', 'shipped', 'completed'];
  const currentStep = order.status === 'cancelled' ? -1 : statusSteps.indexOf(order.status);

  app.innerHTML = `
    <div class="container order-detail-page">
      <div class="breadcrumb">
        <a href="#/">首页</a> / <a href="#/orders">我的订单</a> / <span>订单详情</span>
      </div>

      <div class="order-detail-header">
        <h1>订单详情</h1>
        <span class="order-status-badge" style="background: ${statusInfo.color}">
          ${statusInfo.label}
        </span>
      </div>

      <!-- 订单状态进度 -->
      <div class="order-progress">
        ${statusSteps.map((step, index) => `
          <div class="progress-step ${index <= currentStep ? 'completed' : ''} ${step === order.status ? 'current' : ''} ${order.status === 'cancelled' ? 'cancelled' : ''}">
            <div class="progress-dot"></div>
            <span>${ORDER_DETAIL_STATUS_MAP[step]?.label || step}</span>
          </div>
        `).join('')}
        ${order.status === 'cancelled' ? `
          <div class="progress-step cancelled current">
            <div class="progress-dot"></div>
            <span>已取消</span>
          </div>
        ` : ''}
      </div>

      <!-- 订单基本信息 -->
      <div class="order-info-card">
        <h3>📋 订单信息</h3>
        <div class="info-grid">
          <div class="info-item">
            <label>订单编号</label>
            <span>${order.order_no}</span>
          </div>
          <div class="info-item">
            <label>下单时间</label>
            <span>${order.created_at}</span>
          </div>
          <div class="info-item">
            <label>订单状态</label>
            <span style="color: ${statusInfo.color}">${statusInfo.label}</span>
          </div>
          <div class="info-item">
            <label>收货地址</label>
            <span>${escapeHtml(order.address || '未填写')}</span>
          </div>
          ${order.remark ? `
            <div class="info-item">
              <label>备注</label>
              <span>${escapeHtml(order.remark)}</span>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- 商品明细 -->
      <div class="order-items-card">
        <h3>📦 商品明细</h3>
        <table class="order-items-table">
          <thead>
            <tr>
              <th>商品名称</th>
              <th>单价</th>
              <th>数量</th>
              <th>小计</th>
            </tr>
          </thead>
          <tbody>
            ${order.items.map(item => `
              <tr>
                <td>${escapeHtml(item.product_name)}</td>
                <td>¥${item.product_price.toFixed(2)}</td>
                <td>${item.quantity}</td>
                <td>¥${(item.product_price * item.quantity).toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" class="text-right"><strong>合计</strong></td>
              <td><strong class="order-total-price">¥${order.total_amount.toFixed(2)}</strong></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- 操作按钮 -->
      <div class="order-actions">
        <a href="#/orders" class="btn btn-outline">返回订单列表</a>
        ${order.status === 'pending' ? `
          <button class="btn btn-success" onclick="payOrderFromDetail(${order.id})">💳 确认支付</button>
          <button class="btn btn-danger" onclick="cancelOrderDetail(${order.id})">取消订单</button>
        ` : ''}
      </div>
    </div>
  `;
}

/**
 * 从详情页支付订单（模拟）
 */
async function payOrderFromDetail(orderId) {
  if (!confirm('确认支付此订单吗？')) return;

  const btn = event?.target;
  if (btn) { btn.disabled = true; btn.textContent = '支付中...'; }

  const res = await API.orders.pay(orderId);
  if (res.code === 200) {
    Toast.success('💳 支付成功！');
    // 局部刷新当前详情页
    await renderOrderDetail({ id: orderId });
  } else {
    Toast.error(res.message || '支付失败');
    if (btn) { btn.disabled = false; btn.textContent = '💳 确认支付'; }
  }
}

/**
 * 从详情页取消订单
 */
async function cancelOrderDetail(orderId) {
  if (!confirm('确定要取消此订单吗？取消后库存将恢复。')) return;

  const res = await API.orders.cancel(orderId);
  if (res.code === 200) {
    Toast.success('订单已取消，库存已恢复');
    // 局部刷新当前详情页
    await renderOrderDetail({ id: orderId });
  } else {
    Toast.error(res.message);
  }
}

// 注册路由
router.add('/orders/:id', renderOrderDetail);

window.payOrderFromDetail = payOrderFromDetail;
window.cancelOrderDetail = cancelOrderDetail;
