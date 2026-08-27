const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'redeem':
      return await redeemReward(openid, event);
    case 'history':
      return await getHistory(openid, event);
    case 'approve':
      return await approveRedemption(openid, event);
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
  const { data: operatorMembers } = await db.collection('members')
    .where({ wechatOpenId: openid, familyId, status: 'active' })
    .get();

  if (operatorMembers.length === 0) return { valid: false, error: '无权限' };

  const operator = operatorMembers[0];

  const { data: targetMembers } = await db.collection('members')
    .where({ _id: targetMemberId, familyId, status: 'active' })
    .get();

  if (targetMembers.length === 0) return { valid: false, error: '目标成员不存在' };

  const target = targetMembers[0];

  if ((operator.role === 'parent' || operator.role === 'grandparent')
    && (target.role === 'parent' || target.role === 'grandparent')
    && operator._id !== targetMemberId) {
    return { valid: false, error: '不能代替其他家长操作' };
  }

  return { valid: true, operator, target };
}

/**
 * 兑换奖励
 */
async function redeemReward(openid, event) {
  try {
    const { memberId, rewardId, familyId } = event;

    // 校验操作者身份 + 防止家长冒充另一个家长
    const validation = await validateTargetMember(openid, familyId, memberId);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const operator = validation.operator;

    // 获取奖励信息
    const { data: rewards } = await db.collection('rewards')
      .where({ _id: rewardId, familyId, status: 'enabled' })
      .get();

    if (rewards.length === 0) {
      return { success: false, error: '奖励不存在' };
    }

    const reward = rewards[0];

    // 获取成员当前积分
    const { data: memberData } = await db.collection('members')
      .where({ _id: memberId })
      .get();

    if (memberData.length === 0) {
      return { success: false, error: '成员不存在' };
    }

    const member = memberData[0];
    const currentPoints = member.points || 0;

    if (currentPoints < reward.costPoints) {
      return { success: false, error: '积分不足' };
    }

    const newBalance = currentPoints - reward.costPoints;

    // 更新积分
    await db.collection('members').doc(memberId).update({
      data: { points: newBalance, updatedAt: db.serverDate() }
    });

    // 创建兑换记录
    const redeemResult = await db.collection('redemption_records').add({
      data: {
        familyId,
        memberId,
        rewardId,
        rewardTitleSnapshot: reward.title,
        costPointsSnapshot: reward.costPoints,
        status: operator.role === 'parent' ? 'approved' : 'pending',
        operatorMemberId: operator._id,
        approvedBy: operator.role === 'parent' ? operator._id : null,
        createdAt: db.serverDate()
      }
    });

    // 写入积分流水
    await db.collection('point_records').add({
      data: {
        familyId,
        memberId,
        type: 'redemption',
        amount: -reward.costPoints,
        balance: newBalance,
        sourceId: redeemResult._id,
        description: `兑换奖励：${reward.title}`,
        operatorMemberId: operator._id,
        createdAt: db.serverDate()
      }
    });

    return { success: true, newBalance };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 获取兑换记录
 */
async function getHistory(openid, event) {
  try {
    const { familyId, memberId, page = 1, pageSize = 20 } = event;

    const where = { familyId };
    if (memberId) where.memberId = memberId;

    const { data } = await db.collection('redemption_records')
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
 * 家长审核兑换（MVP 可选）
 */
async function approveRedemption(openid, event) {
  try {
    const { recordId, familyId, approved } = event;

    const parent = await verifyParent(openid, familyId);
    if (!parent) return { success: false, error: '无权限' };

    await db.collection('redemption_records').doc(recordId).update({
      data: {
        status: approved ? 'approved' : 'rejected',
        approvedBy: parent._id
      }
    });

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
