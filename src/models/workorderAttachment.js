
'use strict';

module.exports = (sequelize, DataTypesArg) => {
  
  const SequelizePkg = require('sequelize');
  const DataTypes =
    (DataTypesArg && DataTypesArg.ABSTRACT && DataTypesArg) ||          
    (DataTypesArg && DataTypesArg.DataTypes) ||                         
    SequelizePkg.DataTypes;                                             

  const WorkOrderAttachment = sequelize.define(
    'WorkOrderAttachment',
    {
      id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
      work_order_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      file_name: { type: DataTypes.STRING(255), allowNull: false },
      file_path: { type: DataTypes.STRING(512), allowNull: false },
      mime_type: { type: DataTypes.STRING(120), allowNull: false },
      uploaded_by: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: true },
      
    },
    {
      tableName: 'work_order_attachments', 
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,                    
      underscored: true,
    }
  );

  WorkOrderAttachment.associate = (models) => {
    
    WorkOrderAttachment.belongsTo(models.WorkOrder, {
      foreignKey: 'work_order_id',
      as: 'workOrder',
    });
  };

  return WorkOrderAttachment;
};
