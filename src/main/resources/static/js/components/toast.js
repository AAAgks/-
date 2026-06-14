/**
 * Toast 消息通知组件
 *
 * 轻量级消息提示，支持多种类型：
 * - success: 成功（绿色）
 * - error: 错误（红色）
 * - warning: 警告（黄色）
 * - info: 信息（蓝色）
 *
 * 使用方式：
 *   Toast.success('操作成功');
 *   Toast.error('操作失败');
 */

const Toast = {
  /**
   * 显示 Toast 消息
   * @param {string} message - 消息内容
   * @param {string} type - 消息类型
   * @param {number} duration - 显示时长（毫秒）
   */
  show(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${this.getIcon(type)}</span>
      <span class="toast-message">${message}</span>
    `;

    container.appendChild(toast);

    // 入场动画
    requestAnimationFrame(() => {
      toast.classList.add('toast-show');
    });

    // 自动移除
    setTimeout(() => {
      toast.classList.remove('toast-show');
      toast.classList.add('toast-hide');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  /** 成功提示 */
  success(message, duration) {
    this.show(message, 'success', duration);
  },

  /** 错误提示 */
  error(message, duration) {
    this.show(message, 'error', duration || 5000);
  },

  /** 警告提示 */
  warning(message, duration) {
    this.show(message, 'warning', duration || 4000);
  },

  /** 信息提示 */
  info(message, duration) {
    this.show(message, 'info', duration);
  },

  /** 获取类型对应的图标 */
  getIcon(type) {
    const icons = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️',
    };
    return icons[type] || 'ℹ️';
  },
};

window.Toast = Toast;
