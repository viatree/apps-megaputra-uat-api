const { sequelize } = require('../models');


exports.list = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const divisionId = req.query.divisionId ? Number(req.query.divisionId) : null;
    const activeOnly = String(req.query.activeOnly ?? 'true') !== 'false';
    const limit = Math.min(parseInt(req.query.limit || '200', 10) || 200, 500);

    const conds = ['1=1'];
    const repl = { limit };

    if (activeOnly) conds.push('t.is_active = 1');
    if (divisionId) {
      conds.push('COALESCE(t.division_id, u.division_id) = :divisionId');
      repl.divisionId = divisionId;
    }

    const rows = await sequelize.query(
      `
      SELECT
        t.user_id,
        t.division_id,
        t.position_id,
        t.is_active,
        u.full_name,
        u.email,
        COALESCE(t.division_id, u.division_id) AS final_division_id,
        d.name AS division_name,
        COALESCE(t.position_id, u.position_id) AS final_position_id,
        p.name AS position_name
      FROM technicians t
      JOIN users u ON u.id = t.user_id
      LEFT JOIN divisions d ON d.id = COALESCE(t.division_id, u.division_id)
      LEFT JOIN positions p ON p.id = COALESCE(t.position_id, u.position_id)
      WHERE ${conds.join(' AND ')}
      ORDER BY d.name ASC, u.full_name ASC
      LIMIT :limit
      `,
      { replacements: repl, type: sequelize.QueryTypes.SELECT }
    );

    const filtered = q
      ? rows.filter((r) => (r.full_name || '').toLowerCase().includes(q))
      : rows;

    const out = filtered.map((r) => ({
      id: r.user_id,
      full_name: r.full_name,
      email: r.email,
      division_id: r.final_division_id,
      division_name: r.division_name,
      position_id: r.final_position_id,
      position_name: r.position_name,
      is_active: Number(r.is_active) === 1,
    }));

    return res.json({ rows: out });
  } catch (e) {
    console.error('TECH_LIST_ERR', e);
    return res.status(500).json({ error: 'Internal error' });
  }
};
