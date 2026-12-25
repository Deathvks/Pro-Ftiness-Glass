/* mobile/src/components/ActivationSection.tsx */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GlassView } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { FontAwesome5 } from '@expo/vector-icons';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Gift,
  HeartPulse,
  ListFilter,
  Play,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Target,
  Utensils,
  X,
} from 'lucide-react-native';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import useAppStore from '@/store/useAppStore';
import apiClient from '@/services/apiClient';
import { getContrastTextColor } from '@/utils/colorUtils';
import { getAppleCardSurfaceStyle, isAtmosphericTheme, shouldUseContentGlass } from '@/constants/theme';

let _mobileActivationCache: { key: string | null; ts: number; data: any } = {
  key: null,
  ts: 0,
  data: null,
};
const CACHE_TTL_MS = 45000;

const getDismissKey = (userId: number | string) => `pfg_activation_dismissed_${userId}`;

interface ActivationSectionProps {
  userProfile: any;
  routines: any[];
  workoutLog: any[];
  nutritionCount?: number;
  isWorkoutTimerActive: boolean;
  activeWorkout: any;
  completedRoutineIdsToday: Array<string | number>;
  isCompactScreen?: boolean;
  onStartRoutine: (routine: any) => void;
  onNavigateRoutines: (params?: Record<string, string>) => void;
  onNavigateNutrition: () => void;
  onNavigateGoal: () => void;
  onOpenActiveWorkout: () => void;
}

export function ActivationSection({
  userProfile,
  routines = [],
  workoutLog = [],
  nutritionCount = 0,
  isWorkoutTimerActive,
  activeWorkout,
  completedRoutineIdsToday = [],
  isCompactScreen = false,
  onStartRoutine,
  onNavigateRoutines,
  onNavigateNutrition,
  onNavigateGoal,
  onOpenActiveWorkout,
}: ActivationSectionProps) {
  const colors = useAppColors();
  const { showToast } = useToast();
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 700;
  const isTinyPhone = windowWidth < 360;
  const theme = useAppStore((state) => state.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const contrastText = getContrastTextColor(colors.tint);
  const hasThemedSurface = isAtmosphericTheme(theme);
  const useGlass = shouldUseContentGlass(theme);
  const cardSurface = getAppleCardSurfaceStyle(theme, 26);

  const userId = userProfile?.id;
  const cacheKey = `${userId || ''}|${workoutLog.length}|${routines.length}|${nutritionCount}|${userProfile?.goal || ''}|${userProfile?.activity_level || ''}`;

  const [data, setData] = useState<any>(() =>
    _mobileActivationCache.key === cacheKey ? _mobileActivationCache.data : null
  );
  const [dismissed, setDismissed] = useState(false);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    AsyncStorage.getItem(getDismissKey(userId))
      .then((val) => {
        if (active) setDismissed(val === '1');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const now = Date.now();
    if (
      _mobileActivationCache.key === cacheKey &&
      now - _mobileActivationCache.ts < CACHE_TTL_MS &&
      _mobileActivationCache.data
    ) {
      setData(_mobileActivationCache.data);
      return;
    }

    apiClient('/gamification/activation')
      .then((res: any) => {
        if (!active || !res) return;
        _mobileActivationCache = { key: cacheKey, ts: Date.now(), data: res };
        setData(res);
      })
      .catch(() => {
        // Silencioso: fallback local muestra la rutina sugerida
      });

    return () => {
      active = false;
    };
  }, [userId, cacheKey]);

  const fallbackTodayRoutine = useMemo(() => {
    if (!Array.isArray(routines) || routines.length === 0) return null;
    const completedSet = new Set(completedRoutineIdsToday.map((id) => String(id)));
    const next = routines.find((r) => !completedSet.has(String(r.id))) || routines[0];
    return {
      id: next.id,
      name: next.name,
      description: next.description || null,
      reason: 'fallback',
      reasonLabel: completedSet.has(String(next.id))
        ? 'Ya completada hoy'
        : 'Recomendada para hoy',
      completedToday: completedSet.has(String(next.id)),
      isTrainerAssigned: false,
    };
  }, [routines, completedRoutineIdsToday]);

  const todayRoutine = data?.todayRoutine || fallbackTodayRoutine;
  const isCompletedToday = Boolean(
    todayRoutine &&
      (todayRoutine.completedToday ||
        completedRoutineIdsToday.some((id) => String(id) === String(todayRoutine.id)))
  );

  const activation = data?.activation || null;
  const showChecklist = Boolean(
    activation &&
      activation.visible &&
      !activation.bonusClaimed &&
      (!dismissed || activation.canClaim)
  );

  const isZeroWorkouts = workoutLog.length === 0;
  const showTodayHero = !(activeWorkout && isWorkoutTimerActive) && (todayRoutine || isZeroWorkouts);
  const nextPrTargets: any[] = Array.isArray(data?.nextPrTargets) ? data.nextPrTargets : [];
  const primaryTarget = nextPrTargets[0] || null;
  const muscleRecovery = data?.muscleRecovery || null;
  const showRecoveryCard = Boolean(
    muscleRecovery &&
      muscleRecovery.hasData &&
      Array.isArray(muscleRecovery.groups) &&
      muscleRecovery.groups.length > 0
  );
  const showTargetsCard = nextPrTargets.length > 0;
  const showPassiveRow = showTargetsCard || showRecoveryCard;
  const streakProtection = data?.streakProtection || null;
  const streakRecovery = streakProtection?.recovery || null;
  const showStreakCard = Boolean(
    streakProtection &&
      (streakRecovery ||
        streakProtection.shieldEarned ||
        streakProtection.currentStreak > 0 ||
        streakProtection.sessionsThisWeek > 0)
  );

  if (!showTodayHero && !showChecklist && !showPassiveRow && !showStreakCard) {
    return null;
  }

  const handleStartToday = () => {
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    if (activeWorkout && isWorkoutTimerActive) {
      onOpenActiveWorkout();
      return;
    }
    if (!todayRoutine) {
      onNavigateRoutines();
      return;
    }
    const found =
      routines.find((r) => String(r.id) === String(todayRoutine.id)) || {
        id: todayRoutine.id,
        name: todayRoutine.name,
        description: todayRoutine.description || '',
      };
    onStartRoutine(found);
  };

  const handleItemPress = (action: string) => {
    try {
      void Haptics.selectionAsync();
    } catch {}
    switch (action) {
      case 'start_routine':
        handleStartToday();
        break;
      case 'nutrition':
        onNavigateNutrition();
        break;
      case 'profile':
        onNavigateGoal();
        break;
      case 'routines':
      default:
        onNavigateRoutines();
        break;
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    if (userId) {
      void AsyncStorage.setItem(getDismissKey(userId), '1').catch(() => {});
    }
  };

  const handleClaimBonus = async () => {
    if (claiming || !activation?.canClaim) return;
    setClaiming(true);
    try {
      const res: any = await apiClient('/gamification/activation/claim', {
        method: 'POST',
        queueWhenOffline: false,
      });
      if (res?.claimed) {
        try {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}
        const updatedData = {
          ...data,
          activation: {
            ...activation,
            visible: false,
            bonusClaimed: true,
            canClaim: false,
          },
        };
        _mobileActivationCache = { key: cacheKey, ts: Date.now(), data: updatedData };
        setData(updatedData);
        useAppStore.setState((state: any) => ({
          gamification: {
            ...(state.gamification || {}),
            xp: res.xp ?? state.gamification?.xp,
            level: res.level ?? state.gamification?.level,
          },
        }));
        showToast(
          `¡Reto completado! Has ganado +${res.xpAdded || activation.bonusXp} XP`,
          'success'
        );
      }
    } catch (err: any) {
      showToast(err?.message || 'No se pudo reclamar el bonus ahora.', 'error');
    } finally {
      setClaiming(false);
    }
  };

  const progressPct = activation
    ? Math.min(100, Math.round((activation.completedCount / Math.max(1, activation.totalCount)) * 100))
    : 0;

  return (
    <View style={styles.container}>
      {showTodayHero && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 4, marginBottom: -4 }}>
          <FontAwesome5 name="dumbbell" size={11} color={colors.tint} />
          <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 1.3, color: colors.textSecondary, textTransform: 'uppercase' }}>
            Plan de hoy
          </Text>
        </View>
      )}
      {showTodayHero && (
        <View
          style={[
            styles.card,
            cardSurface,
            {
              borderColor: isCompletedToday ? 'rgba(16, 185, 129, 0.45)' : colors.tint + '44',
              backgroundColor: hasThemedSurface
                ? colors.card
                : isCompletedToday
                ? 'rgba(16, 185, 129, 0.10)'
                : colors.tint + '10',
            },
          ]}
        >
          {useGlass && (
            <GlassView
              glassEffectStyle="regular"
              colorScheme={isDark ? 'dark' : 'light'}
              style={[StyleSheet.absoluteFill, { borderRadius: 26 }]}
            />
          )}

          <View style={styles.heroRow}>
            <View
              style={[
                styles.heroIcon,
                {
                  backgroundColor: isCompletedToday ? '#10b981' : colors.tint + '22',
                },
              ]}
            >
              {isCompletedToday ? (
                <CheckCircle2 size={22} color="#fff" />
              ) : (
                <Sparkles size={20} color={colors.tint} />
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.badgeRow}>
                <Text
                  style={[
                    styles.eyebrow,
                    { color: isCompletedToday ? '#10b981' : colors.tint },
                  ]}
                >
                  {isCompletedToday
                    ? '¡COMPLETADO HOY!'
                    : isZeroWorkouts
                    ? 'TU PRIMER PASO HOY'
                    : 'HOY TE TOCA'}
                </Text>
                {todayRoutine?.isTrainerAssigned && (
                  <View
                    style={[
                      styles.trainerPill,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255,255,255,0.1)'
                          : 'rgba(0,0,0,0.06)',
                      },
                    ]}
                  >
                    <Text style={[styles.trainerPillText, { color: colors.textSecondary }]}>
                      Entrenador
                    </Text>
                  </View>
                )}
              </View>
              <Text
                numberOfLines={2}
                style={[
                  styles.heroTitle,
                  isCompactScreen && { fontSize: 16 },
                  { color: colors.text },
                ]}
              >
                {todayRoutine ? todayRoutine.name : 'Empieza en menos de 1 minuto'}
              </Text>
              <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
                {todayRoutine
                  ? isCompletedToday
                    ? 'Buen trabajo. Puedes descansar o iniciar otra sesión.'
                    : todayRoutine.reasonLabel
                  : 'Crea tu primera rutina, importa desde Hevy / Strong o registra tu comida.'}
              </Text>
              {todayRoutine && !isCompletedToday && primaryTarget && (
                <View
                  style={[
                    styles.inlineTargetPill,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.07)'
                        : 'rgba(0,0,0,0.04)',
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Target size={11} color={colors.tint} />
                  <Text style={[styles.inlineTargetText, { color: colors.text }]}>
                    {`${primaryTarget.exerciseName} ${primaryTarget.targetDisplay}`}
                  </Text>
                  <Text style={[styles.inlineTargetDelta, { color: colors.tint }]}>
                    {`(${primaryTarget.deltaLabel})`}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.heroActions}>
            {todayRoutine ? (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={handleStartToday}
                style={[styles.primaryBtn, { backgroundColor: colors.tint }]}
              >
                <Play size={14} color={contrastText} fill={contrastText} />
                <Text style={[styles.primaryBtnText, { color: contrastText }]}>
                  {isCompletedToday
                    ? 'Repetir sesión'
                    : isZeroWorkouts
                    ? 'Empezar mi primer entreno'
                    : 'Empezar ahora'}
                </Text>
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => onNavigateRoutines()}
                  style={[styles.primaryBtn, { backgroundColor: colors.tint }]}
                >
                  <Plus size={16} color={contrastText} strokeWidth={2.6} />
                  <Text style={[styles.primaryBtnText, { color: contrastText }]}>
                    Crear primera rutina
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => onNavigateRoutines({ openImport: '1' })}
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(0,0,0,0.05)',
                    },
                  ]}
                >
                  <ListFilter size={14} color={colors.tint} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                    Importar Hevy / Strong
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {isZeroWorkouts && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={onNavigateNutrition}
                style={[
                  styles.secondaryBtn,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255,255,255,0.08)'
                      : 'rgba(0,0,0,0.05)',
                  },
                ]}
              >
                <Utensils size={14} color={colors.tint} />
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                  Registrar primera comida
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {showStreakCard && (
        streakRecovery ? (
          <View
            style={[
              styles.card,
              cardSurface,
              {
                borderColor: 'rgba(245, 158, 11, 0.42)',
                backgroundColor: hasThemedSurface ? colors.card : 'rgba(245, 158, 11, 0.09)',
              },
            ]}
          >
            {useGlass && (
              <GlassView
                glassEffectStyle="regular"
                colorScheme={isDark ? 'dark' : 'light'}
                style={[StyleSheet.absoluteFill, { borderRadius: 26 }]}
              />
            )}
            <View style={[styles.streakRow, isTablet && styles.streakRowTablet]}>
              <View style={styles.streakMain}>
                <View style={styles.recoveryIconWrap}>
                  <RotateCcw size={18} color="#f59e0b" />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.badgeRow}>
                    <View style={styles.amberPill}>
                      <Text style={styles.amberPillText}>SEGUNDA OPORTUNIDAD</Text>
                    </View>
                    <View style={styles.daysLeftWrap}>
                      <Clock size={11} color={colors.textSecondary} />
                      <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                        {streakRecovery.hoursLeft <= 24
                          ? `Quedan ${streakRecovery.hoursLeft} h`
                          : streakRecovery.daysLeft === 1
                          ? 'Queda 1 día'
                          : `Quedan ${streakRecovery.daysLeft} días`}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.streakTitle, { color: colors.text }]}>
                    {`Recupera tu racha de ${streakRecovery.lostStreak} días`}
                  </Text>
                  <Text style={[styles.metaText, { color: colors.textSecondary, marginTop: 2 }]}>
                    {`Completa ${streakRecovery.sessionsTarget} sesiones en días distintos (${streakRecovery.sessionsDone}/${streakRecovery.sessionsTarget}).`}
                  </Text>
                  <View
                    style={[
                      styles.progressTrack,
                      {
                        marginTop: 8,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(100, Math.round((streakRecovery.sessionsDone / Math.max(1, streakRecovery.sessionsTarget)) * 100))}%`,
                          backgroundColor: '#f59e0b',
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>

              {!(activeWorkout && isWorkoutTimerActive) && (
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={handleStartToday}
                  style={[styles.recoveryCtaBtn, isTablet && styles.recoveryCtaBtnTablet]}
                >
                  <Play size={13} color="#0f172a" fill="#0f172a" />
                  <Text style={styles.recoveryCtaText}>Entrenar hoy</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          <View
            style={[
              styles.card,
              cardSurface,
              {
                borderColor: streakProtection.shieldEarned
                  ? 'rgba(16, 185, 129, 0.38)'
                  : colors.border,
                backgroundColor: hasThemedSurface
                  ? colors.card
                  : streakProtection.shieldEarned
                  ? 'rgba(16, 185, 129, 0.09)'
                  : colors.card,
              },
            ]}
          >
            {useGlass && (
              <GlassView
                glassEffectStyle="regular"
                colorScheme={isDark ? 'dark' : 'light'}
                style={[StyleSheet.absoluteFill, { borderRadius: 26 }]}
              />
            )}
            <View style={[styles.streakRow, isTablet && styles.streakRowTablet]}>
              <View style={styles.streakMain}>
                <View
                  style={[
                    styles.smallIconWrap,
                    {
                      backgroundColor: streakProtection.shieldEarned
                        ? 'rgba(16, 185, 129, 0.16)'
                        : colors.tint + '1c',
                    },
                  ]}
                >
                  {streakProtection.shieldEarned ? (
                    <ShieldCheck size={18} color="#10b981" />
                  ) : (
                    <Shield size={17} color={colors.tint} />
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.badgeRow}>
                    <Text style={[styles.checklistTitle, { color: colors.text }]}>
                      {streakProtection.shieldEarned
                        ? 'Escudo semanal activo'
                        : `Escudo semanal: ${streakProtection.sessionsThisWeek}/${streakProtection.weeklyTarget}`}
                    </Text>
                    <View
                      style={[
                        styles.shieldMiniPill,
                        {
                          backgroundColor: streakProtection.shieldEarned
                            ? 'rgba(16,185,129,0.16)'
                            : isDark
                            ? 'rgba(255,255,255,0.08)'
                            : 'rgba(0,0,0,0.06)',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.shieldMiniPillText,
                          {
                            color: streakProtection.shieldEarned
                              ? '#10b981'
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {streakProtection.shieldEarned
                          ? 'Protegida'
                          : streakProtection.sessionsToShield === 1
                          ? 'Falta 1'
                          : `Faltan ${streakProtection.sessionsToShield}`}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                    {streakProtection.shieldEarned
                      ? `Objetivo cumplido (${streakProtection.sessionsThisWeek}/${streakProtection.weeklyTarget}). Tu racha está blindada.`
                      : 'Completa tu objetivo semanal para blindar tu racha ante descansos.'}
                  </Text>
                </View>
              </View>

              <View style={[styles.shieldBarsRow, isTablet && styles.shieldBarsRowTablet]}>
                {Array.from({
                  length: Math.min(7, Math.max(1, streakProtection.weeklyTarget)),
                }).map((_, idx) => {
                  const filled = idx < streakProtection.sessionsThisWeek;
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.shieldSegment,
                        {
                          backgroundColor: filled
                            ? streakProtection.shieldEarned
                              ? '#10b981'
                              : colors.tint
                            : isDark
                            ? 'rgba(255,255,255,0.12)'
                            : 'rgba(0,0,0,0.09)',
                        },
                      ]}
                    />
                  );
                })}
              </View>
            </View>
          </View>
        )
      )}

      {showPassiveRow && (
        <View style={[styles.passiveRow, isTablet && styles.passiveRowTablet]}>
          {showTargetsCard && (
            <View
              style={[
                styles.card,
                cardSurface,
                isTablet && showRecoveryCard && styles.passiveColHalf,
                {
                  borderColor: colors.border,
                  backgroundColor: hasThemedSurface ? colors.card : colors.card,
                },
              ]}
            >
              {useGlass && (
                <GlassView
                  glassEffectStyle="regular"
                  colorScheme={isDark ? 'dark' : 'light'}
                  style={[StyleSheet.absoluteFill, { borderRadius: 26 }]}
                />
              )}

              <View style={styles.checklistTitleRow}>
                <View style={[styles.smallIconWrap, { backgroundColor: colors.tint + '1c' }]}>
                  <Target size={16} color={colors.tint} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.checklistTitle, { color: colors.text }]}>
                    Tu próximo objetivo
                  </Text>
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                    {primaryTarget?.fromTodayRoutine
                      ? 'Basado en tu rutina de hoy'
                      : 'Basado en tus últimas sesiones'}
                  </Text>
                </View>
              </View>

              <View style={styles.itemsList}>
                {nextPrTargets.map((item: any) => (
                  <View
                    key={item.exerciseName}
                    style={[
                      styles.targetRow,
                      {
                        borderColor: colors.border,
                        backgroundColor: isDark
                          ? 'rgba(255,255,255,0.04)'
                          : 'rgba(0,0,0,0.025)',
                      },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 110 }}>
                      <Text style={[styles.targetName, { color: colors.text }]}>
                        {item.exerciseName}
                      </Text>
                      <Text style={[styles.targetLast, { color: colors.textSecondary }]}>
                        {`Última: ${item.lastDisplay}`}
                      </Text>
                    </View>
                    <View style={styles.targetPills}>
                      <View
                        style={[
                          styles.targetBadge,
                          {
                            backgroundColor: colors.tint + '18',
                            borderColor: colors.tint + '40',
                          },
                        ]}
                      >
                        <Text style={[styles.targetBadgeText, { color: colors.tint }]}>
                          {item.targetDisplay}
                        </Text>
                      </View>
                      <View style={styles.deltaBadge}>
                        <Text style={styles.deltaBadgeText}>{item.deltaLabel}</Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {showRecoveryCard && (
            <View
              style={[
                styles.card,
                cardSurface,
                isTablet && showTargetsCard && styles.passiveColHalf,
                {
                  borderColor: colors.border,
                  backgroundColor: hasThemedSurface ? colors.card : colors.card,
                },
              ]}
            >
              {useGlass && (
                <GlassView
                  glassEffectStyle="regular"
                  colorScheme={isDark ? 'dark' : 'light'}
                  style={[StyleSheet.absoluteFill, { borderRadius: 26 }]}
                />
              )}

              <View style={styles.recoveryHeaderRow}>
                <View style={[styles.smallIconWrap, { backgroundColor: 'rgba(16,185,129,0.14)' }]}>
                  <HeartPulse size={16} color="#10b981" />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.checklistTitle, { color: colors.text }]}>
                    Recuperación muscular
                  </Text>
                  <Text style={[styles.recoverySummary, { color: colors.textSecondary }]}>
                    {muscleRecovery.summaryLine}
                  </Text>
                </View>
              </View>

              <View style={styles.muscleGrid}>
                {muscleRecovery.groups.map((group: any) => {
                  const isReady = group.status === 'ready';
                  const isRecovering = group.status === 'recovering';
                  const accentColor = isReady
                    ? '#10b981'
                    : isRecovering
                    ? '#f59e0b'
                    : '#ef4444';
                  const pillBg = isReady
                    ? 'rgba(16,185,129,0.09)'
                    : isRecovering
                    ? 'rgba(245,158,11,0.09)'
                    : 'rgba(239,68,68,0.09)';
                  const pillBorder = isReady
                    ? 'rgba(16,185,129,0.28)'
                    : isRecovering
                    ? 'rgba(245,158,11,0.28)'
                    : 'rgba(239,68,68,0.28)';

                  return (
                    <View
                      key={group.key}
                      style={[
                        styles.musclePill,
                        isTinyPhone && styles.musclePillHalf,
                        { backgroundColor: pillBg, borderColor: pillBorder },
                      ]}
                    >
                      <View style={styles.musclePillTop}>
                        <Text numberOfLines={1} style={[styles.muscleLabel, { color: colors.text }]}>
                          {group.label}
                        </Text>
                        <Text style={[styles.musclePct, { color: accentColor }]}>
                          {`${group.recoveryPct}%`}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.muscleBarTrack,
                          {
                            backgroundColor: isDark
                              ? 'rgba(255,255,255,0.12)'
                              : 'rgba(0,0,0,0.08)',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.muscleBarFill,
                            { width: `${group.recoveryPct}%`, backgroundColor: accentColor },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      )}

      {showChecklist && (
        <View
          style={[
            styles.card,
            cardSurface,
            {
              borderColor: colors.border,
              backgroundColor: hasThemedSurface ? colors.card : colors.card,
            },
          ]}
        >
          {useGlass && (
            <GlassView
              glassEffectStyle="regular"
              colorScheme={isDark ? 'dark' : 'light'}
              style={[StyleSheet.absoluteFill, { borderRadius: 26 }]}
            />
          )}

          <View style={styles.checklistHeader}>
            <View style={styles.checklistTitleRow}>
              <View style={[styles.smallIconWrap, { backgroundColor: colors.tint + '1c' }]}>
                <Flame size={17} color={colors.tint} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.badgeRow}>
                  <Text style={[styles.checklistTitle, { color: colors.text }]}>
                    Primeros 7 días
                  </Text>
                  <View style={styles.xpPill}>
                    <Gift size={10} color="#f59e0b" />
                    <Text style={styles.xpPillText}>+{activation.bonusXp} XP</Text>
                  </View>
                </View>
                <View style={styles.metaRow}>
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                    {activation.completedCount}/{activation.totalCount} completados
                  </Text>
                  {activation.daysLeft > 0 && !activation.canClaim && (
                    <View style={styles.daysLeftWrap}>
                      <Clock size={11} color={colors.textSecondary} />
                      <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                        {activation.daysLeft === 1
                          ? 'Queda 1 día'
                          : `Quedan ${activation.daysLeft} días`}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            {!activation.canClaim && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Ocultar checklist"
                onPress={handleDismiss}
                hitSlop={8}
                style={styles.dismissBtn}
              >
                <X size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <View
            style={[
              styles.progressTrack,
              {
                backgroundColor: isDark
                  ? 'rgba(255,255,255,0.10)'
                  : 'rgba(0,0,0,0.08)',
              },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                { width: `${progressPct}%`, backgroundColor: colors.tint },
              ]}
            />
          </View>

          <View style={[styles.itemsList, isTablet && styles.itemsGridTablet]}>
            {activation.items.map((item: any) => {
              const isChallenge = item.id === 'starter_challenge';
              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={item.done ? 1 : 0.78}
                  disabled={item.done}
                  onPress={() => handleItemPress(item.action)}
                  style={[
                    styles.itemRow,
                    isTablet && styles.itemRowTablet,
                    {
                      borderColor: item.done ? 'rgba(16,185,129,0.28)' : colors.border,
                      backgroundColor: item.done
                        ? 'rgba(16,185,129,0.10)'
                        : isDark
                        ? 'rgba(255,255,255,0.04)'
                        : 'rgba(0,0,0,0.025)',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.checkCircle,
                      item.done
                        ? { backgroundColor: '#10b981', borderColor: '#10b981' }
                        : { borderColor: colors.textSecondary + '66' },
                    ]}
                  >
                    {item.done ? <Check size={12} color="#fff" strokeWidth={3} /> : null}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      style={[
                        styles.itemTitle,
                        { color: item.done ? colors.textSecondary : colors.text },
                        item.done && styles.itemDoneText,
                      ]}
                    >
                      {item.title}
                    </Text>
                    {isChallenge && (
                      <Text style={[styles.itemSub, { color: colors.tint }]}>
                        {item.progress}/{item.target} sesiones
                      </Text>
                    )}
                  </View>
                  {!item.done && (
                    <ChevronRight size={15} color={colors.textSecondary} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {activation.canClaim && (
            <TouchableOpacity
              activeOpacity={0.88}
              disabled={claiming}
              onPress={handleClaimBonus}
              style={[
                styles.claimBtn,
                { backgroundColor: colors.tint, opacity: claiming ? 0.65 : 1 },
              ]}
            >
              {claiming ? (
                <ActivityIndicator size="small" color={contrastText} />
              ) : (
                <>
                  <Gift size={16} color={contrastText} />
                  <Text style={[styles.claimBtnText, { color: contrastText }]}>
                    ¡Reclamar +{activation.bonusXp} XP!
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    marginBottom: 20,
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    overflow: 'hidden',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  trainerPill: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  trainerPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 17.5,
    fontWeight: '900',
    lineHeight: 22,
  },
  heroSubtitle: {
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  heroActions: {
    gap: 8,
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  secondaryBtn: {
    minHeight: 42,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  checklistHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  checklistTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  smallIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistTitle: {
    fontSize: 14.5,
    fontWeight: '900',
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.30)',
  },
  xpPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#f59e0b',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 1,
  },
  metaText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  daysLeftWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  dismissBtn: {
    padding: 4,
  },
  progressTrack: {
    width: '100%',
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  itemsList: {
    gap: 7,
  },
  itemsGridTablet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  itemRowTablet: {
    width: '48.8%',
  },
  passiveRow: {
    gap: 12,
  },
  passiveRowTablet: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  passiveColHalf: {
    flex: 1,
  },
  inlineTargetPill: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  inlineTargetText: {
    fontSize: 11,
    fontWeight: '800',
  },
  inlineTargetDelta: {
    fontSize: 10.5,
    fontWeight: '900',
  },
  targetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  targetName: {
    fontSize: 12.5,
    fontWeight: '800',
    lineHeight: 16,
  },
  targetLast: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  targetPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  targetBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  targetBadgeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  deltaBadge: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(16,185,129,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.28)',
  },
  deltaBadgeText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#10b981',
  },
  recoveryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  recoverySummary: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    marginTop: 2,
  },
  muscleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  musclePill: {
    width: '31.8%',
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  musclePillHalf: {
    width: '48.5%',
  },
  musclePillTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  muscleLabel: {
    flex: 1,
    fontSize: 11,
    fontWeight: '800',
  },
  musclePct: {
    fontSize: 11,
    fontWeight: '900',
  },
  muscleBarTrack: {
    width: '100%',
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  muscleBarFill: {
    height: '100%',
    borderRadius: 999,
  },
  streakRow: {
    gap: 12,
  },
  streakRowTablet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  streakMain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    flex: 1,
    minWidth: 0,
  },
  recoveryIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amberPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
  },
  amberPillText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#f59e0b',
    letterSpacing: 0.4,
  },
  streakTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    lineHeight: 19,
  },
  recoveryCtaBtn: {
    minHeight: 42,
    borderRadius: 13,
    backgroundColor: '#f59e0b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 16,
  },
  recoveryCtaBtnTablet: {
    alignSelf: 'center',
  },
  recoveryCtaText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
  },
  shieldMiniPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  shieldMiniPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  shieldBarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  shieldBarsRowTablet: {
    width: 150,
  },
  shieldSegment: {
    flex: 1,
    height: 7,
    borderRadius: 999,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  itemDoneText: {
    textDecorationLine: 'line-through',
  },
  itemSub: {
    fontSize: 10.5,
    fontWeight: '800',
    marginTop: 1,
  },
  claimBtn: {
    minHeight: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  claimBtnText: {
    fontSize: 14,
    fontWeight: '900',
  },
});

export default ActivationSection;
