const app = getApp();
const { showLoading, hideLoading, showToast, showSuccess, showConfirm } = require('../../utils/util');
const { getRewards, redeemReward } = require('../../utils/db');

Page({
  data: {
    rewards: [],
    currentMember: null,
    isLoading: true
  },

  onShow() {
    this.getTabBar && this.getTabBar().setActive('gift');
    this.loadData();
  },

  async loadData() {
    this.setData({ isLoading: true });
    showLoading();

    try {
      const currentMember = {
        _id: app.globalData.currentMemberId,
        name: app.globalData.currentMemberName,
        role: app.globalData.currentMemberRole,
        points: 0
      };

      // 获取成员积分
      const { result: memberResult } = await wx.cloud.callFunction({
        name: 'handleAuth',
        data: { action: 'getMyInfo' }
      });

      if (memberResult.success) {
        currentMember.points = memberResult.points || 0;
      }

      const rewardResult = await getRewards(app.globalData.familyId);

      this.setData({
        rewards: rewardResult.success ? rewardResult.rewards.filter(r => r.status === 'enabled') : [],
        currentMember,
        isLoading: false
      });
    } catch (err) {
      console.error('加载失败:', err);
      this.setData({ isLoading: false });
    }

    hideLoading();
  },

  async onRedeem(e) {
    const { reward } = e.currentTarget.dataset;
    const { currentMember } = this.data;

    if (currentMember.points < reward.costPoints) {
      showToast('积分不足');
      return;
    }

    const confirmed = await showConfirm(
      `确定用 ${reward.costPoints} 积分兑换「${reward.title}」吗？`
    );

    if (!confirmed) return;

    showLoading('兑换中...');
    try {
      const result = await redeemReward(
        currentMember._id,
        reward._id,
        app.globalData.familyId
      );

      hideLoading();
      if (result.success) {
        showSuccess('兑换成功');
        this.setData({ 'currentMember.points': result.newBalance });
      } else {
        showToast(result.error || '兑换失败');
      }
    } catch (err) {
      hideLoading();
      showToast('兑换失败');
    }
  }
});
