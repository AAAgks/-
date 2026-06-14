package com.ecommerce.common;

import java.util.List;

/**
 * 分页响应结果
 */
public class PageResult<T> {

    private List<T> list;
    private Pagination pagination;

    public PageResult() {}

    public static <T> PageResult<T> of(List<T> list, long total, long page, long pageSize) {
        PageResult<T> result = new PageResult<>();
        result.list = list;
        Pagination pagination = new Pagination();
        pagination.total = total;
        pagination.page = page;
        pagination.pageSize = pageSize;
        pagination.totalPages = (long) Math.ceil((double) total / pageSize);
        result.pagination = pagination;
        return result;
    }

    public List<T> getList() { return list; }
    public Pagination getPagination() { return pagination; }
    public void setList(List<T> list) { this.list = list; }
    public void setPagination(Pagination pagination) { this.pagination = pagination; }

    public static class Pagination {
        private long total;
        private long page;
        private long pageSize;
        private long totalPages;

        public long getTotal() { return total; }
        public long getPage() { return page; }
        public long getPageSize() { return pageSize; }
        public long getTotalPages() { return totalPages; }
        public void setTotal(long total) { this.total = total; }
        public void setPage(long page) { this.page = page; }
        public void setPageSize(long pageSize) { this.pageSize = pageSize; }
        public void setTotalPages(long totalPages) { this.totalPages = totalPages; }
    }
}
