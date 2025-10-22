'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const mime = require('mime-types');
const { WorkOrderDraft, WorkOrder, WorkOrderAttachment } = require('../models');

let nas;
try { nas = require('../src/lib/nas'); } catch { nas = require('../lib/nas'); }
const { draftDirByDate, workorderDirByDate, ensureDir, toRel, toApiUrl } = nas;


function draftBaseDir(draftId)  { return path.join(activeRoot(), 'Drafts',    String(draftId)); }
function workorderBaseDir(woId) { return path.join(activeRoot(), 'Workorder', String(woId)); }

function ensureDirSync(p) { fs.mkdirSync(p, { recursive: true }); return p; }
function safeBase(name)   { return path.basename(String(name || '')); }
function sanitizeName(n)  { return String(n || 'file').replace(/[^\w.\-]+/g, '_').slice(-180); }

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
  } catch { /* ignore */ }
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
  if (req.files && typeof req.files === 'object') {
    return Object.values(req.files).flat().filter(Boolean);
  }
  return [];
}

exports.uploadDraftFiles = async (req, res) => {
  try {
    const draftId = String(req.params.id);
    const incoming = Array.isArray(req.files) ? req.files : [];
    if (!incoming.length) return res.status(400).json({ error: 'No files' });

    const dstDir = draftDirByDate(new Date());    
    ensureDir(dstDir);

    const saved = [];
    for (const f of incoming) {
      const ext  = (path.extname(f.originalname || '') || '').toLowerCase();
      const base = String(f.originalname || `file${ext}`).replace(/[^\w.\-]+/g, '_').slice(-180);
      const name = `draft_${draftId}_${Date.now()}_${base}`;
      const to   = path.join(dstDir, name);

      if (f.buffer) await fsp.writeFile(to, f.buffer);
      else if (f.path) { try { await fsp.rename(f.path, to); }
                         catch { await fsp.copyFile(f.path, to); await fsp.unlink(f.path).catch(()=>{}); } }
      else continue;

      const rel = toRel(to);
      saved.push({
        id: name,
        file_name: name,
        file_path: toApiUrl(rel),        
        mime_type: mime.lookup(name) || null,
        scope: 'draft',
      });
    }

    res.status(201).json({ attachments: saved });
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
    const woId    = String(req.params.woId);

    const wo = await WorkOrder.findByPk(woId);
    if (!wo) return res.status(404).json({ error: 'WO not found' });

    const draftsRoot = draftDirByDate(new Date());   
    let names = [];
    try {
      names = fs.readdirSync(draftsRoot)
        .filter(n => n.startsWith(`draft_${draftId}_`));
    } catch {}

    if (!names.length) {
      for (let back = 1; back <= 3 && !names.length; back++) {
        const d = new Date(); d.setDate(d.getDate() - back);
        const dir = draftDirByDate(d);
        try {
          names = fs.readdirSync(dir)
            .filter(n => n.startsWith(`draft_${draftId}_`))
            .map(n => ({ dir, name: n }));
          if (names.length) {
            names = names.map(x => x.name);
            var draftsRootAlt = dir; 
            break;
          }
        } catch {}
      }
    }

    const dstDir = workorderDirByDate(new Date());
    ensureDir(dstDir);

    const created = [];
    for (const name of names) {
      const srcDir = (typeof draftsRootAlt !== 'undefined') ? draftsRootAlt : draftsRoot;
      const from = path.join(srcDir, name);
      const cleanName = name.replace(/^draft_[^_]+_/, ''); 
      const to = path.join(dstDir, `${Date.now()}_${cleanName}`);

      try { await fsp.rename(from, to); }
      catch { await fsp.copyFile(from, to); await fsp.unlink(from).catch(()=>{}); }

      const rel = toRel(to);
      const mtype = mime.lookup(to) || null;

      const row = await WorkOrderAttachment.create({
        work_order_id: wo.id,
        file_name: path.basename(to),
        file_path: toApiUrl(rel),  
        mime_type: mtype,
        uploaded_by: req.user.id,
      });
      created.push(row);
    }

    return res.json({ ok: true, attachments: created });
  } catch (e) {
    console.error('DRAFT_PROMOTE_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};