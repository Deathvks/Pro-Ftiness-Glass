/* backend/services/notificationService.js */
import models from '../models/index.js';
import { Op } from 'sequelize';
import pushService, { isSupportedPushEndpoint } from './pushService.js';
import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { hasPushConsent, PUSH_PURPOSES } from '../config/pushConsent.js';
import { getPushContent } from '../config/pushContent.js';
import { emitToUser } from './socketBus.js';

// 1. Inicializar Firebase Admin (Solo una vez)
try {
  let serviceAccount = null;
  const serviceAccountPath = path.resolve('firebase-admin.json');

  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  } else if (fs.existsSync(serviceAccountPath)) {
    serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
  }

  if (serviceAccount && !admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    console.log('✅ Firebase Admin Inicializado correctamente para notificaciones nativas.');
  } else if (!serviceAccount) {
    console.warn('⚠️ Credenciales de Firebase Admin no encontradas (ni local ni en ENV). Las notificaciones nativas fallarán.');
  }
} catch (error) {
  console.error('❌ Error inicializando Firebase Admin:', error.message);
}

const { Notification, PushSubscription, PushDeliveryLog, User } = models;

export const DAILY_NON_TRANSACTIONAL_PUSH_CAP = 2;

const CAPPED_TYPES = new Set([
  'training_reminder',
  'early_nudge_24h',
  'weekly_email_recap',
  'retention_rescue',
  'inactivity_rescue',
  'streak_warning',
  'streak_war',
  'news',
  'app_rating_prompt',
]);

const CAPPED_TITLES = new Set([
  '¡No olvides tus metas!',
  '💊 Tu creatina',
  '🔥 ¡Tu racha está en peligro!',
  '💔 Racha perdida',
  'Registro de Progreso Mensual',
  '¿Qué te parece Pro Fitness Glass?',
]);

const isNonTransactionalPush = ({ type, title, pushPurpose }) => {
  const safeType = String(type || '').toLowerCase();
  if (safeType === 'security' || safeType === 'chat' || safeType === 'coaching') return false;
  if (pushPurpose === 'coaching') return false;
  if (pushPurpose === 'training' || pushPurpose === 'news') return true;
  if (CAPPED_TYPES.has(safeType)) return true;
  if (title && CAPPED_TITLES.has(String(title).trim())) return true;
  return false;
};

export const hasFirebasePush = () => admin.apps.length > 0;

export const createNotification = async (userId, { type = 'info', title, message, data = null, pushPurpose = 'service' }, { endpoint } = {}) => {
  let inAppSaved = false;
  try {
    // 1. Guardar en Base de Datos
    if (!Notification) throw new Error('Modelo Notification no cargado correctamente.');

    const now = new Date();
    const shouldCheckCap =
      Boolean(pushPurpose) && isNonTransactionalPush({ type, title, pushPurpose });

    let fatigueCapped = false;
    if (shouldCheckCap && !endpoint) {
      const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const sentInLast24h = await Notification.count({
        where: {
          user_id: userId,
          created_at: { [Op.gte]: since },
          [Op.and]: [
            models.sequelize.where(
              models.sequelize.cast(models.sequelize.col('data'), 'CHAR'),
              { [Op.like]: '%"__pushCapped":true%' }
            ),
          ],
        },
      }).catch(() => 0);

      if (sentInLast24h >= DAILY_NON_TRANSACTIONAL_PUSH_CAP) {
        fatigueCapped = true;
      }
    }

    const enrichedData = shouldCheckCap
      ? {
          ...(data && typeof data === 'object' ? data : {}),
          ...(fatigueCapped ? { __pushCappedBlocked: true } : { __pushCapped: true }),
        }
      : data;

    // FIX: Generamos la fecha explícitamente en la app para asegurar UTC y evitar desfases de la BD
    const notice = await Notification.create({
      user_id: userId,
      type,
      title,
      message,
      data: enrichedData,
      created_at: now,
      updated_at: now
    });
    inAppSaved = true;

    emitToUser(userId, 'new_notification', {
      id: notice.id,
      type,
      title,
      message,
      data,
      created_at: now,
    });

    if (!pushPurpose) return { inAppSaved, pushStatus: 'skipped' };
    if (fatigueCapped) {
      console.log(`[Push] Tope diario (${DAILY_NON_TRANSACTIONAL_PUSH_CAP}/24h) aplicado a usuario ${userId}: "${title}"`);
      return { inAppSaved, pushStatus: 'fatigue_capped' };
    }
    if (pushPurpose !== 'service') {
      if (!PUSH_PURPOSES.includes(pushPurpose)) return { inAppSaved, pushStatus: 'skipped' };
      const user = await User.findByPk(userId, { attributes: ['push_consents'] });
      if (!hasPushConsent(user?.push_consents, pushPurpose)) return { inAppSaved, pushStatus: 'skipped' };
    }

    const content = getPushContent({ id: notice.id, type, title, message, data, purpose: pushPurpose });
    if (!content) return { inAppSaved, pushStatus: 'skipped' };

    if (PushSubscription) {
      const subscriptions = (await PushSubscription.findAll({ where: { user_id: userId, ...(endpoint ? { endpoint } : {}) } }))
        .filter(sub => isSupportedPushEndpoint(sub.endpoint));

      if (subscriptions.length > 0) {
        const isSecurityPush = type === 'security';
        const ttl = isSecurityPush ? 3600 : pushPurpose === 'service' ? 900 : 300;
        const { title: pushTitle, body: pushBody, url } = content;
        const pushData = { url, type: String(type || 'info') };
        const webPayload = {
          title: pushTitle,
          body: pushBody,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          vibrate: [200, 100, 200],
          data: { ...pushData, manage: pushPurpose !== 'service' }
        };

        const pushPromises = subscriptions.map(async (sub) => {
          try {
            // ENRUTADOR: ¿Es un token de Android Nativo o de Web Push?
            const isFcm = sub.endpoint.startsWith('fcm://');
            if (isFcm) {
              
              // --- NOTIFICACIÓN NATIVA ANDROID (FIREBASE) ---
              if (!admin.apps.length) throw new Error('Firebase Admin no configurado');
              
              const token = sub.endpoint.replace('fcm://', '');
              
              const fcmMessage = {
                notification: { title: pushTitle, body: pushBody },
                data: pushData,
                token: token,
                android: {
                  priority: isSecurityPush || pushPurpose === 'service' ? 'high' : 'normal',
                  ttl: ttl * 1000,
                  notification: {
                    icon: 'ic_notification', // Usa el icono que tienes en capacitor para notificaciones locales
                    color: isSecurityPush ? '#EF4444' : '#00E676',
                    sound: 'default',
                    clickAction: 'FCM_PLUGIN_ACTIVITY' // Crucial para que Capacitor procese el click
                  }
                }
              };

              await admin.messaging().send(fcmMessage);

            } else {
              
              // --- NOTIFICACIÓN WEB PUSH (VAPID) ---
              const keys = typeof sub.keys === 'string' ? JSON.parse(sub.keys) : sub.keys;
              await pushService.sendNotification({ endpoint: sub.endpoint, keys }, webPayload, ttl);
              
            }

            // Log Success
            if (PushDeliveryLog) {
              await PushDeliveryLog.create({
                user_id: userId,
                title: pushTitle,
                body: pushBody,
                type: isFcm ? 'fcm' : 'webpush',
                status: 'success'
              }).catch(() => console.error('[Push] No se pudo guardar el registro de entrega.'));
            }
            return true;

          } catch (err) {
            // Eliminar suscripción si ya no es válida (VAPID o FCM)
            if (
              err.statusCode === 410 || 
              err.statusCode === 404 || 
              err.code === 'messaging/registration-token-not-registered'
            ) {
              await sub.destroy();
            } else {
              console.error('[Push] Error de entrega:', err.code || err.statusCode || 'desconocido');
            }

            // Log Error
            if (PushDeliveryLog) {
              await PushDeliveryLog.create({
                user_id: userId,
                title: pushTitle,
                body: pushBody,
                type: sub.endpoint.startsWith('fcm://') ? 'fcm' : 'webpush',
                status: 'error',
                error_message: String(err.code || err.statusCode || 'Error de entrega')
              }).catch(() => console.error('[Push] No se pudo guardar el registro de entrega.'));
            }
            return false;
          }
        });

        const deliveries = await Promise.all(pushPromises);
        return { inAppSaved, pushStatus: deliveries.some(Boolean) ? 'success' : 'error' };
      }
    }
    return { inAppSaved, pushStatus: 'no_subscription' };
  } catch (error) {
    console.error(`[NotificationService] Error usuario ${userId}:`, error.message);
    return { inAppSaved, pushStatus: 'error' };
  }
};

export default { createNotification };
