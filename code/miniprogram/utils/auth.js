/**
 * 身份校验相关工具函数
 */

/**
 * 校验当前用户是否为家长/长辈角色（拥有管理权限）
 */
function isParent(app) {
  return app.globalData.selfMemberRole === 'parent' || app.globalData.selfMemberRole === 'grandparent';
}

/**
 * 校验当前用户是否为孩子角色
 */
function isChild(app) {
  return app.globalData.selfMemberRole === 'child';
}

/**
 * 获取当前操作成员信息
 */
function getCurrentMember(app) {
  return {
    memberId: app.globalData.currentMemberId,
    memberName: app.globalData.currentMemberName,
    memberRole: app.globalData.currentMemberRole
  };
}

/**
 * 切换当前操作成员
 */
function switchMember(app, member) {
  app.globalData.currentMemberId = member._id;
  app.globalData.currentMemberName = member.name;
  app.globalData.currentMemberRole = member.role;
}

/**
 * 初始化用户身份（登录 + 获取家庭信息）
 */
async function initUserInfo(app) {
  try {
    const { result } = await wx.cloud.callFunction({
      name: 'handleAuth',
      data: { action: 'login' }
    });

    if (!result.success) {
      return { success: false, needCreateFamily: true };
    }

    app.globalData.openid = result.openid;
    app.globalData.familyId = result.familyId;
    app.globalData.familyName = result.familyName;
    app.globalData.selfMemberId = result.memberId;
    app.globalData.selfMemberRole = result.role;

    // 默认操作自己
    app.globalData.currentMemberId = result.memberId;
    app.globalData.currentMemberName = result.memberName;
    app.globalData.currentMemberRole = result.role;

    return { success: true, ...result };
  } catch (err) {
    console.error('登录失败:', err);
    return { success: false, error: err };
  }
}

module.exports = {
  isParent,
  isChild,
  getCurrentMember,
  switchMember,
  initUserInfo
};
