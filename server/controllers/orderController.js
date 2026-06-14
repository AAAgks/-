/**
 * 订单控制器
 * 处理订单创建、列表查询、详情查看等操作
 * 所有操作均需要登录认证
 */

const { getDb } = require('../models/database');
const ResponseUtil = require('../utils/response');

/**
 * 生成唯一订单号
 * 格式: 年月日时分秒 + 4位随机数
 */
function generateOrderNo() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${y}${m}${d}${h}${min}${s}${rand}`;
}

/**
 * 创建订单
 * POST /api/orders
 * Body: { address?, remark? }
 *
 * ============================================================
 * 创建订单的前后端工作过程说明：
 * ============================================================
 *
 * 1. 前端操作流程：
 *    a) 用户在购物车页面点击"去结算"按钮
 *    b) 前端收集收货地址和备注信息
 *    c) 发送 POST /api/orders 请求（携带 Token）
 *
 * 2. 后端处理流程：
 *    a) authMiddleware 验证 Token → 获取 userId
 *    b) 查询用户购物车中的所有商品（含当前价格和库存）
 *    c) 校验：购物车不能为空
 *    d) 校验：所有商品库存充足
 *    e) 使用事务（transaction）保证数据一致性：
 *       - 创建订单记录（生成订单号、计算总金额）
 *       - 创建订单明细记录（快照商品名称和价格）
 *       - 扣减商品库存、增加销量
 *       - 清空用户购物车
 *    f) 事务成功提交后，返回订单信息
 *    g) 任何步骤失败则回滚事务，返回错误
 *
 * 3. 前端处理响应：
 *    a) 显示订单创建成功页面
 *    b) 展示订单号和支付金额
 *    c) 跳转到订单详情页
 * ============================================================
 */
function createOrder(req, res) {
  try {
    const db = getDb();
    const userId = req.user.userId;
    const { address, remark } = req.body;

    // 获取用户购物车商品
    const cartItems = db.prepare(`
      SELECT
        ci.id as cart_id,
        ci.quantity,
        ci.product_id,
        p.name as product_name,
        p.price,
        p.stock,
        p.image
      FROM cart_items ci
      JOIN products p ON ci.product_id = p.id
      WHERE ci.user_id = ?
    `).all(userId);

    if (cartItems.length === 0) {
      return ResponseUtil.badRequest(res, '购物车为空，无法创建订单');
    }

    // 校验库存
    for (const item of cartItems) {
      if (item.quantity > item.stock) {
        return ResponseUtil.error(
          res,
          `商品「${item.product_name}」库存不足（需要 ${item.quantity} 件，库存 ${item.stock} 件）`,
          400
        );
      }
    }

    // 获取用户的收货地址（优先使用提交的地址，否则使用用户档案中的地址）
    let shippingAddress = address;
    if (!shippingAddress) {
      const user = db.prepare('SELECT address FROM users WHERE id = ?').get(userId);
      shippingAddress = user?.address || '';
    }

    // 计算总金额
    const totalAmount = cartItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const orderNo = generateOrderNo();

    // 使用事务保证数据一致性
    const createOrderTransaction = db.transaction(() => {
      // 1. 创建订单
      const orderResult = db.prepare(`
        INSERT INTO orders (user_id, order_no, total_amount, status, address, remark)
        VALUES (?, ?, ?, 'pending', ?, ?)
      `).run(userId, orderNo, Math.round(totalAmount * 100) / 100, shippingAddress, remark || '');

      const orderId = orderResult.lastInsertRowid;

      // 2. 创建订单明细 + 扣减库存 + 增加销量
      const insertItem = db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, product_price, quantity)
        VALUES (?, ?, ?, ?, ?)
      `);
      const updateStock = db.prepare(
        'UPDATE products SET stock = stock - ?, sales = sales + ? WHERE id = ?'
      );

      for (const item of cartItems) {
        insertItem.run(orderId, item.product_id, item.product_name, item.price, item.quantity);
        updateStock.run(item.quantity, item.quantity, item.product_id);
      }

      // 3. 清空用户购物车
      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);

      return orderId;
    });

    const orderId = createOrderTransaction();

    // 查询完整的订单信息
    const order = db.prepare(`
      SELECT * FROM orders WHERE id = ?
    `).get(orderId);

    const orderItems = db.prepare(`
      SELECT * FROM order_items WHERE order_id = ?
    `).all(orderId);

    return ResponseUtil.success(
      res,
      {
        order: { ...order, items: orderItems },
      },
      '订单创建成功',
      201
    );
  } catch (err) {
    console.error('[Order] 创建订单失败:', err.message);
    return ResponseUtil.error(res, '创建订单失败，请稍后重试');
  }
}

/**
 * 获取用户订单列表
 * GET /api/orders
 * Query: page, pageSize, status
 *
 * 支持按订单状态筛选和分页
 * 返回订单基本信息及商品快照
 */
function getOrders(req, res) {
  try {
    const db = getDb();
    const userId = req.user.userId;

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize) || 10));
    const status = req.query.status || '';

    let whereClause = 'WHERE o.user_id = ?';
    const params = [userId];

    if (status && ['pending', 'paid', 'shipped', 'completed', 'cancelled'].includes(status)) {
      whereClause += ' AND o.status = ?';
      params.push(status);
    }

    // 查询总数
    const { total } = db.prepare(
      `SELECT COUNT(*) as total FROM orders o ${whereClause}`
    ).get(...params);

    // 查询订单列表
    const orders = db.prepare(`
      SELECT o.*
      FROM orders o
      ${whereClause}
      ORDER BY o.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, (page - 1) * pageSize);

    // 关联查询每个订单的商品明细
    const getItems = db.prepare(
      'SELECT * FROM order_items WHERE order_id = ?'
    );
    const ordersWithItems = orders.map((order) => ({
      ...order,
      items: getItems.all(order.id),
    }));

    return ResponseUtil.paginate(res, {
      list: ordersWithItems,
      total,
      page,
      pageSize,
    });
  } catch (err) {
    console.error('[Order] 获取订单列表失败:', err.message);
    return ResponseUtil.error(res, '获取订单列表失败');
  }
}

/**
 * 获取订单详情
 * GET /api/orders/:id
 */
function getOrderDetail(req, res) {
  try {
    const db = getDb();
    const userId = req.user.userId;
    const { id } = req.params;

    const order = db.prepare(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?'
    ).get(id, userId);

    if (!order) {
      return ResponseUtil.notFound(res, '订单不存在');
    }

    const items = db.prepare(
      'SELECT * FROM order_items WHERE order_id = ?'
    ).all(order.id);

    return ResponseUtil.success(res, {
      order: { ...order, items },
    });
  } catch (err) {
    console.error('[Order] 获取订单详情失败:', err.message);
    return ResponseUtil.error(res, '获取订单详情失败');
  }
}

/**
 * 取消订单
 * PUT /api/orders/:id/cancel
 *
 * 仅 pending 状态的订单可以取消
 * 取消后恢复商品库存
 */
function cancelOrder(req, res) {
  try {
    const db = getDb();
    const userId = req.user.userId;
    const { id } = req.params;

    const order = db.prepare(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?'
    ).get(id, userId);

    if (!order) {
      return ResponseUtil.notFound(res, '订单不存在');
    }
    if (order.status !== 'pending') {
      return ResponseUtil.error(res, '仅待支付订单可以取消', 400);
    }

    // 事务：更新订单状态 + 恢复库存
    const cancelTransaction = db.transaction(() => {
      db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(id);

      // 恢复库存
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
      const restoreStock = db.prepare(
        'UPDATE products SET stock = stock + ?, sales = sales - ? WHERE id = ?'
      );
      for (const item of items) {
        restoreStock.run(item.quantity, item.quantity, item.product_id);
      }
    });

    cancelTransaction();

    return ResponseUtil.success(res, null, '订单已取消');
  } catch (err) {
    console.error('[Order] 取消订单失败:', err.message);
    return ResponseUtil.error(res, '取消订单失败');
  }
}

module.exports = { createOrder, getOrders, getOrderDetail, cancelOrder };
