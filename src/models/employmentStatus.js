const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const EmploymentStatus = sequelize.define('EmploymentStatus', {
    id:   { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
  }, {
    tableName: 'employment_statuses',
    underscored: true,
    timestamps: true,
  });
  return EmploymentStatus;
};
