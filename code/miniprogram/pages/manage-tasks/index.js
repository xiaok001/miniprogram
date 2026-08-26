const app = getApp();
const { showLoading, hideLoading, showToast, showSuccess, showConfirm } = require('../../utils/util');
const { listTasks, addTask, toggleTask } = require('../../utils/db');

Page({
  data: {
    familyId: '',
    tasks: [],
    isLoading: true,
    showAddForm: false,
    newTask: {
      title: '',
      points: 10,
      icon: '⭐',
      frequency: 'daily'
    },
    frequencyOptions: [
      { value: 'daily', label: '每天' },
      { value: 'weekly', label: '每周' },
      { value: 'once', label: '一次性' }
    ],
    iconOptions: ['⭐', '📚', '🏠', '🏃', '🎨', '🧹', '🍎', '💪', '📝', '🎵', '🤝', '🌱']
  },

  onLoad() {
    this.setData({ familyId: app.globalData.familyId });
  },

  onShow() {
    this.loadTasks();
  },

  async loadTasks() {
    this.setData({ isLoading: true });
    showLoading();

    try {
      const result = await listTasks(this.data.familyId);

      if (result.success) {
        this.setData({ tasks: result.tasks });
      }
    } catch (err) {
      hideLoading();
      showToast('加载失败');
    }

    this.setData({ isLoading: false });
    hideLoading();
  },

  showAddTask() {
    this.setData({
      showAddForm: true,
      newTask: { title: '', points: 10, icon: '⭐', frequency: 'daily' }
    });
  },

  noop() {},

  hideAddForm() {
    this.setData({ showAddForm: false });
  },

  onTitleInput(e) {
    this.setData({ 'newTask.title': e.detail.value });
  },

  onPointsInput(e) {
    this.setData({ 'newTask.points': parseInt(e.detail.value) || 0 });
  },

  selectIcon(e) {
    const { icon } = e.currentTarget.dataset;
    this.setData({ 'newTask.icon': icon });
  },

  selectFrequency(e) {
    const { freq } = e.currentTarget.dataset;
    this.setData({ 'newTask.frequency': freq });
  },

  async addTask() {
    const { newTask, familyId } = this.data;

    if (!newTask.title.trim()) {
      showToast('请输入任务名称');
      return;
    }

    if (newTask.points <= 0) {
      showToast('积分必须大于 0');
      return;
    }

    showLoading('添加中...');
    try {
      const result = await addTask(familyId, {
        title: newTask.title,
        points: newTask.points,
        icon: newTask.icon,
        frequency: newTask.frequency
      });

      hideLoading();
      if (result.success) {
        showSuccess('已添加');
        this.setData({ showAddForm: false });
        await this.loadTasks();
      } else {
        showToast(result.error || '添加失败');
      }
    } catch (err) {
      hideLoading();
      showToast('添加失败');
    }
  },

  async toggleTask(e) {
    const { task } = e.currentTarget.dataset;
    const newStatus = task.status === 'enabled' ? 'disabled' : 'enabled';

    try {
      const result = await toggleTask(task._id, newStatus, this.data.familyId);

      if (result.success) {
        await this.loadTasks();
      }
    } catch (err) {
      showToast('操作失败');
    }
  }
});
