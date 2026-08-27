const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;
const MAX_BATCH = 100;

const COLLECTIONS = [
  'families',
  'members',
  'tasks',
  'task_records',
  'rewards',
  'redemption_records',
  'point_records',
  'penalty_items',
  'penalty_records'
];

async function clearCollection(name) {
  let total = 0;
  while (true) {
    const { data } = await db.collection(name).limit(MAX_BATCH).get();
    if (data.length === 0) break;

    const ids = data.map(item => item._id);
    await db.collection(name).where({ _id: _.in(ids) }).remove();
    total += ids.length;

    if (data.length < MAX_BATCH) break;
  }
  return total;
}

exports.main = async () => {
  const results = {};

  for (const name of COLLECTIONS) {
    try {
      const count = await clearCollection(name);
      results[name] = { success: true, deleted: count };
    } catch (err) {
      results[name] = { success: false, error: err.message };
    }
  }

  return { success: true, results };
};
