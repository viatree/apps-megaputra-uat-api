'use strict';

module.exports = (sequelize, DataTypes) => {
  const Notification = sequelize.define('Notification', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    recipientId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    actorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    type: DataTypes.ENUM('wo.created','wo.status_changed','patrol.created','patrol.status_changed'),
    entity: DataTypes.ENUM('work_order','patrol'),
    entityId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    body: { type: DataTypes.TEXT, allowNull: true },
    data: { type: DataTypes.JSON, allowNull: true },
    isRead: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    readAt: { type: DataTypes.DATE, allowNull: true },
  }, {
    tableName: 'notifications',
    timestamps: true,
  });

  Notification.associate = (models) => {
    if (models.User) {
      Notification.belongsTo(models.User, { as: 'recipient', foreignKey: 'recipientId' });
      Notification.belongsTo(models.User, { as: 'actor', foreignKey: 'actorId' });
    }
  };

  return Notification;
};
