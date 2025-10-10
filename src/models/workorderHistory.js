const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const WorkOrderHistory = sequelize.define(
    'WorkOrderHistory',
    {
      id:            { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      work_order_id: { type: DataTypes.INTEGER, allowNull: false },
      event_type:    { type: DataTypes.STRING,  allowNull: false },
      message:       { type: DataTypes.TEXT,    allowNull: true },
      acted_by:      { type: DataTypes.INTEGER, allowNull: true },
      from_status_id:{ type: DataTypes.INTEGER, allowNull: true },
      to_status_id:  { type: DataTypes.INTEGER, allowNull: true },
      created_at:    { type: DataTypes.DATE,    allowNull: true },
    },
    {
      tableName: 'workorder_histories', 
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
      underscored: true,
    }
  );
  return WorkOrderHistory;
};
