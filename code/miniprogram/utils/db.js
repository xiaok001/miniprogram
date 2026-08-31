/**
 * 云数据库操作封装
 * 简单 CRUD 使用云数据库直连 + 本地缓存，积分/事务操作保留云函数
 */
const db = wx.cloud.database();
const _ = db.command;

// ========== 缓存工具 ==========

const CACHE_PREFIX = 'db_cache_';

function getCache(key) {
  try {
    const raw = wx.getStorageSync(CACHE_PREFIX + key);
    if (!raw) return null;
    return raw.data;
  } catch (e) {
    return null;
  }
}

function setCache(key, data) {
  try {
    wx.setStorageSync(CACHE_PREFIX + key, { data, ts: Date.now() });
  } catch (e) {}
}

function clearCache(key) {
  try {
    wx.removeStorageSync(CACHE_PREFIX + key);
  } catch (e) {}
}

function clearAllCache() {
  try {
    const { keys } = wx.getStorageInfoSync();
    keys.forEach(key => {
      if (key.startsWith(CACHE_PREFIX)) {
        wx.removeStorageSync(key);
      }
    });
  } catch (e) {}
}

// ========== 直连云数据库：成员 ==========

async function getFamilyMembers(familyId) {
  try {
    if (!familyId) return { success: true, members: [] };
    const { data } = await db.collection('members')
      .where({ familyId, status: 'active' })
      .orderBy('role', 'asc')
      .orderBy('createdAt', 'asc')
      .get();
    return { success: true, members: data };
  } catch (err) {
    console.error('getFamilyMembers 失败:', err);
    return { success: false, error: err.message || '查询成员失败', members: [] };
  }
}

async function addMember(familyId, name, avatar, role) {
  try {
    const result = await db.collection('members').add({
      data: {
        familyId,
        name,
        role: role || 'child',
        avatar: avatar || '',
        wechatOpenId: null,
        points: 0,
        status: 'active',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    });
    return { success: true, memberId: result._id };
  } catch (err) {
    console.error('addMember 失败:', err);
    return { success: false, error: err.message || '添加成员失败' };
  }
}

async function updateMemberProfile(memberId, name, avatar) {
  try {
    const { result } = await wx.cloud.callFunction({
      name: 'handleAuth',
      data: {
        action: 'updateMemberProfile',
        memberId,
        name,
        avatar
      }
    });
    return result;
  } catch (err) {
    console.error('updateMemberProfile 失败:', err);
    return { success: false, error: err.message || '修改成员资料失败' };
  }
}

async function leaveFamily() {
  try {
    const { result } = await wx.cloud.callFunction({
      name: 'handleAuth',
      data: { action: 'leaveFamily' }
    });
    return result;
  } catch (err) {
    console.error('leaveFamily 失败:', err);
    return { success: false, error: err.message || '退出家庭失败' };
  }
}

async function removeMember(memberId) {
  try {
    const { result } = await wx.cloud.callFunction({
      name: 'handleAuth',
      data: { action: 'removeMember', memberId }
    });
    return result;
  } catch (err) {
    console.error('removeMember 失败:', err);
    return { success: false, error: err.message || '移除成员失败' };
  }
}

// ========== 直连云数据库：今日任务 ==========

async function getTodayTasks(familyId, memberId, date) {
  try {
    if (!familyId || !memberId || !date) {
      return { success: true, tasks: [], total: 0, completed: 0 };
    }

    const [tasksRes, recordsRes] = await Promise.all([
      db.collection('tasks').where({ familyId, status: 'enabled' }).get(),
      db.collection('task_records').where({ familyId, memberId, date }).get()
    ]);

    const recordMap = {};
    recordsRes.data.forEach(r => { recordMap[r.taskId] = r; });

    const todayTasks = tasksRes.data.map(task => ({
      ...task,
      record: recordMap[task._id] || null,
      status: recordMap[task._id] ? recordMap[task._id].status : 'pending'
    }));

    const completed = todayTasks.filter(t => t.status === 'confirmed').length;

    return { success: true, tasks: todayTasks, total: todayTasks.length, completed };
  } catch (err) {
    console.error('getTodayTasks 失败:', err);
    return { success: false, error: err.message || '查询任务失败', tasks: [], total: 0, completed: 0 };
  }
}

// ========== 直连云数据库：任务（带缓存） ==========

async function listTasks(familyId) {
  try {
    if (!familyId) return { success: true, tasks: [] };
    const cacheKey = `tasks_${familyId}`;
    const cached = getCache(cacheKey);
    if (cached) return cached;

    const { data } = await db.collection('tasks')
      .where({ familyId })
      .orderBy('createdAt', 'desc')
      .get();
    const result = { success: true, tasks: data };
    setCache(cacheKey, result);
    return result;
  } catch (err) {
    console.error('listTasks 失败:', err);
    return { success: false, error: err.message || '查询任务失败', tasks: [] };
  }
}

async function addTask(familyId, taskData) {
  try {
    const result = await db.collection('tasks').add({
      data: {
        familyId,
        title: taskData.title,
        points: taskData.points,
        icon: taskData.icon || '⭐',
        frequency: taskData.frequency || 'daily',
        status: 'enabled',
        createdAt: db.serverDate()
      }
    });
    clearCache(`tasks_${familyId}`);
    return { success: true, taskId: result._id };
  } catch (err) {
    console.error('addTask 失败:', err);
    return { success: false, error: err.message || '添加任务失败' };
  }
}

async function toggleTask(taskId, newStatus, familyId) {
  try {
    await db.collection('tasks').doc(taskId).update({
      data: { status: newStatus }
    });
    if (familyId) clearCache(`tasks_${familyId}`);
    return { success: true };
  } catch (err) {
    console.error('toggleTask 失败:', err);
    return { success: false, error: err.message || '操作失败' };
  }
}

// ========== 直连云数据库：奖励（带缓存） ==========

async function getRewards(familyId) {
  try {
    if (!familyId) return { success: true, rewards: [] };
    const cacheKey = `rewards_${familyId}`;
    const cached = getCache(cacheKey);
    if (cached) return cached;

    const { data } = await db.collection('rewards')
      .where({ familyId })
      .orderBy('costPoints', 'asc')
      .get();
    const result = { success: true, rewards: data };
    setCache(cacheKey, result);
    return result;
  } catch (err) {
    console.error('getRewards 失败:', err);
    return { success: false, error: err.message || '查询奖励失败', rewards: [] };
  }
}

async function addReward(familyId, rewardData) {
  try {
    const result = await db.collection('rewards').add({
      data: {
        familyId,
        title: rewardData.title,
        costPoints: rewardData.costPoints,
        icon: rewardData.icon || '🎁',
        status: 'enabled',
        createdAt: db.serverDate()
      }
    });
    clearCache(`rewards_${familyId}`);
    return { success: true, rewardId: result._id };
  } catch (err) {
    console.error('addReward 失败:', err);
    return { success: false, error: err.message || '添加奖励失败' };
  }
}

async function toggleReward(rewardId, newStatus, familyId) {
  try {
    await db.collection('rewards').doc(rewardId).update({
      data: { status: newStatus }
    });
    if (familyId) clearCache(`rewards_${familyId}`);
    return { success: true };
  } catch (err) {
    console.error('toggleReward 失败:', err);
    return { success: false, error: err.message || '操作失败' };
  }
}

// ========== 直连云数据库：惩罚项（带缓存） ==========

async function listPenaltyItems(familyId) {
  try {
    if (!familyId) return { success: true, items: [] };
    const cacheKey = `penalty_items_${familyId}`;
    const cached = getCache(cacheKey);
    if (cached) return cached;

    const { data } = await db.collection('penalty_items')
      .where({ familyId })
      .orderBy('createdAt', 'desc')
      .get();
    const result = { success: true, items: data };
    setCache(cacheKey, result);
    return result;
  } catch (err) {
    console.error('listPenaltyItems 失败:', err);
    return { success: false, error: err.message || '查询惩罚项失败', items: [] };
  }
}

async function addPenaltyItem(familyId, itemData) {
  try {
    const result = await db.collection('penalty_items').add({
      data: {
        familyId,
        title: itemData.title,
        points: itemData.points,
        icon: itemData.icon || '⚠️',
        status: 'enabled',
        createdAt: db.serverDate()
      }
    });
    clearCache(`penalty_items_${familyId}`);
    return { success: true, itemId: result._id };
  } catch (err) {
    console.error('addPenaltyItem 失败:', err);
    return { success: false, error: err.message || '添加惩罚项失败' };
  }
}

async function togglePenaltyItem(itemId, newStatus, familyId) {
  try {
    await db.collection('penalty_items').doc(itemId).update({
      data: { status: newStatus }
    });
    if (familyId) clearCache(`penalty_items_${familyId}`);
    return { success: true };
  } catch (err) {
    console.error('togglePenaltyItem 失败:', err);
    return { success: false, error: err.message || '操作失败' };
  }
}

// ========== 保留云函数：认证 ==========

async function getMyFamily() {
  const { result } = await wx.cloud.callFunction({
    name: 'handleAuth',
    data: { action: 'getMyInfo' }
  });
  return result;
}

async function setPin(pin) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleAuth',
    data: { action: 'setPin', pin }
  });
  return result;
}

async function verifyPin(memberId, pin) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleAuth',
    data: { action: 'verifyPin', memberId, pin }
  });
  return result;
}

// ========== 保留云函数：任务记录（涉及积分） ==========

async function submitTask(taskId, memberId, familyId, date) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleTaskRecords',
    data: { action: 'submit', taskId, memberId, familyId, date }
  });
  return result;
}

async function confirmTask(recordId, familyId, memberId, taskId, points) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleTaskRecords',
    data: { action: 'confirm', recordId, familyId, memberId, taskId, points }
  });
  return result;
}

async function rejectTask(recordId, familyId) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleTaskRecords',
    data: { action: 'reject', recordId, familyId }
  });
  return result;
}

// ========== 保留云函数：兑换（涉及积分） ==========

async function redeemReward(memberId, rewardId, familyId) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleRedemptions',
    data: { action: 'redeem', memberId, rewardId, familyId }
  });
  return result;
}

async function getRedemptionRecords(familyId, memberId, page, pageSize) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleRedemptions',
    data: { action: 'history', familyId, memberId, page, pageSize }
  });
  return result;
}

// ========== 保留云函数：排行榜（跨表聚合） ==========

async function getFamilyRanking(familyId) {
  const { result } = await wx.cloud.callFunction({
    name: 'handleFamilyRanking',
    data: { familyId }
  });
  return result;
}

// ========== 保留云函数：积分记录（涉及积分） ==========

async function getPointRecords(familyId, memberId, page, pageSize) {
  const { result } = await wx.cloud.callFunction({
    name: 'handlePointRecords',
    data: { action: 'list', familyId, memberId, page, pageSize }
  });
  return result;
}

module.exports = {
  db,
  _,
  clearAllCache,
  getMyFamily,
  setPin,
  verifyPin,
  getFamilyMembers,
  addMember,
  updateMemberProfile,
  leaveFamily,
  removeMember,
  getTodayTasks,
  listTasks,
  addTask,
  toggleTask,
  getRewards,
  addReward,
  toggleReward,
  listPenaltyItems,
  addPenaltyItem,
  togglePenaltyItem,
  submitTask,
  confirmTask,
  rejectTask,
  redeemReward,
  getRedemptionRecords,
  getFamilyRanking,
  getPointRecords
};
