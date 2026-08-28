const app = getApp();
const { initUserInfo, isParent } = require('../../utils/auth');
const { getFamilyMembers, verifyPin } = require('../../utils/db');
const session = require('../../utils/session');
const { showToast, showLoading, hideLoading } = require('../../utils/util');

Page({
  data: {
    familyName: '',
    members: [],
    isLoading: true,
    // PIN 验证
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
        if (selfRole === 'parent' || selfRole === 'grandparent') {
          const filtered = result.members.filter(m =>
            m.role === 'child' || m._id === selfId
          );
          this.setData({ members: filtered });
        } else {
          this.setData({ members: result.members });
        }
      }
    } catch (err) {
      console.error('加载成员失败:', err);
    }

    this.setData({ isLoading: false });
  },

  onSelectMember(e) {
    const { member } = e.currentTarget.dataset;

    // 选择家长/长辈 → 需要 PIN 验证
    if (member.role === 'parent' || member.role === 'grandparent') {
      this.setData({
        showPinModal: true,
        pendingMember: member,
        pinValue: ''
      });
      return;
    }

    // 选择孩子 → 直接进入
    this.doLogin(member);
  },

  onPinInput(e) {
    const value = e.detail.value.replace(/\D/g, '').slice(0, 4);
    this.setData({ pinValue: value });

    // 输入满 4 位自动验证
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
        // 未设置 PIN，允许进入（首次使用场景）
        this.setData({ showPinModal: false });
        this.doLogin(pendingMember);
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
  }
});
