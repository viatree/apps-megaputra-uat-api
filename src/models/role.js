const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const Role = sequelize.define('Role', {
    id: { type: DataTypes.TINYINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(60), allowNull: false }
  }, {
    tableName: 'roles',
    timestamps: false
  });
  return Role;
};
