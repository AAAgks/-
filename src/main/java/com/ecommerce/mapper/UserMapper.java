package com.ecommerce.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ecommerce.entity.User;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface UserMapper extends BaseMapper<User> {
    // MyBatis Plus BaseMapper 已提供常用 CRUD 方法
    // 自定义查询可使用 LambdaQueryWrapper 或 XML/注解 SQL
}
