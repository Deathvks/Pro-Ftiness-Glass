/* mobile/src/components/workout/WorkoutExerciseCard.tsx */
import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Pressable,
  Platform,
} from 'react-native';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import {
  History,
  Target,
  Flame,
  Repeat,
  Bell,
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ChevronRight,
  Zap,
  Calendar,
  TrendingUp,
  Sparkles,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAppColors } from '@/hooks/useAppColors';
import { getAppleCardSurfaceStyle } from '@/constants/theme';
import { getThemedModalCardColor } from '@/components/ui/ModalThemeBackground';
import useAppStore from '@/store/useAppStore';
import { calculate1RM } from '@/utils/workoutHelpers';
import {
  getExerciseHistorySessions,
  diagnoseExerciseTrend,
  detectIntraSessionMuscleFatigue,
  getEquipmentDetails,
  calculateIntraSessionFatigueAdjustment,
} from '@/utils/smartProgressionCoach';
import {
  evaluateExerciseFollowUpAndRecovery,
  getAppliedCoachStrategy,
} from '@/utils/coachAppliedHistory';
import { WorkoutSetGrid } from './WorkoutSetGrid';
import { ExerciseMediaPreview } from '@/components/routines/ExerciseMediaPreview';
import { LiquidGlassSlidingTabs, type SlidingTabItem } from '@/components/ui/LiquidGlassSlidingTabs';
import { BACKEND_BASE_URL, API_BASE_URL } from '@/services/apiClient';

interface WorkoutExerciseCardProps {
  exercise: any;
  actualExIndex: number;
  hasWorkoutStarted: boolean;
  onSetSelectedExercise?: (exercise: any) => void;
  onSetExerciseToReplace: (exIndex: number) => void;
  onShowHistory?: (exercise: any) => void;
  onShowSmartCoach?: (exercise: any) => void;
  onUpdateSet: (exIdx: number, setIdx: number, field: string, val: string) => void;
  onAddDropset: (exIdx: number, setIdx: number) => void;
  onRemoveDropset: (exIdx: number, setIdx: number) => void;
  onToggleWarmup?: (exIdx: number, setIdx: number) => void;
  onOpenRestModal: (restSeconds: number) => void;
}

export const WorkoutExerciseCard: React.FC<WorkoutExerciseCardProps> = ({
  exercise,
  actualExIndex,
  hasWorkoutStarted,
  onSetSelectedExercise,
  onSetExerciseToReplace,
  onShowHistory,
  onShowSmartCoach,
  onUpdateSet,
  onAddDropset,
  onRemoveDropset,
  onToggleWarmup,
  onOpenRestModal,
}) => {
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const [mediaAspectRatio, setMediaAspectRatio] = useState<number>(4 / 3);
  const nativeGlassAvailable = useMemo(() => {
    if (Platform.OS !== 'ios') return false;
    try {
      return isLiquidGlassAvailable();
    } catch {
      return false;
    }
  }, []);

  const addWarmupSets = useAppStore(state => state.addWarmupSets);
  const setExerciseReminder = useAppStore(state => state.setExerciseReminder);
  const userProfile = useAppStore(state => state.userProfile || (state as any).user);
  const workoutLog = useAppStore(state => state.workoutLog) || [];
  const activeWorkout = useAppStore(state => state.activeWorkout);
  const allExercises = useAppStore(state => state.allExercises) || [];

  const isInAsesoria = Boolean(
    userProfile?.trainer_id ||
    userProfile?.trainer ||
    (userProfile?.role === 'trainee' && userProfile?.trainer_id)
  );

  const { trend, followUp } = useMemo(() => {
    if (!exercise?.name || !workoutLog) return { trend: null, followUp: null };
    const currentRoutineId = activeWorkout?.routine_id || activeWorkout?.routineId || activeWorkout?.id || null;
    const currentRoutineName = activeWorkout?.routine_name || activeWorkout?.routineName || activeWorkout?.name || null;
    const allSessions = getExerciseHistorySessions(exercise.name, workoutLog, currentRoutineId, currentRoutineName) as any;
    const rCtx = allSessions?.routineContext;
    const targetSessions = (currentRoutineId || currentRoutineName)
      ? (rCtx?.sameRoutineSessions || [])
      : allSessions;
    const diagnosedTrend = diagnoseExerciseTrend(targetSessions, currentRoutineId) as any;
    const lastApplied = getAppliedCoachStrategy(exercise.name, currentRoutineId, currentRoutineName) as any;
    const evaluatedFollowUp = evaluateExerciseFollowUpAndRecovery({
      exerciseName: exercise.name,
      sessions: targetSessions,
      allSessions,
      routineContext: rCtx,
      currentTrend: diagnosedTrend,
      lastApplied,
      userProfile,
    } as any) as any;
    // Detección en tiempo real de fatiga acumulada en la sesión activa por ejercicios del mismo músculo
    const fatigue = detectIntraSessionMuscleFatigue(exercise, activeWorkout, allExercises, userProfile) as any;

    let effectiveFollowUp: any = evaluatedFollowUp;
    if (fatigue?.hasFatigue && evaluatedFollowUp?.type !== 'ok_green') {
      const equip = getEquipmentDetails(fatigue.currentEquipment);
      const adj = calculateIntraSessionFatigueAdjustment({
        baseWeight: fatigue.currentEquipment === 'bodyweight' ? 0 : (parseFloat(exercise.weight) || 0),
        targetReps: parseInt(String(exercise.reps || '10').split('-')[0], 10) || 10,
        equipmentType: fatigue.currentEquipment,
        goalKey: fatigue.goalKey,
        severity: fatigue.severity,
        fatigueInfo: fatigue,
      } as any);

      effectiveFollowUp = {
        type: 'intra_session_fatigue',
        badge: `⚡ Fatiga (${fatigue.sharedMuscleName})`,
        badgeShort: '⚡ Ajustado',
        title: `Ajuste en tiempo real (${fatigue.sharedMuscleName})`,
        message: `En ${fatigue.fatiguedExerciseName} levantaste por debajo de lo previsto (${fatigue.performanceSummary}). Carga recalculada a ${adj.adjustedWeight > 0 ? `${adj.adjustedWeight} kg` : `${adj.adjustedReps} reps`} para tu objetivo de ${fatigue.goalLabel} y material (${equip.label}).`,
        actionHint: 'Toca para ver el desglose y aplicar la carga adaptada.',
        color: 'amber',
        intraSessionFatigue: { ...fatigue, ...adj, equipmentDetails: equip },
      };
    }

    return { trend: diagnosedTrend, followUp: effectiveFollowUp };
  }, [
    exercise?.name,
    exercise?.weight,
    exercise?.reps,
    workoutLog,
    userProfile,
    activeWorkout,
    allExercises,
  ]);

  const [showWarmupModal, setShowWarmupModal] = useState(false);
  const [workingWeightInput, setWorkingWeightInput] = useState('');

  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderInput, setReminderInput] = useState(exercise.reminder || '');

  type ToolKey = 'history' | 'coach' | 'goal' | 'warmup' | 'replace';
  const defaultToolKey: ToolKey = !isInAsesoria && onShowSmartCoach ? 'coach' : 'history';
  const [selectedTool, setSelectedTool] = useState<ToolKey>(defaultToolKey);

  const slidingToolItems = useMemo<SlidingTabItem<ToolKey>[]>(() => {
    const list: SlidingTabItem<ToolKey>[] = [
      {
        key: 'history',
        label: 'Historial',
        renderIcon: (_sel, color) => <History size={17} color={color} />,
      },
    ];

    if (!isInAsesoria && onShowSmartCoach) {
      const coachTone = trend?.isWarning
        ? '#f59e0b'
        : trend?.isProgressing
        ? '#10b981'
        : colors.tint;
      list.push({
        key: 'coach',
        label: trend?.isWarning ? 'Objetivo !' : trend?.isProgressing ? 'Objetivo ✓' : 'Objetivo',
        activeColor: coachTone,
        inactiveColor: coachTone,
        renderIcon: () =>
          trend?.isWarning ? (
            <AlertTriangle size={17} color="#f59e0b" strokeWidth={2.5} />
          ) : trend?.isProgressing ? (
            <CheckCircle2 size={17} color="#10b981" strokeWidth={2.5} />
          ) : (
            <Target size={17} color={colors.tint} />
          ),
      });
    }

    list.push(
      {
        key: 'goal',
        label: 'Meta',
        disabled: !hasWorkoutStarted,
        activeColor: exercise.reminder ? '#f59e0b' : colors.tint,
        inactiveColor: exercise.reminder ? '#f59e0b' : colors.textSecondary,
        renderIcon: (_sel, color) => (
          <Target size={17} color={exercise.reminder ? '#f59e0b' : color} />
        ),
      },
      {
        key: 'warmup',
        label: 'Calentar',
        disabled: !hasWorkoutStarted,
        activeColor: '#f97316',
        inactiveColor: '#f97316',
        renderIcon: () => <Flame size={17} color="#f97316" />,
      },
      {
        key: 'replace',
        label: 'Sustituir',
        disabled: !hasWorkoutStarted,
        renderIcon: (_sel, color) => <Repeat size={17} color={color} />,
      }
    );

    return list;
  }, [
    colors.textSecondary,
    colors.tint,
    exercise.reminder,
    hasWorkoutStarted,
    isInAsesoria,
    onShowSmartCoach,
    trend?.isProgressing,
    trend?.isWarning,
  ]);

  const handleSelectSlidingTool = (toolKey: ToolKey) => {
    setSelectedTool(toolKey);
    if (toolKey === 'history') {
      if (onShowHistory) onShowHistory(exercise);
      return;
    }
    if (toolKey === 'coach') {
      if (onShowSmartCoach) onShowSmartCoach(exercise);
      return;
    }
    if (!hasWorkoutStarted) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } catch {}
      return;
    }
    if (toolKey === 'goal') setShowReminderModal(true);
    else if (toolKey === 'warmup') setShowWarmupModal(true);
    else if (toolKey === 'replace') onSetExerciseToReplace(actualExIndex);
  };

  useEffect(() => {
    setReminderInput(exercise.reminder || '');
  }, [exercise.reminder, exercise.id]);

  // Helper para imágenes en ExerciseMediaPreview
  const getImageUrl = (it: any) => {
    const raw =
      it?.image_url ||
      it?.image ||
      it?.exercise_details?.image_url ||
      it?.exercise_details?.image_url_start ||
      '';
    if (!raw) return '';
    if (raw.startsWith('http')) return raw;
    return `${BACKEND_BASE_URL}${raw.startsWith('/') ? '' : '/'}${raw}`;
  };

  // 1RM Estimado del historial
  const estimated1RM = useMemo(() => {
    let best = parseFloat(exercise.last_performance?.estimated_1rm || 0);
    if (!best || best === 0) {
      const sets = exercise.last_performance?.sets || [];
      sets.forEach((s: any) => {
        const w = parseFloat(s.weight_kg || s.weight || 0);
        const r = parseInt(s.reps || 0, 10);
        const rir = parseFloat(s.rir || 0) || 0;
        const cur = calculate1RM(w, r + rir);
        if (cur > best) best = cur;
      });
    }
    return best > 0 ? Math.round(best * 10) / 10 : null;
  }, [exercise]);

  // Calentar: generar series
  const handleApplyWarmup = () => {
    const w = parseFloat(workingWeightInput);
    if (!isNaN(w) && w > 0 && addWarmupSets) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {}
      addWarmupSets(actualExIndex, workingWeightInput);
      setShowWarmupModal(false);
      setWorkingWeightInput('');
    }
  };

  // Meta: guardar recordatorio
  const handleApplyReminder = () => {
    if (setExerciseReminder) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {}
      setExerciseReminder(actualExIndex, reminderInput.trim());
    }
    setShowReminderModal(false);
  };

  return (
    <View
      style={[
        styles.cardContainer,
        getAppleCardSurfaceStyle(theme, 28),
        {
          backgroundColor: nativeGlassAvailable
            ? 'transparent'
            : theme === 'light'
            ? '#FFFFFF'
            : getThemedModalCardColor(theme),
          borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.08)',
          borderWidth: nativeGlassAvailable ? StyleSheet.hairlineWidth : 1,
        },
      ]}
    >
      {nativeGlassAvailable && (
        <GlassView
          pointerEvents="none"
          glassEffectStyle="regular"
          colorScheme={isDark ? 'dark' : 'light'}
          style={[StyleSheet.absoluteFill, { borderRadius: 28 }]}
        />
      )}
      <View style={styles.cardInner}>
        {/* 1. GIFs / imágenes limpias sin fondos laterales ni bordes extra */}
        <View
          style={[
            styles.mediaHeroContainer,
            {
              width: '100%',
              aspectRatio: mediaAspectRatio,
              maxHeight: 260,
            },
          ]}
        >
          <ExerciseMediaPreview
            item={{
              ...exercise,
              ...(exercise.exercise_details || {}),
            }}
            getImageUrl={getImageUrl}
            fitMode="contain"
            forceImageMode={true}
            showImageCounter={false}
            roundedRadius={22}
            previewColors={{
              background: 'transparent',
              placeholder: colors.textSecondary,
            }}
            onMediaAspectRatio={ratio => {
              const clamped = Math.max(0.65, Math.min(16 / 9, ratio));
              setMediaAspectRatio(clamped);
            }}
            onPress={() => {
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              onSetSelectedExercise && onSetSelectedExercise(exercise);
            }}
          />
        </View>

        {/* 2. Recordatorio Activo / Meta si existe (idéntico al Frontend) */}
        {exercise.reminder ? (
          <View
            style={[
              styles.reminderBanner,
              {
                overflow: 'hidden',
                backgroundColor: nativeGlassAvailable ? 'rgba(245, 158, 11, 0.08)' : 'rgba(245, 158, 11, 0.12)',
                borderColor: 'rgba(245, 158, 11, 0.3)',
              },
            ]}
          >
            {nativeGlassAvailable && (
              <GlassView
                pointerEvents="none"
                glassEffectStyle="regular"
                tintColor="rgba(245, 158, 11, 0.16)"
                colorScheme={isDark ? 'dark' : 'light'}
                style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
              />
            )}
            <View style={styles.reminderIconBadge}>
              <Bell size={18} color="#d97706" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.reminderBadgeTitle}>RECORDATORIO / META</Text>
              <Text style={[styles.reminderBadgeText, { color: colors.text }]}>
                {exercise.reminder}
              </Text>
            </View>
          </View>
        ) : null}

        {/* 3. Textos Principales: Título con botón directo a Técnica */}
        <View style={styles.textsBlock}>
          <TouchableOpacity
            onPress={() => {
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              onSetSelectedExercise && onSetSelectedExercise(exercise);
            }}
            activeOpacity={0.7}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.titleRowTouchable}
          >
            <Text style={[styles.exerciseTitle, { color: colors.text, flex: 1, paddingRight: 8 }]} numberOfLines={2}>
              {exercise.name}
            </Text>
            <View
              style={[
                styles.headerDetailPill,
                {
                  backgroundColor: colors.tint + '18',
                  borderColor: colors.tint + '38',
                },
              ]}
            >
              <Info size={12} color={colors.tint} strokeWidth={2.5} style={{ marginRight: 4 }} />
              <Text style={[styles.headerDetailPillText, { color: colors.tint }]}>Técnica</Text>
              <ChevronRight size={12} color={colors.tint} strokeWidth={2.5} />
            </View>
          </TouchableOpacity>

          <View style={styles.metaRow}>
            <Text style={[styles.setsRepsText, { color: colors.tint }]}>
              {exercise.sets} series × {exercise.reps} reps
            </Text>

            <View style={styles.badgesInline}>
              {estimated1RM ? (
                <View
                  style={[
                    styles.oneRmPill,
                    {
                      backgroundColor: colors.tint + '18',
                      borderColor: colors.tint + '35',
                    },
                  ]}
                >
                  <Target size={14} color={colors.tint} strokeWidth={2.5} style={{ marginRight: 5 }} />
                  <Text style={[styles.oneRmPillText, { color: colors.tint }]}>
                    1RM Est: {estimated1RM}kg
                  </Text>
                </View>
              ) : null}

              {!isInAsesoria && onShowSmartCoach ? (
                <TouchableOpacity
                  onPress={() => {
                    try {
                      Haptics.selectionAsync();
                    } catch {}
                    onShowSmartCoach(exercise);
                  }}
                  style={[
                    styles.coachPill,
                    trend?.isWarning
                      ? {
                          backgroundColor: 'rgba(245, 158, 11, 0.15)',
                          borderColor: 'rgba(245, 158, 11, 0.4)',
                        }
                      : trend?.isProgressing
                      ? {
                          backgroundColor: 'rgba(16, 185, 129, 0.15)',
                          borderColor: 'rgba(16, 185, 129, 0.4)',
                        }
                      : {
                          backgroundColor: colors.tint + '14',
                          borderColor: colors.tint + '30',
                        },
                  ]}
                  activeOpacity={0.75}
                >
                  {trend?.isWarning ? (
                    <AlertTriangle size={14} color="#f59e0b" strokeWidth={2.5} style={{ marginRight: 5 }} />
                  ) : trend?.isProgressing ? (
                    <CheckCircle2 size={14} color="#10b981" strokeWidth={2.5} style={{ marginRight: 5 }} />
                  ) : (
                    <Target size={14} color={colors.tint} strokeWidth={2.5} style={{ marginRight: 5 }} />
                  )}
                  <Text
                    style={[
                      styles.coachPillText,
                      {
                        color: trend?.isWarning
                          ? '#f59e0b'
                          : trend?.isProgressing
                          ? '#10b981'
                          : colors.tint,
                      },
                    ]}
                  >
                    {trend?.isWarning
                      ? (trend.status === 'stagnant' ? 'Mismo peso !' : 'Aviso fatiga !')
                      : trend?.isProgressing
                      ? '¡En racha!'
                      : 'Info Objetivo'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </View>

        {/* --- AVISO INTELIGENTE DE SEGUIMIENTO Y RECUPERACIÓN (LIQUID GLASS) --- */}
        {!isInAsesoria && onShowSmartCoach && followUp ? (
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => {
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              onShowSmartCoach(exercise);
            }}
            style={[
              styles.followUpCard,
              { overflow: 'hidden' },
              followUp.type === 'ok_green'
                ? {
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    borderColor: 'rgba(16, 185, 129, 0.3)',
                  }
                : followUp.type === 'intra_session_fatigue'
                ? {
                    backgroundColor: 'rgba(245, 158, 11, 0.15)',
                    borderColor: 'rgba(245, 158, 11, 0.4)',
                  }
                : followUp.type === 'inactivity_warning' || followUp.type === 'recovery_warning'
                ? {
                    backgroundColor: 'rgba(245, 158, 11, 0.12)',
                    borderColor: 'rgba(245, 158, 11, 0.35)',
                  }
                : followUp.type === 'recovery_notice'
                ? {
                    backgroundColor: 'rgba(59, 130, 246, 0.12)',
                    borderColor: 'rgba(59, 130, 246, 0.3)',
                  }
                : {
                    backgroundColor: colors.tint + '18',
                    borderColor: colors.tint + '38',
                  },
            ]}
          >
            {nativeGlassAvailable && (
              <GlassView
                pointerEvents="none"
                glassEffectStyle="regular"
                isInteractive
                colorScheme={isDark ? 'dark' : 'light'}
                style={[StyleSheet.absoluteFill, { borderRadius: 22 }]}
              />
            )}
            <View style={styles.followUpContentRow}>
              <View
                style={[
                  styles.followUpIconWrap,
                  followUp.type === 'ok_green'
                    ? { backgroundColor: 'rgba(16, 185, 129, 0.2)' }
                    : followUp.type === 'intra_session_fatigue' ||
                      followUp.type === 'inactivity_warning' ||
                      followUp.type === 'recovery_warning'
                    ? { backgroundColor: 'rgba(245, 158, 11, 0.22)' }
                    : followUp.type === 'recovery_notice'
                    ? { backgroundColor: 'rgba(59, 130, 246, 0.2)' }
                    : { backgroundColor: colors.tint + '22' },
                ]}
              >
                {followUp.type === 'ok_green' ? (
                  <CheckCircle2 size={18} color="#10b981" strokeWidth={2.5} />
                ) : followUp.type === 'intra_session_fatigue' ? (
                  <Zap size={18} color="#f59e0b" strokeWidth={2.5} />
                ) : followUp.type === 'inactivity_warning' ? (
                  <Calendar size={18} color="#f59e0b" strokeWidth={2.5} />
                ) : followUp.type === 'recovery_warning' ? (
                  <AlertTriangle size={18} color="#f59e0b" strokeWidth={2.5} />
                ) : followUp.type === 'recovery_notice' ? (
                  <Clock size={18} color="#3b82f6" strokeWidth={2.5} />
                ) : followUp.type === 'next_session_target' ? (
                  <TrendingUp size={18} color={colors.tint} strokeWidth={2.5} />
                ) : (
                  <Sparkles size={18} color={colors.tint} strokeWidth={2.5} />
                )}
              </View>

              <View style={styles.followUpTextCol}>
                <View style={styles.followUpBadgeRow}>
                  {followUp.badge ? (
                    <View
                      style={[
                        styles.followUpBadgePill,
                        followUp.type === 'ok_green'
                          ? { backgroundColor: 'rgba(16, 185, 129, 0.2)' }
                          : followUp.type === 'intra_session_fatigue'
                          ? {
                              backgroundColor: 'rgba(245, 158, 11, 0.25)',
                              borderColor: 'rgba(245, 158, 11, 0.4)',
                              borderWidth: 1,
                            }
                          : { backgroundColor: colors.tint + '22' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.followUpBadgeText,
                          followUp.type === 'ok_green'
                            ? { color: '#10b981' }
                            : followUp.type === 'intra_session_fatigue' ||
                              followUp.type === 'inactivity_warning' ||
                              followUp.type === 'recovery_warning'
                            ? { color: '#f59e0b' }
                            : { color: colors.tint },
                        ]}
                      >
                        {followUp.badge}
                      </Text>
                    </View>
                  ) : null}

                  {followUp.timeAgoText ? (
                    <Text style={[styles.followUpTimeAgo, { color: colors.textSecondary }]}>
                      {followUp.timeAgoText}
                    </Text>
                  ) : null}
                </View>

                {followUp.title ? (
                  <Text style={[styles.followUpTitle, { color: colors.text }]} numberOfLines={1}>
                    {followUp.title}
                  </Text>
                ) : null}

                {followUp.message ? (
                  <Text
                    style={[styles.followUpMessage, { color: colors.textSecondary }]}
                    numberOfLines={2}
                  >
                    {followUp.message}
                  </Text>
                ) : null}
              </View>

              <View style={styles.followUpChevronWrap}>
                <View
                  style={[
                    styles.chevronBubble,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(0,0,0,0.05)',
                    },
                  ]}
                >
                  <ChevronRight size={16} color={colors.textSecondary} />
                </View>
              </View>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* 4. Divisor fino */}
        <View
          style={[
            styles.divider,
            {
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
            },
          ]}
        />

        {/* 5. Deslizante Liquid Glass (Historial, Objetivo/Recomendaciones, Meta, Calentar, Sustituir) */}
        <View style={{ marginBottom: 16 }}>
          <LiquidGlassSlidingTabs
            items={slidingToolItems}
            selectedKey={selectedTool}
            onSelect={handleSelectSlidingTool}
            height={56}
          />
        </View>

        {/* 6. Tabla de Series Grid */}
        <WorkoutSetGrid
          setsDone={exercise.setsDone}
          restSeconds={exercise.rest_seconds || 90}
          actualExIndex={actualExIndex}
          hasWorkoutStarted={hasWorkoutStarted}
          onUpdateSet={onUpdateSet}
          onAddDropset={onAddDropset}
          onRemoveDropset={onRemoveDropset}
          onToggleWarmup={onToggleWarmup}
          onOpenRestModal={onOpenRestModal}
        />
      </View>

      {/* Modal: Calentar (Warm-up Sets) */}
      <Modal visible={showWarmupModal} transparent animationType="fade">
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: isDark ? 'rgba(0,0,0,0.65)' : 'rgba(0,0,0,0.4)' }]}
          onPress={() => setShowWarmupModal(false)}
        >
          <Pressable
            onPress={e => e.stopPropagation()}
            style={[
              styles.dialogCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.dialogTitle, { color: colors.text }]}>Series de Calentamiento</Text>
            <Text style={[styles.dialogDesc, { color: colors.textSecondary }]}>
              Introduce el peso de tus series efectivas para generar automáticamente 3 series de aproximación progresiva (50%, 70%, 90%).
            </Text>

            <TextInput
              keyboardType="decimal-pad"
              placeholder="Ej: 80 (kg)"
              placeholderTextColor={colors.textSecondary}
              value={workingWeightInput}
              onChangeText={setWorkingWeightInput}
              autoFocus
              style={[
                styles.dialogInput,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)',
                  borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.1)',
                  color: colors.text,
                },
              ]}
            />

            <View style={styles.dialogActions}>
              <TouchableOpacity
                onPress={() => setShowWarmupModal(false)}
                style={[styles.dialogBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleApplyWarmup}
                style={[styles.dialogBtn, { backgroundColor: colors.tint }]}
              >
                <Text style={{ color: '#fff', fontWeight: '800' }}>Generar Series</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal: Meta / Recordatorio */}
      <Modal visible={showReminderModal} transparent animationType="fade">
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: isDark ? 'rgba(0,0,0,0.65)' : 'rgba(0,0,0,0.4)' }]}
          onPress={() => setShowReminderModal(false)}
        >
          <Pressable
            onPress={e => e.stopPropagation()}
            style={[
              styles.dialogCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.dialogTitle, { color: colors.text }]}>Meta / Recordatorio</Text>
            <Text style={[styles.dialogDesc, { color: colors.textSecondary }]}>
              Añade un objetivo para este ejercicio (ej: "Subir a 24kg en la 3ª serie" o "Foco en técnica lenta").
            </Text>

            <TextInput
              placeholder="Escribe tu meta aquí..."
              placeholderTextColor={colors.textSecondary}
              value={reminderInput}
              onChangeText={setReminderInput}
              multiline
              autoFocus
              style={[
                styles.dialogInputMultiline,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)',
                  borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.1)',
                  color: colors.text,
                },
              ]}
            />

            <View style={styles.dialogActions}>
              <TouchableOpacity
                onPress={() => setShowReminderModal(false)}
                style={[styles.dialogBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleApplyReminder}
                style={[styles.dialogBtn, { backgroundColor: colors.tint }]}
              >
                <Text style={{ color: '#fff', fontWeight: '800' }}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 28,
    borderWidth: 1,
    marginBottom: 20,
    overflow: 'hidden',
  },
  cardInner: {
    padding: 18,
  },
  mediaHeroContainer: {
    width: '100%',
    minHeight: 190,
    maxHeight: 260,
    alignSelf: 'center',
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 16,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  titleRowTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  headerDetailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  headerDetailPillText: {
    fontSize: 11,
    fontWeight: '800',
    marginRight: 2,
  },
  reminderBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 16,
    gap: 12,
  },
  reminderIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 14,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderBadgeTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: '#d97706',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  reminderBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  textsBlock: {
    marginBottom: 12,
  },
  exerciseTitle: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.6,
    lineHeight: 32,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'column',
    gap: 8,
  },
  setsRepsText: {
    fontSize: 16,
    fontWeight: '800',
  },
  badgesInline: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  oneRmPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    borderWidth: 1,
  },
  oneRmPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  coachPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    borderWidth: 1,
  },
  coachPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    marginVertical: 14,
  },
  segmentedToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 5,
    borderRadius: 24,
    borderWidth: 1,
    marginBottom: 16,
  },
  toolBtn: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 3,
    borderRadius: 16,
  },
  toolBtnText: {
    fontSize: 10,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 28,
    borderWidth: 1,
    padding: 22,
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  dialogDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
    textAlign: 'center',
  },
  dialogInput: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 18,
  },
  dialogInputMultiline: {
    height: 80,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    fontWeight: '500',
    textAlignVertical: 'top',
    marginBottom: 18,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
  },
  dialogBtn: {
    flex: 1,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followUpCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
    marginTop: 12,
    marginBottom: 4,
  },
  followUpContentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  followUpIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  followUpTextCol: {
    flex: 1,
    gap: 3,
  },
  followUpBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: 2,
  },
  followUpBadgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  followUpBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  followUpTimeAgo: {
    fontSize: 10,
    fontWeight: '700',
  },
  followUpTitle: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 18,
  },
  followUpMessage: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  followUpChevronWrap: {
    alignSelf: 'center',
    paddingLeft: 4,
  },
  chevronBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
