/**
 * 订单路由
 * 挂载点: /api/orders
 * 所有接口均需登录认证
 */

const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authMiddleware } = require('../middleware/auth');

// 所有订单路由都需要认证
router.use(authMiddleware);

// POST /api/orders - 创建订单
router.post('/', orderController.createOrder);

// GET /api/orders - 获取订单列表（支持分页和状态筛选）
router.get('/', orderController.getOrders);

// GET /api/orders/:id - 获取订单详情
router.get('/:id', orderController.getOrderDetail);

// PUT /api/orders/:id/cancel - 取消订单
router.put('/:id/cancel', orderController.cancelOrder);

module.exports = router;
