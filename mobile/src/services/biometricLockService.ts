/* mobile/src/services/biometricLockService.ts */
import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';

export interface BiometricLockSettings {
  enabled: boolean;
  timeoutSeconds: 0 | 60 | 300 | 900;
}

export interface BiometricAvailability {
  supported: boolean;
  isAvailable: boolean;
  hasBiometricEnrollment: boolean;
  isExpoGoIOS?: boolean;
  label: string;
}

export const BIOMETRIC_SETTINGS_EVENT = 'pfg_biometric_settings_changed';

export const BIOMETRIC_TIMEOUT_OPTIONS: Array<{ value: 0 | 60 | 300 | 900; label: string }> = [
  { value: 0, label: 'Al instante' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' },
];

const getStorageKey = (userId: string | number) => `pfg_biometric_lock_${userId}`;

const VALID_TIMEOUTS = new Set([0, 60, 300, 900]);

export const isBiometricSupportedPlatform = () => Platform.OS === 'android' || Platform.OS === 'ios';

export async function readBiometricSettings(userId?: string | number | null): Promise<BiometricLockSettings> {
  if (!userId) return { enabled: false, timeoutSeconds: 0 };
  try {
    const raw = await AsyncStorage.getItem(getStorageKey(userId));
    if (!raw) return { enabled: false, timeoutSeconds: 0 };
    const parsed = JSON.parse(raw);
    const t = Number(parsed?.timeoutSeconds);
    return {
      enabled: Boolean(parsed?.enabled),
      timeoutSeconds: (VALID_TIMEOUTS.has(t) ? t : 0) as 0 | 60 | 300 | 900,
    };
  } catch {
    return { enabled: false, timeoutSeconds: 0 };
  }
}

export async function saveBiometricSettings(
  userId: string | number,
  next: BiometricLockSettings
): Promise<BiometricLockSettings> {
  const normalized: BiometricLockSettings = {
    enabled: Boolean(next.enabled),
    timeoutSeconds: (VALID_TIMEOUTS.has(next.timeoutSeconds) ? next.timeoutSeconds : 0) as 0 | 60 | 300 | 900,
  };
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(normalized));
  DeviceEventEmitter.emit(BIOMETRIC_SETTINGS_EVENT, { userId, settings: normalized });
  return normalized;
}

export async function checkBiometricAvailability(): Promise<BiometricAvailability> {
  if (!isBiometricSupportedPlatform()) {
    return {
      supported: false,
      isAvailable: false,
      hasBiometricEnrollment: false,
      label: 'Solo disponible en móvil',
    };
  }

  try {
    const [hasHardware, isEnrolled, level, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.getEnrolledLevelAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);

    const hasFace = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    const hasFinger = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
    const hasIris = types.includes(LocalAuthentication.AuthenticationType.IRIS);

    let label = 'Biometría del dispositivo';
    if (hasFace && hasFinger) label = 'Huella o reconocimiento facial';
    else if (hasFace) label = Platform.OS === 'ios' ? 'Face ID' : 'Reconocimiento facial';
    else if (hasFinger) label = Platform.OS === 'ios' ? 'Touch ID' : 'Huella dactilar';
    else if (hasIris) label = 'Escaneo de iris';

    const hasDeviceSecret = level !== LocalAuthentication.SecurityLevel.NONE;
    const isExpoGoIOS =
      Platform.OS === 'ios' &&
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
    const isAvailable = (hasHardware && isEnrolled) || hasDeviceSecret;

    if (isExpoGoIOS && hasFace) {
      return {
        supported: true,
        isAvailable,
        hasBiometricEnrollment: false,
        isExpoGoIOS: true,
        label: isAvailable ? 'Código del iPhone (Expo Go)' : 'Sin bloqueo configurado',
      };
    }

    return {
      supported: true,
      isAvailable,
      hasBiometricEnrollment: hasHardware && isEnrolled,
      isExpoGoIOS: false,
      label: hasHardware && isEnrolled ? label : hasDeviceSecret ? 'PIN o patrón del dispositivo' : 'Sin bloqueo configurado',
    };
  } catch {
    return {
      supported: true,
      isAvailable: false,
      hasBiometricEnrollment: false,
      label: 'No se pudo comprobar el sensor',
    };
  }
}

export async function verifyBiometricIdentity(promptMessage = 'Confirma tu identidad para continuar'): Promise<{
  success: boolean;
  cancelled?: boolean;
  error?: string;
}> {
  if (!isBiometricSupportedPlatform()) {
    return { success: false, error: 'Solo disponible en móvil.' };
  }

  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancelar',
      fallbackLabel: 'Usar PIN',
      disableDeviceFallback: false,
    });

    if (result.success) {
      return { success: true };
    }

    const cancelled = result.error === 'user_cancel' || result.error === 'system_cancel' || result.error === 'app_cancel';
    return {
      success: false,
      cancelled,
      error: cancelled ? 'Verificación cancelada.' : 'No se pudo verificar tu identidad.',
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Error al abrir la verificación biométrica.',
    };
  }
}
