/* backend/controllers/sudoController.js */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import speakeasy from 'speakeasy';
import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import models from '../models/index.js';
import { generateVerificationCode, sendVerificationEmail } from '../services/emailService.js';
import { getCleanClientIp } from '../utils/ipGeo.js';
import { issueSudoToken, verifySudoTokenFromRequest } from '../middleware/requireSudo.js';
import { parseTransports, resolveRpConfig } from './passkeyController.js';

const { User, UserPasskey } = models;

const SUDO_CHALLENGE_TTL_MS = 5 * 60 * 1000;
const sudoPasskeyChallenges = new Map();

const pruneSudoChallenges = () => {
  const now = Date.now();
  for (const [k, v] of sudoPasskeyChallenges.entries()) {
    if (!v || v.expiresAt <= now) sudoPasskeyChallenges.delete(k);
  }
};

const logSudoEvent = async (req, userId, eventType, details) => {
  try {
    const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
    await logSecurityEvent({
      eventType,
      ipAddress: getCleanClientIp(req),
      userId,
      userAgent: req.headers['user-agent'] || 'Dispositivo desconocido',
      req,
      details,
    });
  } catch {
    // no bloquear flujo
  }
};

// GET /api/auth/sudo/methods
export const getSudoMethods = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const [user, passkeyCount] = await Promise.all([
      User.findByPk(userId, {
        attributes: ['id', 'email', 'password_hash', 'two_factor_enabled', 'two_factor_method'],
      }),
      UserPasskey.count({ where: { user_id: userId } }),
    ]);

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const active = verifySudoTokenFromRequest(req);

    res.json({
      hasPassword: Boolean(user.password_hash),
      twoFactorEnabled: Boolean(user.two_factor_enabled),
      twoFactorMethod: user.two_factor_enabled ? user.two_factor_method : null,
      hasPasskeys: passkeyCount > 0,
      email: user.email,
      sudoActive: Boolean(active),
      expiresAt: active?.exp ? active.exp * 1000 : null,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/sudo/email-code
export const sendSudoEmailCode = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const user = await User.findByPk(userId, {
      attributes: ['id', 'email', 'two_factor_enabled', 'two_factor_method'],
    });
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const code = generateVerificationCode();
    await user.update({
      verification_code: code,
      verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000),
    });

    await sendVerificationEmail(user.email, code);
    res.json({ message: 'Código de confirmación enviado a tu correo.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/sudo/verify-password
export const verifySudoPassword = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { password } = req.body || {};
    if (typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Introduce tu contraseña actual.' });
    }

    const user = await User.findByPk(userId, { attributes: ['id', 'password_hash'] });
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    if (!user.password_hash) {
      return res.status(400).json({
        error: 'Tu cuenta no tiene contraseña configurada. Usa Passkey o código por correo.',
      });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      void logSudoEvent(req, userId, 'SUDO_FAILED', 'Re-confirmación fallida (contraseña incorrecta)');
      return res.status(401).json({ error: 'Contraseña incorrecta.' });
    }

    const issued = issueSudoToken({ userId, sessionId: req.userSessionId, method: 'password' });
    void logSudoEvent(req, userId, 'SUDO_VERIFIED', 'Identidad re-confirmada con contraseña');
    res.json(issued);
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/sudo/verify-2fa
export const verifySudo2FA = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { code, method } = req.body || {};
    const cleanCode = String(code || '').replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      return res.status(400).json({ error: 'Introduce un código de 6 dígitos válido.' });
    }

    const user = await User.findByPk(userId, {
      attributes: [
        'id',
        'two_factor_enabled',
        'two_factor_method',
        'two_factor_secret',
        'verification_code',
        'verification_code_expires_at',
      ],
    });
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const useMethod = method === 'email' || (!user.two_factor_enabled || user.two_factor_method === 'email')
      ? 'email'
      : 'app';

    if (useMethod === 'app') {
      if (!user.two_factor_secret) {
        return res.status(400).json({ error: 'No tienes una app autenticadora configurada.' });
      }
      const verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: cleanCode,
        window: 1,
      });
      if (!verified) {
        void logSudoEvent(req, userId, 'SUDO_FAILED', 'Re-confirmación fallida (código TOTP inválido)');
        return res.status(401).json({ error: 'Código de autenticación incorrecto.' });
      }
      const issued = issueSudoToken({ userId, sessionId: req.userSessionId, method: '2fa_app' });
      void logSudoEvent(req, userId, 'SUDO_VERIFIED', 'Identidad re-confirmada con app 2FA');
      return res.json(issued);
    }

    // Método email (sirve también para cuentas sociales sin contraseña!)
    if (!user.verification_code || !user.verification_code_expires_at) {
      return res.status(400).json({ error: 'Primero solicita un código a tu correo.' });
    }
    if (new Date(user.verification_code_expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'El código ha caducado. Solicita uno nuevo.' });
    }

    const storedBuf = Buffer.from(String(user.verification_code));
    const inputBuf = Buffer.from(cleanCode);
    const matches = storedBuf.length === inputBuf.length && crypto.timingSafeEqual(storedBuf, inputBuf);
    if (!matches) {
      void logSudoEvent(req, userId, 'SUDO_FAILED', 'Re-confirmación fallida (código email inválido)');
      return res.status(401).json({ error: 'Código incorrecto.' });
    }

    await user.update({ verification_code: null, verification_code_expires_at: null });
    const issued = issueSudoToken({ userId, sessionId: req.userSessionId, method: 'email_code' });
    void logSudoEvent(req, userId, 'SUDO_VERIFIED', 'Identidad re-confirmada con código por correo');
    return res.json(issued);
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/sudo/passkey/options
export const getSudoPasskeyOptions = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const passkeys = await UserPasskey.findAll({
      where: { user_id: userId },
      attributes: ['credential_id', 'transports'],
    });
    if (passkeys.length === 0) {
      return res.status(400).json({ error: 'No tienes ninguna Passkey configurada.' });
    }

    const { rpID, expectedOrigin } = resolveRpConfig(req);
    const options = await generateAuthenticationOptions({
      rpID,
      timeout: 60000,
      userVerification: 'preferred',
      allowCredentials: passkeys.map((item) => ({
        id: item.credential_id,
        transports: parseTransports(item.transports),
      })),
    });

    pruneSudoChallenges();
    sudoPasskeyChallenges.set(`sudo:${userId}`, {
      challenge: options.challenge,
      rpID,
      expectedOrigin,
      expiresAt: Date.now() + SUDO_CHALLENGE_TTL_MS,
    });

    res.json({ options });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/sudo/passkey/verify
export const verifySudoPasskey = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { response } = req.body || {};
    if (!response || typeof response !== 'object' || typeof response.id !== 'string') {
      return res.status(400).json({ error: 'Respuesta de Passkey inválida.' });
    }

    const pending = sudoPasskeyChallenges.get(`sudo:${userId}`);
    sudoPasskeyChallenges.delete(`sudo:${userId}`);
    if (!pending || pending.expiresAt <= Date.now()) {
      return res.status(400).json({ error: 'La solicitud ha caducado. Inténtalo de nuevo.' });
    }

    const passkey = await UserPasskey.findOne({
      where: { credential_id: response.id, user_id: userId },
    });
    if (!passkey) {
      void logSudoEvent(req, userId, 'SUDO_FAILED', 'Re-confirmación fallida (Passkey ajena o desconocida)');
      return res.status(401).json({ error: 'Passkey no reconocida para tu cuenta.' });
    }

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
      void logSudoEvent(req, userId, 'SUDO_FAILED', `Re-confirmación Passkey fallida: ${verifyErr?.message || ''}`);
      return res.status(401).json({ error: 'No se pudo verificar la Passkey.' });
    }

    if (!verification.verified) {
      void logSudoEvent(req, userId, 'SUDO_FAILED', 'Re-confirmación Passkey negativa');
      return res.status(401).json({ error: 'No se pudo verificar la Passkey.' });
    }

    await passkey.update({
      counter: Number(verification.authenticationInfo.newCounter || 0),
      last_used_at: new Date(),
    });

    const issued = issueSudoToken({ userId, sessionId: req.userSessionId, method: 'passkey' });
    void logSudoEvent(req, userId, 'SUDO_VERIFIED', 'Identidad re-confirmada con Passkey');
    res.json(issued);
  } catch (err) {
    next(err);
  }
};

export default {
  getSudoMethods,
  sendSudoEmailCode,
  verifySudoPassword,
  verifySudo2FA,
  getSudoPasskeyOptions,
  verifySudoPasskey,
};
