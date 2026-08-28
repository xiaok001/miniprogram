/**
 * 成员会话管理模块
 * 管理"当前操作的是哪个家庭成员"的本地会话状态
 * 不涉及微信登录/登出，不涉及云数据库改动
 */

const SESSION_KEY = 'memberSession';
const TIMEOUT_MS = 30 * 60 * 1000; // 30 分钟无操作超时

/**
 * 登录：写入会话
 */
function login(memberId, familyId) {
  try {
    const session = {
      currentMemberId: memberId,
      currentFamilyId: familyId,
      lastActiveAt: Date.now()
    };
    wx.setStorageSync(SESSION_KEY, session);
  } catch (e) {}
}

/**
 * 登出：清空会话
 */
function logout() {
  try {
    wx.removeStorageSync(SESSION_KEY);
  } catch (e) {}
}

/**
 * 读取当前会话
 * @returns {object|null} 会话对象或 null
 */
function getSession() {
  try {
    return wx.getStorageSync(SESSION_KEY) || null;
  } catch (e) {
    return null;
  }
}

/**
 * 更新 lastActiveAt（在关键交互处调用）
 */
function touch() {
  try {
    const session = wx.getStorageSync(SESSION_KEY);
    if (session) {
      session.lastActiveAt = Date.now();
      wx.setStorageSync(SESSION_KEY, session);
    }
  } catch (e) {}
}

/**
 * 检查会话是否已超时
 * @returns {boolean} true 表示已超时或无会话
 */
function checkExpired() {
  try {
    const session = wx.getStorageSync(SESSION_KEY);
    if (!session || !session.currentMemberId) return true;
    return (Date.now() - session.lastActiveAt) > TIMEOUT_MS;
  } catch (e) {
    return true;
  }
}

/**
 * 跳转到身份选择页（延迟执行，避免在 onShow 中与页面栈冲突）
 */
function goToPicker() {
  setTimeout(() => {
    wx.reLaunch({ url: '/pages/profile-picker/index' });
  }, 50);
}

/**
 * 登出并跳转到身份选择页
 */
function logoutAndRedirect() {
  logout();
  goToPicker();
}

/**
 * 退出登录：清空会话 + 重置家庭状态 → 回到首页重新初始化
 * 已绑定 openid 的成员会通过 initUserInfo 自动找回家庭，不需要邀请码
 */
function logoutToHome() {
  logout();
  const app = getApp();
  app.globalData.familyId = '';
  app.globalData.familyName = '';
  app.globalData.selfMemberId = '';
  app.globalData.selfMemberRole = '';
  app.globalData.currentMemberId = '';
  app.globalData.currentMemberName = '';
  app.globalData.currentMemberRole = '';
  setTimeout(() => {
    wx.reLaunch({ url: '/pages/home/index' });
  }, 50);
}

module.exports = {
  login,
  logout,
  getSession,
  touch,
  checkExpired,
  goToPicker,
  logoutAndRedirect,
  logoutToHome,
  TIMEOUT_MS
};
