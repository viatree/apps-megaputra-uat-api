const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const WorkOrderComment = sequelize.define(
    'WorkOrderComment',
    {
      id:            { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      work_order_id: { type: DataTypes.INTEGER, allowNull: false },
      comment_text:  { type: DataTypes.TEXT,    allowNull: false },
      commented_by:  { type: DataTypes.INTEGER, allowNull: false },
      created_at:    { type: DataTypes.DATE,    allowNull: true },
    },
    {
      tableName: 'work_order_comments',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
      underscored: true,
    }
  );
  return WorkOrderComment;
};
