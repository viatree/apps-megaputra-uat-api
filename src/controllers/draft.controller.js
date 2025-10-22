'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const mime = require('mime-types');
const { WorkOrderDraft, WorkOrder, WorkOrderAttachment } = require('../models');

let nas;
try { nas = require('../src/lib/nas'); } catch { nas = require('../lib/nas'); }
const {
  draftDirByDate, workorderDirByDate, ensureDir, toRel, toApiUrl, dateFolder,
} = nas;

function collectFiles(req) {
  if (Array.isArray(req.files)) return req.files;
  if (req.files && typeof req.files === 'object') return Object.values(req.files).flat().filter(Boolean);
  return [];
}

function sanitize(name) {
  return String(name || 'file').replace(/[^\w.\-]+/g, '_').slice(-180);
}

function today() { return new Date(); }

function scanDraftFiles(draftId, daysBack = 7) {
  const out = [];
  for (let i = 0; i <= daysBack; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dir = draftDirByDate(d);
    try {
      const names = fs.readdirSync(dir)
        .filter(n => n.startsWith(`draft_${draftId}_`) && fs.statSync(path.join(dir, n)).isFile());
      for (const name of names) out.push({ dir, name });
    } catch { /* ignore missing day */ }
  }
  return out;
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

    
    const files = scanDraftFiles(id);
    const att = files.map(({ dir, name }) => {
      const rel = toRel(path.join(dir, name));
      return {
        id: name,
        file_name: name,
        file_path: toApiUrl(rel),
        mime_type: mime.lookup(name) || null,
        scope: 'draft',
      };
    });

    res.json({
      id: saved.id,
      data: saved.data,
      created_at: saved.createdAt,
      updated_at: saved.updatedAt,
      attachments: att,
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

    const files = scanDraftFiles(row.id);
    const att = files.map(({ dir, name }) => {
      const rel = toRel(path.join(dir, name));
      return {
        id: name, file_name: name, file_path: toApiUrl(rel),
        mime_type: mime.lookup(name) || null, scope: 'draft',
      };
    });

    res.json({
      id: row.id,
      data: row.data,
      created_at: row.createdAt,
      updated_at: row.updatedAt,
      attachments: att,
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

    
    const files = scanDraftFiles(String(req.params.id), 14);
    for (const { dir, name } of files) {
      try { await fsp.unlink(path.join(dir, name)); } catch {}
    }

    res.json({ ok: true });
  } catch (e) {
    console.error('DRAFT_DELETE_ERR', e);
    res.status(500).json({ error: 'Internal error' });
  }
};

exports.uploadDraftFiles = async (req, res) => {
  try {
    const draftId = String(req.params.id);
    const incoming = collectFiles(req);
    if (!incoming.length) return res.status(400).json({ error: 'No files' });

    const dstDir = draftDirByDate(today());   
    ensureDir(dstDir);

    const saved = [];
    for (const f of incoming) {
      const ext = (path.extname(f.originalname || '') || '').toLowerCase();
      const base = sanitize(f.originalname || `file${ext}`);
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
    const name = sanitize(req.params.name);
    
    const files = scanDraftFiles(draftId, 14);
    let removed = false;
    for (const { dir } of files) {
      const abs = path.join(dir, name);
      if (fs.existsSync(abs)) { try { await fsp.unlink(abs); removed = true; } catch {} }
    }

    const remain = scanDraftFiles(draftId).map(({ dir, name: nm }) => ({
      id: nm, file_name: nm, file_path: toApiUrl(toRel(path.join(dir, nm))),
      mime_type: mime.lookup(nm) || null, scope: 'draft',
    }));

    res.json({ ok: removed, attachments: remain });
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

    const files = scanDraftFiles(draftId, 14); 
    if (!files.length) return res.json({ ok: true, attachments: [] });

    const dstDir = workorderDirByDate(today()); 
    ensureDir(dstDir);

    const created = [];
    for (const { dir, name } of files) {
      const clean = name.replace(/^draft_[^_]+_/, ''); 
      const finalName = `${Date.now()}_${clean}`;
      const from = path.join(dir, name);
      const to   = path.join(dstDir, finalName);

      try { await fsp.rename(from, to); }
      catch { await fsp.copyFile(from, to); await fsp.unlink(from).catch(()=>{}); }

      const rel   = toRel(to);
      const url   = toApiUrl(rel);
      const mtype = mime.lookup(finalName) || null;

      const row = await WorkOrderAttachment.create({
        work_order_id: wo.id,
        file_name: finalName,
        file_path: url,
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
