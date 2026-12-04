'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableInfo = await queryInterface.describeTable('user_sessions');
    if (!tableInfo.active_seconds) {
      await queryInterface.addColumn('user_sessions', 'active_seconds', {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      });
    }
  },

  async down(queryInterface) {
    const tableInfo = await queryInterface.describeTable('user_sessions');
    if (tableInfo.active_seconds) {
      await queryInterface.removeColumn('user_sessions', 'active_seconds');
    }
  },
};
