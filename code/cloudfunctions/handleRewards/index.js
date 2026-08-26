const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'list':
      return await listRewards(openid, event.familyId);
    case 'add':
      return await addReward(openid, event);
    case 'update':
      return await updateReward(openid, event);
    case 'toggle':
      return await toggleReward(openid, event);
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

async function listRewards(openid, familyId) {
  try {
    const { data } = await db.collection('rewards')
      .where({ familyId, status: 'enabled' })
      .orderBy('costPoints', 'asc')
      .get();

    return { success: true, rewards: data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function addReward(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) return { success: false, error: '无权限' };

    const result = await db.collection('rewards').add({
      data: {
        familyId: event.familyId,
        title: event.title,
        costPoints: event.costPoints,
        icon: event.icon || '🎁',
        status: 'enabled',
        createdBy: parent._id,
        createdAt: db.serverDate()
      }
    });

    return { success: true, rewardId: result._id };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function updateReward(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) return { success: false, error: '无权限' };

    const updateData = {};
    if (event.title) updateData.title = event.title;
    if (event.costPoints !== undefined) updateData.costPoints = event.costPoints;
    if (event.icon) updateData.icon = event.icon;

    await db.collection('rewards').doc(event.rewardId).update({ data: updateData });
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function toggleReward(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) return { success: false, error: '无权限' };

    await db.collection('rewards').doc(event.rewardId).update({
      data: { status: event.status }
    });

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
