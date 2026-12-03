'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableInfo = await queryInterface.describeTable('BugReports').catch(() => ({}));
    if (!tableInfo.priority) {
      await queryInterface.addColumn('BugReports', 'priority', {
        type: Sequelize.STRING(16),
        allowNull: false,
        defaultValue: 'medium',
      });
    }
  },

  async down(queryInterface) {
    const tableInfo = await queryInterface.describeTable('BugReports').catch(() => ({}));
    if (tableInfo.priority) await queryInterface.removeColumn('BugReports', 'priority');
  },
};
