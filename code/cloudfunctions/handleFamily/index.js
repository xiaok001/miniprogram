const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  switch (event.action) {
    case 'create':
      return await createFamily(openid, event.name);
    case 'getInfo':
      return await getFamilyInfo(openid, event.familyId);
    default:
      return { success: false, error: '未知操作' };
  }
};

async function createFamily(openid, name) {
  try {
    const result = await db.collection('families').add({
      data: {
        name: name || '我的家庭',
        creatorOpenId: openid,
        createdAt: db.serverDate()
      }
    });
    return { success: true, familyId: result._id };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function getFamilyInfo(openid, familyId) {
  try {
    const { data } = await db.collection('families')
      .where({ _id: familyId })
      .get();

    if (data.length === 0) {
      return { success: false, error: '家庭不存在' };
    }

    return { success: true, family: data[0] };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
