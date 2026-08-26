const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'list':
      return await listRecords(openid, event);
    case 'adjust':
      return await adjustPoints(openid, event);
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
 * 获取积分流水列表
 */
async function listRecords(openid, event) {
  try {
    const { familyId, memberId, page = 1, pageSize = 20 } = event;

    const where = { familyId };
    if (memberId) where.memberId = memberId;

    const { data } = await db.collection('point_records')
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

/**
 * 家长手动调整积分（事务）
 */
async function adjustPoints(openid, event) {
  try {
    const { familyId, memberId, amount, description } = event;

    const parent = await verifyParent(openid, familyId);
    if (!parent) return { success: false, error: '无权限' };

    // 获取当前积分
    const { data: memberData } = await db.collection('members')
      .where({ _id: memberId })
      .get();

    if (memberData.length === 0) return { success: false, error: '成员不存在' };

    const currentPoints = memberData[0].points || 0;
    const newBalance = currentPoints + amount;

    if (newBalance < 0) {
      return { success: false, error: '积分不能为负数' };
    }

    // 更新积分
    await db.collection('members').doc(memberId).update({
      data: { points: newBalance, updatedAt: db.serverDate() }
    });

    // 写入流水
    await db.collection('point_records').add({
      data: {
        familyId,
        memberId,
        type: 'manual_adjust',
        amount,
        balance: newBalance,
        sourceId: '',
        description: description || (amount > 0 ? '手动加分' : '手动扣分'),
        operatorMemberId: parent._id,
        createdAt: db.serverDate()
      }
    });

    return { success: true, newBalance };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
