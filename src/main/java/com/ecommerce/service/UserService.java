package com.ecommerce.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.ecommerce.common.JwtUtils;
import com.ecommerce.dto.LoginRequest;
import com.ecommerce.dto.RegisterRequest;
import com.ecommerce.entity.User;
import com.ecommerce.exception.BusinessException;
import com.ecommerce.mapper.UserMapper;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;

@Service
public class UserService extends ServiceImpl<UserMapper, User> {

    private final JwtUtils jwtUtils;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    // 不注入 Spring Security 的 PasswordEncoder 以避免自动配置
    public UserService(JwtUtils jwtUtils) {
        this.jwtUtils = jwtUtils;
    }

    /**
     * 用户注册
     * 1. 校验用户名唯一性
     * 2. BCrypt 加密密码
     * 3. 保存用户
     */
    @Transactional
    public Map<String, Object> register(RegisterRequest req) {
        // 检查用户名是否已存在
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getUsername, req.getUsername());
        if (this.count(wrapper) > 0) {
            throw new BusinessException(409, "该用户名已被注册");
        }

        // 创建用户
        User user = new User();
        user.setUsername(req.getUsername());
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setEmail(req.getEmail() != null ? req.getEmail() : "");
        user.setPhone(req.getPhone() != null ? req.getPhone() : "");
        this.save(user);

        Map<String, Object> data = new HashMap<>();
        data.put("user", userInfo(user));
        return data;
    }

    /**
     * 用户登录
     * 1. 根据用户名查找用户
     * 2. BCrypt 验证密码
     * 3. 生成 JWT Token
     */
    public Map<String, Object> login(LoginRequest req) {
        // 查找用户
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getUsername, req.getUsername());
        User user = this.getOne(wrapper);

        if (user == null) {
            throw new BusinessException(401, "用户名或密码错误");
        }

        // 验证密码
        if (!passwordEncoder.matches(req.getPassword(), user.getPassword())) {
            throw new BusinessException(401, "用户名或密码错误");
        }

        // 生成 Token
        String token = jwtUtils.generateToken(user.getId(), user.getUsername());

        Map<String, Object> data = new HashMap<>();
        data.put("token", token);
        data.put("user", userInfo(user));
        return data;
    }

    /**
     * 获取用户信息（脱敏）
     */
    public Map<String, Object> getUserInfo(Long userId) {
        User user = this.getById(userId);
        if (user == null) {
            throw new BusinessException(404, "用户不存在");
        }
        Map<String, Object> data = new HashMap<>();
        data.put("user", userInfo(user));
        return data;
    }

    /**
     * 更新用户信息
     */
    @Transactional
    public Map<String, Object> updateProfile(Long userId, String email, String phone, String address) {
        User user = this.getById(userId);
        if (user == null) {
            throw new BusinessException(404, "用户不存在");
        }
        if (email != null) user.setEmail(email);
        if (phone != null) user.setPhone(phone);
        if (address != null) user.setAddress(address);
        this.updateById(user);
        return getUserInfo(userId);
    }

    /**
     * 构建安全的用户信息（排除密码）
     */
    private Map<String, Object> userInfo(User user) {
        Map<String, Object> info = new HashMap<>();
        info.put("id", user.getId());
        info.put("username", user.getUsername());
        info.put("email", user.getEmail());
        info.put("phone", user.getPhone());
        info.put("address", user.getAddress());
        info.put("createdAt", user.getCreatedAt());
        return info;
    }
}
