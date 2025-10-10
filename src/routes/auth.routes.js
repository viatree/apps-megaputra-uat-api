
const router = require('express').Router();
const { login, logout, me } = require('../controllers/auth.controller');
const { authRequired } = require('../middleware/auth');

if (typeof login !== 'function') {
  console.error('auth.controller export invalid: login is not a function');
}

router.post('/login', login);
router.post('/logout', authRequired, logout);
router.get('/me', authRequired, me);

module.exports = router;
