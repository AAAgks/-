package com.ecommerce.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ecommerce.entity.OrderItem;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface OrderItemMapper extends BaseMapper<OrderItem> {

    @Select("SELECT * FROM order_items WHERE order_id = #{orderId}")
    List<OrderItem> selectByOrderId(Long orderId);

    /**
     * 批量查询订单明细（避免 N+1 查询）
     */
    @Select("<script>" +
            "SELECT * FROM order_items WHERE order_id IN " +
            "<foreach collection='orderIds' item='id' open='(' separator=',' close=')'>#{id}</foreach>" +
            " ORDER BY id ASC" +
            "</script>")
    List<OrderItem> selectByOrderIds(@Param("orderIds") List<Long> orderIds);

    /**
     * 批量插入订单明细
     */
    @Insert("<script>" +
            "INSERT INTO order_items (order_id, product_id, product_name, product_price, quantity) VALUES " +
            "<foreach collection='list' item='item' separator=','>" +
            "(#{item.orderId}, #{item.productId}, #{item.productName}, #{item.productPrice}, #{item.quantity})" +
            "</foreach>" +
            "</script>")
    int insertBatch(@Param("list") List<OrderItem> items);
}
