package com.ecommerce.dto;

public class OrderCreateRequest {

    private String address;
    private String remark;

    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getRemark() { return remark; }
    public void setRemark(String remark) { this.remark = remark; }
}
