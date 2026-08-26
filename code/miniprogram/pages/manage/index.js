const app = getApp();
const { isParent } = require('../../utils/auth');
const { showToast } = require('../../utils/util');

Page({
  data: {
    isLoggedIn: false,
    isParent: false,
    menuItems: [
      { id: 'tasks', icon: '📋', title: '任务配置', desc: '管理孩子的任务', url: '/pages/manage-tasks/index' },
      { id: 'rewards', icon: '🎁', title: '奖励配置', desc: '管理可兑换奖励', url: '/pages/manage-rewards/index' },
      { id: 'penalties', icon: '⚠️', title: '惩罚管理', desc: '配置惩罚项并触发扣分', url: '/pages/manage-penalties/index' },
      { id: 'members', icon: '👨‍👩‍👧‍👦', title: '成员管理', desc: '添加/编辑家庭成员', url: '/pages/manage-members/index' }
    ]
  },

  onShow() {
    this.setData({
      isLoggedIn: !!app.globalData.familyId,
      isParent: isParent(app)
    });
  },

  goToCreateFamily() {
    wx.navigateTo({ url: '/pages/manage-members/index?action=create' });
  },

  onMenuTap(e) {
    const { item } = e.currentTarget.dataset;

    if (!this.data.isParent) {
      showToast('仅家长可访问管理功能');
      return;
    }

    wx.navigateTo({ url: item.url });
  }
});
