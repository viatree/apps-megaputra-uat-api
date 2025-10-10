
'use strict';

const express = require('express');
const multer = require('multer');

const patrol = require('../controllers/patrol.controller');
const { authRequired } = require('../middleware/auth');

const upload = multer({ dest: 'uploads/' });

/**
 * Router utama — mount di: app.use('/api/patrol', router)
 * Sehingga path lengkap menjadi:
 *   GET    /api/patrol/summary
 *   GET    /api/patrol/menu-access   (alias: /access)
 *   GET    /api/patrol/reports
 *   GET    /api/patrol/              (list)
 *   POST   /api/patrol/              (create)
 *   POST   /api/patrol/:id/attachments
 *   POST   /api/patrol/:id/actions
 *   POST   /api/patrol/:id/status
 *   POST   /api/patrol/:id/resend-email  (alias: /remind)
 *   POST   /api/patrol/:id/notify
 *   GET    /api/patrol/:id           (detail)
 */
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


router.post('/:id/attachments', upload.array('files', 10), patrol.uploadAttachments);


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
  r.post('/:id/attachments', upload.array('files', 10), patrol.uploadAttachments);
  r.post('/:id/resend-email', patrol.resendEmail);
  r.post('/:id/remind', patrol.resendEmail);
  r.post('/:id/notify', patrol.notify);
  r.get('/:id', patrol.getReport);
  return r;
})();
