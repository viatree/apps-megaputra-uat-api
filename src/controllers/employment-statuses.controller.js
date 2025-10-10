const { Op } = require('sequelize');
const { EmploymentStatus } = require('../models');

function parsePaging(req) {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const pageSize = Math.min(500, Math.max(1, parseInt(req.query.pageSize || '50', 10)));
  const offset = (page - 1) * pageSize;
  return { page, pageSize, offset };
}

exports.list = async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePaging(req);
    const q = (req.query.q || '').trim();

    const where = q ? { name: { [Op.like]: `%${q}%` } } : undefined;

    const { rows, count } = await EmploymentStatus.findAndCountAll({
      where,
      order: [['name', 'ASC']],
      limit: pageSize,
      offset,
    });

    res.json({ rows, count, page, pageSize });
  } catch (e) {
    console.error('EMPSTAT_LIST_ERR', e);
    res.status(500).json({ error: 'Failed to list employment statuses' });
  }
};

exports.get = async (req, res) => {
  try {
    const row = await EmploymentStatus.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(row);
  } catch (e) {
    console.error('EMPSTAT_GET_ERR', e);
    res.status(500).json({ error: 'Failed to get employment status' });
  }
};

exports.create = async (req, res) => {
  try {
    const { name } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const row = await EmploymentStatus.create({ name: String(name).trim() });
    res.status(201).json(row);
  } catch (e) {
    console.error('EMPSTAT_CREATE_ERR', e);
    res.status(500).json({ error: 'Failed to create employment status' });
  }
};

exports.update = async (req, res) => {
  try {
    const { name } = req.body || {};
    const row = await EmploymentStatus.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });

    await row.update({ name: name == null ? row.name : String(name).trim() });
    res.json(row);
  } catch (e) {
    console.error('EMPSTAT_UPDATE_ERR', e);
    res.status(500).json({ error: 'Failed to update employment status' });
  }
};

exports.remove = async (req, res) => {
  try {
    const row = await EmploymentStatus.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    await row.destroy();
    res.json({ ok: true });
  } catch (e) {
    console.error('EMPSTAT_DELETE_ERR', e);
    res.status(500).json({ error: 'Failed to delete employment status' });
  }
};
