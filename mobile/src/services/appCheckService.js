/* mobile/src/services/appCheckService.js */
import { Platform } from 'react-native';
import Constants from 'expo-constants';

let appCheckInstance = null;
let initPromise = null;
let unavailable = false;

const TOKEN_TIMEOUT_MS = 4000;

const isAppCheckAuthEndpoint = (endpoint) => {
  if (typeof endpoint !== 'string') return false;
  return endpoint.startsWith('/auth/');
};

const isExpoGoRuntime = () => {
  try {
    return Constants.appOwnership === 'expo';
  } catch {
    return false;
  }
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
  if ((Platform.OS !== 'android' && Platform.OS !== 'ios') || unavailable || isExpoGoRuntime()) {
    return null;
  }
  if (appCheckInstance) return appCheckInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      // Carga protegida para que Expo Go (sin módulos nativos RNFB enlazados) no falle.
      const rnfbApp = require('@react-native-firebase/app');
      const rnfbAppCheck = require('@react-native-firebase/app-check');

      const { ReactNativeFirebaseAppCheckProvider, initializeAppCheck } = rnfbAppCheck;
      if (typeof ReactNativeFirebaseAppCheckProvider !== 'function' || typeof initializeAppCheck !== 'function') {
        unavailable = true;
        return null;
      }

      const provider = new ReactNativeFirebaseAppCheckProvider();
      provider.configure({
        android: {
          provider: __DEV__ ? 'debug' : 'playIntegrity',
        },
        apple: {
          provider: __DEV__ ? 'debug' : 'appAttestWithDeviceCheckFallback',
        },
      });

      const app = typeof rnfbApp.getApp === 'function' ? rnfbApp.getApp() : undefined;
      appCheckInstance = initializeAppCheck(app, {
        provider,
        isTokenAutoRefreshEnabled: true,
      });
      return appCheckInstance;
    } catch (err) {
      unavailable = true;
      if (__DEV__) {
        console.warn('[AppCheck] No disponible en este runtime:', err?.message || err);
      }
      return null;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
};

/**
 * Obtiene un token JWT de Firebase App Check en builds nativos (APK/AAB/IPA/dev-client).
 * En Expo Go o si Play Integrity aún no está activo en Firebase Console devuelve null sin bloquear.
 */
export const getAppCheckToken = async (forceRefresh = false) => {
  if ((Platform.OS !== 'android' && Platform.OS !== 'ios') || unavailable || isExpoGoRuntime()) {
    return null;
  }

  try {
    const instance = await withTimeout(ensureInitialized(), TOKEN_TIMEOUT_MS);
    if (!instance) return null;

    const { getToken } = require('@react-native-firebase/app-check');
    const result = await withTimeout(getToken(instance, forceRefresh), TOKEN_TIMEOUT_MS);
    const token = typeof result?.token === 'string' ? result.token.trim() : '';
    return token || null;
  } catch (err) {
    if (__DEV__) {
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
