package com.ecommerce;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * 优选商城 - Spring Boot 3 应用入口
 *
 * 启动后访问 http://localhost:8080 即可进入前端页面。
 * 前端静态资源位于 src/main/resources/static/，由 Spring Boot 自动托管。
 */
@SpringBootApplication
@MapperScan("com.ecommerce.mapper")
public class EcommerceApplication {

    public static void main(String[] args) {
        SpringApplication.run(EcommerceApplication.class, args);
    }
}
