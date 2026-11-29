/* backend/models/userModel.js */
import { Model, DataTypes } from 'sequelize';
import bcrypt from 'bcryptjs';
import crypto from 'crypto'; // Añadido para generar el código de referido
import sequelize from '../db.js';

class User extends Model {
  // Método para verificar la contraseña
  validPassword(password) {
    if (!this.password_hash) return false;
    return bcrypt.compareSync(password, this.password_hash);
  }
}

User.init({
  // --- Columnas básicas ---
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: true
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true }
  },
  password_hash: {
    type: DataTypes.STRING,
    allowNull: true
  },
  google_id: {
    type: DataTypes.STRING(255),
    allowNull: true,
    unique: true
  },
  discord_id: {
    type: DataTypes.STRING(255),
    allowNull: true,
    unique: true
  },
  facebook_id: {
    type: DataTypes.STRING(255),
    allowNull: true,
    unique: true
  },
  x_id: {
    type: DataTypes.STRING(255),
    allowNull: true,
    unique: true
  },
  github_id: {
    type: DataTypes.STRING(255),
    allowNull: true,
    unique: true
  },
  spotify_id: {
    type: DataTypes.STRING(255),
    allowNull: true,
    unique: true
  },
  role: {
    type: DataTypes.STRING,
    defaultValue: 'user'
  },
  timezone: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'Europe/Madrid'
  },
  training_reminder_hour: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: null,
    validate: { min: 0, max: 23 }
  },

  // --- Datos físicos y demográficos ---
  goal: {
    type: DataTypes.STRING,
    allowNull: true
  },
  height: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  age: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  gender: {
    type: DataTypes.STRING,
    allowNull: true
  },
  activity_level: {
    type: DataTypes.DECIMAL(4, 3),
    allowNull: true
  },

  // --- Metas Nutricionales ---
  target_calories: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: true
  },
  target_protein: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: true
  },

  // --- Verificación y Seguridad ---
  is_verified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  verification_code: {
    type: DataTypes.STRING,
    allowNull: true
  },
  verification_code_expires_at: {
    type: DataTypes.DATE,
    allowNull: true
  },
  password_reset_token: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  password_reset_expires_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },

  // --- Perfil Social y Visibilidad ---
  username: {
    type: DataTypes.STRING,
    allowNull: true,
    unique: true
  },
  profile_image_url: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  lastSeen: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  is_public_profile: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false
  },
  show_level_xp: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false
  },
  show_badges: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false
  },
  show_gym: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false
  },
  gym_data: {
    type: DataTypes.TEXT,
    allowNull: true
  },

  // --- 2FA ---
  two_factor_enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false
  },
  two_factor_method: {
    type: DataTypes.STRING,
    allowNull: true
  },
  two_factor_secret: {
    type: DataTypes.STRING,
    allowNull: true
  },
  two_factor_recovery_codes: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  last_totp_slice: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  login_email_notifications: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false
  },
  email_activity_notifications: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false,
    comment: 'Preferencia para recibir notificaciones de actividad por correo'
  },
  email_marketing_consent: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false,
    comment: 'Consentimiento expreso para recordatorios promocionales por correo'
  },
  email_coaching_consent: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false
  },
  push_consents: {
    type: DataTypes.JSON,
    allowNull: true
  },
  email_preferences_updated_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: 'Fecha de la última actualización de preferencias de correo'
  },

  // --- GAMIFICACIÓN ---
  xp: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  },
  level: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
    allowNull: false
  },
  streak: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  },
  last_activity_date: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  unlocked_badges: {
    type: DataTypes.TEXT,
    allowNull: true,
    defaultValue: '[]'
  },
  daily_gamification_state: {
    type: DataTypes.JSON,
    allowNull: true,
    defaultValue: {}
  },

  // --- Entrenador IA ---
  ai_requests_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  },
  last_ai_request_date: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },

  // --- SISTEMA DE ENTRENADOR Y ANAMNESIS ---
  force_password_reset: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false
  },
  trainer_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'ID del entrenador que gestiona a este usuario (si aplica)'
  },
  lead_trainer_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'ID del entrenador asignado temporalmente mientras es consulta/prospecto antes de pasar a trainee'
  },
  assignment_source: {
    type: DataTypes.STRING(32),
    allowNull: true,
    comment: "'auto_lead' | 'manual' | 'admin'"
  },
  accepts_auto_leads: {
    type: DataTypes.BOOLEAN,
    allowNull: true,
    defaultValue: null,
    comment: 'Null usa el valor por defecto del rol (true en trainer, false en admin); booleano explícito lo fuerza'
  },
  last_auto_lead_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: 'Última vez que este entrenador recibió un usuario por el selector automático'
  },
  anamnesis_data: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: 'Datos del cuestionario inicial del cliente'
  },
  trainer_notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Notas privadas del entrenador asignado (ocultas para el usuario)'
  },

  // --- SISTEMA DE REFERIDOS ---
  referred_by: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'ID del usuario que invitó a este usuario'
  },
  referral_code: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: true,
    comment: 'Código único para que este usuario invite a otros'
  }

}, {
  sequelize,
  modelName: 'User',
  tableName: 'users',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  hooks: {
    beforeCreate: (user) => {
      // Si no tiene código de referido, le generamos uno aleatorio de 8 caracteres
      if (!user.referral_code) {
        user.referral_code = crypto.randomBytes(4).toString('hex').toUpperCase();
      }
    },
    beforeSave: async (user, options) => {
      if (user.changed('password_hash') && user.password_hash) {
        const salt = await bcrypt.genSalt(10);
        user.password_hash = await bcrypt.hash(user.password_hash, salt);
      }
    }
  }
});

export default User;
