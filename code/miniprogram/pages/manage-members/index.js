const app = getApp();
const { showLoading, hideLoading, showToast, showSuccess, showConfirm } = require('../../utils/util');
const { getFamilyMembers, addMember, setPin, updateMemberProfile, leaveFamily, removeMember } = require('../../utils/db');
const session = require('../../utils/session');

Page({
  data: {
    familyId: '',
    familyName: '',
    selfMemberId: '',
    members: [],
    isLoading: true,
    needCreateFamily: false,
    familyNameInput: '',
    showAddForm: false,
    newMember: {
      name: '',
      avatar: '👦',
      role: 'child'
    },
    // 编辑成员资料
    showEditForm: false,
    editMember: {
      _id: '',
      name: '',
      avatar: '',
      role: ''
    },
    editAvatarList: [],
    roleOptions: [
      { value: 'parent', label: '家长', avatars: ['👨', '👩', '🧑', '👤'] },
      { value: 'grandparent', label: '长辈', avatars: ['👴', '👵', '🧓', '🤶'] },
      { value: 'child', label: '孩子', avatars: ['👦', '👧', '🧒', '👶', '🦸', '🧙', '🤴', '👸', '🧑‍🎓', '🧑‍🚀'] }
    ],
    // PIN 设置
    showPinForm: false,
    pinTarget: null,
    pinInput: ''
  },

  onLoad(options) {
    this.setData({ selfMemberId: app.globalData.selfMemberId || '' });
    if (options.action === 'create' || !app.globalData.familyId) {
      this.setData({ needCreateFamily: true, isLoading: false });
    } else {
      this.setData({
        familyId: app.globalData.familyId,
        familyName: app.globalData.familyName
      });
    }
  },

  onShow() {
    this.setData({ selfMemberId: app.globalData.selfMemberId || '' });
    if (!this.data.needCreateFamily && this.data.familyId) {
      this.loadMembers();
    }
  },

  onFamilyNameInput(e) {
    this.setData({ familyNameInput: e.detail.value });
  },

  async createFamily() {
    const familyName = this.data.familyNameInput.trim() || '我的家庭';
    showLoading('创建中...');

    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleAuth',
        data: { action: 'createFamily', familyName }
      });

      hideLoading();
      if (result.success) {
        app.globalData.familyId = result.familyId;
        app.globalData.familyName = result.familyName;
        app.globalData.openid = result.openid || app.globalData.openid;
        app.globalData.selfMemberId = result.memberId;
        app.globalData.selfMemberRole = result.role;
        app.globalData.currentMemberId = result.memberId;
        app.globalData.currentMemberName = result.memberName;
        app.globalData.currentMemberRole = result.role;

        // 写入会话
        session.login(result.memberId, result.familyId);

        showSuccess('创建成功');
        this.setData({
          needCreateFamily: false,
          familyId: result.familyId,
          familyName: result.familyName
        });
        this.loadMembers();
      } else {
        showToast(result.error || '创建失败');
      }
    } catch (err) {
      hideLoading();
      showToast('创建失败');
    }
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
      hideLoading();
      showToast('加载失败');
    }

    this.setData({ isLoading: false });
    hideLoading();
  },

  showAddMember() {
    this.setData({
      showAddForm: true,
      newMember: { name: '', avatar: '👦', role: 'child' }
    });
  },

  noop() {},

  hideAddForm() {
    this.setData({ showAddForm: false });
  },

  showSetPin(e) {
    const { member } = e.currentTarget.dataset;
    this.setData({
      showPinForm: true,
      pinTarget: member,
      pinInput: ''
    });
  },

  hidePinForm() {
    this.setData({ showPinForm: false, pinTarget: null, pinInput: '' });
  },

  onPinInput(e) {
    const value = e.detail.value.replace(/\D/g, '').slice(0, 4);
    this.setData({ pinInput: value });
  },

  async submitPin() {
    const { pinInput, pinTarget } = this.data;
    if (!pinInput || pinInput.length !== 4) {
      showToast('请输入 4 位数字 PIN');
      return;
    }

    showLoading('设置中...');
    try {
      const result = await setPin(pinInput);
      hideLoading();
      if (result.success) {
        showToast('PIN 已设置');
        this.setData({ showPinForm: false });
        await this.loadMembers();
      } else {
        showToast(result.error || '设置失败');
      }
    } catch (err) {
      hideLoading();
      showToast('设置失败');
    }
  },

  onNameInput(e) {
    this.setData({ 'newMember.name': e.detail.value });
  },

  onRoleSelect(e) {
    const { role } = e.currentTarget.dataset;
    const option = this.data.roleOptions.find(o => o.value === role);
    if (option) {
      this.setData({
        'newMember.role': role,
        'newMember.avatar': option.avatars[0]
      });
    }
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
      const result = await addMember(familyId, newMember.name, newMember.avatar, newMember.role);

      hideLoading();
      if (result.success) {
        showSuccess('已添加');
        this.setData({ showAddForm: false });
        await this.loadMembers();
      } else {
        showToast(result.error || '添加失败');
      }
    } catch (err) {
      hideLoading();
      showToast('添加失败');
    }
  },

  async generateInviteCode(e) {
    const { member } = e.currentTarget.dataset;

    showLoading('生成中...');
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleAuth',
        data: {
          action: 'generateInviteCode',
          memberId: member._id
        }
      });

      hideLoading();
      if (result.success) {
        wx.showModal({
          title: '绑定邀请码',
          content: `邀请码：${result.code}\n\n10分钟内有效，请让 TA 在小程序首页输入此码完成绑定`,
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
      hideLoading();
      showToast('生成失败');
    }
  },

  // 显示编辑成员资料弹窗
  showEditMember(e) {
    const { member } = e.currentTarget.dataset;
    if (!member) return;

    const option = this.data.roleOptions.find(o => o.value === member.role);
    const avatars = option ? option.avatars : ['👨', '👩', '👦', '👧'];

    this.setData({
      showEditForm: true,
      editAvatarList: avatars,
      editMember: {
        _id: member._id,
        name: member.name,
        avatar: member.avatar || avatars[0],
        role: member.role
      }
    });
  },

  hideEditForm() {
    this.setData({ showEditForm: false });
  },

  onEditNameInput(e) {
    this.setData({ 'editMember.name': e.detail.value });
  },

  selectEditAvatar(e) {
    const { avatar } = e.currentTarget.dataset;
    this.setData({ 'editMember.avatar': avatar });
  },

  async submitEditMember() {
    const { editMember } = this.data;
    const cleanName = (editMember.name || '').trim();
    if (!cleanName) {
      showToast('请输入成员名称');
      return;
    }

    showLoading('保存中...');
    try {
      const result = await updateMemberProfile(editMember._id, cleanName, editMember.avatar);
      hideLoading();

      if (result && result.success) {
        showSuccess('修改成功');
        this.setData({ showEditForm: false });

        // 如果修改的是当前登录身份，同步更新全局数据
        if (editMember._id === app.globalData.currentMemberId) {
          app.globalData.currentMemberName = cleanName;
        }
        if (editMember._id === app.globalData.selfMemberId) {
          app.globalData.selfMemberName = cleanName;
        }

        await this.loadMembers();
      } else {
        showToast((result && result.error) || '保存失败');
      }
    } catch (err) {
      hideLoading();
      showToast('保存失败');
    }
  },

  // 移除成员
  async onRemoveMember(e) {
    const { member } = e.currentTarget.dataset;
    if (!member) return;

    const confirmed = await showConfirm(`确定要将「${member.name}」移出家庭吗？移出后其微信绑定将解除。`, '确认移除');
    if (!confirmed) return;

    showLoading('移除中...');
    try {
      const result = await removeMember(member._id);
      hideLoading();

      if (result && result.success) {
        showSuccess('已移出家庭');
        await this.loadMembers();
      } else {
        showToast((result && result.error) || '移除失败');
      }
    } catch (err) {
      hideLoading();
      showToast('移除失败');
    }
  },

  // 退出当前家庭
  async onLeaveFamily() {
    const confirmed = await showConfirm('退出后您的微信将与当前家庭解绑，可重新创建或加入新家庭。确定退出吗？', '退出家庭');
    if (!confirmed) return;

    showLoading('正在退出...');
    try {
      const result = await leaveFamily();
      hideLoading();

      if (result && result.success) {
        session.logout();
        app.globalData.familyId = '';
        app.globalData.familyName = '';
        app.globalData.selfMemberId = '';
        app.globalData.selfMemberRole = '';
        app.globalData.currentMemberId = '';
        app.globalData.currentMemberName = '';
        app.globalData.currentMemberRole = '';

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
