/* frontend/src/services/appCheckService.js */
import { Capacitor, registerPlugin } from '@capacitor/core';

// Usamos el bridge nativo directo de @capacitor-firebase/app-check para no empaquetar
// el SDK web de Firebase ni su import opcional en el bundle de Vite/PWA.
const FirebaseAppCheck = registerPlugin('FirebaseAppCheck');

let initPromise = null;
let initialized = false;
let unavailable = false;

const TOKEN_TIMEOUT_MS = 4000;

const isAppCheckAuthEndpoint = (endpoint) => {
  if (typeof endpoint !== 'string') return false;
  return endpoint.startsWith('/auth/');
};

const withTimeout = (promise, ms) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('App Check timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });

const ensureInitialized = async () => {
  if (!Capacitor.isNativePlatform() || unavailable) return false;
  if (initialized) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await FirebaseAppCheck.initialize({
        // En builds de producción (vite build), import.meta.env.DEV siempre es false → Play Integrity / App Attest.
        debugToken: Boolean(import.meta.env.DEV),
        isTokenAutoRefreshEnabled: true,
      });
      initialized = true;
      return true;
    } catch (err) {
      unavailable = true;
      if (import.meta.env.DEV) {
        console.warn('[AppCheck] No se pudo inicializar en nativo:', err?.message || err);
      }
      return false;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
};

/**
 * Obtiene un token JWT de Firebase App Check en plataformas nativas (Android/iOS).
 * En web/PWA o si Play Integrity todavía no está activo en la consola de Firebase devuelve null
 * sin bloquear la app.
 */
export const getAppCheckToken = async (forceRefresh = false) => {
  if (!Capacitor.isNativePlatform() || unavailable) return null;

  try {
    const ready = await withTimeout(ensureInitialized(), TOKEN_TIMEOUT_MS);
    if (!ready) return null;

    const result = await withTimeout(
      FirebaseAppCheck.getToken({ forceRefresh }),
      TOKEN_TIMEOUT_MS
    );
    const token = typeof result?.token === 'string' ? result.token.trim() : '';
    return token || null;
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn('[AppCheck] No se pudo obtener token:', err?.message || err);
    }
    return null;
  }
};

export const attachAppCheckHeaderIfNeeded = async (headers, endpoint, platform) => {
  if (platform !== 'native' || !isAppCheckAuthEndpoint(endpoint)) return;
  if (headers['X-Firebase-AppCheck']) return;
  const token = await getAppCheckToken(false);
  if (token) {
    headers['X-Firebase-AppCheck'] = token;
  }
};

export const warmUpAppCheck = () => {
  if (!Capacitor.isNativePlatform()) return;
  ensureInitialized().catch(() => {});
};
