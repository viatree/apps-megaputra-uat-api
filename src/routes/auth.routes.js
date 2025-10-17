const router = require('express').Router();
const { login, logout, me } = require('../controllers/auth.controller');
const { authRequired } = require('../middleware/auth');

router.post('/login', login);
router.post('/logout', authRequired, logout);
router.get('/me', authRequired, me);

module.exports = router;
