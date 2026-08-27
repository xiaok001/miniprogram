const app = getApp();
const { initUserInfo, isParent } = require('../../utils/auth');
const { formatDate, showLoading, hideLoading, showToast } = require('../../utils/util');
const { getFamilyMembers, getTodayTasks, confirmTask } = require('../../utils/db');
const session = require('../../utils/session');

Page({
  data: {
    // 用户状态
    isLoggedIn: false,
    needCreateFamily: false,
    isLoading: true,
    familyName: '',
    // 当前成员信息
    currentMember: null,
    members: [],
    hasChildren: false,
    // 今日任务
    todayTasks: [],
    completedCount: 0,
    totalTasks: 0,
    // 本周积分（简单统计）
    weeklyPoints: 0,
    // 排行榜预览
    rankingPreview: [],
    // 是否为家长
    isParent: false,
    // 邀请码加入
    showJoinForm: false,
    inviteCode: ''
  },

  onLoad() {
    this.initApp();
  },

  onShow() {
    // 检查会话是否超时（从后台恢复前台时）
    if (this.data.isLoggedIn && app.globalData.familyId) {
      if (app.globalData.currentMemberId && session.checkExpired()) {
        session.logoutAndRedirect();
        return;
      }
      // 已登录但没有会话（首次升级到会话版本），跳转身份选择页
      if (!app.globalData.currentMemberId) {
        session.goToPicker();
        return;
      }
      session.touch();
      this.updateTabBar();
      this.loadData();
    } else if (!this.data.isLoggedIn) {
      this.initApp();
    }
  },

  async initApp() {
    try {
      // 先检查本地是否有有效会话
      const sess = session.getSession();
      if (sess && sess.currentMemberId && !session.checkExpired()) {
        // 有有效会话，恢复状态
        app.globalData.currentMemberId = sess.currentMemberId;
      }

      // 如果 globalData 已有家庭信息（刚创建完家庭），直接使用
      if (app.globalData.familyId && app.globalData.selfMemberRole) {
        this.setData({
          isLoggedIn: true,
          needCreateFamily: false,
          familyName: app.globalData.familyName,
          isParent: app.globalData.selfMemberRole === 'parent' || app.globalData.selfMemberRole === 'grandparent',
          isLoading: false
        });
        this.updateTabBar();
        await this.loadData();
        return;
      }

      const result = await initUserInfo(app);

      if (!result.success) {
        this.setData({
          needCreateFamily: true,
          isLoading: false
        });
        return;
      }

      this.setData({
        isLoggedIn: true,
        needCreateFamily: false,
        familyName: result.familyName,
        isParent: result.role === 'parent' || result.role === 'grandparent',
        isLoading: false
      });

      // 更新 tabBar 文字
      this.updateTabBar();

      // 登录成功但没有有效会话 → 跳转身份选择页
      if (!session.getSession() || session.checkExpired()) {
        session.goToPicker();
        return;
      }

      await this.loadData();
    } catch (err) {
      console.error('初始化失败:', err);
      this.setData({ isLoading: false });
      showToast('加载失败，请重试');
    }
  },

  // 根据角色更新 tabBar 文字
  updateTabBar() {
    const isChild = app.globalData.selfMemberRole === 'child';
    wx.setTabBarItem({
      index: 3,
      text: isChild ? '我的' : '管理'
    });
  },

  async loadData() {
    session.touch();
    showLoading();
    try {
      await Promise.all([
        this.loadMembers(),
        this.loadTodayTasks(),
        this.loadRankingPreview()
      ]);
    } catch (err) {
      console.error('加载数据失败:', err);
    }
    hideLoading();
  },

  async loadMembers() {
    try {
      const result = await getFamilyMembers(app.globalData.familyId);
      if (result.success) {
        const hasChildren = result.members.some(m => m.role === 'child');
        const currentMember = result.members.find(m => m._id === app.globalData.currentMemberId);
        this.setData({
          members: result.members,
          hasChildren,
          currentMember: currentMember || result.members[0]
        });

        if (!currentMember && result.members.length > 0) {
          const first = result.members[0];
          app.globalData.currentMemberId = first._id;
          app.globalData.currentMemberName = first.name;
          app.globalData.currentMemberRole = first.role;
          // 写入会话
          session.login(first._id, app.globalData.familyId);
        } else if (currentMember) {
          // 确保会话存在
          session.login(currentMember._id, app.globalData.familyId);
        }
      }
    } catch (err) {
      console.error('加载成员失败:', err);
    }
  },

  async loadTodayTasks() {
    try {
      const today = formatDate(new Date());
      const result = await getTodayTasks(
        app.globalData.familyId,
        app.globalData.currentMemberId,
        today
      );

      if (result.success) {
        this.setData({
          todayTasks: result.tasks,
          completedCount: result.completed,
          totalTasks: result.total
        });
      }
    } catch (err) {
      console.error('加载任务失败:', err);
    }
  },

  async loadRankingPreview() {
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleFamilyRanking',
        data: { familyId: app.globalData.familyId }
      });

      if (result.success) {
        const currentMember = result.ranking.find(r => r.memberId === app.globalData.currentMemberId);
        this.setData({
          rankingPreview: result.ranking.slice(0, 3),
          weeklyPoints: currentMember ? currentMember.weeklyPoints : 0
        });
      }
    } catch (err) {
      console.error('加载排行榜失败:', err);
    }
  },

  // 切换身份（登出 + 跳转身份选择页）
  onSwitchIdentity() {
    session.logoutAndRedirect();
  },

  // 孩子点击任务卡片
  onTaskTap(e) {
    const { task } = e.detail;
    if (task.status === 'pending' && !this.data.isParent) {
      showToast('请告诉家长帮你确认哦 💪');
    }
  },

  // 确认任务（家长操作）
  async onConfirmTask(e) {
    session.touch();
    const { task, record } = e.detail;

    if (!record) {
      showToast('任务尚未提交');
      return;
    }

    try {
      const result = await confirmTask(
        record._id,
        app.globalData.familyId,
        app.globalData.currentMemberId,
        task._id,
        task.points
      );

      if (result.success) {
        showToast('已确认');
        await this.loadData();
      } else {
        showToast(result.error || '确认失败');
      }
    } catch (err) {
      showToast('操作失败');
    }
  },

  noop() {},

  showJoinModal() {
    this.setData({ showJoinForm: true, inviteCode: '' });
  },

  hideJoinModal() {
    this.setData({ showJoinForm: false });
  },

  onInviteCodeInput(e) {
    this.setData({ inviteCode: e.detail.value.toUpperCase() });
  },

  async joinFamily() {
    const code = this.data.inviteCode.trim();
    if (!code || code.length < 4) {
      showToast('请输入有效邀请码');
      return;
    }

    showLoading('加入中...');
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'handleAuth',
        data: { action: 'joinFamily', inviteCode: code }
      });
      hideLoading();

      if (result.success) {
        // 填充 globalData
        app.globalData.openid = result.openid || app.globalData.openid;
        app.globalData.familyId = result.familyId;
        app.globalData.familyName = result.familyName;
        app.globalData.selfMemberId = result.memberId;
        app.globalData.selfMemberName = result.memberName;
        app.globalData.selfMemberRole = result.role;
        app.globalData.currentMemberId = result.memberId;
        app.globalData.currentMemberName = result.memberName;
        app.globalData.currentMemberRole = result.role;

        // 写入会话
        session.login(result.memberId, result.familyId);

        // 更新 tabBar 文字
        this.updateTabBar();

        showToast('加入成功');
        this.setData({
          needCreateFamily: false,
          isLoggedIn: true,
          showJoinForm: false,
          familyName: result.familyName,
          isParent: result.role === 'parent' || result.role === 'grandparent'
        });
        await this.loadData();
      } else {
        showToast(result.error || '邀请码无效');
      }
    } catch (err) {
      hideLoading();
      showToast('加入失败');
    }
  },

  // 跳转到创建家庭
  goToCreateFamily() {
    wx.navigateTo({ url: '/pages/manage-members/index?action=create' });
  },

  // 跳转到成员管理
  goToMembers() {
    wx.navigateTo({ url: '/pages/manage-members/index' });
  },

  // 跳转到积分明细
  goToPoints() {
    wx.navigateTo({ url: '/pages/point-history/index' });
  },

  // 跳转到兑换记录
  goToRedemptions() {
    wx.navigateTo({ url: '/pages/redemption-history/index' });
  },

  // 跳转到排行榜
  goToRanking() {
    wx.switchTab({ url: '/pages/ranking/index' });
  },

  // 跳转到奖励商城
  goToShop() {
    wx.switchTab({ url: '/pages/shop/index' });
  }
});
