package com.ecommerce.controller;

import com.ecommerce.common.PageResult;
import com.ecommerce.common.Result;
import com.ecommerce.entity.Category;
import com.ecommerce.entity.Product;
import com.ecommerce.service.ProductService;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    /**
     * GET /api/products - 商品列表（分页+搜索+分类筛选+排序）
     *
     * 查询参数：
     * - page: 页码（默认1）
     * - pageSize: 每页数量（默认12，最大50）
     * - keyword: 搜索关键词
     * - category: 分类ID
     * - sortBy: 排序字段（price/sales/created_at/name）
     * - order: 排序方向（asc/desc）
     */
    @GetMapping
    public Result<PageResult<Product>> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "12") int pageSize,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long category,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "desc") String order) {

        // 参数范围限制
        page = Math.max(1, page);
        pageSize = Math.min(50, Math.max(1, pageSize));

        PageResult<Product> result = productService.list(
                keyword, category, sortBy, order, page, pageSize);

        return Result.ok(result);
    }

    /**
     * GET /api/products/:id - 商品详情
     */
    @GetMapping("/{id}")
    public Result<Map<String, Object>> detail(@PathVariable Long id) {
        Product product = productService.detail(id);
        Map<String, Object> data = new HashMap<>();
        data.put("product", product);
        return Result.ok(data);
    }

    /**
     * GET /api/products/categories/all - 所有分类
     */
    @GetMapping("/categories/all")
    public Result<Map<String, Object>> categories() {
        List<Category> list = productService.getCategories();
        Map<String, Object> data = new HashMap<>();
        data.put("categories", list);
        return Result.ok(data);
    }
}
