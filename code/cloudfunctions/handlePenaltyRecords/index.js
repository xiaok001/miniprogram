const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'trigger':
      return await triggerPenalty(openid, event);
    case 'list':
      return await listPenaltyRecords(openid, event);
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
 * 家长触发惩罚扣分
 */
async function triggerPenalty(openid, event) {
  try {
    const { familyId, memberId, penaltyItemId, description } = event;

    const parent = await verifyParent(openid, familyId);
    if (!parent) return { success: false, error: '无权限：惩罚只能由家长触发' };

    // 获取惩罚项
    const { data: penaltyItems } = await db.collection('penalty_items')
      .where({ _id: penaltyItemId, familyId, status: 'enabled' })
      .get();

    if (penaltyItems.length === 0) {
      return { success: false, error: '惩罚项不存在' };
    }

    const penaltyItem = penaltyItems[0];

    // 获取成员当前积分
    const { data: memberData } = await db.collection('members')
      .where({ _id: memberId })
      .get();

    if (memberData.length === 0) {
      return { success: false, error: '成员不存在' };
    }

    const currentPoints = memberData[0].points || 0;
    const deduction = penaltyItem.points;
    const newBalance = Math.max(0, currentPoints - deduction);
    const actualDeduction = currentPoints - newBalance;

    // 更新积分
    await db.collection('members').doc(memberId).update({
      data: { points: newBalance, updatedAt: db.serverDate() }
    });

    // 创建惩罚记录
    const penaltyResult = await db.collection('penalty_records').add({
      data: {
        familyId,
        memberId,
        penaltyItemId,
        description: description || penaltyItem.title,
        operatorMemberId: parent._id,
        createdAt: db.serverDate()
      }
    });

    // 写入积分流水
    await db.collection('point_records').add({
      data: {
        familyId,
        memberId,
        type: 'penalty',
        amount: -actualDeduction,
        balance: newBalance,
        sourceId: penaltyResult._id,
        description: penaltyItem.title,
        operatorMemberId: parent._id,
        createdAt: db.serverDate()
      }
    });

    return { success: true, newBalance, deducted: actualDeduction };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 获取惩罚记录列表
 */
async function listPenaltyRecords(openid, event) {
  try {
    const { familyId, memberId, page = 1, pageSize = 20 } = event;

    const where = { familyId };
    if (memberId) where.memberId = memberId;

    const { data } = await db.collection('penalty_records')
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
