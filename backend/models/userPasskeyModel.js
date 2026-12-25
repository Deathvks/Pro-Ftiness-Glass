/* backend/models/userPasskeyModel.js */
import { Model, DataTypes } from 'sequelize';
import sequelize from '../db.js';

class UserPasskey extends Model {}

UserPasskey.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    credential_id: {
      type: DataTypes.STRING(512),
      allowNull: false,
      unique: true,
    },
    public_key: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    counter: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    device_type: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: 'singleDevice',
    },
    backed_up: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    transports: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      defaultValue: 'Passkey',
    },
    last_used_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'UserPasskey',
    tableName: 'user_passkeys',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

export default UserPasskey;
