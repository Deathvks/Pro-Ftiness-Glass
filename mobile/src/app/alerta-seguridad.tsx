import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { GlassView } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Globe,
  KeyRound,
  LogOut,
  MapPin,
  Monitor,
  ShieldAlert,
} from 'lucide-react-native';

import AnimatedScreen from '@/components/AnimatedScreen';
import GlobalHeader from '@/components/GlobalHeader';
import { SEOHead } from '@/components/SEOHead';
import { getAppleCardSurfaceStyle, shouldUseContentGlass } from '@/constants/theme';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import { inspectSecurityAlert, revokeFromSecurityAlert } from '@/services/authService';
import useAppStore from '@/store/useAppStore';
import { getContrastTextColor } from '@/utils/colorUtils';
import { resolveDeepLink } from '@/utils/deepLinking';

const REASON_LABELS: Record<string, string> = {
  new_device: 'DISPOSITIVO NUEVO',
  new_country: 'PAÍS NUEVO',
  new_device_and_country: 'DISPOSITIVO Y PAÍS NUEVOS',
  new_admin_ip: 'NUEVA IP EN CUENTA ADMIN',
};

interface AlertInfo {
  valid: boolean;
  deviceName?: string;
  ipAddress?: string;
  location?: string;
  reason?: string;
  loginAt?: string;
  sessionActive?: boolean;
  totalActiveSessions?: number;
}

interface RevokeResult {
  success: boolean;
  revokedCount: number;
  resetToken?: string;
  message?: string;
}

export default function SecurityAlertScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string }>();
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme) || 'oled';
  const isAuthenticated = useAppStore(state => state.isAuthenticated);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const useGlass = shouldUseContentGlass(theme);
  const contrastText = getContrastTextColor(colors.tint);
  const { showToast } = useToast();

  const rawParam = Array.isArray(params.token) ? params.token[0] : params.token;
  const paramToken = typeof rawParam === 'string' && rawParam.trim() ? rawParam.trim() : null;
  const [fallbackToken, setFallbackToken] = useState<string | null>(null);
  const token = paramToken ?? fallbackToken;

  const [loading, setLoading] = useState(true);
  const [alertInfo, setAlertInfo] = useState<AlertInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [revokeAll, setRevokeAll] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revokedResult, setRevokedResult] = useState<RevokeResult | null>(null);
  const [confirmedSafe, setConfirmedSafe] = useState(false);

  useEffect(() => {
    if (paramToken) return;
    let active = true;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const fromSearch = new URLSearchParams(window.location.search).get('token');
      if (fromSearch) {
        setFallbackToken(fromSearch);
      } else {
        setErrorMsg('No se ha encontrado el enlace de verificación de seguridad.');
        setLoading(false);
      }
      return;
    }

    Linking.getInitialURL()
      .then((initialUrl) => {
        if (!active) return;
        const resolved = resolveDeepLink(initialUrl);
        const fromInitial =
          resolved?.pathname === '/alerta-seguridad' ? resolved.params?.token : null;
        if (fromInitial) {
          setFallbackToken(fromInitial);
        } else {
          setErrorMsg('No se ha encontrado el enlace de verificación de seguridad.');
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setErrorMsg('No se ha encontrado el enlace de verificación de seguridad.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [paramToken]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    inspectSecurityAlert(token)
      .then((data: AlertInfo) => {
        if (!cancelled) setAlertInfo(data);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setErrorMsg(err?.message || 'Este enlace de seguridad no es válido o ha caducado.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleRevoke = async () => {
    if (!token || submitting) return;
    setSubmitting(true);
    try {
      const res = await revokeFromSecurityAlert(token, revokeAll);
      setRevokedResult(res);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showToast(res?.message || 'Sesión cerrada por seguridad.', 'success');
    } catch (err: any) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      showToast(err?.message || 'No se pudo cerrar la sesión.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoHome = () => {
    if (isAuthenticated) {
      router.replace('/(tabs)');
    } else {
      router.replace('/login');
    }
  };

  const formattedDate = alertInfo?.loginAt
    ? new Date(alertInfo.loginAt).toLocaleString('es-ES', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Reciente';

  const cardSurfaceStyle = [
    styles.card,
    {
      backgroundColor: colors.card,
      borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
    },
    getAppleCardSurfaceStyle(theme, 28),
  ];

  const subtleBoxBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';

  return (
    <AnimatedScreen
      paddingBottom={48}
      keyboardShouldPersistTaps="handled"
      header={
        <GlobalHeader
          title="Seguridad"
          showBackButton
          hideRightButtons
          onBackPress={handleGoHome}
        />
      }
    >
      <SEOHead
        title="Alerta de Seguridad - Pro Fitness Glass"
        route="alerta-seguridad"
        noIndex
      />
      <View style={styles.scrollContent}>
        <View style={styles.inner}>
          <View style={cardSurfaceStyle}>
            {useGlass && (
              <GlassView
                pointerEvents="none"
                glassEffectStyle="regular"
                colorScheme={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
            )}

            {loading ? (
              <View style={styles.centerBlock}>
                <ActivityIndicator size="large" color={colors.tint} />
                <Text style={[styles.bodyText, { color: colors.textSecondary, marginTop: 14 }]}>
                  Verificando detalles del inicio de sesión...
                </Text>
              </View>
            ) : errorMsg ? (
              <View style={styles.centerBlock}>
                <View style={[styles.iconBadge, { backgroundColor: 'rgba(239,68,68,0.14)' }]}>
                  <AlertTriangle size={32} color="#ef4444" />
                </View>
                <Text style={[styles.title, { color: colors.text, textAlign: 'center' }]}>
                  Enlace no disponible
                </Text>
                <Text style={[styles.bodyText, { color: colors.textSecondary, textAlign: 'center' }]}>
                  {errorMsg}
                </Text>
                <TouchableOpacity
                  onPress={handleGoHome}
                  activeOpacity={0.85}
                  style={[styles.primaryBtn, { backgroundColor: colors.tint }]}
                >
                  <Text style={[styles.primaryBtnText, { color: contrastText }]}>
                    {isAuthenticated ? 'Volver a la app' : 'Ir a iniciar sesión'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : confirmedSafe ? (
              <View style={styles.centerBlock}>
                <View style={[styles.iconBadge, { backgroundColor: 'rgba(16,185,129,0.14)' }]}>
                  <CheckCircle2 size={32} color="#10b981" />
                </View>
                <Text style={[styles.title, { color: colors.text, textAlign: 'center' }]}>
                  Todo en orden
                </Text>
                <Text style={[styles.bodyText, { color: colors.textSecondary, textAlign: 'center' }]}>
                  Has confirmado que este inicio de sesión era tuyo. No se ha cerrado ninguna sesión.
                </Text>
                <TouchableOpacity
                  onPress={handleGoHome}
                  activeOpacity={0.85}
                  style={[styles.primaryBtn, { backgroundColor: colors.tint }]}
                >
                  <Text style={[styles.primaryBtnText, { color: contrastText }]}>
                    Volver a la app
                  </Text>
                </TouchableOpacity>
              </View>
            ) : revokedResult ? (
              <View style={styles.centerBlock}>
                <View style={[styles.iconBadge, { backgroundColor: 'rgba(16,185,129,0.14)' }]}>
                  <CheckCircle2 size={32} color="#10b981" />
                </View>
                <Text style={[styles.title, { color: colors.text, textAlign: 'center' }]}>
                  Acceso revocado
                </Text>
                <Text style={[styles.bodyText, { color: colors.textSecondary, textAlign: 'center' }]}>
                  {revokedResult.message}
                </Text>
                <View style={styles.buttonStack}>
                  {revokedResult.resetToken && (
                    <TouchableOpacity
                      onPress={() =>
                        router.replace({
                          pathname: '/reset-password',
                          params: { token: revokedResult.resetToken },
                        })
                      }
                      activeOpacity={0.85}
                      style={[styles.dangerBtn]}
                    >
                      <KeyRound size={18} color="#ffffff" />
                      <Text style={styles.dangerBtnText}>Cambiar contraseña ahora</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={handleGoHome}
                    activeOpacity={0.85}
                    style={[styles.secondaryBtn, { backgroundColor: subtleBoxBg }]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                      {isAuthenticated ? 'Volver a la app' : 'Ir a iniciar sesión'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={{ gap: 16 }}>
                <View style={styles.headerRow}>
                  <View style={[styles.headerIconWrap, { backgroundColor: 'rgba(245,158,11,0.15)' }]}>
                    <ShieldAlert size={24} color="#f59e0b" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.eyebrow}>
                      {REASON_LABELS[alertInfo?.reason || ''] || 'ALERTA DE SEGURIDAD'}
                    </Text>
                    <Text style={[styles.title, { color: colors.text }]}>
                      ¿Has iniciado sesión tú?
                    </Text>
                  </View>
                </View>

                <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                  Revisa los detalles de este acceso. Si no reconoces el dispositivo o la ubicación, cierra la sesión inmediatamente y cambia tu contraseña.
                </Text>

                <View style={[styles.detailsBox, { backgroundColor: subtleBoxBg }]}>
                  <DetailRow
                    icon={<Monitor size={17} color={colors.tint} />}
                    label="DISPOSITIVO"
                    value={alertInfo?.deviceName || 'Desconocido'}
                    colors={colors}
                  />
                  <DetailRow
                    icon={<MapPin size={17} color={colors.tint} />}
                    label="UBICACIÓN APROXIMADA"
                    value={alertInfo?.location || 'No disponible'}
                    colors={colors}
                  />
                  <DetailRow
                    icon={<Globe size={17} color={colors.tint} />}
                    label="DIRECCIÓN IP"
                    value={alertInfo?.ipAddress || 'Desconocida'}
                    colors={colors}
                  />
                  <DetailRow
                    icon={<Clock size={17} color={colors.tint} />}
                    label="FECHA Y HORA"
                    value={formattedDate}
                    colors={colors}
                  />

                  <View
                    style={[
                      styles.statusRow,
                      { borderTopColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)' },
                    ]}
                  >
                    <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>
                      Estado de esa sesión
                    </Text>
                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor: alertInfo?.sessionActive
                            ? 'rgba(245,158,11,0.16)'
                            : 'rgba(16,185,129,0.16)',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          { color: alertInfo?.sessionActive ? '#f59e0b' : '#10b981' },
                        ]}
                      >
                        {alertInfo?.sessionActive ? 'Activa ahora' : 'Ya cerrada'}
                      </Text>
                    </View>
                  </View>
                </View>

                <Pressable
                  onPress={() => setRevokeAll(v => !v)}
                  style={[styles.toggleBox, { backgroundColor: 'rgba(239,68,68,0.08)' }]}
                >
                  <Text style={[styles.toggleText, { color: colors.textSecondary }]}>
                    Cerrar también{' '}
                    <Text style={{ fontWeight: '700', color: colors.text }}>
                      todas las demás sesiones activas
                    </Text>
                    {alertInfo?.totalActiveSessions ? ` (${alertInfo.totalActiveSessions})` : ''}
                  </Text>
                  <Switch
                    value={revokeAll}
                    onValueChange={setRevokeAll}
                    trackColor={{ false: '#6b728044', true: '#dc2626' }}
                    thumbColor="#ffffff"
                  />
                </Pressable>

                <View style={styles.buttonStack}>
                  <TouchableOpacity
                    onPress={handleRevoke}
                    disabled={submitting}
                    activeOpacity={0.85}
                    style={[styles.dangerBtn, submitting && { opacity: 0.65 }]}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <LogOut size={18} color="#ffffff" />
                    )}
                    <Text style={styles.dangerBtnText}>
                      {revokeAll
                        ? 'No fui yo: cerrar todas las sesiones'
                        : 'No fui yo: cerrar esta sesión'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setConfirmedSafe(true)}
                    disabled={submitting}
                    activeOpacity={0.85}
                    style={[styles.secondaryBtn, { backgroundColor: subtleBoxBg }]}
                  >
                    <CheckCircle2 size={18} color={colors.text} />
                    <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                      Sí, he sido yo
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </View>
    </AnimatedScreen>
  );
}

function DetailRow({
  icon,
  label,
  value,
  colors,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  colors: { text: string; textSecondary: string };
}) {
  return (
    <View style={styles.detailRow}>
      <View style={{ marginTop: 2 }}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>{label}</Text>
        <Text style={[styles.detailValue, { color: colors.text }]}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    alignItems: 'center',
  },
  inner: { width: '100%', maxWidth: 500 },
  card: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 22,
    overflow: 'hidden',
  },
  centerBlock: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#f59e0b',
    marginBottom: 2,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  detailsBox: {
    borderRadius: 18,
    padding: 14,
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 1,
  },
  statusRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  toggleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  toggleText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  buttonStack: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    width: '100%',
    minHeight: 50,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    marginTop: 6,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  dangerBtn: {
    width: '100%',
    minHeight: 50,
    borderRadius: 18,
    backgroundColor: '#dc2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  dangerBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    width: '100%',
    minHeight: 48,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
