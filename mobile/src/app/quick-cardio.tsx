import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, usePreventRemove, useRouter } from 'expo-router';
import { GlassView } from 'expo-glass-effect';
import { Slider } from '@expo/ui/community/slider';
import { Bell, ChevronRight, Clock, Filter, Flame, GraduationCap, MapPin, RotateCcw, Save, Search, TrendingUp, User, Watch, X, Zap } from 'lucide-react-native';
import AnimatedScreen from '@/components/AnimatedScreen';
import GlobalHeader from '@/components/GlobalHeader';
import { RoutinesTabs } from '@/components/routines/RoutinesTabs';
import { GlassButton, LiquidCloseButton } from '@/components/ui/GlassButton';
import { SelectModal } from '@/components/ui/SelectModal';
import { TourTarget } from '@/components/tutorials/TourTarget';
import { SwipeableBottomSheet, getAppleSheetCardStyle } from '@/components/ui/SwipeableBottomSheet';
import { IndoorLiveTimerModal, type IndoorLiveTimerResult } from '@/components/cardio/IndoorLiveTimerModal';
import { getAppleCardSurfaceStyle, shouldUseContentGlass } from '@/constants/theme';
import {
  CARDIO_ACTIVITIES,
  CARDIO_INTENSITIES,
  sortAndSplitCardioActivities,
  getCardioActivityProfile,
  type BoxingRoundPreset,
  type CardioActivity,
  type CardioPopularityStats,
} from '@/data/cardioActivities';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import useAppStore from '@/store/useAppStore';
import { getCardioPopularity } from '@/services/workoutService';
import { estimateCardioCalories, getCardioActivity, getCardioWeight, loadCardioSession, saveCardioWorkout, type CardioManualExtras } from '@/utils/cardio';
import { isCardioWorkoutLog, normalizeCardioWorkout, type NormalizedCardioSession } from '@/utils/cardioAnalytics';
import { getInitialTabRouteForMode, readStoredAppMode } from '@/utils/appMode';
import { getContrastTextColor } from '@/utils/routineHelpers';

const DISTANCE_INPUT_IDS = new Set(['running', 'jogging', 'cycling', 'spinning', 'walking', 'hiking']);
const SWIMMING_IDS = new Set(['swimming']);
const ROWING_IDS = new Set(['rowing']);
const CLASS_DURATION_PRESETS = [15, 20, 30, 45, 50, 60, 75, 90];
const SWIM_DISTANCE_PRESETS = [500, 1000, 1500, 2000, 2500];
const SESSION_CONTEXT_OPTIONS = [
  { id: 'coach' as const, label: 'Con profesor', icon: GraduationCap },
  { id: 'solo' as const, label: 'Por mi cuenta', icon: User },
  { id: 'watch' as const, label: 'Con reloj', icon: Watch },
];
const LIVE_TIMER_KINDS = new Set(['boxing', 'intervals', 'rowing', 'mind']);

function getSessionNotePlaceholder(kind: string, activityId: string): string {
  if (kind === 'boxing') return 'Ej: Saco pesado, esquivas o sparring suave';
  if (kind === 'swimming') return 'Ej: Series 100m crol + tabla o pullbuoy';
  if (activityId === 'pilates') return 'Ej: Clase de reformer, core y glúteo';
  if (kind === 'mind') return 'Ej: Movilidad de cadera y respiración';
  if (kind === 'intervals') return 'Ej: Circuito con profesor, buen ritmo';
  return 'Ej: Sensaciones, técnica o apunte de clase';
}

const intensityOptions = [
  { value: 'all', label: 'Todas' },
  ...CARDIO_INTENSITIES.map(value => ({ value, label: value })),
];

interface ActivitySheetProps {
  activity: CardioActivity;
  weight: number;
  saving: boolean;
  lastSession?: NormalizedCardioSession | null;
  initialPrefill?: NormalizedCardioSession | null;
  onClose: () => void;
  onSave: (durationMinutes: number, extras?: CardioManualExtras) => void;
  onStartGPS: () => void;
  onNotify?: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

function formatPaceSeconds(totalSec: number): string | null {
  if (!Number.isFinite(totalSec) || totalSec <= 0 || totalSec > 7200) return null;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.round(totalSec % 60);
  if (secs === 60) return `${mins + 1}:00`;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function ActivitySheet({
  activity,
  weight,
  saving,
  lastSession,
  initialPrefill,
  onClose,
  onSave,
  onStartGPS,
  onNotify,
}: ActivitySheetProps) {
  const defaultMinutes = initialPrefill?.durationMinutes && initialPrefill.durationMinutes > 0
    ? Math.min(180, Math.max(1, initialPrefill.durationMinutes))
    : activity.hasGPS
    ? 30
    : 45;
  const isSwimOrRow = activity.id === 'swimming' || activity.id === 'rowing';
  const [minutes, setMinutes] = useState(defaultMinutes);
  const [sliderKey, setSliderKey] = useState(0);
  const [distanceKm, setDistanceKm] = useState(() =>
    !isSwimOrRow && initialPrefill?.distanceMeters && initialPrefill.distanceMeters > 0
      ? (initialPrefill.distanceMeters / 1000).toFixed(1)
      : ''
  );
  const [poolLength, setPoolLength] = useState<25 | 50>(() =>
    initialPrefill?.poolLength === 25 || initialPrefill?.poolLength === 50 ? initialPrefill.poolLength : 25
  );
  const [swimLaps, setSwimLaps] = useState(() =>
    initialPrefill?.laps && initialPrefill.laps > 0 ? String(initialPrefill.laps) : ''
  );
  const [swimMeters, setSwimMeters] = useState(() =>
    isSwimOrRow && initialPrefill?.distanceMeters && initialPrefill.distanceMeters > 0
      ? String(initialPrefill.distanceMeters)
      : ''
  );
  const [rpe, setRpe] = useState(() =>
    initialPrefill?.rpe && initialPrefill.rpe > 0 ? Math.round(initialPrefill.rpe) : 0
  );
  const [customCalories, setCustomCalories] = useState('');
  const [levelMode, setLevelMode] = useState<'hobby' | 'pro'>(() =>
    (initialPrefill?.boxingRounds || 0) > 0 || (initialPrefill?.intervalRounds || 0) > 0 ? 'pro' : 'hobby'
  );
  const [sessionContext, setSessionContext] = useState<'coach' | 'solo' | 'watch' | ''>(() =>
    initialPrefill?.sessionContext || (activity.hasGPS ? '' : 'coach')
  );
  const [sessionFocus, setSessionFocus] = useState(() => initialPrefill?.sessionFocus || '');
  const [sessionBlock, setSessionBlock] = useState(() => initialPrefill?.sessionBlock || '');
  const [boxingRounds, setBoxingRounds] = useState(() =>
    initialPrefill?.boxingRounds && initialPrefill.boxingRounds > 0 ? String(initialPrefill.boxingRounds) : ''
  );
  const [boxingRoundMin, setBoxingRoundMin] = useState(() =>
    initialPrefill?.boxingRoundMin && initialPrefill.boxingRoundMin > 0 ? String(initialPrefill.boxingRoundMin) : '3'
  );
  const [elevationMeters, setElevationMeters] = useState('');
  const [powerWatts, setPowerWatts] = useState('');
  const [cadenceSpm, setCadenceSpm] = useState('');
  const [intervalRounds, setIntervalRounds] = useState(() =>
    initialPrefill?.intervalRounds && initialPrefill.intervalRounds > 0 ? String(initialPrefill.intervalRounds) : ''
  );
  const [userNote, setUserNote] = useState(() => initialPrefill?.userNote || '');
  const [timerOpen, setTimerOpen] = useState(false);
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const inputBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
  const primaryText = getContrastTextColor(colors.tint);
  const saveText = activity.hasGPS ? colors.text : primaryText;
  const Icon = activity.icon;
  const profile = useMemo(() => getCardioActivityProfile(activity.id), [activity.id]);

  const setMinutesWithSlider = useCallback((nextMin: number) => {
    const clamped = Math.min(180, Math.max(1, Math.round(nextMin)));
    setMinutes(clamped);
    setSliderKey(k => k + 1);
  }, []);

  const applySessionPrefill = useCallback((source: NormalizedCardioSession | null | undefined) => {
    if (!source) return;
    if (source.durationMinutes > 0) setMinutesWithSlider(source.durationMinutes);
    if (source.distanceMeters > 0) {
      if (activity.id === 'swimming' || activity.id === 'rowing') {
        setSwimMeters(String(source.distanceMeters));
        if (source.poolLength === 25 || source.poolLength === 50) setPoolLength(source.poolLength);
        if (source.laps > 0) setSwimLaps(String(source.laps));
      } else {
        setDistanceKm((source.distanceMeters / 1000).toFixed(1));
      }
    }
    if (source.sessionContext) setSessionContext(source.sessionContext);
    if (source.sessionFocus) setSessionFocus(source.sessionFocus);
    if (source.sessionBlock) setSessionBlock(source.sessionBlock);
    if (source.boxingRounds > 0) {
      setLevelMode('pro');
      setBoxingRounds(String(source.boxingRounds));
      if (source.boxingRoundMin > 0) setBoxingRoundMin(String(source.boxingRoundMin));
    }
    if (source.intervalRounds > 0) {
      setLevelMode('pro');
      setIntervalRounds(String(source.intervalRounds));
    }
    if (source.rpe > 0) setRpe(Math.round(source.rpe));
    if (source.userNote) setUserNote(source.userNote);
  }, [activity.id, setMinutesWithSlider]);

  const isSwim = SWIMMING_IDS.has(activity.id);
  const isRow = ROWING_IDS.has(activity.id);
  const supportsKm = DISTANCE_INPUT_IDS.has(activity.id);
  const estimatedCalories = estimateCardioCalories(activity.mets, weight, minutes * 60);
  const parsedCustomCal = parseInt(customCalories, 10);
  const hasCustomCal = customCalories !== '' && Number.isFinite(parsedCustomCal) && parsedCustomCal > 0;

  const liveSpecLabel = useMemo(() => {
    const durSec = minutes * 60;
    if (durSec <= 0) return null;
    const m = parseInt(swimMeters, 10);
    if (isSwim && Number.isFinite(m) && m > 0) {
      const pace = formatPaceSeconds(durSec / (m / 100));
      return pace ? `Ritmo: ${pace} /100m` : null;
    }
    if (isRow && Number.isFinite(m) && m > 0) {
      const split = formatPaceSeconds(durSec / (m / 500));
      return split ? `Parcial: ${split} /500m` : null;
    }
    const km = parseFloat(distanceKm.replace(',', '.'));
    if (supportsKm && Number.isFinite(km) && km > 0) {
      if (profile.kind === 'cycling') {
        const speed = km / (minutes / 60);
        return Number.isFinite(speed) && speed > 0 ? `Velocidad media: ${speed.toFixed(1)} km/h` : null;
      }
      const pace = formatPaceSeconds(durSec / km);
      return pace ? `Ritmo: ${pace} /km` : null;
    }
    return null;
  }, [minutes, swimMeters, distanceKm, isSwim, isRow, supportsKm, profile.kind]);

  const handleLapsChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    setSwimLaps(clean);
    const n = parseInt(clean, 10);
    setSwimMeters(Number.isFinite(n) && n > 0 ? String(n * poolLength) : '');
  };

  const handlePoolChange = (nextLen: 25 | 50) => {
    setPoolLength(nextLen);
    const n = parseInt(swimLaps, 10);
    if (Number.isFinite(n) && n > 0) setSwimMeters(String(n * nextLen));
  };

  const handleApplySwimPreset = (distMeters: number) => {
    setSwimMeters(String(distMeters));
    setSwimLaps(String(Math.max(1, Math.round(distMeters / poolLength))));
  };

  const handleApplyBoxingPreset = (preset: BoxingRoundPreset) => {
    setBoxingRounds(String(preset.rounds));
    setBoxingRoundMin(String(preset.roundMin));
    const totalMin = Math.min(180, Math.max(5, preset.rounds * (preset.roundMin + preset.restMin)));
    setMinutesWithSlider(totalMin);
  };

  const handleTimerFinish = (result: IndoorLiveTimerResult) => {
    setTimerOpen(false);
    if (result.minutes > 0) setMinutesWithSlider(result.minutes);
    if (profile.kind === 'boxing' && result.completedRounds > 0) {
      setLevelMode('pro');
      setBoxingRounds(String(result.completedRounds));
      if (result.roundMinutes > 0) setBoxingRoundMin(String(result.roundMinutes));
    } else if (profile.kind === 'intervals' && result.completedRounds > 0) {
      setLevelMode('pro');
      setIntervalRounds(String(result.completedRounds));
    }
    if (!sessionBlock && result.presetLabel && profile.kind === 'intervals') {
      setSessionBlock(result.presetLabel);
    }
    onNotify?.(`Timer completado (${result.minutes} min). Pulsa Registrar sesión.`, 'success');
  };

  const handleConfirmSave = () => {
    const parsedKm = parseFloat(distanceKm.replace(',', '.'));
    const parsedMeters = parseInt(swimMeters, 10);
    const parsedLaps = parseInt(swimLaps, 10);
    const parsedRounds = parseInt(boxingRounds, 10);
    const parsedRoundMin = parseInt(boxingRoundMin, 10);
    const parsedElev = parseInt(elevationMeters, 10);
    const parsedWatts = parseInt(powerWatts, 10);
    const parsedSpm = parseInt(cadenceSpm, 10);
    const parsedIntRounds = parseInt(intervalRounds, 10);

    if (!Number.isFinite(minutes) || minutes <= 0) {
      onNotify?.('La duración debe ser mayor de 0 minutos.', 'warning');
      return;
    }
    if (isSwim && !(parsedMeters > 0 || parsedLaps > 0)) {
      onNotify?.('Introduce los largos o los metros nadados antes de guardar.', 'warning');
      return;
    }
    if (customCalories !== '' && (!Number.isFinite(parsedCustomCal) || parsedCustomCal <= 0)) {
      onNotify?.('Introduce calorías válidas (> 0) o deja el campo vacío para usar la estimación.', 'warning');
      return;
    }
    if (levelMode === 'pro') {
      if (profile.kind === 'boxing' && !sessionFocus && !(parsedRounds > 0)) {
        onNotify?.('En Modo Pro elige un enfoque de combate o indica los asaltos.', 'warning');
        return;
      }
      if (profile.kind === 'distance' && !(parsedKm > 0) && !(parsedElev > 0) && !sessionFocus) {
        onNotify?.('En Modo Pro indica la distancia en km, desnivel o elige una zona/enfoque.', 'warning');
        return;
      }
      if (profile.kind === 'cycling' && !(parsedKm > 0) && !(parsedWatts > 0) && !(parsedElev > 0) && !sessionFocus) {
        onNotify?.('En Modo Pro indica distancia, potencia (W) o elige el enfoque.', 'warning');
        return;
      }
      if (profile.kind === 'rowing' && !(parsedMeters > 0) && !(parsedSpm > 0) && !sessionFocus) {
        onNotify?.('En Modo Pro indica los metros, cadencia (ppm) o elige el enfoque.', 'warning');
        return;
      }
      if (profile.kind === 'intervals' && !(parsedIntRounds > 0) && !sessionFocus) {
        onNotify?.('En Modo Pro selecciona el protocolo o indica las rondas.', 'warning');
        return;
      }
      if (profile.kind === 'mind' && !sessionFocus) {
        onNotify?.('En Modo Pro selecciona la orientación de la sesión.', 'warning');
        return;
      }
    }

    onSave(minutes, {
      distanceKm: supportsKm && Number.isFinite(parsedKm) && parsedKm > 0 ? parsedKm : 0,
      meters: (isSwim || isRow) && Number.isFinite(parsedMeters) && parsedMeters > 0 ? parsedMeters : 0,
      laps: isSwim && Number.isFinite(parsedLaps) && parsedLaps > 0 ? parsedLaps : 0,
      poolLength: isSwim ? poolLength : 0,
      rpe: rpe > 0 ? rpe : 0,
      customCalories: hasCustomCal ? parsedCustomCal : undefined,
      levelMode,
      sessionContext: sessionContext || undefined,
      sessionFocus: sessionFocus || undefined,
      sessionBlock: levelMode === 'pro' && sessionBlock ? sessionBlock : undefined,
      boxingRounds: profile.kind === 'boxing' && levelMode === 'pro' && Number.isFinite(parsedRounds) && parsedRounds > 0 ? parsedRounds : undefined,
      boxingRoundMin: profile.kind === 'boxing' && levelMode === 'pro' && Number.isFinite(parsedRoundMin) && parsedRoundMin > 0 ? parsedRoundMin : undefined,
      elevationMeters: (profile.kind === 'distance' || profile.kind === 'cycling') && levelMode === 'pro' && Number.isFinite(parsedElev) && parsedElev > 0 ? parsedElev : undefined,
      powerWatts: profile.kind === 'cycling' && levelMode === 'pro' && Number.isFinite(parsedWatts) && parsedWatts > 0 ? parsedWatts : undefined,
      cadenceSpm: profile.kind === 'rowing' && levelMode === 'pro' && Number.isFinite(parsedSpm) && parsedSpm > 0 ? parsedSpm : undefined,
      intervalRounds: profile.kind === 'intervals' && levelMode === 'pro' && Number.isFinite(parsedIntRounds) && parsedIntRounds > 0 ? parsedIntRounds : undefined,
      userNote: userNote.trim() || undefined,
      liveSpecLabel: liveSpecLabel || undefined,
    });
  };

  return (
    <SwipeableBottomSheet visible onClose={onClose} scrollable avoidKeyboard isDark={isDark} backgroundColor={colors.card}>
      <View style={styles.sheetHeroWrap}>
        <Image source={activity.image} contentFit="cover" style={StyleSheet.absoluteFill} />
        <LinearGradient
          colors={['rgba(0,0,0,0.2)', 'rgba(0,0,0,0.85)']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.sheetHeroHeader}>
          <View style={[styles.activityIcon, { backgroundColor: activity.color + '30', borderColor: 'rgba(255,255,255,0.2)', borderWidth: 1 }]}>
            <Icon size={22} color="#ffffff" />
          </View>
          <View style={styles.flex}>
            <Text style={styles.sheetHeroTitle} numberOfLines={1}>{activity.name}</Text>
            <Text style={styles.sheetHeroSub} numberOfLines={1}>Intensidad {activity.intensity}</Text>
          </View>
          <LiquidCloseButton
            onPress={onClose}
            accessibilityLabel="Cerrar"
            hitSlop={8}
            iconSize={20}
            iconColor="#ffffff"
            style={styles.iconButton}
          />
        </View>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody}>
        {!activity.hasGPS && (
          <View style={{ gap: 10 }}>
            {lastSession ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 14,
                  backgroundColor: colors.tint + '18',
                  borderWidth: 1,
                  borderColor: colors.tint + '44',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                  <RotateCcw size={13} color={colors.tint} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.text, flexShrink: 1 }} numberOfLines={1}>
                    Última: {lastSession.durationMinutes} min
                    {lastSession.summaryBadges?.[0] ? ` · ${lastSession.summaryBadges[0]}` : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => applySessionPrefill(lastSession)}
                  style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: colors.tint }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '900', color: primaryText }} numberOfLines={1}>Cargar</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.textSecondary, textTransform: 'uppercase' }} numberOfLines={1}>
                ¿Cómo entrenas hoy?
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {SESSION_CONTEXT_OPTIONS.map(opt => {
                  const OptIcon = opt.icon;
                  const active = sessionContext === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => setSessionContext(opt.id)}
                      style={{
                        flex: 1,
                        paddingVertical: 9,
                        paddingHorizontal: 6,
                        borderRadius: 12,
                        backgroundColor: active ? colors.tint : inputBg,
                        borderWidth: 1,
                        borderColor: active ? colors.tint : colors.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                      }}
                    >
                      <OptIcon size={13} color={active ? primaryText : colors.textSecondary} />
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 10.5, fontWeight: '800', color: active ? primaryText : colors.text, flexShrink: 1 }}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {sessionContext === 'solo' && LIVE_TIMER_KINDS.has(profile.kind) ? (
              <TouchableOpacity
                onPress={() => setTimerOpen(true)}
                activeOpacity={0.82}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingHorizontal: 14,
                  paddingVertical: 11,
                  borderRadius: 16,
                  backgroundColor: 'rgba(245, 158, 11, 0.16)',
                  borderWidth: 1,
                  borderColor: 'rgba(245, 158, 11, 0.42)',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                  <Bell size={15} color="#f59e0b" />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: isDark ? '#fcd34d' : '#b45309', flexShrink: 1 }} numberOfLines={1}>
                    Abrir Timer en Vivo (rondas / vibración)
                  </Text>
                </View>
                <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(245, 158, 11, 0.25)' }}>
                  <Text style={{ fontSize: 10, fontWeight: '900', color: isDark ? '#fcd34d' : '#b45309' }}>VIVO</Text>
                </View>
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        {activity.hasGPS && (
          <>
            <GlassButton onPress={onStartGPS} theme={theme} color={colors.tint} style={styles.action} disabled={saving}>
              <MapPin size={20} color={primaryText} />
              <Text style={[styles.actionLabel, { color: primaryText }]}>Iniciar Ruta GPS</Text>
            </GlassButton>
            <Text style={[styles.dividerLabel, { color: colors.textSecondary }]}>O registra manualmente</Text>
          </>
        )}

        <View style={[styles.metricCard, { backgroundColor: colors.card }, getAppleSheetCardStyle(isDark, 16, theme)]}>
          <View style={styles.spreadRow}>
            <View style={styles.inline}>
              <Clock size={17} color={colors.tint} />
              <Text style={[styles.actionLabel, { color: colors.text }]}>Duración</Text>
            </View>
            <Text style={[styles.metricValue, { color: colors.tint }]}>{minutes} min</Text>
          </View>
          <Slider
            key={`${activity.id}-${sliderKey}`}
            accessibilityLabel="Duración en minutos"
            minimumValue={1}
            maximumValue={180}
            step={1}
            value={minutes}
            onValueChange={setMinutes}
            minimumTrackTintColor={colors.tint}
            maximumTrackTintColor={colors.border}
            thumbTintColor={colors.tint}
            disabled={saving}
            style={styles.slider}
          />
          <View style={styles.spreadRow}>
            <Text style={[styles.secondary, { color: colors.textSecondary }]}>1 min</Text>
            <Text style={[styles.secondary, { color: colors.textSecondary }]}>3 h</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 10 }}>
            {CLASS_DURATION_PRESETS.map(presetMin => {
              const active = minutes === presetMin;
              return (
                <TouchableOpacity
                  key={presetMin}
                  onPress={() => setMinutesWithSlider(presetMin)}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: active ? colors.tint : inputBg,
                  }}
                >
                  <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '800', color: active ? primaryText : colors.textSecondary }}>
                    {presetMin} min
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {(supportsKm || isSwim || isRow) && (
          <View style={[styles.metricCard, { backgroundColor: colors.card, gap: 10 }, getAppleSheetCardStyle(isDark, 16, theme)]}>
            {isSwim ? (
              <>
                <View style={styles.spreadRow}>
                  <Text style={[styles.secondary, { color: colors.textSecondary, fontWeight: '700', flex: 1 }]} numberOfLines={1}>
                    Piscina & Distancia (obligatorio)
                  </Text>
                  <View style={[styles.segmentRow, { backgroundColor: colors.background === 'transparent' ? colors.tabBar : colors.background }]}>
                    {([25, 50] as const).map(len => (
                      <TouchableOpacity
                        key={len}
                        onPress={() => handlePoolChange(len)}
                        style={[styles.segmentPill, poolLength === len && { backgroundColor: colors.tint }]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: poolLength === len ? primaryText : colors.textSecondary }}>
                          {len}m
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {SWIM_DISTANCE_PRESETS.map(distM => {
                    const active = Number(swimMeters) === distM;
                    return (
                      <TouchableOpacity
                        key={distM}
                        onPress={() => handleApplySwimPreset(distM)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 999,
                          backgroundColor: active ? colors.tint : inputBg,
                          borderWidth: 1,
                          borderColor: active ? colors.tint : colors.border,
                        }}
                      >
                        <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '800', color: active ? primaryText : colors.text }}>
                          {distM}m
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Largos</Text>
                    <TextInput
                      keyboardType="number-pad"
                      placeholder="Ej: 40"
                      placeholderTextColor={colors.textMuted}
                      value={swimLaps}
                      onChangeText={handleLapsChange}
                      style={[styles.smallInput, { color: colors.text, borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Metros</Text>
                    <TextInput
                      keyboardType="number-pad"
                      placeholder="Ej: 1000"
                      placeholderTextColor={colors.textMuted}
                      value={swimMeters}
                      onChangeText={val => setSwimMeters(val.replace(/[^0-9]/g, ''))}
                      style={[styles.smallInput, { color: colors.text, borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' }]}
                    />
                  </View>
                </View>
              </>
            ) : isRow ? (
              <View>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Metros recorridos (opcional)</Text>
                <TextInput
                  keyboardType="number-pad"
                  placeholder="Ej: 2000"
                  placeholderTextColor={colors.textMuted}
                  value={swimMeters}
                  onChangeText={val => setSwimMeters(val.replace(/[^0-9]/g, ''))}
                  style={[styles.smallInput, { color: colors.text, borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' }]}
                />
              </View>
            ) : (
              <View>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Distancia en km (opcional)</Text>
                <TextInput
                  keyboardType="decimal-pad"
                  placeholder="Ej: 5.5"
                  placeholderTextColor={colors.textMuted}
                  value={distanceKm}
                  onChangeText={setDistanceKm}
                  style={[styles.smallInput, { color: colors.text, borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' }]}
                />
              </View>
            )}
          </View>
        )}

        {liveSpecLabel ? (
          <View
            style={[
              styles.metricCard,
              {
                backgroundColor: colors.tint + '18',
                borderColor: colors.tint + '44',
                borderWidth: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 10,
              },
            ]}
          >
            <Text style={{ fontSize: 11, fontWeight: '800', color: colors.tint, textTransform: 'uppercase' }}>
              Rendimiento calculado
            </Text>
            <Text style={{ fontSize: 13, fontWeight: '900', color: colors.text }}>{liveSpecLabel}</Text>
          </View>
        ) : null}

        <View style={[styles.metricCard, { backgroundColor: colors.card, gap: 10 }, getAppleSheetCardStyle(isDark, 16, theme)]}>
          <View style={[styles.spreadRow, { gap: 8 }]}>
            <Text style={[styles.secondary, { color: colors.textSecondary, fontWeight: '700', flexShrink: 1 }]} numberOfLines={1}>
              Enfoque
            </Text>
            <View style={{ flexDirection: 'row', backgroundColor: inputBg, borderRadius: 10, padding: 3, gap: 4 }}>
              <TouchableOpacity
                onPress={() => {
                  setLevelMode('hobby');
                  setSessionFocus('');
                  setSessionBlock('');
                }}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 8,
                  backgroundColor: levelMode === 'hobby' ? colors.tint : 'transparent',
                }}
              >
                <Text
                  style={{ fontSize: 11, fontWeight: '800', color: levelMode === 'hobby' ? primaryText : colors.textSecondary }}
                  numberOfLines={1}
                >
                  Hobby
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setLevelMode('pro');
                  setSessionFocus('');
                }}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 8,
                  backgroundColor: levelMode === 'pro' ? colors.tint : 'transparent',
                }}
              >
                <Text
                  style={{ fontSize: 11, fontWeight: '800', color: levelMode === 'pro' ? primaryText : colors.textSecondary }}
                  numberOfLines={1}
                >
                  Avanzado / Pro
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 17 }}>
            {levelMode === 'pro' ? profile.proTip : profile.hobbyTip}
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {(levelMode === 'pro' ? profile.proFocuses : profile.hobbyFocuses).map(focus => {
              const active = sessionFocus === focus;
              return (
                <TouchableOpacity
                  key={focus}
                  onPress={() => setSessionFocus(prev => (prev === focus ? '' : focus))}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: active ? colors.tint : colors.border,
                    backgroundColor: active ? colors.tint : inputBg,
                  }}
                >
                  <Text
                    style={{ fontSize: 11, fontWeight: '800', color: active ? primaryText : colors.text }}
                    numberOfLines={1}
                  >
                    {focus}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {levelMode === 'pro' && profile.kind === 'boxing' && (
            <View style={{ gap: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase' }} numberOfLines={1}>
                Asaltos rápidos (+1 min descanso)
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {(profile.roundPresets || []).map(preset => {
                  const isSelected = boxingRounds === String(preset.rounds) && boxingRoundMin === String(preset.roundMin);
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      onPress={() => handleApplyBoxingPreset(preset)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: isSelected ? colors.tint : colors.border,
                        backgroundColor: isSelected ? colors.tint : inputBg,
                      }}
                    >
                      <Text
                        style={{ fontSize: 11, fontWeight: '800', color: isSelected ? primaryText : colors.text }}
                        numberOfLines={1}
                      >
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>Nº Asaltos</Text>
                  <TextInput
                    keyboardType="number-pad"
                    placeholder="Ej. 6"
                    placeholderTextColor={colors.textMuted}
                    value={boxingRounds}
                    onChangeText={val => setBoxingRounds(val.replace(/[^0-9]/g, ''))}
                    style={[styles.smallInput, { backgroundColor: inputBg, color: colors.text, borderColor: colors.border }]}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>Min / asalto</Text>
                  <TextInput
                    keyboardType="number-pad"
                    placeholder="3"
                    placeholderTextColor={colors.textMuted}
                    value={boxingRoundMin}
                    onChangeText={val => setBoxingRoundMin(val.replace(/[^0-9]/g, ''))}
                    style={[styles.smallInput, { backgroundColor: inputBg, color: colors.text, borderColor: colors.border }]}
                  />
                </View>
              </View>
            </View>
          )}

          {levelMode === 'pro' && profile.kind === 'swimming' && Array.isArray(profile.proBlocks) && (
            <View style={{ gap: 8, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase' }} numberOfLines={1}>
                Bloque / Estructura
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {profile.proBlocks.map(block => {
                  const active = sessionBlock === block;
                  return (
                    <TouchableOpacity
                      key={block}
                      onPress={() => setSessionBlock(prev => (prev === block ? '' : block))}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: active ? colors.tint : colors.border,
                        backgroundColor: active ? colors.tint : inputBg,
                      }}
                    >
                      <Text
                        style={{ fontSize: 11, fontWeight: '800', color: active ? primaryText : colors.text }}
                        numberOfLines={1}
                      >
                        {block}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {levelMode === 'pro' && profile.kind === 'distance' && (
            <View style={{ gap: 4, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>Desnivel positivo (+m)</Text>
              <TextInput
                keyboardType="number-pad"
                placeholder="Ej. 180"
                placeholderTextColor={colors.textMuted}
                value={elevationMeters}
                onChangeText={val => setElevationMeters(val.replace(/[^0-9]/g, ''))}
                style={[styles.smallInput, { backgroundColor: inputBg, color: colors.text, borderColor: colors.border }]}
              />
            </View>
          )}

          {levelMode === 'pro' && profile.kind === 'cycling' && (
            <View style={{ flexDirection: 'row', gap: 8, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>Potencia media (W)</Text>
                <TextInput
                  keyboardType="number-pad"
                  placeholder="Ej. 210"
                  placeholderTextColor={colors.textMuted}
                  value={powerWatts}
                  onChangeText={val => setPowerWatts(val.replace(/[^0-9]/g, ''))}
                  style={[styles.smallInput, { backgroundColor: inputBg, color: colors.text, borderColor: colors.border }]}
                />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>Desnivel (+m)</Text>
                <TextInput
                  keyboardType="number-pad"
                  placeholder="Ej. 450"
                  placeholderTextColor={colors.textMuted}
                  value={elevationMeters}
                  onChangeText={val => setElevationMeters(val.replace(/[^0-9]/g, ''))}
                  style={[styles.smallInput, { backgroundColor: inputBg, color: colors.text, borderColor: colors.border }]}
                />
              </View>
            </View>
          )}

          {levelMode === 'pro' && profile.kind === 'rowing' && (
            <View style={{ gap: 4, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>Cadencia (paladas/min)</Text>
              <TextInput
                keyboardType="number-pad"
                placeholder="Ej. 24"
                placeholderTextColor={colors.textMuted}
                value={cadenceSpm}
                onChangeText={val => setCadenceSpm(val.replace(/[^0-9]/g, ''))}
                style={[styles.smallInput, { backgroundColor: inputBg, color: colors.text, borderColor: colors.border }]}
              />
            </View>
          )}

          {levelMode === 'pro' && profile.kind === 'intervals' && (
            <View style={{ gap: 4, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>Rondas completadas</Text>
              <TextInput
                keyboardType="number-pad"
                placeholder="Ej. 8"
                placeholderTextColor={colors.textMuted}
                value={intervalRounds}
                onChangeText={val => setIntervalRounds(val.replace(/[^0-9]/g, ''))}
                style={[styles.smallInput, { backgroundColor: inputBg, color: colors.text, borderColor: colors.border }]}
              />
            </View>
          )}
        </View>

        <View style={[styles.metricCard, { backgroundColor: colors.card, gap: 8 }, getAppleSheetCardStyle(isDark, 16, theme)]}>
          <View style={styles.spreadRow}>
            <Text style={[styles.secondary, { color: colors.textSecondary, fontWeight: '700' }]} numberOfLines={1}>
              Esfuerzo / Sensación (RPE)
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.tint }}>
              {rpe > 0 ? `${rpe}/10` : 'Opcional'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[1, 2, 4, 6, 7, 8, 9, 10].map(val => (
              <TouchableOpacity
                key={val}
                onPress={() => setRpe(prev => (prev === val ? 0 : val))}
                style={[
                  styles.rpeChip,
                  {
                    backgroundColor: rpe === val ? colors.tint : colors.border,
                  },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: rpe === val ? primaryText : colors.text }}>
                  {val}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.metricCard, { backgroundColor: colors.card, gap: 6 }, getAppleSheetCardStyle(isDark, 16, theme)]}>
          <View style={styles.spreadRow}>
            <Text style={[styles.secondary, { color: colors.textSecondary, fontWeight: '700' }]} numberOfLines={1}>
              Apunte rápido (opcional)
            </Text>
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.textMuted }}>
              {userNote.length}/120
            </Text>
          </View>
          <TextInput
            maxLength={120}
            placeholder={getSessionNotePlaceholder(profile.kind, activity.id)}
            placeholderTextColor={colors.textMuted}
            value={userNote}
            onChangeText={setUserNote}
            style={[styles.smallInput, { backgroundColor: inputBg, color: colors.text, borderColor: colors.border, fontSize: 13 }]}
          />
        </View>

        <View style={[styles.metricCard, { backgroundColor: colors.card, gap: 10 }, getAppleSheetCardStyle(isDark, 16, theme)]}>
          <View style={styles.spreadRow}>
            <View style={[styles.inline, { flex: 1, minWidth: 0 }]}>
              <Watch size={15} color={colors.tint} />
              <Text style={[styles.secondary, { color: colors.textSecondary, fontWeight: '700', flex: 1 }]} numberOfLines={1}>
                Calorías (reloj / manual)
              </Text>
            </View>
            {hasCustomCal ? (
              <TouchableOpacity
                onPress={() => setCustomCalories('')}
                style={styles.inline}
                hitSlop={8}
              >
                <RotateCcw size={12} color={colors.tint} />
                <Text style={{ fontSize: 11, fontWeight: '800', color: colors.tint }}>
                  Usar ~{estimatedCalories}
                </Text>
              </TouchableOpacity>
            ) : (
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>
                Est. ~{estimatedCalories} kcal
              </Text>
            )}
          </View>
          <View style={[styles.spreadRow, { gap: 10 }]}>
            <View style={{ flex: 1, position: 'relative' }}>
              <TextInput
                keyboardType="number-pad"
                placeholder={String(estimatedCalories)}
                placeholderTextColor={colors.textMuted}
                value={customCalories}
                onChangeText={val => setCustomCalories(val.replace(/[^0-9]/g, ''))}
                style={[styles.smallInput, { backgroundColor: inputBg, color: colors.text, borderColor: colors.border, fontSize: 20, fontWeight: '800', paddingRight: 48 }]}
              />
              <Text style={{ position: 'absolute', right: 12, top: 13, fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
                kcal
              </Text>
            </View>
            <Flame size={26} color={activity.color} />
          </View>
          <Text style={{ fontSize: 11, color: colors.textMuted }}>
            Déjalo vacío para guardar la estimación automática ({estimatedCalories} kcal) o usa el dato de tu reloj.
          </Text>
        </View>
      </ScrollView>
      <View style={styles.sheetFooter}>
        <GlassButton
          onPress={handleConfirmSave}
          theme={theme}
          color={activity.hasGPS ? undefined : colors.tint}
          style={styles.action}
          disabled={saving}
        >
          {saving ? <ActivityIndicator color={saveText} /> : <Save size={19} color={saveText} />}
          <Text style={[styles.actionLabel, { color: saveText }]}>
            {saving ? 'Guardando…' : activity.hasGPS ? 'Registrar manualmente' : 'Registrar sesión'}
          </Text>
        </GlassButton>
      </View>
      {timerOpen ? (
        <IndoorLiveTimerModal
          visible={timerOpen}
          activity={activity}
          profileKind={profile.kind}
          initialBoxingRounds={parseInt(boxingRounds, 10) || 0}
          initialBoxingMin={parseInt(boxingRoundMin, 10) || 3}
          onClose={() => setTimerOpen(false)}
          onFinish={handleTimerFinish}
        />
      ) : null}
    </SwipeableBottomSheet>
  );
}

const POPULARITY_CACHE_KEY = 'pfg_cardio_popularity_v1';

export function QuickCardioContent({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const colors = useAppColors();
  const { width } = useWindowDimensions();
  const { showToast } = useToast();
  const theme = useAppStore(state => state.theme);
  const user = useAppStore(state => state.userProfile);
  const bodyWeightLog = useAppStore(state => state.bodyWeightLog);
  const workoutLog = useAppStore(state => state.workoutLog || []);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const isIOS = Platform.OS === 'ios';
  const useGlass = shouldUseContentGlass(theme);
  const weight = getCardioWeight(bodyWeightLog, user?.weight);
  const [query, setQuery] = useState('');
  const [intensity, setIntensity] = useState('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selected, setSelected] = useState<CardioActivity | null>(null);
  const [selectedPrefill, setSelectedPrefill] = useState<NormalizedCardioSession | null>(null);
  const [repeatingId, setRepeatingId] = useState('');
  const [savedActivityId, setSavedActivityId] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [appPopularity, setAppPopularity] = useState<CardioPopularityStats | null>(() => {
    try {
      const cached = localStorage.getItem(POPULARITY_CACHE_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const savingRef = useRef(false);
  const disablePrevention = usePreventRemove(!embedded && saving);

  useEffect(() => {
    let active = true;
    getCardioPopularity()
      .then((data: CardioPopularityStats) => {
        if (!active || !data) return;
        setAppPopularity(data);
        try {
          localStorage.setItem(POPULARITY_CACHE_KEY, JSON.stringify(data));
        } catch {}
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useFocusEffect(useCallback(() => {
    setSavedActivityId(loadCardioSession(user?.id)?.activityId);
  }, [user?.id]));

  const savedActivity = getCardioActivity(savedActivityId);
  const normalizedQuery = query.trim().toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const { sorted, popular, others, badgeLabel } = useMemo(
    () => sortAndSplitCardioActivities(CARDIO_ACTIVITIES, appPopularity, workoutLog),
    [appPopularity, workoutLog]
  );

  const { lastSessionByActivityId, quickRepeatSessions } = useMemo(() => {
    const byId = new Map<string, NormalizedCardioSession>();
    const normalized = (Array.isArray(workoutLog) ? workoutLog : [])
      .filter(isCardioWorkoutLog)
      .map(normalizeCardioWorkout)
      .sort((a, b) => b.date.getTime() - a.date.getTime());
    normalized.forEach(s => {
      if (!s.activityId || !s.activity) return;
      if (!byId.has(s.activityId)) byId.set(s.activityId, s);
    });
    const quick = Array.from(byId.values())
      .filter(s => !s.activity?.hasGPS)
      .slice(0, 4);
    return { lastSessionByActivityId: byId, quickRepeatSessions: quick };
  }, [workoutLog]);
  const isFiltering = Boolean(normalizedQuery) || intensity !== 'all';
  const filtered = sorted.filter(activity =>
    (intensity === 'all' || activity.intensity === intensity) &&
    activity.name.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(normalizedQuery));

  const goBack = () => {
    if (embedded) {
      router.replace('/(tabs)/cardio-dashboard' as any);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace(getInitialTabRouteForMode(readStoredAppMode(user), user) as any);
  };

  const openGPS = (activity: CardioActivity) => {
    setSelected(null);
    const saved = loadCardioSession(user?.id);
    router.push({ pathname: '/active-cardio', params: { activityId: saved?.activityId ?? activity.id } });
  };

  const save = async (activity: CardioActivity, minutes: number, extras?: CardioManualExtras) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const result = await saveCardioWorkout(activity, minutes * 60, weight, undefined, extras);
      if (!result.success) {
        showToast(result.message, 'error');
        return;
      }
      showToast(result.offline ? result.message : `¡Sesión de ${activity.name} guardada!`, result.offline ? 'info' : 'success');
      setSelected(null);
      setSelectedPrefill(null);
      disablePrevention();
      goBack();
    } catch {
      showToast('Error al guardar la sesión.', 'error');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const quickRepeat = async (session: NormalizedCardioSession) => {
    if (!session.activity || savingRef.current || repeatingId) return;
    setRepeatingId(session.id);
    const durMin = Math.max(1, session.durationMinutes || 30);
    try {
      await save(session.activity, durMin, {
        distanceKm: session.activityId === 'swimming' || session.activityId === 'rowing' ? 0 : session.distanceKm || 0,
        meters: session.activityId === 'swimming' || session.activityId === 'rowing' ? session.distanceMeters || 0 : 0,
        laps: session.laps || 0,
        poolLength: session.poolLength || 0,
        rpe: session.rpe || 0,
        customCalories: session.calories > 0 ? session.calories : undefined,
        levelMode: session.boxingRounds > 0 || session.intervalRounds > 0 ? 'pro' : 'hobby',
        sessionContext: session.sessionContext || 'coach',
        sessionFocus: session.sessionFocus || undefined,
        sessionBlock: session.sessionBlock || undefined,
        boxingRounds: session.boxingRounds || undefined,
        boxingRoundMin: session.boxingRoundMin || undefined,
        intervalRounds: session.intervalRounds || undefined,
        userNote: session.userNote || undefined,
      });
    } finally {
      setRepeatingId('');
    }
  };

  const cardSurface = [
    styles.surface,
    { borderColor: colors.border, backgroundColor: colors.card },
    getAppleCardSurfaceStyle(theme, 24),
  ];

  const cardWidth = width >= 620 ? '48.8%' : '100%';

  const renderActivityCard = (activity: CardioActivity) => {
    const Icon = activity.icon;
    return (
      <TouchableOpacity
        key={activity.id}
        accessibilityRole="button"
        activeOpacity={0.78}
        disabled={saving}
        onPress={() => {
          setSelectedPrefill(null);
          setSelected(activity);
        }}
        style={[...cardSurface, styles.photoCard, { width: cardWidth }]}
      >
        {useGlass && (
          <GlassView
            pointerEvents="none"
            glassEffectStyle="regular"
            colorScheme={isDark ? 'dark' : 'light'}
            style={[StyleSheet.absoluteFill, { borderRadius: isIOS ? 20 : 24 }]}
          />
        )}
        <View style={styles.photoBanner}>
          <Image source={activity.image} contentFit="cover" style={StyleSheet.absoluteFill} />
          <LinearGradient
            colors={['rgba(0,0,0,0.08)', 'rgba(0,0,0,0.72)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.photoTopRow}>
            <View style={[styles.photoIconBadge, { backgroundColor: activity.color + '30' }]}>
              <Icon size={17} color="#ffffff" />
            </View>
            <View style={styles.photoIntensityPill}>
              <Text style={styles.photoIntensityText} numberOfLines={1}>{activity.intensity}</Text>
            </View>
          </View>
          {activity.hasGPS && (
            <View style={[styles.photoGpsBadge, { backgroundColor: colors.tint }]}>
              <MapPin size={10} color={getContrastTextColor(colors.tint)} />
              <Text style={[styles.photoGpsText, { color: getContrastTextColor(colors.tint) }]}>GPS</Text>
            </View>
          )}
        </View>

        <View style={styles.photoCardBody}>
          <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
            {activity.name}
          </Text>
          <Text style={[styles.secondary, { color: colors.textSecondary }]} numberOfLines={2}>
            {activity.description}
          </Text>
          <View style={[styles.cardFooterRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.secondary, { color: colors.textMuted, fontSize: 11.5 }]} numberOfLines={1}>
              METs: {activity.mets}
            </Text>
            <View style={styles.inline}>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.tint }}>Empezar</Text>
              <ChevronRight size={14} color={colors.tint} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <AnimatedScreen
      tourRoute="/quick-cardio"
      keyboardShouldPersistTaps="handled"
      paddingBottom={embedded ? 130 : 48}
      header={
        <GlobalHeader
          title={embedded ? 'Cardio & GPS' : 'Cardio Rápido'}
          showBackButton={!embedded}
          onBackPress={embedded ? undefined : goBack}
          hideRightButtons={!embedded}
        />
      }
    >
      <View style={styles.content}>
        {!embedded && (
          <RoutinesTabs
            activeTab="quickCardio"
            onChangeTab={tab => {
              if (!saving && tab !== 'quickCardio') {
                router.dismissTo({ pathname: '/(tabs)/routines', params: { tab } });
              }
            }}
          />
        )}
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Registra una sesión de cardio o sigue tu ruta con GPS.
        </Text>

        {savedActivity && (
          <GlassButton theme={theme} color={colors.tint + '20'} style={styles.resume} onPress={() => openGPS(savedActivity)} disabled={saving}>
            <MapPin size={19} color={colors.tint} />
            <View style={styles.flex}>
              <Text style={[styles.actionLabel, { color: colors.text }]}>Recuperar ruta GPS</Text>
              <Text style={[styles.secondary, { color: colors.textSecondary }]}>{savedActivity.name}</Text>
            </View>
            <ChevronRight size={18} color={colors.tint} />
          </GlassButton>
        )}

        {quickRepeatSessions.length > 0 ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Zap size={13} color={colors.tint} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: colors.textSecondary, textTransform: 'uppercase' }} numberOfLines={1}>
                Repetir clase o sesión en 1 toque
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {quickRepeatSessions.map(session => {
                const act = session.activity!;
                const ActIcon = act.icon;
                const isBusy = repeatingId === session.id;
                return (
                  <View
                    key={session.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingLeft: 10,
                      paddingRight: 6,
                      paddingVertical: 6,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.card,
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedPrefill(session);
                        setSelected(act);
                      }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                    >
                      <ActIcon size={14} color={act.color} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                        {act.name}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }} numberOfLines={1}>
                        · {session.distanceMeters > 0 ? `${session.distanceMeters}m` : `${session.durationMinutes}m`}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => void quickRepeat(session)}
                      disabled={saving || Boolean(repeatingId)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        paddingHorizontal: 9,
                        paddingVertical: 5,
                        borderRadius: 11,
                        backgroundColor: colors.tint,
                        opacity: saving || Boolean(repeatingId) ? 0.55 : 1,
                      }}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color={getContrastTextColor(colors.tint)} />
                      ) : (
                        <Zap size={11} color={getContrastTextColor(colors.tint)} fill={getContrastTextColor(colors.tint)} />
                      )}
                      <Text style={{ fontSize: 11, fontWeight: '900', color: getContrastTextColor(colors.tint) }} numberOfLines={1}>
                        1 toque
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <TourTarget id="#tutorial-cardio-search">
        <View style={styles.filters}>
          <View style={[...cardSurface, styles.search]}>
            <Search size={19} color={colors.textSecondary} />
            <TextInput
              accessibilityLabel="Buscar actividad"
              placeholder="Buscar actividad…"
              placeholderTextColor={colors.textSecondary}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
              style={[styles.searchInput, { color: colors.text }]}
            />
            {!!query && (
              <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel="Borrar búsqueda" hitSlop={8}>
                <X size={17} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
          <GlassButton
            theme={theme}
            color={intensity === 'all' ? undefined : colors.tint + '22'}
            style={styles.filter}
            onPress={() => setFilterOpen(true)}
            disabled={saving}
          >
            <Filter size={17} color={intensity === 'all' ? colors.textSecondary : colors.tint} />
            <Text style={[styles.actionLabel, { color: colors.text }]}>{intensity === 'all' ? 'Todas' : intensity}</Text>
          </GlassButton>
        </View>
        </TourTarget>

        <TourTarget id="#tutorial-cardio-list">
        {isFiltering ? (
          filtered.length === 0 ? (
            <View style={[...cardSurface, styles.empty]}>
              <Search size={26} color={colors.textSecondary} />
              <Text style={[styles.sheetTitle, { color: colors.text }]}>No se encontraron actividades</Text>
              <Text style={[styles.secondary, { color: colors.textSecondary }]}>Prueba otro nombre o intensidad.</Text>
            </View>
          ) : (
            <View style={styles.grid}>
              {filtered.map(renderActivityCard)}
            </View>
          )
        ) : (
          <View style={{ gap: 20 }}>
            <View style={{ gap: 10 }}>
              <View style={styles.sectionHeaderRow}>
                <View style={[styles.inline, { flex: 1, minWidth: 0 }]}>
                  <TrendingUp size={17} color={colors.tint} />
                  <Text style={[styles.sectionHeading, { color: colors.text }]} numberOfLines={1}>
                    Más usadas
                  </Text>
                </View>
                <View style={[styles.sectionBadge, { backgroundColor: colors.tint + '20' }]}>
                  <Text style={[styles.sectionBadgeText, { color: colors.tint }]} numberOfLines={1}>
                    {badgeLabel}
                  </Text>
                </View>
              </View>
              <View style={styles.grid}>
                {popular.map(renderActivityCard)}
              </View>
            </View>

            <View style={{ gap: 10 }}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionHeading, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                  Más actividades y bienestar
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }} numberOfLines={1}>
                  {others.length} disciplinas
                </Text>
              </View>
              <View style={styles.grid}>
                {others.map(renderActivityCard)}
              </View>
            </View>
          </View>
        )}
        </TourTarget>
      </View>

      <SelectModal
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        onSelect={value => setIntensity(String(value))}
        options={intensityOptions}
        value={intensity}
        title="Intensidad"
        theme={theme}
        colors={colors}
      />
      {selected && (
        <ActivitySheet
          key={`${selected.id}-${selectedPrefill?.id || 'fresh'}`}
          activity={selected}
          weight={weight}
          saving={saving}
          lastSession={lastSessionByActivityId.get(selected.id) || null}
          initialPrefill={selectedPrefill}
          onClose={() => {
            setSelected(null);
            setSelectedPrefill(null);
          }}
          onSave={(minutes, extras) => void save(selected, minutes, extras)}
          onStartGPS={() => openGPS(selected)}
          onNotify={(msg, type = 'warning') => showToast(msg, type)}
        />
      )}
    </AnimatedScreen>
  );
}

export default function QuickCardioScreen() {
  return <QuickCardioContent />;
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 960, alignSelf: 'center', gap: 16 },
  flex: { flex: 1 },
  subtitle: { fontSize: 15, lineHeight: 21 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  surface: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  search: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 10 },
  filter: { minHeight: 48, borderRadius: 20, paddingHorizontal: 13, flexDirection: 'row', gap: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  activityIcon: { width: 46, height: 46, borderRadius: 15, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 3 },
  cardMeta: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 7 },
  secondary: { fontSize: 13, lineHeight: 18 },
  empty: { padding: 28, alignItems: 'center', gap: 8 },
  resume: { width: '100%', minHeight: 62, padding: 14, borderRadius: 20, flexDirection: 'row', gap: 10 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 8, gap: 12 },
  sheetTitle: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  sheetBody: { padding: 20, gap: 14 },
  sheetFooter: { paddingHorizontal: 20, paddingBottom: 6 },
  action: { minHeight: 52, width: '100%', padding: 12, borderRadius: 20, flexDirection: 'row', gap: 9 },
  actionLabel: { fontSize: 15, fontWeight: '700' },
  dividerLabel: { textAlign: 'center', fontSize: 12, fontWeight: '600' },
  metricCard: { borderRadius: 18, borderCurve: 'continuous', padding: 14 },
  spreadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metricValue: { fontVariant: ['tabular-nums'], fontWeight: '800', fontSize: 23 },
  slider: { width: '100%', height: 44 },
  segmentRow: { flexDirection: 'row', borderRadius: 10, padding: 2, gap: 2 },
  segmentPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  inputLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  smallInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, fontWeight: '700' },
  rpeChip: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  sheetHeroWrap: { height: 144, marginHorizontal: 16, marginTop: 4, borderRadius: 22, overflow: 'hidden', justifyContent: 'flex-end' },
  sheetHeroHeader: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  sheetHeroTitle: { fontSize: 19, fontWeight: '800', color: '#ffffff' },
  sheetHeroSub: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.82)', marginTop: 2 },
  photoCard: { overflow: 'hidden' },
  photoBanner: { height: 118, width: '100%', position: 'relative', justifyContent: 'space-between', padding: 10 },
  photoTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  photoIconBadge: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  photoIntensityPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.58)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  photoIntensityText: { color: '#ffffff', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  photoGpsBadge: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  photoGpsText: { fontSize: 10, fontWeight: '900' },
  photoCardBody: { padding: 13, gap: 4 },
  cardFooterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionHeading: { fontSize: 17, fontWeight: '800', flexShrink: 1 },
  sectionBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, flexShrink: 0 },
  sectionBadgeText: { fontSize: 11, fontWeight: '800' },
});
