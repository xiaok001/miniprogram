App({
  globalData: {
    // 当前登录用户信息
    openid: '',
    userInfo: null,
    // 当前家庭信息
    familyId: '',
    familyName: '',
    // 当前操作成员（代操作核心字段）
    currentMemberId: '',
    currentMemberName: '',
    currentMemberRole: '',
    // 当前用户在家庭中的成员记录
    selfMemberId: '',
    selfMemberRole: '',
    // 家庭成员列表
    familyMembers: []
  },

  onLaunch() {
    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }
    wx.cloud.init({
      env: 'cloud1-1g7bj1587ac5a8b5',
      traceUser: true
    });
  }
});
