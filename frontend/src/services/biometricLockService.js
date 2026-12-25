/* frontend/src/services/biometricLockService.js */
import { Capacitor } from '@capacitor/core';
import { BiometryType, NativeBiometric } from '@capgo/capacitor-native-biometric';

export const BIOMETRIC_TIMEOUT_OPTIONS = [
  { value: 0, label: 'Al instante' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' },
];

const getStorageKey = (userId) => `pfg_biometric_lock_${userId || 'default'}`;

export const isBiometricPlatformSupported = () => {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const readBiometricSettings = (userId) => {
  if (!userId || typeof localStorage === 'undefined') {
    return { enabled: false, timeoutSeconds: 0 };
  }
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return { enabled: false, timeoutSeconds: 0 };
    const parsed = JSON.parse(raw);
    const validTimeout = BIOMETRIC_TIMEOUT_OPTIONS.some((o) => o.value === Number(parsed?.timeoutSeconds))
      ? Number(parsed.timeoutSeconds)
      : 0;
    return {
      enabled: Boolean(parsed?.enabled),
      timeoutSeconds: validTimeout,
    };
  } catch {
    return { enabled: false, timeoutSeconds: 0 };
  }
};

export const saveBiometricSettings = (userId, next) => {
  if (!userId || typeof localStorage === 'undefined') return { enabled: false, timeoutSeconds: 0 };
  const normalized = {
    enabled: Boolean(next?.enabled),
    timeoutSeconds: BIOMETRIC_TIMEOUT_OPTIONS.some((o) => o.value === Number(next?.timeoutSeconds))
      ? Number(next.timeoutSeconds)
      : 0,
  };
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(normalized));
    window.dispatchEvent(
      new CustomEvent('pfg:biometric-settings-changed', {
        detail: { userId, settings: normalized },
      })
    );
  } catch {
    // ignore storage errors
  }
  return normalized;
};

export const getBiometryLabel = (biometryType) => {
  switch (biometryType) {
    case BiometryType.FACE_ID:
      return 'Face ID';
    case BiometryType.TOUCH_ID:
      return 'Touch ID';
    case BiometryType.FACE_AUTHENTICATION:
      return 'Reconocimiento facial';
    case BiometryType.FINGERPRINT:
      return 'Huella dactilar';
    case BiometryType.IRIS_AUTHENTICATION:
      return 'Escaneo de iris';
    case BiometryType.MULTIPLE:
      return 'Huella o reconocimiento facial';
    case BiometryType.DEVICE_CREDENTIAL:
      return 'PIN o patrón del dispositivo';
    default:
      return 'Biometría del dispositivo';
  }
};

export const checkBiometricAvailability = async () => {
  if (!isBiometricPlatformSupported()) {
    return {
      supported: false,
      isAvailable: false,
      biometryType: BiometryType.NONE,
      label: 'Solo disponible en la app móvil',
      deviceIsSecure: false,
      hasBiometricEnrollment: false,
    };
  }

  try {
    const bioOnly = await NativeBiometric.isAvailable({ useFallback: false });
    if (bioOnly?.isAvailable) {
      return {
        supported: true,
        isAvailable: true,
        biometryType: bioOnly.biometryType,
        label: getBiometryLabel(bioOnly.biometryType),
        deviceIsSecure: Boolean(bioOnly.deviceIsSecure),
        hasBiometricEnrollment: true,
      };
    }

    const withFallback = await NativeBiometric.isAvailable({ useFallback: true });
    return {
      supported: true,
      isAvailable: Boolean(withFallback?.isAvailable),
      biometryType: withFallback?.biometryType ?? BiometryType.NONE,
      label: withFallback?.isAvailable
        ? getBiometryLabel(withFallback.biometryType)
        : 'Sin huella ni bloqueo configurado',
      deviceIsSecure: Boolean(withFallback?.deviceIsSecure),
      hasBiometricEnrollment: false,
    };
  } catch {
    return {
      supported: true,
      isAvailable: false,
      biometryType: BiometryType.NONE,
      label: 'No se pudo comprobar el sensor',
      deviceIsSecure: false,
      hasBiometricEnrollment: false,
    };
  }
};

export const verifyBiometricIdentity = async ({
  reason = 'Confirma tu identidad para continuar',
  title = 'Pro Fitness Glass',
  subtitle = 'Desbloqueo de seguridad',
  allowCredentialOnly = false,
} = {}) => {
  if (!isBiometricPlatformSupported()) {
    return { success: false, error: 'Solo disponible en la app Android.' };
  }

  const isAndroid = Capacitor.getPlatform() === 'android';

  try {
    if (allowCredentialOnly && isAndroid) {
      await NativeBiometric.verifyIdentity({
        title,
        subtitle,
        description: reason,
        allowedBiometryTypes: [BiometryType.DEVICE_CREDENTIAL],
      });
      return { success: true };
    }

    await NativeBiometric.verifyIdentity({
      reason,
      title,
      subtitle,
      description: reason,
      negativeButtonText: 'Cancelar',
      maxAttempts: 5,
      useFallback: !isAndroid,
    });
    return { success: true };
  } catch (err) {
    const code = Number(err?.code);
    const msg = String(err?.message || '').toLowerCase();
    const cancelled =
      code === 10 ||
      code === 13 ||
      code === 16 ||
      msg.includes('cancel') ||
      msg.includes('user_cancel');
    return {
      success: false,
      cancelled,
      error: cancelled ? 'Verificación cancelada.' : err?.message || 'No se pudo verificar tu identidad.',
    };
  }
};
