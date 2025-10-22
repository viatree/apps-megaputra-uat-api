'use strict';

const { Op, fn, col, literal } = require('sequelize');
const crypto = require('crypto');
const dayjs = require('dayjs');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const mime = require('mime-types');

const {
  sequelize,
  WorkOrder, WorkOrderComment, WorkOrderAttachment, WorkOrderHistory,
  WorkOrderStatus, WorkOrderPriority, WorkOrderCategory, User, Division, Technician,
} = require('../models');
const { notifyWorkOrder } = require('../utils/notifyWorkOrder');


let nas;
try { nas = require('../src/lib/nas'); } catch { nas = require('../lib/nas'); }
const { workorderDirByDate, ensureDir, toRel, toApiUrl } = nas;


const clampInt = (val, def, min, max) => {
  const n = parseInt(val, 10);
  const v = Number.isFinite(n) ? n : def;
  return Math.max(min, Math.min(max, v));
};
async function statusId(code) {
  if (!code) return null;
  const r = await WorkOrderStatus.findOne({ where: { code: String(code).toUpperCase() } }).catch(() => null);
  return r?.id || null;
}
function randPublicId(len = 16) {
  return crypto.randomBytes(Math.ceil(len / 2)).toString('hex').slice(0, len);
}
async function resolvePriority({ priority_id, priority_code, priority_name }) {
  if (priority_id) {
    const row = await WorkOrderPriority.findByPk(priority_id).catch(() => null);
    if (row?.id) return row.id;
  }
  if (priority_code) {
    const row = await WorkOrderPriority.findOne({ where: { code: String(priority_code).toUpperCase() } }).catch(() => null);
    if (row?.id) return row.id;
  }
  if (priority_name) {
    const row = await WorkOrderPriority.findOne({ where: { name: String(priority_name) } }).catch(() => null);
    if (row?.id) return row.id;
  }
  return null;
}
function getRoleCode(user) { return String(user?.role || user?.Role?.code || user?.role_code || '').toUpperCase(); }
function scopeByRole(user) {
  const role = getRoleCode(user);
  const divisionId = user?.divisionId ?? user?.division_id ?? null;
  const isTechnician =
    user?.isTechnician === true || user?.is_technician === 1 || ['TEKNISI', 'TECHNICIAN'].includes(role);

  if (['ADMINISTRATOR', 'ADMIN', 'SUPERADMIN', 'SUPER_ADMIN'].includes(role)) return {};

  if (['ADMIN_DIVISI', 'ADMIN_DIVISION', 'DIVISION_ADMIN'].includes(role) && divisionId) {
    const divId = Number(divisionId);
    return {
      [Op.or]: [
        { '$assignee.division_id$': divId },
        literal(`CAST(JSON_UNQUOTE(JSON_EXTRACT(\`WorkOrder\`.\`info_text\`, '$.assigned_division_id')) AS UNSIGNED) = ${divId}`),
      ],
    };
  }

  if (isTechnician) return { assigned_to_id: user.id };
  return { requester_id: user.id };
}
function resolveWoPrefix() { return 'MP-F-IT-005'; }

function collectFiles(req) {
  if (Array.isArray(req.files)) return req.files;
  if (req.files && typeof req.files === 'object') return Object.values(req.files).flat().filter(Boolean);
  return [];
}

async function generateNextWoNo(t) {
  const prefix = `${resolveWoPrefix()}/`;
  const last = await WorkOrder.findOne({
    where: { wo_no: { [Op.like]: `${prefix}%` } },
    order: [['wo_no', 'DESC']], transaction: t, lock: t?.LOCK?.UPDATE,
  });
  let nextNum = 1;
  if (last?.wo_no) {
    const tail = String(last.wo_no).slice(prefix.length);
    const parsed = parseInt(tail, 10);
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

const HOLD_ACTIVE = { NONE: 0, ON: 1, PENDING: 2 };
const now = () => new Date();

async function countByStatus(whereScope) {
  const rows = await WorkOrder.findAll({
    where: { ...whereScope, hold_active: { [Op.or]: [0, null] } },
    attributes: ['status_id', [fn('COUNT', col('WorkOrder.id')), 'cnt']],
    include: [{ model: WorkOrderStatus, as: 'status', attributes: ['code', 'state'] }],
    group: ['status_id', 'status.id'],
    order: [['status_id', 'ASC']],
  });

  const out = { ON_PROCESS: 0, DONE: 0, REVISED: 0, CLOSED: 0, HOLD: 0 };
  rows.forEach((r) => {
    const code = String(r?.status?.code || '').toUpperCase();
    const n = Number(r.get('cnt') || 0);
    if (out[code] != null) out[code] = n;
  });

  out.HOLD = await WorkOrder.count({ where: { ...whereScope, hold_active: { [Op.gt]: 0 } } });
  return out;
}


module.exports = {
  summary: async (_req, res) => {
    try {
      const grouped = await countByStatus({});
      const total = grouped.ON_PROCESS + grouped.DONE + grouped.REVISED + grouped.CLOSED;
      const seven = dayjs().subtract(7, 'day').toDate();
      const report7d = await WorkOrder.count({ where: { created_at: { [Op.gte]: seven } } });

      return res.json({
        total, open: total - (grouped.CLOSED || 0),
        in_progress: grouped.ON_PROCESS || 0,
        revised: grouped.REVISED || 0,
        closed: grouped.CLOSED || 0,
        hold: grouped.HOLD || 0,
        report: report7d || 0,
      });
    } catch (e) {
      console.error('WO_SUMMARY_ERR', e);
      return res.status(500).json({ error: 'Internal error' });
    }
  },

  list: async (req, res) => {
    try {
      const { status, assignedTo, divisionId, q } = req.query;
      const page = clampInt(req.query.page, 1, 1, 1e9);
      const pageSize = clampInt(req.query.pageSize, 20, 1, 100);

      const where = { ...scopeByRole(req.user) };
      if (assignedTo) where.assigned_to_id = assignedTo;
      if (divisionId) where.division_id = divisionId;
      if (q) {
        where[Op.or] = [
          { title: { [Op.like]: `%${q}%` } },
          { wo_no: { [Op.like]: `%${q}%` } },
          { location: { [Op.like]: `%${q}%` } },
        ];
      }

      if (status && String(status).toUpperCase() === 'HOLD') {
        where.hold_active = { [Op.gt]: 0 };
      } else {
        where.hold_active = { [Op.or]: [0, null] };
        if (status) {
          const sid = await statusId(status);
          if (sid) where.status_id = sid;
        }
      }

      const { rows, count } = await WorkOrder.findAndCountAll({
        where,
        include: [
          {
            model: User, as: 'requester',
            attributes: ['id', 'full_name', 'email', 'division_id'],
            include: [{ model: Division, as: 'Division', attributes: ['id', 'name'] }]
          },
          { model: User, as: 'assignee', attributes: ['id', 'full_name', 'email', 'division_id'] },
          { model: Division, attributes: ['id', 'name'] },
          { model: WorkOrderStatus, as: 'status', attributes: ['id', 'code', 'name', 'state'] },
          { model: WorkOrderPriority, as: 'priority', attributes: ['id', 'code', 'name'] },
          { model: WorkOrderCategory, as: 'category', attributes: ['id', 'name'] },
        ],
        order: [['created_at', 'DESC']],
        limit: pageSize,
        offset: (page - 1) * pageSize,
      });

      return res.json({ rows, count, page, pageSize });
    } catch (e) {
      console.error('WO_LIST_ERR', e);
      return res.status(500).json({ error: 'Internal error' });
    }
  },

  get: async (req, res) => {
    try {
      const wo = await WorkOrder.findByPk(req.params.id, {
        include: [
          {
            model: User, as: 'requester',
            attributes: ['id', 'full_name', 'email', 'division_id'],
            include: [{ model: Division, as: 'Division', attributes: ['id', 'name'] }]
          },
          { model: User, as: 'assignee', attributes: ['id', 'full_name', 'email', 'division_id'] },
          { model: Division, attributes: ['id', 'name'] },
          { model: WorkOrderStatus, as: 'status', attributes: ['id', 'code', 'name'] },
          { association: WorkOrder.associations.priority, attributes: ['id', 'code', 'name'] },
          { model: WorkOrderCategory, as: 'category', attributes: ['id', 'name'] },
          { model: WorkOrderAttachment, attributes: ['id', 'file_name', 'file_path', 'mime_type', 'created_at'], separate: true, order: [['created_at', 'DESC']] },
          { model: WorkOrderHistory, attributes: ['id', 'event_type', 'message', 'acted_by', 'created_at'], include: [{ model: User, as: 'actor', attributes: ['id', 'full_name'] }], separate: true, order: [['created_at', 'DESC']] },
        ],
      });
      if (!wo) return res.status(404).json({ error: 'Not Found' });
      return res.json(wo);
    } catch (e) {
      console.error('WO_GET_ERR', e?.message, e?.stack);
      return res.status(500).json({ error: 'Internal error' });
    }
  },

  recent: async (req, res) => {
    try {
      const limit = clampInt(req.query.limit, 5, 1, 50);
      const rows = await WorkOrder.findAll({
        include: [
          { model: User, as: 'assignee', attributes: ['id', 'full_name', 'email', 'division_id'], required: false },
          { model: Division, attributes: ['id', 'name'], required: false },
          { model: WorkOrderStatus, as: 'status', attributes: ['code', 'name'], required: false },
          { model: WorkOrderPriority, as: 'priority', attributes: ['id', 'code', 'name'], required: false },
        ],
        order: [['created_at', 'DESC']], limit,
      });

      return res.json(rows.map(r => ({
        id: r.id, title: r.title,
        division: r.Division?.name || '',
        issue: r.background_text || '',
        priority: r.priority?.name || r.priority?.code || 'Medium',
        status: r.status?.name || r.status?.code || 'ON_PROCESS',
        assigneeId: r.assigned_to_id,
        assigneeDivId: r.assignee?.division_id ?? null,
        createdAt: r.created_at,
      })));
    } catch (e) {
      console.error('WO_RECENT_ERR', e);
      return res.json([]);
    }
  },

  create: async (req, res) => {
    try {
      const {
        title, background_text, division_id,
        due_date = null, category_id = null, action,
        priority_id = null, priority_code = null, priority_name = null,
        location = null, info_text = null, machine_id = null, notify = false,
      } = req.body;

      if (!title || !background_text || !division_id) {
        return res.status(400).json({ error: 'title, background_text, division_id required' });
      }

      const statusCode = String(action).toLowerCase() === 'draft' ? 'DRAFT' : 'ON_PROCESS';
      const stid = await statusId(statusCode);
      const finalPriorityId = await resolvePriority({ priority_id, priority_code, priority_name });

      const result = await sequelize.transaction(async (t) => {
        const nextWoNo = await generateNextWoNo(t);
        const wo = await WorkOrder.create({
          public_id: randPublicId(16),
          wo_no: nextWoNo,
          title, background_text, division_id,
          info_text: (info_text && String(info_text).trim() !== '') ? info_text : null,
          due_date, requester_id: req.user.id, status_id: stid,
          priority_id: finalPriorityId, category_id, location,
          machine_id: machine_id || null,
        }, { transaction: t });

        await WorkOrderHistory.create({
          work_order_id: wo.id,
          event_type: statusCode === 'DRAFT' ? 'drafted' : 'submitted',
          message: statusCode === 'DRAFT' ? 'Saved as draft' : 'Work Order Submitted',
          acted_by: req.user.id,
        }, { transaction: t });

        return wo;
      });

      if (notify) {
        const full = await WorkOrder.findByPk(result.id, {
          include: [
            { model: Division, attributes: ['id', 'name'] },
            { association: WorkOrder.associations.priority, attributes: ['id', 'code', 'name'] },
            {
              model: User, as: 'requester',
              attributes: ['id', 'full_name', 'email', 'division_id'],
              include: [{ model: Division, as: 'Division', attributes: ['id', 'name'] }]
            },
          ],
        });
        await notifyWorkOrder(full, 'submitted').catch(e => console.warn('MAIL_ERR(create-submit):', e?.message));
      }
      return res.status(201).json(result);
    } catch (e) {
      console.error('WO_CREATE_ERR', e);
      return res.status(500).json({ error: 'Internal error' });
    }
  },

  update: async (req, res) => {
    try {
      const {
        title, background_text, info_text, division_id, due_date, category_id,
        priority_id = undefined, priority_code = undefined, priority_name = undefined,
        location = undefined, machine_id = undefined, notify = false,
      } = req.body;

      const result = await sequelize.transaction(async (t) => {
        const wo = await WorkOrder.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE });
        if (!wo) return null;

        const beforeDivId = Number(wo.division_id);
        const beforeWoNo = wo.wo_no;

        if (title !== undefined) wo.title = title;
        if (background_text !== undefined) wo.background_text = background_text;
        if (info_text !== undefined) wo.info_text = (info_text && String(info_text).trim() !== '') ? info_text : null;
        if (due_date !== undefined) wo.due_date = due_date;
        if (category_id !== undefined) wo.category_id = category_id;
        if (location !== undefined) wo.location = location;
        if (machine_id !== undefined) wo.machine_id = machine_id || null;

        if (priority_id !== undefined || priority_code !== undefined || priority_name !== undefined) {
          const pid = await resolvePriority({ priority_id, priority_code, priority_name });
          wo.priority_id = pid || null;
        }

        let didRenumber = false;
        if (division_id !== undefined && Number(division_id) !== beforeDivId) {
          wo.division_id = division_id;
          const newWoNo = await generateNextWoNo(t);
          wo.wo_no = newWoNo;
          didRenumber = true;
        }

        await wo.save({ transaction: t });

        if (didRenumber) {
          const [fromDiv, toDiv] = await Promise.all([
            Division.findByPk(beforeDivId, { transaction: t, attributes: ['id', 'name'] }),
            Division.findByPk(division_id, { transaction: t, attributes: ['id', 'name'] }),
          ]);
          await WorkOrderHistory.create({
            work_order_id: wo.id,
            event_type: 'renumbered',
            message: `WO No changed from ${beforeWoNo} to ${wo.wo_no} (Division changed ${fromDiv?.name || beforeDivId} -> ${toDiv?.name || division_id})`,
            acted_by: req.user.id,
          }, { transaction: t });
        }

        return wo;
      });

      if (!result) return res.status(404).json({ error: 'Not found' });

      if (notify) {
        const full = await WorkOrder.findByPk(result.id, {
          include: [
            { model: Division, attributes: ['id', 'name'] },
            { association: WorkOrder.associations.priority, attributes: ['id', 'code', 'name'] },
            {
              model: User, as: 'requester',
              attributes: ['id', 'full_name', 'email', 'division_id'],
              include: [{ model: Division, as: 'Division', attributes: ['id', 'name'] }]
            },
          ],
        });
        await notifyWorkOrder(full, 'submitted').catch((e) => console.warn('MAIL_ERR(update-submit):', e?.message));
      }
      return res.json(result);
    } catch (e) {
      console.error('WO_UPDATE_ERR', e);
      return res.status(500).json({ error: 'Internal error' });
    }
  },

  comment: async (req, res) => {
    try {
      const { body } = req.body;
      if (!body) return res.status(400).json({ error: 'body required' });
      const wo = await WorkOrder.findByPk(req.params.id);
      if (!wo) return res.status(404).json({ error: 'Not found' });

      const row = await WorkOrderComment.create({
        work_order_id: wo.id,
        commented_by: req.user.id,
        comment_text: String(body),
      });

      await WorkOrderHistory.create({
        work_order_id: row.work_order_id,
        event_type: 'comment',
        message: String(body),
        acted_by: req.user.id,
      });

      return res.status(201).json(row);
    } catch (e) {
      console.error('WO_COMMENT_ERR', e);
      return res.status(500).json({ error: 'Internal error' });
    }
  },

  assign: async (req, res) => {
    try {
      const { assignedToId } = req.body;
      const wo = await WorkOrder.findByPk(req.params.id, {
        include: [{ model: User, as: 'assignee', attributes: ['id', 'full_name'] }],
      });
      if (!wo) return res.status(404).json({ error: 'Not found' });

      const techUser = await User.findByPk(assignedToId, { attributes: ['id', 'full_name'] }).catch(() => null);
      const techMap = await Technician.findByPk(assignedToId).catch(() => null);
      if (!techMap || Number(techMap.is_active) !== 1) {
        return res.status(400).json({ error: 'assignedToId is not an active technician' });
      }

      wo.assigned_to_id = assignedToId;
      await wo.save();

      await WorkOrderHistory.create({
        work_order_id: wo.id,
        event_type: 'assigned',
        message: `Assigned to ${techUser?.full_name || assignedToId}`,
        acted_by: req.user.id,
      });

      return res.json(wo);
    } catch (e) {
      console.error('WO_ASSIGN_ERR', e);
      return res.status(500).json({ error: 'Internal error' });
    }
  },

  changeStatus: async (req, res) => {
    try {
      let up = String(req.body?.status || '').trim().toUpperCase();
      if (!up) return res.status(400).json({ error: 'status required' });

      const alias = { SUBMITTED: 'DONE', RESUBMIT: 'ON_PROCESS', IN_PROGRESS: 'ON_PROCESS' };
      if (alias[up]) up = alias[up];

      const sid = await statusId(up);
      if (!sid) return res.status(400).json({ error: 'invalid status code' });

      const wo = await WorkOrder.findByPk(req.params.id);
      if (!wo) return res.status(404).json({ error: 'Not found' });

      const fromId = wo.status_id;
      wo.status_id = sid;
      if (up === 'CLOSED') wo.closed_at = new Date();
      else if (up !== 'DONE') wo.closed_at = null;
      await wo.save();

      const nice =
        up === 'DONE' ? 'Marked as Submitted' :
          up === 'REVISED' ? 'Sent to Revised' :
            up === 'ON_PROCESS' ? 'Resubmitted' :
              up === 'CLOSED' ? 'Closed' : `Status -> ${up}`;

      await WorkOrderHistory.create({
        work_order_id: wo.id,
        event_type: 'status_change',
        message: nice,
        from_status_id: fromId,
        to_status_id: sid,
        acted_by: req.user.id,
      });

      const text = String(req.body?.comment || '').trim();
      if (text) {
        await WorkOrderComment.create({ work_order_id: wo.id, commented_by: req.user.id, comment_text: text });
        await WorkOrderHistory.create({ work_order_id: wo.id, event_type: 'comment', message: text, acted_by: req.user.id });
      }

      const full = await WorkOrder.findByPk(wo.id, {
        include: [
          { model: Division, attributes: ['id', 'name'] },
          { association: WorkOrder.associations.priority, attributes: ['id', 'code', 'name'] },
          {
            model: User, as: 'requester', attributes: ['id', 'full_name', 'email', 'division_id'],
            include: [{ model: Division, as: 'Division', attributes: ['id', 'name'] }]
          },
          { model: User, as: 'assignee', attributes: ['id', 'full_name', 'email'] },
          { model: WorkOrderStatus, as: 'status', attributes: ['id', 'code', 'name'] },
        ],
      });

      const actionMap = { DONE: 'status:DONE', REVISED: 'status:REVISED', ON_PROCESS: 'status:RESUBMIT', CLOSED: 'status:CLOSED' };
      notifyWorkOrder(full, actionMap[up] || `status:${up}`).catch(e => console.warn('MAIL_ERR(changeStatus):', e?.message || e));
      return res.json(wo);
    } catch (e) {
      console.error('WO_STATUS_ERR', e);
      return res.status(500).json({ error: 'Internal error' });
    }
  },

  holdAction: async (req, res) => {
    try {
      const { action, reason_code = null, eta_at = null, note = null, comment = null } = req.body || {};
      const act = String(action || '').toLowerCase();
      if (!['request', 'approve', 'reject', 'release'].includes(act)) {
        return res.status(400).json({ error: 'invalid action' });
      }

      const wo = await WorkOrder.findByPk(req.params.id);
      if (!wo) return res.status(404).json({ error: 'Not Found' });

      if (act === 'request') {
        wo.hold_active = 2;
        wo.hold_reason_code = reason_code;
        wo.hold_eta_at = eta_at ? new Date(eta_at) : null;
        await wo.save();

        await WorkOrderHistory.create({
          work_order_id: wo.id, event_type: 'hold_request',
          message: note || 'Hold requested', acted_by: req.user.id,
        });
        if (comment) {
          await WorkOrderComment.create({ work_order_id: wo.id, commented_by: req.user.id, comment_text: comment });
          await WorkOrderHistory.create({ work_order_id: wo.id, event_type: 'comment', message: comment, acted_by: req.user.id });
        }
        return res.json({ ok: true, state: 'PENDING' });
      }

      if (act === 'approve') {
        wo.hold_active = 1;
        wo.hold_started_at = new Date();
        await wo.save();

        await WorkOrderHistory.create({
          work_order_id: wo.id, event_type: 'hold_approved',
          message: note || 'Hold approved', acted_by: req.user.id,
        });
        return res.json({ ok: true, state: 'ON' });
      }

      if (act === 'reject') {
        wo.hold_total_seconds = Number(wo.hold_total_seconds || 0);
        wo.hold_active = 0;
        wo.hold_reason_code = null;
        wo.hold_eta_at = null;
        wo.hold_started_at = null;
        await wo.save();

        await WorkOrderHistory.create({
          work_order_id: wo.id, event_type: 'hold_rejected',
          message: note || 'Hold rejected', acted_by: req.user.id,
        });
        return res.json({ ok: true, state: 'NONE' });
      }

      const started = wo.hold_started_at ? new Date(wo.hold_started_at) : null;
      const add = started ? Math.max(0, Math.floor((Date.now() - started.getTime()) / 1000)) : 0;
      wo.hold_total_seconds = Number(wo.hold_total_seconds || 0) + add;
      wo.hold_active = 0;
      wo.hold_started_at = null;
      await wo.save();

      await WorkOrderHistory.create({
        work_order_id: wo.id, event_type: 'hold_released',
        message: note || 'Hold released', acted_by: req.user.id,
      });
      return res.json({ ok: true, state: 'NONE', added_seconds: add });
    } catch (e) {
      console.error('WO_HOLD_ERR', e);
      return res.status(500).json({ error: 'Internal error' });
    }
  },


  uploadAttachments: async (req, res) => {
    try {
      const woId = String(req.params.id);
      const wo = await WorkOrder.findByPk(woId);
      if (!wo) return res.status(404).json({ error: 'WO not found' });

      const incoming = collectFiles(req);
      console.log('WO_UPLOAD_DEBUG', { woId, filesCount: incoming.length });

      if (incoming.length === 0) {
        return res.status(400).json({ error: 'No files uploaded. Use multipart/form-data' });
      }

      const dstDir = workorderDirByDate(new Date());
      ensureDir(dstDir);

      const created = [];
      for (const f of incoming) {
        const ext = (path.extname(f.originalname || '') || '').toLowerCase();
        const base = String(f.originalname || `file${ext}`).replace(/[^\w.\-]+/g, '_').slice(-180);
        const name = `${Date.now()}_${base}`;
        const to = path.join(dstDir, name);

        if (f.buffer) await fsp.writeFile(to, f.buffer);
        else if (f.path) {
          try { await fsp.rename(f.path, to); }
          catch { await fsp.copyFile(f.path, to); await fsp.unlink(f.path).catch(() => { }); }
        }
        else continue;

        const rel = toRel(to);
        const url = toApiUrl(rel);
        const mtype = mime.lookup(name) || null;

        const row = await WorkOrderAttachment.create({
          work_order_id: wo.id,
          file_name: name,
          file_path: url,
          mime_type: mtype,
          uploaded_by: req.user.id,
        });

        created.push({ ...row.toJSON(), url });
      }

      res.status(201).json({ ok: true, attachments: created });
    } catch (e) {
      console.error('WO_UPLOAD_ERR', e);
      res.status(500).json({ error: 'Internal error' });
    }
  },

  deleteAttachment: async (req, res) => {
    try {
      const { id, attId } = req.params;
      const att = await WorkOrderAttachment.findByPk(attId);
      if (!att || String(att.work_order_id) !== String(id)) {
        return res.status(404).json({ error: 'Attachment not found' });
      }
      await att.destroy();
      await WorkOrderHistory.create({
        work_order_id: id, event_type: 'attachment_delete',
        message: `Attachment "${att.file_name}" removed`, acted_by: req.user.id,
      }).catch(() => { });
      return res.json({ ok: true });
    } catch (e) {
      console.error('WO_DEL_ATT_ERR', e);
      return res.status(500).json({ error: 'Internal error' });
    }
  },
};
