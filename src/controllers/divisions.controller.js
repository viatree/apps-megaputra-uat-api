const { Division } = require('../models');

module.exports = {

  listAssigned: async (req, res) => {
    const role = (req.user?.role || '').toUpperCase();
    if (['ADMINISTRATOR', 'ADMIN', 'QHSE'].includes(role)) {
      const rows = await Division.findAll({ order: [['name', 'ASC']] });
      return res.json(rows);
    }
    const row = await Division.findByPk(req.user?.division_id);
    return res.json(row ? [row] : []);
  },

  list: async (_req, res) => {
    const rows = await Division.findAll({ order: [['name', 'ASC']] });
    res.json(rows);
  },

  get: async (req, res) => {
    const row = await Division.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(row);
  },

  create: async (req, res) => {
    const { name, code } = req.body;
    if (!name) return res.status(400).json({ error: 'name required' });
    const row = await Division.create({ name, code });
    res.status(201).json(row);
  },

  update: async (req, res) => {
    const row = await Division.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    const { name, code } = req.body;
    if (name !== undefined) row.name = name;
    if (code !== undefined) row.code = code;
    await row.save();
    res.json(row);
  },

  remove: async (req, res) => {
    const row = await Division.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    await row.destroy();
    res.json({ ok: true });
  },
};
