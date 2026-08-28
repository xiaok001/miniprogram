const app = getApp();

Page({
  data: {
    activeTab: 0,
    tabs: ['产品理念', '快速上手', '角色分工', '常见问答'],
    hasFamily: false,
    expandedFaq: null,
    steps: [
      {
        num: '01',
        icon: '🏠',
        title: '创建或加入家庭',
        desc: '家长可先创建家庭，随后生成6位邀请码，邀请妈妈、爸爸或长辈加入共同管理；孩子也可扫码或输入邀请码绑定。'
      },
      {
        num: '02',
        icon: '📋',
        title: '制定好习惯任务',
        desc: '家长在「管理-任务配置」中添加日常好习惯（如按时作息、自主阅读、收拾玩具等）并设置奖励积分。'
      },
      {
        num: '03',
        icon: '🎯',
        title: '孩子打卡 & 家长审核',
        desc: '孩子每天完成任务后点击「去完成」提交；家长端实时收到待审核提醒，确认完成通过后积分即刻发放。'
      },
      {
        num: '04',
        icon: '🎁',
        title: '积分兑换心愿奖励',
        desc: '在「奖励商城」配置心愿（如周末游乐园、看绘本等），孩子通过积累的劳动积分自主兑换，体验收获的快乐。'
      }
    ],
    features: [
      {
        icon: '🌱',
        title: '正向激励设计',
        desc: '以鼓励好习惯为主线，任务清晰可见；惩罚独立管理，保护孩子积极性与自信心。'
      },
      {
        icon: '👨‍👧‍👦',
        title: '微信与成员解耦',
        desc: '孩子无需手机或独立微信，家长可一键代操作打卡；孩子拥有微信后可无缝绑定历史积分。'
      },
      {
        icon: '⚖️',
        title: '审核闭环保障公正',
        desc: '提交打卡需家长确认生效，每笔积分变动记录在案、清晰可查，树立家庭契约精神。'
      },
      {
        icon: '🔐',
        title: '安全防护与PIN锁',
        desc: '身份切换家长需验证PIN码，超时自动锁定，防止孩子误操作或自行修改积分规则。'
      }
    ],
    faqs: [
      {
        q: '孩子没有微信或手机怎么使用？',
        a: '完全不需要！家长在「成员管理」中添加孩子档案后，在首页顶部点击「身份切换」即可切换到孩子视角代孩子打卡；若要切回家长管理，输入 4 位 PIN 码即可。'
      },
      {
        q: '如何保证积分的公正性？',
        a: '孩子端提交打卡后，任务状态为“待审核”，只有家长在首页点击“通过”后积分才会增加。所有积分的产生、消耗、惩罚扣减均记录在积分明细流水中，随时可回溯。'
      },
      {
        q: '为什么切换家长身份需要 PIN 码？',
        a: 'PIN 码是保护家长管理权限的安全锁，防止孩子在使用同一台设备时代家长审核自己的任务或修改奖励积分配置。'
      },
      {
        q: '如何邀请其他家庭成员共同管理？',
        a: '在「管理 -> 成员管理」中点击生成「邀请码」，把 6 位邀请码发送给家人，家人打开小程序选择「输入邀请码加入」即可。'
      },
      {
        q: '惩罚扣分机制是怎么运作的？',
        a: '惩罚项仅家长在管理端可见，不显示在孩子每日主页上。家长如需扣分，可在惩罚管理中触发，系统将扣减积分并计入流水记录，避免给孩子带来负面标签压力。'
      }
    ]
  },

  onLoad() {
    this.setData({
      hasFamily: !!(app.globalData && app.globalData.familyId)
    });
  },

  onTabChange(e) {
    const index = parseInt(e.currentTarget.dataset.index, 10);
    this.setData({ activeTab: index });
  },

  toggleFaq(e) {
    const index = parseInt(e.currentTarget.dataset.index, 10);
    this.setData({
      expandedFaq: this.data.expandedFaq === index ? null : index
    });
  },

  goToHome() {
    wx.switchTab({
      url: '/pages/home/index'
    });
  },

  goToCreateFamily() {
    wx.navigateTo({
      url: '/pages/manage-members/index?action=create'
    });
  }
});
