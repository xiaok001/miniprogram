const app = getApp();
const { showLoading, hideLoading, showToast } = require('../../utils/util');

Page({
  data: {
    ranking: [],
    isLoading: true
  },

  onShow() {
    this.getTabBar && this.getTabBar().setActive('trophy');
    this.loadRanking();
  },

  async loadRanking() {
    this.setData({ isLoading: true });
    showLoading();

    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleFamilyRanking',
        data: { familyId: app.globalData.familyId }
      });

      if (result.success) {
        this.setData({ ranking: result.ranking });
      }
    } catch (err) {
      console.error('加载排行榜失败:', err);
      showToast('加载失败');
    }

    this.setData({ isLoading: false });
    hideLoading();
  },

  getRankMedal(rank) {
    const medals = ['🥇', '🥈', '🥉'];
    return rank <= 3 ? medals[rank - 1] : `#${rank}`;
  }
});
