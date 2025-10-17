'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const WorkOrder = sequelize.define(
    'WorkOrder',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },

      public_id: { type: DataTypes.STRING(16), allowNull: false, unique: true },
      wo_no:     { type: DataTypes.STRING(40), allowNull: false, unique: true },

      title:          { type: DataTypes.STRING(180), allowNull: false },
      division_id:    { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      requester_id:   { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      assigned_to_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },

      category_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      priority_id: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true },
      status_id:   { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },

      background_text: { type: DataTypes.TEXT, allowNull: false },
      info_text:       { type: DataTypes.TEXT, allowNull: true },

      location:  { type: DataTypes.STRING(160), allowNull: true },
      asset:     { type: DataTypes.TEXT, allowNull: true },        
      machine_id:{ type: DataTypes.INTEGER.UNSIGNED, allowNull: true },

      due_date:  { type: DataTypes.DATE, allowNull: true },
      closed_at: { type: DataTypes.DATE, allowNull: true },

      hold_active:        { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      hold_reason_code:   { type: DataTypes.STRING(64), allowNull: true },
      hold_eta_at:        { type: DataTypes.DATE, allowNull: true },
      hold_started_at:    { type: DataTypes.DATE, allowNull: true },
      hold_total_seconds: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    },
    {
      tableName: 'work_orders',
      timestamps: true,
      underscored: true,
      indexes: [
        { fields: ['public_id'], unique: true },
        { fields: ['wo_no'], unique: true },
        { fields: ['division_id'] },
        { fields: ['requester_id'] },
        { fields: ['assigned_to_id'] },
        { fields: ['status_id'] },
        { fields: ['created_at'] },
        { fields: ['hold_active'] },
      ],
    }
  );

  WorkOrder.associate = (models) => {
    WorkOrder.belongsTo(models.User, { as: 'requester', foreignKey: 'requester_id' });
    WorkOrder.belongsTo(models.User, { as: 'assignee',  foreignKey: 'assigned_to_id' });

    WorkOrder.belongsTo(models.Division,           { foreignKey: 'division_id' });
    WorkOrder.belongsTo(models.WorkOrderStatus,    { as: 'status',   foreignKey: 'status_id' });
    WorkOrder.belongsTo(models.WorkOrderPriority,  { as: 'priority', foreignKey: 'priority_id' });
    WorkOrder.belongsTo(models.WorkOrderCategory,  { as: 'category', foreignKey: 'category_id' });

    WorkOrder.hasMany(models.WorkOrderComment,    { foreignKey: 'work_order_id' });
    WorkOrder.hasMany(models.WorkOrderAttachment, { foreignKey: 'work_order_id' });
    WorkOrder.hasMany(models.WorkOrderHistory,    { foreignKey: 'work_order_id' });
  };

  return WorkOrder;
};
