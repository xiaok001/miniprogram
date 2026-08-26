const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'list':
      return await listTasks(openid, event.familyId);
    case 'getTodayTasks':
      return await getTodayTasks(openid, event);
    case 'add':
      return await addTask(openid, event);
    case 'update':
      return await updateTask(openid, event);
    case 'toggle':
      return await toggleTask(openid, event);
    default:
      return { success: false, error: '未知操作' };
  }
};

async function verifyParent(openid, familyId) {
  const { data: members } = await db.collection('members')
    .where({ wechatOpenId: openid, familyId, role: 'parent', status: 'active' })
    .get();
  return members.length > 0 ? members[0] : null;
}

/**
 * 获取任务列表（管理端）
 */
async function listTasks(openid, familyId) {
  try {
    const { data } = await db.collection('tasks')
      .where({ familyId })
      .orderBy('createdAt', 'desc')
      .get();

    return { success: true, tasks: data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 获取今日任务（含完成状态）
 */
async function getTodayTasks(openid, event) {
  try {
    const { familyId, memberId, date } = event;

    // 获取所有启用的任务
    const { data: tasks } = await db.collection('tasks')
      .where({ familyId, status: 'enabled' })
      .get();

    // 获取今日任务完成记录
    const { data: records } = await db.collection('task_records')
      .where({ familyId, memberId, date })
      .get();

    // 合并任务和完成状态
    const recordMap = {};
    records.forEach(r => { recordMap[r.taskId] = r; });

    const todayTasks = tasks.map(task => ({
      ...task,
      record: recordMap[task._id] || null,
      status: recordMap[task._id] ? recordMap[task._id].status : 'pending'
    }));

    const completed = todayTasks.filter(t => t.status === 'confirmed').length;

    return {
      success: true,
      tasks: todayTasks,
      total: todayTasks.length,
      completed
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 添加任务（仅家长）
 */
async function addTask(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) return { success: false, error: '无权限' };

    const result = await db.collection('tasks').add({
      data: {
        familyId: event.familyId,
        title: event.title,
        points: event.points,
        icon: event.icon || '⭐',
        frequency: event.frequency || 'daily',
        status: 'enabled',
        createdBy: parent._id,
        createdAt: db.serverDate()
      }
    });

    return { success: true, taskId: result._id };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 更新任务（仅家长）
 */
async function updateTask(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) return { success: false, error: '无权限' };

    const updateData = {};
    if (event.title) updateData.title = event.title;
    if (event.points !== undefined) updateData.points = event.points;
    if (event.icon) updateData.icon = event.icon;
    if (event.frequency) updateData.frequency = event.frequency;

    await db.collection('tasks').doc(event.taskId).update({ data: updateData });
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 启用/禁用任务
 */
async function toggleTask(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) return { success: false, error: '无权限' };

    await db.collection('tasks').doc(event.taskId).update({
      data: { status: event.status }
    });

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
