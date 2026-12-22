/* backend/services/loginAlertService.js */
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Op } from 'sequelize';
import { UAParser } from 'ua-parser-js';
import models from '../models/index.js';
import { createNotification } from './notificationService.js';
import { notifyAdminsOfSecurityAlert } from './securityNotificationService.js';
import { sendNewLoginAlertEmail, sendSensitiveActionAlertEmail } from './emailService.js';
import { formatLocationLabel, getCleanClientIp, resolveGeoFromIp } from '../utils/ipGeo.js';
import { emitToAdmins } from './socketBus.js';

const { User, UserSession, SecurityLog } = models;

const ALERT_TOKEN_PURPOSE = 'security_not_me';
const ALERT_TOKEN_TTL = '48h';
const HISTORY_LOOKBACK_DAYS = 90;

const getAlertTokenSecret = () => {
  const base = process.env.JWT_SECRET;
  if (!base) throw new Error('JWT_SECRET no configurado.');
  return `${base}:security-login-alert`;
};

const isInternalPlaceholderEmail = (email) => {
  if (!email || typeof email !== 'string') return true;
  return /@(?:x-auth\.local|profitnessglass\.internal)$/i.test(email.trim());
};

export const createSecurityAlertToken = ({
  userId,
  sessionId,
  deviceName,
  ipAddress,
  country,
  city,
  reason,
  loginAt,
}) => {
  return jwt.sign(
    {
      purpose: ALERT_TOKEN_PURPOSE,
      userId: Number(userId),
      sessionId: sessionId ? Number(sessionId) : null,
      deviceName: deviceName || 'Dispositivo desconocido',
      ipAddress: ipAddress || 'IP desconocida',
      country: country || null,
      city: city || null,
      reason: reason || 'new_device',
      loginAt: loginAt || new Date().toISOString(),
    },
    getAlertTokenSecret(),
    { expiresIn: ALERT_TOKEN_TTL }
  );
};

export const verifySecurityAlertToken = (token) => {
  if (!token || typeof token !== 'string') {
    throw new Error('Token de alerta no proporcionado.');
  }
  const decoded = jwt.verify(token, getAlertTokenSecret());
  if (!decoded || decoded.purpose !== ALERT_TOKEN_PURPOSE || !decoded.userId) {
    throw new Error('Token de alerta inválido.');
  }
  return decoded;
};

/**
 * Revoca todas las demás sesiones activas de un usuario (o todas si excludeSessionId es null).
 * Devuelve el número de sesiones eliminadas.
 */
export const revokeUserSessions = async ({ userId, excludeSessionId = null, reason = 'manual' }) => {
  try {
    const where = { user_id: userId };
    if (excludeSessionId) {
      where.id = { [Op.ne]: excludeSessionId };
    }
    const deletedCount = await UserSession.destroy({ where });
    return deletedCount;
  } catch (error) {
    console.error(`[Security] Error revocando sesiones (user=${userId}, reason=${reason}):`, error.message);
    return 0;
  }
};

/**
 * Evalúa si un LOGIN_SUCCESS proviene de un dispositivo, país o IP nuevos
 * comparando con sesiones existentes y logs recientes de los últimos 90 días.
 * Si corresponde, envía push + email + alerta Telegram (solo admin).
 */
export const evaluateAndNotifyNewLogin = async ({
  userId,
  sessionId = null,
  deviceName = 'Dispositivo desconocido',
  ipAddress = 'IP desconocida',
  userAgent = '',
  country = null,
  city = null,
  method = 'password',
}) => {
  try {
    const user = await User.findByPk(userId, {
      attributes: ['id', 'email', 'username', 'name', 'role', 'is_verified', 'login_email_notifications'],
    });
    if (!user) return { alerted: false, reason: 'user_not_found' };

    const lookbackDate = new Date(Date.now() - HISTORY_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
    const sessionWhere = { user_id: userId };
    if (sessionId) {
      sessionWhere.id = { [Op.ne]: sessionId };
    }

    const [otherSessions, recentLoginLogs] = await Promise.all([
      UserSession.findAll({
        where: sessionWhere,
        attributes: ['id', 'device_name', 'ip_address', 'country', 'city'],
      }).catch(() =>
        // Fallback defensivo si country/city aún no existen en BD
        UserSession.findAll({
          where: sessionWhere,
          attributes: ['id', 'device_name', 'ip_address'],
        }).catch(() => [])
      ),
      SecurityLog.findAll({
        where: {
          userId,
          eventType: 'LOGIN_SUCCESS',
          createdAt: { [Op.gte]: lookbackDate },
        },
        order: [['createdAt', 'DESC']],
        limit: 50,
        attributes: ['ipAddress', 'country', 'city', 'details', 'createdAt'],
      }).catch(() => []),
    ]);

    // Excluir la entrada de LOGIN_SUCCESS recién creada (si existe con misma IP/detalle en los últimos 30s)
    const nowMs = Date.now();
    const previousLogs = recentLoginLogs.filter((log) => {
      const logTime = new Date(log.createdAt).getTime();
      const isJustNowSameIp = Math.abs(nowMs - logTime) < 30 * 1000 && log.ipAddress === ipAddress;
      return !isJustNowSameIp;
    });

    const hasHistory = otherSessions.length > 0 || previousLogs.length > 0;
    if (!hasHistory) {
      // Primer inicio de sesión histórico de la cuenta: no generar falsa alarma
      return { alerted: false, reason: 'first_login' };
    }

    const norm = (val) => (typeof val === 'string' ? val.trim().toLowerCase() : '');
    const normalizedDevice = norm(deviceName);
    const normalizedIp = norm(ipAddress);
    const normalizedCountry = norm(country);

    const knownDevices = new Set();
    const knownIps = new Set();
    const knownCountries = new Set();

    for (const s of otherSessions) {
      if (s.device_name) knownDevices.add(norm(s.device_name));
      if (s.ip_address) knownIps.add(norm(s.ip_address));
      if (s.country) knownCountries.add(norm(s.country));
    }

    for (const log of previousLogs) {
      if (log.ipAddress) knownIps.add(norm(log.ipAddress));
      if (log.country) knownCountries.add(norm(log.country));
      if (typeof log.details === 'string') {
        const match = log.details.match(/desde\s+(.+)$/i);
        if (match && match[1]) {
          knownDevices.add(norm(match[1]));
        }
      }
    }

    const isNewDevice = Boolean(normalizedDevice) && !knownDevices.has(normalizedDevice);
    const isNewCountry = Boolean(normalizedCountry) && knownCountries.size > 0 && !knownCountries.has(normalizedCountry);
    const isNewIp = Boolean(normalizedIp) && normalizedIp !== 'ip desconocida' && !knownIps.has(normalizedIp);
    const isAdmin = user.role === 'admin';

    // Para usuarios normales: nuevo dispositivo o nuevo país.
    // Para admin: también nueva IP si ya teníamos historial de IPs.
    const shouldAlert = isNewDevice || isNewCountry || (isAdmin && isNewIp);
    if (!shouldAlert) {
      return { alerted: false, reason: 'known_context' };
    }

    let reasonCode = 'new_device';
    let reasonText = 'nuevo dispositivo';
    if (isNewCountry && isNewDevice) {
      reasonCode = 'new_device_and_country';
      reasonText = 'nuevo dispositivo y nuevo país';
    } else if (isNewCountry) {
      reasonCode = 'new_country';
      reasonText = 'nuevo país';
    } else if (!isNewDevice && isNewIp && isAdmin) {
      reasonCode = 'new_admin_ip';
      reasonText = 'nueva dirección IP';
    }

    const loginAt = new Date().toISOString();
    const locationLabel = formatLocationLabel(city, country);
    const alertToken = createSecurityAlertToken({
      userId: user.id,
      sessionId,
      deviceName,
      ipAddress,
      country,
      city,
      reason: reasonCode,
      loginAt,
    });

    const alertPath = `/alerta-seguridad?token=${encodeURIComponent(alertToken)}`;
    const dateText = new Date(loginAt).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
    const summaryText = `${deviceName}${locationLabel ? ` (${locationLabel})` : ''} · IP ${ipAddress}`;

    // 1. Notificación in-app + Push (siempre para que el usuario lo vea al instante)
    await createNotification(user.id, {
      type: 'security',
      title: isNewCountry ? 'Nuevo inicio de sesión desde otro país' : 'Nuevo inicio de sesión detectado',
      message: `${summaryText}. Si no has sido tú, pulsa aquí para cerrar esa sesión.`,
      data: {
        url: alertPath,
        ip: ipAddress,
        deviceName,
        country: country || null,
        city: city || null,
        reason: reasonCode,
        sessionId: sessionId || null,
        userAgent,
        date: loginAt,
      },
      pushPurpose: 'service',
    }).catch((err) => console.error('[LoginAlert] Error creando notificación:', err.message));

    // 2. Email con botón directo «No fui yo» (si tiene notificaciones de login activas o es admin)
    const canSendEmail =
      !isInternalPlaceholderEmail(user.email) &&
      (user.is_verified || isAdmin) &&
      (user.login_email_notifications !== false || isAdmin || isNewCountry);

    if (canSendEmail) {
      sendNewLoginAlertEmail(user.email, {
        name: user.name || user.username || '',
        deviceName,
        ip: ipAddress,
        location: locationLabel || 'No disponible',
        reasonText,
        method,
        dateText,
        alertToken,
      }).catch((err) => console.error('[LoginAlert] Error enviando email:', err.message));
    }

    // 3. Alerta a Telegram y panel admin si el inicio de sesión fue en una cuenta ADMIN
    if (isAdmin) {
      const escTg = (v) =>
        String(v || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      const telegramHtml = [
        '🔐 <b>¡NUEVO ACCESO EN CUENTA ADMIN!</b>',
        '',
        `👤 <b>Usuario:</b> ${escTg(user.username || user.email)}`,
        `⚠️ <b>Motivo:</b> ${escTg(reasonText)}`,
        `💻 <b>Dispositivo:</b> ${escTg(deviceName)}`,
        `📍 <b>Ubicación:</b> ${escTg(locationLabel || 'Desconocida')}`,
        `🌐 <b>IP:</b> <code>${escTg(ipAddress)}</code>`,
        `📅 <b>Fecha:</b> ${escTg(dateText)}`,
      ].join('\n');

      void notifyAdminsOfSecurityAlert({
        eventType: 'NEW_ADMIN_LOGIN',
        ipAddress,
        title: `Acceso admin: ${reasonText}`,
        message: `${user.username || user.email} inició sesión desde ${summaryText}.`,
        details: summaryText,
        reason: reasonText,
        severity: 'high',
        cooldownMs: 5 * 60 * 1000,
        sendTelegram: true,
        telegramHtml,
        emitSocket: true,
      });
    }

    // 4. Registrar evento de auditoría NEW_LOGIN_ALERT
    await SecurityLog.create({
      eventType: 'NEW_LOGIN_ALERT',
      ipAddress: ipAddress || 'IP desconocida',
      userId: user.id,
      userAgent: userAgent || '',
      details: `Alerta enviada (${reasonText}): ${deviceName}${locationLabel ? ` [${locationLabel}]` : ''} (${method})`,
      country: country || null,
      city: city || null,
    }).catch(() => {});

    return { alerted: true, reason: reasonCode, isNewDevice, isNewCountry, isNewIp };
  } catch (error) {
    console.error('[LoginAlert] Error evaluando inicio de sesión:', error.message);
    return { alerted: false, reason: 'error' };
  }
};

/**
 * Crea un token de restablecimiento de contraseña de un solo uso para enlazar
 * tras pulsar «No fui yo».
 */
export const issuePasswordResetTokenForUser = async (user) => {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.password_reset_token = hashedToken;
  user.password_reset_expires_at = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();
  return rawToken;
};

const escTelegram = (v) =>
  String(v || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const parseDeviceName = (userAgent = '') => {
  const parser = new UAParser(userAgent);
  const result = parser.getResult();
  const browserName = result.browser.name || 'Navegador desconocido';
  const osName = result.os.name || 'SO desconocido';
  return `${browserName} en ${osName}`;
};

/**
 * Audita y notifica acciones sensibles (cambio de email, contraseña, 2FA).
 */
export const notifySensitiveAccountAction = async ({
  user,
  eventType,
  title,
  summary,
  req,
  emailTarget = null,
  details = null,
  sendTelegramForAdmin = true,
  createInAppNotification = false,
  notificationMessage = null,
}) => {
  try {
    const ip = getCleanClientIp(req) || 'IP desconocida';
    const userAgent = req?.headers?.['user-agent'] || '';
    const deviceName = parseDeviceName(userAgent);
    const { country, city } = await resolveGeoFromIp(ip, req);
    const locationLabel = formatLocationLabel(city, country) || 'No disponible';
    const dateText = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
    const recipientEmail = emailTarget || user?.email;
    const isAdmin = user?.role === 'admin';

    await SecurityLog.create({
      eventType,
      ipAddress: ip,
      userId: user?.id || null,
      userAgent,
      details: details || summary,
      country: country || null,
      city: city || null,
    }).catch(() => {});

    if (createInAppNotification && user?.id) {
      await createNotification(user.id, {
        type: 'security',
        title,
        message: notificationMessage || summary,
        data: { ip, deviceName, location: locationLabel, date: new Date().toISOString() },
        pushPurpose: 'service',
      }).catch(() => {});
    }

    if (recipientEmail && !isInternalPlaceholderEmail(recipientEmail)) {
      void sendSensitiveActionAlertEmail(recipientEmail, {
        name: user?.name || user?.username || '',
        title,
        actionDescription: summary,
        ip,
        deviceName,
        location: locationLabel,
        dateText,
      });
    }

    if (isAdmin && sendTelegramForAdmin) {
      const telegramHtml = [
        `🛡️ <b>ACCIÓN SENSIBLE EN CUENTA ADMIN</b>`,
        '',
        `👤 <b>Usuario:</b> ${escTelegram(user?.username || user?.email)}`,
        `⚠️ <b>Evento:</b> ${escTelegram(title)}`,
        `📝 <b>Detalle:</b> ${escTelegram(details || summary)}`,
        `💻 <b>Dispositivo:</b> ${escTelegram(deviceName)}`,
        `📍 <b>Ubicación:</b> ${escTelegram(locationLabel)}`,
        `🌐 <b>IP:</b> <code>${escTelegram(ip)}</code>`,
        `📅 <b>Fecha:</b> ${escTelegram(dateText)}`,
      ].join('\n');

      void notifyAdminsOfSecurityAlert({
        eventType,
        ipAddress: ip,
        title: `Admin: ${title}`,
        message: `${user?.username || user?.email}: ${details || summary}`,
        details: details || summary,
        severity: 'high',
        cooldownMs: 2 * 60 * 1000,
        sendTelegram: true,
        telegramHtml,
        emitSocket: true,
      });
    }
  } catch (err) {
    console.error(`[Security] Error en notifySensitiveAccountAction (${eventType}):`, err.message);
  }
};

// Caché en memoria de contextos admin ya validados (evita consultas extra en cada request del panel)
const ADMIN_CONTEXT_CACHE_TTL_MS = 15 * 60 * 1000;
const ADMIN_CONTEXT_CACHE_MAX = 500;
const seenAdminContexts = new Map();

/**
 * Detecta si un token de administrador se está usando en /api/admin/* desde una IP
 * o dispositivo no vistos previamente en sus sesiones o logins (p. ej. token JWT robado).
 */
export const monitorAdminRequestContext = async ({ userId, req }) => {
  try {
    if (!userId || !req) return;
    const ip = getCleanClientIp(req) || 'IP desconocida';
    const userAgent = req.headers?.['user-agent'] || '';
    const deviceName = parseDeviceName(userAgent);
    const cacheKey = `${userId}|${ip}|${deviceName.toLowerCase()}`;
    const now = Date.now();

    const cachedTs = seenAdminContexts.get(cacheKey);
    if (cachedTs && now - cachedTs < ADMIN_CONTEXT_CACHE_TTL_MS) {
      return;
    }

    if (seenAdminContexts.size >= ADMIN_CONTEXT_CACHE_MAX) {
      const oldestKey = seenAdminContexts.keys().next().value;
      if (oldestKey !== undefined) seenAdminContexts.delete(oldestKey);
    }
    seenAdminContexts.set(cacheKey, now);

    const lookbackDate = new Date(now - HISTORY_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
    const [knownLogCount, priorAlertCount] = await Promise.all([
      SecurityLog.count({
        where: {
          userId,
          eventType: { [Op.in]: ['LOGIN_SUCCESS', 'ADMIN_NEW_CONTEXT_ACCESS'] },
          ipAddress: ip,
          createdAt: { [Op.gte]: lookbackDate },
        },
      }).catch(() => 1),
      SecurityLog.count({
        where: {
          userId,
          eventType: 'ADMIN_NEW_CONTEXT_ACCESS',
          ipAddress: ip,
          createdAt: { [Op.gte]: new Date(now - 30 * 60 * 1000) },
        },
      }).catch(() => 1),
    ]);

    if (knownLogCount > 0 || priorAlertCount > 0) {
      return;
    }

    // Confirmar que la cuenta tiene historial previo antes de disparar alerta
    const totalHistory = await SecurityLog.count({
      where: {
        userId,
        eventType: 'LOGIN_SUCCESS',
        createdAt: { [Op.gte]: lookbackDate },
      },
    }).catch(() => 0);

    if (totalHistory === 0) return;

    const { country, city } = await resolveGeoFromIp(ip, req);
    const locationLabel = formatLocationLabel(city, country) || 'No disponible';
    const pathAccessed = String(req.originalUrl || req.url || '/api/admin').split('?')[0].slice(0, 120);
    const dateText = new Date(now).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
    const details = `Acceso a ${pathAccessed} con token admin desde IP nueva ${ip} (${deviceName}, ${locationLabel}).`;

    await SecurityLog.create({
      eventType: 'ADMIN_NEW_CONTEXT_ACCESS',
      ipAddress: ip,
      userId,
      userAgent,
      details,
      country: country || null,
      city: city || null,
    }).catch(() => {});

    emitToAdmins('admin_security_event', {
      eventType: 'ADMIN_NEW_CONTEXT_ACCESS',
      ipAddress: ip,
      userId,
      details,
      country: country || null,
      city: city || null,
      severity: 'high',
      createdAt: new Date(now).toISOString(),
    });

    const telegramHtml = [
      '🚨 <b>ACCESO ADMIN DESDE IP NUEVA</b>',
      '',
      `👤 <b>Admin ID:</b> ${userId}`,
      `🛣️ <b>Ruta:</b> <code>${escTelegram(pathAccessed)}</code>`,
      `💻 <b>Dispositivo:</b> ${escTelegram(deviceName)}`,
      `📍 <b>Ubicación:</b> ${escTelegram(locationLabel)}`,
      `🌐 <b>IP:</b> <code>${escTelegram(ip)}</code>`,
      `📅 <b>Fecha:</b> ${escTelegram(dateText)}`,
      '<i>(Si no has sido tú, cambia la contraseña o rota JWT_SECRET.)</i>',
    ].join('\n');

    void notifyAdminsOfSecurityAlert({
      eventType: 'ADMIN_NEW_CONTEXT_ACCESS',
      ipAddress: ip,
      title: `Acceso admin desde IP nueva (${ip})`,
      message: details,
      details,
      severity: 'high',
      cooldownMs: 10 * 60 * 1000,
      sendTelegram: true,
      telegramHtml,
      emitSocket: false,
    });
  } catch (err) {
    console.error('[Security] Error en monitorAdminRequestContext:', err.message);
  }
};
