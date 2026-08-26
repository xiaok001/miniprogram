const app = getApp();
const { showLoading, hideLoading, showToast, showSuccess } = require('../../utils/util');

Page({
  data: {
    familyId: '',
    rewards: [],
    isLoading: true,
    showAddForm: false,
    newReward: {
      title: '',
      costPoints: 30,
      icon: '🎁'
    },
    iconOptions: ['🎁', '📺', '🎮', '🍦', '🎪', '🎨', '📱', '⭐', '🌟', '💎', '🎵', '🚲']
  },

  onLoad() {
    this.setData({ familyId: app.globalData.familyId });
  },

  onShow() {
    this.loadRewards();
  },

  async loadRewards() {
    this.setData({ isLoading: true });
    showLoading();

    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleRewards',
        data: { action: 'list', familyId: this.data.familyId }
      });

      if (result.success) {
        this.setData({ rewards: result.rewards });
      }
    } catch (err) {
      showToast('加载失败');
    }

    this.setData({ isLoading: false });
    hideLoading();
  },

  showAddReward() {
    this.setData({
      showAddForm: true,
      newReward: { title: '', costPoints: 30, icon: '🎁' }
    });
  },

  hideAddForm() {
    this.setData({ showAddForm: false });
  },

  onTitleInput(e) {
    this.setData({ 'newReward.title': e.detail.value });
  },

  onCostInput(e) {
    this.setData({ 'newReward.costPoints': parseInt(e.detail.value) || 0 });
  },

  selectIcon(e) {
    const { icon } = e.currentTarget.dataset;
    this.setData({ 'newReward.icon': icon });
  },

  async addReward() {
    const { newReward, familyId } = this.data;

    if (!newReward.title.trim()) {
      showToast('请输入奖励名称');
      return;
    }

    if (newReward.costPoints <= 0) {
      showToast('兑换积分必须大于 0');
      return;
    }

    showLoading('添加中...');
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleRewards',
        data: {
          action: 'add',
          familyId,
          title: newReward.title,
          costPoints: newReward.costPoints,
          icon: newReward.icon
        }
      });

      if (result.success) {
        showSuccess('已添加');
        this.setData({ showAddForm: false });
        await this.loadRewards();
      } else {
        showToast(result.error || '添加失败');
      }
    } catch (err) {
      showToast('添加失败');
    }
    hideLoading();
  },

  async toggleReward(e) {
    const { reward } = e.currentTarget.dataset;
    const newStatus = reward.status === 'enabled' ? 'disabled' : 'enabled';

    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleRewards',
        data: {
          action: 'toggle',
          familyId: this.data.familyId,
          rewardId: reward._id,
          status: newStatus
        }
      });

      if (result.success) {
        await this.loadRewards();
      }
    } catch (err) {
      showToast('操作失败');
    }
  }
});
