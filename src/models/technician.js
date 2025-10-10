'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Technician = sequelize.define(
    'Technician',
    {
      user_id:     { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true },
      division_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      position_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      is_active:   { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 1 },
    },
    {
      tableName: 'technicians',
      timestamps: false,       
      underscored: true,
    }
  );

  Technician.associate = (models) => {
    Technician.belongsTo(models.User,     { as: 'User',     foreignKey: 'user_id' });
    Technician.belongsTo(models.Division, { as: 'Division', foreignKey: 'division_id' });
    Technician.belongsTo(models.Position, { as: 'Position', foreignKey: 'position_id' });
  };

  return Technician;
};
