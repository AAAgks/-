package com.ecommerce.controller;

import com.ecommerce.common.PageResult;
import com.ecommerce.common.Result;
import com.ecommerce.dto.OrderCreateRequest;
import com.ecommerce.entity.Order;
import com.ecommerce.service.OrderService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    /**
     * POST /api/orders - 创建订单（从购物车结算）
     */
    @PostMapping
    public Result<Map<String, Object>> createOrder(@RequestBody OrderCreateRequest req) {
        Map<String, Object> data = orderService.createOrder(
                req.getAddress(), req.getRemark());
        return Result.ok(data, "订单创建成功");
    }

    /**
     * GET /api/orders - 订单列表（分页+状态筛选）
     */
    @GetMapping
    public Result<PageResult<Order>> getOrders(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int pageSize,
            @RequestParam(required = false) String status) {

        page = Math.max(1, page);
        pageSize = Math.min(50, Math.max(1, pageSize));

        return Result.ok(orderService.getOrders(status, page, pageSize));
    }

    /**
     * GET /api/orders/{id} - 订单详情
     */
    @GetMapping("/{id}")
    public Result<Map<String, Object>> getOrderDetail(@PathVariable Long id) {
        Order order = orderService.getOrderDetail(id);
        return Result.ok(Map.of("order", order));
    }

    /**
     * PUT /api/orders/{id}/pay - 支付订单（模拟）
     */
    @PutMapping("/{id}/pay")
    public Result<Void> payOrder(@PathVariable Long id) {
        orderService.payOrder(id);
        return Result.ok(null, "支付成功");
    }

    /**
     * PUT /api/orders/{id}/cancel - 取消订单
     */
    @PutMapping("/{id}/cancel")
    public Result<Void> cancelOrder(@PathVariable Long id) {
        orderService.cancelOrder(id);
        return Result.ok(null, "订单已取消");
    }
}
