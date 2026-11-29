'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableInfo = await queryInterface.describeTable('users');
    if (!tableInfo.trainer_notes) {
      await queryInterface.addColumn('users', 'trainer_notes', {
        type: Sequelize.TEXT,
        allowNull: true,
        defaultValue: null,
      });
    }
  },

  async down(queryInterface) {
    const tableInfo = await queryInterface.describeTable('users');
    if (tableInfo.trainer_notes) {
      await queryInterface.removeColumn('users', 'trainer_notes');
    }
  },
};
