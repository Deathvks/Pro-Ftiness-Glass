/* backend/controllers/userController.js */
import { validationResult } from 'express-validator';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import models from '../models/index.js';
import { createNotification } from '../services/notificationService.js';
import { processUploadedFile } from '../services/uploadService.js';
import { deleteFile } from '../services/imageService.js';
import { addXp, syncUserStreak, WEIGHT_UPDATE_XP } from '../services/gamificationService.js';
import { getActiveXpBoostFromUser } from '../utils/xpBoost.js';
import { sanitizePlainText } from '../utils/sanitizer.js';
import { EMAIL_CONSENT_VERSION, updateEmailConsents } from '../services/emailConsentService.js';
import { getWeeklyTrainingTarget } from '../utils/weeklyTraining.js';
import { getCleanClientIp } from '../utils/ipGeo.js';
import { checkPwnedPassword, formatPwnedPasswordError } from '../utils/pwnedPasswords.js';
import { revokeUserSessions, notifySensitiveAccountAction } from '../services/loginAlertService.js';

const {
  User,
  XpLog,
  BodyWeightLog,
  sequelize,
  Routine,
  WorkoutLog,
  NutritionLog,
  WaterLog,
  FavoriteMeal,
  PersonalRecord,
  CreatinaLog,
  WorkoutLogDetail,
  WorkoutLogSet
} = models;

const calculateLevel = (xp) => Math.max(1, Math.floor((-350 + Math.sqrt(202500 + 200 * xp)) / 100));

const deleteAllUserFiles = async (userId, userInstance) => {
  const pathsToDelete = new Set();

  if (userInstance && userInstance.profile_image_url) {
    pathsToDelete.add(userInstance.profile_image_url);
  }

  const [nutritionLogs, favoriteMeals] = await Promise.all([
    NutritionLog.findAll({ 
      where: { user_id: userId }, 
      attributes: ['image_url'], 
      raw: true 
    }),
    FavoriteMeal.findAll({ 
      where: { user_id: userId }, 
      attributes: ['image_url'], 
      raw: true 
    })
  ]);

  nutritionLogs.forEach((log) => log.image_url && pathsToDelete.add(log.image_url));
  favoriteMeals.forEach((meal) => meal.image_url && pathsToDelete.add(meal.image_url));

  await Promise.all([...pathsToDelete].map(relativePath => deleteFile(relativePath)));
};

export const getMyProfile = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.userId, {
      attributes: { exclude: ['password_hash', 'two_factor_secret', 'trainer_notes'] },
    });

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const correctLevel = calculateLevel(user.xp || 0);
    if (user.level !== correctLevel) {
      await user.update({ level: correctLevel }, { hooks: false });
      user.level = correctLevel;
    }

    if (!user.referral_code) {
      const newCode = crypto.randomBytes(4).toString('hex').toUpperCase();
      await user.update({ referral_code: newCode }, { hooks: false });
      user.referral_code = newCode;
    }

    const referralCount = await User.count({ where: { referred_by: req.user.userId } });
    const userWithPass = await User.findByPk(req.user.userId, { attributes: ['password_hash'], raw: true });
    
    const userData = user.toJSON();
    userData.weeklyTrainingTarget = getWeeklyTrainingTarget(user.activity_level);
    userData.hasPassword = !!(userWithPass && userWithPass.password_hash);
    userData.referralCount = referralCount;
    userData.referral_code = user.referral_code;

    if (userData.last_activity_date) {
      const d = new Date(userData.last_activity_date);
      if (!isNaN(d.getTime())) {
        userData.last_activity_date = d.toISOString().split('T')[0];
      }
    }

    if (userData.gym_data && typeof userData.gym_data === 'string') {
      try {
        userData.gym_data = JSON.parse(userData.gym_data);
      } catch (e) {
        // mantener
      }
    }
    if (typeof userData.show_gym !== 'boolean') {
      userData.show_gym = true;
    }

    if (typeof userData.unlocked_badges === 'string') {
      try {
        userData.unlocked_badges = JSON.parse(userData.unlocked_badges);
      } catch (e) {
        userData.unlocked_badges = [];
      }
    } else if (!userData.unlocked_badges) {
      userData.unlocked_badges = [];
    }

    const hasChristmasBadge =
      Array.isArray(userData.unlocked_badges) &&
      userData.unlocked_badges.includes(CHRISTMAS_THEME_BADGE_ID);
    const existingBonus = XpLog
      ? await XpLog.findOne({
          where: { user_id: req.user.userId, reason: CHRISTMAS_CLAIM_XP_REASON },
          attributes: ['id'],
        })
      : null;
    userData.christmasXpBonusClaimed = Boolean(existingBonus);
    userData.christmasXpBonusPending = Boolean(hasChristmasBadge && !existingBonus);
    userData.christmasXpBonusAmount = CHRISTMAS_CLAIM_XP;
    userData.xpBoost = getActiveXpBoostFromUser(user);

    if (user.trainer_id) {
      const trainer = await User.findByPk(user.trainer_id, {
        attributes: ['id', 'name', 'username', 'profile_image_url'],
        raw: true,
      });
      userData.trainer = trainer || null;
    }

    res.json(userData);
  } catch (error) {
    next(error);
  }
};

export const exportMyData = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const format = req.query.format || 'json';

    const [user, bodyWeightLogs, nutritionLogs, personalRecords, workoutLogs] = await Promise.all([
      User.findByPk(userId, { attributes: { exclude: ['password_hash', 'two_factor_secret', 'trainer_notes'] } }),
      BodyWeightLog.findAll({ where: { user_id: userId }, order: [['log_date', 'DESC']], raw: true }),
      NutritionLog.findAll({ where: { user_id: userId }, order: [['log_date', 'DESC']], raw: true }),
      PersonalRecord.findAll({ where: { user_id: userId }, raw: true }),
      WorkoutLog.findAll({
        where: { user_id: userId },
        include: [
          { model: Routine, as: 'routine', attributes: ['name'] },
          {
            model: WorkoutLogDetail,
            as: 'WorkoutLogDetails',
            include: [{ model: WorkoutLogSet, as: 'WorkoutLogSets' }]
          }
        ],
        order: [['workout_date', 'DESC']]
      })
    ]);

    if (format === 'json') {
      const data = {
        profile: user,
        bodyWeight: bodyWeightLogs,
        nutrition: nutritionLogs,
        personalRecords: personalRecords,
        workouts: workoutLogs
      };

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="pro-fitness-data-${userId}.json"`);
      return res.send(JSON.stringify(data, null, 2));

    } else if (format === 'csv') {
      let csv = 'Date,Routine,Exercise,Set,Weight(kg),Reps,RPE,Type\n';

      workoutLogs.forEach(log => {
        const dateObj = new Date(log.workout_date);
        const date = !isNaN(dateObj) ? dateObj.toISOString().split('T')[0] : 'N/A';
        const routineName = log.routine ? log.routine.name : 'N/A';

        if (log.WorkoutLogDetails) {
          log.WorkoutLogDetails.forEach(detail => {
            const exerciseName = detail.exercise_name || 'Unknown Exercise';

            if (detail.WorkoutLogSets) {
              detail.WorkoutLogSets.forEach((set, index) => {
                const safeRoutine = routineName.replace(/"/g, '""');
                const safeExercise = exerciseName.replace(/"/g, '""');
                csv += `"${date}","${safeRoutine}","${safeExercise}",${index + 1},${set.weight_kg || 0},${set.reps || 0},${set.rpe || ''},"${set.type || 'normal'}"\n`;
              });
            }
          });
        }
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="workouts-${userId}.csv"`);
      return res.send(csv);

    } else {
      return res.status(400).json({ error: 'Formato no soportado. Use json o csv.' });
    }

  } catch (error) {
    next(error);
  }
};

export const updateGamificationStats = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const {
      xp, level, streak,
      lastActivityDate, last_activity_date,
      unlockedBadges, unlocked_badges,
      reason
    } = req.body;

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

    if (reason === 'Login Diario') {
      const todayStr = new Date().toISOString().split('T')[0];
      const xpResult = await addXp(userId, 25, 'Login Diario', { userInstance: user });
      await syncUserStreak(user);

      await user.reload({ attributes: ['xp', 'level', 'streak', 'last_activity_date', 'unlocked_badges'] });

      let currentBadges = [];
      try {
        currentBadges = typeof user.unlocked_badges === 'string'
          ? JSON.parse(user.unlocked_badges)
          : user.unlocked_badges || [];
      } catch (e) { currentBadges = []; }

      let returnDate = user.last_activity_date;
      if (returnDate) returnDate = new Date(returnDate).toISOString().split('T')[0];

      const activeXpBoost = getActiveXpBoostFromUser(user);

      return res.json({
        message: xpResult.xpAdded > 0 ? 'Login diario procesado (+XP)' : 'Login diario ya registrado hoy',
        success: true,
        xpAdded: xpResult.xpAdded || 0,
        xpBoost: activeXpBoost,
        data: {
          xp: user.xp,
          level: user.level,
          streak: user.streak,
          last_activity_date: returnDate,
          unlocked_badges: currentBadges,
          xpAdded: xpResult.xpAdded || 0,
          xpBoost: activeXpBoost
        },
        ignored: xpResult.xpAdded === 0
      });
    }

    const updates = {};
    const oldXp = user.xp;
    const oldLevel = user.level;

    if (xp !== undefined) updates.xp = xp;
    if (level !== undefined) updates.level = level;
    if (streak !== undefined) updates.streak = streak;

    const finalDate = req.body.last_activity_date !== undefined
      ? req.body.last_activity_date
      : (last_activity_date !== undefined ? last_activity_date : lastActivityDate);

    if (finalDate !== undefined) updates.last_activity_date = finalDate;

    const finalBadges = unlocked_badges !== undefined ? unlocked_badges : unlockedBadges;
    if (finalBadges !== undefined) {
      updates.unlocked_badges = Array.isArray(finalBadges) ? JSON.stringify(finalBadges) : finalBadges;
    }

    if (xp !== undefined && xp > oldXp) {
      const diff = xp - oldXp;
      if (diff > 0) {
        createNotification(userId, {
          type: 'info',
          title: `+${diff} XP`,
          message: `Has ganado ${diff} XP. Motivo: ${reason || 'Progreso'}`
        });
      }
    }

    if (level !== undefined && level > oldLevel) {
      createNotification(userId, {
        type: 'success',
        title: '¡Subida de Nivel!',
        message: `¡Felicidades! Has alcanzado el Nivel ${level}.`
      });
    }

    await user.update(updates);

    let returnDate = updates.last_activity_date || user.last_activity_date;
    if (returnDate) returnDate = new Date(returnDate).toISOString().split('T')[0];

    let returnBadges = updates.unlocked_badges || user.unlocked_badges;
    if (typeof returnBadges === 'string') {
      try { returnBadges = JSON.parse(returnBadges); } catch (e) { returnBadges = []; }
    }

    res.json({
      message: 'Progreso guardado',
      success: true,
      data: {
        xp: updates.xp !== undefined ? updates.xp : user.xp,
        level: updates.level !== undefined ? updates.level : user.level,
        streak: updates.streak !== undefined ? updates.streak : user.streak,
        last_activity_date: returnDate,
        unlocked_badges: returnBadges
      }
    });
  } catch (error) {
    next(error);
  }
};

export const updateMyProfile = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const t = await sequelize.transaction();
  try {
    const { userId } = req.user;
    const {
      gender, age, height, activityLevel, goal, weight, login_email_notifications,
      email_activity_notifications, email_marketing_consent, email_coaching_consent, emailConsentVersion,
      is_public_profile, show_level_xp, show_badges, show_gym, gym_data, timezone,
      training_reminder_hour
    } = req.body;

    if ((email_marketing_consent === true || email_coaching_consent === true) &&
        emailConsentVersion !== EMAIL_CONSENT_VERSION) {
      await t.rollback();
      return res.status(409).json({ error: 'Actualiza la aplicación para consultar el consentimiento vigente.' });
    }

    const user = await User.findByPk(userId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!user) {
      await t.rollback();
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const updateData = {
      gender, age, height, activity_level: activityLevel, goal: goal ? sanitizePlainText(goal) : goal,
      login_email_notifications
    };

    if (typeof email_activity_notifications === 'boolean') {
      updateData.email_activity_notifications = email_activity_notifications;
      updateData.email_preferences_updated_at = new Date();
    }

    if (timezone) updateData.timezone = timezone;
    if (training_reminder_hour === null) {
      updateData.training_reminder_hour = null;
    } else if (training_reminder_hour !== undefined) {
      const parsedHour = Number(training_reminder_hour);
      if (Number.isInteger(parsedHour) && parsedHour >= 0 && parsedHour <= 23) {
        updateData.training_reminder_hour = parsedHour;
      }
    }
    if (typeof is_public_profile !== 'undefined') updateData.is_public_profile = is_public_profile;
    if (typeof show_level_xp !== 'undefined') updateData.show_level_xp = show_level_xp;
    if (typeof show_badges !== 'undefined') updateData.show_badges = show_badges;
    if (typeof show_gym !== 'undefined') updateData.show_gym = show_gym;
    if (typeof gym_data !== 'undefined') {
      if (typeof gym_data === 'object' && gym_data !== null) {
        const cleanedGym = {};
        for (const [k, v] of Object.entries(gym_data)) {
          cleanedGym[k] = typeof v === 'string' ? sanitizePlainText(v) : v;
        }
        updateData.gym_data = JSON.stringify(cleanedGym);
      } else {
        updateData.gym_data = gym_data === null ? null : sanitizePlainText(String(gym_data));
      }
    }

    await user.update(updateData, { transaction: t });
    await updateEmailConsents(user, { email_marketing_consent, email_coaching_consent }, 'settings', t);

    let weightUpdated = false;
    if (weight) {
      const weightValue = parseFloat(weight);
      if (weightValue > 0) {
        await BodyWeightLog.create(
          { user_id: userId, weight_kg: weightValue, log_date: new Date() },
          { transaction: t }
        );
        weightUpdated = true;
      }
    }

    await t.commit();

    if (weightUpdated) {
      addXp(userId, WEIGHT_UPDATE_XP, 'Peso registrado (Perfil)').catch(console.error);
    }

    let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
    if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
    const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';

    if (weight || goal || activityLevel) {
      createNotification(userId, {
        type: 'info',
        title: 'Perfil físico actualizado',
        message: 'Has actualizado tus datos físicos y objetivos.',
        data: { ip, userAgent, date: new Date() }
      });
    }

    const updatedUser = await User.findByPk(userId, { attributes: { exclude: ['password_hash', 'two_factor_secret', 'trainer_notes'] } });
    const userWithPass = await User.findByPk(userId, { attributes: ['password_hash'], raw: true });
    const userData = updatedUser.toJSON();
    userData.hasPassword = !!(userWithPass && userWithPass.password_hash);
    userData.referral_code = updatedUser.referral_code;

    if (userData.unlocked_badges && typeof userData.unlocked_badges === 'string') {
      try { userData.unlocked_badges = JSON.parse(userData.unlocked_badges); } catch (e) { userData.unlocked_badges = []; }
    }

    res.json(userData);
  } catch (error) {
    await t.rollback();
    next(error);
  }
};

export const updateMyAccount = async (req, res, next) => {
  let newImagePath = null;

  try {
    const { userId } = req.user;
    const { name, username, email, currentPassword, newPassword } = req.body;

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

    if (req.file) {
      try {
        const processed = await processUploadedFile(req.file);
        newImagePath = processed.url;
      } catch (uploadError) {
        return res.status(400).json({ error: 'Error procesando imagen: ' + uploadError.message });
      }
    } else if (req.processedImagePath) {
      newImagePath = req.processedImagePath;
    }

    const oldImageUrl = user.profile_image_url;
    const fieldsToUpdate = {};
    const changes = [];

    if (newImagePath) {
      fieldsToUpdate.profile_image_url = newImagePath;
      changes.push('foto de perfil');
    }

    if (newPassword) {
      if (user.password_hash) {
        if (!currentPassword) {
          if (newImagePath) await deleteFile(newImagePath);
          return res.status(400).json({ error: 'La contraseña actual es requerida.' });
        }
        const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
        if (!isMatch) {
          if (newImagePath) await deleteFile(newImagePath);
          return res.status(403).json({ error: 'La contraseña actual es incorrecta.' });
        }
      }
      const pwnedCheck = await checkPwnedPassword(newPassword);
      if (pwnedCheck.compromised) {
        if (newImagePath) await deleteFile(newImagePath);
        return res.status(400).json({
          error: formatPwnedPasswordError(pwnedCheck.count),
          code: 'PASSWORD_COMPROMISED',
        });
      }
      fieldsToUpdate.password_hash = newPassword;
      changes.push('contraseña');
    }

    if (name !== undefined && name !== user.name) {
      fieldsToUpdate.name = sanitizePlainText(name);
      changes.push('nombre');
    }
    if (username !== undefined && username !== user.username) {
      fieldsToUpdate.username = sanitizePlainText(username).replace(/[^a-zA-Z0-9_.-]/g, '');
      changes.push(`usuario`);
    }
    const oldEmail = user.email;
    if (email !== undefined && email !== user.email) {
      fieldsToUpdate.email = email;
      changes.push('email');
    }

    if (Object.keys(fieldsToUpdate).length > 0) {
      await user.update(fieldsToUpdate);

      if (fieldsToUpdate.email !== undefined && (user.email_marketing_consent || user.email_coaching_consent)) {
        await updateEmailConsents(
          user,
          { email_marketing_consent: false, email_coaching_consent: false },
          'profile_email_change'
        );
      }

      if (fieldsToUpdate.email !== undefined) {
        void notifySensitiveAccountAction({
          user,
          eventType: 'EMAIL_CHANGED',
          title: 'Correo electrónico modificado',
          summary: `Se ha cambiado el correo electrónico de tu cuenta de ${oldEmail} a ${fieldsToUpdate.email}.`,
          details: `Email cambiado de ${oldEmail} a ${fieldsToUpdate.email}.`,
          req,
          emailTarget: oldEmail,
          createInAppNotification: false,
        });
      }
      
      if (newImagePath && oldImageUrl) {
        await deleteFile(oldImageUrl);
      }

      let revokedOtherSessions = 0;
      if (fieldsToUpdate.password_hash) {
        revokedOtherSessions = await revokeUserSessions({
          userId,
          excludeSessionId: req.userSessionId || null,
          reason: 'profile_password_change',
        });
        void notifySensitiveAccountAction({
          user,
          eventType: 'PASSWORD_CHANGED',
          title: 'Contraseña modificada',
          summary: revokedOtherSessions > 0
            ? `La contraseña de tu cuenta se ha cambiado desde tu perfil y se han cerrado ${revokedOtherSessions} sesiones en otros dispositivos.`
            : 'La contraseña de tu cuenta se ha cambiado desde tu perfil.',
          details: `Contraseña cambiada desde perfil. Otras sesiones cerradas: ${revokedOtherSessions}.`,
          req,
        });
      }

      const ip = getCleanClientIp(req) || 'IP desconocida';
      const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';

      if (changes.length > 0) {
        const extraMsg = revokedOtherSessions > 0
          ? ` Se cerraron ${revokedOtherSessions} sesiones en otros dispositivos por seguridad.`
          : '';
        createNotification(userId, {
          type: fieldsToUpdate.password_hash ? 'security' : 'info',
          title: fieldsToUpdate.password_hash ? 'Contraseña actualizada' : 'Cuenta actualizada',
          message: `Datos actualizados: ${changes.join(', ')}.${extraMsg}`,
          data: { ip, userAgent, date: new Date(), revokedOtherSessions },
          pushPurpose: fieldsToUpdate.password_hash ? 'service' : undefined,
        });
      }
      if (fieldsToUpdate.password_hash) {
        req._revokedOtherSessions = revokedOtherSessions;
      }
    }

    await user.reload();
    const { password_hash, two_factor_secret, trainer_notes: _hiddenNotes, ...userWithoutPassword } = user.get({ plain: true });
    userWithoutPassword.hasPassword = !!user.password_hash;
    userWithoutPassword.referral_code = user.referral_code;

    if (userWithoutPassword.unlocked_badges && typeof userWithoutPassword.unlocked_badges === 'string') {
      try { userWithoutPassword.unlocked_badges = JSON.parse(userWithoutPassword.unlocked_badges); } catch (e) { userWithoutPassword.unlocked_badges = []; }
    }

    if (typeof req._revokedOtherSessions === 'number') {
      userWithoutPassword.revokedOtherSessions = req._revokedOtherSessions;
    }

    res.json(userWithoutPassword);

  } catch (error) {
    if (newImagePath) await deleteFile(newImagePath);

    if (error.name === 'SequelizeUniqueConstraintError') {
      if (error.fields && error.fields.email) return res.status(409).json({ error: 'El email ya está en uso.' });
      if (error.fields && error.fields.username) return res.status(409).json({ error: 'El nombre de usuario ya está en uso.' });
    }
    next(error);
  }
};

export const clearMyData = async (req, res, next) => {
  const { userId } = req.user;
  const { password } = req.body;

  const t = await sequelize.transaction();
  try {
    const user = await User.findByPk(userId);
    if (!user) {
      await t.rollback();
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    if (user.password_hash) {
      if (!password) {
        await t.rollback();
        return res.status(400).json({ error: 'La contraseña es requerida.' });
      }
      const isMatch = await bcrypt.compare(password, user.password_hash);
      if (!isMatch) {
        await t.rollback();
        return res.status(403).json({ error: 'La contraseña actual es incorrecta.' });
      }
    }

    await deleteAllUserFiles(userId, user);

    const deleteOpts = { where: { user_id: userId }, transaction: t };
    await Promise.all([
      Routine.destroy(deleteOpts),
      WorkoutLog.destroy(deleteOpts),
      BodyWeightLog.destroy(deleteOpts),
      NutritionLog.destroy(deleteOpts),
      WaterLog.destroy(deleteOpts),
      FavoriteMeal.destroy(deleteOpts),
      PersonalRecord.destroy(deleteOpts),
      CreatinaLog.destroy(deleteOpts)
    ]);

    await user.update(
      {
        profile_image_url: null,
        gender: null, age: null, height: null, activity_level: null,
        goal: null, xp: 0, level: 1, streak: 0, unlocked_badges: '[]', daily_gamification_state: {}
      },
      { transaction: t }
    );

    await t.commit();

    let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
    if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
    const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';

    createNotification(userId, {
      type: 'warning',
      title: 'Datos eliminados',
      message: 'Has eliminado todos tus datos de progreso.',
      data: { ip, userAgent, date: new Date() }
    });

    res.status(200).json({
      message: 'Todos tus datos de progreso han sido eliminados. Tu cuenta se mantiene.',
    });
  } catch (error) {
    await t.rollback();
    next(error);
  }
};

export const deleteMyAccount = async (req, res, next) => {
  const { userId } = req.user;
  const { password } = req.body;

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

    if (user.password_hash) {
      if (!password) return res.status(400).json({ error: 'La contraseña es requerida.' });
      const isMatch = await bcrypt.compare(password, user.password_hash);
      if (!isMatch) return res.status(403).json({ error: 'La contraseña incorrecta.' });
    }

    await deleteAllUserFiles(userId, user);
    await user.destroy();

    res.status(200).json({
      message: 'Tu cuenta y todos tus datos han sido eliminados permanentemente.',
    });
  } catch (error) {
    next(error);
  }
};

const CHRISTMAS_THEME_BADGE_ID = 'theme_christmas_2026';
const CHRISTMAS_CLAIM_XP = 250;
const CHRISTMAS_CLAIM_XP_REASON = 'Regalo Edición Navidad 2026';
// Ventana promocional gratuita hasta fin del 6 de enero de 2027 (hora peninsular/UTC)
const CHRISTMAS_PROMO_DEADLINE = new Date('2027-01-07T04:59:59.999Z');

const parseUserBadges = (raw) => {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) || [];
    } catch {
      return [];
    }
  }
  return Array.isArray(raw) ? [...raw] : [];
};

const grantChristmasXpBonusIfEligible = async (user) => {
  if (!XpLog) {
    return { xpAdded: 0, xp: user.xp, level: user.level, leveledUp: false };
  }
  const existingBonus = await XpLog.findOne({
    where: { user_id: user.id, reason: CHRISTMAS_CLAIM_XP_REASON },
    attributes: ['id'],
  });
  if (existingBonus) {
    return { xpAdded: 0, xp: user.xp, level: user.level, leveledUp: false };
  }
  const xpResult = await addXp(user.id, CHRISTMAS_CLAIM_XP, CHRISTMAS_CLAIM_XP_REASON, {
    userInstance: user,
  });
  if (!xpResult?.success) {
    return { xpAdded: 0, xp: user.xp, level: user.level, leveledUp: false, xpBoost: getActiveXpBoostFromUser(user) };
  }
  return {
    xpAdded: xpResult.xpAdded || CHRISTMAS_CLAIM_XP,
    xp: xpResult.xp ?? user.xp,
    level: xpResult.level ?? user.level,
    leveledUp: Boolean(xpResult.leveledUp),
    xpBoost: xpResult.xpBoost ?? getActiveXpBoostFromUser(user),
  };
};

export const claimChristmasTheme = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const currentBadges = parseUserBadges(user.unlocked_badges);

    if (currentBadges.includes(CHRISTMAS_THEME_BADGE_ID)) {
      const xpInfo = await grantChristmasXpBonusIfEligible(user);
      return res.json({
        claimed: true,
        alreadyClaimed: true,
        unlocked_badges: currentBadges,
        xpAdded: xpInfo.xpAdded,
        xp: xpInfo.xp,
        level: xpInfo.level,
        leveledUp: xpInfo.leveledUp,
        message: 'El Tema Navidad 2026 ya está desbloqueado en tu cuenta.',
      });
    }

    const referralCount = await User.count({ where: { referred_by: userId } });
    const now = new Date();
    const isWithinPromoWindow = now.getTime() <= CHRISTMAS_PROMO_DEADLINE.getTime();
    const hasReferralUnlock = referralCount >= 1;
    const isAdmin = user.role === 'admin';

    if (!isWithinPromoWindow && !hasReferralUnlock && !isAdmin) {
      return res.status(403).json({
        error: 'El plazo gratuito de Navidad 2026 finalizó. Invita a 1 amigo para desbloquearlo al instante.',
      });
    }

    const updatedBadges = [...currentBadges, CHRISTMAS_THEME_BADGE_ID];
    await user.update({ unlocked_badges: JSON.stringify(updatedBadges) });

    const xpInfo = await grantChristmasXpBonusIfEligible(user);

    return res.json({
      claimed: true,
      alreadyClaimed: false,
      unlocked_badges: updatedBadges,
      xpAdded: xpInfo.xpAdded,
      xp: xpInfo.xp,
      level: xpInfo.level,
      leveledUp: xpInfo.leveledUp,
      xpBoost: xpInfo.xpBoost ?? null,
      message: '¡Tema Navidad 2026 y +250 XP desbloqueados para siempre!',
    });
  } catch (error) {
    next(error);
  }
};

export const claimChristmasXpBonus = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const currentBadges = parseUserBadges(user.unlocked_badges);
    const referralCount = await User.count({ where: { referred_by: userId } });
    const isWithinPromoWindow = Date.now() <= CHRISTMAS_PROMO_DEADLINE.getTime();
    const isEligible =
      currentBadges.includes(CHRISTMAS_THEME_BADGE_ID) ||
      user.role === 'admin' ||
      referralCount >= 1 ||
      isWithinPromoWindow;

    if (!isEligible) {
      return res.status(403).json({
        error: 'Debes tener desbloqueada la Edición Navidad 2026 para reclamar este regalo de XP.',
      });
    }

    let updatedBadges = currentBadges;
    if (!updatedBadges.includes(CHRISTMAS_THEME_BADGE_ID)) {
      updatedBadges = [...updatedBadges, CHRISTMAS_THEME_BADGE_ID];
      await user.update({ unlocked_badges: JSON.stringify(updatedBadges) });
    }

    const xpInfo = await grantChristmasXpBonusIfEligible(user);

    return res.json({
      claimed: true,
      alreadyClaimed: xpInfo.xpAdded === 0,
      unlocked_badges: updatedBadges,
      xpAdded: xpInfo.xpAdded,
      xp: xpInfo.xp,
      level: xpInfo.level,
      leveledUp: xpInfo.leveledUp,
      xpBoost: xpInfo.xpBoost ?? null,
      message: xpInfo.xpAdded > 0
        ? `¡Has recibido +${xpInfo.xpAdded} XP por tu Edición Navidad 2026!`
        : 'Tu regalo de XP de Navidad 2026 ya estaba acreditado en tu cuenta.',
    });
  } catch (error) {
    next(error);
  }
};

const userController = {
  getMyProfile,
  updateMyProfile,
  updateMyAccount,
  clearMyData,
  deleteMyAccount,
  updateGamificationStats,
  claimChristmasTheme,
  claimChristmasXpBonus,
  exportMyData
};

export default userController;
