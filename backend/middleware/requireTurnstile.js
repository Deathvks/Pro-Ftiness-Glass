/* backend/middleware/requireTurnstile.js */
import { verifyAppCheckRequest } from './verifyAppCheck.js';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const VERIFY_TIMEOUT_MS = 10_000;
const MAX_TOKEN_LENGTH = 2048;

const getClientIp = (req) => {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
};

const getExpectedHostnames = () => {
  const raw = process.env.TURNSTILE_HOSTNAMES || '';
  return new Set(
    raw
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );
};

const NATIVE_WEBVIEW_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

const isNativeClientRequest = (req) => {
  const platform = String(req.headers['x-app-platform'] || '').toLowerCase();
  if (platform !== 'native') return false;
  const origin = String(req.headers.origin || '').trim().toLowerCase();
  return !origin || NATIVE_WEBVIEW_ORIGINS.has(origin);
};

/**
 * Middleware de verificación Cloudflare Turnstile (canonical server-side siteverify).
 * - Exige `success === true`, `action === expectedAction` y `hostname` en `TURNSTILE_HOSTNAMES`.
 * - Falla cerrado (HTTP 403) ante token ausente/inválido, error de red o respuesta no-2xx.
 */
export const requireTurnstile = (expectedAction, options = {}) => {
  const { allowNativeBypass = true } = options;

  return async (req, res, next) => {
    const secret = String(process.env.TURNSTILE_SECRET || process.env.TURNSTILE_SECRET_KEY || '').trim();
    if (!secret) {
      // Sin clave configurada en este entorno (ej. pruebas locales sin Turnstile)
      if (process.env.NODE_ENV === 'production') {
        console.error(`[Turnstile] TURNSTILE_SECRET no configurado en producción para action=${expectedAction}`);
        return res.status(403).json({
          error: 'Verificación de seguridad no disponible temporalmente.',
          code: 'TURNSTILE_MISCONFIGURED',
        });
      }
      return next();
    }

    // En clientes nativos (Android/iOS) verificamos criptográficamente con Firebase App Check
    // (Play Integrity / App Attest / DeviceCheck). Mientras APP_CHECK_ENFORCE no sea true,
    // los tokens inválidos se rechazan siempre (403) y los ausentes solo se registran (modo monitor)
    // para no bloquear builds antiguos ya publicados en tienda.
    if (allowNativeBypass && isNativeClientRequest(req)) {
      const appCheckResult = await verifyAppCheckRequest(req);
      if (!appCheckResult.ok) {
        return res.status(appCheckResult.status).json({
          error: appCheckResult.error,
          code: appCheckResult.code,
        });
      }
      return next();
    }

    const token = req.body?.['cf-turnstile-response'];
    const expectedHostnames = getExpectedHostnames();

    if (
      typeof token !== 'string' ||
      token.length === 0 ||
      token.length > MAX_TOKEN_LENGTH ||
      expectedHostnames.size === 0
    ) {
      return res.status(403).json({
        error: 'Completa la verificación de seguridad para continuar.',
        code: 'TURNSTILE_REQUIRED',
      });
    }

    const clientIp = getClientIp(req);
    let result;
    try {
      const formBody = new URLSearchParams({
        secret,
        response: token,
      });
      if (clientIp) formBody.set('remoteip', clientIp);

      const response = await fetch(SITEVERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
        body: formBody,
      });
      if (!response.ok) {
        throw new Error(`siteverify HTTP ${response.status}`);
      }
      result = await response.json();
    } catch (err) {
      console.warn(`[Turnstile] Error validando action=${expectedAction}:`, err?.message || err);
      return res.status(403).json({
        error: 'No se pudo completar la verificación de seguridad. Inténtalo de nuevo.',
        code: 'TURNSTILE_ERROR',
      });
    }

    const returnedHost = String(result?.hostname || '').toLowerCase();
    if (
      !result?.success ||
      result?.action !== expectedAction ||
      !expectedHostnames.has(returnedHost)
    ) {
      return res.status(403).json({
        error: 'La verificación de seguridad ha caducado o no es válida. Inténtalo de nuevo.',
        code: 'TURNSTILE_FAILED',
      });
    }

    return next();
  };
};

export default requireTurnstile;
