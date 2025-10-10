const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const PatrolAction = sequelize.define('PatrolAction', {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    reportId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    assignedToId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    dueDate: { type: DataTypes.DATE, allowNull: true },
    status: { type: DataTypes.ENUM('open','in_progress','closed'), allowNull: false, defaultValue: 'open' },
    notes: { type: DataTypes.TEXT, allowNull: true }
  }, {
    tableName: 'patrol_actions',
    timestamps: true
  });
  return PatrolAction;
};
