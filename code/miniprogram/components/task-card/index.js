Component({
  properties: {
    task: {
      type: Object,
      value: {}
    },
    // 是否为确认模式（家长端）
    confirmMode: {
      type: Boolean,
      value: false
    }
  },

  methods: {
    onTap() {
      const { task } = this.data;
      this.triggerEvent('tap', { task });
    },

    onConfirm() {
      const { task } = this.data;
      this.triggerEvent('confirm', { task, record: task.record });
    }
  }
});
