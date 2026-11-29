import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, CheckCircle2, Dumbbell } from 'lucide-react-native';
import { GlassView } from 'expo-glass-effect';
import { getAppleCardSurfaceStyle, getThemeSurfaceMode, shouldUseContentGlass } from '@/constants/theme';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { getContrastTextColor } from '@/utils/colorUtils';

const WEEKDAYS = [
  { id: '1', short: 'L' },
  { id: '2', short: 'M' },
  { id: '3', short: 'X' },
  { id: '4', short: 'J' },
  { id: '5', short: 'V' },
  { id: '6', short: 'S' },
  { id: '0', short: 'D' },
] as const;

export function TrainerPlanBanner({ onOpenRoutines }: { onOpenRoutines?: () => void }) {
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme) || 'oled';
  const isDark = getThemeSurfaceMode(theme) !== 'light';
  const userProfile = useAppStore(state => state.userProfile);
  const workoutLog = useAppStore(state => state.workoutLog || []);
  const completedTodayIds = useAppStore(state => state.completedRoutineIdsToday || []);

  const [todayMeta] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return { dayId: String(now.getDay()), dateKey: `${y}-${m}-${d}` };
  });

  const plannedDays = useMemo(() => {
    const raw = userProfile?.anamnesis_data?.trainingDays;
    return Array.isArray(raw) ? raw.map(String) : [];
  }, [userProfile?.anamnesis_data?.trainingDays]);

  const trainedToday = useMemo(() => {
    if (completedTodayIds.length > 0) return true;
    return (workoutLog || []).some((w: { workout_date?: string }) =>
      String(w?.workout_date || '').slice(0, 10) === todayMeta.dateKey
    );
  }, [completedTodayIds.length, workoutLog, todayMeta.dateKey]);

  if (!userProfile?.trainer_id || plannedDays.length === 0) {
    return null;
  }

  const isTrainingDayToday = plannedDays.includes(todayMeta.dayId);
  const trainerName = userProfile?.trainer?.name;
  const tintContrast = getContrastTextColor(colors.tint);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
        getAppleCardSurfaceStyle(theme, 24),
      ]}
    >
      {shouldUseContentGlass(theme) && (
        <GlassView
          pointerEvents="none"
          glassEffectStyle="regular"
          colorScheme={isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
      )}

      <View style={styles.header}>
        <View style={[styles.iconBox, { backgroundColor: colors.tint + '20' }]}>
          <CalendarDays size={18} color={colors.tint} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }} numberOfLines={1}>
            Tu plan semanal de entreno
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>
            {trainerName ? `Asignado por ${trainerName}` : 'Asignado por tu entrenador'} · {plannedDays.length} días/sem
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.statusPill,
          {
            backgroundColor: trainedToday
              ? '#22c55e22'
              : isTrainingDayToday
              ? colors.tint + '22'
              : isDark
              ? 'rgba(255,255,255,0.06)'
              : 'rgba(0,0,0,0.05)',
          },
        ]}
      >
        {trainedToday ? (
          <CheckCircle2 size={14} color="#22c55e" />
        ) : (
          <Dumbbell size={14} color={isTrainingDayToday ? colors.tint : colors.textSecondary} />
        )}
        <Text
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: trainedToday ? '#22c55e' : isTrainingDayToday ? colors.tint : colors.textSecondary,
          }}
        >
          {trainedToday
            ? '¡Entreno de hoy completado!'
            : isTrainingDayToday
            ? 'Hoy toca entrenar'
            : 'Hoy toca descanso'}
        </Text>
      </View>

      <View style={styles.dayRow}>
        {WEEKDAYS.map(day => {
          const isPlanned = plannedDays.includes(day.id);
          const isToday = day.id === todayMeta.dayId;
          const isTodayDone = isToday && trainedToday;
          const bg = isTodayDone
            ? '#22c55e25'
            : isPlanned && isToday
            ? colors.tint
            : isPlanned
            ? colors.tint + '20'
            : isDark
            ? 'rgba(255,255,255,0.04)'
            : 'rgba(0,0,0,0.04)';
          const border = isTodayDone
            ? '#22c55e'
            : isPlanned || isToday
            ? colors.tint + '66'
            : colors.border;
          const ink = isTodayDone
            ? '#22c55e'
            : isPlanned && isToday
            ? tintContrast
            : isPlanned
            ? colors.tint
            : isToday
            ? colors.text
            : colors.textSecondary;

          return (
            <View key={day.id} style={[styles.dayCell, { backgroundColor: bg, borderColor: border }]}>
              <Text style={{ fontSize: 13, fontWeight: isPlanned || isToday ? '800' : '600', color: ink }}>
                {day.short}
              </Text>
              <Text style={{ fontSize: 9, fontWeight: '700', color: ink, opacity: 0.85 }}>
                {isToday ? 'HOY' : isPlanned ? 'ON' : '—'}
              </Text>
            </View>
          );
        })}
      </View>

      {onOpenRoutines && isTrainingDayToday && !trainedToday && (
        <Pressable
          onPress={onOpenRoutines}
          style={({ pressed }) => [
            styles.cta,
            { backgroundColor: colors.tint + '20', opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Dumbbell size={14} color={colors.tint} />
          <Text style={{ color: colors.tint, fontSize: 12, fontWeight: '800' }}>Ir a mis rutinas de hoy</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 15,
    gap: 11,
    marginBottom: 14,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBox: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dayRow: { flexDirection: 'row', gap: 5 },
  dayCell: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
  },
});
