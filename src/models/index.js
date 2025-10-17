const { Sequelize, DataTypes } = require('sequelize');

const {
  DB_HOST = '127.0.0.1',
  DB_PORT = '3306',
  DB_NAME = 'mpwo-uat',
  DB_USER = 'root',
  DB_PASS = '',
  NODE_ENV = 'development',
} = process.env;

const sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASS, {
  host: DB_HOST,
  port: DB_PORT,
  dialect: 'mysql',
  logging: NODE_ENV === 'development' ? false : false,
  define: { underscored: true },
  timezone: '+07:00',
  dialectOptions: { timezone: '+07:00' },
});

(async () => {
  try { await sequelize.query("SET time_zone = '+07:00'"); } catch {}
})();

const Role                 = require('./role')(sequelize);
const Division             = require('./division')(sequelize);
const Position             = require('./position')(sequelize);
const EmploymentStatus     = require('./employmentStatus')(sequelize, Sequelize.DataTypes);
const User                 = require('./user')(sequelize);
const Technician           = require('./technician')(sequelize);
const WorkOrder            = require('./workorder')(sequelize);
const WorkOrderStatus      = require('./woStatus')(sequelize);
const WorkOrderPriority    = require('./woPriority')(sequelize);
const WorkOrderCategory    = require('./woCategory')(sequelize);
const WorkOrderComment     = require('./workorderComment')(sequelize);
const WorkOrderAttachment  = require('./workorderAttachment')(sequelize, DataTypes);
const WorkOrderHistory     = require('./workorderHistory')(sequelize);
const WorkOrderDraft       = require('./workorderDraft')(sequelize, Sequelize.DataTypes);
const Patrol               = require('./patrol')(sequelize);
const PatrolStatus         = require('./patrolStatus')(sequelize);
const PatrolCategory       = require('./patrolCategory')(sequelize);
const PatrolAttachment     = require('./patrolAttachment')(sequelize);
const PatrolComment        = require('./patrolComment')(sequelize);
const PatrolHistory        = require('./patrolHistory')(sequelize);
const Session              = require('./session')(sequelize, DataTypes);

User.belongsTo(Role,     { foreignKey: 'role_id',     as: 'Role' });
User.belongsTo(Division, { foreignKey: 'division_id', as: 'Division' });
User.belongsTo(Position, { foreignKey: 'position_id', as: 'Position' });
User.belongsTo(EmploymentStatus, { foreignKey: 'employment_status_id', as: 'EmploymentStatus' });

Division.hasMany(User, { foreignKey: 'division_id', as: 'Users' });
Position.hasMany(User, { foreignKey: 'position_id', as: 'Users' });

WorkOrder.belongsTo(User, { as: 'requester', foreignKey: 'requester_id' });
WorkOrder.belongsTo(User, { as: 'assignee',  foreignKey: 'assigned_to_id' });
WorkOrder.belongsTo(Division, { foreignKey: 'division_id' });
WorkOrder.belongsTo(WorkOrderStatus,   { as: 'status',   foreignKey: 'status_id' });
WorkOrder.belongsTo(WorkOrderPriority, { as: 'priority', foreignKey: 'priority_id' });
WorkOrder.belongsTo(WorkOrderCategory, { as: 'category', foreignKey: 'category_id' });
WorkOrderHistory.belongsTo(User, { as: 'actor', foreignKey: 'acted_by' });
WorkOrderHistory.belongsTo(User, { as: 'actorUser', foreignKey: 'acted_by' });
WorkOrder.hasMany(WorkOrderComment,    { foreignKey: 'work_order_id' });
WorkOrder.hasMany(WorkOrderAttachment, { foreignKey: 'work_order_id' });
WorkOrder.hasMany(WorkOrderHistory,    { foreignKey: 'work_order_id' });

Patrol.belongsTo(Division, { foreignKey: 'division_id' });
Patrol.belongsTo(User, { as: 'reporter', foreignKey: 'reporter_id' });
Patrol.belongsTo(PatrolStatus, { as: 'pstatus', foreignKey: 'status_id' });
Patrol.belongsTo(PatrolCategory, { as: 'pcategory', foreignKey: 'category_id' });
Patrol.hasMany(PatrolAttachment, { foreignKey: 'patrol_id' });
Patrol.hasMany(PatrolComment, { foreignKey: 'patrol_id' });
Patrol.hasMany(PatrolHistory, { foreignKey: 'patrol_id' });

Session.belongsTo(User, { foreignKey: 'user_id' });

module.exports = {
  sequelize,
  Role, Division, Position, EmploymentStatus, User, Technician,
  WorkOrder, WorkOrderStatus, WorkOrderPriority, WorkOrderCategory,
  WorkOrderComment, WorkOrderAttachment, WorkOrderHistory, WorkOrderDraft,
  Patrol, PatrolStatus, PatrolCategory, PatrolAttachment, PatrolComment, PatrolHistory,
  Session,
};
