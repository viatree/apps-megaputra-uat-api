const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const PatrolReport = sequelize.define('PatrolReport', {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    location: { type: DataTypes.STRING(160), allowNull: true },
    divisionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    reporterId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    status: { type: DataTypes.ENUM('open','closed'), allowNull: false, defaultValue: 'open' },
    closedById: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    closedAt: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'patrol_reports',
    timestamps: true
  });
  return PatrolReport;
};
