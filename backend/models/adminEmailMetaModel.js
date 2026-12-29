/* backend/models/adminEmailMetaModel.js */
import { DataTypes } from 'sequelize';
import sequelize from '../db.js';

const AdminEmailMeta = sequelize.define(
  'AdminEmailMeta',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    mailbox: {
      type: DataTypes.STRING(32),
      allowNull: false,
      comment: "'support' | 'notifications' | 'privacy'",
    },
    message_key: {
      type: DataTypes.STRING(255),
      allowNull: false,
      comment: 'Normalized Message-ID or uid:<folder>:<uid>',
    },
    folder: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: 'INBOX',
    },
    uid: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    sender_email: {
      type: DataTypes.STRING(180),
      allowNull: true,
    },
    priority: {
      type: DataTypes.STRING(24),
      allowNull: false,
      defaultValue: 'normal',
      comment: "'urgent' | 'high' | 'normal' | 'low' | 'none'",
    },
    category: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: 'none',
      comment: "'support' | 'partner' | 'privacy' | 'billing' | 'spam' | 'other' | 'none'",
    },
    is_spam: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    updated_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'AdminEmailMeta',
    tableName: 'admin_email_meta',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { unique: true, fields: ['mailbox', 'message_key'] },
      { fields: ['sender_email'] },
      { fields: ['mailbox', 'priority'] },
      { fields: ['mailbox', 'category'] },
    ],
  }
);

export default AdminEmailMeta;
