'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableInfo = await queryInterface.describeTable('nutrition_logs');
    if (!tableInfo.client_request_id) {
      await queryInterface.addColumn('nutrition_logs', 'client_request_id', {
        type: Sequelize.STRING(36),
        allowNull: true,
      });
    }

    const indexes = await queryInterface.showIndex('nutrition_logs');
    if (!indexes.some(index => index.name === 'nutrition_logs_user_client_request_unique')) {
      await queryInterface.addIndex('nutrition_logs', ['user_id', 'client_request_id'], {
        name: 'nutrition_logs_user_client_request_unique',
        unique: true,
      });
    }
  },

  async down(queryInterface) {
    const indexes = await queryInterface.showIndex('nutrition_logs');
    if (indexes.some(index => index.name === 'nutrition_logs_user_client_request_unique')) {
      await queryInterface.removeIndex('nutrition_logs', 'nutrition_logs_user_client_request_unique');
    }

    const tableInfo = await queryInterface.describeTable('nutrition_logs');
    if (tableInfo.client_request_id) {
      await queryInterface.removeColumn('nutrition_logs', 'client_request_id');
    }
  },
};
