/* backend/controllers/passkeyController.js */
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Op } from 'sequelize';
import { UAParser } from 'ua-parser-js';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import models from '../models/index.js';
import { setAuthCookie } from '../utils/authCookies.js';
import { getCleanClientIp } from '../utils/ipGeo.js';
import { notifySensitiveAccountAction } from '../services/loginAlertService.js';
import { createUserSession, handleDailyLoginGamification } from './authController.js';

const { User, UserPasskey } = models;

const RP_NAME = 'Pro Fitness Glass';
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_CHALLENGES = 2000;
const MAX_PASSKEYS_PER_USER = 10;

// Almacén en memoria de retos temporales (single-use, TTL 5 min)
const challengeStore = new Map();

const pruneChallenges = () => {
  const now = Date.now();
  for (const [key, entry] of challengeStore.entries()) {
    if (!entry || entry.expiresAt <= now) {
      challengeStore.delete(key);
    }
  }
  if (challengeStore.size > MAX_CHALLENGES) {
    const excess = challengeStore.size - MAX_CHALLENGES;
    let removed = 0;
    for (const key of challengeStore.keys()) {
      challengeStore.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
};

const saveChallenge = (key, data) => {
  pruneChallenges();
  challengeStore.set(key, {
    ...data,
    expiresAt: Date.now() + CHALLENGE_TTL_MS,
  });
};

const consumeChallenge = (key) => {
  const entry = challengeStore.get(key);
  challengeStore.delete(key);
  if (!entry || entry.expiresAt <= Date.now()) {
    return null;
  }
  return entry;
};

const isProduction = () => process.env.NODE_ENV === 'production';

const getAllowedOrigins = () => {
  const list = new Set([
    'https://profitnessglass.es',
    'https://www.profitnessglass.es',
  ]);
  if (process.env.WEBAUTHN_ORIGIN) {
    process.env.WEBAUTHN_ORIGIN.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((origin) => list.add(origin));
  }
  return list;
};

export const resolveRpConfig = (req) => {
  const rawOrigin = String(req.headers.origin || '').trim();
  const allowedOrigins = getAllowedOrigins();

  // Entorno local en desarrollo (http://localhost:*, http://127.0.0.1:*)
  if (!isProduction() && rawOrigin) {
    try {
      const parsed = new URL(rawOrigin);
      if (
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
        (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      ) {
        return {
          rpID: parsed.hostname,
          expectedOrigin: [parsed.origin],
        };
      }
    } catch {
      // ignorar URL inválida
    }
  }

  // Override explícito por entorno
  const envRpId = String(process.env.WEBAUTHN_RP_ID || '').trim();
  if (rawOrigin && allowedOrigins.has(rawOrigin)) {
    const parsed = new URL(rawOrigin);
    const rpID =
      envRpId ||
      (parsed.hostname === 'www.profitnessglass.es'
        ? 'profitnessglass.es'
        : parsed.hostname);
    const expectedOrigin =
      rpID === 'profitnessglass.es'
        ? ['https://profitnessglass.es', 'https://www.profitnessglass.es']
        : [rawOrigin];
    return { rpID, expectedOrigin };
  }

  const defaultRpId = envRpId || 'profitnessglass.es';
  const defaultOrigins = Array.from(allowedOrigins);
  return {
    rpID: defaultRpId,
    expectedOrigin: defaultOrigins,
  };
};

const buildDefaultPasskeyName = (userAgent = '') => {
  const parser = new UAParser(userAgent);
  const result = parser.getResult();
  const os = result.os?.name || '';
  const browser = result.browser?.name || '';
  const device = result.device?.model || result.device?.vendor || '';

  if (device && browser) return `${device} · ${browser}`.slice(0, 80);
  if (os && browser) return `${os} · ${browser}`.slice(0, 80);
  if (os) return os.slice(0, 80);
  if (browser) return browser.slice(0, 80);
  return 'Passkey';
};

const sanitizePasskeyName = (rawName, userAgent) => {
  if (typeof rawName !== 'string') return buildDefaultPasskeyName(userAgent);
  const cleaned = rawName.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 80);
  return cleaned || buildDefaultPasskeyName(userAgent);
};

export const parseTransports = (value) => {
  if (!value) return undefined;
  if (Array.isArray(value)) return value.filter((t) => typeof t === 'string');
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter((t) => typeof t === 'string') : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
};

const logPasskeyFailure = async (req, userId, reason) => {
  try {
    const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
    await logSecurityEvent({
      eventType: 'LOGIN_FAILED',
      ipAddress: getCleanClientIp(req),
      userId: userId || null,
      userAgent: req.headers['user-agent'] || 'Dispositivo desconocido',
      req,
      details: `Fallo en autenticación Passkey: ${String(reason).slice(0, 140)}`,
    });
  } catch {
    // no bloquear respuesta
  }
};

// GET /api/auth/passkeys
export const listPasskeys = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const passkeys = await UserPasskey.findAll({
      where: { user_id: userId },
      attributes: ['id', 'name', 'device_type', 'backed_up', 'transports', 'last_used_at', 'created_at'],
      order: [['created_at', 'DESC']],
    });
    res.json({ passkeys });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/passkeys/register/options
export const getRegistrationOptions = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const user = await User.findByPk(userId, {
      attributes: ['id', 'email', 'username', 'name'],
    });
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const existing = await UserPasskey.findAll({
      where: { user_id: userId },
      attributes: ['credential_id', 'transports'],
    });

    if (existing.length >= MAX_PASSKEYS_PER_USER) {
      return res.status(400).json({
        error: `Has alcanzado el límite de ${MAX_PASSKEYS_PER_USER} Passkeys. Elimina una antigua para añadir otra.`,
      });
    }

    const { rpID, expectedOrigin } = resolveRpConfig(req);
    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID,
      userID: new TextEncoder().encode(String(user.id)),
      userName: user.email || user.username,
      userDisplayName: user.name || user.username || user.email,
      attestationType: 'none',
      timeout: 60000,
      excludeCredentials: existing.map((item) => ({
        id: item.credential_id,
        transports: parseTransports(item.transports),
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });

    saveChallenge(`reg:${userId}`, {
      challenge: options.challenge,
      rpID,
      expectedOrigin,
    });

    res.json({ options });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/passkeys/register/verify
export const verifyRegistration = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { response, name } = req.body || {};
    if (!response || typeof response !== 'object') {
      return res.status(400).json({ error: 'Respuesta WebAuthn inválida.' });
    }

    const pending = consumeChallenge(`reg:${userId}`);
    if (!pending) {
      return res.status(400).json({ error: 'La solicitud ha caducado. Inténtalo de nuevo.' });
    }

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: pending.challenge,
        expectedOrigin: pending.expectedOrigin,
        expectedRPID: pending.rpID,
        requireUserVerification: false,
      });
    } catch (verifyErr) {
      return res.status(400).json({
        error: verifyErr?.message || 'No se pudo verificar la Passkey.',
      });
    }

    if (!verification.verified || !verification.registrationInfo) {
      return res.status(400).json({ error: 'No se pudo verificar la Passkey.' });
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;

    const alreadyExists = await UserPasskey.findOne({
      where: { credential_id: credential.id },
      attributes: ['id'],
    });
    if (alreadyExists) {
      return res.status(409).json({ error: 'Esta Passkey ya está registrada en tu cuenta.' });
    }

    const safeName = sanitizePasskeyName(name, req.headers['user-agent'] || '');
    const transports = Array.isArray(credential.transports) && credential.transports.length > 0
      ? credential.transports
      : parseTransports(response?.response?.transports) || null;

    const saved = await UserPasskey.create({
      user_id: userId,
      credential_id: credential.id,
      public_key: isoBase64URL.fromBuffer(credential.publicKey),
      counter: Number(credential.counter || 0),
      device_type: credentialDeviceType || 'singleDevice',
      backed_up: Boolean(credentialBackedUp),
      transports,
      name: safeName,
      last_used_at: null,
    });

    const user = await User.findByPk(userId, {
      attributes: ['id', 'email', 'username', 'name', 'role'],
    });
    if (user) {
      void notifySensitiveAccountAction({
        user,
        eventType: 'PASSKEY_ADDED',
        title: 'Nueva Passkey añadida',
        summary: `Se ha registrado la Passkey "${safeName}" en tu cuenta.`,
        details: `Passkey añadida: ${safeName} (${credentialDeviceType || 'singleDevice'})`,
        req,
        createInAppNotification: true,
      });
    }

    res.status(201).json({
      message: 'Passkey registrada correctamente.',
      passkey: {
        id: saved.id,
        name: saved.name,
        device_type: saved.device_type,
        backed_up: saved.backed_up,
        transports: saved.transports,
        last_used_at: saved.last_used_at,
        created_at: saved.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/auth/passkeys/:id
export const deletePasskey = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const passkeyId = Number(req.params.id);
    if (!Number.isInteger(passkeyId) || passkeyId <= 0) {
      return res.status(400).json({ error: 'ID de Passkey inválido.' });
    }

    const passkey = await UserPasskey.findOne({
      where: { id: passkeyId, user_id: userId },
    });
    if (!passkey) {
      return res.status(404).json({ error: 'Passkey no encontrada.' });
    }

    const deletedName = passkey.name;
    await passkey.destroy();

    const user = await User.findByPk(userId, {
      attributes: ['id', 'email', 'username', 'name', 'role'],
    });
    if (user) {
      void notifySensitiveAccountAction({
        user,
        eventType: 'PASSKEY_REMOVED',
        title: 'Passkey eliminada',
        summary: `Se ha eliminado la Passkey "${deletedName}" de tu cuenta.`,
        details: `Passkey eliminada: ${deletedName}`,
        req,
        createInAppNotification: true,
      });
    }

    res.json({ message: 'Passkey eliminada correctamente.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/passkeys/login/options
export const getAuthenticationOptions = async (req, res, next) => {
  try {
    const { email } = req.body || {};
    const { rpID, expectedOrigin } = resolveRpConfig(req);
    let allowCredentials;

    // Opcionalmente filtrar por usuario sin revelar si existe
    if (typeof email === 'string' && email.trim()) {
      const identifier = email.trim().toLowerCase();
      const user = await User.findOne({
        where: {
          [Op.or]: [{ email: identifier }, { username: identifier }],
        },
        attributes: ['id'],
      });
      if (user) {
        const passkeys = await UserPasskey.findAll({
          where: { user_id: user.id },
          attributes: ['credential_id', 'transports'],
        });
        if (passkeys.length > 0) {
          allowCredentials = passkeys.map((item) => ({
            id: item.credential_id,
            transports: parseTransports(item.transports),
          }));
        }
      }
    }

    const options = await generateAuthenticationOptions({
      rpID,
      timeout: 60000,
      userVerification: 'preferred',
      allowCredentials,
    });

    const challengeId = crypto.randomBytes(16).toString('hex');
    saveChallenge(`auth:${challengeId}`, {
      challenge: options.challenge,
      rpID,
      expectedOrigin,
    });

    res.json({ options, challengeId });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/passkeys/login/verify
export const verifyAuthentication = async (req, res, next) => {
  try {
    const { response, challengeId, rememberMe } = req.body || {};
    if (!response || typeof response !== 'object' || typeof response.id !== 'string') {
      return res.status(400).json({ error: 'Respuesta de Passkey inválida.' });
    }
    if (typeof challengeId !== 'string' || !challengeId) {
      return res.status(400).json({ error: 'Reto de autenticación inválido.' });
    }

    const pending = consumeChallenge(`auth:${challengeId}`);
    if (!pending) {
      return res.status(400).json({ error: 'La solicitud ha caducado. Inténtalo de nuevo.' });
    }

    const passkey = await UserPasskey.findOne({
      where: { credential_id: response.id },
      include: [{ model: User, as: 'user' }],
    });

    if (!passkey || !passkey.user) {
      void logPasskeyFailure(req, null, 'Credencial no registrada');
      return res.status(401).json({ error: 'Esta Passkey no está asociada a ninguna cuenta.' });
    }

    const user = passkey.user;

    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: pending.challenge,
        expectedOrigin: pending.expectedOrigin,
        expectedRPID: pending.rpID,
        credential: {
          id: passkey.credential_id,
          publicKey: isoBase64URL.toBuffer(passkey.public_key),
          counter: Number(passkey.counter || 0),
          transports: parseTransports(passkey.transports),
        },
        requireUserVerification: false,
      });
    } catch (verifyErr) {
      void logPasskeyFailure(req, user.id, verifyErr?.message || 'Firma inválida');
      return res.status(401).json({ error: 'No se pudo verificar la Passkey.' });
    }

    if (!verification.verified) {
      void logPasskeyFailure(req, user.id, 'Verificación negativa');
      return res.status(401).json({ error: 'No se pudo verificar la Passkey.' });
    }

    await passkey.update({
      counter: Number(verification.authenticationInfo.newCounter || 0),
      backed_up: Boolean(verification.authenticationInfo.credentialBackedUp),
      device_type: verification.authenticationInfo.credentialDeviceType || passkey.device_type,
      last_used_at: new Date(),
    });

    if (!user.is_verified) {
      return res.status(403).json({
        error: 'Cuenta no verificada. Verifica tu correo electrónico primero.',
        requiresVerification: true,
        email: user.email,
      });
    }

    const platform = req.headers['x-app-platform'] || 'web';
    let expiresIn = platform === 'native' || platform === 'pwa' ? '3650d' : '30d';
    if (rememberMe) expiresIn = '3650d';

    const payload = { userId: user.id, role: user.role };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });

    await createUserSession(user.id, token, req, 'passkey');
    await handleDailyLoginGamification(user);

    setAuthCookie(res, token);
    res.json({
      message: 'Inicio de sesión con Passkey exitoso.',
      token,
    });
  } catch (err) {
    next(err);
  }
};

export default {
  listPasskeys,
  getRegistrationOptions,
  verifyRegistration,
  deletePasskey,
  getAuthenticationOptions,
  verifyAuthentication,
};
