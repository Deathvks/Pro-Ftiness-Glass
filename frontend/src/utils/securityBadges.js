/* frontend/src/utils/securityBadges.js */
import { isBiometricPlatformSupported } from '../services/biometricLockService';

const getStorage = () => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

export const PASSKEY_BADGE_PREFIX = 'visited_security_passkeys_v1_';
export const BIOMETRIC_BADGE_PREFIX = 'visited_security_biometric_v1_';

export const readSecurityBadgeState = (userId) => {
  const biometricSupported = isBiometricPlatformSupported();
  if (!userId) {
    return {
      passkeysSeen: true,
      biometricSeen: true,
      hasUnseen: false,
      biometricSupported,
    };
  }
  const storage = getStorage();
  const passkeysSeen = storage?.getItem(`${PASSKEY_BADGE_PREFIX}${userId}`) === 'true';
  const biometricSeen = biometricSupported
    ? storage?.getItem(`${BIOMETRIC_BADGE_PREFIX}${userId}`) === 'true'
    : true;
  return {
    passkeysSeen,
    biometricSeen,
    hasUnseen: !passkeysSeen || !biometricSeen,
    biometricSupported,
  };
};

export const markSecurityBadgeSeen = (userId, method) => {
  if (!userId) return;
  const storage = getStorage();
  const key =
    method === 'biometric'
      ? `${BIOMETRIC_BADGE_PREFIX}${userId}`
      : `${PASSKEY_BADGE_PREFIX}${userId}`;
  try {
    storage?.setItem(key, 'true');
  } catch {}
  try {
    window.dispatchEvent(new Event('hub-badges-updated'));
  } catch {}
};
