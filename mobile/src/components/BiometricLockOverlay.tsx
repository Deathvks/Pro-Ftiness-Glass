/* mobile/src/components/BiometricLockOverlay.tsx */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  DeviceEventEmitter,
  Easing,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { getThemeBaseBackground } from '@/constants/theme';
import { getContrastTextColor } from '@/utils/colorUtils';
import {
  BIOMETRIC_SETTINGS_EVENT,
  checkBiometricAvailability,
  isBiometricSupportedPlatform,
  readBiometricSettings,
  verifyBiometricIdentity,
} from '@/services/biometricLockService';

interface BiometricLockOverlayProps {
  isAuthenticated: boolean;
  userId?: string | number | null;
  onLogout: () => void;
}

export function BiometricLockOverlay({
  isAuthenticated,
  userId,
  onLogout,
}: BiometricLockOverlayProps) {
  const supported = isBiometricSupportedPlatform();
  const insets = useSafeAreaInsets();
  const colors = useAppColors();
  const theme = useAppStore((s) => s.theme) || 'oled';
  const baseBg = getThemeBaseBackground(theme);
  const accentText = getContrastTextColor(colors.tint);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);

  const [locked, setLocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [sensorLabel, setSensorLabel] = useState('huella o rostro');
  const [errorMsg, setErrorMsg] = useState('');
  const setAppLocked = useAppStore((s) => (s as any).setAppLocked);

  useEffect(() => {
    setAppLocked?.(Boolean(locked && isAuthenticated));
    return () => {
      setAppLocked?.(false);
    };
  }, [locked, isAuthenticated, setAppLocked]);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const isPromptingRef = useRef(false);
  const lastBgAtRef = useRef<number | null>(null);
  const lastUnlockedAtRef = useRef(0);
  const hasAutoPromptedRef = useRef(false);
  const enabledRef = useRef(false);
  const timeoutRef = useRef(0);

  useEffect(() => {
    if (!locked) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.14,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [locked, pulseAnim]);

  const attemptUnlock = useCallback(async () => {
    if (!supported || isPromptingRef.current) return;
    isPromptingRef.current = true;
    setUnlocking(true);
    setErrorMsg('');

    try {
      const avail = await checkBiometricAvailability();
      if (!avail.isAvailable) {
        setLocked(false);
        return;
      }
      setSensorLabel(avail.label.toLowerCase());

      const res = await verifyBiometricIdentity('Desbloquea Pro Fitness Glass');
      if (res.success) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        lastUnlockedAtRef.current = Date.now();
        lastBgAtRef.current = null;
        hasAutoPromptedRef.current = false;
        setLocked(false);
      } else if (!res.cancelled) {
        setErrorMsg(res.error || 'No se pudo verificar tu identidad.');
      }
    } finally {
      setUnlocking(false);
      setTimeout(() => {
        isPromptingRef.current = false;
      }, 350);
    }
  }, [supported]);

  // Cargar configuración al iniciar sesión o cambiar de usuario
  useEffect(() => {
    if (!supported) return undefined;
    if (!isAuthenticated || !userId) {
      enabledRef.current = false;
      timeoutRef.current = 0;
      setLocked(false);
      hasAutoPromptedRef.current = false;
      return undefined;
    }

    let active = true;
    readBiometricSettings(userId).then((cfg) => {
      if (!active) return;
      enabledRef.current = cfg.enabled;
      timeoutRef.current = cfg.timeoutSeconds;
      if (cfg.enabled) {
        hasAutoPromptedRef.current = false;
        setLocked(true);
      } else {
        setLocked(false);
      }
    });

    const sub = DeviceEventEmitter.addListener(BIOMETRIC_SETTINGS_EVENT, (payload) => {
      if (String(payload?.userId) !== String(userId)) return;
      enabledRef.current = Boolean(payload?.settings?.enabled);
      timeoutRef.current = Number(payload?.settings?.timeoutSeconds || 0);
      if (!enabledRef.current) setLocked(false);
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, [supported, isAuthenticated, userId]);

  // Auto-disparar verificación una vez al mostrar bloqueo
  useEffect(() => {
    if (!locked || !supported || hasAutoPromptedRef.current) return undefined;
    hasAutoPromptedRef.current = true;
    const timer = setTimeout(() => {
      void attemptUnlock();
    }, 220);
    return () => clearTimeout(timer);
  }, [locked, supported, attemptUnlock]);

  // Detectar segundo plano -> primer plano
  useEffect(() => {
    if (!supported || !isAuthenticated || !userId) return undefined;

    const sub = AppState.addEventListener('change', (nextState) => {
      if (isPromptingRef.current || !enabledRef.current) return;

      if (nextState === 'background') {
        if (lastBgAtRef.current === null) {
          lastBgAtRef.current = Date.now();
        }
        return;
      }

      if (nextState === 'active') {
        const sinceUnlock = Date.now() - lastUnlockedAtRef.current;
        if (sinceUnlock < 1200) {
          lastBgAtRef.current = null;
          return;
        }
        const bgAt = lastBgAtRef.current;
        lastBgAtRef.current = null;
        if (bgAt === null) return;

        const awaySec = (Date.now() - bgAt) / 1000;
        if (awaySec >= timeoutRef.current) {
          hasAutoPromptedRef.current = false;
          setLocked(true);
        }
      }
    });

    return () => sub.remove();
  }, [supported, isAuthenticated, userId]);

  if (!locked || !isAuthenticated) return null;

  return (
    <View
      style={[
        styles.overlay,
        {
          backgroundColor: baseBg,
          paddingTop: Math.max(36, insets.top + 22),
          paddingBottom: Math.max(28, insets.bottom + 18),
        },
      ]}
    >
      {/* Badge superior */}
      <View
        style={[
          styles.badge,
          {
            backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)',
            borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.1)',
          },
        ]}
      >
        <FontAwesome5 name="lock" size={11} color={colors.tint} />
        <Text style={[styles.badgeText, { color: colors.textSecondary }]}>APP BLOQUEADA</Text>
      </View>

      {/* Bloque central */}
      <View style={styles.center}>
        <Image source={require('../../assets/images/icon.png')} style={styles.logo} />

        <View style={styles.pulseWrap}>
          <Animated.View
            style={[
              styles.pulseRing,
              {
                backgroundColor: colors.tint + '24',
                transform: [{ scale: pulseAnim }],
              },
            ]}
          />
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={unlocking}
            onPress={() => void attemptUnlock()}
            style={[
              styles.fingerBtn,
              {
                backgroundColor: colors.tint + '22',
                borderColor: colors.tint + '77',
              },
            ]}
            accessibilityLabel="Desbloquear con biometría"
          >
            {unlocking ? (
              <ActivityIndicator size="large" color={colors.tint} />
            ) : (
              <FontAwesome5 name="fingerprint" size={44} color={colors.tint} />
            )}
          </TouchableOpacity>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>Pro Fitness Glass</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Usa tu <Text style={{ color: colors.text, fontWeight: '700' }}>{sensorLabel}</Text> para acceder a tus entrenamientos y datos.
        </Text>

        {Boolean(errorMsg) && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}
      </View>

      {/* Acciones inferiores */}
      <View style={styles.bottom}>
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={unlocking}
          onPress={() => void attemptUnlock()}
          style={[styles.unlockBtn, { backgroundColor: colors.tint }]}
        >
          <FontAwesome5 name="fingerprint" size={17} color={accentText} />
          <Text style={[styles.unlockBtnText, { color: accentText }]}>
            {unlocking ? 'Verificando…' : 'Desbloquear'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.75} onPress={onLogout} style={styles.logoutBtn}>
          <FontAwesome5 name="sign-out-alt" size={13} color={colors.textSecondary} />
          <Text style={[styles.logoutText, { color: colors.textSecondary }]}>Cerrar sesión</Text>
        </TouchableOpacity>

        <View style={styles.secureNote}>
          <FontAwesome5 name="shield-alt" size={11} color={colors.textSecondary} />
          <Text style={[styles.secureNoteText, { color: colors.textSecondary }]}>
            Verificación local segura
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999990,
    elevation: 999990,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 26,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  center: {
    alignItems: 'center',
    maxWidth: 320,
    width: '100%',
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 18,
    marginBottom: 24,
  },
  pulseWrap: {
    width: 116,
    height: 116,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  pulseRing: {
    position: 'absolute',
    width: 116,
    height: 116,
    borderRadius: 99,
  },
  fingerBtn: {
    width: 96,
    height: 96,
    borderRadius: 99,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  errorBox: {
    marginTop: 16,
    width: '100%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.3)',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ef4444',
    textAlign: 'center',
  },
  bottom: {
    width: '100%',
    maxWidth: 320,
    gap: 10,
  },
  unlockBtn: {
    minHeight: 54,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  unlockBtnText: {
    fontSize: 16,
    fontWeight: '900',
  },
  logoutBtn: {
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: '700',
  },
  secureNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    opacity: 0.7,
    paddingTop: 2,
  },
  secureNoteText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
