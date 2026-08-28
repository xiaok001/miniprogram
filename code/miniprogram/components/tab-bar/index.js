const app = getApp();

Component({
  data: {
    isParent: true,
    tabs: [
      { index: 0, pagePath: '/pages/home/index', text: '首页', icon: 'home' },
      { index: 1, pagePath: '/pages/shop/index', text: '奖励商城', icon: 'gift' },
      { index: 2, pagePath: '/pages/ranking/index', text: '家庭榜', icon: 'trophy' },
      { index: 3, pagePath: '/pages/manage/index', text: '管理', icon: 'settings' }
    ],
    childTabs: [
      { index: 0, pagePath: '/pages/home/index', text: '首页', icon: 'home' },
      { index: 1, pagePath: '/pages/shop/index', text: '奖励商城', icon: 'gift' },
      { index: 2, pagePath: '/pages/ranking/index', text: '家庭榜', icon: 'trophy' },
      { index: 3, pagePath: '/pages/manage/index', text: '我的', icon: 'settings' }
    ],
    visibleTabs: []
  },

  properties: {
    current: {
      type: String,
      value: 'home'
    }
  },

  lifetimes: {
    attached() {
      this.updateTabs();
    }
  },

  pageLifetimes: {
    show() {
      this.updateTabs();
    }
  },

  methods: {
    updateTabs() {
      const role = app.globalData.selfMemberRole;
      const isParent = role === 'parent' || role === 'grandparent';
      this.setData({
        isParent,
        visibleTabs: isParent ? this.data.tabs : this.data.childTabs
      });
    },

    onTabTap(e) {
      const { path, index } = e.currentTarget.dataset;
      wx.switchTab({ url: path });
    }
  }
});
