import React, { useEffect, useRef } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  Activity,
  Bike,
  Check,
  Dumbbell,
  Flame,
  Footprints,
  Navigation,
  ShieldCheck,
  Sparkles,
  Users,
  Waves,
} from 'lucide-react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import { GlassButton, LiquidCloseButton } from '@/components/ui/GlassButton';
import { getUnselectedControlColors } from '@/constants/theme';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import {
  APP_MODES,
  CARDIO_DISCIPLINES,
  getInitialTabNameForMode,
  getInitialTabRouteForMode,
  setPendingModeNavigation,
  useAppMode,
  type AppModeId,
  type CardioDisciplineId,
} from '@/utils/appMode';
import { getContrastTextColor } from '@/utils/routineHelpers';

function ModeIcon({ modeId, color, size = 18 }: { modeId: AppModeId; color: string; size?: number }) {
  if (modeId === 'cardio') return <Footprints size={size} color={color} />;
  if (modeId === 'trainer') return <Users size={size} color={color} />;
  if (modeId === 'admin') return <ShieldCheck size={size} color={color} />;
  return <Dumbbell size={size} color={color} />;
}

function DisciplineIcon({ id, color, size = 13 }: { id: CardioDisciplineId; color: string; size?: number }) {
  if (id === 'running') return <Footprints size={size} color={color} />;
  if (id === 'cycling') return <Bike size={size} color={color} />;
  if (id === 'swimming') return <Waves size={size} color={color} />;
  if (id === 'mind') return <Sparkles size={size} color={color} />;
  if (id === 'hiit') return <Flame size={size} color={color} />;
  if (id === 'walking') return <Navigation size={size} color={color} />;
  return <Activity size={size} color={color} />;
}

export function AppModePill({
  onPress,
  compact = false,
  iconOnly = false,
}: {
  onPress: () => void;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const userProfile = useAppStore(state => state.userProfile);
  const theme = useAppStore(state => state.theme);
  const colors = useAppColors();
  const controlColors = getUnselectedControlColors(theme);
  const { appMode, allowedModes } = useAppMode(userProfile);

  if (allowedModes.length <= 1) return null;

  const meta = APP_MODES[appMode] || APP_MODES.normal;

  if (Platform.OS === 'ios') {
    return (
      <GlassButton
        onPress={() => {
          try {
            void Haptics.selectionAsync();
          } catch {}
          onPress();
        }}
        accessibilityLabel={`Modo actual: ${meta.label}. Cambiar modo`}
        theme={theme}
        noShadow
        hitSlop={4}
        style={
          iconOnly
            ? { width: 40, height: 40, borderRadius: 20 }
            : {
                height: 36,
                borderRadius: 18,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: compact ? 10 : 12,
              }
        }
      >
        <ModeIcon modeId={appMode} color={colors.tint} size={iconOnly ? 17 : compact ? 13 : 14} />
        {!iconOnly && (
          <Text style={[styles.pillText, { color: colors.text }]} numberOfLines={1}>
            {meta.shortLabel}
          </Text>
        )}
      </GlassButton>
    );
  }

  return (
    <TouchableOpacity
      onPress={() => {
        try {
          void Haptics.selectionAsync();
        } catch {}
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`Modo actual: ${meta.label}. Cambiar modo`}
      activeOpacity={0.75}
      style={[
        styles.pill,
        {
          backgroundColor: controlColors.backgroundColor,
          borderColor: colors.border,
          borderWidth: 1,
          width: iconOnly ? 34 : undefined,
          height: iconOnly ? 34 : undefined,
          justifyContent: 'center',
          paddingHorizontal: iconOnly ? 0 : compact ? 9 : 11,
          paddingVertical: iconOnly ? 0 : compact ? 5 : 6,
        },
      ]}
    >
      <ModeIcon modeId={appMode} color={colors.tint} size={iconOnly ? 16 : compact ? 13 : 14} />
      {!iconOnly && (
        <Text style={[styles.pillText, { color: colors.text }]} numberOfLines={1}>
          {meta.shortLabel}
        </Text>
      )}
    </TouchableOpacity>
  );
}

export function AppModeSwitcherSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const segments = useSegments();
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme);
  const userProfile = useAppStore(state => state.userProfile);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const controlColors = getUnselectedControlColors(theme);
  const primaryText = getContrastTextColor(colors.tint);

  const { appMode, allowedModes, setAppMode, cardioDiscipline, setCardioDiscipline } =
    useAppMode(userProfile);
  const switchingRef = useRef(false);
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    };
  }, []);

  const isAdminMissing2FA =
    String(userProfile?.role || '').toLowerCase().trim() === 'admin' &&
    !userProfile?.two_factor_enabled;

  const handleSelectMode = (modeId: AppModeId) => {
    if (switchingRef.current) return;
    if (modeId === 'admin' && isAdminMissing2FA) {
      try {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } catch {}
      onClose();
      useAppStore
        .getState()
        .showToast?.('El Panel Admin requiere activar la verificación en dos pasos (2FA).');
      setTimeout(() => {
        router.push('/two-factor-setup');
      }, 180);
      return;
    }
    switchingRef.current = true;
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    const outsideTabs = segments[0] !== '(tabs)';
    onClose();
    if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    switchTimerRef.current = setTimeout(() => {
      const applied = setAppMode(modeId);
      const targetTab = getInitialTabNameForMode(applied, userProfile);
      const targetRoute = getInitialTabRouteForMode(applied, userProfile);
      setPendingModeNavigation(applied, targetTab);
      if (outsideTabs) {
        if (router.canDismiss()) {
          router.dismissAll();
        }
        router.replace(targetRoute as any);
      }
      unlockTimerRef.current = setTimeout(() => {
        switchingRef.current = false;
      }, 250);
    }, 180);
  };

  return (
    <SwipeableBottomSheet
      visible={visible}
      onClose={onClose}
      height="74%"
      maxHeight="88%"
      scrollable
      isDark={isDark}
      backgroundColor={colors.card}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={styles.eyebrowRow}>
            <Sparkles size={13} color={colors.tint} />
            <Text style={[styles.eyebrowText, { color: colors.tint }]}>ENTORNO DE LA APP</Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Elegir modo de vista</Text>
        </View>
        <LiquidCloseButton
          onPress={onClose}
          accessibilityLabel="Cerrar selector de modo"
          hitSlop={8}
          iconSize={20}
          iconColor={colors.textSecondary}
          style={{ width: 38, height: 38 }}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        {allowedModes.map(modeId => {
          const meta = APP_MODES[modeId];
          const isSelected = appMode === modeId;
          const lockedBy2FA = modeId === 'admin' && isAdminMissing2FA;
          return (
            <View
              key={modeId}
              style={[
                styles.modeCard,
                {
                  backgroundColor: isSelected
                    ? colors.tint + '14'
                    : lockedBy2FA
                      ? '#f59e0b14'
                      : controlColors.backgroundColor,
                  borderColor: isSelected
                    ? colors.tint
                    : lockedBy2FA
                      ? '#f59e0b66'
                      : colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.78}
                onPress={() => handleSelectMode(modeId)}
                style={styles.modeRow}
              >
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor: isSelected
                        ? colors.tint
                        : lockedBy2FA
                          ? '#f59e0b24'
                          : colors.tint + '1F',
                    },
                  ]}
                >
                  {lockedBy2FA ? (
                    <FontAwesome5 name="lock" size={17} color="#f59e0b" />
                  ) : (
                    <ModeIcon modeId={modeId} color={isSelected ? primaryText : colors.tint} size={20} />
                  )}
                </View>

                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.modeTitleRow}>
                    <Text style={[styles.modeTitle, { color: colors.text }]}>{meta.label}</Text>
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: lockedBy2FA ? '#f59e0b24' : colors.tint + '18' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          { color: lockedBy2FA ? '#f59e0b' : colors.tint },
                        ]}
                      >
                        {lockedBy2FA ? 'Requiere 2FA' : meta.badge}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.modeDesc, { color: colors.textSecondary }]}>
                    {meta.description}
                  </Text>
                </View>

                <View
                  style={[
                    styles.checkCircle,
                    {
                      backgroundColor: isSelected ? colors.tint : 'transparent',
                      borderColor: isSelected ? colors.tint : colors.border,
                    },
                  ]}
                >
                  {isSelected && <Check size={13} color={primaryText} strokeWidth={3} />}
                </View>
              </TouchableOpacity>

              {modeId === 'cardio' && (
                <View style={[styles.disciplineBar, { borderTopColor: colors.border }]}>
                  {CARDIO_DISCIPLINES.map(disc => {
                    const activeDisc = cardioDiscipline === disc.id && isSelected;
                    return (
                      <TouchableOpacity
                        key={disc.id}
                        activeOpacity={0.75}
                        onPress={() => {
                          setCardioDiscipline(disc.id);
                          handleSelectMode('cardio');
                        }}
                        style={[
                          styles.discChip,
                          {
                            backgroundColor: activeDisc ? colors.tint : colors.card,
                            borderColor: activeDisc ? colors.tint : colors.border,
                            borderWidth: StyleSheet.hairlineWidth,
                          },
                        ]}
                      >
                        <DisciplineIcon
                          id={disc.id}
                          color={activeDisc ? primaryText : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.discChipText,
                            { color: activeDisc ? primaryText : colors.textSecondary },
                          ]}
                        >
                          {disc.shortLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SwipeableBottomSheet>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11.5,
    fontWeight: '800',
    maxWidth: 82,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  eyebrowText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  title: { fontSize: 20, fontWeight: '900', marginTop: 2 },
  listContent: { padding: 16, gap: 12, paddingBottom: 32 },
  modeCard: { borderRadius: 20, overflow: 'hidden' },
  modeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  iconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  modeTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  modeTitle: { fontSize: 15, fontWeight: '800' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  modeDesc: { fontSize: 12.5, lineHeight: 17 },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disciplineBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  discChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  discChipText: { fontSize: 11.5, fontWeight: '700' },
});
