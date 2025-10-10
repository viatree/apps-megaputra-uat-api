'use strict';

const { Op } = require('sequelize');
const { Notification } = require('../models');

function ok(res, payload = {}) { return res.json({ ok: true, ...payload }); }
function bad(res, msg = 'Bad Request', code = 400) { return res.status(code).json({ ok: false, error: msg }); }

async function list(req, res) {
  const userId = req.user?.id;
  if (!userId) return bad(res, 'Unauthorized', 401);

  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const offset = Number(req.query.offset) || 0;
  const onlyUnread = req.query.onlyUnread === '1';

  const where = { recipientId: userId };
  if (onlyUnread) where.isRead = false;

  const [items, total, unread] = await Promise.all([
    Notification.findAll({ where, order: [['createdAt', 'DESC']], limit, offset }),
    Notification.count({ where: { recipientId: userId } }),
    Notification.count({ where: { recipientId: userId, isRead: false } }),
  ]);

  return res.json({ items, total, unread });
}

async function markRead(req, res) {
  const userId = req.user?.id;
  if (!userId) return bad(res, 'Unauthorized', 401);

  const { all, ids = [] } = req.body || {};
  const where = { recipientId: userId, isRead: false };

  if (!all) {
    if (!Array.isArray(ids) || !ids.length) return bad(res, 'ids kosong atau salah');
    where.id = { [Op.in]: ids };
  }

  const [updated] = await Notification.update(
    { isRead: true, readAt: new Date() },
    { where }
  );

  return ok(res, { updated });
}

async function markOneRead(req, res) {
  const userId = req.user?.id;
  if (!userId) return bad(res, 'Unauthorized', 401);
  const id = Number(req.params.id);
  if (!id) return bad(res, 'invalid id');

  const [updated] = await Notification.update(
    { isRead: true, readAt: new Date() },
    { where: { id, recipientId: userId, isRead: false } }
  );

  return ok(res, { updated });
}

async function removeOne(req, res) {
  const userId = req.user?.id;
  if (!userId) return bad(res, 'Unauthorized', 401);
  const id = Number(req.params.id);
  if (!id) return bad(res, 'invalid id');

  const deleted = await Notification.destroy({ where: { id, recipientId: userId } });
  return ok(res, { deleted });
}

async function counter(req, res) {
  const userId = req.user?.id;
  if (!userId) return bad(res, 'Unauthorized', 401);

  const [unread, total] = await Promise.all([
    Notification.count({ where: { recipientId: userId, isRead: false } }),
    Notification.count({ where: { recipientId: userId } }),
  ]);
  return res.json({ unread, total });
}

module.exports = {
  list,
  counter,
  markRead,
  markOneRead,
  removeOne,
};
