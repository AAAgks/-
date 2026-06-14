package com.ecommerce.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.ecommerce.common.PageResult;
import com.ecommerce.common.UserContext;
import com.ecommerce.entity.*;
import com.ecommerce.exception.BusinessException;
import com.ecommerce.mapper.CartItemMapper;
import com.ecommerce.mapper.OrderItemMapper;
import com.ecommerce.mapper.OrderMapper;
import com.ecommerce.mapper.ProductMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 订单服务
 *
 * 核心业务：
 * - 创建订单（事务：原子化扣库存 + 创建订单记录 + 批量插入明细 + 清空购物车）
 * - 订单列表（分页 + 状态筛选，批量加载明细避免 N+1）
 * - 订单详情
 * - 取消订单（事务：更新状态 + 原子化恢复库存）
 */
@Service
public class OrderService {

    private final OrderMapper orderMapper;
    private final OrderItemMapper orderItemMapper;
    private final CartItemMapper cartItemMapper;
    private final ProductMapper productMapper;

    public OrderService(OrderMapper orderMapper, OrderItemMapper orderItemMapper,
                        CartItemMapper cartItemMapper, ProductMapper productMapper) {
        this.orderMapper = orderMapper;
        this.orderItemMapper = orderItemMapper;
        this.cartItemMapper = cartItemMapper;
        this.productMapper = productMapper;
    }

    /**
     * 生成唯一订单号：精确到毫秒 + userId后4位 + 4位随机数
     */
    private String generateOrderNo(Long userId) {
        String datetime = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmssSSS"));
        long userSuffix = userId % 10000;
        int rand = 1000 + new Random().nextInt(9000);
        return datetime + String.format("%04d", userSuffix) + rand;
    }

    /**
     * 创建订单
     *
     * 事务流程（防并发超卖）：
     * 1. 查询用户购物车
     * 2. 一次性查询所有关联商品，存入 Map
     * 3. 校验商品存在性 + 库存预检（快速失败）
     * 4. 用当前商品价格计算总金额
     * 5. 创建订单记录
     * 6. 批量插入订单明细（快照商品名称和实时价格）
     * 7. 逐商品原子化扣库存（WHERE stock >= qty），受影响行=0则回滚
     * 8. 清空购物车
     */
    @Transactional
    public Map<String, Object> createOrder(String address, String remark) {
        Long userId = UserContext.getUserId();

        // 1. 查询购物车
        List<CartItem> cartItems = cartItemMapper.selectByUserId(userId);
        if (cartItems.isEmpty()) {
            throw new BusinessException(400, "购物车为空，无法创建订单");
        }

        // 2. 一次性查询所有关联商品，存入 Map（避免 N+1 + 重复查询）
        List<Long> productIds = cartItems.stream()
                .map(CartItem::getProductId)
                .distinct()
                .toList();
        List<Product> products = productMapper.selectBatchIds(productIds);
        Map<Long, Product> productMap = products.stream()
                .collect(Collectors.toMap(Product::getId, p -> p));

        // 3. 校验商品存在性 + 库存预检（快速失败，真正的原子保证在步骤7）
        for (CartItem ci : cartItems) {
            Product product = productMap.get(ci.getProductId());
            if (product == null) {
                throw new BusinessException(400, "商品「" + ci.getProductName() + "」已下架");
            }
            if (ci.getQuantity() > product.getStock()) {
                throw new BusinessException(400,
                        "商品「" + ci.getProductName() + "」库存不足（需要 " + ci.getQuantity()
                                + " 件，库存 " + product.getStock() + " 件）");
            }
        }

        // 4. 使用当前商品价格计算总金额（不使用购物车过期小计）
        BigDecimal totalAmount = BigDecimal.ZERO;
        for (CartItem ci : cartItems) {
            Product product = productMap.get(ci.getProductId());
            BigDecimal lineTotal = product.getPrice().multiply(BigDecimal.valueOf(ci.getQuantity()));
            totalAmount = totalAmount.add(lineTotal);
        }
        totalAmount = totalAmount.setScale(2, RoundingMode.HALF_UP);

        // 5. 创建订单
        String orderNo = generateOrderNo(userId);
        Order order = new Order();
        order.setUserId(userId);
        order.setOrderNo(orderNo);
        order.setTotalAmount(totalAmount);
        order.setStatus("pending");
        order.setAddress(address != null ? address : "");
        order.setRemark(remark != null ? remark : "");
        orderMapper.insert(order);

        // 6. 收集订单明细 + 批量插入
        List<OrderItem> orderItems = new ArrayList<>();
        for (CartItem ci : cartItems) {
            Product product = productMap.get(ci.getProductId());
            OrderItem oi = new OrderItem();
            oi.setOrderId(order.getId());
            oi.setProductId(ci.getProductId());
            oi.setProductName(product.getName());       // 快照商品名称
            oi.setProductPrice(product.getPrice());     // 快照实时价格
            oi.setQuantity(ci.getQuantity());
            orderItems.add(oi);
        }
        orderItemMapper.insertBatch(orderItems);

        // 7. 逐商品原子化扣库存（WHERE stock >= qty，防超卖）
        for (CartItem ci : cartItems) {
            int rows = productMapper.deductStock(ci.getProductId(), ci.getQuantity());
            if (rows == 0) {
                // 库存被并发请求消耗，整体事务回滚
                throw new BusinessException(400,
                        "商品「" + ci.getProductName() + "」库存不足，订单创建失败");
            }
        }

        // 8. 清空购物车
        cartItemMapper.deleteByUserId(userId);

        // 返回完整订单信息
        Map<String, Object> data = new HashMap<>();
        Order savedOrder = orderMapper.selectById(order.getId());
        savedOrder.setItems(orderItems);
        data.put("order", savedOrder);
        return data;
    }

    /**
     * 订单列表（分页 + 状态筛选，批量加载明细避免 N+1）
     */
    public PageResult<Order> getOrders(String status, long page, long pageSize) {
        Long userId = UserContext.getUserId();

        LambdaQueryWrapper<Order> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(Order::getUserId, userId);
        if (status != null && !status.isEmpty()) {
            wrapper.eq(Order::getStatus, status);
        }

        // 先查总数（不带排序和分页，避免 H2 的 "must be in GROUP BY" 错误）
        long total = orderMapper.selectCount(wrapper);

        // 排序 + 手动分页
        wrapper.orderByDesc(Order::getCreatedAt);
        String limitClause = "LIMIT " + pageSize + " OFFSET " + ((page - 1) * pageSize);
        wrapper.last(limitClause);

        List<Order> list = orderMapper.selectList(wrapper);

        // 批量查询订单明细（一次查询替代 N 次）
        if (!list.isEmpty()) {
            List<Long> orderIds = list.stream().map(Order::getId).toList();
            List<OrderItem> allItems = orderItemMapper.selectByOrderIds(orderIds);
            Map<Long, List<OrderItem>> itemsMap = allItems.stream()
                    .collect(Collectors.groupingBy(OrderItem::getOrderId));
            for (Order order : list) {
                order.setItems(itemsMap.getOrDefault(order.getId(), List.of()));
            }
        }

        return PageResult.of(list, total, page, pageSize);
    }

    /**
     * 订单详情
     */
    public Order getOrderDetail(Long orderId) {
        Long userId = UserContext.getUserId();
        Order order = orderMapper.selectById(orderId);
        if (order == null || !order.getUserId().equals(userId)) {
            throw new BusinessException(404, "订单不存在");
        }
        order.setItems(orderItemMapper.selectByOrderId(orderId));
        return order;
    }

    /**
     * 支付订单（模拟）
     * 仅 pending 状态的订单可支付，支付后状态变为 paid
     */
    @Transactional
    public void payOrder(Long orderId) {
        Long userId = UserContext.getUserId();
        Order order = orderMapper.selectById(orderId);
        if (order == null || !order.getUserId().equals(userId)) {
            throw new BusinessException(404, "订单不存在");
        }
        if (!"pending".equals(order.getStatus())) {
            throw new BusinessException(400, "仅待支付订单可以支付");
        }

        order.setStatus("paid");
        orderMapper.updateById(order);
    }

    /**
     * 取消订单
     *
     * 仅 pending 状态的订单可取消。
     * 取消后原子化恢复库存（使用 UPDATE SET stock = stock + qty，无需预先 SELECT）。
     */
    @Transactional
    public void cancelOrder(Long orderId) {
        Long userId = UserContext.getUserId();
        Order order = orderMapper.selectById(orderId);
        if (order == null || !order.getUserId().equals(userId)) {
            throw new BusinessException(404, "订单不存在");
        }
        if (!"pending".equals(order.getStatus())) {
            throw new BusinessException(400, "仅待支付订单可以取消");
        }

        // 更新订单状态
        order.setStatus("cancelled");
        orderMapper.updateById(order);

        // 原子化恢复库存（无需预先 SELECT，直接 UPDATE）
        List<OrderItem> items = orderItemMapper.selectByOrderId(orderId);
        for (OrderItem oi : items) {
            productMapper.restoreStock(oi.getProductId(), oi.getQuantity());
        }
    }
}
