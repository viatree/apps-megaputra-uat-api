const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const Patrol = sequelize.define('Patrol', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    public_id: { type: DataTypes.STRING(16), allowNull: false },
    patrol_no: { type: DataTypes.STRING(40), allowNull: false },
    title: { type: DataTypes.STRING(180), allowNull: false },
    division_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    target_division_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    reporter_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    assigned_to_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    category_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    location: { type: DataTypes.STRING(160), allowNull: false },
    severity: { type: DataTypes.ENUM('Low','Medium','High','Critical'), allowNull: false, defaultValue: 'Medium' },
    status_id: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
    description_text: { type: DataTypes.TEXT, allowNull: false },
    immediate_action: { type: DataTypes.TEXT, allowNull: true },
    closed_at: { type: DataTypes.DATE, allowNull: true },
  }, {
    tableName: 'patrols',
    timestamps: true
  });
  return Patrol;
};
