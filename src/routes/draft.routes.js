
const express = require('express');
const router = express.Router();
const { authRequired } = require('../middleware/auth');
const ctrl = require('../controllers/draft.controller');

router.use(authRequired);

const multer = require('multer');
const fs = require('fs');
const path = require('path');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', 'drafts', String(req.params.id));
    try { fs.mkdirSync(dir, { recursive: true }); } catch {}
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safe = (file.originalname || 'file').replace(/[^\w.\-]+/g, '_').slice(-120);
    cb(null, `${Date.now()}_${safe}`);
  },
});
const upload = multer({ storage });


router.post('/upsert', ctrl.upsertDraft);
router.get('/:id', ctrl.getDraft);
router.get('/', ctrl.listDrafts);
router.delete('/:id', ctrl.deleteDraft);


router.post('/:id/upload', upload.array('files', 20), ctrl.uploadDraftFiles);
router.delete('/:id/attachments/:name', ctrl.deleteDraftAttachment);


router.post('/:id/promote/:woId', ctrl.promoteDraft);

module.exports = router;
