package com.ecommerce.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ecommerce.entity.Product;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface ProductMapper extends BaseMapper<Product> {

    /**
     * 查询单个商品（关联分类名称）
     */
    @Select("""
        SELECT p.*, c.name as category_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE p.id = #{id}
        """)
    Product selectByIdWithCategory(Long id);

    /**
     * 原子化扣减库存（防超卖）
     *
     * 使用 WHERE stock >= #{quantity} 条件确保只有在库存充足时才会执行更新，
     * 返回受影响行数：>0 表示扣减成功，==0 表示库存不足（已被并发请求消耗）。
     */
    @Update("UPDATE products SET stock = stock - #{quantity}, sales = sales + #{quantity} " +
            "WHERE id = #{id} AND stock >= #{quantity}")
    int deductStock(@Param("id") Long id, @Param("quantity") int quantity);

    /**
     * 原子化恢复库存（取消订单时使用）
     */
    @Update("UPDATE products SET stock = stock + #{quantity}, " +
            "sales = GREATEST(0, sales - #{quantity}) WHERE id = #{id}")
    int restoreStock(@Param("id") Long id, @Param("quantity") int quantity);
}
