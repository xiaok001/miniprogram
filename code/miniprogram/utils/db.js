/**
 * 云数据库操作封装
 */
const db = wx.cloud.database();
const _ = db.command;

/**
 * 获取当前用户 openid 对应的家庭信息
 */
async function getMyFamily() {
  const { result } = await wx.cloud.callFunction({
    name: 'handleAuth',
    data: { action: 'getMyInfo' }
  });
  return result;
}

/**
 * 获取家庭成员列表
 */
async function getFamilyMembers(familyId) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleMembers',
    data: { action: 'list', familyId }
  });
  return result;
}

/**
 * 获取今日任务列表
 */
async function getTodayTasks(familyId, memberId, date) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleTasks',
    data: { action: 'getTodayTasks', familyId, memberId, date }
  });
  return result;
}

/**
 * 提交任务完成
 */
async function submitTask(taskId, memberId, familyId, date) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleTaskRecords',
    data: { action: 'submit', taskId, memberId, familyId, date }
  });
  return result;
}

/**
 * 家长确认任务
 */
async function confirmTask(recordId, familyId, memberId, taskId, points) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleTaskRecords',
    data: { action: 'confirm', recordId, familyId, memberId, taskId, points }
  });
  return result;
}

/**
 * 获取奖励列表
 */
async function getRewards(familyId) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleRewards',
    data: { action: 'list', familyId }
  });
  return result;
}

/**
 * 兑换奖励
 */
async function redeemReward(memberId, rewardId, familyId) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleRedemptions',
    data: { action: 'redeem', memberId, rewardId, familyId }
  });
  return result;
}

/**
 * 获取家庭排行榜
 */
async function getFamilyRanking(familyId) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleFamilyRanking',
    data: { familyId }
  });
  return result;
}

/**
 * 获取积分流水
 */
async function getPointRecords(familyId, memberId, page, pageSize) {
  const { result } = await wx.cloud.callFunction({
    name: 'handlePointRecords',
    data: { action: 'list', familyId, memberId, page, pageSize }
  });
  return result;
}

/**
 * 获取兑换记录
 */
async function getRedemptionRecords(familyId, memberId, page, pageSize) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleRedemptions',
    data: { action: 'history', familyId, memberId, page, pageSize }
  });
  return result;
}

module.exports = {
  db,
  _,
  getMyFamily,
  getFamilyMembers,
  getTodayTasks,
  submitTask,
  confirmTask,
  getRewards,
  redeemReward,
  getFamilyRanking,
  getPointRecords,
  getRedemptionRecords
};
