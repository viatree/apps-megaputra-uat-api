const fs = require('fs');
const path = require('path');
const mime = require('mime-types');
const { WorkOrderDraft, WorkOrder, WorkOrderAttachment } = require('../models');

const UPLOAD_ROOT = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
const DRAFT_DIR = path.join(UPLOAD_ROOT, 'drafts');
const WO_DIR = path.join(UPLOAD_ROOT, 'workorders');

function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); return p; }
function safeBase(name) { return path.basename(String(name || '')); }

async function resolveTarget(draftId) {
  const row = await WorkOrderDraft.findByPk(draftId, { attributes: ['id', 'work_order_id'] }).catch(() => null);
  if (row && row.work_order_id) {
    return { type: 'wo', dir: path.join(WO_DIR, String(row.work_order_id)), woId: String(row.work_order_id), draftId: String(draftId) };
  }
  return { type: 'draft', dir: path.join(DRAFT_DIR, String(draftId)), draftId: String(draftId) };
}

async function attachmentsFor(draftId) {
  const tgt = await resolveTarget(draftId);
  let names = [];
  try {
    names = fs.readdirSync(tgt.dir, { withFileTypes: true })
      .filter((d) => d.isFile())
      .map((d) => d.name);
  } catch {}
  const base =
    tgt.type === 'wo'
      ? `/uploads/workorders/${encodeURIComponent(tgt.woId)}`
      : `/uploads/drafts/${encodeURIComponent(tgt.draftId)}`;

  return names.map((name) => ({
    id: name,
    file_name: name,
    file_path: `${base}/${encodeURIComponent(name)}`,
    mime_type: mime.lookup(name) || null,
    scope: tgt.type,
  }));
}

exports.upsertDraft = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    let { id, work_order_id = null, data } = req.body || {};
    if (!data) return res.status(400).json({ error: 'data is required' });
    if (!id) id = `draft_${Date.now()}`;

    await WorkOrderDraft.upsert({ id, user_id: userId, work_order_id, data });
    const saved = await WorkOrderDraft.findByPk(id);

    res.json({
      id: saved.id,
      data: saved.data,
      created_at: saved.createdAt,
      updated_at: saved.updatedAt,
      attachments: await attachmentsFor(id),
    });
  } catch (e) {
    console.error('DRAFT_UPSERT_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};

exports.getDraft = async (req, res) => {
  try {
    const row = await WorkOrderDraft.findOne({
      where: { id: req.params.id, user_id: req.user.id },
    });
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json({
      id: row.id,
      data: row.data,
      created_at: row.createdAt,
      updated_at: row.updatedAt,
      attachments: await attachmentsFor(row.id),
    });
  } catch (e) {
    console.error('DRAFT_GET_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};

exports.listDrafts = async (req, res) => {
  try {
    const rows = await WorkOrderDraft.findAll({
      where: { user_id: req.user.id },
      order: [['updated_at', 'DESC']],
    });
    res.json(rows);
  } catch (e) {
    console.error('DRAFT_LIST_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};

exports.deleteDraft = async (req, res) => {
  try {
    const n = await WorkOrderDraft.destroy({
      where: { id: req.params.id, user_id: req.user.id },
    });
    if (!n) return res.status(404).json({ error: 'Not found' });

    const dir = path.join(DRAFT_DIR, String(req.params.id));
    try { if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true }); } catch {}

    res.json({ ok: true });
  } catch (e) {
    console.error('DRAFT_DELETE_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};

exports.uploadDraftFiles = async (req, res) => {
  try {
    res.status(201).json({ attachments: await attachmentsFor(req.params.id) });
  } catch (e) {
    console.error('DRAFT_UPLOAD_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};

exports.deleteDraftAttachment = async (req, res) => {
  try {
    const draftId = String(req.params.id);
    const name = safeBase(req.params.name);
    if (!name) return res.status(400).json({ error: 'invalid name' });

    const tgt = await resolveTarget(draftId);
    const abs = path.join(tgt.dir, name);
    try { if (fs.existsSync(abs)) fs.unlinkSync(abs); } catch {}

    return res.json({ ok: true, attachments: await attachmentsFor(draftId) });
  } catch (e) {
    console.error('DRAFT_DELETE_FILE_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};

exports.promoteDraft = async (req, res) => {
  try {
    const draftId = String(req.params.id);
    const woId = String(req.params.woId);

    const wo = await WorkOrder.findByPk(woId);
    if (!wo) return res.status(404).json({ error: 'WO not found' });

    const src = await resolveTarget(draftId);
    const dstDir = path.join(WO_DIR, woId);
    ensureDir(dstDir);

    let names = [];
    try {
      names = fs.readdirSync(src.dir, { withFileTypes: true })
        .filter((d) => d.isFile()).map((d) => d.name);
    } catch {}

    const created = [];
    for (const name of names) {
      const from = path.join(src.dir, name);
      const to = path.join(dstDir, name);
      if (src.type === 'wo' && src.woId === woId) {
      } else {
        try { fs.copyFileSync(from, to); } catch {}
        try { if (src.type === 'draft') fs.unlinkSync(from); } catch {}
      }
      const mtype = mime.lookup(name) || null;
      const row = await WorkOrderAttachment.create({
        work_order_id: wo.id,
        file_name: name,
        file_path: `/uploads/workorders/${encodeURIComponent(woId)}/${encodeURIComponent(name)}`,
        mime_type: mtype,
        uploaded_by: req.user.id,
      });
      created.push(row);
    }

    if (src.type === 'draft') {
      try {
        const rest = fs.readdirSync(src.dir);
        if (!rest.length) fs.rmSync(src.dir, { recursive: true, force: true });
      } catch {}
    }

    return res.json({ ok: true, attachments: created });
  } catch (e) {
    console.error('DRAFT_PROMOTE_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};
