const app = getApp();
const { isParent } = require('../../utils/auth');
const { showToast, showLoading, hideLoading, showConfirm } = require('../../utils/util');
const { clearAllCache } = require('../../utils/db');

Page({
  data: {
    isLoggedIn: false,
    isParent: false,
    currentMember: null,
    menuItems: [
      { id: 'tasks', icon: '📋', title: '任务配置', desc: '管理孩子的任务', url: '/pages/manage-tasks/index' },
      { id: 'rewards', icon: '🎁', title: '奖励配置', desc: '管理可兑换奖励', url: '/pages/manage-rewards/index' },
      { id: 'penalties', icon: '⚠️', title: '惩罚管理', desc: '配置惩罚项并触发扣分', url: '/pages/manage-penalties/index' },
      { id: 'members', icon: '👨‍👩‍👧‍👦', title: '成员管理', desc: '添加/编辑家庭成员', url: '/pages/manage-members/index' }
    ]
  },

  onShow() {
    const loggedIn = !!app.globalData.familyId;
    const parent = isParent(app);
    this.setData({
      isLoggedIn: loggedIn,
      isParent: parent,
      currentMember: {
        _id: app.globalData.currentMemberId,
        name: app.globalData.currentMemberName,
        role: app.globalData.currentMemberRole,
        points: 0
      }
    });

    // 同步 tabBar 文字（确保从任何 tab 进入都正确）
    wx.setTabBarItem({ index: 3, text: parent ? '管理' : '我的' });

    // 加载孩子积分
    if (loggedIn && !parent && app.globalData.currentMemberId) {
      this.loadChildPoints();
    }
  },

  async loadChildPoints() {
    try {
      const { getMyFamily } = require('../../utils/db');
      const result = await getMyFamily();
      if (result && result.success) {
        this.setData({ 'currentMember.points': result.points || 0 });
      }
    } catch (err) {}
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
  },

  goToShop() {
    wx.switchTab({ url: '/pages/shop/index' });
  },

  goToPoints() {
    wx.navigateTo({ url: '/pages/point-history/index' });
  },

  goToRedemptions() {
    wx.navigateTo({ url: '/pages/redemption-history/index' });
  },

  goToRanking() {
    wx.switchTab({ url: '/pages/ranking/index' });
  },

  async onClearData() {
    const confirmed = await showConfirm(
      '确定要清除所有测试数据吗？此操作不可恢复！',
      '⚠️ 危险操作'
    );
    if (!confirmed) return;

    const doubleConfirm = await showConfirm(
      '再次确认：将删除所有家庭、成员、任务、奖励、积分记录等全部数据',
      '最终确认'
    );
    if (!doubleConfirm) return;

    showLoading('清除中...');
    try {
      const { result } = await wx.cloud.callFunction({ name: 'clearAllData' });
      hideLoading();

      if (result.success) {
        const summary = Object.entries(result.results)
          .map(([name, r]) => `${name}: ${r.success ? r.deleted + '条' : '失败'}`)
          .join('\n');

        wx.showModal({
          title: '清除完成',
          content: summary,
          showCancel: false,
          success: () => {
            // 清除所有本地缓存
            clearAllCache();

            // 重置全局状态
            app.globalData.familyId = '';
            app.globalData.familyName = '';
            app.globalData.selfMemberId = '';
            app.globalData.selfMemberName = '';
            app.globalData.selfMemberRole = '';
            app.globalData.currentMemberId = '';
            app.globalData.currentMemberName = '';
            app.globalData.currentMemberRole = '';
            app.globalData.children = [];

            // 重置当前页面状态
            this.setData({
              isLoggedIn: false,
              isParent: false
            });

            wx.reLaunch({ url: '/pages/home/index' });
          }
        });
      } else {
        showToast('清除失败');
      }
    } catch (err) {
      hideLoading();
      showToast('清除失败');
    }
  }
});
