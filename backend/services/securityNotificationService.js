import models from '../models/index.js';
import { createNotification } from './notificationService.js';
import { emitToAdmins } from './socketBus.js';

const { User } = models;

const recentSecurityAlertTimestamps = new Map();

const shouldSendThrottledAlert = (dedupeKey, cooldownMs) => {
  if (!cooldownMs || cooldownMs <= 0) return true;
  const now = Date.now();
  const prev = recentSecurityAlertTimestamps.get(dedupeKey) || 0;
  if (now - prev < cooldownMs) return false;
  recentSecurityAlertTimestamps.set(dedupeKey, now);
  if (recentSecurityAlertTimestamps.size > 1000) {
    const cutoff = now - Math.max(cooldownMs, 30 * 60 * 1000);
    for (const [key, ts] of recentSecurityAlertTimestamps.entries()) {
      if (ts < cutoff) recentSecurityAlertTimestamps.delete(key);
    }
  }
  return true;
};

/**
 * Envía una alerta directa a tu Telegram personal
 */
export const sendTelegramAlert = async (text) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        parse_mode: 'HTML',
        text
      })
    });
  } catch (err) {
    console.error('[Telegram Alert] Error enviando alerta:', err.message);
  }
};

export const notifyAdminsOfSecurityAlert = async ({
  eventType = 'SECURITY_ALERT',
  ipAddress = 'desconocida',
  title = 'Alerta de seguridad',
  message,
  details = null,
  reason = null,
  severity = 'high',
  cooldownMs = 10 * 60 * 1000,
  sendTelegram = false,
  telegramHtml = null,
  emitSocket = false,
} = {}) => {
  try {
    const cleanIp = String(ipAddress || 'desconocida').split(',')[0].trim();
    const resolvedMessage = message || reason || details || `Evento de seguridad desde IP ${cleanIp}`;

    if (emitSocket) {
      emitToAdmins('admin_security_event', {
        eventType,
        ipAddress: cleanIp,
        reason: reason || resolvedMessage,
        details: details || resolvedMessage,
        severity,
        createdAt: new Date().toISOString(),
      });
    }

    const dedupeKey = `${eventType}:${cleanIp}`;
    if (!shouldSendThrottledAlert(dedupeKey, cooldownMs)) {
      return;
    }

    const admins = await User.findAll({
      where: { role: 'admin' },
      attributes: ['id'],
    });

    await Promise.all(
      admins.map(({ id }) =>
        createNotification(id, {
          type: 'security',
          title,
          message: resolvedMessage,
          data: {
            url: '/adminPanel?section=security',
            ipAddress: cleanIp,
            eventType,
            reason: reason || details || resolvedMessage,
          },
          pushPurpose: 'service',
        })
      )
    );

    if (sendTelegram) {
      const fecha = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
      const msg =
        telegramHtml ||
        `🚨 <b>¡ALERTA DE SEGURIDAD!</b>\n\n🛡️ <b>Evento:</b> ${eventType}\n🌐 <b>IP:</b> <code>${cleanIp}</code>\n⚠️ <b>Detalle:</b> ${resolvedMessage}\n📅 <b>Fecha:</b> ${fecha}`;
      await sendTelegramAlert(msg);
    }
  } catch (error) {
    console.error('[Security] No se pudo notificar a los administradores del evento:', error.message);
  }
};

export const notifyAdminsOfIpBlock = async ({ ipAddress, reason }) => {
  const cleanIp = String(ipAddress || 'desconocida').split(',')[0].trim();
  const cleanReason = reason || 'Regla automática de ciberseguridad';
  const fecha = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
  const telegramMsg = `🚨 <b>¡ALERTA DE SEGURIDAD (Backend Honeypot)!</b>\n\n🛑 <b>IP Bloqueada:</b> <code>${cleanIp}</code>\n⚠️ <b>Motivo:</b> ${cleanReason}\n📅 <b>Fecha:</b> ${fecha}\n🛡️ <i>Acceso revocado automáticamente en base de datos.</i>`;

  await notifyAdminsOfSecurityAlert({
    eventType: 'IP_BLOCKED',
    ipAddress: cleanIp,
    title: `IP bloqueada: ${cleanIp}`,
    message: `Se bloqueó la IP ${cleanIp}. Motivo: ${cleanReason}`,
    reason: cleanReason,
    severity: 'high',
    cooldownMs: 30 * 1000,
    sendTelegram: true,
    telegramHtml: telegramMsg,
    emitSocket: true,
  });
};
