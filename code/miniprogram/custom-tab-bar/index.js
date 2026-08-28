const app = getApp();

const ALL_TABS = [
  { pagePath: '/pages/home/index', text: '首页', icon: 'home', roles: ['parent', 'grandparent', 'child'] },
  { pagePath: '/pages/shop/index', text: '奖励商城', icon: 'gift', roles: ['parent', 'grandparent', 'child'] },
  { pagePath: '/pages/ranking/index', text: '家庭榜', icon: 'trophy', roles: ['parent', 'grandparent', 'child'] },
  { pagePath: '/pages/manage/index', text: '管理', icon: 'settings', roles: ['parent', 'grandparent'] }
];

Component({
  data: {
    visibleTabs: [],
    active: 'home'
  },

  lifetimes: {
    attached() {
      this.updateTabList();
      this.detectFromPage();
    }
  },

  pageLifetimes: {
    show() {
      this.updateTabList();
      this.detectFromPage();
    }
  },

  methods: {
    /**
     * 外部页面调用：设置当前高亮 tab
     * 用法：this.getTabBar() && this.getTabBar().setActive('home')
     */
    setActive(icon) {
      if (icon && icon !== this.data.active) {
        this.setData({ active: icon });
      }
    },

    /**
     * 根据当前会话角色过滤 tab 列表
     */
    updateTabList() {
      const role = app.globalData.currentMemberRole || 'parent';
      const visibleTabs = ALL_TABS.filter(tab => tab.roles.includes(role));
      this.setData({ visibleTabs });
    },

    /**
     * 从当前页面路由自动检测高亮 tab
     */
    detectFromPage() {
      const pages = getCurrentPages();
      if (!pages.length) return;
      const route = pages[pages.length - 1].route;
      const tab = ALL_TABS.find(t => t.pagePath === '/' + route);
      if (tab) {
        this.setData({ active: tab.icon });
      }
    },

    onTabTap(e) {
      const { path } = e.currentTarget.dataset;
      wx.switchTab({ url: path });
    }
  }
});
