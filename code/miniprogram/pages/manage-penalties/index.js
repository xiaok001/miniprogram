const app = getApp();
const { showLoading, hideLoading, showToast, showSuccess, showConfirm } = require('../../utils/util');
const { getFamilyMembers, listPenaltyItems, addPenaltyItem, togglePenaltyItem } = require('../../utils/db');

Page({
  data: {
    familyId: '',
    penaltyItems: [],
    enabledPenaltyItems: [],
    members: [],
    childMembers: [],
    isLoading: true,
    showAddForm: false,
    showTriggerForm: false,
    newItem: {
      title: '',
      points: 10,
      icon: '⚠️'
    },
    triggerData: {
      memberId: '',
      penaltyItemId: '',
      description: ''
    },
    iconOptions: ['⚠️', '😡', '🌙', '📱', '🎮', '😤', '🤥', '🧹']
  },

  onLoad() {
    this.setData({ familyId: app.globalData.familyId });
  },

  onShow() {
    this.loadData();
  },

  async loadData() {
    this.setData({ isLoading: true });
    showLoading();

    try {
      await Promise.all([
        this.loadPenaltyItems(),
        this.loadMembers()
      ]);
    } catch (err) {
      hideLoading();
      showToast('加载失败');
    }

    this.setData({ isLoading: false });
    hideLoading();
  },

  async loadPenaltyItems() {
    try {
      const result = await listPenaltyItems(this.data.familyId);

      if (result.success) {
        this.setData({
          penaltyItems: result.items,
          enabledPenaltyItems: result.items.filter(p => p.status === 'enabled')
        });
      }
    } catch (err) {
      console.error('加载惩罚项失败:', err);
    }
  },

  async loadMembers() {
    try {
      const result = await getFamilyMembers(this.data.familyId);
      if (result.success) {
        const childMembers = result.members.filter(m => m.role === 'child');
        this.setData({
          members: result.members,
          childMembers
        });
      }
    } catch (err) {
      console.error('加载成员失败:', err);
    }
  },

  showAddPenalty() {
    this.setData({
      showAddForm: true,
      newItem: { title: '', points: 10, icon: '⚠️' }
    });
  },

  noop() {},

  hideAddForm() {
    this.setData({ showAddForm: false });
  },

  showTriggerPenalty() {
    if (this.data.childMembers.length === 0) {
      showToast('请先添加孩子成员');
      return;
    }
    if (this.data.penaltyItems.filter(p => p.status === 'enabled').length === 0) {
      showToast('请先添加惩罚项');
      return;
    }

    this.setData({
      showTriggerForm: true,
      triggerData: {
        memberId: this.data.childMembers[0]._id,
        penaltyItemId: '',
        description: ''
      }
    });
  },

  hideTriggerForm() {
    this.setData({ showTriggerForm: false });
  },

  onTitleInput(e) {
    this.setData({ 'newItem.title': e.detail.value });
  },

  onPointsInput(e) {
    this.setData({ 'newItem.points': parseInt(e.detail.value) || 0 });
  },

  selectIcon(e) {
    const { icon } = e.currentTarget.dataset;
    this.setData({ 'newItem.icon': icon });
  },

  selectPenaltyMember(e) {
    const idx = e.detail.value;
    const member = this.data.childMembers[idx];
    if (member) {
      this.setData({
        'triggerData.memberId': member._id,
        selectedChildName: member.name
      });
    }
  },

  selectPenaltyItem(e) {
    const idx = e.detail.value;
    const item = this.data.enabledPenaltyItems[idx];
    if (item) {
      this.setData({ 'triggerData.penaltyItemId': item._id });
    }
  },

  onTriggerDescInput(e) {
    this.setData({ 'triggerData.description': e.detail.value });
  },

  async addPenaltyItem() {
    const { newItem, familyId } = this.data;

    if (!newItem.title.trim()) {
      showToast('请输入惩罚项名称');
      return;
    }

    showLoading('添加中...');
    try {
      const result = await addPenaltyItem(familyId, {
        title: newItem.title,
        points: newItem.points,
        icon: newItem.icon
      });

      hideLoading();
      if (result.success) {
        showSuccess('已添加');
        this.setData({ showAddForm: false });
        await this.loadPenaltyItems();
      } else {
        showToast(result.error || '添加失败');
      }
    } catch (err) {
      hideLoading();
      showToast('添加失败');
    }
  },

  async triggerPenalty() {
    const { triggerData, familyId } = this.data;

    if (!triggerData.memberId || !triggerData.penaltyItemId) {
      showToast('请选择成员和惩罚项');
      return;
    }

    const confirmed = await showConfirm('确定要触发惩罚扣分吗？');
    if (!confirmed) return;

    showLoading('处理中...');
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handlePenaltyRecords',
        data: {
          action: 'trigger',
          familyId,
          memberId: triggerData.memberId,
          penaltyItemId: triggerData.penaltyItemId,
          description: triggerData.description
        }
      });

      hideLoading();
      if (result.success) {
        showSuccess('已扣分');
        this.setData({ showTriggerForm: false });
      } else {
        showToast(result.error || '操作失败');
      }
    } catch (err) {
      hideLoading();
      showToast('操作失败');
    }
  },

  async toggleItem(e) {
    const { item } = e.currentTarget.dataset;
    const newStatus = item.status === 'enabled' ? 'disabled' : 'enabled';

    try {
      const result = await togglePenaltyItem(item._id, newStatus, this.data.familyId);

      if (result.success) {
        await this.loadPenaltyItems();
      }
    } catch (err) {
      showToast('操作失败');
    }
  }
});
