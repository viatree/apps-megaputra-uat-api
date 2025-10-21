'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const mime = require('mime-types');
const {
  WorkOrderDraft,
  WorkOrder,
  WorkOrderAttachment,
} = require('../models');


const NAS_ROOT = process.env.NAS_ROOT || '/mnt/nas/mp-apps';
const NAS_FALLBACK = process.env.NAS_FALLBACK || '/var/tmp/mpapps-upload';

function getActiveRootSync() {
  try { fs.accessSync(NAS_ROOT, fs.constants.W_OK); return NAS_ROOT; }
  catch { return NAS_FALLBACK; }
}

function draftBaseDir(draftId)  { return path.join(getActiveRootSync(), 'Drafts',    String(draftId)); }
function workorderBaseDir(woId) { return path.join(getActiveRootSync(), 'Workorder', String(woId)); }

function ensureDirSync(p) { fs.mkdirSync(p, { recursive: true }); return p; }
function safeBase(name)   { return path.basename(String(name || '')); }
function sanitizeName(n)  { return String(n || 'file').replace(/[^\w.\-]+/g, '_').slice(-180); }

function toRel(abs) {
  const n = String(abs).replace(/\\/g,'/');
  for (const base of [NAS_ROOT, NAS_FALLBACK]) {
    const b = base.replace(/\\/g,'/');
    if (n.startsWith(b)) return n.slice(b.length).replace(/^\/+/,'');
  }
  return n;
}

function toApiUrl(rel) { return `/api/files/${String(rel).replace(/^\/+/,'')}`; }

function fileInfoFromAbs(absFull, scope) {
  const rel = toRel(absFull);
  const name = path.basename(absFull);
  return {
    id: name,
    file_name: name,
    file_path: toApiUrl(rel), 
    mime_type: mime.lookup(name) || null,
    scope,
  };
}

async function resolveTarget(draftId) {
  const row = await WorkOrderDraft.findByPk(draftId, { attributes: ['id', 'work_order_id'] }).catch(() => null);
  if (row && row.work_order_id) {
    return { type: 'wo', dir: workorderBaseDir(row.work_order_id), woId: String(row.work_order_id), draftId: String(draftId) };
  }
  return { type: 'draft', dir: draftBaseDir(draftId), draftId: String(draftId) };
}

async function attachmentsFor(draftId) {
  const tgt = await resolveTarget(draftId);
  let entries = [];
  try {
    ensureDirSync(tgt.dir);
    entries = fs.readdirSync(tgt.dir, { withFileTypes: true })
      .filter((d) => d.isFile())
      .map((d) => path.join(tgt.dir, d.name))
      .map((abs) => fileInfoFromAbs(abs, tgt.type));
  } catch {  }
  return entries;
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

    const dir = draftBaseDir(String(req.params.id));
    try { if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true }); } catch {}

    res.json({ ok: true });
  } catch (e) {
    console.error('DRAFT_DELETE_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};

function collectFiles(req) {
  if (Array.isArray(req.files)) return req.files;
  if (req.files && typeof req.files === 'object') return Object.values(req.files).flat().filter(Boolean);
  return [];
}

exports.uploadDraftFiles = async (req, res) => {
  try {
    const draftId = String(req.params.id);
    const tgt = await resolveTarget(draftId); 
    ensureDirSync(tgt.dir);

    const files = collectFiles(req);
    console.log('UPLOAD_DEBUG after collect files.length=', files.length);

    if (files.length === 0) {
      return res.status(400).json({
        error: 'No files uploaded. Use multipart/form-data with field name files|file|attachments|attachments[]',
        contentType: req.headers['content-type'] || null
      });
    }

    for (const f of files) {
      const orig = f.path; 
      const ext  = (path.extname(f.originalname || '') || '').toLowerCase();
      const base = String(f.originalname || `file${ext}`).replace(/[^\w.\-]+/g,'_').slice(-180);
      const name = `${Date.now()}_${base}`;
      const dest = path.join(tgt.dir, name);
      try {
        await fsp.rename(orig, dest); 
      } catch (err) {
        console.warn('RENAME_FAILED_COPY_FALLBACK', err?.message);
        await fsp.copyFile(orig, dest);
        await fsp.unlink(orig).catch(()=>{});
      }
    }

    res.status(201).json({ attachments: await attachmentsFor(draftId) });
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

    const srcDir = draftBaseDir(draftId);
    const dstDir = workorderBaseDir(woId);
    ensureDirSync(dstDir);

    let names = [];
    try {
      names = fs.readdirSync(srcDir, { withFileTypes: true })
        .filter((d) => d.isFile()).map((d) => d.name);
    } catch {  }

    const created = [];
    for (const name of names) {
      const from = path.join(srcDir, name);
      const to   = path.join(dstDir, name);

      try { await fsp.rename(from, to); }
      catch {
        try { await fsp.copyFile(from, to); await fsp.unlink(from).catch(()=>{}); } catch {}
      }

      const mtype = mime.lookup(name) || null;
      const rel   = toRel(to);

      const row = await WorkOrderAttachment.create({
        work_order_id: wo.id,
        file_name: name,
        file_path: rel,              
        mime_type: mtype,
        uploaded_by: req.user.id,
      });

      created.push({ ...row.toJSON(), url: toApiUrl(rel) });
    }

    try {
      const rest = fs.readdirSync(srcDir);
      if (!rest.length) fs.rmSync(srcDir, { recursive: true, force: true });
    } catch {}

    return res.json({ ok: true, attachments: created });
  } catch (e) {
    console.error('DRAFT_PROMOTE_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};
