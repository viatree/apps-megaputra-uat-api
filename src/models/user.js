const { DataTypes } = require('sequelize'); 

module.exports = (sequelize) => {
  const User = sequelize.define(
    'User',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },

      employee_no: { type: DataTypes.STRING, field: 'employee_no' },
      full_name:   { type: DataTypes.STRING, field: 'full_name' },
      username:    { type: DataTypes.STRING, field: 'username' },
      email:       { type: DataTypes.STRING, field: 'email' },
      phone:       { type: DataTypes.STRING, field: 'phone' },

      division_id:          { type: DataTypes.INTEGER, field: 'division_id' },
      position_id:          { type: DataTypes.INTEGER, field: 'position_id' },
      employment_status_id: { type: DataTypes.INTEGER, field: 'employment_status_id' },
      role_id:              { type: DataTypes.INTEGER, field: 'role_id' },
      password_hash:    { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' },

      is_active:  { type: DataTypes.BOOLEAN, field: 'is_active' },
      avatar_url: { type: DataTypes.STRING,  field: 'avatar_url' },

      
      location_city:  { type: DataTypes.STRING,   field: 'location_city' },
      address:        { type: DataTypes.TEXT,     field: 'address' },
      join_date:      { type: DataTypes.DATEONLY, field: 'join_date' },
      birth_place:    { type: DataTypes.STRING,   field: 'birth_place' },
      birth_date:     { type: DataTypes.DATEONLY, field: 'birth_date' },
      gender:         { type: DataTypes.STRING,   field: 'gender' },
      marital_status: { type: DataTypes.STRING,   field: 'marital_status' },
      religion:       { type: DataTypes.STRING,   field: 'religion' },
      last_login_at:  { type: DataTypes.DATE,     field: 'last_login_at' },

      created_at:     { type: DataTypes.DATE, field: 'created_at' },
      updated_at:     { type: DataTypes.DATE, field: 'updated_at' },
    },
    {
      tableName: 'users',
      timestamp: true,
      underscored: true,
      
      
      
      
    }
  );

  User.associate = (models) => {
    User.belongsTo(models.Role,             { as: 'Role',             foreignKey: 'role_id' });
    User.belongsTo(models.Division,         { as: 'Division',         foreignKey: 'division_id' });
    User.belongsTo(models.Position,         { as: 'Position',         foreignKey: 'position_id' });
    User.belongsTo(models.EmploymentStatus, { as: 'EmploymentStatus', foreignKey: 'employment_status_id' });
  };

  return User;
};
