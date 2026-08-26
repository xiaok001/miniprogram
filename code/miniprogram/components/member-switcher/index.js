const app = getApp();
const { switchMember } = require('../../utils/auth');

Component({
  properties: {
    // 成员列表
    members: {
      type: Array,
      value: []
    },
    // 当前选中的成员 ID
    currentMemberId: {
      type: String,
      value: ''
    }
  },

  data: {
    showDropdown: false,
    currentMember: null
  },

  observers: {
    'members, currentMemberId': function (members, currentMemberId) {
      const current = members.find(m => m._id === currentMemberId);
      this.setData({ currentMember: current || null });
    }
  },

  methods: {
    toggleDropdown() {
      this.setData({ showDropdown: !this.data.showDropdown });
    },

    selectMember(e) {
      const { member } = e.currentTarget.dataset;
      switchMember(app, member);
      this.setData({ showDropdown: false });
      this.triggerEvent('change', { member });
    },

    closeDropdown() {
      this.setData({ showDropdown: false });
    }
  }
});
