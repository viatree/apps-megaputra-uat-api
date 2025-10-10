const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const WorkOrderPriority = sequelize.define('WorkOrderPriority', {
    id: { type: DataTypes.TINYINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    code: { type: DataTypes.STRING(20), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(40), allowNull: false },
    sort_order: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 100 }
  }, {
    tableName: 'wo_priorities',
    timestamps: false
  });
  return WorkOrderPriority;
};
