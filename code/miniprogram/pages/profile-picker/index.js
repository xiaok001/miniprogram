const app = getApp();
const { initUserInfo, isParent } = require('../../utils/auth');
const { getFamilyMembers } = require('../../utils/db');
const session = require('../../utils/session');
const { showToast } = require('../../utils/util');

Page({
  data: {
    familyName: '',
    members: [],
    isLoading: true
  },

  onLoad() {
    this.initAndLoad();
  },

  async initAndLoad() {
    // 确保已登录且有家庭
    if (!app.globalData.familyId) {
      const result = await initUserInfo(app);
      if (!result.success) {
        // 无家庭，跳转首页创建
        wx.reLaunch({ url: '/pages/home/index' });
        return;
      }
    }

    this.setData({ familyName: app.globalData.familyName });

    // 加载家庭成员
    try {
      const result = await getFamilyMembers(app.globalData.familyId);
      if (result.success) {
        // 个人设备场景：家长只能切换到孩子，不能切换成另一个家长
        const selfRole = app.globalData.selfMemberRole;
        if (selfRole === 'parent' || selfRole === 'grandparent') {
          const children = result.members.filter(m => m.role === 'child');
          this.setData({ members: children });
        } else {
          this.setData({ members: result.members });
        }
      }
    } catch (err) {
      console.error('加载成员失败:', err);
    }

    this.setData({ isLoading: false });
  },

  onSelectMember(e) {
    const { member } = e.currentTarget.dataset;

    // 写入会话
    session.login(member._id, app.globalData.familyId);

    // 更新 globalData
    app.globalData.currentMemberId = member._id;
    app.globalData.currentMemberName = member.name;
    app.globalData.currentMemberRole = member.role;

    // 跳转首页
    wx.reLaunch({ url: '/pages/home/index' });
  }
});
