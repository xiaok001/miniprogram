const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'login':
      return await handleLogin(openid);
    case 'getMyInfo':
      return await getMyInfo(openid);
    case 'createFamily':
      return await createFamily(openid, event.familyName);
    case 'joinFamily':
      return await joinFamily(openid, event.inviteCode);
    case 'generateInviteCode':
      return await generateInviteCode(openid, event.memberId);
    default:
      return { success: false, error: '未知操作' };
  }
};

/**
 * 登录：查找 openid 对应的成员记录，返回家庭和成员信息
 */
async function handleLogin(openid) {
  try {
    // 查找该 openid 对应的成员
    const { data: members } = await db.collection('members')
      .where({ wechatOpenId: openid, status: 'active' })
      .get();

    if (members.length === 0) {
      return { success: false, needCreateFamily: true };
    }

    const member = members[0];
    // 获取家庭信息
    const { data: families } = await db.collection('families')
      .where({ _id: member.familyId })
      .get();

    if (families.length === 0) {
      return { success: false, error: '家庭不存在' };
    }

    return {
      success: true,
      openid,
      familyId: member.familyId,
      familyName: families[0].name,
      memberId: member._id,
      memberName: member.name,
      role: member.role
    };
  } catch (err) {
    console.error('登录失败:', err);
    return { success: false, error: err.message };
  }
}

/**
 * 获取当前用户信息
 */
async function getMyInfo(openid) {
  try {
    const { data: members } = await db.collection('members')
      .where({ wechatOpenId: openid, status: 'active' })
      .get();

    if (members.length === 0) {
      return { success: false, needCreateFamily: true };
    }

    const member = members[0];
    const { data: families } = await db.collection('families')
      .where({ _id: member.familyId })
      .get();

    return {
      success: true,
      familyId: member.familyId,
      familyName: families.length > 0 ? families[0].name : '',
      memberId: member._id,
      memberName: member.name,
      role: member.role,
      points: member.points || 0
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 创建家庭（第一个家长）
 */
async function createFamily(openid, familyName) {
  try {
    const { data: existing } = await db.collection('members')
      .where({ wechatOpenId: openid, status: 'active' })
      .get();

    if (existing.length > 0) {
      return { success: false, error: '您已属于一个家庭' };
    }

    const familyResult = await db.collection('families').add({
      data: {
        name: familyName || '我的家庭',
        creatorOpenId: openid,
        createdAt: db.serverDate()
      }
    });

    const familyId = familyResult._id;

    const memberResult = await db.collection('members').add({
      data: {
        familyId,
        name: '家长',
        role: 'parent',
        avatar: '',
        wechatOpenId: openid,
        points: 0,
        status: 'active',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    });

    return {
      success: true,
      familyId,
      familyName: familyName || '我的家庭',
      memberId: memberResult._id,
      memberName: '家长',
      role: 'parent',
      openid
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 通过邀请码加入家庭
 */
async function joinFamily(openid, inviteCode) {
  // TODO: 邀请码绑定流程，MVP 后期实现
  return { success: false, error: '邀请码功能开发中' };
}

/**
 * 生成绑定邀请码（短时效）
 */
async function generateInviteCode(openid, memberId) {
  try {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    const expireAt = Date.now() + 10 * 60 * 1000;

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
