/* backend/controllers/adminController.js */
import { Op } from 'sequelize';
import { Resolver } from 'node:dns/promises';
import db from '../models/index.js';
import { io } from '../server.js';
import { createNotification, hasFirebasePush } from '../services/notificationService.js';
import os from 'os';
import fs from 'node:fs';
import { processUploadedFile } from '../services/uploadService.js';
import { deleteFile } from '../services/imageService.js';
import { canSendOptionalEmail, getEmailTemplatePreviews, getOptionalEmailEligibility, sendDomainMailboxTest, sendEmailPreferenceTest } from '../services/emailService.js';
import { isDomainSmtpConfigured } from '../config/mailContacts.js';
import { hasPushConsent, PUSH_PURPOSES } from '../config/pushConsent.js';
import { isSupportedPushEndpoint } from '../services/pushService.js';
import {
  getRetentionRescueOverview,
  runRetentionRescueBatch,
} from '../services/retentionRescueService.js';
import { getRetentionCohortsOverview } from '../services/retentionCohortsService.js';
import { buildTrainerClientsWithAdherence } from './trainerController.js';
import { buildAutoLeadQueueState, recordLeadAssignmentEvent } from '../services/leadRouterService.js';
import { emitToAdmins, emitToAdminsThrottled, getLiveWorkoutsSnapshot } from '../services/socketBus.js';
import { calculate1RM, selectBestSetFor1RM } from '../utils/workoutValidation.js';

const getSessionSecondsEstimate = (session) => {
  const tracked = Number(session?.active_seconds || 0);
  if (tracked > 0) return tracked;
  const createdMs = Date.parse(session?.created_at || '');
  const lastActiveMs = Date.parse(session?.last_active || '');
  if (!createdMs || !lastActiveMs || lastActiveMs <= createdMs) return 0;
  const spanSec = Math.round((lastActiveMs - createdMs) / 1000);
  if (spanSec <= 4 * 3600) return Math.min(2400, spanSec);
  return 600;
};

const toMadridDateKey = (value) => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
};

const getMadridWeekStartKey = (value) => {
  const dateKey = toMadridDateKey(value);
  if (!dateKey) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utc.getUTCDay();
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utc.setUTCDate(utc.getUTCDate() + offsetToMonday);
  return utc.toISOString().slice(0, 10);
};

const User = db.User;
const SystemSettings = db.SystemSettings;
const CHRISTMAS_THEME_BADGE_ID = 'theme_christmas_2026';
const CHRISTMAS_MISSION_BADGE_ID = 'event_christmas_2026';

const AI_CHALLENGE_META = {
  ai_ask_query: { label: 'Consultas al Entrenador IA', kind: 'coach_query' },
  ai_create_routine: { label: 'Rutinas creadas con IA', kind: 'routine_generate' },
  ai_explain_exercise: { label: 'Explicaciones de ejercicios con IA', kind: 'exercise_explain' },
};

const STARTER_ROUTINE_NAMES = new Set([
  'día 1: circuito metabólico a',
  'día 2: circuito metabólico b',
  'día 3: full body burn',
  'día 1: empuje (push)',
  'día 2: tracción (pull)',
  'día 3: pierna (legs)',
  'día 1: torso pesado',
  'día 2: pierna pesada',
  'día 3: full body hipertrofia',
  'día 1: full body a',
  'día 2: movilidad y core',
  'día 3: full body b',
]);

const TEMPLATE_ROUTINE_NAMES = new Set([
  'full body (mancuernas)',
  'torso (upper body)',
  'pierna (lower body)',
  'push (empuje)',
  'pull (tracción)',
]);

const classifyRoutineOrigin = (routine, aiRoutineNames = new Set()) => {
  const folder = String(routine?.folder || '').trim().toLowerCase();
  const name = String(routine?.name || '').trim().toLowerCase();
  const desc = String(routine?.description || '').trim().toLowerCase();

  if (
    folder === 'ia' ||
    /generad[ao]\s+por\s+ia|rutina\s+ia/.test(desc) ||
    /^rutina\s+ia\b/.test(name) ||
    aiRoutineNames.has(name)
  ) {
    return 'ai';
  }

  if (
    folder === 'plan inicial' ||
    STARTER_ROUTINE_NAMES.has(name) ||
    name.startsWith('plan base:') ||
    desc.includes('rutina inicial')
  ) {
    return 'starter';
  }

  if (routine?.is_trainer_template) {
    return 'trainer';
  }

  if (TEMPLATE_ROUTINE_NAMES.has(name)) {
    return 'template';
  }

  return 'manual';
};

const parseUserBadges = (raw) => {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
};

// Obtener configuración del sistema
export const getAllUsers = async (req, res, next) => {
  try {
    const [
      users,
      referralCounts,
      sessionDevices,
      routineCounts,
      workoutCounts,
      nutritionCounts,
      pushCounts,
      aiLogCounts,
      aiChallengeCounts,
      aiRoutineCounts,
    ] = await Promise.all([
      User.findAll({
        attributes: [
          'id',
          'name',
          'email',
          'role',
          'is_verified',
          'username',
          'profile_image_url',
          'lastSeen',
          'level',
          'xp',
          'goal',
          'height',
          'age',
          'google_id',
          'discord_id',
          'x_id',
          'github_id',
          'spotify_id',
          'facebook_id',
          'email_activity_notifications',
          'email_marketing_consent',
          'email_coaching_consent',
          'push_consents',
          'ai_requests_count',
          'last_ai_request_date',
          'unlocked_badges',
          ['created_at', 'createdAt'],
        ],
        order: [['created_at', 'DESC']],
        raw: true,
      }),
      db.sequelize
        .query(
          'SELECT referred_by AS user_id, COUNT(*) AS cnt FROM users WHERE referred_by IS NOT NULL GROUP BY referred_by',
          { type: db.sequelize.QueryTypes.SELECT }
        )
        .catch(() => []),
      db.sequelize
        .query(
          'SELECT user_id, device_type, app_version, app_channel, app_os, last_active, created_at, active_seconds FROM user_sessions ORDER BY last_active DESC',
          { type: db.sequelize.QueryTypes.SELECT }
        )
        .catch(() =>
          db.sequelize
            .query(
              'SELECT user_id, device_type, app_version, app_channel, app_os, last_active, created_at FROM user_sessions ORDER BY last_active DESC',
              { type: db.sequelize.QueryTypes.SELECT }
            )
            .catch(() =>
              db.sequelize
                .query('SELECT user_id, device_type, last_active, created_at FROM user_sessions ORDER BY last_active DESC', {
                  type: db.sequelize.QueryTypes.SELECT,
                })
                .catch(() => [])
            )
        ),
      db.sequelize
        .query('SELECT user_id, COUNT(*) AS cnt FROM routines GROUP BY user_id', {
          type: db.sequelize.QueryTypes.SELECT,
        })
        .catch(() => []),
      db.sequelize
        .query('SELECT user_id, COUNT(*) AS cnt, COALESCE(SUM(LEAST(GREATEST(COALESCE(duration_seconds, 0), 0), 10800)), 0) AS total_sec FROM workout_logs GROUP BY user_id', {
          type: db.sequelize.QueryTypes.SELECT,
        })
        .catch(() => []),
      db.sequelize
        .query('SELECT user_id, COUNT(*) AS cnt FROM nutrition_logs GROUP BY user_id', {
          type: db.sequelize.QueryTypes.SELECT,
        })
        .catch(() => []),
      db.sequelize
        .query('SELECT user_id, COUNT(*) AS cnt FROM push_subscriptions GROUP BY user_id', {
          type: db.sequelize.QueryTypes.SELECT,
        })
        .catch(() => []),
      db.sequelize
        .query('SELECT user_id, COUNT(*) AS cnt, MAX(created_at) AS last_at FROM ai_activity_logs GROUP BY user_id', {
          type: db.sequelize.QueryTypes.SELECT,
        })
        .catch(() => []),
      db.sequelize
        .query(
          "SELECT userId AS user_id, COALESCE(SUM(progress), 0) AS hits, MAX(updated_at) AS last_at FROM user_challenges WHERE challengeId IN ('ai_ask_query', 'ai_create_routine', 'ai_explain_exercise') GROUP BY userId",
          { type: db.sequelize.QueryTypes.SELECT }
        )
        .catch(() => []),
      db.sequelize
        .query(
          "SELECT user_id, COUNT(*) AS cnt FROM routines WHERE LOWER(TRIM(COALESCE(folder, ''))) = 'ia' OR LOWER(COALESCE(description, '')) LIKE '%generada por ia%' GROUP BY user_id",
          { type: db.sequelize.QueryTypes.SELECT }
        )
        .catch(() => []),
    ]);

    const refMap = new Map(referralCounts.map(r => [Number(r.user_id), parseInt(r.cnt, 10) || 0]));
    const inferChannel = (channel, version) => {
      if (channel === 'beta' || channel === 'stable') return channel;
      if (typeof version === 'string' && /(?:^|[-.])(beta|alpha|rc)(?:[.-]|\d|$)/i.test(version)) return 'beta';
      return version ? 'stable' : null;
    };

    const devMap = new Map();
    const versionMap = new Map();
    const sessionStatsMap = new Map();
    for (const s of sessionDevices) {
      const uid = Number(s.user_id);
      if (!devMap.has(uid) && s.device_type) devMap.set(uid, s.device_type);

      const sStat = sessionStatsMap.get(uid) || { count: 0, seconds: 0 };
      sStat.count += 1;
      sStat.seconds += getSessionSecondsEstimate(s);
      sessionStatsMap.set(uid, sStat);

      const channel = inferChannel(s.app_channel, s.app_version);
      if (!versionMap.has(uid)) {
        versionMap.set(uid, {
          latest_app_version: s.app_version || null,
          latest_app_channel: channel,
          latest_app_os: s.app_os || null,
          beta_version: channel === 'beta' ? (s.app_version || null) : null,
          is_beta: channel === 'beta',
          app_versions: [],
          _seen: new Set(),
        });
      }
      const meta = versionMap.get(uid);
      if (!meta.latest_app_version && s.app_version) {
        meta.latest_app_version = s.app_version;
        meta.latest_app_channel = channel;
        meta.latest_app_os = s.app_os || meta.latest_app_os;
      }
      if (channel === 'beta') {
        meta.is_beta = true;
        if (!meta.beta_version && s.app_version) meta.beta_version = s.app_version;
      }
      if (s.app_version) {
        const key = `${s.app_version}|${s.device_type || ''}|${s.app_os || ''}`;
        if (!meta._seen.has(key) && meta.app_versions.length < 5) {
          meta._seen.add(key);
          meta.app_versions.push({
            version: s.app_version,
            channel,
            os: s.app_os || null,
            device_type: s.device_type || null,
            last_active: s.last_active || null,
          });
        }
      }
    }
    const rMap = new Map(routineCounts.map(r => [Number(r.user_id), parseInt(r.cnt, 10) || 0]));
    const wMap = new Map(workoutCounts.map(w => [Number(w.user_id), { cnt: parseInt(w.cnt, 10) || 0, sec: parseInt(w.total_sec, 10) || 0 }]));
    const nMap = new Map(nutritionCounts.map(n => [Number(n.user_id), parseInt(n.cnt, 10) || 0]));
    const pMap = new Map(pushCounts.map(p => [Number(p.user_id), parseInt(p.cnt, 10) || 0]));
    const aiLogMap = new Map(aiLogCounts.map(a => [Number(a.user_id), { cnt: parseInt(a.cnt, 10) || 0, lastAt: a.last_at || null }]));
    const aiChalMap = new Map(aiChallengeCounts.map(a => [Number(a.user_id), { hits: parseInt(a.hits, 10) || 0, lastAt: a.last_at || null }]));
    const aiRotMap = new Map(aiRoutineCounts.map(a => [Number(a.user_id), parseInt(a.cnt, 10) || 0]));

    const [trainingEmailStatuses, coachingEmailStatuses] = await Promise.all([
      getOptionalEmailEligibility(users, 'training'),
      getOptionalEmailEligibility(users, 'coaching'),
    ]);
    const liveWorkoutsMap = new Map(
      getLiveWorkoutsSnapshot().users.map((entry) => [Number(entry.userId), entry])
    );

    const enrichedUsers = users.map(u => {
      const uid = Number(u.id);
      const liveEntry = liveWorkoutsMap.get(uid) || null;
      const { unlocked_badges: rawUnlockedBadges, ...userFields } = u;
      const parsedBadges = parseUserBadges(rawUnlockedBadges);
      const referralCount = refMap.get(uid) || 0;
      const hasChristmasBadge = parsedBadges.includes(CHRISTMAS_THEME_BADGE_ID);
      const hasChristmasTheme = Boolean(hasChristmasBadge || u.role === 'admin' || referralCount >= 1);
      const hasChristmasMission = parsedBadges.includes(CHRISTMAS_MISSION_BADGE_ID);
      let parsedPush = u.push_consents;
      if (typeof parsedPush === 'string') {
        try { parsedPush = JSON.parse(parsedPush); } catch { parsedPush = null; }
      }
      const hasVoluntaryPush = PUSH_PURPOSES.some(p => hasPushConsent(parsedPush, p));
      const hasTrainingEmail = Boolean(trainingEmailStatuses.get(uid)?.allowed);
      const hasCoachingEmail = Boolean(coachingEmailStatuses.get(uid)?.allowed);
      const hasVoluntaryEmail = hasTrainingEmail || hasCoachingEmail;
      const hasEmailActivity = Boolean(u.email_activity_notifications);
      const pushSubCount = pMap.get(uid) || 0;
      const versionMeta = versionMap.get(uid);
      const aiLogEntry = aiLogMap.get(uid);
      const aiChalEntry = aiChalMap.get(uid);
      const aiRoutineCount = aiRotMap.get(uid) || 0;
      const aiLogCount = aiLogEntry?.cnt || 0;
      const aiChallengeHits = aiChalEntry?.hits || 0;
      const aiRequestsToday = Number(u.ai_requests_count || 0);
      const aiCount = Math.max(aiLogCount, aiChallengeHits, aiRoutineCount, aiRequestsToday);
      const aiLastAt = aiLogEntry?.lastAt || aiChalEntry?.lastAt || u.last_ai_request_date || null;

      const sStats = sessionStatsMap.get(uid) || { count: 0, seconds: 0 };
      const wStats = wMap.get(uid) || { cnt: 0, sec: 0 };
      const sessionMinutes = Math.round(sStats.seconds / 60);
      const workoutMinutes = Math.round(wStats.sec / 60);

      return {
        ...userFields,
        push_consents: parsedPush || null,
        referralCount,
        hasChristmasBadge,
        hasChristmasTheme,
        hasChristmasMission,
        latest_device: devMap.get(uid) || null,
        latest_app_version: versionMeta?.latest_app_version || null,
        latest_app_channel: versionMeta?.latest_app_channel || null,
        latest_app_os: versionMeta?.latest_app_os || null,
        beta_version: versionMeta?.beta_version || null,
        is_beta: Boolean(versionMeta?.is_beta),
        app_versions: versionMeta?.app_versions || [],
        sessionCount: sStats.count,
        sessionMinutes,
        workoutMinutes,
        appMinutes: sessionMinutes + workoutMinutes,
        isTrainingNow: Boolean(liveEntry),
        activeWorkoutName: liveEntry?.routineName || null,
        routineCount: rMap.get(uid) || 0,
        workoutCount: wStats.cnt,
        nutritionCount: nMap.get(uid) || 0,
        aiCount,
        aiLogCount,
        aiChallengeHits,
        aiRoutineCount,
        aiRequestsToday,
        aiLastAt,
        pushSubCount,
        hasVoluntaryPush,
        hasTrainingEmail,
        hasCoachingEmail,
        hasVoluntaryEmail,
        hasEmailActivity,
        onlyMandatoryNotifications: !hasVoluntaryPush && !hasVoluntaryEmail,
      };
    });

    res.json(enrichedUsers);
  } catch (error) {
    next(error);
  }
};

// Crear un nuevo usuario
export const createUser = async (req, res, next) => {
  let { username, name, email, password, role, is_verified } = req.body;

  // Compatibilidad: si envían name pero no username, usamos name
  if (!username && name) username = name;

  try {
    // Validamos duplicados solo si tenemos datos para comparar
    const checks = [];
    if (email) checks.push({ email });
    if (username) checks.push({ username });

    if (checks.length > 0) {
      const existingUser = await User.findOne({
        where: { [Op.or]: checks }
      });

      if (existingUser) {
        if (email && existingUser.email === email) return res.status(409).json({ message: 'El correo electrónico ya está en uso.' });
        if (username && existingUser.username === username) return res.status(409).json({ message: 'El nombre de usuario ya está en uso.' });
      }
    }

    const newUser = await User.create({
      username,
      name: username, // Mantenemos name y username sincronizados
      email,
      password_hash: password,
      role: role || 'user',
      is_verified: is_verified || false,
    });

    // Sequelize puebla automáticamente los campos virtuales/mapeados tras crear
    emitToAdminsThrottled('admin_users_updated', { userId: newUser.id, reason: 'created' }, 1000);
    res.status(201).json({
      id: newUser.id,
      username: newUser.username,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      is_verified: newUser.is_verified,
      profile_image_url: newUser.profile_image_url,
      lastSeen: newUser.lastSeen,
      createdAt: newUser.createdAt || newUser.getDataValue('created_at')
    });
  } catch (error) {
    console.error('ERROR MYSQL EXACTO (createUser):', error.parent ? error.parent.sqlMessage : error.message);
    next(error);
  }
};

// Actualizar un usuario
export const updateUser = async (req, res, next) => {
  const { userId } = req.params;
  let { username, name, email, role, is_verified, password, level } = req.body;

  // Compatibilidad: si envían name pero no username, usamos name
  if (!username && name) username = name;

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ message: 'Usuario no encontrado' });

    // Construcción dinámica de validación de duplicados
    const checks = [];
    if (email) checks.push({ email });
    if (username) checks.push({ username });

    if (checks.length > 0) {
      const existingUser = await User.findOne({
        where: {
          [Op.or]: checks,
          id: { [Op.ne]: userId } // Excluir al propio usuario
        }
      });

      if (existingUser) {
        if (email && existingUser.email === email) return res.status(409).json({ message: 'El email ya está en uso.' });
        if (username && existingUser.username === username) return res.status(409).json({ message: 'El usuario ya está en uso.' });
      }
    }

    const updateData = {};
    if (username) {
      updateData.username = username;
      updateData.name = username;
    }
    if (email) updateData.email = email;
    if (role) updateData.role = role;

    // Verificamos explícitamente undefined porque es un booleano
    if (typeof is_verified !== 'undefined') updateData.is_verified = is_verified;

    if (password) updateData.password_hash = password;

    if (level !== undefined && !isNaN(parseInt(level))) {
      const newLevel = Math.max(1, parseInt(level));
      updateData.level = newLevel;
      // Fórmula de XP: 50 * level^2 + 350 * level - 400 (Nivel 1 = 0 XP)
      updateData.xp = newLevel <= 1 ? 0 : 50 * Math.pow(newLevel, 2) + 350 * newLevel - 400;
    }

    await user.update(updateData);

    emitToAdminsThrottled('admin_users_updated', { userId: user.id, reason: 'updated' }, 1000);
    res.json({
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      role: user.role,
      is_verified: user.is_verified,
      level: user.level,
      xp: user.xp,
      profile_image_url: user.profile_image_url,
      lastSeen: user.lastSeen,
      createdAt: user.createdAt || user.getDataValue('created_at')
    });
  } catch (error) {
    next(error);
  }
};

// Eliminar un usuario
export const deleteUser = async (req, res, next) => {
  const { userId } = req.params;
  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ message: 'Usuario no encontrado' });

    // Si el usuario tenía clientes asignados, desvincularlos
    await User.update({ trainer_id: null }, { where: { trainer_id: userId } });

    await user.destroy();
    emitToAdminsThrottled('admin_users_updated', { userId: Number(userId), reason: 'deleted' }, 1000);
    res.status(200).json({ message: 'Usuario eliminado correctamente' });
  } catch (error) {
    next(error);
  }
};

// Actualizar o eliminar la foto de perfil de un entrenador (restringido a entrenadores)
export const updateTrainerProfileImage = async (req, res, next) => {
  const { userId } = req.params;
  try {
    const user = await User.findByPk(userId);
    if (!user) {
      if (req.file) {
        try {
          await deleteFile(req.file.path);
        } catch (e) {
          // ignorar
        }
      }
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // Restriccion estricta: UNICAMENTE para usuarios con rol de entrenador
    if (user.role !== 'trainer' && user.role !== 'entrenador') {
      if (req.file) {
        try {
          await deleteFile(req.file.path);
        } catch (e) {
          // ignorar
        }
      }
      return res.status(403).json({ error: 'Solo se puede asignar o modificar la foto de perfil a entrenadores.' });
    }

    let newImagePath = null;
    if (req.file) {
      try {
        const processed = await processUploadedFile(req.file);
        newImagePath = processed.url;
      } catch (uploadError) {
        return res.status(400).json({ error: 'Error procesando la imagen: ' + uploadError.message });
      }
    } else if (req.body.removeImage === 'true' || req.body.removeImage === true || req.method === 'DELETE') {
      newImagePath = null;
    } else {
      return res.status(400).json({ error: 'No se envio ninguna imagen.' });
    }

    const oldImageUrl = user.profile_image_url;
    await user.update({ profile_image_url: newImagePath });
    emitToAdminsThrottled('admin_users_updated', { userId: user.id, reason: 'avatar' }, 1000);

    if (oldImageUrl && oldImageUrl !== newImagePath) {
      try {
        await deleteFile(oldImageUrl);
      } catch (e) {
        console.warn('Error al eliminar imagen anterior del entrenador:', e.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: newImagePath ? 'Foto de perfil del entrenador actualizada correctamente' : 'Foto de perfil eliminada',
      profile_image_url: newImagePath,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        email: user.email,
        role: user.role,
        profile_image_url: newImagePath
      }
    });
  } catch (error) {
    if (req.file) {
      try {
        await deleteFile(req.file.path);
      } catch (e) {
        // ignorar
      }
    }
    next(error);
  }
};

// Obtener un ajuste del sistema por su clave
export const getSetting = async (req, res, next) => {
  const { key } = req.params;
  try {
    const setting = await SystemSettings.findByPk(key);
    if (!setting) {
      return res.status(200).json({ value: null });
    }
    res.status(200).json({ value: setting.value });
  } catch (error) {
    next(error);
  }
};

// Actualizar un ajuste del sistema
export const updateSetting = async (req, res, next) => {
  const { key } = req.params;
  const { value } = req.body;
  try {
    const [setting, created] = await SystemSettings.upsert({
      key,
      value
    });
    res.status(200).json({ key, value });
  } catch (error) {
    next(error);
  }
};

const emailTestLabels = { training: 'entrenamiento', activity: 'actividad', coaching: 'asesoría' };
const notificationReviewChecks = ['registration', 'recovery', 'twoFactor', 'inboxes', 'emailOptOut', 'browser', 'android', 'donDominio', 'firebase', 'activityBasis', 'emailRetention'];

export const getNotificationTestStatus = async (req, res, next) => {
  const resolver = new Resolver({ timeout: 2000, tries: 1 });
  const domain = 'profitnessglass.es';
  const checkDns = async (query, matches) => {
    try { return matches(await query); }
    catch (error) { return ['ENODATA', 'ENOTFOUND'].includes(error.code) ? false : null; }
  };
  try {
    const [mx, spf, dkim, dmarc] = await Promise.all([
      checkDns(resolver.resolveMx(domain), rows => rows.some(row => row.exchange.toLowerCase().replace(/\.$/, '') === 'mx01.dondominio.com')),
      checkDns(resolver.resolveTxt(domain), rows => rows.some(row => /^v=spf1\s.*include:spf\.dondominio\.com(?:\s|$)/i.test(row.join('')))),
      checkDns(resolver.resolveTxt(`dddk._domainkey.${domain}`), rows => rows.some(row => /^v=DKIM1;.*\bp=[^;\s]+/i.test(row.join('')))),
      checkDns(resolver.resolveTxt(`_dmarc.${domain}`), rows => rows.some(row => /^v=DMARC1;/i.test(row.join(''))))
    ]);
    return res.set('Cache-Control', 'no-store').json({
      mx, spf, dkim, dmarc,
      smtp: isDomainSmtpConfigured,
      frontendUrl: process.env.FRONTEND_URL?.replace(/\/+$/, '') === 'https://profitnessglass.es',
      webPush: !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT),
      androidPush: hasFirebasePush()
    });
  } catch (error) {
    next(error);
  }
};

export const getNotificationReview = async (req, res, next) => {
  try {
    const keys = notificationReviewChecks.map(check => `notification_review_${check}`);
    const rows = await SystemSettings.findAll({ where: { key: { [Op.in]: keys } } });
    return res.set('Cache-Control', 'no-store').json(Object.fromEntries(rows.filter(row => row.value).map(row => [
      row.key.replace('notification_review_', ''), JSON.parse(row.value)
    ])));
  } catch (error) {
    next(error);
  }
};

export const updateNotificationReview = async (req, res, next) => {
  const { check, reviewed } = req.body ?? {};
  if (!notificationReviewChecks.includes(check) || typeof reviewed !== 'boolean') {
    return res.status(400).json({ error: 'Comprobación no válida.' });
  }
  try {
    const entry = reviewed ? { reviewedAt: new Date().toISOString(), reviewerId: req.user.userId } : null;
    await SystemSettings.upsert({ key: `notification_review_${check}`, value: entry ? JSON.stringify(entry) : null });
    return res.json({ check, entry });
  } catch (error) {
    next(error);
  }
};

const getEmailTestAccount = userId => User.findOne({
  where: { id: userId, role: 'admin' },
  attributes: ['id', 'email', 'is_verified', 'email_activity_notifications', 'email_marketing_consent', 'email_coaching_consent']
});

export const getEmailUnsubscribeTestStatus = async (req, res, next) => {
  try {
    const user = await getEmailTestAccount(req.user.userId);
    if (!user) return res.status(403).json({ error: 'Se requiere una cuenta de administrador activa.' });

    const verified = Boolean(user.is_verified && user.email && !/@(?:x-auth\.local|profitnessglass\.internal)$/i.test(user.email));
    const [training, activity, coaching] = await Promise.all(
      ['training', 'activity', 'coaching'].map(category => canSendOptionalEmail(user, category))
    );
    return res.set('Cache-Control', 'no-store').json({
      email: user.email,
      verified,
      training, activity, coaching
    });
  } catch (error) {
    next(error);
  }
};

export const sendEmailUnsubscribeTest = async (req, res, next) => {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'La solicitud debe enviarse desde el panel de administración.' });
  }

  const { category = 'training', checkOnly = false } = req.body ?? {};
  if (typeof category !== 'string' || !Object.hasOwn(emailTestLabels, category) || typeof checkOnly !== 'boolean') {
    return res.status(400).json({ error: 'Categoría o modo de prueba de correo no válidos.' });
  }
  try {
    const user = await getEmailTestAccount(req.user.userId);
    if (!user) return res.status(403).json({ error: 'Se requiere una cuenta de administrador activa.' });
    if (!user.is_verified || !user.email || /@(?:x-auth\.local|profitnessglass\.internal)$/i.test(user.email)) {
      return res.status(409).json({ error: 'Necesitas una dirección de correo verificada en tu cuenta.' });
    }

    if (checkOnly === true) {
      return res.json({ email: user.email, checkedOnly: true, skipped: !(await canSendOptionalEmail(user, category)) });
    }

    const result = await sendEmailPreferenceTest({ userId: user.id, email: user.email, category, label: emailTestLabels[category] });
    if (result?.skipped) {
      return res.json({ email: user.email, skipped: true });
    }
    if (!result?.accepted?.length) {
      return res.status(502).json({ error: 'El servidor de correo no confirmó la aceptación del mensaje.' });
    }

    return res.json({ email: user.email });
  } catch (error) {
    next(error);
  }
};

export const getPushTestDevices = async (req, res, next) => {
  try {
    const user = await getEmailTestAccount(req.user.userId);
    if (!user) return res.sendStatus(403);
    const devices = await db.PushSubscription.findAll({
      where: { user_id: user.id },
      attributes: ['id', 'endpoint', 'updated_at'],
      order: [['updated_at', 'DESC']],
    });
    return res.set('Cache-Control', 'private, no-store').json(devices
      .filter(device => isSupportedPushEndpoint(device.endpoint))
      .map(device => ({
        id: device.id,
        type: device.endpoint.startsWith('fcm://') ? 'android' : 'web',
        updatedAt: device.updated_at,
      })));
  } catch (error) {
    next(error);
  }
};

export const sendPushDeviceTest = async (req, res, next) => {
  const { endpoint, subscriptionId, purpose = 'service' } = req.body ?? {};
  const validDevice = subscriptionId === undefined
    ? isSupportedPushEndpoint(endpoint)
    : Number.isSafeInteger(subscriptionId) && subscriptionId > 0;
  if (!req.is('application/json') || !validDevice || !['service', ...PUSH_PURPOSES].includes(purpose)) {
    return res.status(400).json({ error: 'Dispositivo o categoría de prueba no válidos.' });
  }
  try {
    const user = await getEmailTestAccount(req.user.userId);
    if (!user) return res.sendStatus(403);
    const device = await db.PushSubscription.findOne({
      where: { user_id: user.id, ...(subscriptionId === undefined ? { endpoint } : { id: subscriptionId }) },
      attributes: ['endpoint'],
    });
    if (!device || !isSupportedPushEndpoint(device.endpoint)) return res.json({ inAppSaved: false, pushStatus: 'no_subscription' });

    const result = await createNotification(user.id, {
      type: 'notification_test',
      title: 'Prueba de notificaciones push',
      message: 'Prueba solicitada desde el panel de administración para este dispositivo.',
      pushPurpose: purpose
    }, { endpoint: device.endpoint });
    return res.json(result);
  } catch (error) {
    next(error);
  }
};

export const sendEmailMailboxTest = async (req, res, next) => {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'La solicitud debe enviarse desde el panel de administración.' });
  }
  if (!isDomainSmtpConfigured) {
    return res.status(409).json({ error: 'Configura el SMTP de notificaciones@profitnessglass.es en el backend antes de enviar la prueba.' });
  }

  try {
    return res.json({ results: await sendDomainMailboxTest() });
  } catch (error) {
    next(error);
  }
};

export const getEmailLogs = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 50, range = 30 } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = {};
    if (status && status !== 'all') whereClause.status = status;
    
    if (range) {
      const date = new Date();
      date.setDate(date.getDate() - parseInt(range, 10));
      whereClause.sent_at = { [Op.gte]: date };
    }

    const { count, rows } = await db.EmailDeliveryLog.findAndCountAll({
      where: whereClause,
      order: [['sent_at', 'DESC']],
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10)
    });

    res.json({
      total: count,
      page: parseInt(page, 10),
      totalPages: Math.ceil(count / limit),
      logs: rows
    });
  } catch (error) {
    next(error);
  }
};

export const getEmailStats = async (req, res, next) => {
  try {
    const { range = 30 } = req.query;
    const date = new Date();
    date.setDate(date.getDate() - parseInt(range, 10));
    const whereClause = { sent_at: { [Op.gte]: date } };

    const total = await db.EmailDeliveryLog.count({ where: whereClause });
    const success = await db.EmailDeliveryLog.count({ where: { ...whereClause, status: 'sent' } });
    const failed = await db.EmailDeliveryLog.count({ where: { ...whereClause, status: 'failed' } });

    res.json({
      total,
      success,
      failed,
      successRate: total > 0 ? Math.round((success / total) * 100) : 0
    });
  } catch (error) {
    next(error);
  }
};

export const getEmailPreviews = async (req, res, next) => {
  try {
    const user = req.user?.userId
      ? await User.findByPk(req.user.userId, { attributes: ['username', 'name', 'email'] })
      : null;
    const templates = getEmailTemplatePreviews({
      userName: user?.name || user?.username || 'Atleta Pro',
      email: user?.email || undefined
    });
    res.json({ templates });
  } catch (error) {
    next(error);
  }
};

export const getPushLogs = async (req, res, next) => {
  try {
    const { status, type, page = 1, limit = 20, range = 30, search = '' } = req.query;
    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (parsedPage - 1) * parsedLimit;

    const baseWhere = {};
    if (type && type !== 'all') baseWhere.type = type;
    if (req.query.title) baseWhere.title = req.query.title;

    if (range) {
      const days = Math.max(1, parseInt(range, 10) || 30);
      const date = new Date();
      date.setDate(date.getDate() - days);
      baseWhere.created_at = { [Op.gte]: date };
    }

    const trimmedSearch = String(search || '').trim();
    if (trimmedSearch) {
      const likePattern = `%${trimmedSearch}%`;
      baseWhere[Op.or] = [
        { title: { [Op.like]: likePattern } },
        { body: { [Op.like]: likePattern } },
        { error_message: { [Op.like]: likePattern } },
        { '$User.username$': { [Op.like]: likePattern } },
        { '$User.email$': { [Op.like]: likePattern } },
      ];
    }

    const whereClause = { ...baseWhere };
    if (status && status !== 'all') whereClause.status = status;

    const userInclude = [{ model: db.User, attributes: ['username', 'name', 'email'], required: false }];
    const countOpts = trimmedSearch ? { include: userInclude, distinct: true } : {};

    const [logs, totalSuccess, totalError] = await Promise.all([
      db.PushDeliveryLog.findAndCountAll({
        where: whereClause,
        include: userInclude,
        order: [['created_at', 'DESC']],
        limit: parsedLimit,
        offset,
        subQuery: false
      }),
      db.PushDeliveryLog.count({
        where: { ...baseWhere, status: 'success' },
        ...countOpts
      }),
      db.PushDeliveryLog.count({
        where: { ...baseWhere, status: 'error' },
        ...countOpts
      })
    ]);

    res.json({
      logs: logs.rows,
      total: logs.count,
      totalSuccess,
      totalError,
      totalPages: Math.max(1, Math.ceil(logs.count / parsedLimit)),
      currentPage: parsedPage
    });
  } catch (error) {
    next(error);
  }
};

// Enviar notificación manual
export const sendCustomPush = async (req, res, next) => {
  try {
    const { title, message, url, target_user_id } = req.body;

    if (!title || !message) {
      return res.status(400).json({ error: 'Título y mensaje son requeridos.' });
    }

    if (target_user_id === 'ALL') {
      const users = await db.User.findAll({ attributes: ['id'] });
      // Responder inmediatamente para no bloquear
      res.json({ message: `Publicando el aviso para ${users.length} usuarios. El push se enviará a quienes hayan activado las novedades.` });
      
      for (const user of users) {
        await createNotification(user.id, { type: 'info', title, message, data: url ? { url } : null, pushPurpose: 'news' });
      }
    } else {
      await createNotification(target_user_id, { type: 'info', title, message, data: url ? { url } : null, pushPurpose: 'news' });
      res.json({ message: 'Aviso publicado. El push requiere que el usuario haya activado las novedades.' });
    }
  } catch (error) {
    next(error);
  }
};

// Obtener tareas cron (mock estático para info)
export const getCronJobs = async (req, res, next) => {
  try {
    const cronJobs = [
      {
        id: 1,
        name: 'Nutrición (Recordatorio Macros)',
        schedule: '20:00 (Hora Local)',
        frequency: 'Cada Día',
        pushTitle: '¡No olvides tus metas!',
        description: 'Verifica si el usuario ha cumplido sus macros. Si no, envía recordatorio.',
        status: 'active'
      },
      {
        id: 2,
        name: 'Creatina (Recordatorio Diario)',
        schedule: '10:00 (Hora Local)',
        frequency: 'Cada Día',
        pushTitle: '💊 Tu creatina',
        description: 'Recuerda a los usuarios tomar creatina si aún no la han registrado hoy.',
        status: 'active'
      },
      {
        id: 3,
        name: 'Entrenamiento (Recordatorio)',
        schedule: 'Hora personalizada (10:00 por defecto)',
        frequency: 'Cada Día',
        pushTitle: '¡Es hora de moverse!',
        description: 'Recuerda entrenar en la hora elegida por cada usuario si aún no ha registrado sesión hoy.',
        status: 'active'
      },
      {
        id: 4,
        name: 'Pesaje Mensual',
        schedule: 'Día 1 de cada mes a las 09:00',
        frequency: 'Una vez al mes',
        pushTitle: 'Registro de Progreso Mensual',
        description: 'Recuerda a los usuarios registrar su peso si han pasado más de 30 días.',
        status: 'active'
      },
      {
        id: 5,
        name: 'Streak Wars (Racha en peligro)',
        schedule: '20:00 (Hora Local)',
        frequency: 'Cada Día',
        pushTitle: '🔥 ¡Racha en peligro!',
        description: 'Avisa a los amigos si un usuario está a punto de perder su racha de entrenamiento.',
        status: 'active'
      }
    ];

    const enrichedCronJobs = await Promise.all(cronJobs.map(async (job) => {
      const lastLog = await db.PushDeliveryLog.findOne({
        where: { title: job.pushTitle },
        order: [['created_at', 'DESC']]
      });
      return {
        ...job,
        lastRunAt: lastLog ? lastLog.created_at : null,
        lastRunStatus: lastLog ? lastLog.status : null
      };
    }));

    res.json(enrichedCronJobs);
  } catch (error) {
    next(error);
  }
};

// Testear cuántos usuarios recibirían una tarea cron (ignorando la restricción de hora/día)
export const testCronJob = async (req, res, next) => {
  try {
    const { id } = req.params;
    let simulateCount = 0;
    let message = "";

    const allUsers = await db.User.findAll({ attributes: ['id', 'timezone', 'streak', 'last_activity_date'] });
    
    const getLocalTime = (timezone) => {
      try {
        const tz = timezone || 'Europe/Madrid';
        const date = new Date().toLocaleDateString('sv-SE', { timeZone: tz });
        return { date };
      } catch (e) {
        return { date: new Date().toISOString().split('T')[0] };
      }
    };

    if (id === '1') {
      // Nutrición: ¿Quiénes no han llegado al 80% de macros hoy?
      for (const user of allUsers) {
        const { date } = getLocalTime(user.timezone);
        const goal = await db.NutritionGoal.findOne({ where: { user_id: user.id } });
        if (!goal) continue;
        const totalIntake = await db.NutritionLog.sum('calories', { where: { user_id: user.id, log_date: date } }) || 0;
        if (totalIntake < (goal.calories_target * 0.8)) simulateCount++;
      }
      message = `Test: IGNORANDO LA HORA.\nHay ${simulateCount} usuario(s) que NO han llegado al 80% de sus macros hoy. Recibirían la alerta cuando sean sus 20:00.`;
    
    } else if (id === '2') {
      // Creatina: ¿Quiénes toman creatina y no la han registrado hoy?
      const creatineUsers = await db.CreatinaLog.findAll({ attributes: ['user_id'], group: ['user_id'] });
      const creatineUserIds = creatineUsers.map(u => u.user_id);
      
      const targetUsers = allUsers.filter(u => creatineUserIds.includes(u.id));
      for (const user of targetUsers) {
        const { date } = getLocalTime(user.timezone);
        const logged = await db.CreatinaLog.findOne({ where: { user_id: user.id, log_date: date } });
        if (!logged) simulateCount++;
      }
      message = `Test: IGNORANDO LA HORA.\nHay ${simulateCount} usuario(s) que toman creatina y NO la han registrado hoy. Recibirían el push a las 10:00.`;
    
    } else if (id === '3') {
      // Entrenamiento: ¿Quiénes no han entrenado hoy?
      for (const user of allUsers) {
        const { date } = getLocalTime(user.timezone);
        const workoutLog = await db.WorkoutLog.findOne({ where: { user_id: user.id, date } });
        if (!workoutLog) simulateCount++; 
      }
      message = `Test: IGNORANDO LA HORA.\nHay ${simulateCount} usuario(s) en total que NO han entrenado hoy. Recibirían la motivación a las 10:00.`;
    
    } else if (id === '4') {
      // Pesaje Mensual: ¿A quiénes hace >30 días que no se pesan?
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      for (const user of allUsers) {
        const lastLog = await db.BodyWeightLog.findOne({ where: { user_id: user.id }, order: [['log_date', 'DESC']] });
        if (!lastLog || new Date(lastLog.log_date) < thirtyDaysAgo) simulateCount++;
      }
      message = `Test: IGNORANDO EL DÍA 1.\nHay ${simulateCount} usuario(s) que NO han registrado su peso en los últimos 30 días. Serán avisados el día 1 del mes.`;
    
    } else if (id === '5') {
      // Streak Wars: ¿Quién está en peligro de perder la racha (hoy no ha entrenado)?
      const targetUsers = allUsers.filter(user => {
        if (!user.streak || !user.last_activity_date) return false;
        const { date } = getLocalTime(user.timezone);
        const lastActiveDate = new Date(user.last_activity_date).toISOString().split('T')[0];
        return lastActiveDate < date; // Su última actividad fue ayer o antes, y hoy no ha entrenado.
      });
      for (const dangerUser of targetUsers) {
        simulateCount++;
      }
      message = `Test: IGNORANDO LA HORA.\nHay ${simulateCount} usuario(s) con racha activa que aún no han entrenado hoy (racha en peligro).`;      } else {
        message = "Esta tarea no tiene test implementado o es un mantenimiento automático interno.";
      }

    res.json({ success: true, message });
  } catch (error) {
    next(error);
  }
};

export const resetMilestoneBadges = async (req, res, next) => {
    try {
        await db.sequelize.query("UPDATE Users SET unlocked_badges = '[]' WHERE unlocked_badges IS NOT NULL");
        res.json({ success: true, message: 'Animaciones de nivel reseteadas para todos los usuarios.' });
    } catch (error) {
        next(error);
    }
};

// Liberador manual de memoria RAM
export const freeMemory = async (req, res, next) => {
  try {
    const memoryBefore = process.memoryUsage();
    if (global.gc) {
      global.gc();
      const memoryAfter = process.memoryUsage();
      const freed = (memoryBefore.heapUsed - memoryAfter.heapUsed) / 1024 / 1024;
      
      const totalSysMem = os.totalmem();
      const freeSysMem = os.freemem();

      return res.json({ 
        success: true, 
        message: `Memoria liberada exitosamente. Se liberaron ${freed.toFixed(2)} MB.`,
        beforeMB: (memoryBefore.heapUsed / 1024 / 1024).toFixed(2),
        afterMB: (memoryAfter.heapUsed / 1024 / 1024).toFixed(2),
        stats: {
          ram: {
            rss: Math.round(memoryAfter.rss / 1024 / 1024),
            heapTotal: Math.round(memoryAfter.heapTotal / 1024 / 1024),
            heapUsed: Math.round(memoryAfter.heapUsed / 1024 / 1024),
          },
          system: {
            total: Math.round(totalSysMem / 1024 / 1024),
            free: Math.round(freeSysMem / 1024 / 1024),
          }
        }
      });
    } else {
      return res.status(400).json({ success: false, message: 'El recolector de basura (GC) no está expuesto en Node.js.' });
    }
  } catch (error) {
    next(error);
  }
};

export const getSystemStats = async (req, res, next) => {
  try {
    const memUsage = process.memoryUsage();
    const totalSysMem = os.totalmem();
    const freeSysMem = os.freemem();

    return res.json({
      success: true,
      stats: {
        ram: {
          rss: Math.round(memUsage.rss / 1024 / 1024),
          heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
          heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
        },
        system: {
          total: Math.round(totalSysMem / 1024 / 1024),
          free: Math.round(freeSysMem / 1024 / 1024),
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// Monitor integral de recursos del servidor (CPU, RAM, Swap, Disco, Uptime, MySQL, PM2)
export const getServerResources = async (req, res, next) => {
  try {
    const cpus = os.cpus();
    const loadAvg = os.loadavg();

    // Muestreo rápido de uso de CPU (100ms)
    const getCpuTimes = () => {
      let idle = 0;
      let total = 0;
      for (const cpu of os.cpus()) {
        for (const [type, time] of Object.entries(cpu.times)) {
          total += time;
          if (type === 'idle') idle += time;
        }
      }
      return { idle, total };
    };

    const first = getCpuTimes();
    await new Promise((resolve) => setTimeout(resolve, 100));
    const second = getCpuTimes();
    const idleDiff = second.idle - first.idle;
    const totalDiff = second.total - first.total;
    const cpuUsagePercent = totalDiff > 0
      ? Math.min(100, Math.max(0, Math.round((1 - idleDiff / totalDiff) * 100)))
      : 0;

    // Memoria RAM y Swap
    let memTotal = os.totalmem();
    let memFree = os.freemem();
    let memAvailable = memFree;
    let swapTotal = 0;
    let swapFree = 0;

    try {
      if (fs.existsSync('/proc/meminfo')) {
        const meminfo = fs.readFileSync('/proc/meminfo', 'utf8');
        const getVal = (key) => {
          const m = meminfo.match(new RegExp(`^${key}:\\s+(\\d+)`, 'm'));
          return m ? parseInt(m[1], 10) * 1024 : 0;
        };
        memTotal = getVal('MemTotal') || memTotal;
        memFree = getVal('MemFree') || memFree;
        memAvailable = getVal('MemAvailable') || memFree;
        swapTotal = getVal('SwapTotal');
        swapFree = getVal('SwapFree');
      }
    } catch (_) {}

    const memUsed = Math.max(0, memTotal - memAvailable);
    const memPercent = memTotal > 0 ? Math.round((memUsed / memTotal) * 100) : 0;
    const swapUsed = Math.max(0, swapTotal - swapFree);
    const swapPercent = swapTotal > 0 ? Math.round((swapUsed / swapTotal) * 100) : 0;

    // Disco NVMe
    let diskTotal = 0;
    let diskFree = 0;
    let diskUsed = 0;
    let diskPercent = 0;
    try {
      if (typeof fs.statfsSync === 'function') {
        const stat = fs.statfsSync('/');
        diskTotal = stat.bsize * stat.blocks;
        diskFree = stat.bsize * stat.bavail;
        diskUsed = Math.max(0, diskTotal - diskFree);
        diskPercent = diskTotal > 0 ? Math.round((diskUsed / diskTotal) * 100) : 0;
      }
    } catch (_) {}

    // Proceso Node
    const procMem = process.memoryUsage();

    // Estado y latencia de MySQL
    let dbStatus = 'online';
    let dbLatencyMs = 0;
    try {
      const dbStart = Date.now();
      await db.sequelize.authenticate();
      dbLatencyMs = Date.now() - dbStart;
    } catch (_) {
      dbStatus = 'error';
      dbLatencyMs = -1;
    }

    return res.json({
      success: true,
      timestamp: Date.now(),
      server: {
        hostname: os.hostname(),
        platform: os.platform(),
        release: os.release(),
        arch: os.arch(),
        uptimeSeconds: Math.round(os.uptime()),
        loadAvg: loadAvg.map((l) => parseFloat(l.toFixed(2))),
        cpu: {
          model: cpus[0]?.model || 'vCPU',
          cores: cpus.length,
          usagePercent: cpuUsagePercent,
        },
        ram: {
          totalMB: Math.round(memTotal / 1024 / 1024),
          usedMB: Math.round(memUsed / 1024 / 1024),
          freeMB: Math.round(memAvailable / 1024 / 1024),
          usagePercent: memPercent,
        },
        swap: {
          totalMB: Math.round(swapTotal / 1024 / 1024),
          usedMB: Math.round(swapUsed / 1024 / 1024),
          freeMB: Math.round(swapFree / 1024 / 1024),
          usagePercent: swapPercent,
        },
        disk: {
          totalGB: (diskTotal / (1024 ** 3)).toFixed(1),
          usedGB: (diskUsed / (1024 ** 3)).toFixed(1),
          freeGB: (diskFree / (1024 ** 3)).toFixed(1),
          usagePercent: diskPercent,
        },
      },
      process: {
        pid: process.pid,
        uptimeSeconds: Math.round(process.uptime()),
        nodeVersion: process.version,
        heapUsedMB: Math.round(procMem.heapUsed / 1024 / 1024),
        heapTotalMB: Math.round(procMem.heapTotal / 1024 / 1024),
        rssMB: Math.round(procMem.rss / 1024 / 1024),
        gcAvailable: typeof global.gc === 'function',
      },
      database: {
        dialect: 'mysql',
        status: dbStatus,
        latencyMs: dbLatencyMs,
        name: db.sequelize?.config?.database || 'pro_fitness_glass',
      },
    });
  } catch (error) {
    next(error);
  }
};



export const getUploadLogs = async (req, res, next) => {
  try {
    const logs = await db.UploadLog.findAll({
      order: [['createdAt', 'DESC']],
      limit: 100
    });
    res.status(200).json(logs);
  } catch (error) {
    console.error('Error fetching upload logs:', error);
    next(error);
  }
};




// --- RETENCIÓN TEMPRANA Y RESCATE +72H ---
export const getRetentionCohorts = async (req, res, next) => {
  try {
    const data = await getRetentionCohortsOverview();
    res.json(data);
  } catch (error) {
    console.error('Error en getRetentionCohorts:', error);
    next(error);
  }
};

export const getRetentionRescueDashboard = async (req, res, next) => {
  try {
    const data = await getRetentionRescueOverview();
    res.json(data);
  } catch (error) {
    console.error('Error en getRetentionRescueDashboard:', error);
    next(error);
  }
};

export const triggerRetentionRescue = async (req, res, next) => {
  try {
    const { userId, limit = 15, onlyEarlyCohort = false } = req.body || {};
    const batchResult = await runRetentionRescueBatch({
      isManual: true,
      specificUserId: userId || null,
      limit: Math.min(50, Math.max(1, parseInt(limit, 10) || 15)),
      onlyEarlyCohort: Boolean(onlyEarlyCohort),
    });
    const updatedOverview = await getRetentionRescueOverview();
    emitToAdminsThrottled('admin_retention_updated', { processedCount: batchResult.processedCount }, 1000);
    res.json({
      success: true,
      processedCount: batchResult.processedCount,
      remainingEligibleCount: batchResult.remainingEligibleCount,
      emailSentCount: batchResult.emailSentCount,
      emailSkippedCount: batchResult.emailSkippedCount,
      emailErrorCount: batchResult.emailErrorCount,
      pushSentCount: batchResult.pushSentCount,
      overview: updatedOverview,
    });
  } catch (error) {
    console.error('Error en triggerRetentionRescue:', error);
    next(error);
  }
};

// --- GESTIÓN MULTI-ENTRENADOR (ADMIN) ---
export const getAdminTrainers = async (req, res, next) => {
  try {
    const clientAssignedRows = await User.findAll({
      where: { trainer_id: { [Op.ne]: null } },
      attributes: ['trainer_id'],
      group: ['trainer_id'],
      raw: true,
    });
    const activeTrainerIdsFromClients = clientAssignedRows.map(r => r.trainer_id).filter(Boolean);

    const trainers = await User.findAll({
      where: {
        [Op.or]: [
          { role: { [Op.in]: ['trainer', 'admin'] } },
          ...(activeTrainerIdsFromClients.length > 0 ? [{ id: { [Op.in]: activeTrainerIdsFromClients } }] : []),
        ],
      },
      attributes: ['id', 'name', 'username', 'email', 'role', 'profile_image_url', 'lastSeen', 'created_at'],
      order: [['role', 'DESC'], ['name', 'ASC']],
      raw: true,
    });

    const enriched = await Promise.all(
      trainers.map(async (trainer) => {
        const [clients, routinesCount] = await Promise.all([
          buildTrainerClientsWithAdherence(trainer.id),
          db.Routine.count({ where: { user_id: trainer.id, is_trainer_template: true } }),
        ]);
        const activeClients = clients.filter(c => c.isActive);
        return {
          ...trainer,
          totalClientsCount: clients.length,
          activeClientsCount: activeClients.length,
          alertsCount: activeClients.filter(c => (c.alerts?.length || 0) > 0).length,
          criticalCount: activeClients.filter(c => c.adherenceStatus === 'critical').length,
          trainedTodayCount: activeClients.filter(c => c.trainedToday).length,
          routinesCount,
        };
      })
    );

    res.json(enriched);
  } catch (error) {
    console.error('Error en getAdminTrainers:', error);
    next(error);
  }
};

export const getAdminTrainerPanel = async (req, res, next) => {
  try {
    const { trainerId } = req.params;
    const trainer = await User.findByPk(trainerId, {
      attributes: ['id', 'name', 'username', 'email', 'role', 'profile_image_url', 'lastSeen', ['created_at', 'createdAt']],
      raw: true,
    });

    if (!trainer) {
      return res.status(404).json({ error: 'Entrenador no encontrado.' });
    }

    const [clients, routines] = await Promise.all([
      buildTrainerClientsWithAdherence(trainer.id),
      db.Routine.findAll({
        where: { user_id: trainer.id, is_trainer_template: true },
        include: [
          { model: db.RoutineExercise, as: 'RoutineExercises', required: false },
          {
            model: User,
            as: 'AssignedClients',
            attributes: ['id', 'name', 'username', 'profile_image_url'],
            through: { attributes: ['assigned_at'] },
          },
        ],
        order: [['id', 'ASC'], ['RoutineExercises', 'exercise_order', 'ASC']],
      }),
    ]);

    res.json({
      trainer,
      clients,
      routines: routines.map(r => r.toJSON()),
    });
  } catch (error) {
    console.error('Error en getAdminTrainerPanel:', error);
    next(error);
  }
};

export const getAdminTrainerClientDetail = async (req, res, next) => {
  try {
    const { trainerId, clientId } = req.params;
    const client = await User.findOne({
      where: { id: clientId, trainer_id: trainerId },
      attributes: ['id', 'name', 'username', 'email', 'role', 'profile_image_url', 'height', 'age', 'gender', 'goal', 'activity_level', 'anamnesis_data', 'trainer_notes'],
    });

    if (!client) {
      return res.status(404).json({ error: 'Cliente no encontrado para este entrenador.' });
    }

    const cutoff30 = new Date();
    cutoff30.setDate(cutoff30.getDate() - 30);
    const cutoff30Str = cutoff30.toISOString().slice(0, 10);

    const [workouts, bodyWeight, bodyMeasurements, nutritionLogs, waterLogs, personalRecords] = await Promise.all([
      db.WorkoutLog.findAll({
        where: { user_id: client.id },
        include: [{
          model: db.WorkoutLogDetail,
          as: 'WorkoutLogDetails',
          include: [{ model: db.WorkoutLogSet, as: 'WorkoutLogSets', order: [['set_number', 'ASC']] }],
          order: [['id', 'ASC']],
        }],
        order: [['workout_date', 'DESC']],
      }),
      db.BodyWeightLog.findAll({ where: { user_id: client.id }, order: [['log_date', 'ASC'], ['id', 'ASC']], raw: true }),
      db.BodyMeasurementLog.findAll({ where: { user_id: client.id }, order: [['log_date', 'ASC'], ['id', 'ASC']], raw: true }),
      db.NutritionLog.findAll({ where: { user_id: client.id, log_date: { [Op.gte]: cutoff30Str } }, order: [['log_date', 'DESC'], ['id', 'DESC']], raw: true }),
      db.WaterLog.findAll({ where: { user_id: client.id, log_date: { [Op.gte]: cutoff30Str } }, order: [['log_date', 'DESC']], raw: true }),
      db.PersonalRecord.findAll({ where: { user_id: client.id }, order: [['date', 'DESC'], ['id', 'DESC']], raw: true }),
    ]);

    const plainWorkouts = workouts.map(log => {
      const p = log.get({ plain: true });
      for (const detail of p.WorkoutLogDetails || []) {
        for (const set of detail.WorkoutLogSets || []) {
          const w = parseFloat(set.weight_kg);
          const r = parseInt(set.reps, 10);
          set.estimated1RM = !Number.isNaN(w) && !Number.isNaN(r) && w > 0 && r > 0
            ? Math.round(w * (1 + r / 30) * 100) / 100
            : 0;
        }
      }
      return p;
    });

    res.json({
      client: client.get({ plain: true }),
      workouts: plainWorkouts,
      progress: {
        trainerNotes: client.trainer_notes || '',
        bodyWeight,
        bodyMeasurements,
        nutritionLogs,
        waterLogs,
        personalRecords,
      },
    });
  } catch (error) {
    console.error('Error en getAdminTrainerClientDetail:', error);
    next(error);
  }
};

export const reassignAdminClient = async (req, res, next) => {
  try {
    const { clientId } = req.params;
    const { trainerId, mode } = req.body || {};

    const client = await User.findByPk(clientId);
    if (!client) return res.status(404).json({ error: 'Cliente no encontrado.' });

    const isLeadReassign = mode === 'lead' || (!client.trainer_id && client.role === 'user');
    const prevCoachId = isLeadReassign
      ? (client.lead_trainer_id ? Number(client.lead_trainer_id) : null)
      : (client.trainer_id ? Number(client.trainer_id) : null);
    const hasNewTrainer = trainerId !== null && trainerId !== '' && trainerId !== undefined;
    const nextTrainerId = hasNewTrainer ? Number(trainerId) : null;

    let newTrainer = null;
    if (nextTrainerId) {
      newTrainer = await User.findOne({
        where: { id: nextTrainerId, role: { [Op.in]: ['trainer', 'admin'] } },
        attributes: ['id', 'name', 'username'],
      });
      if (!newTrainer) return res.status(404).json({ error: 'El entrenador destino no existe.' });
    }

    if (isLeadReassign) {
      client.lead_trainer_id = nextTrainerId || null;
      client.assignment_source = nextTrainerId ? 'auto_lead' : null;
      await client.save();

      if (newTrainer) {
        await User.update({ last_auto_lead_at: new Date() }, { where: { id: newTrainer.id } });
      }
    } else {
      if (prevCoachId && prevCoachId !== nextTrainerId && db.Routine && db.RoutineAssignment) {
        const prevTrainerRoutines = await db.Routine.findAll({
          where: { user_id: prevCoachId, is_trainer_template: true },
          attributes: ['id'],
          raw: true,
        });
        const prevRoutineIds = prevTrainerRoutines.map((r) => r.id);
        if (prevRoutineIds.length > 0) {
          await db.RoutineAssignment.destroy({
            where: {
              client_id: client.id,
              routine_id: { [Op.in]: prevRoutineIds },
            },
          });
        }
      }

      if (!nextTrainerId) {
        client.trainer_id = null;
        client.lead_trainer_id = null;
        if (client.role === 'trainee') client.role = 'user';
        await client.save();
      } else {
        client.trainer_id = newTrainer.id;
        client.lead_trainer_id = null;
        client.role = 'trainee';
        if (!client.assignment_source) {
          client.assignment_source = 'admin';
        }
        await client.save();
      }
    }

    if (prevCoachId !== nextTrainerId) {
      await recordLeadAssignmentEvent({
        clientId: client.id,
        trainerId: nextTrainerId || null,
        previousTrainerId: prevCoachId,
        assignedById: req.user?.userId || null,
        eventType: 'admin_reassigned',
        reason: isLeadReassign
          ? newTrainer
            ? `Consulta reasignada manualmente a ${newTrainer.name || newTrainer.username}`
            : 'Consulta desvinculada manualmente por Admin'
          : newTrainer
            ? `Alumno reasignado manualmente a ${newTrainer.name || newTrainer.username}`
            : 'Alumno desvinculado completamente por Admin',
      });
    }

    if (io && prevCoachId !== nextTrainerId) {
      io.to(String(client.id)).emit('chat_message', { type: 'refresh' });
      if (prevCoachId) io.to(String(prevCoachId)).emit('chat_message', { type: 'refresh' });
      if (nextTrainerId) io.to(String(nextTrainerId)).emit('chat_message', { type: 'refresh' });
    }
    emitToAdminsThrottled('admin_trainers_updated', { clientId: client.id }, 1000);
    emitToAdminsThrottled('admin_users_updated', { userId: client.id, reason: 'trainer_reassigned' }, 1000);

    return res.json({
      success: true,
      message: newTrainer
        ? isLeadReassign
          ? `Consulta reasignada a ${newTrainer.name || newTrainer.username}.`
          : `Cliente reasignado a ${newTrainer.name || newTrainer.username}.`
        : isLeadReassign
          ? 'Consulta desvinculada correctamente.'
          : 'Cliente desvinculado completamente.',
    });
  } catch (error) {
    console.error('Error en reassignAdminClient:', error);
    next(error);
  }
};

export const getAdminLeadRouter = async (req, res, next) => {
  try {
    const state = await buildAutoLeadQueueState();
    const logs = db.LeadAssignmentLog
      ? await db.LeadAssignmentLog.findAll({
          limit: 60,
          order: [['created_at', 'DESC'], ['id', 'DESC']],
          include: [
            { model: User, as: 'Client', attributes: ['id', 'name', 'username', 'role', 'trainer_id', 'lead_trainer_id', 'profile_image_url'] },
            { model: User, as: 'Trainer', attributes: ['id', 'name', 'username', 'role'] },
            { model: User, as: 'PreviousTrainer', attributes: ['id', 'name', 'username', 'role'] },
            { model: User, as: 'AssignedBy', attributes: ['id', 'name', 'username'] },
          ],
        })
      : [];

    res.json({
      queue: state.queue,
      nextTrainer: state.nextTrainer,
      logs,
    });
  } catch (error) {
    console.error('Error en getAdminLeadRouter:', error);
    next(error);
  }
};

export const toggleAdminTrainerAutoLeads = async (req, res, next) => {
  try {
    const { trainerId } = req.params;
    const { acceptsAutoLeads } = req.body || {};
    const target = await User.findOne({
      where: { id: trainerId, role: { [Op.in]: ['trainer', 'admin'] } },
    });
    if (!target) {
      return res.status(404).json({ error: 'Entrenador no encontrado.' });
    }
    target.accepts_auto_leads = Boolean(acceptsAutoLeads);
    await target.save();
    emitToAdminsThrottled('admin_trainers_updated', { trainerId: target.id }, 1000);

    res.json({
      success: true,
      trainerId: target.id,
      acceptsAutoLeads: target.accepts_auto_leads,
      message: target.accepts_auto_leads
        ? `${target.name || target.username} activado en el reparto automático.`
        : `${target.name || target.username} pausado del reparto automático.`,
    });
  } catch (error) {
    console.error('Error en toggleAdminTrainerAutoLeads:', error);
    next(error);
  }
};

const summarizeWorkoutNotes = (rawNotes) => {
  if (!rawNotes || typeof rawNotes !== 'string') return null;
  const trimmed = rawNotes.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith('{')) return { isCardio: false, text: trimmed.slice(0, 280) };
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') {
      const distanceMeters = Number(parsed.distanceMeters ?? parsed.distance_meters ?? 0) || 0;
      const laps = Number(parsed.laps ?? 0) || 0;
      return {
        isCardio: Boolean(parsed.isCardio || parsed.activityId || parsed.activityType || distanceMeters > 0 || laps > 0),
        activityId: parsed.activityId || parsed.activityType || null,
        activityName: parsed.activityName || null,
        distanceMeters,
        laps,
        sessionContext: parsed.sessionContext || null,
        note: typeof parsed.note === 'string' ? parsed.note.trim().slice(0, 200) : null,
        rpe: parsed.rpe != null ? Number(parsed.rpe) : null,
        hasGpsRoute: Array.isArray(parsed.path) && parsed.path.length >= 2,
      };
    }
  } catch {}
  return { isCardio: false, text: trimmed.slice(0, 280) };
};

export const getAdminUserDetail = async (req, res, next) => {
  try {
    const uid = Number.parseInt(req.params.userId, 10);
    if (!Number.isFinite(uid) || uid <= 0) {
      return res.status(400).json({ error: 'ID de usuario inválido.' });
    }

    const userRecord = await User.findByPk(uid, {
      attributes: [
        'id',
        'name',
        'username',
        'email',
        'role',
        'is_verified',
        'profile_image_url',
        'lastSeen',
        'level',
        'xp',
        'streak',
        'last_activity_date',
        'goal',
        'height',
        'age',
        'gender',
        'activity_level',
        'target_calories',
        'target_protein',
        'timezone',
        'training_reminder_hour',
        'is_public_profile',
        'two_factor_enabled',
        'login_email_notifications',
        'email_activity_notifications',
        'email_marketing_consent',
        'email_coaching_consent',
        'push_consents',
        'ai_requests_count',
        'last_ai_request_date',
        'trainer_id',
        'lead_trainer_id',
        'assignment_source',
        'referred_by',
        'referral_code',
        'google_id',
        'discord_id',
        'x_id',
        'github_id',
        'spotify_id',
        'facebook_id',
        'gym_data',
        ['created_at', 'createdAt'],
      ],
    });

    if (!userRecord) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const plainUser = userRecord.get({ plain: true });
    let parsedPush = plainUser.push_consents;
    if (typeof parsedPush === 'string') {
      try { parsedPush = JSON.parse(parsedPush); } catch { parsedPush = null; }
    }
    let parsedGym = plainUser.gym_data;
    if (typeof parsedGym === 'string') {
      try { parsedGym = JSON.parse(parsedGym); } catch {}
    }

    const trainerLookupId = plainUser.trainer_id || plainUser.lead_trainer_id || null;

    const [
      routines,
      workouts,
      nutritionLogs,
      bodyWeights,
      waterLogs,
      sessions,
      routineTotal,
      workoutTotal,
      nutritionTotal,
      referralCount,
      trainerRow,
      aiActivityLogs,
      aiChallenges,
    ] = await Promise.all([
      db.Routine.findAll({
        where: { user_id: uid },
        include: [
          {
            model: db.RoutineExercise,
            as: 'RoutineExercises',
            required: false,
            attributes: ['id', 'name', 'muscle_group', 'sets', 'reps', 'rest_seconds', 'exercise_order'],
          },
        ],
        order: [['id', 'DESC'], [{ model: db.RoutineExercise, as: 'RoutineExercises' }, 'exercise_order', 'ASC']],
        limit: 25,
      }).catch(() => []),
      db.WorkoutLog.findAll({
        where: { user_id: uid },
        include: [
          {
            model: db.WorkoutLogDetail,
            as: 'WorkoutLogDetails',
            required: false,
            include: [
              {
                model: db.WorkoutLogSet,
                as: 'WorkoutLogSets',
                required: false,
                attributes: ['id', 'set_number', 'reps', 'weight_kg', 'is_warmup', 'is_dropset', 'rir'],
              },
            ],
          },
        ],
        order: [['workout_date', 'DESC'], ['id', 'DESC']],
        limit: 25,
      }).catch(() => []),
      db.NutritionLog.findAll({
        where: { user_id: uid },
        order: [['log_date', 'DESC'], ['id', 'DESC']],
        limit: 50,
        raw: true,
      }).catch(() => []),
      db.BodyWeightLog.findAll({
        where: { user_id: uid },
        order: [['log_date', 'DESC'], ['id', 'DESC']],
        limit: 10,
        raw: true,
      }).catch(() => []),
      db.WaterLog.findAll({
        where: { user_id: uid },
        order: [['log_date', 'DESC']],
        limit: 14,
        raw: true,
      }).catch(() => []),
      db.sequelize
        .query(
          'SELECT device_type, app_version, app_channel, app_os, last_active FROM user_sessions WHERE user_id = :uid ORDER BY last_active DESC LIMIT 8',
          { replacements: { uid }, type: db.sequelize.QueryTypes.SELECT }
        )
        .catch(() => []),
      db.Routine.count({ where: { user_id: uid } }).catch(() => 0),
      db.WorkoutLog.count({ where: { user_id: uid } }).catch(() => 0),
      db.NutritionLog.count({ where: { user_id: uid } }).catch(() => 0),
      User.count({ where: { referred_by: uid } }).catch(() => 0),
      trainerLookupId
        ? User.findByPk(trainerLookupId, {
            attributes: ['id', 'name', 'username', 'role', 'profile_image_url'],
            raw: true,
          }).catch(() => null)
        : Promise.resolve(null),
      db.AiActivityLog
        ? db.AiActivityLog.findAll({
            where: { user_id: uid },
            order: [['created_at', 'DESC'], ['id', 'DESC']],
            limit: 40,
            raw: true,
          }).catch(() => [])
        : Promise.resolve([]),
      db.UserChallenge
        ? db.UserChallenge.findAll({
            where: {
              userId: uid,
              challengeId: { [Op.in]: Object.keys(AI_CHALLENGE_META) },
            },
            order: [['updated_at', 'DESC']],
            raw: true,
          }).catch(() => [])
        : Promise.resolve([]),
    ]);

    const aiGeneratedRoutineNames = new Set(
      (aiActivityLogs || [])
        .filter((l) => l.action_type === 'routine_generate' && l.status === 'success' && l.response_preview)
        .map((l) => String(l.response_preview).split('(')[0].trim().toLowerCase())
        .filter(Boolean)
    );

    const normalizedRoutines = routines.map((r) => {
      const p = r.get({ plain: true });
      const exercises = Array.isArray(p.RoutineExercises) ? p.RoutineExercises : [];
      return {
        id: p.id,
        name: p.name,
        description: p.description || null,
        folder: p.folder || null,
        visibility: p.visibility || (p.is_public ? 'public' : 'private'),
        is_trainer_template: Boolean(p.is_trainer_template),
        origin: classifyRoutineOrigin(p, aiGeneratedRoutineNames),
        createdAt: p.created_at || null,
        updatedAt: p.updated_at || null,
        exerciseCount: exercises.length,
        exercises,
      };
    });

    const routineOriginById = new Map(normalizedRoutines.map((r) => [Number(r.id), r.origin]));
    const routineOriginByName = new Map(
      normalizedRoutines.map((r) => [String(r.name || '').trim().toLowerCase(), r.origin])
    );

    const normalizedWorkouts = workouts.map((w) => {
      const p = w.get({ plain: true });
      const details = Array.isArray(p.WorkoutLogDetails) ? p.WorkoutLogDetails : [];
      const notesSummary = summarizeWorkoutNotes(p.notes);
      const fallbackOrigin = classifyRoutineOrigin({ name: p.routine_name }, aiGeneratedRoutineNames);
      const matchedOrigin =
        (p.routine_id != null ? routineOriginById.get(Number(p.routine_id)) : null) ||
        routineOriginByName.get(String(p.routine_name || '').trim().toLowerCase()) ||
        (fallbackOrigin !== 'manual' ? fallbackOrigin : notesSummary?.isCardio ? 'cardio' : 'manual');
      const sortedDetails = details.map((d) => {
        const sortedSets = (Array.isArray(d.WorkoutLogSets) ? d.WorkoutLogSets : []).sort(
          (a, b) => (Number(a.set_number) || 0) - (Number(b.set_number) || 0)
        );
        const bestWeight = d.best_set_weight != null ? Number(d.best_set_weight) : null;
        let est1rm = d.estimated_1rm != null ? Number(d.estimated_1rm) : null;
        if (est1rm != null && bestWeight > 0 && est1rm > bestWeight * 2) {
          const validSet = selectBestSetFor1RM(sortedSets);
          const recomputed = validSet ? calculate1RM(validSet.weight_kg, validSet.reps) : 0;
          est1rm = recomputed > 0 ? recomputed : null;
        }
        return {
          id: d.id,
          exercise_name: d.exercise_name,
          total_volume: d.total_volume != null ? Number(d.total_volume) : null,
          best_set_weight: bestWeight,
          estimated_1rm: est1rm,
          setsCount: sortedSets.length,
          sets: sortedSets,
        };
      });
      return {
        id: p.id,
        routine_id: p.routine_id,
        routine_name: p.routine_name,
        workout_date: p.workout_date,
        duration_seconds: Number(p.duration_seconds) || 0,
        calories_burned: p.calories_burned != null ? Number(p.calories_burned) : null,
        visibility: p.visibility || 'friends',
        origin: matchedOrigin,
        notesSummary,
        detailsCount: sortedDetails.length,
        details: sortedDetails,
      };
    });

    const foodScanLogs = (aiActivityLogs || []).filter((l) => l.action_type === 'food_scan');
    const normalizedNutritionLogs = (nutritionLogs || []).map((item) => {
      const descLower = String(item.description || '').trim().toLowerCase();
      const matchedFoodAi = descLower && foodScanLogs.some((log) => {
        const respLower = String(log.response_preview || '').toLowerCase();
        return respLower.includes(descLower);
      });
      return {
        ...item,
        origin: matchedFoodAi ? 'ai' : 'manual',
      };
    });

    const originCounts = {
      routines: { ai: 0, starter: 0, trainer: 0, template: 0, manual: 0 },
      workouts: { ai: 0, starter: 0, trainer: 0, template: 0, cardio: 0, manual: 0 },
      nutrition: { ai: 0, manual: 0 },
    };
    for (const r of normalizedRoutines) {
      originCounts.routines[r.origin] = (originCounts.routines[r.origin] || 0) + 1;
    }
    for (const w of normalizedWorkouts) {
      originCounts.workouts[w.origin] = (originCounts.workouts[w.origin] || 0) + 1;
    }
    for (const n of normalizedNutritionLogs) {
      originCounts.nutrition[n.origin] = (originCounts.nutrition[n.origin] || 0) + 1;
    }

    const mappedAiChallenges = (aiChallenges || []).map((ch) => ({
      challengeId: ch.challengeId,
      label: AI_CHALLENGE_META[ch.challengeId]?.label || ch.challengeId,
      kind: AI_CHALLENGE_META[ch.challengeId]?.kind || 'coach_query',
      progress: Number(ch.progress) || 0,
      completed: Boolean(ch.completed),
      updatedAt: ch.updated_at || ch.last_completed_at || null,
    }));
    const challengeProgressSum = mappedAiChallenges.reduce((sum, c) => sum + c.progress, 0);
    const aiTodayCount = Number(plainUser.ai_requests_count || 0);
    const aiTotalActions = Math.max(
      (aiActivityLogs || []).length,
      challengeProgressSum,
      originCounts.routines.ai,
      aiTodayCount
    );

    const latestWeight = bodyWeights[0] || null;

    res.json({
      user: {
        ...plainUser,
        push_consents: parsedPush || null,
        gym_data: parsedGym || null,
        referralCount,
        latestWeightKg: latestWeight?.weight_kg != null ? Number(latestWeight.weight_kg) : null,
        latestWeightDate: latestWeight?.log_date || null,
        trainer: trainerRow
          ? {
              ...trainerRow,
              relationship: plainUser.trainer_id ? 'assigned' : 'lead',
            }
          : null,
      },
      counts: {
        routines: routineTotal,
        workouts: workoutTotal,
        nutrition: nutritionTotal,
        ai: aiTotalActions,
      },
      originSummary: originCounts,
      aiActivity: {
        totalActions: aiTotalActions,
        logsCount: (aiActivityLogs || []).length,
        todayCount: aiTodayCount,
        lastRequestDate: plainUser.last_ai_request_date || null,
        lastActivityAt: aiActivityLogs?.[0]?.created_at || mappedAiChallenges?.[0]?.updatedAt || plainUser.last_ai_request_date || null,
        aiRoutinesCount: originCounts.routines.ai,
        challenges: mappedAiChallenges,
        logs: aiActivityLogs || [],
      },
      routines: normalizedRoutines,
      workouts: normalizedWorkouts,
      nutritionLogs: normalizedNutritionLogs,
      bodyWeights,
      waterLogs,
      sessions,
    });
  } catch (error) {
    console.error('Error en getAdminUserDetail:', error);
    next(error);
  }
};

export const getUserAnalytics = async (req, res, next) => {
  try {
    const now = Date.now();
    const fiveMinutesAgo = now - 5 * 60 * 1000;
    const oneDayAgo = now - 24 * 3600 * 1000;
    const sevenDaysAgo = now - 7 * 24 * 3600 * 1000;
    const thirtyDaysAgo = now - 30 * 24 * 3600 * 1000;
    const lookbackDate = new Date(now - 63 * 24 * 3600 * 1000);

    const [users, sessions, workouts] = await Promise.all([
      User.findAll({
        attributes: ['id', 'role', 'is_verified', 'lastSeen', ['created_at', 'createdAt']],
        raw: true,
      }),
      db.sequelize
        .query(
          'SELECT id, user_id, device_type, app_os, last_active, created_at, active_seconds FROM user_sessions',
          { type: db.sequelize.QueryTypes.SELECT }
        )
        .catch(() =>
          db.sequelize
            .query(
              'SELECT id, user_id, device_type, last_active, created_at FROM user_sessions',
              { type: db.sequelize.QueryTypes.SELECT }
            )
            .catch(() => [])
        ),
      db.sequelize
        .query(
          'SELECT user_id, COALESCE(LEAST(GREATEST(duration_seconds, 0), 10800), 0) AS duration_sec, workout_date FROM workout_logs WHERE workout_date >= :since',
          {
            replacements: { since: lookbackDate },
            type: db.sequelize.QueryTypes.SELECT,
          }
        )
        .catch(() => []),
    ]);

    let onlineNow = 0;
    let active24h = 0;
    let active7d = 0;
    let active30d = 0;
    let verifiedUsers = 0;
    let regularUsers = 0;
    let trainers = 0;
    let admins = 0;

    // Inicializar últimas 8 semanas (lunes -> domingo) y últimos 14 días en Madrid
    const weeklyMap = new Map();
    const currentWeekKey = getMadridWeekStartKey(now);
    const [cy, cm, cd] = currentWeekKey.split('-').map(Number);
    const currentWeekUtc = new Date(Date.UTC(cy, cm - 1, cd));
    for (let i = 7; i >= 0; i -= 1) {
      const d = new Date(currentWeekUtc);
      d.setUTCDate(d.getUTCDate() - i * 7);
      const key = d.toISOString().slice(0, 10);
      weeklyMap.set(key, {
        weekKey: key,
        label: `${key.slice(8, 10)}/${key.slice(5, 7)}`,
        newUsers: 0,
        activeSet: new Set(),
        sessions: 0,
        workouts: 0,
        appSeconds: 0,
      });
    }

    const dailyMap = new Map();
    for (let i = 13; i >= 0; i -= 1) {
      const dateKey = toMadridDateKey(now - i * 24 * 3600 * 1000);
      dailyMap.set(dateKey, {
        date: dateKey,
        label: `${dateKey.slice(8, 10)}/${dateKey.slice(5, 7)}`,
        newUsers: 0,
        activeSet: new Set(),
        sessions: 0,
        workouts: 0,
        appSeconds: 0,
      });
    }

    for (const u of users) {
      if (u.is_verified) verifiedUsers += 1;
      if (u.role === 'admin') admins += 1;
      else if (u.role === 'trainer' || u.role === 'entrenador') trainers += 1;
      else regularUsers += 1;

      const lastMs = u.lastSeen ? Date.parse(u.lastSeen) : 0;
      if (lastMs) {
        if (lastMs >= fiveMinutesAgo) onlineNow += 1;
        if (lastMs >= oneDayAgo) active24h += 1;
        if (lastMs >= sevenDaysAgo) active7d += 1;
        if (lastMs >= thirtyDaysAgo) active30d += 1;

        const wKey = getMadridWeekStartKey(lastMs);
        if (wKey && weeklyMap.has(wKey)) weeklyMap.get(wKey).activeSet.add(Number(u.id));
        const dKey = toMadridDateKey(lastMs);
        if (dKey && dailyMap.has(dKey)) dailyMap.get(dKey).activeSet.add(Number(u.id));
      }

      const createdMs = u.createdAt ? Date.parse(u.createdAt) : 0;
      if (createdMs) {
        const wKey = getMadridWeekStartKey(createdMs);
        if (wKey && weeklyMap.has(wKey)) weeklyMap.get(wKey).newUsers += 1;
        const dKey = toMadridDateKey(createdMs);
        if (dKey && dailyMap.has(dKey)) dailyMap.get(dKey).newUsers += 1;
      }
    }

    const platformMap = new Map([
      ['app_android', { platform: 'app_android', label: 'Android App', usersSet: new Set(), sessions: 0, appSeconds: 0 }],
      ['app_ios', { platform: 'app_ios', label: 'iOS App', usersSet: new Set(), sessions: 0, appSeconds: 0 }],
      ['pwa', { platform: 'pwa', label: 'PWA', usersSet: new Set(), sessions: 0, appSeconds: 0 }],
      ['web_mobile', { platform: 'web_mobile', label: 'Web Móvil', usersSet: new Set(), sessions: 0, appSeconds: 0 }],
      ['web_desktop', { platform: 'web_desktop', label: 'Web Escritorio', usersSet: new Set(), sessions: 0, appSeconds: 0 }],
    ]);

    let activeSessions = 0;
    let totalSessionSeconds = 0;
    for (const s of sessions) {
      const uid = Number(s.user_id);
      const sec = getSessionSecondsEstimate(s);
      totalSessionSeconds += sec;
      const lastActiveMs = s.last_active ? Date.parse(s.last_active) : 0;
      if (lastActiveMs >= thirtyDaysAgo) activeSessions += 1;

      const refMs = lastActiveMs || (s.created_at ? Date.parse(s.created_at) : 0);
      if (refMs) {
        const wKey = getMadridWeekStartKey(refMs);
        if (wKey && weeklyMap.has(wKey)) {
          const w = weeklyMap.get(wKey);
          w.activeSet.add(uid);
          w.sessions += 1;
          w.appSeconds += sec;
        }
        const dKey = toMadridDateKey(refMs);
        if (dKey && dailyMap.has(dKey)) {
          const d = dailyMap.get(dKey);
          d.activeSet.add(uid);
          d.sessions += 1;
          d.appSeconds += sec;
        }
      }

      let pKey = 'web_desktop';
      if (s.device_type === 'app') {
        pKey = s.app_os === 'ios' ? 'app_ios' : 'app_android';
      } else if (s.device_type === 'pwa') {
        pKey = 'pwa';
      } else if (s.device_type === 'mobile' || s.device_type === 'tablet') {
        pKey = 'web_mobile';
      }
      const plat = platformMap.get(pKey);
      if (plat) {
        plat.usersSet.add(uid);
        plat.sessions += 1;
        plat.appSeconds += sec;
      }
    }

    let totalWorkoutSeconds = 0;
    for (const w of workouts) {
      const uid = Number(w.user_id);
      const sec = Math.max(0, Number(w.duration_sec) || 0);
      totalWorkoutSeconds += sec;
      const wMs = w.workout_date ? Date.parse(w.workout_date) : 0;
      if (!wMs) continue;
      const wKey = getMadridWeekStartKey(wMs);
      if (wKey && weeklyMap.has(wKey)) {
        const entry = weeklyMap.get(wKey);
        entry.activeSet.add(uid);
        entry.workouts += 1;
        entry.appSeconds += sec;
      }
      const dKey = toMadridDateKey(wMs);
      if (dKey && dailyMap.has(dKey)) {
        const entry = dailyMap.get(dKey);
        entry.activeSet.add(uid);
        entry.workouts += 1;
        entry.appSeconds += sec;
      }
    }

    const totalSessionMinutes = Math.round(totalSessionSeconds / 60);
    const totalWorkoutMinutes = Math.round(totalWorkoutSeconds / 60);
    const totalAppMinutes = totalSessionMinutes + totalWorkoutMinutes;
    const avgAppMinutesPerActiveUser = active30d > 0 ? Math.round(totalAppMinutes / active30d) : 0;
    const liveWorkouts = getLiveWorkoutsSnapshot();

    res.json({
      summary: {
        totalUsers: users.length,
        regularUsers,
        verifiedUsers,
        verificationRate: users.length > 0 ? Math.round((verifiedUsers / users.length) * 100) : 0,
        trainers,
        admins,
        onlineNow,
        trainingNow: liveWorkouts.count,
        active24h,
        active7d,
        active30d,
        activeSessions,
        totalSessionMinutes,
        totalWorkoutMinutes,
        totalAppMinutes,
        avgAppMinutesPerActiveUser,
      },
      liveWorkouts: liveWorkouts.users,
      weeklyVolume: Array.from(weeklyMap.values()).map((w) => ({
        weekKey: w.weekKey,
        label: w.label,
        newUsers: w.newUsers,
        activeUsers: w.activeSet.size,
        sessions: w.sessions,
        workouts: w.workouts,
        appMinutes: Math.round(w.appSeconds / 60),
      })),
      dailyVolume: Array.from(dailyMap.values()).map((d) => ({
        date: d.date,
        label: d.label,
        newUsers: d.newUsers,
        activeUsers: d.activeSet.size,
        sessions: d.sessions,
        workouts: d.workouts,
        appMinutes: Math.round(d.appSeconds / 60),
      })),
      platforms: Array.from(platformMap.values())
        .map((p) => ({
          platform: p.platform,
          label: p.label,
          users: p.usersSet.size,
          sessions: p.sessions,
          appMinutes: Math.round(p.appSeconds / 60),
        }))
        .filter((p) => p.users > 0 || p.sessions > 0),
    });
  } catch (error) {
    console.error('Error en getUserAnalytics:', error);
    next(error);
  }
};
