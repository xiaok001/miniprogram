const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'list':
      return await listPenaltyItems(openid, event.familyId);
    case 'add':
      return await addPenaltyItem(openid, event);
    case 'update':
      return await updatePenaltyItem(openid, event);
    case 'toggle':
      return await togglePenaltyItem(openid, event);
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

async function listPenaltyItems(openid, familyId) {
  try {
    const { data } = await db.collection('penalty_items')
      .where({ familyId })
      .orderBy('createdAt', 'desc')
      .get();

    return { success: true, items: data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function addPenaltyItem(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) return { success: false, error: '无权限' };

    const result = await db.collection('penalty_items').add({
      data: {
        familyId: event.familyId,
        title: event.title,
        points: event.points,
        icon: event.icon || '⚠️',
        status: 'enabled',
        createdBy: parent._id,
        createdAt: db.serverDate()
      }
    });

    return { success: true, itemId: result._id };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function updatePenaltyItem(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) return { success: false, error: '无权限' };

    const updateData = {};
    if (event.title) updateData.title = event.title;
    if (event.points !== undefined) updateData.points = event.points;
    if (event.icon) updateData.icon = event.icon;

    await db.collection('penalty_items').doc(event.itemId).update({ data: updateData });
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function togglePenaltyItem(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) return { success: false, error: '无权限' };

    await db.collection('penalty_items').doc(event.itemId).update({
      data: { status: event.status }
    });

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
