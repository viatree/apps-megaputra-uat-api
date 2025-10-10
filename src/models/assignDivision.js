'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('work_orders', 'assigned_division_id', {
      type: Sequelize.INTEGER.UNSIGNED,
      allowNull: true,
      after: 'division_id',
    });
    await queryInterface.addIndex('work_orders', ['assigned_division_id']);
  },
  async down(queryInterface) {
    await queryInterface.removeIndex('work_orders', ['assigned_division_id']);
    await queryInterface.removeColumn('work_orders', 'assigned_division_id');
  }
};
