/* backend/models/userSessionModel.js */
import { Model, DataTypes } from 'sequelize';
import sequelize from '../db.js';

class UserSession extends Model { }

UserSession.init({
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    token: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    device_type: {
        type: DataTypes.STRING, // mobile, tablet, console, smarttv, wearable, embedded
        allowNull: true
    },
    device_name: {
        type: DataTypes.STRING, // Nombre legible del navegador/SO
        allowNull: true
    },
    ip_address: {
        type: DataTypes.STRING,
        allowNull: true
    },
    country: {
        type: DataTypes.STRING(8),
        allowNull: true
    },
    city: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    app_version: {
        type: DataTypes.STRING(32),
        allowNull: true
    },
    app_channel: {
        type: DataTypes.STRING(16),
        allowNull: true
    },
    app_os: {
        type: DataTypes.STRING(16),
        allowNull: true
    },
    last_active: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
    },
    active_seconds: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    }
}, {
    sequelize,
    modelName: 'UserSession',
    tableName: 'user_sessions',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

UserSession.associate = function (models) {
    UserSession.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
};

export default UserSession;