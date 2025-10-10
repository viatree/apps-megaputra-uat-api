const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PatrolComment = sequelize.define('PatrolComment', {
    id:           { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    patrol_id:    { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    comment_text: { type: DataTypes.TEXT, allowNull: false },
    commented_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  }, {
    tableName: 'patrol_comments',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
  });
  return PatrolComment;
};
