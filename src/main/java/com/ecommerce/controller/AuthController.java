package com.ecommerce.controller;

import com.ecommerce.common.Result;
import com.ecommerce.common.UserContext;
import com.ecommerce.dto.LoginRequest;
import com.ecommerce.dto.RegisterRequest;
import com.ecommerce.service.UserService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;

    public AuthController(UserService userService) {
        this.userService = userService;
    }

    /**
     * POST /api/auth/register - 用户注册
     */
    @PostMapping("/register")
    public Result<Map<String, Object>> register(@Valid @RequestBody RegisterRequest req) {
        return Result.ok(userService.register(req), "注册成功");
    }

    /**
     * POST /api/auth/login - 用户登录
     */
    @PostMapping("/login")
    public Result<Map<String, Object>> login(@Valid @RequestBody LoginRequest req) {
        return Result.ok(userService.login(req), "登录成功");
    }

    /**
     * GET /api/auth/me - 获取当前用户信息（需登录）
     */
    @GetMapping("/me")
    public Result<Map<String, Object>> getMe() {
        return Result.ok(userService.getUserInfo(UserContext.getUserId()));
    }

    /**
     * PUT /api/auth/profile - 更新用户信息（需登录）
     */
    @PutMapping("/profile")
    public Result<Map<String, Object>> updateProfile(
            @RequestParam(required = false) String email,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) String address) {
        return Result.ok(
                userService.updateProfile(UserContext.getUserId(), email, phone, address),
                "个人信息更新成功");
    }
}
