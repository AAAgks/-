package com.ecommerce.dto;

import jakarta.validation.constraints.Min;

public class CartUpdateRequest {

    @Min(value = 1, message = "数量至少为1")
    private Integer quantity;

    public Integer getQuantity() { return quantity; }
    public void setQuantity(Integer quantity) { this.quantity = quantity; }
}
