/* backend/controllers/twoFactorController.js */
import speakeasy from 'speakeasy';
import qrcode from 'qrcode';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { UAParser } from 'ua-parser-js'; // Importación necesaria
import db from '../models/index.js';
import { generateVerificationCode, sendVerificationEmail } from '../services/emailService.js';
import { createNotification } from '../services/notificationService.js';
import { setAuthCookie } from '../utils/authCookies.js';
import { buildClientSessionFields } from '../utils/clientVersion.js';
import { getCleanClientIp, resolveGeoFromIp } from '../utils/ipGeo.js';
import { evaluateAndNotifyNewLogin, notifySensitiveAccountAction } from '../services/loginAlertService.js';

const { User, UserSession } = db;

/**
 * Genera un secreto temporal y código QR para configurar Google Authenticator.
 */
export const setupApp2FA = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const user = await User.findByPk(userId);

    // Generar secreto único asociado al nombre de la App
    const secret = speakeasy.generateSecret({
      name: `ProFitnessGlass (${user.email})`,
    });

    // Generar imagen QR
    const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url);

    res.json({
      secret: secret.base32, // El usuario lo necesita para confirmar
      qrCodeUrl, // Imagen para escanear
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Verifica el token TOTP y habilita 2FA modo App.
 */
export const verifyAndEnableApp = async (req, res, next) => {
  const { token, secret } = req.body; // 'secret' viene del paso anterior (frontend)
  const { userId } = req.user;

  try {
    // Aumentamos window a 2 para permitir un margen de +/- 60 segundos por desajuste de hora
    const verified = speakeasy.totp.verify({
      secret: secret,
      encoding: 'base32',
      token: token,
      window: 2,
    });

    if (!verified) {
      return res.status(400).json({ error: 'Código incorrecto. Inténtalo de nuevo.' });
    }

    // Guardar configuración
    await User.update(
      {
        two_factor_enabled: true,
        two_factor_method: 'app',
        two_factor_secret: secret,
        last_totp_slice: Math.floor(Date.now() / 30000) // Guardar slice actual
      },
      { where: { id: userId } }
    );

    createNotification(userId, {
      type: 'success',
      title: '2FA Activado',
      message: 'Has activado la autenticación en dos pasos mediante App Authenticator.'
    });

    const enabledUser = await User.findByPk(userId, { attributes: ['id', 'email', 'username', 'name', 'role'] });
    if (enabledUser) {
      void notifySensitiveAccountAction({
        user: enabledUser,
        eventType: '2FA_ENABLED',
        title: 'Verificación en dos pasos activada',
        summary: 'Has activado la autenticación en dos pasos mediante App Authenticator en tu cuenta.',
        details: 'Autenticación en dos pasos activada (App Authenticator).',
        req,
        createInAppNotification: false,
      });
    }

    res.json({ message: 'Autenticación en dos pasos (App) habilitada correctamente.' });
  } catch (error) {
    next(error);
  }
};

/**
 * Envía un código al email para configurar o verificar 2FA modo Email.
 */
export const sendEmailCode = async (req, res, next) => {
  try {
    let user;
    if (req.user && req.user.userId) {
      user = await User.findByPk(req.user.userId);
    } else if (req.body.email) {
      user = await User.findOne({ where: { email: req.body.email } });
    } else if (req.body.userId) {
      user = await User.findByPk(req.body.userId);
    }

    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const code = generateVerificationCode();
    await sendVerificationEmail(user.email, code);

    await user.update({
      verification_code: code,
      verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000), // 10 min
    });

    res.json({ message: 'Código enviado a tu correo electrónico.', email: user.email });
  } catch (error) {
    next(error);
  }
};

/**
 * Verifica el código de email y habilita 2FA modo Email.
 */
export const verifyAndEnableEmail = async (req, res, next) => {
  const { code } = req.body;
  const { userId } = req.user;

  try {
    const user = await User.findByPk(userId);

    if (
      !user.verification_code ||
      user.verification_code !== code ||
      new Date() > user.verification_code_expires_at
    ) {
      return res.status(400).json({ error: 'Código inválido o expirado.' });
    }

    await user.update({
      two_factor_enabled: true,
      two_factor_method: 'email',
      verification_code: null,
      two_factor_secret: null,
    });

    createNotification(userId, {
      type: 'success',
      title: '2FA Activado',
      message: 'Has activado la autenticación en dos pasos por Email.'
    });

    void notifySensitiveAccountAction({
      user,
      eventType: '2FA_ENABLED',
      title: 'Verificación en dos pasos activada',
      summary: 'Has activado la autenticación en dos pasos por correo electrónico en tu cuenta.',
      details: 'Autenticación en dos pasos activada (Email).',
      req,
      createInAppNotification: false,
    });

    res.json({ message: 'Autenticación en dos pasos (Email) habilitada correctamente.' });
  } catch (error) {
    next(error);
  }
};

/**
 * Deshabilita el 2FA.
 */
export const disable2FA = async (req, res, next) => {
  const { userId } = req.user;
  try {
    const account = await User.findByPk(userId, { attributes: ['id', 'email', 'username', 'name', 'role'] });
    if (account?.role === 'admin') {
      void notifySensitiveAccountAction({
        user: account,
        eventType: 'ADMIN_2FA_DISABLE_BLOCKED',
        title: 'Intento bloqueado de desactivar 2FA',
        summary: 'Se ha bloqueado un intento de desactivar la verificación en dos pasos en tu cuenta de administrador.',
        details: 'Intento bloqueado de desactivar 2FA en cuenta de administrador.',
        req,
        sendTelegramForAdmin: true,
      });
      return res.status(403).json({
        error: 'La verificación en dos pasos es obligatoria para cuentas de administrador y no se puede desactivar.',
        code: 'ADMIN_2FA_REQUIRED',
      });
    }

    await User.update(
      {
        two_factor_enabled: false,
        two_factor_method: null,
        two_factor_secret: null,
        last_totp_slice: null,
      },
      { where: { id: userId } }
    );

    if (account) {
      void notifySensitiveAccountAction({
        user: account,
        eventType: '2FA_DISABLED',
        title: 'Verificación en dos pasos desactivada',
        summary: 'Se ha desactivado la autenticación en dos pasos en tu cuenta. Tu cuenta ahora es menos segura.',
        details: 'Autenticación en dos pasos desactivada por el usuario.',
        req,
        createInAppNotification: false,
      });
    }

    createNotification(userId, {
      type: 'security',
      title: '2FA Desactivado',
      message: 'Has desactivado la autenticación en dos pasos. Tu cuenta es menos segura.',
      pushPurpose: 'service',
    });

    res.json({ message: 'Autenticación en dos pasos desactivada.' });
  } catch (error) {
    next(error);
  }
};

/**
 * Verifica el 2FA durante el proceso de LOGIN y emite el JWT final.
 */
export const verifyLogin2FA = async (req, res, next) => {
  const { userId, token, code } = req.body;

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

    let verified = false;
    let updates = {};

    if (user.two_factor_method === 'app') {
      if (!token) return res.status(400).json({ error: 'Código TOTP requerido.' });

      const currentSlice = Math.floor(Date.now() / 30000);

      if (user.last_totp_slice === currentSlice) {
        return res.status(400).json({
          error: 'Este código ya ha sido utilizado. Por favor, espera unos segundos.'
        });
      }

      verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: token,
        window: 2,
      });

      if (verified) {
        updates.last_totp_slice = currentSlice;
      }

    } else if (user.two_factor_method === 'email') {
      if (!code) return res.status(400).json({ error: 'Código de email requerido.' });
      if (
        user.verification_code === code &&
        new Date() < user.verification_code_expires_at
      ) {
        verified = true;
        updates.verification_code = null;
      }
    }

    if (!verified) {
      return res.status(401).json({ error: 'Código de verificación incorrecto.' });
    }

    if (Object.keys(updates).length > 0) {
      await user.update(updates);
    }

    const ip = getCleanClientIp(req) || 'IP desconocida';
    const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';
    const { country, city } = await resolveGeoFromIp(ip, req);

    const payload = { userId: user.id, role: user.role };
    const platform = req.headers['x-app-platform'] || 'web';
    const rememberMe = req.body.rememberMe === true || req.body.rememberMe === 'true';
    let expiresIn = (platform === 'native' || platform === 'pwa') ? '3650d' : '30d';
    if (rememberMe) expiresIn = '3650d';
    const jwtToken = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });

    // --- CREAR O ACTUALIZAR SESIÓN ---
    const parser = new UAParser(userAgent);
    const result = parser.getResult();
    const deviceType = result.device.type || 'desktop';
    const browserName = result.browser.name || 'Navegador desconocido';
    const osName = result.os.name || 'SO desconocido';
    const deviceName = `${browserName} en ${osName}`;

    // Buscar sesión existente para reutilizarla
    const existingSession = await UserSession.findOne({
      where: {
        user_id: user.id,
        device_name: deviceName,
        device_type: deviceType
      }
    });

    const clientFields = buildClientSessionFields(req);
    let activeSession = null;

    if (existingSession) {
      try {
        activeSession = await existingSession.update({
          token: jwtToken,
          ip_address: ip,
          country: country || null,
          city: city || null,
          ...clientFields,
          last_active: new Date()
        });
      } catch {
        activeSession = await existingSession.update({
          token: jwtToken,
          ip_address: ip,
          ...clientFields,
          last_active: new Date()
        });
      }
    } else {
      try {
        activeSession = await UserSession.create({
          user_id: user.id,
          token: jwtToken,
          device_type: deviceType,
          device_name: deviceName,
          ip_address: ip,
          country: country || null,
          city: city || null,
          ...clientFields,
          last_active: new Date()
        });
      } catch {
        activeSession = await UserSession.create({
          user_id: user.id,
          token: jwtToken,
          device_type: deviceType,
          device_name: deviceName,
          ip_address: ip,
          ...clientFields,
          last_active: new Date()
        });
      }
    }

    // Evaluar nuevo dispositivo/país + log LOGIN_SUCCESS (incluye botón «No fui yo» y Telegram admin)
    const sessionId = activeSession?.id || null;
    void (async () => {
      try {
        await evaluateAndNotifyNewLogin({
          userId: user.id,
          sessionId,
          deviceName,
          ipAddress: ip,
          userAgent,
          country,
          city,
          method: '2fa',
        });
      } catch (err) {
        console.error('Fallo al evaluar alerta de login 2FA:', err);
      }
      try {
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'LOGIN_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent,
          country,
          city,
          req,
          details: `Inicio de sesión exitoso (2FA) desde ${deviceName}`
        });
      } catch (err) {
        console.error('Error logging successful 2FA login:', err);
      }
    })();

    setAuthCookie(res, jwtToken);
    res.json({
      message: 'Verificación exitosa.',
      token: jwtToken,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        profile_image_url: user.profile_image_url,
        role: user.role
      }
    });

  } catch (error) {
    next(error);
  }
};

const twoFactorController = {
  setupApp2FA,
  verifyAndEnableApp,
  sendEmailCode,
  verifyAndEnableEmail,
  disable2FA,
  verifyLogin2FA
};

export default twoFactorController;