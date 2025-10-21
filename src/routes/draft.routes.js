const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const { authRequired } = require('../middleware/auth');
const ctrl = require('../controllers/draft.controller');
const { WorkOrderDraft } = require('../models');

router.use(authRequired);

const UPLOAD_ROOT = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
const TMP_DIR = path.join(UPLOAD_ROOT, 'tmp');
const DRAFT_TMP_DIR = path.join(TMP_DIR, 'drafts');
const WO_TMP_DIR = path.join(TMP_DIR, 'workorders');
function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); return p; }
function sanitize(name) { return String(name || 'file').replace(/[^\w.\-]+/g, '_').slice(-120); }

async function loadTarget(req, _res, next) {
  try {
    const id = String(req.params.id);
    const row = await WorkOrderDraft.findByPk(id, { attributes: ['id', 'work_order_id'] }).catch(() => null);
    if (row && row.work_order_id) {
      req._uploadTarget = { type: 'wo', dir: ensureDir(path.join(WO_TMP_DIR, String(row.work_order_id))) };
    } else {
      req._uploadTarget = { type: 'draft', dir: ensureDir(path.join(DRAFT_TMP_DIR, id)) };
    }
    return next();
  } catch (e) {
    return next(e);
  }
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const dir = req._uploadTarget?.dir || ensureDir(path.join(DRAFT_TMP_DIR, String(req.params.id)));
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    cb(null, `${Date.now()}_${sanitize(file.originalname)}`);
  },
});

const upload = multer({ storage }).any();

router.post('/upsert', ctrl.upsertDraft);
router.get('/:id', ctrl.getDraft);
router.get('/', ctrl.listDrafts);
router.delete('/:id', ctrl.deleteDraft);

router.post('/:id/upload', loadTarget, upload, ctrl.uploadDraftFiles);
router.post('/:id/attachments', loadTarget, upload, ctrl.uploadDraftFiles);

router.delete('/:id/attachments/:name', ctrl.deleteDraftAttachment);
router.post('/:id/promote/:woId', ctrl.promoteDraft);

module.exports = router;
