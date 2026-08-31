const app = getApp();
const { isParent } = require('../../utils/auth');
const { showToast, showLoading, hideLoading, showConfirm } = require('../../utils/util');
const { clearAllCache, getMyFamily, leaveFamily } = require('../../utils/db');
const session = require('../../utils/session');

Page({
  data: {
    isLoggedIn: false,
    isParent: false,
    currentMember: null,
    menuItems: [
      { id: 'tasks', icon: '📋', title: '任务配置', desc: '管理孩子的任务', url: '/pages/manage-tasks/index' },
      { id: 'rewards', icon: '🎁', title: '奖励配置', desc: '管理可兑换奖励', url: '/pages/manage-rewards/index' },
      { id: 'penalties', icon: '⚠️', title: '惩罚管理', desc: '配置惩罚项并触发扣分', url: '/pages/manage-penalties/index' },
      { id: 'members', icon: '👨‍👩‍👧‍👦', title: '成员管理', desc: '添加/编辑家庭成员', url: '/pages/manage-members/index' },
      { id: 'guide', icon: '📖', title: '使用指南', desc: '功能介绍与新手玩法说明', url: '/pages/guide/index' }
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

    // 主动刷新自定义 tabBar 高亮状态
    this.getTabBar && this.getTabBar().setActive('settings');

    // 加载孩子积分
    if (loggedIn && !parent && app.globalData.currentMemberId) {
      this.loadChildPoints();
    }
  },

  async loadChildPoints() {
    try {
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

  goToGuide() {
    wx.navigateTo({ url: '/pages/guide/index' });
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
            app.globalData.familyMembers = [];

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
  },

  // 退出当前家庭
  async onLeaveFamily() {
    const confirmed = await showConfirm(
      '退出后您的微信将与当前家庭解绑，可重新创建或加入新家庭。确定退出吗？',
      '退出家庭'
    );
    if (!confirmed) return;

    showLoading('正在退出...');
    try {
      const result = await leaveFamily();
      hideLoading();

      if (result && result.success) {
        session.logout();
        clearAllCache();

        app.globalData.familyId = '';
        app.globalData.familyName = '';
        app.globalData.selfMemberId = '';
        app.globalData.selfMemberName = '';
        app.globalData.selfMemberRole = '';
        app.globalData.currentMemberId = '';
        app.globalData.currentMemberName = '';
        app.globalData.currentMemberRole = '';
        app.globalData.familyMembers = [];

        showToast(result.dissolved ? '家庭已解散' : '已退出家庭');
        setTimeout(() => {
          wx.reLaunch({ url: '/pages/home/index' });
        }, 300);
      } else {
        showToast((result && result.error) || '退出失败');
      }
    } catch (err) {
      hideLoading();
      showToast('退出失败，请重试');
    }
  }
});
