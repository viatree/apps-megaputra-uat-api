const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { authRequired } = require('../middleware/auth');
const ctrl = require('../controllers/workorders.controller');

const router = express.Router();

const UPLOAD_ROOT = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
const TMP_DIR = path.join(UPLOAD_ROOT, 'tmp', 'workorders');
fs.mkdirSync(TMP_DIR, { recursive: true });
const upload = multer({ dest: TMP_DIR }).any();

router.get('/', authRequired, ctrl.list);
router.get('/recent', authRequired, ctrl.recent);
router.get('/summary', authRequired, ctrl.summary);

router.get('/:id', authRequired, ctrl.get);
router.post('/', authRequired, ctrl.create);
router.put('/:id', authRequired, ctrl.update);

router.post('/:id/comment', authRequired, ctrl.comment);
router.post('/:id/assign', authRequired, ctrl.assign);
router.put('/:id/status', authRequired, ctrl.changeStatus);

router.post('/:id/hold', authRequired, ctrl.holdAction);

router.post('/:id/attachments', authRequired, upload, ctrl.uploadAttachments);
router.delete('/:id/attachments/:attId', authRequired, ctrl.deleteAttachment);

module.exports = router;
