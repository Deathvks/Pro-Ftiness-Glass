/* backend/models/aiActivityLogModel.js */
import { DataTypes } from 'sequelize';
import sequelize from '../db.js';

const AiActivityLog = sequelize.define(
  'AiActivityLog',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },
    action_type: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: 'coach_query',
      comment: "'routine_generate' | 'routine_analyze' | 'exercise_explain' | 'food_scan' | 'coach_query'",
    },
    title: {
      type: DataTypes.STRING(160),
      allowNull: false,
    },
    prompt_preview: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    response_preview: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    model_used: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(24),
      allowNull: false,
      defaultValue: 'success',
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'AiActivityLog',
    tableName: 'ai_activity_logs',
    timestamps: false,
    indexes: [
      { fields: ['user_id', 'created_at'] },
      { fields: ['action_type'] },
    ],
  }
);

export default AiActivityLog;
