package com.ecommerce.config;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.ecommerce.entity.Category;
import com.ecommerce.entity.Product;
import com.ecommerce.entity.User;
import com.ecommerce.mapper.CategoryMapper;
import com.ecommerce.mapper.ProductMapper;
import com.ecommerce.mapper.UserMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

/**
 * 应用启动时的数据初始化
 *
 * 在 H2 数据库的 SQL 脚本执行后运行，确保：
 * 1. 测试用户密码使用 BCrypt 正确加密
 * 2. 所有种子数据完整
 */
@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserMapper userMapper;
    private final CategoryMapper categoryMapper;
    private final ProductMapper productMapper;

    public DataInitializer(UserMapper userMapper, CategoryMapper categoryMapper,
                           ProductMapper productMapper) {
        this.userMapper = userMapper;
        this.categoryMapper = categoryMapper;
        this.productMapper = productMapper;
    }

    @Override
    public void run(String... args) {
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        initUsers(encoder);
        initCategories();
        initProducts();
        log.info("数据初始化完成");
    }

    /**
     * 初始化测试用户
     * 确保 testuser/123456 可用
     */
    private void initUsers(BCryptPasswordEncoder encoder) {
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getUsername, "testuser");
        if (userMapper.selectCount(wrapper) == 0) {
            User user = new User();
            user.setUsername("testuser");
            user.setPassword(encoder.encode("123456"));
            user.setEmail("test@example.com");
            user.setPhone("13800138000");
            user.setAddress("北京市朝阳区");
            userMapper.insert(user);
            log.info("测试用户已创建: testuser / 123456");
        }
    }

    /**
     * 初始化商品分类
     */
    private void initCategories() {
        if (categoryMapper.selectCount(null) == 0) {
            String[][] cats = {
                    {"电子产品", "手机、电脑、数码配件等"},
                    {"服装鞋帽", "男女服装、鞋类、帽子等"},
                    {"食品饮料", "零食、饮品、生鲜等"},
                    {"家居生活", "家具、厨具、日用品等"},
                    {"图书教育", "书籍、教材、文具等"},
            };
            for (String[] cat : cats) {
                Category c = new Category();
                c.setName(cat[0]);
                c.setDescription(cat[1]);
                categoryMapper.insert(c);
            }
            log.info("商品分类已初始化: {} 条", cats.length);
        }
    }

    /**
     * 初始化商品数据
     */
    private void initProducts() {
        if (productMapper.selectCount(null) == 0) {
            Object[][] products = {
                    {"iPhone 15 Pro Max", "Apple 最新旗舰手机，A17 Pro 芯片，钛金属设计", 9999.00, "📱", 1L, 100, 256},
                    {"MacBook Pro 14\"", "M3 Pro 芯片，18GB 内存，512GB 存储", 14999.00, "💻", 1L, 50, 128},
                    {"AirPods Pro 2", "主动降噪，自适应音频，USB-C 充电", 1899.00, "🎧", 1L, 200, 512},
                    {"Nike Air Max 270", "经典气垫跑鞋，舒适透气", 899.00, "👟", 2L, 300, 89},
                    {"Levi's 501 经典牛仔裤", "原色牛仔，直筒版型", 599.00, "👖", 2L, 150, 67},
                    {"三只松鼠坚果礼盒", "每日坚果混合装，30袋", 139.00, "🥜", 3L, 500, 1024},
                    {"星巴克咖啡豆", "深度烘焙，阿拉比卡咖啡豆 1kg", 198.00, "☕", 3L, 200, 345},
                    {"MUJI 超声波香薰机", "静音加湿，定时功能，LED 暖光", 350.00, "🕯️", 4L, 80, 234},
                    {"人体工学办公椅", "可调节腰靠，透气网布，承重150kg", 1299.00, "💺", 4L, 30, 56},
                    {"《JavaScript 高级程序设计》", "第4版，前端开发权威指南", 129.00, "📚", 5L, 400, 789},
                    {"《深入理解计算机系统》", "CS:APP 第三版，程序员必读经典", 139.00, "📖", 5L, 350, 456},
                    {"iPad Air M2", "11英寸 Liquid Retina 显示屏，支持 Apple Pencil", 4799.00, "📲", 1L, 80, 178},
            };
            for (Object[] p : products) {
                Product prod = new Product();
                prod.setName((String) p[0]);
                prod.setDescription((String) p[1]);
                prod.setPrice(BigDecimal.valueOf((Double) p[2]));
                prod.setImage((String) p[3]);
                prod.setCategoryId((Long) p[4]);
                prod.setStock((Integer) p[5]);
                prod.setSales((Integer) p[6]);
                productMapper.insert(prod);
            }
            log.info("商品数据已初始化: {} 件", products.length);
        }
    }
}
