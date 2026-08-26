const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  try {
    const { familyId } = event;

    // 获取本周一日期
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.getFullYear(), now.getMonth(), diff);
    monday.setHours(0, 0, 0, 0);

    // 聚合查询：按成员统计本周 task_reward 类型的积分总和
    const { data: records } = await db.collection('point_records')
      .where({
        familyId,
        type: 'task_reward',
        createdAt: _.gte(monday)
      })
      .get();

    // 按成员汇总
    const memberPoints = {};
    records.forEach(record => {
      if (!memberPoints[record.memberId]) {
        memberPoints[record.memberId] = 0;
      }
      memberPoints[record.memberId] += record.amount;
    });

    // 获取孩子成员列表
    const { data: members } = await db.collection('members')
      .where({ familyId, role: 'child', status: 'active' })
      .get();

    // 合并排名数据
    const ranking = members
      .map(member => ({
        memberId: member._id,
        name: member.name,
        avatar: member.avatar,
        weeklyPoints: memberPoints[member._id] || 0,
        totalPoints: member.points || 0
      }))
      .sort((a, b) => b.weeklyPoints - a.weeklyPoints)
      .map((item, index) => ({ ...item, rank: index + 1 }));

    return { success: true, ranking };
  } catch (err) {
    return { success: false, error: err.message };
  }
};
