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
      consent,
    } = body;

    // Si un bot rellena el campo invisible honeypot, respondemos OK en silencio
    if (typeof website === 'string' && website.trim()) {
      return res.json({ ok: true, message: 'Solicitud enviada correctamente.' });
    }

    const cleanType = partnerType === 'nutrition' ? 'nutrition' : 'trainer';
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
    if (cleanMessage.length < 10) {
      return res.status(400).json({ error: 'Cuéntanos brevemente tu propuesta (mínimo 10 caracteres).' });
    }
    if (consent !== true) {
      return res.status(400).json({ error: 'Debes aceptar la política de privacidad para enviar la solicitud.' });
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
      const typeLabel = cleanType === 'nutrition' ? 'Tienda / Nutricionista' : 'Entrenador / Gym';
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
