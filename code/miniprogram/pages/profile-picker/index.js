const app = getApp();
const { initUserInfo } = require('../../utils/auth');
const { getFamilyMembers, verifyPin } = require('../../utils/db');
const session = require('../../utils/session');
const { showToast, showLoading, hideLoading, showConfirm } = require('../../utils/util');

Page({
  data: {
    familyName: '',
    members: [],
    isLoading: true,
    showPinModal: false,
    pendingMember: null,
    pinValue: ''
  },

  onLoad() {
    this.initAndLoad();
  },

  async initAndLoad() {
    if (!app.globalData.familyId) {
      const result = await initUserInfo(app);
      if (!result.success) {
        wx.reLaunch({ url: '/pages/home/index' });
        return;
      }
    }

    this.setData({ familyName: app.globalData.familyName });

    try {
      const result = await getFamilyMembers(app.globalData.familyId);
      if (result.success) {
        const selfRole = app.globalData.selfMemberRole;
        const selfId = app.globalData.selfMemberId;
        let filtered;
        if (selfRole === 'parent' || selfRole === 'grandparent') {
          filtered = result.members.filter(m =>
            m.role === 'child' || m._id === selfId
          );
        } else {
          filtered = result.members;
        }
        // 标记哪些成员已设 PIN
        filtered = filtered.map(m => ({
          ...m,
          hasPin: !!m.pinHash
        }));
        this.setData({ members: filtered });
      }
    } catch (err) {
      console.error('加载成员失败:', err);
    }

    this.setData({ isLoading: false });
  },

  onSelectMember(e) {
    const { member } = e.currentTarget.dataset;

    // 家长/长辈 → 需要 PIN 验证
    if (member.role === 'parent' || member.role === 'grandparent') {
      this.setData({
        showPinModal: true,
        pendingMember: member,
        pinValue: ''
      });
      return;
    }

    // 孩子 → 直接进入
    this.doLogin(member);
  },

  onPinInput(e) {
    const value = e.detail.value.replace(/\D/g, '').slice(0, 4);
    this.setData({ pinValue: value });
    if (value.length === 4) {
      this.doVerifyPin();
    }
  },

  async doVerifyPin() {
    const { pendingMember, pinValue } = this.data;
    if (!pendingMember || pinValue.length !== 4) return;

    showLoading('验证中...');
    try {
      const result = await verifyPin(pendingMember._id, pinValue);
      hideLoading();

      if (result.success) {
        this.setData({ showPinModal: false });
        this.doLogin(pendingMember);
      } else if (result.noPin) {
        // 未设 PIN：不放行，提示用户先设置
        hideLoading();
        showToast('请先在成员管理中设置 PIN');
        this.setData({ pinValue: '' });
      } else {
        showToast(result.error || 'PIN 错误');
        this.setData({ pinValue: '' });
      }
    } catch (err) {
      hideLoading();
      showToast('验证失败');
    }
  },

  hidePinModal() {
    this.setData({ showPinModal: false, pendingMember: null, pinValue: '' });
  },

  noop() {},

  doLogin(member) {
    session.login(member._id, app.globalData.familyId);
    app.globalData.currentMemberId = member._id;
    app.globalData.currentMemberName = member.name;
    app.globalData.currentMemberRole = member.role;
    wx.reLaunch({ url: '/pages/home/index' });
  },

  async onLogout() {
    const confirmed = await showConfirm('退出后将回到登录页，已绑定微信的成员可自动重新登录', '确认退出');
    if (!confirmed) return;
    session.logoutToHome();
  }
});
