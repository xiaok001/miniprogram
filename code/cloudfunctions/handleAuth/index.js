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
    case 'updateMemberProfile':
      return await updateMemberProfile(openid, event.memberId, event.name, event.avatar);
    case 'leaveFamily':
      return await leaveFamily(openid);
    case 'removeMember':
      return await removeMember(openid, event.memberId);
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

/**
 * 修改成员资料（昵称与头像）
 */
async function updateMemberProfile(openid, memberId, name, avatar) {
  try {
    if (!name || typeof name !== 'string' || !name.trim()) {
      return { success: false, error: '成员名称不能为空' };
    }
    const cleanName = name.trim();
    if (cleanName.length > 12) {
      return { success: false, error: '名称长度不能超过12个字' };
    }

    // 1. 查找操作者信息
    const { data: operatorMembers } = await db.collection('members')
      .where({ wechatOpenId: openid, status: 'active' })
      .get();

    if (operatorMembers.length === 0) {
      return { success: false, error: '未找到操作者信息' };
    }
    const operator = operatorMembers[0];

    // 2. 查找目标成员信息
    const { data: targetMembers } = await db.collection('members')
      .where({ _id: memberId, familyId: operator.familyId, status: 'active' })
      .get();

    if (targetMembers.length === 0) {
      return { success: false, error: '目标成员不存在' };
    }
    const target = targetMembers[0];

    // 3. 权限校验：家长/长辈可修改全家成员，其他成员只能修改自己
    const isManager = operator.role === 'parent' || operator.role === 'grandparent';
    if (!isManager && operator._id !== target._id) {
      return { success: false, error: '无权限修改该成员资料' };
    }

    const updateData = {
      name: cleanName,
      updatedAt: db.serverDate()
    };
    if (avatar !== undefined) {
      updateData.avatar = avatar;
    }

    await db.collection('members').doc(memberId).update({
      data: updateData
    });

    return {
      success: true,
      memberId,
      name: cleanName,
      avatar: avatar !== undefined ? avatar : target.avatar
    };
  } catch (err) {
    console.error('修改成员资料失败:', err);
    return { success: false, error: err.message };
  }
}

/**
 * 当前微信号退出家庭（解绑微信）
 */
async function leaveFamily(openid) {
  try {
    const { data: members } = await db.collection('members')
      .where({ wechatOpenId: openid, status: 'active' })
      .get();

    if (members.length === 0) {
      return { success: false, error: '您当前未加入任何家庭' };
    }

    const member = members[0];
    const familyId = member.familyId;

    // 检查家庭中所有活跃成员
    const { data: allMembers } = await db.collection('members')
      .where({ familyId, status: 'active' })
      .get();

    // 查找家庭信息
    const { data: families } = await db.collection('families')
      .where({ _id: familyId })
      .get();

    const family = families[0];
    const isCreator = family && family.creatorOpenId === openid;

    // 如果家庭仅有 1 人（自己），退出时解散家庭
    if (allMembers.length <= 1) {
      await db.collection('members').doc(member._id).update({
        data: {
          wechatOpenId: null,
          status: 'inactive',
          updatedAt: db.serverDate()
        }
      });
      if (family) {
        await db.collection('families').doc(familyId).update({
          data: {
            status: 'inactive',
            updatedAt: db.serverDate()
          }
        });
      }
      return { success: true, dissolved: true };
    }

    // 若是创建者且家庭还有其他成员，尝试将 creatorOpenId 移交给下一个家长/长辈
    if (isCreator) {
      const otherParents = allMembers.filter(m => m._id !== member._id && (m.role === 'parent' || m.role === 'grandparent') && m.wechatOpenId);
      const newCreatorOpenId = otherParents.length > 0 ? otherParents[0].wechatOpenId : '';
      if (family) {
        await db.collection('families').doc(familyId).update({
          data: {
            creatorOpenId: newCreatorOpenId,
            updatedAt: db.serverDate()
          }
        });
      }
    }

    // 将当前成员解绑微信
    await db.collection('members').doc(member._id).update({
      data: {
        wechatOpenId: null,
        inviteCode: '',
        inviteCodeExpireAt: 0,
        updatedAt: db.serverDate()
      }
    });

    return { success: true };
  } catch (err) {
    console.error('退出家庭失败:', err);
    return { success: false, error: err.message };
  }
}

/**
 * 家长移除成员（解绑微信并将成员设为 inactive）
 */
async function removeMember(openid, memberId) {
  try {
    // 1. 查找操作者
    const { data: operatorMembers } = await db.collection('members')
      .where({ wechatOpenId: openid, status: 'active' })
      .get();

    if (operatorMembers.length === 0) {
      return { success: false, error: '未找到操作者信息' };
    }
    const operator = operatorMembers[0];
    if (operator.role !== 'parent' && operator.role !== 'grandparent') {
      return { success: false, error: '仅家长/长辈可管理成员' };
    }

    if (operator._id === memberId) {
      return { success: false, error: '无法直接移除自己，请使用退出家庭功能' };
    }

    // 2. 查找目标成员
    const { data: targetMembers } = await db.collection('members')
      .where({ _id: memberId, familyId: operator.familyId, status: 'active' })
      .get();

    if (targetMembers.length === 0) {
      return { success: false, error: '目标成员不存在' };
    }

    // 将成员标记为 inactive 并解绑微信
    await db.collection('members').doc(memberId).update({
      data: {
        status: 'inactive',
        wechatOpenId: null,
        inviteCode: '',
        inviteCodeExpireAt: 0,
        updatedAt: db.serverDate()
      }
    });

    return { success: true };
  } catch (err) {
    console.error('移除成员失败:', err);
    return { success: false, error: err.message };
  }
}
