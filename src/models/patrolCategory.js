const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PatrolCategory = sequelize.define('PatrolCategory', {
    id:   { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(120), allowNull: false, unique: true },
  }, {
    tableName: 'patrol_categories',  
    timestamps: false,
    freezeTableName: true,
  });
  return PatrolCategory;
};
