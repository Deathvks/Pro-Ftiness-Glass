/* backend/models/leadAssignmentLogModel.js */
import { DataTypes } from 'sequelize';
import sequelize from '../db.js';

const LeadAssignmentLog = sequelize.define(
  'LeadAssignmentLog',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    client_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    trainer_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    previous_trainer_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    assigned_by_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    event_type: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: 'auto_assigned',
      comment: "'auto_assigned' | 'admin_reassigned' | 'converted_trainee' | 'closed_inactivity'",
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    counts_snapshot: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'LeadAssignmentLog',
    tableName: 'lead_assignment_logs',
    timestamps: false,
    indexes: [
      { fields: ['created_at'] },
      { fields: ['client_id'] },
      { fields: ['trainer_id'] },
    ],
  }
);

export default LeadAssignmentLog;
