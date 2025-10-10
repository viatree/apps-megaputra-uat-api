const { Role, Division } = require('../models');

exports.listRoles = async (req, res) => {
  const rows = await Role.findAll({
    attributes: ['id', 'code', 'name'],
    order: [['name', 'ASC']],
  });
  res.json(rows);
};

exports.listDivisions = async (req, res) => {
  const rows = await Division.findAll({
    attributes: ['id', 'name'],
    order: [['name', 'ASC']],
  });
  res.json(rows);
};
