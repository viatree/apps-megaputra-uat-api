const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const WorkOrderCategory = sequelize.define('WorkOrderCategory', {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(100), allowNull: false }
  }, {
    tableName: 'wo_categories',
    timestamps: false
  });
  return WorkOrderCategory;
};
