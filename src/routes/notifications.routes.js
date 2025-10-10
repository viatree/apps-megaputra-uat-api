'use strict';

const router = require('express').Router();
const ctrl = require('../controllers/notifications.controller');
const { authRequired } = require('../middleware/auth');


if (!ctrl || typeof ctrl.list !== 'function') {
  throw new Error('controllers/notifications.controller: fungsi "list" tidak ditemukan. Periksa path & module.exports.');
}
if (typeof authRequired !== 'function') {
  throw new Error('middleware/auth: "authRequired" tidak ditemukan. Periksa path & exports.');
}


router.get('/', authRequired, ctrl.list);
router.get('/counter', authRequired, ctrl.counter);


router.post('/read', authRequired, ctrl.markRead);
router.post('/read/:id', authRequired, ctrl.markOneRead);


router.delete('/:id', authRequired, ctrl.removeOne);

module.exports = router;
