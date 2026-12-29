/* frontend/src/services/pwaQuickLockService.js */
import { Capacitor } from '@capacitor/core';
import { startAuthentication } from '@simplewebauthn/browser';
import apiClient from './apiClient';
import { isPasskeySupported } from './passkeyService';
import { consumeReloadUnlockBypass } from '../utils/appRecovery';

export const PWA_LOCK_TIMEOUT_OPTIONS = [
  { value: 0, label: 'Al instante' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' },
  { value: 1800, label: '30 min' },
];

const getStorageKey = (userId) => `pfg_pwa_quick_lock_${userId || 'default'}`;
const getLastBgKey = (userId) => `pfg_pwa_lock_last_bg_${userId || 'default'}`;
const getSessionUnlockedKey = (userId) => `pfg_pwa_lock_unlocked_${userId || 'default'}`;

export const markPwaSessionUnlocked = (userId) => {
  if (!userId) return;
  try {
    sessionStorage.setItem(getSessionUnlockedKey(userId), '1');
    localStorage.removeItem(getLastBgKey(userId));
  } catch {
    // ignore
  }
};

export const isPwaSessionUnlocked = (userId) => {
  if (!userId) return false;
  try {
    return sessionStorage.getItem(getSessionUnlockedKey(userId)) === '1';
  } catch {
    return false;
  }
};

export const recordPwaBackgroundTimestamp = (userId) => {
  if (!userId) return;
  try {
    localStorage.setItem(getLastBgKey(userId), String(Date.now()));
  } catch {
    // ignore
  }
};

export const readPwaBackgroundTimestamp = (userId) => {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(getLastBgKey(userId));
    const num = raw ? Number(raw) : NaN;
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
};

export const clearPwaBackgroundTimestamp = (userId) => {
  if (!userId) return;
  try {
    localStorage.removeItem(getLastBgKey(userId));
    sessionStorage.removeItem(getSessionUnlockedKey(userId));
  } catch {
    // ignore
  }
};

export const shouldLockOnColdStart = (userId, settings) => {
  if (!userId || !settings?.enabled) return false;
  // Tras una recarga por nueva versión / recuperación de chunk no volver a pedir Passkey
  if (consumeReloadUnlockBypass()) {
    markPwaSessionUnlocked(userId);
    return false;
  }
  try {
    if (sessionStorage.getItem('pfg_pwa_just_logged_in') === '1') {
      sessionStorage.removeItem('pfg_pwa_just_logged_in');
      markPwaSessionUnlocked(userId);
      return false;
    }
  } catch {
    // ignore
  }
  if (isPwaSessionUnlocked(userId)) return false;
  if (Number(settings.timeoutSeconds) === 0) return true;
  const lastBg = readPwaBackgroundTimestamp(userId);
  if (!lastBg) return true;
  return Date.now() - lastBg >= Number(settings.timeoutSeconds) * 1000;
};

export const isPwaQuickLockSupported = () => {
  try {
    if (typeof window === 'undefined') return false;
    if (Capacitor.isNativePlatform()) return false;
    return isPasskeySupported();
  } catch {
    return false;
  }
};

export const readPwaQuickLockSettings = (userId) => {
  if (!userId || typeof localStorage === 'undefined') {
    return { enabled: false, timeoutSeconds: 300 };
  }
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return { enabled: false, timeoutSeconds: 300 };
    const parsed = JSON.parse(raw);
    const validTimeout = PWA_LOCK_TIMEOUT_OPTIONS.some((o) => o.value === Number(parsed?.timeoutSeconds))
      ? Number(parsed.timeoutSeconds)
      : 300;
    return {
      enabled: Boolean(parsed?.enabled),
      timeoutSeconds: validTimeout,
    };
  } catch {
    return { enabled: false, timeoutSeconds: 300 };
  }
};

export const savePwaQuickLockSettings = (userId, next) => {
  const validTimeout = PWA_LOCK_TIMEOUT_OPTIONS.some((o) => o.value === Number(next?.timeoutSeconds))
    ? Number(next.timeoutSeconds)
    : 300;
  const normalized = {
    enabled: Boolean(next?.enabled),
    timeoutSeconds: validTimeout,
  };
  if (!userId || typeof localStorage === 'undefined') return normalized;
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(normalized));
    if (normalized.enabled) {
      markPwaSessionUnlocked(userId);
    } else {
      clearPwaBackgroundTimestamp(userId);
    }
    window.dispatchEvent(
      new CustomEvent('pfg:pwa-lock-settings-changed', {
        detail: { userId, settings: normalized },
      })
    );
  } catch {
    // ignore storage errors
  }
  return normalized;
};

/**
 * Reutiliza la verificación criptográfica de Passkey del backend (/api/auth/sudo/passkey/*)
 * para desbloquear la pestaña/PWA (y de paso refrescar el Sudo token por 10 min).
 */
export const verifyWithPasskeyForUnlock = async () => {
  const { options } = await apiClient('/auth/sudo/passkey/options', {
    method: 'POST',
    body: {},
    _sudoRetried: true,
    queueWhenOffline: false,
  });

  let assertion;
  try {
    assertion = await startAuthentication({ optionsJSON: options });
  } catch (err) {
    if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') {
      return { success: false, cancelled: true, error: 'Verificación cancelada.' };
    }
    return { success: false, cancelled: false, error: err?.message || 'No se pudo verificar la Passkey.' };
  }

  try {
    const res = await apiClient('/auth/sudo/passkey/verify', {
      method: 'POST',
      body: { response: assertion },
      _sudoRetried: true,
      queueWhenOffline: false,
    });
    return {
      success: true,
      sudoToken: res?.sudoToken || null,
      expiresAt: res?.expiresAt || null,
    };
  } catch (err) {
    return {
      success: false,
      cancelled: false,
      error: err?.message || 'No se pudo verificar la Passkey.',
    };
  }
};
