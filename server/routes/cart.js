/**
 * 购物车路由
 * 挂载点: /api/cart
 * 所有接口均需登录认证
 */

const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { authMiddleware } = require('../middleware/auth');

// 所有购物车路由都需要认证
router.use(authMiddleware);

// GET /api/cart - 获取购物车列表
router.get('/', cartController.getCart);

// POST /api/cart - 添加到购物车
router.post('/', cartController.addToCart);

// PUT /api/cart/:id - 更新购物车商品数量
router.put('/:id', cartController.updateCartItem);

// DELETE /api/cart - 清空购物车
router.delete('/', cartController.clearCart);

// DELETE /api/cart/:id - 删除购物车商品
router.delete('/:id', cartController.removeFromCart);

module.exports = router;
