const cloud = require('wx-server-sdk');
const crypto = require('crypto');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const PIN_SALT = 'homepoint_pin_2026';

function hashPin(pin) {
  return crypto.createHash('sha256').update(pin + PIN_SALT).digest('hex');
}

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
    case 'setPin':
      return await setPin(openid, event.pin);
    case 'verifyPin':
      return await verifyPin(event.memberId, event.pin);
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
 * 通过邀请码加入家庭（绑定 openid 到已有成员记录）
 */
async function joinFamily(openid, inviteCode) {
  try {
    // 1. 检查该 openid 是否已属于某个家庭
    const { data: existing } = await db.collection('members')
      .where({ wechatOpenId: openid, status: 'active' })
      .get();

    if (existing.length > 0) {
      return { success: false, error: '您已属于一个家庭' };
    }

    // 2. 查找匹配的邀请码
    const { data: members } = await db.collection('members')
      .where({ inviteCode, status: 'active' })
      .get();

    if (members.length === 0) {
      return { success: false, error: '邀请码无效' };
    }

    const member = members[0];

    // 3. 检查邀请码是否过期
    if (!member.inviteCodeExpireAt || Date.now() > member.inviteCodeExpireAt) {
      return { success: false, error: '邀请码已过期，请让家人重新生成' };
    }

    // 4. 绑定 openid 到该成员记录
    await db.collection('members').doc(member._id).update({
      data: {
        wechatOpenId: openid,
        inviteCode: '',              // 清除已使用的邀请码
        inviteCodeExpireAt: 0,
        updatedAt: db.serverDate()
      }
    });

    // 5. 获取家庭信息
    const { data: families } = await db.collection('families')
      .where({ _id: member.familyId })
      .get();

    const familyName = families.length > 0 ? families[0].name : '';

    return {
      success: true,
      openid,
      familyId: member.familyId,
      familyName,
      memberId: member._id,
      memberName: member.name,
      role: member.role
    };
  } catch (err) {
    console.error('加入家庭失败:', err);
    return { success: false, error: err.message };
  }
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

/**
 * 设置/修改 PIN 码（仅家长/长辈可设置自己的 PIN）
 */
async function setPin(openid, pin) {
  try {
    if (!pin || !/^\d{4}$/.test(pin)) {
      return { success: false, error: 'PIN 必须为 4 位数字' };
    }

    const { data: members } = await db.collection('members')
      .where({ wechatOpenId: openid, status: 'active' })
      .get();

    if (members.length === 0) {
      return { success: false, error: '成员不存在' };
    }

    const member = members[0];
    if (member.role !== 'parent' && member.role !== 'grandparent') {
      return { success: false, error: '仅家长/长辈可设置 PIN' };
    }

    await db.collection('members').doc(member._id).update({
      data: {
        pinHash: hashPin(pin),
        updatedAt: db.serverDate()
      }
    });

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 验证 PIN 码
 */
async function verifyPin(memberId, pin) {
  try {
    if (!pin || !/^\d{4}$/.test(pin)) {
      return { success: false, error: 'PIN 格式错误' };
    }

    const { data: members } = await db.collection('members')
      .where({ _id: memberId, status: 'active' })
      .get();

    if (members.length === 0) {
      return { success: false, error: '成员不存在' };
    }

    const member = members[0];

    if (!member.pinHash) {
      return { success: false, error: '该成员未设置 PIN', noPin: true };
    }

    if (member.pinHash !== hashPin(pin)) {
      return { success: false, error: 'PIN 码错误' };
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
