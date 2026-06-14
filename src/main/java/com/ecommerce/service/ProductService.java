package com.ecommerce.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.ecommerce.common.PageResult;
import com.ecommerce.entity.Category;
import com.ecommerce.entity.Product;
import com.ecommerce.mapper.CategoryMapper;
import com.ecommerce.mapper.ProductMapper;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * 商品服务
 *
 * ============================================================
 * 查询功能的前后端工作过程说明：
 * ============================================================
 *
 * 【分页查询与分类筛选 - 完整数据流】
 *
 * 第一阶段 - 前端发起请求：
 *   1. 用户在商品列表页面选择分类、输入关键词、切换排序方式
 *   2. 前端 request.js 收集所有查询参数：
 *      - keyword: 搜索关键词
 *      - category: 分类ID筛选
 *      - sortBy: 排序字段 (price/sales/created_at)
 *      - order: 排序方向 (asc/desc)
 *      - page: 当前页码
 *      - pageSize: 每页数量
 *   3. 拼接为 URL Query String，发送 GET 请求：
 *      GET /api/products?keyword=手机&category=1&sortBy=price&order=asc&page=1&pageSize=12
 *   4. request.js 自动注入 Authorization 头（如果已登录）
 *
 * 第二阶段 - 后端处理流程：
 *   1. ProductController 接收请求，提取并校验参数
 *   2. 调用 ProductService.list()，传入查询条件
 *   3. Service 层使用 MyBatis Plus LambdaQueryWrapper 构建查询：
 *      - like 条件：keyword 模糊匹配 name 和 description
 *      - eq 条件：categoryId 精确筛选
 *      - orderBy：sortBy 白名单校验后拼接
 *   4. 使用 MyBatis Plus Page 对象进行分页查询：
 *      - 自动执行 COUNT 查询获取总数
 *      - 自动添加 LIMIT/OFFSET 获取当前页数据
 *      - 每次翻页 = 一次独立的 HTTP 请求 = 一次独立的 DB 查询
 *   5. 包装为 PageResult 统一响应格式返回
 *
 * 第三阶段 - 前端渲染：
 *   1. 解析响应 JSON：提取 list（商品数组）和 pagination（分页信息）
 *   2. 遍历 list 动态生成商品卡片 DOM
 *   3. 根据 pagination 渲染分页控件（上一页/页码/下一页）
 *   4. 绑定事件：切换页码时重新发起请求（携带新 page 参数）
 *      → 每次点击分页按钮触发一次独立的 HTTP 请求
 *      → 每页数据按需加载，实现真正的服务端分页
 *
 * 【安全性保障】
 *   - 参数化查询：LambdaQueryWrapper 自动使用 PreparedStatement 防注入
 *   - 白名单校验：sortBy 仅接受预定义的字段名
 *   - 参数校验：page/pageSize 进行范围限制
 * ============================================================
 */
@Service
public class ProductService {

    private final ProductMapper productMapper;
    private final CategoryMapper categoryMapper;

    // sortBy 白名单
    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "price", "sales", "created_at", "name", "id"
    );

    public ProductService(ProductMapper productMapper, CategoryMapper categoryMapper) {
        this.productMapper = productMapper;
        this.categoryMapper = categoryMapper;
    }

    /**
     * 商品列表查询（支持分页、搜索、分类筛选、排序）
     *
     * @param keyword   搜索关键词
     * @param category  分类ID（null 或 0 表示全部）
     * @param sortBy    排序字段（仅接受白名单内的值）
     * @param order     排序方向（asc/desc）
     * @param pageNum   当前页码（从1开始）
     * @param pageSize  每页数量
     * @return 分页结果
     */
    public PageResult<Product> list(String keyword, Long category,
                                     String sortBy, String order,
                                     long pageNum, long pageSize) {
        // 排序字段白名单校验
        if (sortBy == null || !ALLOWED_SORT_FIELDS.contains(sortBy)) {
            sortBy = "id";
        }
        boolean isAsc = "asc".equalsIgnoreCase(order);

        // 使用 LambdaQueryWrapper 构建查询条件（参数化查询，防注入）
        LambdaQueryWrapper<Product> wrapper = new LambdaQueryWrapper<>();

        // 关键词搜索（模糊匹配名称和描述）
        if (keyword != null && !keyword.trim().isEmpty()) {
            String kw = keyword.trim();
            wrapper.and(w -> w.like(Product::getName, kw).or().like(Product::getDescription, kw));
        }

        // 分类筛选
        if (category != null && category > 0) {
            wrapper.eq(Product::getCategoryId, category);
        }

        // 先查询总数（不带排序和分页，避免 H2 的 "must be in GROUP BY" 错误）
        long total = productMapper.selectCount(wrapper);

        // 动态排序 + 分页（白名单已校验，安全拼接）
        applySortOrder(wrapper, sortBy, isAsc);
        String limitClause = "LIMIT " + pageSize + " OFFSET " + ((pageNum - 1) * pageSize);
        wrapper.last(limitClause);

        List<Product> list = productMapper.selectList(wrapper);

        // 关联分类名称（批量查询优化，避免 N+1）
        if (!list.isEmpty()) {
            List<Long> categoryIds = list.stream()
                    .map(Product::getCategoryId)
                    .distinct()
                    .toList();
            List<Category> categories = categoryMapper.selectBatchIds(categoryIds);
            Map<Long, String> categoryNameMap = new HashMap<>();
            for (Category cat : categories) {
                categoryNameMap.put(cat.getId(), cat.getName());
            }
            for (Product product : list) {
                product.setCategoryName(categoryNameMap.getOrDefault(product.getCategoryId(), ""));
            }
        }

        return PageResult.of(list, total, pageNum, pageSize);
    }

    /**
     * 根据白名单校验后的 sortBy 动态应用排序
     */
    private void applySortOrder(LambdaQueryWrapper<Product> wrapper, String sortBy, boolean isAsc) {
        switch (sortBy) {
            case "price":
                wrapper.orderBy(true, isAsc, Product::getPrice);
                break;
            case "sales":
                wrapper.orderBy(true, isAsc, Product::getSales);
                break;
            case "created_at":
                wrapper.orderBy(true, isAsc, Product::getCreatedAt);
                break;
            case "name":
                wrapper.orderBy(true, isAsc, Product::getName);
                break;
            default: // "id"
                wrapper.orderBy(true, isAsc, Product::getId);
                break;
        }
    }

    /**
     * 商品详情
     */
    public Product detail(Long id) {
        Product product = productMapper.selectByIdWithCategory(id);
        if (product == null) {
            throw new RuntimeException("商品不存在");
        }
        return product;
    }

    /**
     * 获取所有分类
     */
    public List<Category> getCategories() {
        return categoryMapper.selectList(null);
    }
}
