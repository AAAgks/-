package com.ecommerce.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ecommerce.entity.CartItem;
import org.apache.ibatis.annotations.*;

import java.util.List;

@Mapper
public interface CartItemMapper extends BaseMapper<CartItem> {

    /**
     * 查询用户购物车（关联商品信息）
     */
    @Select("""
        SELECT ci.id, ci.user_id, ci.product_id, ci.quantity, ci.created_at as added_at,
               p.name as product_name, p.price, p.image, p.stock,
               (p.price * ci.quantity) as subtotal
        FROM cart_items ci
        JOIN products p ON ci.product_id = p.id
        WHERE ci.user_id = #{userId}
        ORDER BY ci.created_at DESC
        """)
    @Results({
            @Result(column = "user_id", property = "userId"),
            @Result(column = "product_id", property = "productId"),
            @Result(column = "created_at", property = "createdAt"),
            @Result(column = "product_name", property = "productName"),
            @Result(column = "added_at", property = "addedAt"),
    })
    List<CartItem> selectByUserId(Long userId);

    /**
     * 根据用户ID和商品ID查询购物车项
     */
    @Select("SELECT * FROM cart_items WHERE user_id = #{userId} AND product_id = #{productId}")
    CartItem selectByUserIdAndProductId(@Param("userId") Long userId,
                                         @Param("productId") Long productId);

    /**
     * 清空用户购物车
     */
    @Delete("DELETE FROM cart_items WHERE user_id = #{userId}")
    int deleteByUserId(Long userId);
}
