'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableInfo = await queryInterface.describeTable('BugReports').catch(() => ({}));
    if (!tableInfo.admin_note) {
      await queryInterface.addColumn('BugReports', 'admin_note', {
        type: Sequelize.TEXT,
        allowNull: true,
      });
    }
    if (!tableInfo.resolved_by) {
      await queryInterface.addColumn('BugReports', 'resolved_by', {
        type: Sequelize.INTEGER,
        allowNull: true,
      });
    }
    if (!tableInfo.resolved_at) {
      await queryInterface.addColumn('BugReports', 'resolved_at', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const tableInfo = await queryInterface.describeTable('BugReports').catch(() => ({}));
    if (tableInfo.resolved_at) await queryInterface.removeColumn('BugReports', 'resolved_at');
    if (tableInfo.resolved_by) await queryInterface.removeColumn('BugReports', 'resolved_by');
    if (tableInfo.admin_note) await queryInterface.removeColumn('BugReports', 'admin_note');
  },
};
