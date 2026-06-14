package com.ecommerce.controller;

import com.ecommerce.common.Result;
import com.ecommerce.dto.CartAddRequest;
import com.ecommerce.dto.CartUpdateRequest;
import com.ecommerce.service.CartService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    /** GET /api/cart - 购物车列表 */
    @GetMapping
    public Result<Map<String, Object>> getCart() {
        return Result.ok(cartService.getCart());
    }

    /** POST /api/cart - 添加到购物车 */
    @PostMapping
    public Result<Void> addToCart(@Valid @RequestBody CartAddRequest req) {
        cartService.addToCart(req);
        return Result.ok(null, "已添加到购物车");
    }

    /** PUT /api/cart/{id} - 更新数量 */
    @PutMapping("/{id}")
    public Result<Void> updateQuantity(@PathVariable Long id,
                                        @Valid @RequestBody CartUpdateRequest req) {
        cartService.updateQuantity(id, req.getQuantity());
        return Result.ok(null, "购物车已更新");
    }

    /** DELETE /api/cart/{id} - 删除商品 */
    @DeleteMapping("/{id}")
    public Result<Void> removeItem(@PathVariable Long id) {
        cartService.removeItem(id);
        return Result.ok(null, "已从购物车移除");
    }

    /** DELETE /api/cart - 清空购物车 */
    @DeleteMapping
    public Result<Void> clearCart() {
        cartService.clearCart();
        return Result.ok(null, "购物车已清空");
    }
}
