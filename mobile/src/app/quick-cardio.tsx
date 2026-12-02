import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import { useFocusEffect, usePreventRemove, useRouter } from 'expo-router';
import { GlassView } from 'expo-glass-effect';
import { Slider } from '@expo/ui/community/slider';
import { ChevronRight, Clock, Filter, Flame, MapPin, Save, Search, X } from 'lucide-react-native';
import AnimatedScreen from '@/components/AnimatedScreen';
import GlobalHeader from '@/components/GlobalHeader';
import { RoutinesTabs } from '@/components/routines/RoutinesTabs';
import { GlassButton, LiquidCloseButton } from '@/components/ui/GlassButton';
import { SelectModal } from '@/components/ui/SelectModal';
import { TourTarget } from '@/components/tutorials/TourTarget';
import { SwipeableBottomSheet, getAppleSheetCardStyle } from '@/components/ui/SwipeableBottomSheet';
import { getAppleCardSurfaceStyle, shouldUseContentGlass } from '@/constants/theme';
import { CARDIO_ACTIVITIES, CARDIO_INTENSITIES, type CardioActivity } from '@/data/cardioActivities';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import useAppStore from '@/store/useAppStore';
import { estimateCardioCalories, getCardioActivity, getCardioWeight, loadCardioSession, saveCardioWorkout, type CardioManualExtras } from '@/utils/cardio';
import { getContrastTextColor } from '@/utils/routineHelpers';

const DISTANCE_INPUT_IDS = new Set(['running', 'jogging', 'cycling', 'spinning', 'walking', 'hiking']);
const SWIMMING_IDS = new Set(['swimming']);
const ROWING_IDS = new Set(['rowing']);

const intensityOptions = [
  { value: 'all', label: 'Todas' },
  ...CARDIO_INTENSITIES.map(value => ({ value, label: value })),
];

interface ActivitySheetProps {
  activity: CardioActivity;
  weight: number;
  saving: boolean;
  onClose: () => void;
  onSave: (durationMinutes: number, extras?: CardioManualExtras) => void;
  onStartGPS: () => void;
}

function ActivitySheet({ activity, weight, saving, onClose, onSave, onStartGPS }: ActivitySheetProps) {
  const [minutes, setMinutes] = useState(30);
  const [distanceKm, setDistanceKm] = useState('');
  const [poolLength, setPoolLength] = useState<25 | 50>(25);
  const [swimLaps, setSwimLaps] = useState('');
  const [swimMeters, setSwimMeters] = useState('');
  const [rpe, setRpe] = useState(0);
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const primaryText = getContrastTextColor(colors.tint);
  const saveText = activity.hasGPS ? colors.text : primaryText;
  const Icon = activity.icon;

  const isSwim = SWIMMING_IDS.has(activity.id);
  const isRow = ROWING_IDS.has(activity.id);
  const supportsKm = DISTANCE_INPUT_IDS.has(activity.id);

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

  const handleConfirmSave = () => {
    const parsedKm = parseFloat(distanceKm.replace(',', '.'));
    const parsedMeters = parseInt(swimMeters, 10);
    const parsedLaps = parseInt(swimLaps, 10);
    onSave(minutes, {
      distanceKm: supportsKm && Number.isFinite(parsedKm) && parsedKm > 0 ? parsedKm : 0,
      meters: (isSwim || isRow) && Number.isFinite(parsedMeters) && parsedMeters > 0 ? parsedMeters : 0,
      laps: isSwim && Number.isFinite(parsedLaps) && parsedLaps > 0 ? parsedLaps : 0,
      poolLength: isSwim ? poolLength : 0,
      rpe: rpe > 0 ? rpe : 0,
    });
  };

  return (
    <SwipeableBottomSheet visible onClose={onClose} scrollable isDark={isDark} backgroundColor={colors.card}>
      <View style={styles.sheetHeader}>
        <View style={[styles.activityIcon, { backgroundColor: activity.color + '24' }]}>
          <Icon size={24} color={activity.color} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.sheetTitle, { color: colors.text }]}>{activity.name}</Text>
          <Text style={[styles.secondary, { color: colors.textSecondary }]}>Intensidad {activity.intensity}</Text>
        </View>
        <LiquidCloseButton
          onPress={onClose}
          accessibilityLabel="Cerrar"
          hitSlop={8}
          iconSize={20}
          iconColor={colors.textSecondary}
          style={styles.iconButton}
        />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody}>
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
            accessibilityLabel="Duración en minutos"
            minimumValue={5}
            maximumValue={180}
            step={5}
            value={minutes}
            onValueChange={setMinutes}
            minimumTrackTintColor={colors.tint}
            maximumTrackTintColor={colors.border}
            thumbTintColor={colors.tint}
            disabled={saving}
            style={styles.slider}
          />
          <View style={styles.spreadRow}>
            <Text style={[styles.secondary, { color: colors.textSecondary }]}>5 min</Text>
            <Text style={[styles.secondary, { color: colors.textSecondary }]}>3 h</Text>
          </View>
        </View>

        {(supportsKm || isSwim || isRow) && (
          <View style={[styles.metricCard, { backgroundColor: colors.card, gap: 10 }, getAppleSheetCardStyle(isDark, 16, theme)]}>
            {isSwim ? (
              <>
                <View style={styles.spreadRow}>
                  <Text style={[styles.secondary, { color: colors.textSecondary, fontWeight: '700', flex: 1 }]} numberOfLines={1}>
                    Piscina & Distancia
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
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Largos</Text>
                    <TextInput
                      keyboardType="number-pad"
                      placeholder="Ej: 40"
                      placeholderTextColor={colors.textMuted}
                      value={swimLaps}
                      onChangeText={handleLapsChange}
                      style={[styles.smallInput, { color: colors.text, borderColor: colors.border }]}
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
                      style={[styles.smallInput, { color: colors.text, borderColor: colors.border }]}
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
                  style={[styles.smallInput, { color: colors.text, borderColor: colors.border }]}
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
                  style={[styles.smallInput, { color: colors.text, borderColor: colors.border }]}
                />
              </View>
            )}
          </View>
        )}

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
            {[2, 4, 6, 7, 8, 9, 10].map(val => (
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

        <View style={[styles.metricCard, styles.spreadRow, { backgroundColor: colors.card }, getAppleSheetCardStyle(isDark, 16, theme)]}>
          <View>
            <Text style={[styles.secondary, { color: colors.textSecondary }]}>Estimación</Text>
            <Text style={[styles.metricValue, { color: colors.text }]}>
              {estimateCardioCalories(activity.mets, weight, minutes * 60)} kcal
            </Text>
          </View>
          <Flame size={26} color={activity.color} />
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
    </SwipeableBottomSheet>
  );
}

export function QuickCardioContent({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const colors = useAppColors();
  const { width } = useWindowDimensions();
  const { showToast } = useToast();
  const theme = useAppStore(state => state.theme);
  const user = useAppStore(state => state.userProfile);
  const bodyWeightLog = useAppStore(state => state.bodyWeightLog);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const isIOS = Platform.OS === 'ios';
  const useGlass = shouldUseContentGlass(theme);
  const weight = getCardioWeight(bodyWeightLog, user?.weight);
  const [query, setQuery] = useState('');
  const [intensity, setIntensity] = useState('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selected, setSelected] = useState<CardioActivity | null>(null);
  const [savedActivityId, setSavedActivityId] = useState<string>();
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const disablePrevention = usePreventRemove(!embedded && saving);

  useFocusEffect(useCallback(() => {
    setSavedActivityId(loadCardioSession(user?.id)?.activityId);
  }, [user?.id]));

  const savedActivity = getCardioActivity(savedActivityId);
  const normalizedQuery = query.trim().toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const filtered = CARDIO_ACTIVITIES.filter(activity =>
    (intensity === 'all' || activity.intensity === intensity) &&
    activity.name.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(normalizedQuery));

  const goBack = () => {
    if (embedded) {
      router.replace('/(tabs)/cardio-dashboard' as any);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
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
      disablePrevention();
      goBack();
    } catch {
      showToast('Error al guardar la sesión.', 'error');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const cardSurface = [
    styles.surface,
    { borderColor: colors.border, backgroundColor: colors.card },
    getAppleCardSurfaceStyle(theme, 24),
  ];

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
        {filtered.length === 0 ? (
          <View style={[...cardSurface, styles.empty]}>
            <Search size={26} color={colors.textSecondary} />
            <Text style={[styles.sheetTitle, { color: colors.text }]}>No se encontraron actividades</Text>
            <Text style={[styles.secondary, { color: colors.textSecondary }]}>Prueba otro nombre o intensidad.</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {filtered.map(activity => {
              const Icon = activity.icon;
              return (
                <TouchableOpacity
                  key={activity.id}
                  accessibilityRole="button"
                  activeOpacity={0.75}
                  disabled={saving}
                  onPress={() => setSelected(activity)}
                  style={[...cardSurface, styles.card, { width: width >= 620 ? '48.8%' : '100%' }]}
                >
                  {useGlass && (
                    <GlassView
                      pointerEvents="none"
                      glassEffectStyle="regular"
                      colorScheme={isDark ? 'dark' : 'light'}
                      style={[StyleSheet.absoluteFill, { borderRadius: isIOS ? 20 : 24 }]}
                    />
                  )}
                  <View style={[styles.activityIcon, { backgroundColor: activity.color + '24' }]}>
                    <Icon size={23} color={activity.color} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>{activity.name}</Text>
                    <Text style={[styles.secondary, { color: colors.textSecondary }]}>{activity.description}</Text>
                    <View style={styles.cardMeta}>
                      <Text style={[styles.secondary, { color: colors.textSecondary }]}>{activity.intensity} · {activity.mets} METs</Text>
                      {activity.hasGPS && <MapPin size={14} color={colors.tint} accessibilityLabel="GPS" />}
                    </View>
                  </View>
                  <ChevronRight size={17} color={colors.textSecondary} />
                </TouchableOpacity>
              );
            })}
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
          key={selected.id}
          activity={selected}
          weight={weight}
          saving={saving}
          onClose={() => setSelected(null)}
          onSave={(minutes, extras) => void save(selected, minutes, extras)}
          onStartGPS={() => openGPS(selected)}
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
});
