'use strict';

const { Op, fn, col } = require('sequelize');
const {
  sequelize,
  Patrol,
  PatrolStatus,
  PatrolCategory,
  PatrolAttachment,
  PatrolComment,
  PatrolHistory,
  Division,
  User,
} = require('../models');
const { toPublicPath } = require('../utils/upload');

let notifyPatrolById = async () => {  };
try {
  ({ notifyPatrolById } = require('../utils/notifyPatrols'));
} catch (_) {}

const CANON_DISPLAY = { DRAFT:'Draft', OPEN:'Open', DONE:'Done', REVISED:'Revised', CLOSED:'Closed' };

const ALIASES = {
  open:'OPEN', new:'OPEN', on_process:'OPEN', in_process:'OPEN', inprogress:'OPEN',
  done:'DONE', submit:'DONE', submitted:'DONE',
  revise:'REVISED', revised:'REVISED',
  close:'CLOSED', closed:'CLOSED',
  draft:'DRAFT',
};

async function ensureStatus(codeUpper) {
  if (!CANON_DISPLAY[codeUpper]) return null;
  const [row] = await PatrolStatus.findOrCreate({
    where: { code: codeUpper },
    defaults: { code: codeUpper, name: CANON_DISPLAY[codeUpper] },
  }).catch(() => [null]);
  return row?.id || null;
}

function collectFiles(req) {
  if (Array.isArray(req.files)) return req.files;
  if (req.files && typeof req.files === 'object') return Object.values(req.files).flat().filter(Boolean);
  return [];
}

async function patrolStatusIdFromCode(input) {
  if (!input) return null;
  const lower = String(input).trim().toLowerCase();
  const canonical = ALIASES[lower] || null;
  if (!canonical) return null;
  return ensureStatus(canonical);
}

function genPublicId(len = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function genPatrolNo() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const seq = Math.floor(Math.random() * 90000) + 10000;
  return `PT-${yy}${mm}${dd}-${seq}`;
}

const PATROL_PREFIX = 'MP-F-DC-016';

async function generateNextPatrolNo(t = null) {
  const PREFIX = 'MP-F-DC-016';
  const like = `${PREFIX}/`;
  const last = await Patrol.findOne({
    where: { patrol_no: { [Op.like]: `${like}%` } },
    order: [['patrol_no', 'DESC']],
    ...(t ? { transaction: t, lock: t.LOCK.UPDATE } : {}),
  }).catch(() => null);

  let next = 1;
  if (last?.patrol_no) {
    const tail = String(last.patrol_no).slice(like.length);
    const n = parseInt(tail, 10);
    if (!Number.isNaN(n)) next = n + 1;
  }
  return `${PREFIX}/${String(next).padStart(4, '0')}`;
}

const clampInt = (v, def, min, max) =>
  Math.max(min, Math.min(max, Number.isFinite(parseInt(v, 10)) ? parseInt(v, 10) : def));

const pickUser = (req) => req?.user || req?.session?.user || req?.auth || null;
const pickUserId = (req) => pickUser(req)?.id ?? null;
const pickDivisionId = (reqOrUser) =>
  (reqOrUser?.user ? reqOrUser.user : reqOrUser)?.division_id ??
  (reqOrUser?.user ? reqOrUser.user : reqOrUser)?.divisionId ??
  null;

const isQHSE = (reqOrUser) => String(pickDivisionId(reqOrUser)) === '23';

function scopePatrolByUser(req) {
  if (isQHSE(req)) return {};
  const u = pickUser(req);
  const divId = pickDivisionId(req);
  return {
    [Op.or]: [
      { division_id: divId || null },
      { reporter_id: u?.id || null },
      { assigned_to_id: u?.id || null },
    ],
  };
}

function codeToKey(code) {
  const c = String(code || '').toUpperCase();
  if (c === 'NEW' || c === 'OPEN') return 'open';
  if (c === 'DONE') return 'done';
  if (c === 'REVISED') return 'revised';
  if (c === 'CLOSED') return 'closed';
  return 'open';
}

async function summary(req, res) {
  try {
    const where = { ...scopePatrolByUser(req) };
    const rows = await Patrol.findAll({
      where,
      attributes: ['status_id', [fn('COUNT', col('Patrol.id')), 'cnt']],
      include: [{ model: PatrolStatus, as: 'pstatus', attributes: ['code'] }],
      group: ['status_id', 'pstatus.id'],
    });
    const out = { open: 0, done: 0, revised: 0, closed: 0 };
    rows.forEach((r) => {
      const k = codeToKey(r?.pstatus?.code);
      out[k] = Number(r.get('cnt') || 0);
    });
    res.json(out);
  } catch (e) {
    console.error('PATROL_SUMMARY_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
}

async function menuAccess(req, res) {
  try {
    const userId = pickUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (isQHSE(req)) return res.json({ visible: true, reason: 'qhsediv23' });

    const divId = pickDivisionId(req) || -1;

    const count = await Patrol.count({
      where: {
        [Op.or]: [{ division_id: divId }, { assigned_to_id: userId }],
      },
      include: [{
        model: User,
        as: 'reporter',
        attributes: [],
        where: { division_id: 23 },
        required: true,
      }],
      distinct: true,
    });

    res.json({ visible: count > 0, count });
  } catch (e) {
    console.error('PATROL_ACCESS_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
}

async function listSimple(req, res) {
  try {
    const { status, divisionId, q } = req.query;
    const page = clampInt(req.query.page, 1, 1, 1e9);
    const pageSize = clampInt(req.query.pageSize, 20, 1, 100);

    const where = { ...scopePatrolByUser(req) };
    if (divisionId) where.division_id = divisionId;
    if (q) where.title = { [Op.like]: `%${q}%` };
    if (status) {
      const sid = await patrolStatusIdFromCode(status);
      if (sid) where.status_id = sid;
    }

    const { rows, count } = await Patrol.findAndCountAll({
      where,
      include: [
        Division,
        { model: User, as: 'reporter', attributes: ['id', 'full_name'] },
        { model: PatrolStatus, as: 'pstatus', attributes: ['id', 'code', 'name', 'state'] },
        { model: PatrolCategory, as: 'pcategory', attributes: ['id', 'name'] },
      ],
      order: [['created_at', 'DESC']],
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    res.json({ rows, count, page, pageSize });
  } catch (e) {
    console.error('PATROL_LIST_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
}

async function listReports(req, res) { return listSimple(req, res); }

async function getReport(req, res) {
  const report = await Patrol.findByPk(req.params.id, {
    include: [
      Division,
      { model: User, as: 'reporter', attributes: ['id', 'full_name'] },
      { model: PatrolStatus, as: 'pstatus' },
      { model: PatrolCategory, as: 'pcategory' },
      PatrolAttachment,
      PatrolComment,
    ],
  });
  if (!report) return res.status(404).json({ error: 'Not found' });

  const histories = await PatrolHistory.findAll({
    where: { patrol_id: report.id },
    order: [['created_at', 'ASC']],
  });

  const actorIds = [...new Set(histories.map(h => h.acted_by).filter(Boolean))];
  let nameMap = {};
  if (actorIds.length) {
    const users = await User.findAll({
      where: { id: actorIds },
      attributes: ['id', 'full_name'],
    });
    nameMap = Object.fromEntries(users.map(u => [String(u.id), u.full_name]));
  }

  const enriched = histories.map(h => {
    const row = h.toJSON();
    row.actor_name = nameMap[String(row.acted_by)] || null;
    return row;
  });

  const json = report.toJSON();
  json.PatrolHistories = enriched;
  res.json(json);
}


async function ensureDefaultCategoryId() {
  const defaultName = 'General';
  const [cat] = await PatrolCategory.findOrCreate({
    where: { name: defaultName },
    defaults: { name: defaultName },
  });
  return cat.id;
}

async function createSimple(req, res) {
  try {
    const actedBy = pickUserId(req);
    if (!actedBy) return res.status(401).json({ error: 'Unauthorized' });
    if (!isQHSE(req)) return res.status(403).json({ error: 'Only QHSE (Division 23) can create Patrol' });

    const {
      title, description_text, location, division_id,
      category_id, category_name, severity, immediate_action,
    } = req.body;

    if (!title || !description_text || !location || !division_id) {
      return res.status(400).json({ error: 'title, description_text, location, and division_id are required' });
    }

    const div = await Division.findByPk(division_id);
    if (!div) return res.status(400).json({ error: 'Invalid division_id' });

    let cid = null;
    if (category_id) {
      const cat = await PatrolCategory.findByPk(category_id).catch(() => null);
      if (!cat) return res.status(400).json({ error: 'Invalid category_id' });
      cid = cat.id;
    } else if (category_name && String(category_name).trim()) {
      const [cat] = await PatrolCategory.findOrCreate({
        where: { name: String(category_name).trim() },
        defaults: { name: String(category_name).trim() },
      });
      cid = cat.id;
    } else {
      cid = await ensureDefaultCategoryId();  
    }

    const payload = {
      public_id: genPublicId(),
      patrol_no: await generateNextPatrolNo(), 
      title,
      description_text,
      location,
      division_id,
      reporter_id: actedBy,
      status_id: (await patrolStatusIdFromCode('open')) || 2,
      severity: ['Low','Medium','High','Critical'].includes(severity) ? severity : 'Medium',
      immediate_action: immediate_action || null,
      category_id: cid,                        
    };

    const row = await Patrol.create(payload);

    await PatrolHistory.create({
      patrol_id: row.id,
      event_type: 'created',
      message: 'Patrol created',
      acted_by: actedBy,
    });

    return res.status(201).json(row);
  } catch (e) {
    console.error('PATROL_CREATE_ERR', e);
    return res.status(500).json({ error: 'Internal error' });
  }
}
async function addAction(req, res) {
  try {
    const actedBy = pickUserId(req);
    if (!actedBy) return res.status(401).json({ error: 'Unauthorized' });

    const { notes, assigned_to_id = null } = req.body;
    const pat = await Patrol.findByPk(req.params.id);
    if (!pat) return res.status(404).json({ error: 'Not found' });

    if (assigned_to_id) {
      pat.assigned_to_id = assigned_to_id;
      await pat.save();

      await PatrolHistory.create({
        patrol_id: pat.id,
        event_type: 'assigned',
        message: `Assigned to user ${assigned_to_id}`,
        note_text: notes || null,
        acted_by: actedBy,
      });
    } else if (notes && String(notes).trim()) {
      const text = String(notes).trim();

      await PatrolComment.create({
        patrol_id: pat.id,
        commented_by: actedBy,
        comment_text: text,
      });

      await PatrolHistory.create({
        patrol_id: pat.id,
        event_type: 'comment',
        note_text: text,
        acted_by: actedBy,
      });
    }

    res.json({ ok: true });
  } catch (e) {
    console.error('PATROL_ADD_ACTION_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
}

async function changeStatus(req, res) {
  try {
    const actedBy = pickUserId(req);
    if (!actedBy) return res.status(401).json({ error: 'Unauthorized' });

    const { status, comment } = req.body;
    const pat = await Patrol.findByPk(req.params.id);
    if (!pat) return res.status(404).json({ error: 'Not found' });

    const targetSid = await patrolStatusIdFromCode(status);
    if (!targetSid) return res.status(400).json({ error: 'invalid status code' });

    const [targetRow, currentRow] = await Promise.all([
      PatrolStatus.findByPk(targetSid),
      PatrolStatus.findByPk(pat.status_id),
    ]);

    const toCode = targetRow?.code || 'OPEN';
    const fromCode = currentRow?.code || '';

    const u = pickUser(req);
    const userIsAssignee = pat.assigned_to_id && Number(pat.assigned_to_id) === Number(u?.id);
    const userIsReporter = pat.reporter_id && Number(pat.reporter_id) === Number(u?.id);
    const userIsQHSE = isQHSE(req);
    const userDivisionId = pickDivisionId(req);
    const sameDivision = userDivisionId && Number(userDivisionId) === Number(pat.division_id);
    const unassignedToUser = !pat.assigned_to_id;

    if (toCode === 'OPEN' && fromCode === 'REVISED') {
      if (!(userIsAssignee || userIsReporter || userIsQHSE || sameDivision)) {
        return res
          .status(403)
          .json({ error: 'Only assignee/reporter/QHSE or a user from the target division can resubmit' });
      }

      const doneSid = await patrolStatusIdFromCode('done');
      if (!doneSid) return res.status(500).json({ error: 'Cannot resolve DONE status' });

      const fromId = pat.status_id;
      pat.status_id = doneSid;
      pat.closed_at = null;
      await pat.save();

      await PatrolHistory.create({
        patrol_id: pat.id,
        event_type: 'status_change',
        message: 'Resubmitted (to Done)',
        from_status_id: fromId,
        to_status_id: doneSid,
        acted_by: actedBy,
      });

      const trimmed = (comment || '').toString().trim();
      if (trimmed) {
        await PatrolComment.create({
          patrol_id: pat.id,
          commented_by: actedBy,
          comment_text: trimmed,
        });
        await PatrolHistory.create({
          patrol_id: pat.id,
          event_type: 'comment',
          note_text: trimmed,
          acted_by: actedBy,
        });
      }

      return res.json(pat);
    }

    if (toCode === 'DONE' && !(userIsAssignee || userIsQHSE || (unassignedToUser && sameDivision))) {
      return res.status(403).json({
        error: 'Only assignee, QHSE, or a user from the target division (when unassigned) can mark as Done',
      });
    }

    if ((toCode === 'REVISED' || toCode === 'CLOSED') && !userIsQHSE) {
      return res.status(403).json({ error: 'Only QHSE can change this status' });
    }

    if (toCode === 'OPEN' && fromCode !== 'REVISED') {
      return res.status(400).json({ error: 'Resubmit is only allowed from REVISED' });
    }

    const fromId = pat.status_id;
    pat.status_id = targetSid;
    pat.closed_at = toCode === 'CLOSED' ? new Date() : null;
    await pat.save();

    let niceMsg = `Status -> ${toCode}`;
    if (toCode === 'DONE') niceMsg = 'Marked as Done';
    if (toCode === 'REVISED') niceMsg = 'Sent to Revised';
    if (toCode === 'OPEN') niceMsg = 'Resubmitted';
    if (toCode === 'CLOSED') niceMsg = 'Closed';

    await PatrolHistory.create({
      patrol_id: pat.id,
      event_type: 'status_change',
      message: niceMsg,
      from_status_id: fromId,
      to_status_id: targetSid,
      acted_by: actedBy,
    });

    const trimmed = (comment || '').toString().trim();
    if (trimmed) {
      await PatrolComment.create({
        patrol_id: pat.id,
        commented_by: actedBy,
        comment_text: trimmed,
      });
      await PatrolHistory.create({
        patrol_id: pat.id,
        event_type: 'comment',
        note_text: trimmed,
        acted_by: actedBy,
      });
    }

    res.json(pat);
  } catch (e) {
    console.error('PATROL_CHANGE_STATUS_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
}

async function uploadAttachments(req, res) {
 try {
    const reportId = String(req.params.id);
    const rpt = await PatrolReport.findByPk(reportId);
    if (!rpt) return res.status(404).json({ error: 'Report not found' });

    const incoming = collectFiles(req);
    console.log('PATROL_UPLOAD_DEBUG', { reportId, filesCount: incoming.length });

    if (incoming.length === 0) {
      return res.status(400).json({ error: 'No files uploaded. Use multipart/form-data' });
    }

    const dstDir = ensureDir(patrolDir(reportId));
    const created = [];

    for (const f of incoming) {
      const ext  = (path.extname(f.originalname || '') || '').toLowerCase();
      const base = String(f.originalname || `file${ext}`).replace(/[^\w.\-]+/g,'_').slice(-180);
      const name = `${Date.now()}_${base}`;
      const to   = path.join(dstDir, name);

      if (f.buffer)      await fsp.writeFile(to, f.buffer);
      else if (f.path) { try { await fsp.rename(f.path, to); }
                         catch { await fsp.copyFile(f.path, to); await fsp.unlink(f.path).catch(()=>{}); } }
      else continue;

      const rel   = toRel(to);
      const mtype = mime.lookup(name) || null;

      const row = await PatrolAttachment.create({
        report_id: rpt.id,              // sesuaikan kolom foreign key
        file_name: name,
        file_path: rel,
        mime_type: mtype,
        uploaded_by: req.user.id,
      });

      created.push({ ...row.toJSON(), url: toApiUrl(rel) });
    }

    res.status(201).json({ ok: true, attachments: created });
  } catch (e) {
    console.error('PATROL_UPLOAD_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
}

async function resendEmail(req, res) {
  try {
    const actedBy = pickUserId(req);
    if (!actedBy) return res.status(401).json({ error: 'Unauthorized' });
    if (!isQHSE(req)) return res.status(403).json({ error: 'Only QHSE (Division 23) can resend email' });

    console.log('[PATROL] resend-email id=', req.params.id);
    const info = await notifyPatrolById(req.params.id, 'remind');
    await PatrolHistory.create({
      patrol_id: req.params.id,
      event_type: 'reminder_email',
      message: 'Reminder email sent',
      acted_by: actedBy,
    }).catch(() => {});
    res.json({ ok: true, info });
  } catch (e) {
    console.error('PATROL_REMIND_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
}

async function notify(req, res) {
  try {
    console.log('[PATROL] notify id=', req.params.id);
    const info = await notifyPatrolById(req.params.id, 'created');
    res.json({ ok: true, info });
  } catch (e) {
    console.error('PATROL_NOTIFY_ERR', e);
    res.status(500).json({ error: e.message || 'Failed to send patrol email' });
  }
}

module.exports = {
  summary,
  menuAccess,
  listSimple,
  listReports,
  getReport,
  createSimple,
  addAction,
  changeStatus,
  uploadAttachments,
  resendEmail,
  notify,
};
