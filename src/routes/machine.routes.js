const express = require('express');
const { authRequired } = require('../middleware/auth');

const router = express.Router();


router.get('/', authRequired, async (req, res) => {
  try {
    const { sequelize } = require('../models');
    const { q: q1, search: q2, limit } = req.query;
    const q = (q1 || q2 || '').trim();
    const lim = Math.max(1, Math.min(1000, parseInt(limit || 100, 10)));

    const [rows] = await sequelize.query(
      `
      SELECT id, name, code
      FROM machine_list
      ${q ? 'WHERE name LIKE :kw OR code LIKE :kw' : ''}
      ORDER BY name ASC
      LIMIT :lim
      `,
      { replacements: { kw: `%${q}%`, lim } }
    );

    return res.json(rows || []);
  } catch (e) {
    console.error('MACHINES_LIST_ERR', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
