'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableInfo = await queryInterface.describeTable('user_sessions').catch(() => ({}));

    if (!tableInfo.country) {
      await queryInterface.addColumn('user_sessions', 'country', {
        type: Sequelize.STRING(8),
        allowNull: true,
      }).catch(err => console.log('Column country might already exist:', err.message));
    }

    if (!tableInfo.city) {
      await queryInterface.addColumn('user_sessions', 'city', {
        type: Sequelize.STRING(100),
        allowNull: true,
      }).catch(err => console.log('Column city might already exist:', err.message));
    }
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('user_sessions', 'country').catch(() => {});
    await queryInterface.removeColumn('user_sessions', 'city').catch(() => {});
  }
};
