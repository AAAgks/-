/**
 * 商品控制器
 * 处理商品列表查询、详情查看、分类查询等
 */

const { getDb } = require('../models/database');
const ResponseUtil = require('../utils/response');

/**
 * 获取商品列表（支持分页、搜索、分类筛选、排序）
 * GET /api/products
 * Query: page, pageSize, keyword, category, sortBy, order
 *
 * ============================================================
 * 查询功能的前后端工作过程说明：
 * ============================================================
 *
 * 1. 前端发起请求：
 *    a) 用户在商品列表页面输入搜索关键词、选择分类、切换排序方式
 *    b) 前端 JavaScript 收集所有查询参数：
 *       - keyword: 搜索关键词
 *       - category: 分类筛选
 *       - sortBy: 排序字段（price/sales/created_at）
 *       - order: 排序方向（asc/desc）
 *       - page: 当前页码
 *       - pageSize: 每页数量
 *    c) 将参数拼接为 URL Query String 通过 GET 请求发送：
 *       GET /api/products?keyword=手机&category=1&sortBy=price&order=asc&page=1&pageSize=12
 *
 * 2. 后端处理流程：
 *    a) Express 路由将请求分发到 productController.list()
 *    b) Controller 从 req.query 中提取并校验所有参数
 *    c) 动态构建 SQL 查询语句（使用参数化查询防注入）：
 *       - WHERE 子句：根据 keyword 模糊匹配商品名称和描述
 *       - AND 子句：根据 category 精确匹配分类
 *       - ORDER BY 子句：根据 sortBy 和 order 动态排序
 *       - LIMIT/OFFSET 子句：根据 page 和 pageSize 分页
 *    d) 执行两条 SQL：
 *       - 查询总数（用于分页计算）
 *       - 查询当前页数据列表
 *    e) 将结果包装为统一响应格式返回
 *
 * 3. 前端渲染流程：
 *    a) 解析响应数据，提取 list（商品数组）和 pagination（分页信息）
 *    b) 遍历 list，动态生成商品卡片 DOM 元素
 *    c) 根据 pagination 渲染分页控件（上一页/下一页/页码）
 *    d) 绑定事件：点击商品卡片跳转详情，点击分页按钮重新请求
 *
 * 4. 安全性保障：
 *    - 参数化查询：所有用户输入通过 ? 占位符传入，防止 SQL 注入
 *    - 参数校验：对 page、pageSize 等参数进行类型和范围校验
 *    - 白名单验证：sortBy 和 order 使用白名单限制可选值
 * ============================================================
 */
function list(req, res) {
  try {
    const db = getDb();

    // 提取查询参数并设置默认值
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize) || 12));
    const keyword = (req.query.keyword || '').trim();
    const category = parseInt(req.query.category) || 0;
    const sortBy = ['price', 'sales', 'created_at', 'name'].includes(req.query.sortBy)
      ? req.query.sortBy
      : 'id';
    const order = req.query.order === 'asc' ? 'ASC' : 'DESC';

    // 动态构建 SQL 查询
    let whereClause = 'WHERE 1=1';
    const params = [];

    // 关键词搜索（模糊匹配商品名称和描述）
    if (keyword) {
      whereClause += ' AND (p.name LIKE ? OR p.description LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    // 分类筛选
    if (category > 0) {
      whereClause += ' AND p.category_id = ?';
      params.push(category);
    }

    // 查询总数
    const countSql = `SELECT COUNT(*) as total FROM products p ${whereClause}`;
    const { total } = db.prepare(countSql).get(...params);

    // 查询当前页数据（关联分类表获取分类名称）
    const dataSql = `
      SELECT p.*, c.name as category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
      ORDER BY p.${sortBy} ${order}
      LIMIT ? OFFSET ?
    `;
    const list = db.prepare(dataSql).all(...params, pageSize, (page - 1) * pageSize);

    return ResponseUtil.paginate(res, { list, total, page, pageSize });
  } catch (err) {
    console.error('[Product] 获取商品列表失败:', err.message);
    return ResponseUtil.error(res, '获取商品列表失败');
  }
}

/**
 * 获取商品详情
 * GET /api/products/:id
 */
function detail(req, res) {
  try {
    const db = getDb();
    const { id } = req.params;

    const product = db.prepare(`
      SELECT p.*, c.name as category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ?
    `).get(id);

    if (!product) {
      return ResponseUtil.notFound(res, '商品不存在');
    }

    return ResponseUtil.success(res, { product });
  } catch (err) {
    console.error('[Product] 获取商品详情失败:', err.message);
    return ResponseUtil.error(res, '获取商品详情失败');
  }
}

/**
 * 获取所有分类
 * GET /api/products/categories/all
 */
function getCategories(req, res) {
  try {
    const db = getDb();
    const categories = db.prepare('SELECT * FROM categories ORDER BY id').all();
    return ResponseUtil.success(res, { categories });
  } catch (err) {
    console.error('[Product] 获取分类失败:', err.message);
    return ResponseUtil.error(res, '获取分类失败');
  }
}

module.exports = { list, detail, getCategories };
