const app = getApp();

// 完整 tab 配置：role 标记哪些角色可见
const ALL_TABS = [
  { pagePath: '/pages/home/index', text: '首页', icon: 'home', roles: ['parent', 'grandparent', 'child'] },
  { pagePath: '/pages/shop/index', text: '奖励商城', icon: 'gift', roles: ['parent', 'grandparent', 'child'] },
  { pagePath: '/pages/ranking/index', text: '家庭榜', icon: 'trophy', roles: ['parent', 'grandparent', 'child'] },
  { pagePath: '/pages/manage/index', text: '管理', icon: 'settings', roles: ['parent', 'grandparent'] }
];

Component({
  data: {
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
      this.updateTabList();
    }
  },

  pageLifetimes: {
    show() {
      this.updateTabList();
    }
  },

  methods: {
    /**
     * 根据当前会话角色过滤 tab 列表
     * 外部页面可通过 this.getTabBar().updateTabList() 主动调用
     */
    updateTabList() {
      const role = app.globalData.currentMemberRole || 'parent';
      const visibleTabs = ALL_TABS.filter(tab => tab.roles.includes(role));
      this.setData({ visibleTabs });
    },

    onTabTap(e) {
      const { path } = e.currentTarget.dataset;
      wx.switchTab({ url: path });
    }
  }
});
