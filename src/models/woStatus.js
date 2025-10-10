const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const WorkOrderStatus = sequelize.define('WorkOrderStatus', {
    id: { type: DataTypes.TINYINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(60), allowNull: false },
    state: { type: DataTypes.ENUM('open','working','closed'), allowNull: false },
    sort_order: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 100 }
  }, {
    tableName: 'wo_statuses',
    timestamps: false
  });
  return WorkOrderStatus;
};
