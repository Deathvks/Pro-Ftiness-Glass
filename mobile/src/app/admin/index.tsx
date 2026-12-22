import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ChevronRight, Lock } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { GlassView } from 'expo-glass-effect';
import { ADMIN_SECTIONS } from '@/config/adminSections';
import { AdminScreen } from '@/components/admin/AdminUI';
import { AdminSystemBar } from '@/components/admin/AdminSystemBar';
import { useAppColors } from '@/hooks/useAppColors';
import { getAppleCardSurfaceStyle, getThemeSurfaceMode, shouldUseContentGlass } from '@/constants/theme';
import useAppStore from '@/store/useAppStore';
import apiClient from '@/services/apiClient';
import { TourTarget } from '@/components/tutorials/TourTarget';
import { useAppMode } from '@/utils/appMode';
import { getContrastTextColor } from '@/utils/colorUtils';

const ADMIN_NAVBAR_SECTION_IDS = new Set(['exercises', 'notifications', 'security']);

export function AdminIndexContent({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme);
  const userProfile = useAppStore(state => state.userProfile);
  const fetchAdminReportsCount = useAppStore((state: any) => state.fetchAdminReportsCount);
  const adminSecurityAlertCount = useAppStore((state: any) => state.adminSecurityAlertCount || 0);
  const notifications = useAppStore((state: any) => state.notifications || []);
  const { appMode } = useAppMode(userProfile);
  const dark = getThemeSurfaceMode(theme) !== 'light';
  const isIOS = Platform.OS === 'ios';
  const hideNavbarDuplicates = embedded || appMode === 'admin';
  const visibleSections = hideNavbarDuplicates
    ? ADMIN_SECTIONS.filter(section => !ADMIN_NAVBAR_SECTION_IDS.has(section.id))
    : ADMIN_SECTIONS;

  const hasSecurityAlert =
    adminSecurityAlertCount > 0 || notifications.some((n: any) => !n.is_read && n.type === 'security');

  useFocusEffect(
    useCallback(() => {
      void fetchAdminReportsCount?.();
    }, [fetchAdminReportsCount]),
  );

  if (userProfile?.role === 'admin' && !userProfile?.two_factor_enabled) {
    return (
      <AdminScreen title="Panel Admin" fallback="/(tabs)/hub" embedded={embedded}>
        <View
          style={[
            styles.gateCard,
            { backgroundColor: colors.card, borderColor: 'rgba(245, 158, 11, 0.35)' },
            getAppleCardSurfaceStyle(theme, 24),
          ]}
        >
          <View style={styles.gateIconWrap}>
            <Lock size={30} color="#f59e0b" />
          </View>
          <Text style={[styles.gateTitle, { color: colors.text }]}>2FA obligatorio para Admin</Text>
          <Text style={[styles.gateBody, { color: colors.textSecondary }]}>
            Para proteger las cuentas de usuarios y la bandeja de entrada, activa la verificación en dos pasos antes de entrar al panel de administración.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/two-factor-setup')}
            style={({ pressed }) => [
              styles.gateBtn,
              { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={[styles.gateBtnText, { color: getContrastTextColor(colors.tint) }]}>Activar 2FA ahora</Text>
          </Pressable>
        </View>
      </AdminScreen>
    );
  }

  return (
    <AdminScreen title="Panel Admin" fallback="/(tabs)/hub" embedded={embedded}>
      <TourTarget id="#tutorial-admin-panel">
        <AdminSystemBar />
      </TourTarget>
      <TourTarget id="#tutorial-admin-tabs">
      <View accessibilityLabel="Apartados del panel Admin"
        style={[styles.list, { backgroundColor: colors.card, borderColor: colors.border }, getAppleCardSurfaceStyle(theme, 24)]}>
        {shouldUseContentGlass(theme) && <GlassView pointerEvents="none" glassEffectStyle="regular" colorScheme={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
        {visibleSections.map(({ id, label, icon: Icon }, index) => {
          const danger = id === 'security';
          const accent = danger ? dark ? '#fca5a5' : '#b91c1c' : colors.tint;
          return <View key={id}>
            {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            <Pressable accessibilityRole="button"
              onPress={() => {
                void Haptics.selectionAsync().catch(() => {});
                router.push({ pathname: '/admin/[section]', params: { section: id } });
              }}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.border }]}>
              <View style={[styles.icon, { backgroundColor: accent + '20' }]}><Icon color={dark || danger ? accent : colors.text} size={isIOS ? 18 : 17} /></View>
              <Text numberOfLines={1} style={[styles.label, { color: colors.text, fontWeight: isIOS ? '600' : '700' }]}>{label}</Text>
              <View style={styles.trailing}>
                {id === 'reports' && <ReportCount dark={dark} />}
                {id === 'security' && hasSecurityAlert && (
                  <View
                    accessible
                    accessibilityLabel="Aviso de seguridad pendiente"
                    style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#ef4444' }}
                  />
                )}
                <ChevronRight size={17} color={colors.textSecondary} style={{ opacity: 0.55 }} />
              </View>
            </Pressable>
          </View>;
        })}
      </View>
      </TourTarget>
    </AdminScreen>
  );
}

export default function AdminIndex() {
  return <AdminIndexContent />;
}

function ReportCount({ dark }: { dark: boolean }) {
  const count = useAppStore((state: any) => Number(state.adminReportsCount) || 0);
  if (count === 0) return null;
  return (
    <View accessible accessibilityLabel={`${count} reportes pendientes`}
      style={[styles.reportCount, { backgroundColor: dark ? '#fca5a522' : '#fee2e2' }]}>
      <Text style={[styles.reportNumber, { color: dark ? '#fca5a5' : '#b91c1c' }]}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 51, paddingVertical: 7, paddingHorizontal: 14 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 60 },
  icon: { width: 34, height: 34, borderRadius: 10, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, fontSize: 15 },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reportCount: { minWidth: 22, minHeight: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 2 },
  reportNumber: { fontSize: 11, lineHeight: 14, fontWeight: '800', fontVariant: ['tabular-nums'], includeFontPadding: false, textAlign: 'center' },
  gateCard: { borderRadius: 24, borderWidth: 1, padding: 24, alignItems: 'center', gap: 12 },
  gateIconWrap: { width: 64, height: 64, borderRadius: 20, backgroundColor: 'rgba(245, 158, 11, 0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  gateTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  gateBody: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: 4 },
  gateBtn: { width: '100%', minHeight: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  gateBtnText: { color: '#0b0f17', fontSize: 15, fontWeight: '800' },
});
