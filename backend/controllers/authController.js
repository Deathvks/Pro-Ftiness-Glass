/* backend/controllers/authController.js */
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { validationResult } from 'express-validator';
import { Op } from 'sequelize';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { UAParser } from 'ua-parser-js';
import models from '../models/index.js';
import { generateVerificationCode, sendVerificationEmail, sendPasswordResetEmail } from '../services/emailService.js';
import { EMAIL_CONSENT_VERSION, updateEmailConsents } from '../services/emailConsentService.js';
import { createNotification } from '../services/notificationService.js';
import { syncUserStreak, unlockBadge, addXp, DAILY_LOGIN_XP } from '../services/gamificationService.js';

import { setAuthCookie, clearAuthCookie } from '../utils/authCookies.js';
import { buildClientSessionFields } from '../utils/clientVersion.js';
import { getCleanClientIp, resolveGeoFromIp, formatLocationLabel } from '../utils/ipGeo.js';
import { checkPwnedPassword, formatPwnedPasswordError } from '../utils/pwnedPasswords.js';
import { emitToAdminsThrottled } from '../services/socketBus.js';
import {
  evaluateAndNotifyNewLogin,
  verifySecurityAlertToken,
  revokeUserSessions,
  issuePasswordResetTokenForUser,
  notifySensitiveAccountAction,
} from '../services/loginAlertService.js';

const { User, UserSession } = models;

const bindVerificationCodeToEmail = (email, code) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(JSON.stringify([email, code])).digest('hex');

// Inicializar cliente de Google
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// --- HELPER PARA RESOLVER REFERIDOS ---
const resolveReferral = async (code) => {
  if (!code) return null;
  try {
    const referrer = await User.findOne({ where: { referral_code: code } });
    return referrer ? referrer.id : null;
  } catch (err) {
    console.error("Error resolviendo referido:", err);
    return null;
  }
};

const linkReferrerIfEligible = (user, referrerId) => {
  if (!user || user.referred_by || !referrerId) return false;
  if (Number(referrerId) === Number(user.id)) return false;
  user.referred_by = referrerId;
  return true;
};

const awardMutualReferralBonus = async (user) => {
  if (!user?.referred_by || !user?.id) return;
  try {
    const { grantMutualReferralBonus } = await import('../services/challengeService.js');
    await grantMutualReferralBonus(user.referred_by, user);
  } catch (err) {
    console.error("Error otorgando bono mutuo por referido:", err);
  }
};

// --- HELPER PARA CREAR O ACTUALIZAR SESIÓN ---
const createUserSession = async (userId, token, req, method = 'password') => {
  try {
    const ip = getCleanClientIp(req) || 'IP desconocida';
    const userAgent = req.headers['user-agent'] || '';

    const parser = new UAParser(userAgent);
    const result = parser.getResult();

    const reqPlatform = req.headers['x-app-platform'];
    let deviceType = result.device.type || 'desktop';
    if (reqPlatform === 'native') deviceType = 'app';
    else if (reqPlatform === 'pwa') deviceType = 'pwa';

    const browserName = result.browser.name || 'Navegador desconocido';
    const osName = result.os.name || 'SO desconocido';
    const deviceName = `${browserName} en ${osName}`;

    const { country, city } = await resolveGeoFromIp(ip, req);

    // Limpieza de sesiones caducadas
    try {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      await UserSession.destroy({
        where: {
          user_id: userId,
          last_active: { [Op.lt]: thirtyDaysAgo }
        }
      });
    } catch (e) {}

    const baseSessionData = {
      user_id: userId,
      token: token,
      device_type: deviceType,
      device_name: deviceName,
      ip_address: ip,
      ...buildClientSessionFields(req),
      last_active: new Date()
    };

    let createdSession = null;
    try {
      createdSession = await UserSession.create({
        ...baseSessionData,
        country: country || null,
        city: city || null,
      });
    } catch (colErr) {
      // Fallback defensivo si country/city aún no han sido migradas
      createdSession = await UserSession.create(baseSessionData);
    }

    emitToAdminsThrottled('admin_users_updated', { userId, reason: 'login' }, 2500);

    // AUDITORÍA DE SEGURIDAD: Log de éxito + evaluación de nuevo dispositivo/país
    const sessionId = createdSession?.id || null;
    void (async () => {
      try {
        await evaluateAndNotifyNewLogin({
          userId,
          sessionId,
          deviceName,
          ipAddress: ip,
          userAgent,
          country,
          city,
          method,
        });
      } catch (err) {
        console.error('Error evaluando alerta de nuevo login:', err);
      }
      try {
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'LOGIN_SUCCESS',
          ipAddress: ip,
          userId,
          userAgent,
          country,
          city,
          req,
          details: `Inicio de sesión exitoso desde ${deviceName}`
        });
      } catch (err) {
        console.error('Error logging successful login:', err);
      }
    })();
  } catch (error) {
    console.error('Error al gestionar la sesión del usuario:', error);
  }
};

// --- HELPER PARA GAMIFICACIÓN DIARIA ---
const handleDailyLoginGamification = async (user) => {
  try {
    const now = new Date();
    const today = now.toISOString().split('T')[0];

    const lastSeenDate = user.lastSeen
      ? new Date(user.lastSeen).toISOString().split('T')[0]
      : null;

    await user.update({ lastSeen: now });

    // Sincronizar racha de entrenamiento: si lleva más de 1 día sin entrenar, se pone a 0
    await syncUserStreak(user, today);

    if (lastSeenDate === today) return;

    const badgeResult = await unlockBadge(user.id, 'first_login');

    if (!badgeResult.unlocked) {
      await addXp(user.id, DAILY_LOGIN_XP, 'Login diario');
    }
  } catch (gError) {
    console.error('Error gamificación en login:', gError);
  }
};

// --- FUNCIONES DE AUTENTICACIÓN ---

export const loginUser = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    console.warn(`[Auth Validation Failed - Login] IP: ${req.ip}`, errors.array());
    return res.status(400).json({ errors: errors.array() });
  }

  let { email, password, rememberMe } = req.body;
  const identifier = email.toLowerCase().trim();

  try {
    let user;
    try {
      user = await User.findOne({ 
        where: { 
          [Op.or]: [
            { email: identifier },
            { username: identifier }
          ]
        } 
      });
    } catch (dbError) {
      return next(dbError);
    }

    if (!user) {
      void (async () => {
        try {
          const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
          await logSecurityEvent({
            eventType: 'LOGIN_FAILED',
            ipAddress: getCleanClientIp(req),
            userId: null,
            userAgent: req.headers['user-agent'] || 'Dispositivo desconocido',
            req,
            details: `Intento de inicio de sesión para cuenta inexistente: ${identifier.slice(0, 100)}`
          });
        } catch (err) {
          console.error('Error logging unknown account login attempt:', err);
        }
      })();
      return res.status(404).json({ error: 'La cuenta no existe.' });
    }

    if (!user.password_hash) {
      if (user.google_id) return res.status(400).json({ error: 'Esta cuenta se creó con Google. Por favor, inicia sesión con Google.' });
      if (user.discord_id) return res.status(400).json({ error: 'Esta cuenta se creó con Discord. Por favor, inicia sesión con Discord.' });
      if (user.facebook_id) return res.status(400).json({ error: 'Esta cuenta se creó con Facebook. Por favor, inicia sesión con Facebook.' });
      if (user.x_id) return res.status(400).json({ error: 'Esta cuenta se creó con X. Por favor, inicia sesión con X.' });
      if (user.github_id) return res.status(400).json({ error: 'Esta cuenta se creó con GitHub. Por favor, inicia sesión con GitHub.' });
      if (user.spotify_id) return res.status(400).json({ error: 'Esta cuenta se creó con Spotify. Por favor, inicia sesión con Spotify.' });
      return res.status(400).json({ error: 'La cuenta no tiene contraseña configurada.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      try {
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'LOGIN_FAILED',
          ipAddress: getCleanClientIp(req),
          userId: user.id,
          userAgent: req.headers['user-agent'] || 'Dispositivo desconocido',
          req,
          details: `Intento de inicio de sesión fallido para el usuario ${user.email}`
        });
      } catch (err) {
        console.error("Error logging failed login:", err);
      }
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    if (!user.is_verified) {
      const verificationCode = generateVerificationCode();
      sendVerificationEmail(email, verificationCode).catch(emailError => {
        console.error(`Error enviando email de verificación a ${email} durante login:`, emailError);
      });

      try {
        await user.update({
          verification_code: verificationCode,
          verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000),
        });
      } catch (updateError) {
        console.error(`Error actualizando código de verificación para ${email}:`, updateError);
      }

      return res.status(403).json({ error: 'Cuenta no verificada. Se ha enviado un nuevo código.', requiresVerification: true, email: email });
    }

    if (user.two_factor_enabled) {
      if (user.two_factor_method === 'email') {
        const code = generateVerificationCode();
        try {
          await sendVerificationEmail(user.email, code);
        } catch (emailError) {}

        await user.update({
          verification_code: code,
          verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000)
        });
      }

      return res.json({
        requires2FA: true,
        userId: user.id,
        method: user.two_factor_method
      });
    }

    const platform = req.headers['x-app-platform'] || 'web';
    let expiresIn = (platform === 'native' || platform === 'pwa') ? '3650d' : '30d';
    if (rememberMe) expiresIn = '3650d';

    const payload = { userId: user.id, role: user.role };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });

    await createUserSession(user.id, token, req, 'password');
    await handleDailyLoginGamification(user);

    setAuthCookie(res, token);
    res.json({ message: 'Inicio de sesión exitoso.', token });

  } catch (error) {
    next(error);
  }
};

export const googleLogin = async (req, res, next) => {
  const { token, referralCode } = req.body;

  if (!token) return res.status(400).json({ error: 'Se requiere el token de Google.' });

  try {
    let googleUser = {};

    try {
      const allowedAudiences = [
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_IOS_CLIENT_ID,
        process.env.GOOGLE_ANDROID_CLIENT_ID
      ].filter(Boolean);
      const ticket = await client.verifyIdToken({
        idToken: token,
        audience: allowedAudiences.length > 0 ? allowedAudiences : process.env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      googleUser = {
        email: payload.email.toLowerCase().trim(),
        name: payload.name,
        googleId: payload.sub,
        picture: payload.picture
      };
    } catch (idTokenError) {
      try {
        const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Token inválido');

        const data = await response.json();
        googleUser = {
          email: data.email.toLowerCase().trim(),
          name: data.name,
          googleId: data.sub,
          picture: data.picture
        };
      } catch (accessTokenError) {
        return res.status(401).json({ error: 'Token de Google inválido.' });
      }
    }

    const { email, name, googleId, picture } = googleUser;
    let user = await User.findOne({ where: { email } });
    
    // Resolvemos el referido independientemente de si el usuario ya existía o no
    const referred_by = await resolveReferral(referralCode);
    let shouldGrantReferralBonus = false;

    if (user) {
      if (!user.google_id) {
        return res.status(409).json({ error: 'Este correo ya está registrado. Por favor, inicia sesión con tu contraseña.' });
      }

      let updated = false;

      if (!user.is_verified) {
        user.is_verified = true;
        user.verification_code = null;
        updated = true;
      }
      
      if (picture && (!user.profile_image_url || user.profile_image_url.startsWith('http'))) {
        if (user.profile_image_url !== picture) {
            user.profile_image_url = picture;
            updated = true;
        }
      }
      
      // Si el usuario existía pero NO tenía referidor asignado, se lo asignamos ahora
      if (linkReferrerIfEligible(user, referred_by)) {
        updated = true;
        shouldGrantReferralBonus = true;
      }

      if (updated) await user.save();

      if (user.two_factor_enabled) {
        if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);
        if (user.two_factor_method === 'email') {
          const code = generateVerificationCode();
          try {
            await sendVerificationEmail(user.email, code);
          } catch (e) {}

          await user.update({
            verification_code: code,
            verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000)
          });
        }
        return res.json({ requires2FA: true, userId: user.id, method: user.two_factor_method });
      }

    } else {
      let baseUsername = email.split('@')[0].replace(/[^a-zA-Z0-9_.-]/g, '');
      let username = baseUsername;
      let counter = 1;

      while (await User.findOne({ where: { username } })) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      user = await User.create({
        name: name || baseUsername,
        username: username,
        email: email,
        password_hash: null,
        google_id: googleId,
        profile_image_url: picture,
        is_verified: true,
        role: 'user',
        referred_by
      });
      if (user.referred_by) shouldGrantReferralBonus = true;

      createNotification(user.id, {
        type: 'success',
        title: '¡Bienvenido!',
        message: 'Gracias por registrarte en Pro Fitness Glass con Google.'
      });
      
      try {
        let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
        if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
        const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'REGISTER_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: `Registro exitoso con Google`
        });
      } catch (err) {
        console.error("Error logging successful register:", err);
      }
    }

    const platform = req.headers['x-app-platform'] || 'web';
    const expiresIn = (platform === 'native' || platform === 'pwa') ? '3650d' : '30d';

    const appPayload = { userId: user.id, role: user.role };
    const appToken = jwt.sign(appPayload, process.env.JWT_SECRET, { expiresIn });

    await createUserSession(user.id, appToken, req, 'google');
    await handleDailyLoginGamification(user);
    if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);

    let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
    if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
    const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';

    createNotification(user.id, {
      type: 'warning',
      title: 'Inicio de sesión (Google)',
      message: 'Se ha iniciado sesión con Google.',
      data: { ip, userAgent, date: new Date() }
    });

    try {
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'LOGIN_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: 'Inicio de sesi\u00f3n exitoso con google'
        });
      } catch (err) {
        console.error("Error logging successful google:", err);
      }
      setAuthCookie(res, appToken);
      res.json({
      message: 'Inicio de sesión con Google exitoso.',
      token: appToken,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        profile_image_url: user.profile_image_url,
        is_verified: user.is_verified
      }
    });

  } catch (error) {
    res.status(401).json({ error: 'Fallo en la autenticación con Google.' });
  }
};

export const discordLogin = async (req, res, next) => {
  const { token, referralCode } = req.body;

  if (!token) return res.status(400).json({ error: 'Se requiere el token de Discord.' });

  try {
    const response = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!response.ok) throw new Error('Token inválido');

    const discordUser = await response.json();

    if (!discordUser.email) return res.status(400).json({ error: 'Se requiere acceso al email de Discord.' });

    const email = discordUser.email.toLowerCase().trim();
    const discordId = discordUser.id;
    const picture = discordUser.avatar ? `https://cdn.discordapp.com/avatars/${discordId}/${discordUser.avatar}.png` : null;

    let user = await User.findOne({ where: { email } });
    
    // Resolvemos el referido independientemente
    const referred_by = await resolveReferral(referralCode);
    let shouldGrantReferralBonus = false;

    if (user) {
      if (!user.discord_id) return res.status(409).json({ error: 'Este correo ya está registrado. Por favor, inicia sesión con tu contraseña.' });

      let updated = false;

      if (!user.is_verified) {
        user.is_verified = true;
        user.verification_code = null;
        updated = true;
      }
      
      if (picture && (!user.profile_image_url || user.profile_image_url.startsWith('http'))) {
        if (user.profile_image_url !== picture) {
            user.profile_image_url = picture;
            updated = true;
        }
      }
      
      // Inyección de referido si aplica
      if (linkReferrerIfEligible(user, referred_by)) {
        updated = true;
        shouldGrantReferralBonus = true;
      }

      if (updated) await user.save();

      if (user.two_factor_enabled) {
        if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);
        if (user.two_factor_method === 'email') {
          const code = generateVerificationCode();
          try { await sendVerificationEmail(user.email, code); } catch (e) {}

          await user.update({
            verification_code: code,
            verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000)
          });
        }
        return res.json({ requires2FA: true, userId: user.id, method: user.two_factor_method });
      }

    } else {
      let baseUsername = (discordUser.global_name || discordUser.username).replace(/[^a-zA-Z0-9_.-]/g, '');
      if(!baseUsername) baseUsername = email.split('@')[0].replace(/[^a-zA-Z0-9_.-]/g, '');
      let username = baseUsername;
      let counter = 1;

      while (await User.findOne({ where: { username } })) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      user = await User.create({
        name: discordUser.global_name || discordUser.username || baseUsername,
        username: username,
        email: email,
        password_hash: null,
        discord_id: discordId,
        profile_image_url: picture,
        is_verified: true,
        role: 'user',
        referred_by
      });
      if (user.referred_by) shouldGrantReferralBonus = true;

      createNotification(user.id, {
        type: 'success',
        title: '¡Bienvenido!',
        message: 'Gracias por registrarte en Pro Fitness Glass con Discord.'
      });
      
      try {
        let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
        if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
        const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'REGISTER_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: `Registro exitoso con Discord`
        });
      } catch (err) {
        console.error("Error logging successful register:", err);
      }
    }

    const platform = req.headers['x-app-platform'] || 'web';
    const expiresIn = (platform === 'native' || platform === 'pwa') ? '3650d' : '30d';

    const appPayload = { userId: user.id, role: user.role };
    const appToken = jwt.sign(appPayload, process.env.JWT_SECRET, { expiresIn });

    await createUserSession(user.id, appToken, req, 'discord');
    await handleDailyLoginGamification(user);
    if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);

    let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
    if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
    const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';

    createNotification(user.id, {
      type: 'warning',
      title: 'Inicio de sesión (Discord)',
      message: 'Se ha iniciado sesión con Discord.',
      data: { ip, userAgent, date: new Date() }
    });

    try {
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'LOGIN_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: 'Inicio de sesi\u00f3n exitoso con discord'
        });
      } catch (err) {
        console.error("Error logging successful discord:", err);
      }
      setAuthCookie(res, appToken);
      res.json({
      message: 'Inicio de sesión con Discord exitoso.',
      token: appToken,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        profile_image_url: user.profile_image_url,
        is_verified: user.is_verified
      }
    });

  } catch (error) {
    res.status(401).json({ error: 'Fallo en la autenticación con Discord.' });
  }
};

export const facebookLogin = async (req, res, next) => {
  const { token, referralCode } = req.body;

  if (!token) return res.status(400).json({ error: 'Se requiere el token de Facebook.' });

  try {
    const response = await fetch(`https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token=${token}`);
    
    if (!response.ok) throw new Error('Token inválido');

    const fbUser = await response.json();

    if (!fbUser.email) return res.status(400).json({ error: 'Se requiere acceso al email de Facebook.' });

    const email = fbUser.email.toLowerCase().trim();
    const facebookId = fbUser.id;
    const picture = fbUser.picture?.data?.url || null;

    let user = await User.findOne({ where: { email } });
    const referred_by = await resolveReferral(referralCode);
    let shouldGrantReferralBonus = false;

    if (user) {
      if (!user.facebook_id) return res.status(409).json({ error: 'Este correo ya está registrado. Por favor, inicia sesión con tu contraseña.' });

      let updated = false;

      if (!user.is_verified) {
        user.is_verified = true;
        user.verification_code = null;
        updated = true;
      }
      
      if (picture && (!user.profile_image_url || user.profile_image_url.startsWith('http'))) {
        if (user.profile_image_url !== picture) {
            user.profile_image_url = picture;
            updated = true;
        }
      }
      
      if (linkReferrerIfEligible(user, referred_by)) {
        updated = true;
        shouldGrantReferralBonus = true;
      }

      if (updated) await user.save();

      if (user.two_factor_enabled) {
        if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);
        if (user.two_factor_method === 'email') {
          const code = generateVerificationCode();
          try { await sendVerificationEmail(user.email, code); } catch (e) {}

          await user.update({
            verification_code: code,
            verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000)
          });
        }
        return res.json({ requires2FA: true, userId: user.id, method: user.two_factor_method });
      }

    } else {
      let baseUsername = fbUser.name.replace(/[^a-zA-Z0-9_.-]/g, '');
      if(!baseUsername) baseUsername = email.split('@')[0].replace(/[^a-zA-Z0-9_.-]/g, '');
      let username = baseUsername;
      let counter = 1;

      while (await User.findOne({ where: { username } })) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      user = await User.create({
        name: fbUser.name || baseUsername,
        username: username,
        email: email,
        password_hash: null,
        facebook_id: facebookId,
        profile_image_url: picture,
        is_verified: true,
        role: 'user',
        referred_by
      });
      if (user.referred_by) shouldGrantReferralBonus = true;

      createNotification(user.id, {
        type: 'success',
        title: '¡Bienvenido!',
        message: 'Gracias por registrarte en Pro Fitness Glass con Facebook.'
      });
      
      try {
        let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
        if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
        const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'REGISTER_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: `Registro exitoso con Facebook`
        });
      } catch (err) {
        console.error("Error logging successful register:", err);
      }
    }

    const platform = req.headers['x-app-platform'] || 'web';
    const expiresIn = (platform === 'native' || platform === 'pwa') ? '3650d' : '30d';

    const appPayload = { userId: user.id, role: user.role };
    const appToken = jwt.sign(appPayload, process.env.JWT_SECRET, { expiresIn });

    await createUserSession(user.id, appToken, req, 'facebook');
    await handleDailyLoginGamification(user);
    if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);

    let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
    if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
    const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';

    createNotification(user.id, {
      type: 'warning',
      title: 'Inicio de sesión (Facebook)',
      message: 'Se ha iniciado sesión con Facebook.',
      data: { ip, userAgent, date: new Date() }
    });

    try {
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'LOGIN_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: 'Inicio de sesi\u00f3n exitoso con facebook'
        });
      } catch (err) {
        console.error("Error logging successful facebook:", err);
      }
      setAuthCookie(res, appToken);
      res.json({
      message: 'Inicio de sesión con Facebook exitoso.',
      token: appToken,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        profile_image_url: user.profile_image_url,
        is_verified: user.is_verified
      }
    });

  } catch (error) {
    res.status(401).json({ error: 'Fallo en la autenticación con Facebook.' });
  }
};

export const xLogin = async (req, res, next) => {
  const { code, redirectUri, codeVerifier, referralCode } = req.body;

  if (!code) return res.status(400).json({ error: 'Se requiere el código de autorización de X.' });

  try {
    const basicAuth = Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString('base64');
    
    const tokenResponse = await fetch('https://api.twitter.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${basicAuth}`
      },
      body: new URLSearchParams({
        code,
        grant_type: 'authorization_code',
        client_id: process.env.X_CLIENT_ID,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier || 'challenge'
      })
    });

    if (!tokenResponse.ok) throw new Error('El código de autorización es inválido o ha expirado.');

    const { access_token } = await tokenResponse.json();

    const userResponse = await fetch('https://api.twitter.com/2/users/me?user.fields=profile_image_url', {
      headers: { Authorization: `Bearer ${access_token}` }
    });

    if (!userResponse.ok) throw new Error('Error al obtener perfil de X');

    const { data: xUser } = await userResponse.json();

    const email = `${xUser.username}@x-auth.local`.toLowerCase().trim();
    const xId = xUser.id;
    const picture = xUser.profile_image_url ? xUser.profile_image_url.replace('_normal', '') : null;

    let user = await User.findOne({ where: { x_id: xId } });
    if (!user) user = await User.findOne({ where: { email } });
    
    const referred_by = await resolveReferral(referralCode);
    let shouldGrantReferralBonus = false;

    if (user) {
      if (!user.x_id) {
        user.x_id = xId;
      }

      let updated = false;

      if (!user.is_verified) {
        user.is_verified = true;
        user.verification_code = null;
        updated = true;
      }
      
      if (picture && (!user.profile_image_url || user.profile_image_url.startsWith('http'))) {
        if (user.profile_image_url !== picture) {
            user.profile_image_url = picture;
            updated = true;
        }
      }
      
      if (linkReferrerIfEligible(user, referred_by)) {
        updated = true;
        shouldGrantReferralBonus = true;
      }

      // IMPORTANTE: Para guardar x_id o referidos u otras cosas.
      await user.save();

      if (user.two_factor_enabled) {
        if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);
        if (user.two_factor_method === 'email') {
          const codeStr = generateVerificationCode();
          try { await sendVerificationEmail(user.email, codeStr); } catch (e) {}

          await user.update({
            verification_code: codeStr,
            verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000)
          });
        }
        return res.json({ requires2FA: true, userId: user.id, method: user.two_factor_method });
      }

    } else {
      let baseUsername = xUser.username.replace(/[^a-zA-Z0-9_.-]/g, '');
      let username = baseUsername;
      let counter = 1;

      while (await User.findOne({ where: { username } })) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      user = await User.create({
        name: xUser.name || baseUsername,
        username: username,
        email: email,
        password_hash: null,
        x_id: xId,
        profile_image_url: picture,
        is_verified: true,
        role: 'user',
        referred_by
      });
      if (user.referred_by) shouldGrantReferralBonus = true;

      createNotification(user.id, {
        type: 'success',
        title: '¡Bienvenido!',
        message: 'Gracias por registrarte en Pro Fitness Glass con X.'
      });
      
      try {
        let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
        if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
        const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'REGISTER_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: `Registro exitoso con X`
        });
      } catch (err) {
        console.error("Error logging successful register:", err);
      }
    }

    const platform = req.headers['x-app-platform'] || 'web';
    const expiresIn = (platform === 'native' || platform === 'pwa') ? '3650d' : '30d';

    const appPayload = { userId: user.id, role: user.role };
    const appToken = jwt.sign(appPayload, process.env.JWT_SECRET, { expiresIn });

    await createUserSession(user.id, appToken, req, 'x');
    await handleDailyLoginGamification(user);
    if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);

    let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
    if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
    const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';

    createNotification(user.id, {
      type: 'warning',
      title: 'Inicio de sesión (X)',
      message: 'Se ha iniciado sesión con X.',
      data: { ip, userAgent, date: new Date() }
    });

    try {
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'LOGIN_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: 'Inicio de sesi\u00f3n exitoso con x'
        });
      } catch (err) {
        console.error("Error logging successful x:", err);
      }
      setAuthCookie(res, appToken);
      res.json({
      message: 'Inicio de sesión con X exitoso.',
      token: appToken,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        profile_image_url: user.profile_image_url,
        is_verified: user.is_verified
      }
    });

  } catch (error) {
    res.status(401).json({ error: 'Fallo en la autenticación con X.' });
  }
};

export const githubLogin = async (req, res, next) => {
  const { code, redirectUri, clientId, referralCode } = req.body;

  if (!code) return res.status(400).json({ error: 'Se requiere el código de autorización de GitHub.' });

  const useMobileApp =
    Boolean(clientId) &&
    Boolean(process.env.GITHUB_MOBILE_CLIENT_ID) &&
    clientId === process.env.GITHUB_MOBILE_CLIENT_ID &&
    Boolean(process.env.GITHUB_MOBILE_CLIENT_SECRET);

  const resolvedClientId = useMobileApp
    ? process.env.GITHUB_MOBILE_CLIENT_ID
    : process.env.GITHUB_CLIENT_ID;
  const resolvedClientSecret = useMobileApp
    ? process.env.GITHUB_MOBILE_CLIENT_SECRET
    : process.env.GITHUB_CLIENT_SECRET;

  try {
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        client_id: resolvedClientId,
        client_secret: resolvedClientSecret,
        code,
        ...(redirectUri ? { redirect_uri: redirectUri } : {})
      })
    });

    const tokenData = await tokenResponse.json();

    if (tokenData.error) throw new Error(tokenData.error_description || 'Error obteniendo token de GitHub');

    const { access_token } = tokenData;

    const userResponse = await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${access_token}` }
    });

    if (!userResponse.ok) throw new Error('Error al obtener perfil de GitHub');

    const githubUser = await userResponse.json();

    let email = githubUser.email;
    
    if (!email) {
      const emailsResponse = await fetch('https://api.github.com/user/emails', {
        headers: { Authorization: `Bearer ${access_token}` }
      });
      const emails = await emailsResponse.json();
      email = emails.find(e => e.primary)?.email || emails[0]?.email;
    }

    if (!email) return res.status(400).json({ error: 'Se requiere acceso al email de GitHub.' });

    email = email.toLowerCase().trim();
    const githubId = githubUser.id.toString();
    const picture = githubUser.avatar_url || null;

    let user = await User.findOne({ where: { email } });
    const referred_by = await resolveReferral(referralCode);
    let shouldGrantReferralBonus = false;

    if (user) {
      if (!user.github_id) return res.status(409).json({ error: 'Este correo ya está registrado. Por favor, inicia sesión con tu contraseña.' });

      let updated = false;

      if (!user.is_verified) {
        user.is_verified = true;
        user.verification_code = null;
        updated = true;
      }
      
      if (picture && (!user.profile_image_url || user.profile_image_url.startsWith('http'))) {
        if (user.profile_image_url !== picture) {
            user.profile_image_url = picture;
            updated = true;
        }
      }
      
      if (linkReferrerIfEligible(user, referred_by)) {
        updated = true;
        shouldGrantReferralBonus = true;
      }

      if (updated) await user.save();

      if (user.two_factor_enabled) {
        if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);
        if (user.two_factor_method === 'email') {
          const codeStr = generateVerificationCode();
          try { await sendVerificationEmail(user.email, codeStr); } catch (e) {}

          await user.update({
            verification_code: codeStr,
            verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000)
          });
        }
        return res.json({ requires2FA: true, userId: user.id, method: user.two_factor_method });
      }

    } else {
      let baseUsername = (githubUser.login || email.split('@')[0]).replace(/[^a-zA-Z0-9_.-]/g, '');
      let username = baseUsername;
      let counter = 1;

      while (await User.findOne({ where: { username } })) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      user = await User.create({
        name: githubUser.name || baseUsername,
        username: username,
        email: email,
        password_hash: null,
        github_id: githubId,
        profile_image_url: picture,
        is_verified: true,
        role: 'user',
        referred_by
      });
      if (user.referred_by) shouldGrantReferralBonus = true;

      createNotification(user.id, {
        type: 'success',
        title: '¡Bienvenido!',
        message: 'Gracias por registrarte en Pro Fitness Glass con GitHub.'
      });
      
      try {
        let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
        if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
        const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'REGISTER_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: `Registro exitoso con GitHub`
        });
      } catch (err) {
        console.error("Error logging successful register:", err);
      }
    }

    const platform = req.headers['x-app-platform'] || 'web';
    const expiresIn = (platform === 'native' || platform === 'pwa') ? '3650d' : '30d';

    const appPayload = { userId: user.id, role: user.role };
    const appToken = jwt.sign(appPayload, process.env.JWT_SECRET, { expiresIn });

    await createUserSession(user.id, appToken, req, 'github');
    await handleDailyLoginGamification(user);
    if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);

    let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
    if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
    const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';

    createNotification(user.id, {
      type: 'warning',
      title: 'Inicio de sesión (GitHub)',
      message: 'Se ha iniciado sesión con GitHub.',
      data: { ip, userAgent, date: new Date() }
    });

    try {
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'LOGIN_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: 'Inicio de sesi\u00f3n exitoso con github'
        });
      } catch (err) {
        console.error("Error logging successful github:", err);
      }
      setAuthCookie(res, appToken);
      res.json({
      message: 'Inicio de sesión con GitHub exitoso.',
      token: appToken,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        profile_image_url: user.profile_image_url,
        is_verified: user.is_verified
      }
    });

  } catch (error) {
    res.status(401).json({ error: 'Fallo en la autenticación con GitHub.' });
  }
};

export const spotifyLogin = async (req, res, next) => {
  const { code, redirectUri, referralCode } = req.body;

  if (!code || !redirectUri) return res.status(400).json({ error: 'Se requiere el código de autorización y la URI de Spotify.' });

  try {
    const basicAuth = Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString('base64');

    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${basicAuth}`
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri
      })
    });

    const tokenData = await tokenResponse.json();

    if (tokenData.error) throw new Error(tokenData.error_description || 'Error obteniendo token de Spotify');

    const { access_token } = tokenData;

    const userResponse = await fetch('https://api.spotify.com/v1/me', {
      headers: { Authorization: `Bearer ${access_token}` }
    });

    if (!userResponse.ok) throw new Error('Error al obtener perfil de Spotify');

    const spotifyUser = await userResponse.json();

    let email = spotifyUser.email;
    if (!email) return res.status(400).json({ error: 'Se requiere acceso al email de Spotify.' });

    email = email.toLowerCase().trim();
    const spotifyId = spotifyUser.id;
    const picture = spotifyUser.images && spotifyUser.images.length > 0 ? spotifyUser.images[0].url : null;
    const name = spotifyUser.display_name;

    let user = await User.findOne({ where: { email } });
    const referred_by = await resolveReferral(referralCode);
    let shouldGrantReferralBonus = false;

    if (user) {
      if (!user.spotify_id) return res.status(409).json({ error: 'Este correo ya está registrado. Por favor, inicia sesión con tu contraseña.' });

      let updated = false;

      if (!user.is_verified) {
        user.is_verified = true;
        user.verification_code = null;
        updated = true;
      }
      
      if (picture && (!user.profile_image_url || user.profile_image_url.startsWith('http'))) {
        if (user.profile_image_url !== picture) {
            user.profile_image_url = picture;
            updated = true;
        }
      }
      
      if (linkReferrerIfEligible(user, referred_by)) {
        updated = true;
        shouldGrantReferralBonus = true;
      }

      if (updated) await user.save();

      if (user.two_factor_enabled) {
        if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);
        if (user.two_factor_method === 'email') {
          const codeStr = generateVerificationCode();
          try { await sendVerificationEmail(user.email, codeStr); } catch (e) {}

          await user.update({
            verification_code: codeStr,
            verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000)
          });
        }
        return res.json({ requires2FA: true, userId: user.id, method: user.two_factor_method });
      }

    } else {
      let baseUsername = (name || email.split('@')[0]).replace(/[^a-zA-Z0-9_.-]/g, '');
      let username = baseUsername;
      let counter = 1;

      while (await User.findOne({ where: { username } })) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      user = await User.create({
        name: name || baseUsername,
        username: username,
        email: email,
        password_hash: null,
        spotify_id: spotifyId,
        profile_image_url: picture,
        is_verified: true,
        role: 'user',
        referred_by
      });
      if (user.referred_by) shouldGrantReferralBonus = true;

      createNotification(user.id, {
        type: 'success',
        title: '¡Bienvenido!',
        message: 'Gracias por registrarte en Pro Fitness Glass con Spotify.'
      });
      
      try {
        let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
        if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
        const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'REGISTER_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: `Registro exitoso con Spotify`
        });
      } catch (err) {
        console.error("Error logging successful register:", err);
      }
    }

    const platform = req.headers['x-app-platform'] || 'web';
    const expiresIn = (platform === 'native' || platform === 'pwa') ? '3650d' : '30d';

    const appPayload = { userId: user.id, role: user.role };
    const appToken = jwt.sign(appPayload, process.env.JWT_SECRET, { expiresIn });

    await createUserSession(user.id, appToken, req, 'spotify');
    await handleDailyLoginGamification(user);
    if (shouldGrantReferralBonus) await awardMutualReferralBonus(user);

    let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
    if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
    const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';

    createNotification(user.id, {
      type: 'warning',
      title: 'Inicio de sesión (Spotify)',
      message: 'Se ha iniciado sesión con Spotify.',
      data: { ip, userAgent, date: new Date() }
    });

    try {
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'LOGIN_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: 'Inicio de sesi\u00f3n exitoso con spotify'
        });
      } catch (err) {
        console.error("Error logging successful spotify:", err);
      }
      setAuthCookie(res, appToken);
      res.json({
      message: 'Inicio de sesión con Spotify exitoso.',
      token: appToken,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        profile_image_url: user.profile_image_url,
        is_verified: user.is_verified
      }
    });

  } catch (error) {
    res.status(401).json({ error: 'Fallo en la autenticación con Spotify.' });
  }
};

export const logoutUser = async (req, res) => {
  const token = req.cookies?.token || (req.headers['authorization'] && req.headers['authorization'].split(' ')[1]);

  if (token) {
    try { await UserSession.destroy({ where: { token } }); } catch (err) {}
  }
  clearAuthCookie(res);

  res.json({ message: 'Cierre de sesión exitoso.' });
};

const BLOCKED_EMAIL_DOMAINS = new Set([
  // Dominios reservados / de prueba (RFC 2606 / RFC 6761)
  'example.com', 'example.org', 'example.net',
  'test.com', 'testing.com', 'invalid.com',
  'foo.com', 'bar.com', 'localhost',
  // Correos desechables / temporales frecuentes
  'mailinator.com', '10minutemail.com', '10minutemail.net',
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamailblock.com',
  'sharklasers.com', 'grr.la',
  'yopmail.com', 'yopmail.fr', 'yopmail.net',
  'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tempail.com',
  'throwawaymail.com', 'trashmail.com', 'trashmail.net', 'dispostable.com',
  'getnada.com', 'nada.email', 'fakeinbox.com', 'maildrop.cc',
  'mintemail.com', 'mohmal.com', 'emailondeck.com', 'mytemp.email',
  'burnermail.io', 'mailnesia.com', 'spamgourmet.com', 'crazymailing.com',
  'dropmail.me', 'inboxkitten.com', 'moakt.com', 'tmpmail.org', 'tmpmail.net',
  'tmail.ws', '1secmail.com', '1secmail.org', '1secmail.net',
]);

const BLOCKED_EMAIL_SUFFIXES = [
  '.example', '.example.com', '.example.org', '.example.net',
  '.invalid', '.test', '.localhost', '.local', '.onion', '.internal',
];

const isBlockedRegistrationEmail = (email = '') => {
  const atIdx = email.lastIndexOf('@');
  if (atIdx < 0) return true;
  const domain = email.slice(atIdx + 1).toLowerCase().trim();
  if (!domain) return true;
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) return true;
  return BLOCKED_EMAIL_SUFFIXES.some((suffix) => domain.endsWith(suffix));
};

export const register = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    console.warn(`[Auth Validation Failed - Register] IP: ${req.ip}`, errors.array());
    return res.status(400).json({ errors: errors.array() });
  }

  let { username, email, password, referralCode, marketingEmailConsent, coachingEmailConsent, emailConsentVersion, website } = req.body;
  email = email.toLowerCase().trim();

  // Honeypot invisible anti-bot: responder 200 silencioso sin crear cuenta ni enviar email
  if (typeof website === 'string' && website.trim().length > 0) {
    console.warn(`[Auth Bot Honeypot - Register] IP: ${req.ip} email: ${email}`);
    return res.status(200).json({ message: 'Código de verificación enviado al email', email });
  }

  if (isBlockedRegistrationEmail(email)) {
    console.warn(`[Auth Blocked Email Domain - Register] IP: ${req.ip} email: ${email}`);
    return res.status(400).json({
      error: 'Por favor, utiliza un correo electrónico real (no se admiten dominios de prueba ni correos temporales).',
    });
  }

  try {
    if (!/^[a-zA-Z0-9_.-]+$/.test(username)) return res.status(400).json({ error: 'Nombre de usuario solo puede contener letras, números, _, . y -' });
    if (username.length < 3 || username.length > 30) return res.status(400).json({ error: 'El nombre de usuario debe tener entre 3 y 30 caracteres.' });

    const pwnedCheck = await checkPwnedPassword(password);
    if (pwnedCheck.compromised) {
      return res.status(400).json({
        error: formatPwnedPasswordError(pwnedCheck.count),
        code: 'PASSWORD_COMPROMISED',
      });
    }

    let existingUserByEmail = await User.findOne({ where: { email } });
    let existingUserByUsername = await User.findOne({ where: { username } });

    if (existingUserByEmail && existingUserByEmail.is_verified) return res.status(409).json({ error: 'El email ya está registrado y verificado' });
    if (existingUserByUsername && existingUserByUsername.is_verified) return res.status(409).json({ error: 'El nombre de usuario ya está en uso' });

    const userToProcess = existingUserByEmail || existingUserByUsername;
    const verificationCode = generateVerificationCode();
    const emailResult = await sendVerificationEmail(email, verificationCode);

    if (!emailResult.success) return res.status(500).json({ error: 'Error enviando código de verificación' });

    const referred_by = await resolveReferral(referralCode);
    const consentNoticeMatches = emailConsentVersion === EMAIL_CONSENT_VERSION;
    const registered = await models.sequelize.transaction(async transaction => {
      const account = {
        name: username,
        username,
        email,
        password_hash: password,
        verification_code: verificationCode,
        verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000),
        is_verified: false
      };
      let user = userToProcess;
      if (user) {
        await user.reload({ transaction, lock: transaction.LOCK.UPDATE });
        if (user.is_verified) return false;
        if (user.email !== email) {
          await updateEmailConsents(user, {
            email_marketing_consent: false,
            email_coaching_consent: false
          }, 'registration', transaction);
        }
        await user.update({
          ...account,
          referred_by: user.referred_by || (referred_by && Number(referred_by) !== Number(user.id) ? referred_by : null)
        }, { transaction });
      } else {
        user = await User.create({ ...account, referred_by }, { transaction });
      }
      await updateEmailConsents(user, {
        email_marketing_consent: consentNoticeMatches && marketingEmailConsent === true,
        email_coaching_consent: consentNoticeMatches && coachingEmailConsent === true
      }, 'registration', transaction);
      return true;
    });
    if (!registered) return res.status(409).json({ error: 'La cuenta ya está verificada.' });

    emitToAdminsThrottled('admin_users_updated', { reason: 'register' }, 2000);
    res.status(200).json({ message: 'Código de verificación enviado al email', email });

  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      if (error.fields?.email) return res.status(409).json({ error: 'El email ya está en uso.' });
      if (error.fields?.username) return res.status(409).json({ error: 'El nombre de usuario ya está en uso.' });
    }
    next(error);
  }
};

export const verifyEmail = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  let { email, code } = req.body;
  email = email.toLowerCase().trim();
  code = code.trim();

  try {
    let isPendingUpdate = false;
    let user = await User.findOne({ where: { email } });

    if (!user) {
      const authHeader = req.headers['authorization'];
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          user = await User.findByPk(decoded.userId);
          if (user && user.email.endsWith('@x-auth.local')) {
            isPendingUpdate = true;
          } else {
            user = null;
          }
        } catch (err) { user = null; }
      }
    }

    if (!user) return res.status(400).json({ error: 'Usuario no encontrado' });

    if (user.is_verified && !isPendingUpdate) {
      return res.status(400).json({ error: 'Tu correo ya está verificado. Inicia sesión para continuar.' });
    }

    if (!user.verification_code) return res.status(400).json({ error: 'Código no encontrado o expirado' });
    if (new Date() > user.verification_code_expires_at) {
      return res.status(400).json({ error: 'Código expirado' });
    }
    const expectedCode = isPendingUpdate ? bindVerificationCodeToEmail(email, code) : code;
    if (user.verification_code !== expectedCode) return res.status(400).json({ error: 'Código incorrecto' });

    const verified = { email, is_verified: true, verification_code: null, verification_code_expires_at: null };
    const [affected] = await User.update(verified, {
      where: {
        id: user.id,
        email: user.email,
        is_verified: user.is_verified,
        verification_code: expectedCode,
        verification_code_expires_at: { [Op.gt]: new Date() }
      }
    });
    if (!affected) return res.status(400).json({ error: 'Código no encontrado o expirado' });
    user.set(verified, { raw: true });
    if (isPendingUpdate && (user.email_marketing_consent || user.email_coaching_consent)) {
      await updateEmailConsents(
        user,
        { email_marketing_consent: false, email_coaching_consent: false },
        'email_verification_update'
      );
    }

    const platform = req.headers['x-app-platform'] || 'web';
    const expiresIn = (platform === 'native' || platform === 'pwa') ? '3650d' : '30d';

    const payload = { userId: user.id, role: user.role };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });

    await createUserSession(user.id, token, req, 'email_verification');
    await handleDailyLoginGamification(user);

    // Otorgar XP mutuo (+1.000 XP para referidor e invitado) si existe referido y es verificación inicial
    if (user.referred_by && !isPendingUpdate) {
      await awardMutualReferralBonus(user);
    }

    createNotification(user.id, {
      type: 'success',
      title: '¡Email verificado!',
      message: 'Tu cuenta ha sido verificada correctamente. ¡Bienvenido!'
    });

    try {
        let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'IP desconocida';
        if (typeof ip === 'string' && ip.includes(',')) ip = ip.split(',')[0].trim();
        const userAgent = req.headers['user-agent'] || 'Dispositivo desconocido';
        const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
        await logSecurityEvent({
          eventType: 'REGISTER_SUCCESS',
          ipAddress: ip,
          userId: user.id,
          userAgent: userAgent,
          details: `Registro y verificación de email exitosos para el usuario ${user.email}`
        });
    } catch (err) {
        console.error("Error logging successful register:", err);
    }

    setAuthCookie(res, token);
    return res.status(200).json({
      message: 'Email verificado exitosamente',
      token,
      user: { id: user.id, name: user.name, username: user.username, email: user.email, is_verified: user.is_verified }
    });

  } catch (error) {
    next(error);
  }
};

export const resendVerificationEmail = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  let { email } = req.body;
  email = email.toLowerCase().trim();

  if (isBlockedRegistrationEmail(email)) {
    console.warn(`[Auth Blocked Email Domain - Resend] IP: ${req.ip} email: ${email}`);
    return res.status(400).json({
      error: 'Por favor, utiliza un correo electrónico real (no se admiten dominios de prueba ni correos temporales).',
    });
  }

  try {
    let isPendingUpdate = false;
    let user = await User.findOne({ where: { email } });

    if (!user) {
      const authHeader = req.headers['authorization'];
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          user = await User.findByPk(decoded.userId);
          if (user && user.email.endsWith('@x-auth.local')) {
            isPendingUpdate = true;
          } else {
            user = null;
          }
        } catch(err) { user = null; }
      }
    }

    if (!user) return res.status(404).json({ error: 'Usuario no encontrado. Por favor, regístrate nuevamente.' });
    if (user.is_verified && !user.email.endsWith('@x-auth.local') && !isPendingUpdate) return res.status(400).json({ error: 'Tu cuenta ya está verificada con un correo válido.' });

    const verificationCode = generateVerificationCode();
    const emailResult = await sendVerificationEmail(email, verificationCode);

    if (!emailResult.success) return res.status(500).json({ error: 'Error enviando código de verificación' });

    await user.update({
      verification_code: isPendingUpdate ? bindVerificationCodeToEmail(email, verificationCode) : verificationCode,
      verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000)
    });

    res.json({ message: 'Código de verificación reenviado.' });
  } catch (error) {
    next(error);
  }
};

export const updateEmailForVerification = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  let { email: newEmail } = req.body;
  newEmail = newEmail.toLowerCase().trim();
  const { userId } = req.user;

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    if (user.is_verified && !user.email.endsWith('@x-auth.local')) return res.status(400).json({ error: 'Tu cuenta ya está verificada con un correo válido.' });

    const existingUser = await User.findOne({ where: { email: newEmail } });
    if (existingUser && existingUser.id !== userId) return res.status(409).json({ error: 'El email ya está en uso por otra cuenta.' });

    const verificationCode = generateVerificationCode();
    const emailResult = await sendVerificationEmail(newEmail, verificationCode);
    if (!emailResult.success) return res.status(500).json({ error: 'Error enviando código de verificación' });

    await user.update({
      verification_code: user.email.endsWith('@x-auth.local')
        ? bindVerificationCodeToEmail(newEmail, verificationCode)
        : verificationCode,
      verification_code_expires_at: new Date(Date.now() + 10 * 60 * 1000)
    });

    res.json({ message: 'Código de verificación enviado al nuevo email.' });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  let { email } = req.body;
  email = email.toLowerCase().trim();

  try {
    const user = await User.findOne({ where: { email } });

    const message = 'Solicitud recibida. Revisa tu bandeja de entrada y el correo no deseado.';
    if (!user) return res.json({ message });

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    user.password_reset_token = hashedToken;
    user.password_reset_expires_at = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    await sendPasswordResetEmail(user.email, resetToken);

    res.json({ message });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const { token, password } = req.body;
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      where: {
        password_reset_token: hashedToken,
        password_reset_expires_at: { [Op.gt]: new Date() },
      },
    });

    if (!user) return res.status(400).json({ error: 'El token no es válido o ha expirado.' });

    const isSamePassword = await bcrypt.compare(password, user.password_hash);
    if (isSamePassword) return res.status(400).json({ error: 'La nueva contraseña no puede ser igual a la anterior.' });

    const pwnedCheck = await checkPwnedPassword(password);
    if (pwnedCheck.compromised) {
      return res.status(400).json({
        error: formatPwnedPasswordError(pwnedCheck.count),
        code: 'PASSWORD_COMPROMISED',
      });
    }

    user.password_hash = password;
    user.password_reset_token = null;
    user.password_reset_expires_at = null;
    await user.save();

    // Revocar TODAS las sesiones activas al restablecer la contraseña
    const revokedCount = await revokeUserSessions({ userId: user.id, excludeSessionId: null, reason: 'password_reset' });

    void notifySensitiveAccountAction({
      user,
      eventType: 'PASSWORD_RESET',
      title: 'Contraseña restablecida',
      summary: revokedCount > 0
        ? `Tu contraseña se ha restablecido correctamente y se han cerrado ${revokedCount} sesiones activas.`
        : 'Tu contraseña se ha restablecido correctamente.',
      details: `Contraseña restablecida. Sesiones cerradas: ${revokedCount}.`,
      req,
    });

    createNotification(user.id, {
      type: 'security',
      title: 'Contraseña modificada',
      message: revokedCount > 0
        ? `Tu contraseña ha sido restablecida y se han cerrado ${revokedCount} sesiones activas.`
        : 'Tu contraseña ha sido restablecida correctamente.',
      pushPurpose: 'service',
    });

    res.json({
      message: revokedCount > 0
        ? 'Contraseña actualizada y sesiones cerradas por seguridad.'
        : 'Contraseña actualizada correctamente.',
      revokedSessions: revokedCount,
    });
  } catch (error) {
    next(error);
  }
};

export const forceResetPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 12) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 12 caracteres.' });
    }

    const user = await User.findByPk(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    if (!user.force_password_reset) {
      return res.status(400).json({ error: 'El usuario no necesita forzar el cambio de contraseña.' });
    }

    const pwnedCheck = await checkPwnedPassword(newPassword);
    if (pwnedCheck.compromised) {
      return res.status(400).json({
        error: formatPwnedPasswordError(pwnedCheck.count),
        code: 'PASSWORD_COMPROMISED',
      });
    }

    user.password_hash = newPassword; 
    user.force_password_reset = false;
    await user.save();

    const revokedCount = await revokeUserSessions({
      userId: user.id,
      excludeSessionId: req.userSessionId || null,
      reason: 'force_password_reset',
    });

    try {
      const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
      void logSecurityEvent({
        eventType: 'PASSWORD_CHANGED',
        ipAddress: getCleanClientIp(req),
        userId: user.id,
        userAgent: req.headers['user-agent'] || '',
        req,
        details: `Contraseña inicial actualizada. Otras sesiones cerradas: ${revokedCount}.`
      });
    } catch {}

    return res.json({
      message: 'Contraseña actualizada correctamente.',
      revokedOtherSessions: revokedCount,
    });
  } catch (error) {
    next(error);
  }
};

// --- «NO FUI YO»: INSPECCIÓN SEGURA (POST para evitar prefetchers de correo) ---
export const inspectSecurityAlert = async (req, res) => {
  try {
    const { token } = req.body || {};
    const decoded = verifySecurityAlertToken(token);

    let sessionActive = false;
    if (decoded.sessionId) {
      const session = await UserSession.findOne({
        where: { id: decoded.sessionId, user_id: decoded.userId },
        attributes: ['id', 'last_active'],
      });
      sessionActive = Boolean(session);
    }

    const otherActiveCount = await UserSession.count({
      where: { user_id: decoded.userId },
    });

    return res.json({
      valid: true,
      deviceName: decoded.deviceName,
      ipAddress: decoded.ipAddress,
      location: formatLocationLabel(decoded.city, decoded.country) || 'No disponible',
      reason: decoded.reason,
      loginAt: decoded.loginAt,
      sessionActive,
      totalActiveSessions: otherActiveCount,
      canRevokeSpecificSession: Boolean(decoded.sessionId),
    });
  } catch {
    return res.status(400).json({
      valid: false,
      error: 'Este enlace de seguridad no es válido o ha caducado.',
    });
  }
};

// --- «NO FUI YO»: REVOCAR SESIÓN SOSPECHOSA (O TODAS) Y GENERAR ENLACE DE RESET ---
export const revokeFromSecurityAlert = async (req, res, next) => {
  try {
    const { token, revokeAll = false } = req.body || {};
    let decoded;
    try {
      decoded = verifySecurityAlertToken(token);
    } catch {
      return res.status(400).json({ error: 'Este enlace de seguridad no es válido o ha caducado.' });
    }

    const user = await User.findByPk(decoded.userId);
    if (!user) {
      return res.status(404).json({ error: 'Cuenta no encontrada.' });
    }

    let revokedCount = 0;
    if (revokeAll || !decoded.sessionId) {
      revokedCount = await revokeUserSessions({
        userId: user.id,
        excludeSessionId: null,
        reason: 'security_alert_revoke_all',
      });
    } else {
      revokedCount = await UserSession.destroy({
        where: { id: decoded.sessionId, user_id: user.id },
      });
    }

    const resetToken = await issuePasswordResetTokenForUser(user);

    try {
      const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
      void logSecurityEvent({
        eventType: 'SESSION_REVOKED_NOT_ME',
        ipAddress: getCleanClientIp(req),
        userId: user.id,
        userAgent: req.headers['user-agent'] || '',
        req,
        details: `Usuario pulsó «No fui yo» (${revokeAll ? 'todas' : `sesión ${decoded.sessionId}`}). Revocadas: ${revokedCount}. Dispositivo alertado: ${decoded.deviceName} (${decoded.ipAddress}).`
      });
    } catch {}

    emitToAdminsThrottled('admin_users_updated', { userId: user.id, reason: 'session_revoked' }, 2000);

    return res.json({
      success: true,
      revokedCount,
      revokeAll: Boolean(revokeAll || !decoded.sessionId),
      resetToken,
      message: revokeAll
        ? `Se han cerrado ${revokedCount} sesiones activas. Te recomendamos cambiar tu contraseña ahora.`
        : revokedCount > 0
          ? 'La sesión sospechosa ha sido cerrada inmediatamente. Te recomendamos cambiar tu contraseña ahora.'
          : 'Esa sesión ya estaba cerrada. Por precaución, te recomendamos cambiar tu contraseña.',
    });
  } catch (error) {
    next(error);
  }
};

const authController = {
  register,
  verifyEmail,
  loginUser,
  googleLogin,
  discordLogin,
  facebookLogin,
  xLogin,
  githubLogin,
  spotifyLogin,
  logoutUser,
  resendVerificationEmail,
  updateEmailForVerification,
  forgotPassword,
  resetPassword,
  forceResetPassword,
  inspectSecurityAlert,
  revokeFromSecurityAlert
};

export default authController;
