
const express = require('express');
const { authRequired } = require('../middleware/auth');
const ctrl = require('../controllers/technician.controller');

const router = express.Router();
router.get('/', authRequired, ctrl.list);

module.exports = router;
