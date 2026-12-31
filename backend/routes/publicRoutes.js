/* backend/routes/publicRoutes.js */
import express from 'express';
import rateLimit from 'express-rate-limit';
import models from '../models/index.js';
import { sendPartnerInquiryEmail } from '../services/emailService.js';
import { requireTurnstile } from '../middleware/requireTurnstile.js';
import {
  STRICT_EMAIL_RE,
  isBlockedEmailDomain,
  cleanSingleLine,
  cleanMultiline,
} from '../utils/emailValidation.js';

const router = express.Router();

const partnerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Has enviado varias solicitudes seguidas. Inténtalo de nuevo en 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const PARTNER_TYPE_LABELS = {
  trainer: 'Entrenador / Gym',
  nutrition: 'Tienda / Nutricionista',
  apparel: 'Tienda de Ropa / Equipamiento',
};

const UNSAFE_SCHEME_RE = /^(javascript|data|vbscript|file):/i;
const EMAIL_COOLDOWN_WINDOW_MS = 15 * 60 * 1000;
const EMAIL_COOLDOWN_MAX = 2;
const emailCooldownMap = new Map();

const isEmailRateLimited = (email) => {
  const now = Date.now();
  // Limpieza oportunista para no acumular claves antiguas
  if (emailCooldownMap.size > 500) {
    for (const [k, timestamps] of emailCooldownMap.entries()) {
      const fresh = timestamps.filter((t) => now - t < EMAIL_COOLDOWN_WINDOW_MS);
      if (fresh.length === 0) emailCooldownMap.delete(k);
      else emailCooldownMap.set(k, fresh);
    }
  }
  const existing = (emailCooldownMap.get(email) || []).filter((t) => now - t < EMAIL_COOLDOWN_WINDOW_MS);
  if (existing.length >= EMAIL_COOLDOWN_MAX) {
    emailCooldownMap.set(email, existing);
    return true;
  }
  existing.push(now);
  emailCooldownMap.set(email, existing);
  return false;
};

const isSafeSocialOrWeb = (value) => {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (UNSAFE_SCHEME_RE.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return !trimmed.includes('://');
};

router.post('/partner-inquiry', partnerLimiter, requireTurnstile('partner_inquiry', { allowNativeBypass: false }), async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? req.body
      : {};
    const {
      partnerType = 'trainer',
      name,
      email,
      organization,
      socialOrWeb,
      interest,
      message,
      website, // honeypot anti-bot
      formStartedAt,
      consent,
    } = body;

    // Si un bot rellena el campo invisible honeypot o envía en menos de 2 s, respondemos OK en silencio
    if (typeof website === 'string' && website.trim()) {
      return res.json({ ok: true, message: 'Solicitud enviada correctamente.' });
    }
    if (typeof formStartedAt === 'number' && Number.isFinite(formStartedAt)) {
      const elapsed = Date.now() - formStartedAt;
      if (elapsed >= 0 && elapsed < 2000) {
        return res.json({ ok: true, message: 'Solicitud enviada correctamente.' });
      }
    }

    const cleanType = Object.prototype.hasOwnProperty.call(PARTNER_TYPE_LABELS, partnerType)
      ? partnerType
      : 'trainer';
    const cleanName = cleanSingleLine(name, 120);
    const cleanEmail = cleanSingleLine(email, 180).toLowerCase();
    const cleanOrg = cleanSingleLine(organization, 140);
    const cleanSocial = cleanSingleLine(socialOrWeb, 200);
    const cleanInterest = cleanSingleLine(interest, 120);
    const cleanMessage = cleanMultiline(message, 2000);

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Introduce tu nombre.' });
    }
    if (!STRICT_EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Introduce un correo electrónico válido.' });
    }
    if (isBlockedEmailDomain(cleanEmail)) {
      return res.status(400).json({ error: 'Por favor usa un correo electrónico real (no temporal ni de prueba).' });
    }
    if (!isSafeSocialOrWeb(cleanSocial)) {
      return res.status(400).json({ error: 'Introduce una web válida (https://...) o un usuario como @tumarca.' });
    }
    if (cleanMessage.length < 10) {
      return res.status(400).json({ error: 'Cuéntanos brevemente tu propuesta (mínimo 10 caracteres).' });
    }
    if (consent !== true) {
      return res.status(400).json({ error: 'Debes aceptar la política de privacidad para enviar la solicitud.' });
    }
    if (isEmailRateLimited(cleanEmail)) {
      return res.status(429).json({
        error: 'Ya hemos recibido varias solicitudes con este correo. Inténtalo de nuevo en 15 minutos.',
      });
    }

    // 1. Notificar al correo de soporte (soporte@profitnessglass.es)
    let emailSent = false;
    try {
      await sendPartnerInquiryEmail({
        partnerType: cleanType,
        name: cleanName,
        email: cleanEmail,
        organization: cleanOrg,
        socialOrWeb: cleanSocial,
        interest: cleanInterest,
        message: cleanMessage,
      });
      emailSent = true;
    } catch (mailErr) {
      console.warn('[PartnerInquiry] No se pudo enviar email:', mailErr?.message || mailErr);
    }

    // 2. Notificación interna para administradores (respaldo seguro)
    try {
      const admins = await models.User.findAll({
        where: { role: 'admin' },
        attributes: ['id'],
        raw: true,
      });
      const typeLabel = PARTNER_TYPE_LABELS[cleanType] || 'Entrenador / Gym';
      for (const admin of admins) {
        await models.Notification.create({
          user_id: admin.id,
          title: `Solicitud ${typeLabel}: ${cleanOrg || cleanName}`,
          message: `${cleanName} (${cleanEmail}) · ${cleanInterest || 'Colaboración'}: ${cleanMessage.slice(0, 140)}`,
          type: 'system',
          is_read: false,
        }).catch(() => {});
      }
    } catch (notifErr) {
      console.warn('[PartnerInquiry] No se pudo crear notificación admin:', notifErr?.message || notifErr);
    }

    return res.json({
      ok: true,
      emailSent,
      message: '¡Gracias por escribirnos! Revisaremos tu solicitud y te responderemos muy pronto.',
    });
  } catch (err) {
    console.error('[PartnerInquiry] Error:', err);
    return res.status(500).json({ error: 'No se pudo enviar tu solicitud ahora mismo. Inténtalo más tarde.' });
  }
});

export default router;
