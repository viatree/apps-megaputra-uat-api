
module.exports = (sequelize, DataTypes) => {
  const WorkOrderDraft = sequelize.define('WorkOrderDraft', {
    id:            { type: DataTypes.STRING(40), primaryKey: true },
    user_id:       { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    work_order_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    data:          { type: DataTypes.JSON, allowNull: false },
  }, {
    tableName: 'work_order_drafts',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  return WorkOrderDraft;
};
