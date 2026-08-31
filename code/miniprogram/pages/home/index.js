const app = getApp();
const { initUserInfo, isParent } = require('../../utils/auth');
const { formatDate, showLoading, hideLoading, showToast } = require('../../utils/util');
const { getFamilyMembers, getTodayTasks, confirmTask, submitTask, rejectTask, getFamilyRanking } = require('../../utils/db');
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
    progressPercent: 0,
    progressWidth: '0%',
    // 本周积分（简单统计）
    weeklyPoints: 0,
    // 排行榜预览
    rankingPreview: [],
    // 是否为家长
    isParent: false,
    // 当前会话角色
    role: 'parent',
    // 待审核任务（家长视角）
    pendingReviews: [],
    // 邀请码加入
    showJoinForm: false,
    inviteCode: ''
  },

  onLoad() {
    this.initApp();
  },

  onShow() {
    if (this.data.isLoggedIn && app.globalData.familyId) {
      // 先 touch 刷新时间，避免刚切换 tab 就被判断超时
      session.touch();

      if (!app.globalData.currentMemberId) {
        session.goToPicker();
        return;
      }

      // 仅在 app 从后台恢复前台时 app.js 已检查过超时，这里不再重复检查
      this.setData({ role: app.globalData.currentMemberRole || 'parent' });
      this.getTabBar && this.getTabBar().setActive('home');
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

  async loadData() {
    session.touch();
    showLoading();
    try {
      const promises = [
        this.loadMembers(),
        this.loadTodayTasks(),
        this.loadRankingPreview()
      ];
      // 家长视角：加载所有孩子的待审核任务
      if (this.data.role === 'parent' || this.data.role === 'grandparent') {
        promises.push(this.loadPendingReviews());
      }
      await Promise.all(promises);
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
        const completed = result.completed || 0;
        const total = result.total || 0;
        const progressPercent = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
        this.setData({
          todayTasks: result.tasks || [],
          completedCount: completed,
          totalTasks: total,
          progressPercent: progressPercent,
          progressWidth: `${progressPercent}%`
        });
      }
    } catch (err) {
      console.error('加载任务失败:', err);
    }
  },

  async loadRankingPreview() {
    try {
      const result = await getFamilyRanking(app.globalData.familyId);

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

  // 加载所有孩子的待审核任务
  async loadPendingReviews() {
    try {
      const today = formatDate(new Date());
      const db = wx.cloud.database();

      // 查询今日所有 submitted 状态的任务记录
      const { data: records } = await db.collection('task_records')
        .where({
          familyId: app.globalData.familyId,
          date: today,
          status: 'submitted'
        })
        .get();

      if (records.length === 0) {
        this.setData({ pendingReviews: [] });
        return;
      }

      // 获取成员列表（用于显示孩子名字）
      const membersRes = await getFamilyMembers(app.globalData.familyId);
      const memberMap = {};
      if (membersRes.success) {
        membersRes.members.forEach(m => { memberMap[m._id] = m; });
      }

      // 获取任务列表（用于显示任务标题和积分）
      const { data: tasks } = await db.collection('tasks')
        .where({ familyId: app.globalData.familyId, status: 'enabled' })
        .get();
      const taskMap = {};
      tasks.forEach(t => { taskMap[t._id] = t; });

      // 组装审核列表
      const reviews = records
        .filter(r => taskMap[r.taskId] && memberMap[r.memberId])
        .map(r => ({
          ...r,
          taskTitle: taskMap[r.taskId].title,
          taskPoints: taskMap[r.taskId].points,
          taskIcon: taskMap[r.taskId].icon || '⭐',
          childName: memberMap[r.memberId].name,
          childAvatar: memberMap[r.memberId].avatar || '👦'
        }));

      this.setData({ pendingReviews: reviews });
    } catch (err) {
      console.error('加载待审核任务失败:', err);
    }
  },

  // 切换身份（登出 + 跳转身份选择页）
  onSwitchIdentity() {
    session.logoutAndRedirect();
  },

  // 孩子：提交任务完成
  async onTaskSubmit(e) {
    session.touch();
    const { task } = e.detail;
    try {
      const result = await submitTask(
        task._id,
        app.globalData.currentMemberId,
        app.globalData.familyId,
        formatDate(new Date())
      );
      if (result.success) {
        showToast('已提交，等待家长确认');
        await this.loadData();
      } else {
        showToast(result.error || '提交失败');
      }
    } catch (err) {
      showToast('操作失败');
    }
  },

  // 家长：审核通过
  async onTaskApprove(e) {
    session.touch();
    const { task, record } = e.detail;
    if (!record) { showToast('任务尚未提交'); return; }
    try {
      const result = await confirmTask(
        record._id,
        app.globalData.familyId,
        app.globalData.currentMemberId,
        task._id,
        task.points
      );
      if (result.success) {
        showToast(`已确认 +${task.points} 积分`);
        await this.loadData();
      } else {
        showToast(result.error || '确认失败');
      }
    } catch (err) {
      showToast('操作失败');
    }
  },

  // 家长：驳回
  async onTaskReject(e) {
    session.touch();
    const { record } = e.detail;
    if (!record) { showToast('任务尚未提交'); return; }
    try {
      const result = await rejectTask(record._id, app.globalData.familyId);
      if (result.success) {
        showToast('已驳回，任务退回待完成');
        await this.loadData();
      } else {
        showToast(result.error || '操作失败');
      }
    } catch (err) {
      showToast('操作失败');
    }
  },

  // 家长：审核列表中通过
  async onReviewApprove(e) {
    session.touch();
    const { record } = e.currentTarget.dataset;
    try {
      const result = await confirmTask(
        record._id,
        app.globalData.familyId,
        record.memberId,
        record.taskId,
        record.taskPoints
      );
      if (result.success) {
        showToast(`已通过 +${record.taskPoints}积分`);
        await this.loadData();
      } else {
        showToast(result.error || '操作失败');
      }
    } catch (err) {
      showToast('操作失败');
    }
  },

  // 家长：审核列表中驳回
  async onReviewReject(e) {
    session.touch();
    const { record } = e.currentTarget.dataset;
    try {
      const result = await rejectTask(record._id, app.globalData.familyId);
      if (result.success) {
        showToast('已驳回');
        await this.loadData();
      } else {
        showToast(result.error || '操作失败');
      }
    } catch (err) {
      showToast('操作失败');
    }
  },

  noop() {},

  goToReviewAll() {
    showToast('更多待审核任务开发中');
  },

  showJoinModal() {
    this.setData({ showJoinForm: true, inviteCode: '' });
  },

  hideJoinModal() {
    this.setData({ showJoinForm: false });
  },

  onInviteCodeInput(e) {
    const val = (e.detail.value || '').trim().toUpperCase();
    this.setData({ inviteCode: val });
  },

  async joinFamily() {
    const code = (this.data.inviteCode || '').trim().toUpperCase();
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

      if (result && result.success) {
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

        showToast('加入成功');
        this.setData({
          needCreateFamily: false,
          isLoggedIn: true,
          showJoinForm: false,
          familyName: result.familyName,
          isParent: result.role === 'parent' || result.role === 'grandparent',
          role: result.role || 'parent'
        });

        // 刷新自定义 TabBar 角色权限与高亮
        if (typeof this.getTabBar === 'function' && this.getTabBar()) {
          this.getTabBar().updateTabList();
          this.getTabBar().setActive('home');
        }

        await this.loadData();
      } else {
        showToast((result && result.error) || '邀请码无效');
      }
    } catch (err) {
      hideLoading();
      showToast('加入失败，请重试');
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

  // 跳转到任务配置
  goToManageTasks() {
    wx.navigateTo({ url: '/pages/manage-tasks/index' });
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
  },

  // 跳转到使用指南
  goToGuide() {
    wx.navigateTo({ url: '/pages/guide/index' });
  }
});
