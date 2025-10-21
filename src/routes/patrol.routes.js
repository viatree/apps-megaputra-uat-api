'use strict';

const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const patrol = require('../controllers/patrol.controller');
const { authRequired } = require('../middleware/auth');

const UPLOAD_ROOT = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
const TMP_DIR = path.join(UPLOAD_ROOT, 'tmp', 'patrol');
fs.mkdirSync(TMP_DIR, { recursive: true });
const upload = multer({ dest: TMP_DIR }).any();


const router = express.Router();

router.use(authRequired);

router.get('/summary', patrol.summary);
router.get('/menu-access', patrol.menuAccess);
router.get('/access', patrol.menuAccess);

router.get('/reports', patrol.listReports);
router.get('/', patrol.listSimple);

router.post('/', patrol.createSimple);

router.post('/:id/actions', patrol.addAction);
router.post('/:id/status', patrol.changeStatus);

router.post('/:id/attachments', upload, patrol.uploadAttachments);

router.post('/:id/resend-email', patrol.resendEmail);
router.post('/:id/remind', patrol.resendEmail);
router.post('/:id/notify', patrol.notify);

router.get('/:id', patrol.getReport);

module.exports = router;

module.exports.routerPlural = (() => {
  const r = express.Router();
  r.use(authRequired);

  r.get('/summary', patrol.summary);
  r.get('/menu-access', patrol.menuAccess);
  r.get('/access', patrol.menuAccess);
  r.get('/reports', patrol.listReports);
  r.get('/', patrol.listSimple);
  r.post('/', patrol.createSimple);
  r.post('/:id/actions', patrol.addAction);
  r.post('/:id/status', patrol.changeStatus);
  r.post('/:id/attachments', upload, patrol.uploadAttachments);
  r.post('/:id/resend-email', patrol.resendEmail);
  r.post('/:id/remind', patrol.resendEmail);
  r.post('/:id/notify', patrol.notify);
  r.get('/:id', patrol.getReport);
  return r;
})();
