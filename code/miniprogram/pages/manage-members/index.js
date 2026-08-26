const app = getApp();
const { showLoading, hideLoading, showToast, showSuccess } = require('../../utils/util');
const { getFamilyMembers } = require('../../utils/db');

Page({
  data: {
    familyId: '',
    familyName: '',
    members: [],
    isLoading: true,
    showAddForm: false,
    newMember: {
      name: '',
      avatar: ''
    },
    avatarOptions: ['👦', '👧', '🧒', '👶', '🦸', '🦹', '🧙', '🧚', '🤴', '👸', '🧑‍🎓', '🧑‍🚀']
  },

  onLoad() {
    this.setData({
      familyId: app.globalData.familyId,
      familyName: app.globalData.familyName
    });
  },

  onShow() {
    this.loadMembers();
  },

  async loadMembers() {
    this.setData({ isLoading: true });
    showLoading();

    try {
      const result = await getFamilyMembers(this.data.familyId);
      if (result.success) {
        this.setData({ members: result.members });
      }
    } catch (err) {
      showToast('加载失败');
    }

    this.setData({ isLoading: false });
    hideLoading();
  },

  showAddMember() {
    this.setData({
      showAddForm: true,
      newMember: { name: '', avatar: '👦' }
    });
  },

  hideAddForm() {
    this.setData({ showAddForm: false });
  },

  onNameInput(e) {
    this.setData({ 'newMember.name': e.detail.value });
  },

  selectAvatar(e) {
    const { avatar } = e.currentTarget.dataset;
    this.setData({ 'newMember.avatar': avatar });
  },

  async addMember() {
    const { newMember, familyId } = this.data;

    if (!newMember.name.trim()) {
      showToast('请输入成员名称');
      return;
    }

    showLoading('添加中...');
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleMembers',
        data: {
          action: 'add',
          familyId,
          name: newMember.name,
          avatar: newMember.avatar
        }
      });

      if (result.success) {
        showSuccess('已添加');
        this.setData({ showAddForm: false });
        await this.loadMembers();
      } else {
        showToast(result.error || '添加失败');
      }
    } catch (err) {
      showToast('添加失败');
    }
    hideLoading();
  },

  async generateInviteCode(e) {
    const { member } = e.currentTarget.dataset;

    showLoading('生成中...');
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleMembers',
        data: {
          action: 'generateInviteCode',
          memberId: member._id
        }
      });

      if (result.success) {
        wx.showModal({
          title: '绑定邀请码',
          content: `邀请码：${result.code}\n\n10分钟内有效，请让孩子在小程序中输入此码完成绑定`,
          showCopy: true,
          confirmText: '复制',
          success: (res) => {
            if (res.confirm) {
              wx.setClipboardData({
                data: result.code,
                success: () => showToast('已复制')
              });
            }
          }
        });
      } else {
        showToast(result.error || '生成失败');
      }
    } catch (err) {
      showToast('生成失败');
    }
    hideLoading();
  }
});
