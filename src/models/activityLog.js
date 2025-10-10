const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const ActivityLog = sequelize.define('ActivityLog', {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    workOrderId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    actorId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    action: { type: DataTypes.STRING(80), allowNull: false }, 
    meta: { type: DataTypes.JSON, allowNull: true }
  }, {
    tableName: 'activity_logs',
    timestamps: true
  });
  return ActivityLog;
};
