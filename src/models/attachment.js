const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const Attachment = sequelize.define('Attachment', {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    workOrderId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    originalName: { type: DataTypes.STRING(255), allowNull: false },
    mimeType: { type: DataTypes.STRING(100), allowNull: false },
    size: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    path: { type: DataTypes.STRING(500), allowNull: false }
  }, {
    tableName: 'attachments',
    timestamps: true
  });
  return Attachment;
};
