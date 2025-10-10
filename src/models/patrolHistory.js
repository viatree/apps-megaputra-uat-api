const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PatrolHistory = sequelize.define('PatrolHistory', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    patrol_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    event_type: { 
      type: DataTypes.ENUM(
        'created','saved_draft','submitted','revised_request','resubmitted',
        'assigned','closed','status_change','comment'
      ),
      allowNull: false
    },
    message: { type: DataTypes.STRING(255), allowNull: true },
    note_text: { type: DataTypes.TEXT, allowNull: true },
    from_status_id: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true },
    to_status_id: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true },
    acted_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  }, {
    tableName: 'patrol_history',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
  });
  return PatrolHistory;
};
