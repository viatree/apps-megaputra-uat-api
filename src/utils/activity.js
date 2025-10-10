const { ActivityLog } = require('../models');

async function logActivity({ workOrderId, actorId, action, meta }) {
  try {
    await ActivityLog.create({ workOrderId, actorId, action, meta });
  } catch (e) {
    
    console.error('Activity log error:', e.message);
  }
}

module.exports = { logActivity };
