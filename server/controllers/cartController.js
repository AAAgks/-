/**
 * 购物车控制器
 * 处理购物车的增删改查操作
 * 所有操作均需要登录认证
 */

const { getDb } = require('../models/database');
const ResponseUtil = require('../utils/response');

/**
 * 获取当前用户的购物车列表
 * GET /api/cart
 *
 * 返回购物车中所有商品及其详细信息（名称、价格、图片等）
 */
function getCart(req, res) {
  try {
    const db = getDb();
    const userId = req.user.userId;

    const items = db.prepare(`
      SELECT
        ci.id,
        ci.quantity,
        ci.created_at as added_at,
        p.id as product_id,
        p.name as product_name,
        p.price,
        p.image,
        p.stock,
        (p.price * ci.quantity) as subtotal
      FROM cart_items ci
      JOIN products p ON ci.product_id = p.id
      WHERE ci.user_id = ?
      ORDER BY ci.created_at DESC
    `).all(userId);

    // 计算购物车总金额
    const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);
    const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

    return ResponseUtil.success(res, {
      items,
      totalAmount: Math.round(totalAmount * 100) / 100,
      totalCount,
    });
  } catch (err) {
    console.error('[Cart] 获取购物车失败:', err.message);
    return ResponseUtil.error(res, '获取购物车失败');
  }
}

/**
 * 添加商品到购物车
 * POST /api/cart
 * Body: { productId, quantity }
 *
 * 逻辑：
 * - 如果商品已在购物车中，则累加数量
 * - 如果不在，则插入新记录
 * - 数量不能超过库存
 */
function addToCart(req, res) {
  try {
    const db = getDb();
    const userId = req.user.userId;
    const { productId, quantity = 1 } = req.body;

    // 参数校验
    if (!productId) {
      return ResponseUtil.badRequest(res, '请指定商品ID');
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      return ResponseUtil.badRequest(res, '商品数量至少为 1');
    }

    // 检查商品是否存在且有库存
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    if (!product) {
      return ResponseUtil.notFound(res, '商品不存在');
    }
    if (product.stock < quantity) {
      return ResponseUtil.error(res, '商品库存不足', 400);
    }

    // 检查购物车中是否已有该商品
    const existingItem = db.prepare(
      'SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?'
    ).get(userId, productId);

    if (existingItem) {
      // 已存在则累加数量
      const newQuantity = existingItem.quantity + quantity;
      if (newQuantity > product.stock) {
        return ResponseUtil.error(res, `库存不足，购物车已有 ${existingItem.quantity} 件，库存仅 ${product.stock} 件`, 400);
      }
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(newQuantity, existingItem.id);
    } else {
      // 不存在则插入
      db.prepare(
        'INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)'
      ).run(userId, productId, quantity);
    }

    return ResponseUtil.success(res, null, '已添加到购物车');
  } catch (err) {
    console.error('[Cart] 添加购物车失败:', err.message);
    return ResponseUtil.error(res, '添加购物车失败');
  }
}

/**
 * 更新购物车商品数量
 * PUT /api/cart/:id
 * Body: { quantity }
 */
function updateCartItem(req, res) {
  try {
    const db = getDb();
    const userId = req.user.userId;
    const { id } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity < 1) {
      return ResponseUtil.badRequest(res, '数量至少为 1');
    }

    // 确认该购物车项属于当前用户
    const item = db.prepare(
      'SELECT ci.*, p.stock FROM cart_items ci JOIN products p ON ci.product_id = p.id WHERE ci.id = ? AND ci.user_id = ?'
    ).get(id, userId);

    if (!item) {
      return ResponseUtil.notFound(res, '购物车项不存在');
    }
    if (quantity > item.stock) {
      return ResponseUtil.error(res, `库存不足，仅剩 ${item.stock} 件`, 400);
    }

    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(quantity, id);

    return ResponseUtil.success(res, null, '购物车已更新');
  } catch (err) {
    console.error('[Cart] 更新购物车失败:', err.message);
    return ResponseUtil.error(res, '更新购物车失败');
  }
}

/**
 * 从购物车删除商品
 * DELETE /api/cart/:id
 */
function removeFromCart(req, res) {
  try {
    const db = getDb();
    const userId = req.user.userId;
    const { id } = req.params;

    const result = db.prepare(
      'DELETE FROM cart_items WHERE id = ? AND user_id = ?'
    ).run(id, userId);

    if (result.changes === 0) {
      return ResponseUtil.notFound(res, '购物车项不存在');
    }

    return ResponseUtil.success(res, null, '已从购物车移除');
  } catch (err) {
    console.error('[Cart] 删除购物车失败:', err.message);
    return ResponseUtil.error(res, '删除购物车失败');
  }
}

/**
 * 清空购物车
 * DELETE /api/cart
 */
function clearCart(req, res) {
  try {
    const db = getDb();
    const userId = req.user.userId;

    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);

    return ResponseUtil.success(res, null, '购物车已清空');
  } catch (err) {
    console.error('[Cart] 清空购物车失败:', err.message);
    return ResponseUtil.error(res, '清空购物车失败');
  }
}

module.exports = { getCart, addToCart, updateCartItem, removeFromCart, clearCart };
