const app = getApp();
const { showLoading, hideLoading, showToast, formatTimestamp } = require('../../utils/util');

Page({
  data: {
    familyId: '',
    memberId: '',
    records: [],
    isLoading: false,
    hasMore: true,
    page: 1,
    pageSize: 20,
    typeFilter: 'all',
    typeOptions: [
      { value: 'all', label: '全部' },
      { value: 'task_reward', label: '任务奖励' },
      { value: 'redemption', label: '兑换' },
      { value: 'penalty', label: '惩罚' },
      { value: 'manual_adjust', label: '手动调整' }
    ]
  },

  onLoad() {
    this.setData({
      familyId: app.globalData.familyId,
      memberId: app.globalData.currentMemberId
    });
    this.loadRecords();
  },

  async loadRecords() {
    if (this.data.isLoading) return;

    this.setData({ isLoading: true });
    showLoading();

    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handlePointRecords',
        data: {
          action: 'list',
          familyId: this.data.familyId,
          memberId: this.data.memberId,
          page: this.data.page,
          pageSize: this.data.pageSize
        }
      });

      if (result.success) {
        let filtered = result.records;
        // 前端类型筛选
        if (this.data.typeFilter !== 'all') {
          filtered = filtered.filter(r => r.type === this.data.typeFilter);
        }

        const formattedRecords = filtered.map(r => ({
          ...r,
          createdAtFormatted: formatTimestamp(r.createdAt),
          typeLabel: this.getTypeLabel(r.type),
          typeClass: this.getTypeClass(r.type)
        }));

        if (this.data.page === 1) {
          this.setData({ records: formattedRecords });
        } else {
          this.setData({ records: [...this.data.records, ...formattedRecords] });
        }

        this.setData({
          hasMore: result.records.length >= this.data.pageSize
        });
      }
    } catch (err) {
      showToast('加载失败');
    }

    this.setData({ isLoading: false });
    hideLoading();
  },

  getTypeLabel(type) {
    const labels = {
      task_reward: '任务奖励',
      redemption: '兑换',
      penalty: '惩罚',
      manual_adjust: '手动调整'
    };
    return labels[type] || type;
  },

  getTypeClass(type) {
    const classes = {
      task_reward: 'type-reward',
      redemption: 'type-redemption',
      penalty: 'type-penalty',
      manual_adjust: 'type-adjust'
    };
    return classes[type] || '';
  },

  changeFilter(e) {
    const { type } = e.currentTarget.dataset;
    this.setData({
      typeFilter: type,
      page: 1,
      records: []
    });
    this.loadRecords();
  },

  loadMore() {
    if (!this.data.hasMore || this.data.isLoading) return;
    this.setData({ page: this.data.page + 1 });
    this.loadRecords();
  },

  onReachBottom() {
    this.loadMore();
  }
});
