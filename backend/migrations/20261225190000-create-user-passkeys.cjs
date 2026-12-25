'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const existing = await queryInterface.describeTable('user_passkeys').catch(() => null);
    if (existing) {
      console.log('Table user_passkeys already exists, skipping creation.');
      return;
    }

    await queryInterface.createTable('user_passkeys', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      credential_id: {
        type: Sequelize.STRING(512),
        allowNull: false,
        unique: true,
      },
      public_key: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      counter: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      device_type: {
        type: Sequelize.STRING(32),
        allowNull: false,
        defaultValue: 'singleDevice',
      },
      backed_up: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      transports: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      name: {
        type: Sequelize.STRING(100),
        allowNull: false,
        defaultValue: 'Passkey',
      },
      last_used_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('user_passkeys', ['user_id'], {
      name: 'idx_user_passkeys_user_id',
    }).catch(() => {});
  },

  async down(queryInterface) {
    await queryInterface.dropTable('user_passkeys').catch(() => {});
  },
};
