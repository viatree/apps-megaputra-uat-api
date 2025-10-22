'use strict';

const express = require('express');
const multer  = require('multer');
const { authRequired } = require('../middleware/auth');
const ctrl = require('../controllers/draft.controller');

const router = express.Router();
router.use(authRequired);

const upload = multer({ storage: multer.memoryStorage() });

router.post('/upsert', ctrl.upsertDraft);
router.get('/:id', ctrl.getDraft);
router.get('/', ctrl.listDrafts);
router.delete('/:id', ctrl.deleteDraft);

router.post('/:id/upload', upload.array('files', 20), ctrl.uploadDraftFiles);
router.delete('/:id/attachments/:name', ctrl.deleteDraftAttachment);
router.post('/:id/promote/:woId', ctrl.promoteDraft);

module.exports = router;
