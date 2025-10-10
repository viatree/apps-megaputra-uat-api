const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { sequelize, User } = require('../models');
const jwt = require('jsonwebtoken');

router.get('/db', async (_req, res) => {
  try {
    const [[{ db }]] = await sequelize.query('SELECT DATABASE() AS db');
    const [rows] = await sequelize.query(
      "SELECT id, email, username, LENGTH(password_hash) len FROM users WHERE email='admin@example.com' OR username='admin' LIMIT 5"
    );
    res.json({ db, users: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/login-test', async (req, res) => {
  try {
    const { who = 'admin', password = 'admin123' } = req.body || {};
    const user = await User.findOne({ where: { username: who } }) ||
                 await User.findOne({ where: { email: who } });
    if (!user) return res.status(404).json({ found: false });

    const t0 = Date.now();
    const ok = await bcrypt.compare(password, user.password_hash || '');
    const ms = Date.now() - t0;

    res.json({
      found: true,
      id: user.id,
      email: user.email,
      username: user.username,
      hashLen: (user.password_hash || '').length,
      compareOK: ok,
      tookMs: ms
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});


router.post('/set-pass', async (req, res) => {
  try {
    const { who = 'admin', password = 'admin123' } = req.body || {};
    const { User } = require('../models');
    const u = await User.findOne({ where: { username: who } }) ||
              await User.findOne({ where: { email: who } });
    if (!u) return res.status(404).json({ ok:false, error:'user not found' });
    const bcrypt = require('bcryptjs');
    u.password_hash = await bcrypt.hash(password, 10);
    await u.save();
    res.json({ ok:true, id:u.id, email:u.email, username:u.username });
  } catch (e) { res.status(500).json({ ok:false, error:e.message }); }
});

router.get('/whoami', (req, res) => {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7).trim() : h.trim();
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return res.json({ ok: true, payload });
  } catch (e) {
    return res.status(401).json({ ok: false, error: e.message });
  }
});


module.exports = router;
