
'use strict';

const { Notification } = require('../models');

async function notifyMany({ recipients = [], actorId, type, entity, entityId, title, body, data }) {
  if (!recipients || recipients.length === 0) return 0;
  const rows = recipients.map((rid) => ({
    recipientId: rid,
    actorId, type, entity, entityId, title, body, data,
  }));
  const created = await Notification.bulkCreate(rows);
  return created.length;
}

async function notifyOne({ recipientId, actorId, type, entity, entityId, title, body, data }) {
  const r = await Notification.create({ recipientId, actorId, type, entity, entityId, title, body, data });
  return r?.id;
}

module.exports = { notifyMany, notifyOne };
