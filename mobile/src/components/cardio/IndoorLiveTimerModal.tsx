import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Bell, CheckCircle2, Pause, Play, RotateCcw, SkipForward } from 'lucide-react-native';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import type { CardioActivity, CardioActivityProfile } from '@/data/cardioActivities';
import { getContrastTextColor } from '@/utils/routineHelpers';

interface TimerPreset {
  id: string;
  label: string;
  rounds: number;
  workSec: number;
  restSec: number;
}

export interface IndoorLiveTimerResult {
  minutes: number;
  completedRounds: number;
  roundMinutes: number;
  presetLabel: string;
}

function buildPresetsForKind(kind: CardioActivityProfile['kind'], activityId: string): TimerPreset[] {
  if (kind === 'boxing') {
    return [
      { id: '4x2', label: '4×2 min', rounds: 4, workSec: 120, restSec: 60 },
      { id: '6x3', label: '6×3 min', rounds: 6, workSec: 180, restSec: 60 },
      { id: '8x3', label: '8×3 min', rounds: 8, workSec: 180, restSec: 60 },
      { id: '12x3', label: '12×3 min', rounds: 12, workSec: 180, restSec: 60 },
      { id: '5x5', label: '5×5 MMA', rounds: 5, workSec: 300, restSec: 60 },
    ];
  }
  if (kind === 'mind' || activityId === 'breathwork') {
    return [
      { id: 'mind-15', label: '15 min', rounds: 1, workSec: 900, restSec: 0 },
      { id: 'mind-30', label: '30 min', rounds: 1, workSec: 1800, restSec: 0 },
      { id: 'mind-45', label: '45 min', rounds: 1, workSec: 2700, restSec: 0 },
      { id: 'breath-4x4', label: '4×4 min', rounds: 4, workSec: 240, restSec: 30 },
    ];
  }
  return [
    { id: 'tabata', label: 'Tabata 20/10', rounds: 8, workSec: 20, restSec: 10 },
    { id: '30-30', label: '10×30/30s', rounds: 10, workSec: 30, restSec: 30 },
    { id: '45-15', label: '8×45/15s', rounds: 8, workSec: 45, restSec: 15 },
    { id: 'emom-10', label: '10×60s', rounds: 10, workSec: 50, restSec: 10 },
  ];
}

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function IndoorLiveTimerModal({
  visible,
  activity,
  profileKind,
  initialBoxingRounds = 0,
  initialBoxingMin = 3,
  onClose,
  onFinish,
}: {
  visible: boolean;
  activity: CardioActivity;
  profileKind: CardioActivityProfile['kind'];
  initialBoxingRounds?: number;
  initialBoxingMin?: number;
  onClose: () => void;
  onFinish: (result: IndoorLiveTimerResult) => void;
}) {
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme);
  const hapticsEnabled = useAppStore((state: any) => state.hapticsEnabled ?? true);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const primaryText = getContrastTextColor(colors.tint);

  const presets = useMemo(
    () => buildPresetsForKind(profileKind, activity.id),
    [profileKind, activity.id]
  );

  const initialPreset = useMemo<TimerPreset>(() => {
    if (profileKind === 'boxing' && initialBoxingRounds > 0) {
      return {
        id: 'custom',
        label: `${initialBoxingRounds}×${initialBoxingMin || 3} min`,
        rounds: initialBoxingRounds,
        workSec: Math.max(60, (initialBoxingMin || 3) * 60),
        restSec: 60,
      };
    }
    return presets[1] || presets[0];
  }, [presets, profileKind, initialBoxingRounds, initialBoxingMin]);

  const [selectedPreset, setSelectedPreset] = useState<TimerPreset>(initialPreset);
  const [phase, setPhase] = useState<'idle' | 'work' | 'rest' | 'done'>('idle');
  const [roundIndex, setRoundIndex] = useState(1);
  const [remainingSec, setRemainingSec] = useState(initialPreset.workSec);
  const [isRunning, setIsRunning] = useState(false);
  const [totalElapsedSec, setTotalElapsedSec] = useState(0);
  const [completedRounds, setCompletedRounds] = useState(0);
  const warnedTenRef = useRef(false);

  const triggerBellHaptic = useCallback((kind: 'bell' | 'warn' | 'rest') => {
    if (!hapticsEnabled) return;
    if (kind === 'bell') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      setTimeout(() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      }, 160);
    } else if (kind === 'rest') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
  }, [hapticsEnabled]);

  useEffect(() => {
    if (!visible || !isRunning || phase === 'idle' || phase === 'done') return;
    const interval = setInterval(() => {
      setTotalElapsedSec(prev => prev + 1);
      setRemainingSec(prev => {
        const next = prev - 1;
        if (phase === 'work' && next === 10 && selectedPreset.workSec > 20 && !warnedTenRef.current) {
          warnedTenRef.current = true;
          triggerBellHaptic('warn');
        }
        if (next > 0) return next;

        warnedTenRef.current = false;
        if (phase === 'work') {
          setCompletedRounds(r => Math.max(r, roundIndex));
          if (roundIndex >= selectedPreset.rounds) {
            triggerBellHaptic('bell');
            setPhase('done');
            setIsRunning(false);
            return 0;
          }
          if (selectedPreset.restSec > 0) {
            triggerBellHaptic('rest');
            setPhase('rest');
            return selectedPreset.restSec;
          }
          triggerBellHaptic('bell');
          setRoundIndex(r => r + 1);
          return selectedPreset.workSec;
        }

        triggerBellHaptic('bell');
        setPhase('work');
        setRoundIndex(r => r + 1);
        return selectedPreset.workSec;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [visible, isRunning, phase, roundIndex, selectedPreset, triggerBellHaptic]);

  const handleSelectPreset = (preset: TimerPreset) => {
    setIsRunning(false);
    setPhase('idle');
    setSelectedPreset(preset);
    setRoundIndex(1);
    setRemainingSec(preset.workSec);
    setTotalElapsedSec(0);
    setCompletedRounds(0);
    warnedTenRef.current = false;
  };

  const handleTogglePlay = () => {
    if (phase === 'idle' || phase === 'done') {
      if (phase === 'done') {
        setRoundIndex(1);
        setRemainingSec(selectedPreset.workSec);
        setTotalElapsedSec(0);
        setCompletedRounds(0);
      }
      warnedTenRef.current = false;
      setPhase('work');
      setIsRunning(true);
      triggerBellHaptic('bell');
      return;
    }
    setIsRunning(prev => !prev);
  };

  const handleSkip = () => {
    warnedTenRef.current = false;
    if (phase === 'work') {
      setCompletedRounds(r => Math.max(r, roundIndex));
      if (roundIndex >= selectedPreset.rounds) {
        triggerBellHaptic('bell');
        setPhase('done');
        setIsRunning(false);
        setRemainingSec(0);
      } else if (selectedPreset.restSec > 0) {
        triggerBellHaptic('rest');
        setPhase('rest');
        setRemainingSec(selectedPreset.restSec);
      } else {
        triggerBellHaptic('bell');
        setRoundIndex(r => r + 1);
        setRemainingSec(selectedPreset.workSec);
      }
    } else if (phase === 'rest') {
      triggerBellHaptic('bell');
      setPhase('work');
      setRoundIndex(r => r + 1);
      setRemainingSec(selectedPreset.workSec);
    }
  };

  const handleFinishAndReturn = () => {
    setIsRunning(false);
    const activeRounds = Math.max(completedRounds, phase === 'work' ? roundIndex : 0);
    const estPresetMin = Math.round((selectedPreset.rounds * (selectedPreset.workSec + selectedPreset.restSec)) / 60);
    const minutes = totalElapsedSec >= 30 ? Math.max(1, Math.round(totalElapsedSec / 60)) : estPresetMin;
    onFinish({
      minutes,
      completedRounds: activeRounds,
      roundMinutes: Math.max(1, Math.round(selectedPreset.workSec / 60)),
      presetLabel: selectedPreset.label,
    });
  };

  const phaseTotal = phase === 'rest' ? Math.max(1, selectedPreset.restSec) : Math.max(1, selectedPreset.workSec);
  const progress = phase === 'done' ? 1 : phase === 'idle' ? 0 : Math.min(1, Math.max(0, (phaseTotal - remainingSec) / phaseTotal));
  const strokeDash = 2 * Math.PI * 84;
  const phaseColor =
    phase === 'rest' ? '#0ea5e9' : phase === 'done' ? '#22c55e' : profileKind === 'mind' ? '#8b5cf6' : '#f97316';
  const phaseLabel =
    phase === 'idle'
      ? 'LISTO'
      : phase === 'work'
      ? profileKind === 'boxing'
        ? 'COMBATE'
        : profileKind === 'mind'
        ? 'SESIÓN'
        : 'TRABAJO'
      : phase === 'rest'
      ? 'DESCANSO'
      : 'COMPLETADO';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.titleWrap}>
              <Bell size={18} color={colors.tint} />
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {activity.name}
              </Text>
            </View>
            <LiquidCloseButton onPress={onClose} accessibilityLabel="Cerrar timer" iconColor={colors.textSecondary} style={{ width: 36, height: 36 }} />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetsRow}>
            {presets.map(preset => {
              const active = selectedPreset.id === preset.id;
              return (
                <TouchableOpacity
                  key={preset.id}
                  onPress={() => handleSelectPreset(preset)}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: active ? colors.tint : isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)',
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.presetText, { color: active ? primaryText : colors.textSecondary }]}
                  >
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.ringWrap}>
            <View style={styles.ringBox}>
              <Svg width={200} height={200} viewBox="0 0 200 200" style={{ transform: [{ rotate: '-90deg' }] }}>
                <Circle
                  cx={100}
                  cy={100}
                  r={84}
                  fill="none"
                  stroke={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)'}
                  strokeWidth={12}
                />
                <Circle
                  cx={100}
                  cy={100}
                  r={84}
                  fill="none"
                  stroke={phaseColor}
                  strokeWidth={12}
                  strokeLinecap="round"
                  strokeDasharray={strokeDash}
                  strokeDashoffset={strokeDash * (1 - progress)}
                />
              </Svg>
              <View style={styles.ringCenter}>
                <View style={[styles.phasePill, { backgroundColor: phaseColor + '24' }]}>
                  <Text style={[styles.phaseText, { color: phaseColor }]} numberOfLines={1}>
                    {phaseLabel}
                  </Text>
                </View>
                <Text style={[styles.clockText, { color: colors.text }]} numberOfLines={1}>
                  {formatClock(remainingSec)}
                </Text>
                <Text style={[styles.roundText, { color: colors.textSecondary }]} numberOfLines={1}>
                  {selectedPreset.rounds > 1
                    ? `Ronda ${Math.min(roundIndex, selectedPreset.rounds)} / ${selectedPreset.rounds}`
                    : `Acumulado: ${formatClock(totalElapsedSec)}`}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.controlsRow}>
            <TouchableOpacity
              onPress={() => handleSelectPreset(selectedPreset)}
              style={[styles.controlBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' }]}
            >
              <RotateCcw size={15} color={colors.text} />
              <Text style={[styles.controlLabel, { color: colors.text }]} numberOfLines={1}>Reiniciar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleTogglePlay}
              style={[styles.controlBtn, { backgroundColor: colors.tint }]}
            >
              {isRunning ? <Pause size={15} color={primaryText} /> : <Play size={15} color={primaryText} fill={primaryText} />}
              <Text style={[styles.controlLabel, { color: primaryText }]} numberOfLines={1}>
                {isRunning ? 'Pausar' : phase === 'idle' ? 'Empezar' : 'Seguir'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSkip}
              disabled={phase === 'idle' || phase === 'done'}
              style={[
                styles.controlBtn,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                  opacity: phase === 'idle' || phase === 'done' ? 0.45 : 1,
                },
              ]}
            >
              <SkipForward size={15} color={colors.text} />
              <Text style={[styles.controlLabel, { color: colors.text }]} numberOfLines={1}>Saltar</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={handleFinishAndReturn} style={styles.finishBtn} activeOpacity={0.85}>
            <CheckCircle2 size={18} color="#052e16" />
            <Text style={styles.finishText} numberOfLines={1}>Finalizar y pasar al registro</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
    padding: 12,
  },
  card: {
    borderRadius: 28,
    borderWidth: 1,
    paddingBottom: 18,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  title: { fontSize: 16, fontWeight: '900', flexShrink: 1 },
  presetsRow: { paddingHorizontal: 18, paddingTop: 14, gap: 8, alignItems: 'center' },
  presetChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  presetText: { fontSize: 12, fontWeight: '800' },
  ringWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  ringBox: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center' },
  ringCenter: { position: 'absolute', alignItems: 'center', justifyContent: 'center', gap: 6 },
  phasePill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  phaseText: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  clockText: { fontSize: 42, fontWeight: '900', fontVariant: ['tabular-nums'] },
  roundText: { fontSize: 12, fontWeight: '700' },
  controlsRow: { flexDirection: 'row', paddingHorizontal: 18, gap: 8 },
  controlBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  controlLabel: { fontSize: 12, fontWeight: '800' },
  finishBtn: {
    marginHorizontal: 18,
    marginTop: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#22c55e',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  finishText: { fontSize: 14, fontWeight: '900', color: '#052e16' },
});
