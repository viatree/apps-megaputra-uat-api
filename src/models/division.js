const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const Division = sequelize.define('Division', {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(100), allowNull: false }
  }, {
    tableName: 'divisions',
    timestamps: false
  });
  return Division;
};
