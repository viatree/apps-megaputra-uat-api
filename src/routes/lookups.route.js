
const router = require('express').Router();
const { Role, Division, Position, EmploymentStatus } = require('../models');



router.get('/divisions',  async (_req, res) => {
  try {
    const rows = await Division.findAll({
      attributes: ['id', 'name'],
      order: [['name', 'ASC']],
      
    });
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load divisions' });
  }
});


router.get('/positions',  async (_req, res) => {
  try {
    const rows = await Position.findAll({
      attributes: ['id', 'name'],
      order: [['name', 'ASC']],
    });
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load positions' });
  }
});


router.get('/employment-statuses',  async (_req, res) => {
  try {
    const rows = await EmploymentStatus.findAll({
      attributes: ['id', 'name'],
      order: [['id', 'ASC']],
    });
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load employment statuses' });
  }
});


router.get('/employee-statuses',  async (req, res, next) => {
  req.url = '/employment-statuses';
  next();
});


router.get('/roles',  async (_req, res) => {
  try {
    const rows = await Role.findAll({
      attributes: ['id', 'code', 'name'],
      order: [['id', 'ASC']],
    });
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load roles' });
  }
});

module.exports = router;
