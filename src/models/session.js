module.exports = (sequelize, DataTypes) => {
  const Session = sequelize.define('Session', {
    id:         { type: DataTypes.STRING(36), primaryKey: true },
    user_id:    { type: DataTypes.INTEGER, allowNull: false },
    device_id:  { type: DataTypes.STRING(128), allowNull: false },
    issued_at:  { type: DataTypes.DATE, allowNull: false },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    revoked_at: { type: DataTypes.DATE, allowNull: true },
  }, {
    tableName: 'sessions',
    underscored: true,
    timestamps: false,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['user_id', 'revoked_at'] },
      { fields: ['device_id'] },
      { fields: ['expires_at'] },
    ],
  });

  return Session;
};
