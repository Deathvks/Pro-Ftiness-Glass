/* backend/models/adminEmailRuleModel.js */
import { DataTypes } from 'sequelize';
import sequelize from '../db.js';

const AdminEmailRule = sequelize.define(
  'AdminEmailRule',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    match_type: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'email',
      comment: "'email' | 'domain'",
    },
    match_value: {
      type: DataTypes.STRING(180),
      allowNull: false,
      comment: 'Lowercase sender email or domain',
    },
    priority: {
      type: DataTypes.STRING(24),
      allowNull: false,
      defaultValue: 'none',
    },
    category: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: 'none',
    },
    is_spam: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    mailbox: {
      type: DataTypes.STRING(32),
      allowNull: true,
      comment: 'Optional mailbox scope; null applies to all mailboxes',
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'AdminEmailRule',
    tableName: 'admin_email_rules',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { unique: true, fields: ['match_type', 'match_value'] },
    ],
  }
);

export default AdminEmailRule;
