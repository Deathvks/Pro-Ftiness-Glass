/* backend/routes/publicRoutes.js */
import express from 'express';
import rateLimit from 'express-rate-limit';
import models from '../models/index.js';
import { sendPartnerInquiryEmail } from '../services/emailService.js';

const router = express.Router();

const partnerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Has enviado varias solicitudes seguidas. Inténtalo de nuevo en 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BLOCKED_DOMAINS = new Set(['example.com', 'example.org', 'example.net', 'test.com']);

router.post('/partner-inquiry', partnerLimiter, async (req, res) => {
  try {
    const {
      partnerType = 'trainer',
      name = '',
      email = '',
      organization = '',
      socialOrWeb = '',
      interest = '',
      message = '',
      website = '', // honeypot anti-bot
      consent = false,
    } = req.body || {};

    // Si un bot rellena el campo invisible honeypot, respondemos OK en silencio
    if (String(website || '').trim()) {
      return res.json({ ok: true, message: 'Solicitud enviada correctamente.' });
    }

    const cleanType = partnerType === 'nutrition' ? 'nutrition' : 'trainer';
    const cleanName = String(name || '').trim().slice(0, 120);
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 180);
    const cleanOrg = String(organization || '').trim().slice(0, 140);
    const cleanSocial = String(socialOrWeb || '').trim().slice(0, 200);
    const cleanInterest = String(interest || '').trim().slice(0, 120);
    const cleanMessage = String(message || '').trim().slice(0, 2000);

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Introduce tu nombre.' });
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Introduce un correo electrónico válido.' });
    }
    const domain = cleanEmail.split('@')[1] || '';
    if (BLOCKED_DOMAINS.has(domain) || domain.endsWith('.invalid')) {
      return res.status(400).json({ error: 'Por favor usa un correo electrónico real.' });
    }
    if (cleanMessage.length < 10) {
      return res.status(400).json({ error: 'Cuéntanos brevemente tu propuesta (mínimo 10 caracteres).' });
    }
    if (!consent) {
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
