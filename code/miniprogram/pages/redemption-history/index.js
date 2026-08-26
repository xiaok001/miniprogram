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
    statusFilter: 'all',
    statusOptions: [
      { value: 'all', label: '全部' },
      { value: 'pending', label: '待审核' },
      { value: 'approved', label: '已通过' },
      { value: 'rejected', label: '已拒绝' }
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
        name: 'handleRedemptions',
        data: {
          action: 'history',
          familyId: this.data.familyId,
          memberId: this.data.memberId,
          page: this.data.page,
          pageSize: this.data.pageSize
        }
      });

      if (result.success) {
        const formattedRecords = result.records.map(r => ({
          ...r,
          createdAtFormatted: formatTimestamp(r.createdAt),
          statusLabel: this.getStatusLabel(r.status),
          statusClass: r.status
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

  getStatusLabel(status) {
    const labels = {
      pending: '待审核',
      approved: '已通过',
      rejected: '已拒绝'
    };
    return labels[status] || status;
  },

  changeFilter(e) {
    const { status } = e.currentTarget.dataset;
    this.setData({
      statusFilter: status,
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
