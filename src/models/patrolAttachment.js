const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PatrolAttachment = sequelize.define('PatrolAttachment', {
    id:          { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    patrol_id:   { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    file_name:   { type: DataTypes.STRING(200), allowNull: false },
    file_path:   { type: DataTypes.STRING(255), allowNull: false },
    mime_type:   { type: DataTypes.STRING(120), allowNull: true },
    uploaded_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  }, {
    tableName: 'patrol_attachments',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
  });
  return PatrolAttachment;
};
