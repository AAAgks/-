/**
 * 商品路由
 * 挂载点: /api/products
 */

const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');

// GET /api/products - 商品列表（公开，支持分页搜索排序）
router.get('/', productController.list);

// GET /api/products/categories/all - 分类列表（公开）
router.get('/categories/all', productController.getCategories);

// GET /api/products/:id - 商品详情（公开）
router.get('/:id', productController.detail);

module.exports = router;
