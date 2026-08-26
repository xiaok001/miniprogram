/**
 * 通用工具函数
 */

/**
 * 格式化日期为 YYYY-MM-DD
 */
function formatDate(date) {
  const d = date || new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 获取本周一日期
 */
function getMonday() {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(now.setDate(diff));
  return formatDate(monday);
}

/**
 * 格式化时间戳为可读字符串
 */
function formatTimestamp(timestamp) {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hour = String(d.getHours()).padStart(2, '0');
  const minute = String(d.getMinutes()).padStart(2, '0');
  return `${month}-${day} ${hour}:${minute}`;
}

/**
 * 防抖函数
 */
function debounce(fn, delay = 300) {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * 显示加载提示
 */
function showLoading(title = '加载中...') {
  wx.showLoading({ title, mask: true });
}

/**
 * 隐藏加载提示
 */
function hideLoading() {
  wx.hideLoading();
}

/**
 * 显示轻提示
 */
function showToast(title, icon = 'none') {
  wx.showToast({ title, icon, duration: 2000 });
}

/**
 * 显示成功提示
 */
function showSuccess(title) {
  wx.showToast({ title, icon: 'success', duration: 1500 });
}

/**
 * 显示确认对话框
 */
function showConfirm(content, title = '提示') {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      confirmColor: '#FF7A59',
      success: (res) => resolve(res.confirm)
    });
  });
}

/**
 * 根据角色获取默认头像 emoji
 */
function getDefaultAvatarEmoji(role) {
  return role === 'parent' ? '👨' : '👦';
}

/**
 * 根据排名获取奖牌 emoji
 */
function getRankMedal(rank) {
  const medals = ['🥇', '🥈', '🥉'];
  return rank <= 3 ? medals[rank - 1] : `#${rank}`;
}

module.exports = {
  formatDate,
  getMonday,
  formatTimestamp,
  debounce,
  showLoading,
  hideLoading,
  showToast,
  showSuccess,
  showConfirm,
  getDefaultAvatarEmoji,
  getRankMedal
};
