'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableInfo = await queryInterface.describeTable('workout_logs');
    if (!tableInfo.client_request_id) {
      await queryInterface.addColumn('workout_logs', 'client_request_id', {
        type: Sequelize.STRING(36),
        allowNull: true,
      });
    }

    const indexes = await queryInterface.showIndex('workout_logs');
    if (!indexes.some(index => index.name === 'workout_logs_user_client_request_unique')) {
      await queryInterface.addIndex('workout_logs', ['user_id', 'client_request_id'], {
        name: 'workout_logs_user_client_request_unique',
        unique: true,
      });
    }
  },

  async down(queryInterface) {
    const indexes = await queryInterface.showIndex('workout_logs');
    if (indexes.some(index => index.name === 'workout_logs_user_client_request_unique')) {
      await queryInterface.removeIndex('workout_logs', 'workout_logs_user_client_request_unique');
    }

    const tableInfo = await queryInterface.describeTable('workout_logs');
    if (tableInfo.client_request_id) {
      await queryInterface.removeColumn('workout_logs', 'client_request_id');
    }
  },
};
