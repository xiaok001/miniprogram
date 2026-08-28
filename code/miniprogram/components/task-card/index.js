Component({
  properties: {
    task: {
      type: Object,
      value: {}
    },
    role: {
      type: String,
      value: 'parent' // parent / child
    }
  },

  methods: {
    onTap() {
      this.triggerEvent('tap', { task: this.data.task });
    },

    // 孩子：提交任务完成
    onSubmit() {
      this.triggerEvent('submit', { task: this.data.task });
    },

    // 家长：审核通过
    onApprove() {
      this.triggerEvent('approve', { task: this.data.task, record: this.data.task.record });
    },

    // 家长：驳回
    onReject() {
      this.triggerEvent('reject', { task: this.data.task, record: this.data.task.record });
    }
  }
});
