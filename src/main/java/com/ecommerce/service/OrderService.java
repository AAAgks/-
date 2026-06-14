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

/**
 * 订单服务
 *
 * 核心业务：
 * - 创建订单（事务：创建订单记录 + 明细 + 扣库存 + 清空购物车）
 * - 订单列表（分页 + 状态筛选）
 * - 订单详情
 * - 取消订单（事务：更新状态 + 恢复库存）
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
     * 生成唯一订单号：年月日时分秒 + 4位随机数
     */
    private String generateOrderNo() {
        String datetime = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        int rand = 1000 + new Random().nextInt(9000);
        return datetime + rand;
    }

    /**
     * 创建订单
     *
     * 事务流程：
     * 1. 查询用户购物车
     * 2. 校验库存
     * 3. 创建订单记录
     * 4. 创建订单明细（快照商品名称和价格）
     * 5. 扣减库存、增加销量
     * 6. 清空购物车
     */
    @Transactional
    public Map<String, Object> createOrder(String address, String remark) {
        Long userId = UserContext.getUserId();

        // 1. 查询购物车
        List<CartItem> cartItems = cartItemMapper.selectByUserId(userId);
        if (cartItems.isEmpty()) {
            throw new BusinessException(400, "购物车为空，无法创建订单");
        }

        // 2. 校验库存
        for (CartItem ci : cartItems) {
            Product product = productMapper.selectById(ci.getProductId());
            if (product == null) {
                throw new BusinessException(400, "商品「" + ci.getProductName() + "」已下架");
            }
            if (ci.getQuantity() > product.getStock()) {
                throw new BusinessException(400,
                        "商品「" + ci.getProductName() + "」库存不足（需要 " + ci.getQuantity()
                                + " 件，库存 " + product.getStock() + " 件）");
            }
        }

        // 默认地址
        if (address == null || address.isBlank()) {
            address = "";
        }

        // 计算总金额
        BigDecimal totalAmount = BigDecimal.ZERO;
        for (CartItem ci : cartItems) {
            if (ci.getSubtotal() != null) {
                totalAmount = totalAmount.add(ci.getSubtotal());
            }
        }
        totalAmount = totalAmount.setScale(2, RoundingMode.HALF_UP);

        // 3. 创建订单
        String orderNo = generateOrderNo();
        Order order = new Order();
        order.setUserId(userId);
        order.setOrderNo(orderNo);
        order.setTotalAmount(totalAmount);
        order.setStatus("pending");
        order.setAddress(address);
        order.setRemark(remark != null ? remark : "");
        orderMapper.insert(order);

        // 4. 创建订单明细 + 扣减库存
        for (CartItem ci : cartItems) {
            OrderItem oi = new OrderItem();
            oi.setOrderId(order.getId());
            oi.setProductId(ci.getProductId());
            oi.setProductName(ci.getProductName());
            oi.setProductPrice(ci.getPrice());
            oi.setQuantity(ci.getQuantity());
            orderItemMapper.insert(oi);

            // 扣减库存、增加销量
            Product product = productMapper.selectById(ci.getProductId());
            product.setStock(product.getStock() - ci.getQuantity());
            product.setSales((product.getSales() == null ? 0 : product.getSales()) + ci.getQuantity());
            productMapper.updateById(product);
        }

        // 5. 清空购物车
        cartItemMapper.deleteByUserId(userId);

        // 返回完整订单信息
        Map<String, Object> data = new HashMap<>();
        Order savedOrder = orderMapper.selectById(order.getId());
        List<OrderItem> items = orderItemMapper.selectByOrderId(order.getId());
        savedOrder.setItems(items);
        data.put("order", savedOrder);
        return data;
    }

    /**
     * 订单列表（分页 + 状态筛选）
     */
    public PageResult<Order> getOrders(String status, long page, long pageSize) {
        Long userId = UserContext.getUserId();

        LambdaQueryWrapper<Order> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(Order::getUserId, userId);
        if (status != null && !status.isEmpty()) {
            wrapper.eq(Order::getStatus, status);
        }
        wrapper.orderByDesc(Order::getCreatedAt);

        // 先查总数
        long total = orderMapper.selectCount(wrapper);

        // 手动分页
        String limitClause = "LIMIT " + pageSize + " OFFSET " + ((page - 1) * pageSize);
        wrapper.last(limitClause);

        List<Order> list = orderMapper.selectList(wrapper);

        // 关联查询订单明细
        for (Order order : list) {
            order.setItems(orderItemMapper.selectByOrderId(order.getId()));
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
     * 取消订单
     * 仅 pending 状态的订单可取消，取消后恢复库存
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

        // 恢复库存
        List<OrderItem> items = orderItemMapper.selectByOrderId(orderId);
        for (OrderItem oi : items) {
            Product product = productMapper.selectById(oi.getProductId());
            if (product != null) {
                product.setStock(product.getStock() + oi.getQuantity());
                product.setSales(Math.max(0,
                        (product.getSales() == null ? 0 : product.getSales()) - oi.getQuantity()));
                productMapper.updateById(product);
            }
        }
    }
}
