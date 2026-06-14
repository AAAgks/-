/**
 * 统一响应格式工具
 * 所有 API 返回数据遵循统一结构，便于前端统一处理
 *
 * 成功响应格式：
 * { code: 200, message: 'success', data: {...} }
 *
 * 错误响应格式：
 * { code: 4xx/5xx, message: '错误描述', data: null }
 */

class ResponseUtil {
  /**
   * 成功响应
   * @param {Object} res - Express response 对象
   * @param {*} data - 返回数据
   * @param {string} message - 提示信息
   * @param {number} code - HTTP 状态码
   */
  static success(res, data = null, message = 'success', code = 200) {
    return res.status(code).json({
      code,
      message,
      data,
    });
  }

  /**
   * 分页成功响应
   */
  static paginate(res, { list, total, page, pageSize }) {
    return res.status(200).json({
      code: 200,
      message: 'success',
      data: {
        list,
        pagination: {
          total,
          page,
          pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      },
    });
  }

  /**
   * 错误响应
   * @param {Object} res - Express response 对象
   * @param {string} message - 错误描述
   * @param {number} code - HTTP 状态码
   */
  static error(res, message = '服务器内部错误', code = 500) {
    return res.status(code).json({
      code,
      message,
      data: null,
    });
  }

  /**
   * 参数校验失败
   */
  static badRequest(res, message = '请求参数错误') {
    return this.error(res, message, 400);
  }

  /**
   * 未授权
   */
  static unauthorized(res, message = '未登录或 token 已过期') {
    return this.error(res, message, 401);
  }

  /**
   * 资源不存在
   */
  static notFound(res, message = '资源不存在') {
    return this.error(res, message, 404);
  }
}

module.exports = ResponseUtil;
