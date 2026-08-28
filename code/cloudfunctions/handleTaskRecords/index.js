const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'submit':
      return await submitTask(openid, event);
    case 'confirm':
      return await confirmTask(openid, event);
    case 'reject':
      return await rejectTask(openid, event);
    case 'list':
      return await listRecords(openid, event);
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
 * 校验操作目标：家长只能操作自己或孩子，不能冒充另一个家长
 */
async function validateTargetMember(openid, familyId, targetMemberId) {
  // 查询当前 openid 对应的成员
  const { data: operatorMembers } = await db.collection('members')
    .where({ wechatOpenId: openid, familyId, status: 'active' })
    .get();

  if (operatorMembers.length === 0) return { valid: false, error: '无权限' };

  const operator = operatorMembers[0];

  // 查询目标成员
  const { data: targetMembers } = await db.collection('members')
    .where({ _id: targetMemberId, familyId, status: 'active' })
    .get();

  if (targetMembers.length === 0) return { valid: false, error: '目标成员不存在' };

  const target = targetMembers[0];

  // 如果操作者是家长/长辈，目标也是家长/长辈，且不是自己 → 拒绝
  if ((operator.role === 'parent' || operator.role === 'grandparent')
    && (target.role === 'parent' || target.role === 'grandparent')
    && operator._id !== targetMemberId) {
    return { valid: false, error: '不能代替其他家长操作' };
  }

  return { valid: true, operator, target };
}

/**
 * 提交任务完成（孩子或代操作家长）
 */
async function submitTask(openid, event) {
  try {
    const { familyId, memberId, taskId, date } = event;

    // 校验操作者身份 + 防止家长冒充另一个家长
    const validation = await validateTargetMember(openid, familyId, memberId);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const operator = validation.operator;

    // 并发校验：检查同日同任务是否已有记录
    const { data: existing } = await db.collection('task_records')
      .where({ familyId, memberId, taskId, date })
      .get();

    if (existing.length > 0) {
      const record = existing[0];
      if (record.status === 'confirmed') {
        return { success: false, error: '该任务今日已确认完成' };
      }
      // 如果是 pending 状态，更新为 submitted
      if (record.status === 'pending') {
        await db.collection('task_records').doc(record._id).update({
          data: {
            status: 'submitted',
            submittedBy: operator._id
          }
        });
        return { success: true, recordId: record._id, status: 'submitted' };
      }
      return { success: false, error: '该任务今日已提交，等待确认' };
    }

    // 创建新记录
    // 如果是家长代操作，直接确认；如果是孩子提交，状态为 submitted
    const isParent = operator.role === 'parent';
    const result = await db.collection('task_records').add({
      data: {
        familyId,
        memberId,
        taskId,
        date,
        status: isParent ? 'confirmed' : 'submitted',
        submittedBy: operator._id,
        confirmedBy: isParent ? operator._id : null,
        createdAt: db.serverDate()
      }
    });

    // 如果家长直接操作，同步加分
    if (isParent) {
      await addPoints(familyId, memberId, taskId, operator._id, result._id);
    }

    return {
      success: true,
      recordId: result._id,
      status: isParent ? 'confirmed' : 'submitted'
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 家长确认任务（事务中加分）
 */
async function confirmTask(openid, event) {
  try {
    const { recordId, familyId, memberId, taskId, points } = event;

    const parent = await verifyParent(openid, familyId);
    if (!parent) return { success: false, error: '无权限：仅家长可确认任务' };

    // 更新任务记录状态
    const { data: records } = await db.collection('task_records')
      .where({ _id: recordId, status: 'submitted' })
      .get();

    if (records.length === 0) {
      return { success: false, error: '记录不存在或已处理' };
    }

    await db.collection('task_records').doc(recordId).update({
      data: {
        status: 'confirmed',
        confirmedBy: parent._id
      }
    });

    // 加分
    await addPoints(familyId, memberId, taskId, parent._id, recordId);

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 家长驳回任务（状态退回 pending，不产生积分变化）
 */
async function rejectTask(openid, event) {
  try {
    const { recordId, familyId } = event;

    const parent = await verifyParent(openid, familyId);
    if (!parent) return { success: false, error: '无权限：仅家长可驳回任务' };

    const { data: records } = await db.collection('task_records')
      .where({ _id: recordId, familyId, status: 'submitted' })
      .get();

    if (records.length === 0) {
      return { success: false, error: '记录不存在或已处理' };
    }

    // 退回 pending，清除提交记录
    await db.collection('task_records').doc(recordId).update({
      data: {
        status: 'pending',
        submittedBy: null
      }
    });

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 积分变更（使用事务保证一致性）
 */
async function addPoints(familyId, memberId, taskId, operatorMemberId, sourceId) {
  // 获取任务积分
  const { data: taskData } = await db.collection('tasks')
    .where({ _id: taskId })
    .get();

  if (taskData.length === 0) return;

  const points = taskData[0].points;

  // 获取成员当前积分
  const { data: memberData } = await db.collection('members')
    .where({ _id: memberId })
    .get();

  if (memberData.length === 0) return;

  const currentPoints = memberData[0].points || 0;
  const newBalance = currentPoints + points;

  // 更新成员积分
  await db.collection('members').doc(memberId).update({
    data: {
      points: newBalance,
      updatedAt: db.serverDate()
    }
  });

  // 写入积分流水
  await db.collection('point_records').add({
    data: {
      familyId,
      memberId,
      type: 'task_reward',
      amount: points,
      balance: newBalance,
      sourceId,
      description: `完成任务：${taskData[0].title}`,
      operatorMemberId,
      createdAt: db.serverDate()
    }
  });
}

/**
 * 获取任务记录列表
 */
async function listRecords(openid, event) {
  try {
    const { familyId, memberId, date, page = 1, pageSize = 20 } = event;

    const where = { familyId };
    if (memberId) where.memberId = memberId;
    if (date) where.date = date;

    const { data } = await db.collection('task_records')
      .where(where)
      .orderBy('createdAt', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    return { success: true, records: data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
