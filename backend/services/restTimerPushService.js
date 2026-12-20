/* backend/services/restTimerPushService.js */
import db from '../models/index.js';
import pushService, { isSupportedPushEndpoint } from './pushService.js';

const pendingTimers = new Map(); // userId -> { timeout, endTimeMs }
const MIN_DELAY_MS = 1000;
const MAX_DELAY_MS = 60 * 60 * 1000; // 1 hora máximo

export const cancelRestTimerPush = (userId) => {
  const key = String(userId);
  const existing = pendingTimers.get(key);
  if (existing) {
    clearTimeout(existing.timeout);
    pendingTimers.delete(key);
  }
};

const sendRestTimerWebPush = async (userId, endTimeMs) => {
  const { PushSubscription } = db;
  if (!PushSubscription) return;

  try {
    const subs = (await PushSubscription.findAll({ where: { user_id: userId } }))
      .filter((s) => isSupportedPushEndpoint(s.endpoint) && !s.endpoint.startsWith('fcm://'));

    if (subs.length === 0) return;

    const payload = {
      title: '¡Descanso terminado! 💪',
      body: 'Toca la siguiente serie. ¡A por todas!',
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'rest-timer-finished',
      renotify: true,
      vibrate: [220, 100, 220],
      data: {
        url: '/workout',
        type: 'rest_timer',
        endTimeMs,
      },
    };

    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          const keys = typeof sub.keys === 'string' ? JSON.parse(sub.keys) : sub.keys;
          await pushService.sendNotification(
            { endpoint: sub.endpoint, keys },
            payload,
            60,
            { headers: { Urgency: 'high' } }
          );
        } catch (err) {
          if (err?.statusCode === 410 || err?.statusCode === 404) {
            await sub.destroy().catch(() => {});
          } else {
            console.warn('[RestTimerPush] Error enviando push:', err?.statusCode || err?.message);
          }
        }
      })
    );
  } catch (err) {
    console.warn('[RestTimerPush] Error buscando suscripciones:', err?.message);
  }
};

export const scheduleRestTimerPush = (userId, endTimeMs) => {
  const targetMs = Number(endTimeMs);
  if (!Number.isFinite(targetMs)) {
    return { scheduled: false, reason: 'invalid_time' };
  }

  const delayMs = targetMs - Date.now();
  if (delayMs < MIN_DELAY_MS || delayMs > MAX_DELAY_MS) {
    cancelRestTimerPush(userId);
    return { scheduled: false, reason: 'out_of_range' };
  }

  cancelRestTimerPush(userId);

  const key = String(userId);
  const timeout = setTimeout(() => {
    const current = pendingTimers.get(key);
    if (current && current.endTimeMs === targetMs) {
      pendingTimers.delete(key);
      void sendRestTimerWebPush(userId, targetMs);
    }
  }, delayMs);

  // No impedir que Node cierre limpiamente en reinicios
  if (typeof timeout.unref === 'function') timeout.unref();

  pendingTimers.set(key, { timeout, endTimeMs: targetMs });
  return { scheduled: true, delayMs };
};
