const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const { authRequired } = require('../middleware/auth');
const ctrl = require('../controllers/draft.controller');
const { WorkOrderDraft } = require('../models');

router.use(authRequired);

const TMP_BASE = process.env.UPLOAD_TMP_ROOT || '/var/tmp/mpapps-upload/tmp';
const DRAFT_TMP_DIR = path.join(TMP_BASE, 'drafts');
fs.mkdirSync(DRAFT_TMP_DIR, { recursive: true });

function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); return p; }
function sanitize(name) { return String(name || 'file').replace(/[^\w.\-]+/g, '_').slice(-120); }

async function loadTarget(req, _res, next) {
  try {
    const id = String(req.params.id);
    req._uploadTarget = { type: 'draft', dir: ensureDir(path.join(DRAFT_TMP_DIR, id)) };
    return next();
  } catch (e) { return next(e); }
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const dir = req._uploadTarget?.dir || ensureDir(path.join(DRAFT_TMP_DIR, String(req.params.id)));
    const dir = req._uploadTarget?.dir || ensureDir(path.join(DRAFT_TMP_DIR, String(req.params.id)));
    cb(null, dir);
  },
  filename: (_req, file, cb) => cb(null, `${Date.now()}_${sanitize(file.originalname)}`),
});

const upload = multer({ storage /* , limits: { fileSize: 25 * 1024 * 1024 } */ }).any();

function postMulterLogger(req, _res, next) {
  try {
    const keys = Array.isArray(req.files) ? `array:${req.files.length}` : (req.files ? Object.keys(req.files) : 'none');
    console.log('UPLOAD_DEBUG headers.ct=', req.headers['content-type'], 'len=', req.headers['content-length'], 'files=', keys, 'bodyKeys=', Object.keys(req.body||{}));
    if (Array.isArray(req.files)) {
      for (const f of req.files) console.log('UPLOAD_FILE', f.fieldname, f.originalname, f.size, f.path);
    }
  } catch(e) { }
  next();
}

function multerErrorHandler(err, _req, res, next) {
  if (err) {
    console.error('MULTER_ERR', err.code, err.message);
    return res.status(400).json({ error: 'Upload error', code: err.code, message: err.message });
  }
  next();
}

router.post('/upsert', ctrl.upsertDraft);
router.get('/:id', ctrl.getDraft);
router.get('/', ctrl.listDrafts);
router.delete('/:id', ctrl.deleteDraft);

router.post('/:id/upload',      loadTarget, upload, postMulterLogger, ctrl.uploadDraftFiles, multerErrorHandler);
router.post('/:id/attachments', loadTarget, upload, postMulterLogger, ctrl.uploadDraftFiles, multerErrorHandler);

router.delete('/:id/attachments/:name', ctrl.deleteDraftAttachment);
router.post('/:id/promote/:woId', ctrl.promoteDraft);

module.exports = router;
