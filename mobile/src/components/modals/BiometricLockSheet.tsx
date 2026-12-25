/* mobile/src/components/modals/BiometricLockSheet.tsx */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { LiquidGlassSwitch } from '@/components/ui/LiquidGlassSwitch';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import {
  ModalThemeBackground,
  getThemedModalBorderColor,
  getThemedModalSurfaceColor,
} from '@/components/ui/ModalThemeBackground';
import { useAppColors } from '@/hooks/useAppColors';
import { useToastStore } from '@/store/toastStore';
import useAppStore from '@/store/useAppStore';
import { getContrastTextColor } from '@/utils/colorUtils';
import {
  BIOMETRIC_TIMEOUT_OPTIONS,
  BiometricAvailability,
  BiometricLockSettings,
  checkBiometricAvailability,
  readBiometricSettings,
  saveBiometricSettings,
  verifyBiometricIdentity,
} from '@/services/biometricLockService';

interface BiometricLockSheetProps {
  visible: boolean;
  userId?: string | number | null;
  onClose: () => void;
  onSettingsChange?: (settings: BiometricLockSettings) => void;
}

export function BiometricLockSheet({
  visible,
  userId,
  onClose,
  onSettingsChange,
}: BiometricLockSheetProps) {
  const insets = useSafeAreaInsets();
  const colors = useAppColors();
  const theme = useAppStore((s) => s.theme) || 'oled';
  const showToast = useToastStore((s) => s.showToast);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const sheetBg = getThemedModalSurfaceColor(theme);
  const subtleBg = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.06)';
  const borderColor = getThemedModalBorderColor(theme);
  const accentText = getContrastTextColor(colors.tint);

  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [availability, setAvailability] = useState<BiometricAvailability>({
    supported: true,
    isAvailable: false,
    hasBiometricEnrollment: false,
    label: 'Comprobando sensor…',
  });
  const [settings, setSettings] = useState<BiometricLockSettings>({
    enabled: false,
    timeoutSeconds: 0,
  });

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setChecking(true);
    Promise.all([checkBiometricAvailability(), readBiometricSettings(userId)])
      .then(([avail, cfg]) => {
        if (!active) return;
        setAvailability(avail);
        setSettings(cfg);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [visible, userId]);

  const canConfigure = availability.supported && availability.isAvailable && !checking && Boolean(userId);

  const handleToggle = async () => {
    if (busy || !canConfigure || !userId) return;
    const enabling = !settings.enabled;
    setBusy(true);
    try {
      const verify = await verifyBiometricIdentity(
        enabling
          ? 'Confirma tu identidad para activar el bloqueo de la app'
          : 'Confirma tu identidad para desactivar el bloqueo'
      );
      if (!verify.success) {
        if (!verify.cancelled) {
          showToast(verify.error || 'No se pudo verificar tu identidad.', 'error');
        }
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const updated = await saveBiometricSettings(userId, { ...settings, enabled: enabling });
      setSettings(updated);
      onSettingsChange?.(updated);
      showToast(
        enabling
          ? 'Bloqueo biométrico activado en este dispositivo'
          : 'Bloqueo biométrico desactivado',
        'success'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleTimeout = async (timeoutSeconds: 0 | 60 | 300 | 900) => {
    if (busy || !userId) return;
    void Haptics.selectionAsync().catch(() => {});
    const updated = await saveBiometricSettings(userId, { ...settings, timeoutSeconds });
    setSettings(updated);
    onSettingsChange?.(updated);
  };

  const handleTest = async () => {
    if (busy || !canConfigure) return;
    setBusy(true);
    try {
      const verify = await verifyBiometricIdentity('Verifica que tu huella o rostro funcionan');
      if (verify.success) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        showToast('¡Verificación correcta!', 'success');
      } else if (!verify.cancelled) {
        showToast(verify.error || 'No se pudo completar la prueba.', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={busy ? undefined : onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={busy ? undefined : onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: sheetBg,
              borderColor,
              paddingBottom: Math.max(18, insets.bottom + 12),
            },
          ]}
        >
          <ModalThemeBackground theme={theme} />
          {/* Tirador superior */}
          <View
            style={[
              styles.handle,
              { backgroundColor: isDark ? 'rgba(255,255,255,0.24)' : 'rgba(15,23,42,0.18)' },
            ]}
          />

          {/* Cabecera */}
          <View style={[styles.header, { borderBottomColor: borderColor }]}>
            <View style={[styles.headerIcon, { backgroundColor: colors.tint + '22', borderColor: colors.tint + '44' }]}>
              <FontAwesome5 name="fingerprint" size={19} color={colors.tint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                Huella o rostro
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                Bloqueo rápido en este dispositivo
              </Text>
            </View>
            <LiquidCloseButton onPress={onClose} disabled={busy} size={38} iconSize={17} />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
            bounces={false}
          >
            {/* Estado del sensor */}
            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: checking
                    ? subtleBg
                    : availability.isAvailable
                    ? 'rgba(16, 185, 129, 0.12)'
                    : 'rgba(245, 158, 11, 0.12)',
                  borderColor: checking
                    ? borderColor
                    : availability.isAvailable
                    ? 'rgba(16, 185, 129, 0.35)'
                    : 'rgba(245, 158, 11, 0.35)',
                },
              ]}
            >
              <View
                style={[
                  styles.statusIcon,
                  {
                    backgroundColor: checking
                      ? subtleBg
                      : availability.isAvailable
                      ? 'rgba(16, 185, 129, 0.2)'
                      : 'rgba(245, 158, 11, 0.2)',
                  },
                ]}
              >
                {checking ? (
                  <ActivityIndicator size="small" color={colors.tint} />
                ) : (
                  <FontAwesome5
                    name={availability.isAvailable ? 'check-circle' : 'exclamation-triangle'}
                    size={16}
                    color={availability.isAvailable ? '#10b981' : '#f59e0b'}
                    solid
                  />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statusTitle, { color: colors.text }]}>
                  {checking
                    ? 'Comprobando sensor…'
                    : availability.isAvailable
                    ? availability.label
                    : 'Configura un bloqueo en tu móvil'}
                </Text>
                <Text style={[styles.statusDesc, { color: colors.textSecondary }]}>
                  {checking
                    ? 'Detectando la biometría disponible en el teléfono.'
                    : availability.isExpoGoIOS
                    ? 'Apple no permite Face ID dentro de Expo Go y usa el código del iPhone. En la app nativa compilada (TestFlight/App Store) funcionará Face ID directamente.'
                    : availability.isAvailable
                    ? availability.hasBiometricEnrollment
                      ? 'Listo para bloquear y desbloquear la app con tu biometría.'
                      : 'No hay huella/rostro registrado; se usará tu PIN o patrón.'
                    : Platform.OS === 'ios'
                    ? 'Activa Face ID, Touch ID o código en Ajustes de iOS y vuelve aquí.'
                    : 'Activa una huella, reconocimiento facial o PIN en los Ajustes de Android y vuelve aquí.'}
                </Text>
              </View>
            </View>

            {/* Interruptor */}
            <TouchableOpacity
              activeOpacity={0.75}
              disabled={!canConfigure || busy}
              onPress={() => void handleToggle()}
              style={[
                styles.switchRow,
                {
                  backgroundColor: subtleBg,
                  borderColor,
                  opacity: canConfigure ? 1 : 0.55,
                },
              ]}
            >
              <View
                style={[
                  styles.rowIcon,
                  { backgroundColor: settings.enabled ? colors.tint + '22' : subtleBg },
                ]}
              >
                <FontAwesome5
                  name={settings.enabled ? 'lock' : 'lock-open'}
                  size={15}
                  color={settings.enabled ? colors.tint : colors.textSecondary}
                />
              </View>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>Bloquear app al abrir</Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  {settings.enabled ? 'Protección activa en este móvil' : 'Desactivado actualmente'}
                </Text>
              </View>
              {busy ? (
                <ActivityIndicator size="small" color={colors.tint} />
              ) : (
                <LiquidGlassSwitch
                  value={settings.enabled}
                  onValueChange={() => void handleToggle()}
                  tintColor={colors.tint}
                  isDark={isDark}
                  disabled={!canConfigure || busy}
                />
              )}
            </TouchableOpacity>

            {/* Tiempo de espera */}
            <View style={{ gap: 10, opacity: settings.enabled ? 1 : 0.55 }}>
              <View style={styles.sectionLabelRow}>
                <FontAwesome5 name="clock" size={12} color={colors.tint} />
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  PEDIR DESBLOQUEO AL VOLVER TRAS
                </Text>
              </View>
              <View style={styles.timeoutGrid}>
                {BIOMETRIC_TIMEOUT_OPTIONS.map((opt) => {
                  const active = settings.timeoutSeconds === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      activeOpacity={0.8}
                      disabled={busy || !availability.supported}
                      onPress={() => void handleTimeout(opt.value)}
                      style={[
                        styles.timeoutChip,
                        {
                          backgroundColor: active ? colors.tint : subtleBg,
                          borderColor: active ? colors.tint : borderColor,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.timeoutText,
                          { color: active ? accentText : colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Nota privacidad */}
            <View style={styles.noteRow}>
              <FontAwesome5 name="shield-alt" size={13} color={colors.tint} style={{ marginTop: 2 }} />
              <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                Tu huella o rostro nunca sale de tu móvil: la verificación la realiza únicamente el sistema operativo.
              </Text>
            </View>

            {/* Acciones */}
            <View style={styles.actionsRow}>
              {canConfigure && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={busy}
                  onPress={() => void handleTest()}
                  style={[styles.secondaryBtn, { backgroundColor: subtleBg, borderColor }]}
                >
                  <FontAwesome5 name="fingerprint" size={14} color={colors.text} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Probar</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={onClose}
                style={[styles.primaryBtn, { backgroundColor: colors.tint }]}
              >
                <Text style={[styles.primaryBtnText, { color: accentText }]}>Listo</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 99,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 20,
    gap: 16,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  statusIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  statusDesc: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 2,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  timeoutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeoutChip: {
    flexGrow: 1,
    minWidth: '22%',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeoutText: {
    fontSize: 12,
    fontWeight: '800',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingHorizontal: 2,
  },
  noteText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
