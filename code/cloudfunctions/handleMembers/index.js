const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'list':
      return await listMembers(openid, event.familyId);
    case 'add':
      return await addMember(openid, event);
    case 'update':
      return await updateMember(openid, event);
    case 'generateInviteCode':
      return await generateInviteCode(openid, event.memberId);
    default:
      return { success: false, error: '未知操作' };
  }
};

/**
 * 校验操作者是否属于该家庭且为家长
 */
async function verifyParent(openid, familyId) {
  const { data: members } = await db.collection('members')
    .where({ wechatOpenId: openid, familyId, role: 'parent', status: 'active' })
    .get();
  return members.length > 0 ? members[0] : null;
}

/**
 * 获取家庭成员列表
 */
async function listMembers(openid, familyId) {
  try {
    const { data } = await db.collection('members')
      .where({ familyId, status: 'active' })
      .orderBy('role', 'asc')
      .orderBy('createdAt', 'asc')
      .get();

    return { success: true, members: data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 添加孩子成员
 */
async function addMember(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) {
      return { success: false, error: '无权限：仅家长可添加成员' };
    }

    const result = await db.collection('members').add({
      data: {
        familyId: event.familyId,
        name: event.name,
        role: 'child',
        avatar: event.avatar || '',
        wechatOpenId: null,
        points: 0,
        status: 'active',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    });

    return { success: true, memberId: result._id };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 更新成员信息
 */
async function updateMember(openid, event) {
  try {
    const parent = await verifyParent(openid, event.familyId);
    if (!parent) {
      return { success: false, error: '无权限' };
    }

    const updateData = {};
    if (event.name) updateData.name = event.name;
    if (event.avatar !== undefined) updateData.avatar = event.avatar;
    updateData.updatedAt = db.serverDate();

    await db.collection('members')
      .doc(event.memberId)
      .update({ data: updateData });

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 生成绑定邀请码（短时效）
 */
async function generateInviteCode(openid, memberId) {
  try {
    // 生成 6 位随机码
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    const expireAt = Date.now() + 10 * 60 * 1000; // 10 分钟有效

    await db.collection('members')
      .doc(memberId)
      .update({
        data: {
          inviteCode: code,
          inviteCodeExpireAt: expireAt
        }
      });

    return { success: true, code, expireAt };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
