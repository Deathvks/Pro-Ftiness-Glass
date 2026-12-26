/* backend/middleware/verifyAppCheck.js */
import admin, { ensureFirebaseAdmin, isFirebaseAdminReady } from '../config/firebaseAdmin.js';

const DEFAULT_ALLOWED_APP_IDS = [
  '1:459101292666:android:9d8dd1e3f8962c8e2313c3', // com.profitnessglass.app (Android Capacitor & Expo)
];

const MAX_TOKEN_LENGTH = 4096;
const MISSING_LOG_INTERVAL_MS = 60_000;
let lastMissingLogAt = 0;

export const isAppCheckEnforced = () => {
  const raw = String(process.env.APP_CHECK_ENFORCE || '').trim().toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'enforce';
};

export const getAllowedAppCheckAppIds = () => {
  const envRaw = String(process.env.APP_CHECK_APP_IDS || '').trim();
  if (!envRaw) return new Set(DEFAULT_ALLOWED_APP_IDS);
  const parsed = envRaw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return new Set(parsed.length > 0 ? parsed : DEFAULT_ALLOWED_APP_IDS);
};

const extractAppCheckToken = (req) => {
  const raw = req.headers['x-firebase-appcheck'];
  if (typeof raw !== 'string') return '';
  return raw.trim();
};

const logMissingAppCheck = (req) => {
  const now = Date.now();
  if (now - lastMissingLogAt < MISSING_LOG_INTERVAL_MS) return;
  lastMissingLogAt = now;
  const appOs = String(req.headers['x-app-os'] || 'unknown');
  const appVersion = String(req.headers['x-app-version'] || 'unknown');
  console.warn(`[AppCheck] Falta X-Firebase-AppCheck en petición nativa (modo monitor) os=${appOs} v=${appVersion} path=${req.originalUrl}`);
};

/**
 * Verifica criptográficamente un token de Firebase App Check (Play Integrity / App Attest / DeviceCheck).
 * - Si el token llega pero es inválido o de otro appId, SIEMPRE se rechaza (incluso en modo monitor).
 * - Si el token falta:
 *   - `APP_CHECK_ENFORCE=true` → rechaza con HTTP 403 (`APP_CHECK_REQUIRED`).
 *   - modo monitor (por defecto) → deja pasar y registra aviso limitado para no cortar apps antiguas en tienda.
 */
export const verifyAppCheckRequest = async (req, options = {}) => {
  const { forceEnforce = false } = options;
  const enforce = forceEnforce || isAppCheckEnforced();
  const token = extractAppCheckToken(req);

  if (!token) {
    if (enforce) {
      return {
        ok: false,
        status: 403,
        code: 'APP_CHECK_REQUIRED',
        error: 'Actualiza la app desde la tienda oficial para verificar tu dispositivo.',
      };
    }
    logMissingAppCheck(req);
    return { ok: true, missing: true, enforced: false };
  }

  if (token.length > MAX_TOKEN_LENGTH) {
    return {
      ok: false,
      status: 403,
      code: 'APP_CHECK_INVALID',
      error: 'La verificación de integridad del dispositivo no es válida.',
    };
  }

  ensureFirebaseAdmin();
  if (!isFirebaseAdminReady()) {
    console.error('[AppCheck] Firebase Admin no está inicializado; no se puede verificar App Check.');
    if (enforce) {
      return {
        ok: false,
        status: 403,
        code: 'APP_CHECK_MISCONFIGURED',
        error: 'Verificación de dispositivo no disponible temporalmente.',
      };
    }
    return { ok: true, unavailable: true, enforced: false };
  }

  try {
    const verification = await admin.appCheck().verifyToken(token);
    const appId = String(verification?.appId || '').trim();
    const allowedAppIds = getAllowedAppCheckAppIds();

    if (allowedAppIds.size > 0 && appId && !allowedAppIds.has(appId)) {
      console.warn(`[AppCheck] Token rechazado por appId no permitido: ${appId}`);
      return {
        ok: false,
        status: 403,
        code: 'APP_CHECK_INVALID',
        error: 'La verificación de integridad del dispositivo no es válida.',
      };
    }

    req.appCheck = {
      appId,
      token: verification?.token || null,
    };

    return { ok: true, verified: true, appId, enforced: enforce };
  } catch (err) {
    console.warn(`[AppCheck] Token inválido path=${req.originalUrl}:`, err?.code || err?.message || err);
    return {
      ok: false,
      status: 403,
      code: 'APP_CHECK_INVALID',
      error: 'No se pudo verificar que la petición procede de la app oficial.',
    };
  }
};

/**
 * Middleware Express reutilizable para rutas que requieran verificación App Check en clientes nativos.
 */
export const verifyAppCheck = (options = {}) => {
  const { onlyNative = true, forceEnforce = false } = options;

  return async (req, res, next) => {
    const platform = String(req.headers['x-app-platform'] || '').toLowerCase();
    if (onlyNative && platform !== 'native') {
      return next();
    }

    const result = await verifyAppCheckRequest(req, { forceEnforce });
    if (!result.ok) {
      return res.status(result.status).json({
        error: result.error,
        code: result.code,
      });
    }

    return next();
  };
};

export default verifyAppCheck;
