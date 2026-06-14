package com.ecommerce.service;

import com.ecommerce.common.UserContext;
import com.ecommerce.dto.CartAddRequest;
import com.ecommerce.entity.CartItem;
import com.ecommerce.entity.Product;
import com.ecommerce.exception.BusinessException;
import com.ecommerce.mapper.CartItemMapper;
import com.ecommerce.mapper.ProductMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class CartService {

    private final CartItemMapper cartItemMapper;
    private final ProductMapper productMapper;

    public CartService(CartItemMapper cartItemMapper, ProductMapper productMapper) {
        this.cartItemMapper = cartItemMapper;
        this.productMapper = productMapper;
    }

    /**
     * 获取购物车列表
     */
    public Map<String, Object> getCart() {
        Long userId = UserContext.getUserId();
        List<CartItem> items = cartItemMapper.selectByUserId(userId);

        BigDecimal totalAmount = BigDecimal.ZERO;
        int totalCount = 0;
        for (CartItem item : items) {
            if (item.getSubtotal() != null) {
                totalAmount = totalAmount.add(item.getSubtotal());
            }
            totalCount += item.getQuantity();
        }
        // 四舍五入到分
        totalAmount = totalAmount.setScale(2, RoundingMode.HALF_UP);

        Map<String, Object> data = new HashMap<>();
        data.put("items", items);
        data.put("totalAmount", totalAmount);
        data.put("totalCount", totalCount);
        return data;
    }

    /**
     * 添加到购物车
     * - 如果商品已在购物车中，累加数量
     * - 否则新增记录
     */
    @Transactional
    public void addToCart(CartAddRequest req) {
        Long userId = UserContext.getUserId();

        // 检查商品是否存在且有库存
        Product product = productMapper.selectById(req.getProductId());
        if (product == null) {
            throw new BusinessException(404, "商品不存在");
        }
        if (product.getStock() < req.getQuantity()) {
            throw new BusinessException(400, "商品库存不足");
        }

        // 检查购物车是否已有该商品
        CartItem existing = cartItemMapper.selectByUserIdAndProductId(userId, req.getProductId());
        if (existing != null) {
            int newQty = existing.getQuantity() + req.getQuantity();
            if (newQty > product.getStock()) {
                throw new BusinessException(400,
                        "库存不足，购物车已有 " + existing.getQuantity() + " 件，库存仅 " + product.getStock() + " 件");
            }
            existing.setQuantity(newQty);
            cartItemMapper.updateById(existing);
        } else {
            CartItem item = new CartItem();
            item.setUserId(userId);
            item.setProductId(req.getProductId());
            item.setQuantity(req.getQuantity());
            cartItemMapper.insert(item);
        }
    }

    /**
     * 更新购物车商品数量
     */
    @Transactional
    public void updateQuantity(Long cartItemId, int quantity) {
        Long userId = UserContext.getUserId();
        CartItem item = cartItemMapper.selectById(cartItemId);
        if (item == null || !item.getUserId().equals(userId)) {
            throw new BusinessException(404, "购物车项不存在");
        }

        Product product = productMapper.selectById(item.getProductId());
        if (quantity > product.getStock()) {
            throw new BusinessException(400, "库存不足，仅剩 " + product.getStock() + " 件");
        }

        item.setQuantity(quantity);
        cartItemMapper.updateById(item);
    }

    /**
     * 删除购物车商品
     */
    public void removeItem(Long cartItemId) {
        Long userId = UserContext.getUserId();
        CartItem item = cartItemMapper.selectById(cartItemId);
        if (item == null || !item.getUserId().equals(userId)) {
            throw new BusinessException(404, "购物车项不存在");
        }
        cartItemMapper.deleteById(cartItemId);
    }

    /**
     * 清空购物车
     */
    public void clearCart() {
        cartItemMapper.deleteByUserId(UserContext.getUserId());
    }
}
