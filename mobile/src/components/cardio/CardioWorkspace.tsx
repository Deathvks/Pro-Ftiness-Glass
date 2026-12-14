import React, { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { GlassView } from 'expo-glass-effect';
import {
  Activity,
  Award,
  Bike,
  Calendar,
  Clock,
  Flame,
  Footprints,
  Gauge,
  Map as MapIcon,
  MapPin,
  Navigation,
  Pencil,
  Play,
  Route,
  Share2,
  Sparkles,
  Target,
  Timer,
  Trash2,
  TrendingUp,
  Waves,
} from 'lucide-react-native';
import AnimatedScreen from '@/components/AnimatedScreen';
import GlobalHeader from '@/components/GlobalHeader';
import { CardioMap } from '@/components/CardioMap';
import { CardioShareModal } from '@/components/cardio/CardioShareModal';
import { ConfirmBottomSheet } from '@/components/modals/ConfirmBottomSheet';
import { TourTarget } from '@/components/tutorials/TourTarget';
import { GlassButton, LiquidCloseButton } from '@/components/ui/GlassButton';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import {
  getAppleCardSurfaceStyle,
  getUnselectedControlColors,
  shouldUseContentGlass,
} from '@/constants/theme';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import useAppStore from '@/store/useAppStore';
import { CARDIO_DISCIPLINES, useAppMode, type CardioDisciplineId } from '@/utils/appMode';
import {
  buildCardioAnalytics,
  formatDurationShort,
  formatSpeedKmh,
  type NormalizedCardioSession,
} from '@/utils/cardioAnalytics';
import { getContrastTextColor } from '@/utils/routineHelpers';

function DisciplineIcon({ id, color, size = 15 }: { id: CardioDisciplineId; color: string; size?: number }) {
  if (id === 'running') return <Footprints size={size} color={color} />;
  if (id === 'cycling') return <Bike size={size} color={color} />;
  if (id === 'swimming') return <Waves size={size} color={color} />;
  if (id === 'mind') return <Sparkles size={size} color={color} />;
  if (id === 'hiit') return <Flame size={size} color={color} />;
  if (id === 'walking') return <Navigation size={size} color={color} />;
  return <Activity size={size} color={color} />;
}

function formatMetricByUnit(value: number, unit: 'km' | 'm' | 'min') {
  if (unit === 'm') return `${Math.round(value || 0).toLocaleString('es-ES')} m`;
  if (unit === 'min') return `${Math.round(value || 0)} min`;
  return `${Number(value || 0).toFixed(1)} km`;
}

function getGoalPresets(unit: 'km' | 'm' | 'min') {
  if (unit === 'm') return [1500, 3000, 5000, 8000];
  if (unit === 'min') return [60, 120, 180, 240];
  return [10, 20, 35, 50];
}

export function CardioWorkspace({ mode = 'dashboard' }: { mode?: 'dashboard' | 'routes' }) {
  const router = useRouter();
  const colors = useAppColors();
  const { showToast } = useToast();
  const theme = useAppStore(state => state.theme);
  const userProfile = useAppStore(state => state.userProfile);
  const workoutLog = useAppStore(state => state.workoutLog || []);
  const deleteWorkoutLog = useAppStore((state: any) => state.deleteWorkoutLog);
  const { cardioDiscipline, setCardioDiscipline, cardioGoals, setCardioGoal } = useAppMode(userProfile);

  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const isIOS = Platform.OS === 'ios';
  const useGlass = shouldUseContentGlass(theme);
  const controlColors = getUnselectedControlColors(theme);
  const primaryText = getContrastTextColor(colors.tint);

  const [chartMode, setChartMode] = useState<'daily' | 'weekly'>('daily');
  const [routesFilter, setRoutesFilter] = useState<'all' | 'gps'>('all');
  const [selectedRoute, setSelectedRoute] = useState<NormalizedCardioSession | null>(null);
  const [shareSession, setShareSession] = useState<NormalizedCardioSession | null>(null);
  const [sessionToDelete, setSessionToDelete] = useState<NormalizedCardioSession | null>(null);
  const [isDeletingSession, setIsDeletingSession] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');

  const handleConfirmDeleteSession = async () => {
    if (!sessionToDelete || isDeletingSession) return;
    const rawId = sessionToDelete.raw?.id ?? sessionToDelete.id;
    if (!rawId || typeof deleteWorkoutLog !== 'function') {
      showToast('No se pudo eliminar este registro.', 'error');
      setSessionToDelete(null);
      return;
    }
    setIsDeletingSession(true);
    try {
      const result = await deleteWorkoutLog(rawId);
      if (result?.success) {
        showToast(result.message || 'Registro eliminado.', 'success');
        if (selectedRoute && (selectedRoute.raw?.id ?? selectedRoute.id) === rawId) {
          setSelectedRoute(null);
        }
        setSessionToDelete(null);
      } else {
        showToast(result?.message || 'Error al eliminar el registro.', 'error');
      }
    } catch {
      showToast('Error al eliminar el registro.', 'error');
    } finally {
      setIsDeletingSession(false);
    }
  };

  const activeDiscipline =
    CARDIO_DISCIPLINES.find(d => d.id === cardioDiscipline) || CARDIO_DISCIPLINES[0];

  const analytics = useMemo(
    () => buildCardioAnalytics(workoutLog, cardioDiscipline),
    [workoutLog, cardioDiscipline]
  );

  const metricUnit = analytics.metricUnit;
  const chartSeries = chartMode === 'weekly' ? analytics.weeklySeries : analytics.dailySeries;
  const maxChartVal = Math.max(1, ...chartSeries.map(b => b.chartValue || 0));

  const weeklyTarget =
    Number(cardioGoals?.[cardioDiscipline] ?? activeDiscipline.defaultGoal) || activeDiscipline.defaultGoal;
  const goalPct =
    weeklyTarget > 0 ? Math.min(100, Math.round((analytics.weekMetricValue / weeklyTarget) * 100)) : 0;

  const openGoalEditor = () => {
    setGoalDraft(String(weeklyTarget));
    setGoalModalOpen(true);
  };

  const saveGoalDraft = () => {
    const num = Number(goalDraft.replace(',', '.'));
    if (Number.isFinite(num) && num > 0) {
      setCardioGoal(cardioDiscipline, num);
    }
    setGoalModalOpen(false);
  };

  const visibleRoutes = useMemo(() => {
    if (routesFilter === 'gps') return analytics.sessions.filter(s => s.hasGpsRoute || s.distanceMeters > 0);
    return analytics.sessions;
  }, [analytics.sessions, routesFilter]);

  const recentGpsRoutes = useMemo(
    () => analytics.gpsSessions.filter(s => s.hasGpsRoute && s.path.length >= 2),
    [analytics.gpsSessions]
  );

  const disciplineRows = (['running', 'cycling', 'swimming', 'mind', 'hiit', 'walking'] as const)
    .map(key => ({ key, ...analytics.disciplineTotals[key] }))
    .filter(row => row.count > 0 || keyIsPrimary(row.key));
  const maxDisciplineSeconds = Math.max(1, ...disciplineRows.map(r => r.seconds));

  const heroMainValue =
    metricUnit === 'm'
      ? Math.round(analytics.totalMeters).toLocaleString('es-ES')
      : metricUnit === 'min'
      ? String(analytics.totalDurationMinutes)
      : analytics.totalKm.toFixed(1);
  const heroWeekText =
    metricUnit === 'm'
      ? Math.round(analytics.weekMeters).toLocaleString('es-ES')
      : metricUnit === 'min'
      ? String(analytics.weekDurationMinutes)
      : analytics.weekKm.toFixed(1);
  const heroMonthText =
    metricUnit === 'm'
      ? Math.round(analytics.monthKm * 1000).toLocaleString('es-ES')
      : metricUnit === 'min'
      ? String(analytics.monthDurationMinutes)
      : analytics.monthKm.toFixed(1);

  const specTiles = useMemo(() => {
    if (cardioDiscipline === 'swimming') {
      return [
        {
          label: 'Ritmo /100m',
          value: analytics.avgSwimPaceLabel,
          hint: 'Media piscina',
          icon: Timer,
          iconColor: colors.tint,
        },
        {
          label: 'Largos',
          value: String(analytics.totalLaps),
          hint: `${Math.round(analytics.weekMeters).toLocaleString('es-ES')} m sem.`,
          icon: Waves,
          iconColor: '#06b6d4',
        },
        {
          label: 'Tiempo',
          value: formatDurationShort(analytics.totalDurationSeconds),
          hint: `${analytics.weekSessionCount} ses. sem.`,
          icon: Clock,
          iconColor: '#8b5cf6',
        },
        {
          label: 'Calorías',
          value: `${analytics.totalCalories.toLocaleString('es-ES')} kcal`,
          hint: `RPE: ${analytics.avgRpe ? analytics.avgRpe.toFixed(1) : '—'}`,
          icon: Flame,
          iconColor: '#f97316',
        },
      ];
    }

    if (cardioDiscipline === 'mind') {
      return [
        {
          label: 'Ses. semana',
          value: String(analytics.weekSessionCount),
          hint: `${analytics.totalSessions} totales`,
          icon: Sparkles,
          iconColor: colors.tint,
        },
        {
          label: 'Esfuerzo RPE',
          value: analytics.avgRpe ? `${analytics.avgRpe.toFixed(1)}/10` : '—',
          hint: 'Sensación media',
          icon: Gauge,
          iconColor: '#06b6d4',
        },
        {
          label: 'Tiempo',
          value: formatDurationShort(analytics.totalDurationSeconds),
          hint: `${analytics.weekDurationMinutes} min sem.`,
          icon: Clock,
          iconColor: '#8b5cf6',
        },
        {
          label: 'Mejor día',
          value: `${analytics.bestDayMinutes} min`,
          hint: `${analytics.totalCalories.toLocaleString('es-ES')} kcal`,
          icon: Flame,
          iconColor: '#f97316',
        },
      ];
    }

    if (cardioDiscipline === 'hiit') {
      const avgSessionMin =
        analytics.totalSessions > 0 ? Math.round(analytics.totalDurationMinutes / analytics.totalSessions) : 0;
      return [
        {
          label: 'Media sesión',
          value: `${avgSessionMin} min`,
          hint: `${analytics.weekSessionCount} esta sem.`,
          icon: Timer,
          iconColor: colors.tint,
        },
        {
          label: 'Esfuerzo RPE',
          value: analytics.avgRpe ? `${analytics.avgRpe.toFixed(1)}/10` : '—',
          hint: 'Intensidad media',
          icon: Gauge,
          iconColor: '#06b6d4',
        },
        {
          label: 'Tiempo',
          value: formatDurationShort(analytics.totalDurationSeconds),
          hint: `${analytics.monthDurationMinutes} min mes`,
          icon: Clock,
          iconColor: '#8b5cf6',
        },
        {
          label: 'Calorías',
          value: `${analytics.totalCalories.toLocaleString('es-ES')} kcal`,
          hint: `Mejor: ${analytics.bestDayMinutes} min`,
          icon: Flame,
          iconColor: '#f97316',
        },
      ];
    }

    if (cardioDiscipline === 'cycling') {
      return [
        {
          label: 'Vel. media',
          value: analytics.avgSpeedLabel,
          hint: `Máx: ${analytics.fastestSpeedSession ? formatSpeedKmh(analytics.fastestSpeedSession.avgSpeedKmh) : '—'}`,
          icon: Gauge,
          iconColor: '#06b6d4',
        },
        {
          label: 'Ritmo medio',
          value: analytics.avgPaceLabel,
          hint: 'Salidas GPS',
          icon: Timer,
          iconColor: colors.tint,
        },
        {
          label: 'Tiempo',
          value: formatDurationShort(analytics.totalDurationSeconds),
          hint: `${analytics.weekSessionCount} ses. sem.`,
          icon: Clock,
          iconColor: '#8b5cf6',
        },
        {
          label: 'Calorías',
          value: `${analytics.totalCalories.toLocaleString('es-ES')} kcal`,
          hint: `Mejor día: ${analytics.bestDayKm.toFixed(1)} km`,
          icon: Flame,
          iconColor: '#f97316',
        },
      ];
    }

    return [
      {
        label: 'Ritmo medio',
        value: analytics.avgPaceLabel,
        hint: 'Salidas GPS',
        icon: Timer,
        iconColor: colors.tint,
      },
      {
        label: 'Vel. media',
        value: analytics.avgSpeedLabel,
        hint: `Máx: ${analytics.fastestSpeedSession ? formatSpeedKmh(analytics.fastestSpeedSession.avgSpeedKmh) : '—'}`,
        icon: Gauge,
        iconColor: '#06b6d4',
      },
      {
        label: 'Tiempo',
        value: formatDurationShort(analytics.totalDurationSeconds),
        hint: `${analytics.weekSessionCount} ses. sem.`,
        icon: Clock,
        iconColor: '#8b5cf6',
      },
      {
        label: 'Calorías',
        value: `${analytics.totalCalories.toLocaleString('es-ES')} kcal`,
        hint: `Mejor día: ${analytics.bestDayKm.toFixed(1)} km`,
        icon: Flame,
        iconColor: '#f97316',
      },
    ];
  }, [analytics, cardioDiscipline, colors.tint]);

  const cardStyle = [
    styles.card,
    getAppleCardSurfaceStyle(theme, 22),
    !isIOS && { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
  ];

  const startGps = (activityId: string) => {
    router.push({ pathname: '/active-cardio', params: { activityId } });
  };

  const quickGpsOptions = [
    { id: 'running', label: 'Correr GPS', icon: Footprints, color: '#f97316' },
    { id: 'cycling', label: 'Ciclismo GPS', icon: Bike, color: '#06b6d4' },
    { id: 'jogging', label: 'Trotar GPS', icon: Activity, color: '#3b82f6' },
    { id: 'walking', label: 'Caminar GPS', icon: Navigation, color: '#22c55e' },
  ];

  const activeDisciplineLabel =
    CARDIO_DISCIPLINES.find(d => d.id === cardioDiscipline)?.label || 'Todo el cardio';

  return (
    <AnimatedScreen
      header={
        <GlobalHeader
          title={mode === 'routes' ? 'Rutas GPS' : 'Cardio & Specs'}
          hideRightButtons={false}
        />
      }
      paddingBottom={130}
    >
      <View style={styles.stack}>
        {/* CTA rápido GPS */}
        <TourTarget id="#tutorial-cardio-start">
        <GlassButton
          theme={theme}
          color={colors.tint}
          onPress={() => router.push('/(tabs)/cardio-start' as any)}
          style={styles.ctaButton}
        >
          <Play size={16} color={primaryText} fill={primaryText} />
          <Text style={[styles.ctaText, { color: primaryText }]} numberOfLines={1}>
            Iniciar Cardio / Ruta GPS
          </Text>
        </GlassButton>
        </TourTarget>

        {/* Chips de disciplina en una línea deslizable */}
        <TourTarget id="#tutorial-cardio-disciplines">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsRow}
        >
          {CARDIO_DISCIPLINES.map(disc => {
            const active = cardioDiscipline === disc.id;
            return (
              <TouchableOpacity
                key={disc.id}
                onPress={() => setCardioDiscipline(disc.id)}
                activeOpacity={0.75}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.tint : controlColors.backgroundColor,
                    borderColor: active ? colors.tint : colors.border,
                    borderWidth: isIOS ? 0 : 1,
                  },
                ]}
              >
                <DisciplineIcon id={disc.id} color={active ? primaryText : colors.textSecondary} size={14} />
                <Text
                  numberOfLines={1}
                  style={[styles.chipText, { color: active ? primaryText : colors.textSecondary }]}
                >
                  {disc.shortLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        </TourTarget>

        {mode === 'dashboard' ? (
          <>
            {/* Hero principal + Meta Semanal */}
            <TourTarget id="#tutorial-cardio-hero">
            <View style={cardStyle}>
              {useGlass && (
                <GlassView
                  glassEffectStyle="regular"
                  colorScheme={isDark ? 'dark' : 'light'}
                  style={[StyleSheet.absoluteFill, { borderRadius: 22 }]}
                />
              )}
              <Text style={[styles.eyebrow, { color: colors.textSecondary }]} numberOfLines={1}>
                {(metricUnit === 'min' ? 'TIEMPO DE PRÁCTICA' : 'DISTANCIA TOTAL')} ·{' '}
                {activeDisciplineLabel.toUpperCase()}
              </Text>
              <View style={styles.heroKmRow}>
                <Text style={[styles.heroKmValue, { color: colors.text }]} numberOfLines={1}>
                  {heroMainValue}
                </Text>
                <Text style={[styles.heroKmUnit, { color: colors.tint }]}>{metricUnit}</Text>
              </View>
              <Text style={[styles.mutedText, { color: colors.textSecondary }]} numberOfLines={1}>
                {analytics.totalSessions} {analytics.totalSessions === 1 ? 'sesión' : 'sesiones'} ·{' '}
                {metricUnit === 'm'
                  ? `${analytics.totalLaps} largos`
                  : metricUnit === 'min'
                  ? `RPE ${analytics.avgRpe ? analytics.avgRpe.toFixed(1) : '—'}`
                  : `${analytics.gpsSessions.length} con distancia medida`}
              </Text>

              <View style={styles.twoColRow}>
                <View style={[styles.subMetricBox, { backgroundColor: controlColors.backgroundColor }]}>
                  <Text style={[styles.subMetricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                    Esta semana
                  </Text>
                  <Text style={[styles.subMetricVal, { color: colors.text }]} numberOfLines={1}>
                    {heroWeekText} <Text style={{ color: colors.tint }}>{metricUnit}</Text>
                  </Text>
                </View>
                <View style={[styles.subMetricBox, { backgroundColor: controlColors.backgroundColor }]}>
                  <Text style={[styles.subMetricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                    Este mes
                  </Text>
                  <Text style={[styles.subMetricVal, { color: colors.text }]} numberOfLines={1}>
                    {heroMonthText} <Text style={{ color: colors.tint }}>{metricUnit}</Text>
                  </Text>
                </View>
              </View>

              {/* Meta semanal */}
              <View style={[styles.goalSection, { borderTopColor: colors.border }]}>
                <View style={styles.spreadRow}>
                  <View style={[styles.inlineRow, { marginTop: 0, flex: 1, minWidth: 0 }]}>
                    <Target size={14} color={colors.tint} />
                    <Text style={[styles.goalLabel, { color: colors.text }]} numberOfLines={1}>
                      Meta semanal
                    </Text>
                  </View>
                  <View style={styles.goalRightRow}>
                    <Text style={[styles.specHint, { color: colors.textSecondary }]} numberOfLines={1}>
                      {formatMetricByUnit(analytics.weekMetricValue, metricUnit)} /{' '}
                      {formatMetricByUnit(weeklyTarget, metricUnit)} ({goalPct}%)
                    </Text>
                    <TouchableOpacity
                      onPress={openGoalEditor}
                      activeOpacity={0.75}
                      style={[styles.editGoalBtn, { backgroundColor: controlColors.backgroundColor }]}
                    >
                      <Pencil size={11} color={colors.tint} />
                      <Text style={[styles.editGoalText, { color: colors.tint }]} numberOfLines={1}>
                        Editar
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: controlColors.backgroundColor, marginTop: 8 }]}>
                  <View style={[styles.progressFill, { width: `${goalPct}%`, backgroundColor: colors.tint }]} />
                </View>
              </View>
            </View>
            </TourTarget>

            {/* Grid Specs 2x2 adaptado por disciplina */}
            <TourTarget id="#tutorial-cardio-specs">
            <View style={styles.specsGrid}>
              {specTiles.map(tile => {
                const Icon = tile.icon;
                return (
                  <View key={tile.label} style={[...cardStyle, styles.specTile]}>
                    <View style={styles.specHeader}>
                      <Icon size={15} color={tile.iconColor} />
                      <Text style={[styles.specLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                        {tile.label}
                      </Text>
                    </View>
                    <Text style={[styles.specValue, { color: colors.text }]} numberOfLines={1}>
                      {tile.value}
                    </Text>
                    <Text style={[styles.specHint, { color: colors.textMuted }]} numberOfLines={1}>
                      {tile.hint}
                    </Text>
                  </View>
                );
              })}
            </View>
            </TourTarget>

            {/* Arranque GPS rápido */}
            <TourTarget id="#tutorial-cardio-quickgps">
            <View style={cardStyle}>
              <View style={styles.spreadRow}>
                <View style={[styles.sectionTitleRow, { flex: 1, minWidth: 0 }]}>
                  <MapPin size={17} color={colors.tint} />
                  <Text style={[styles.sectionTitle, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
                    Salida rápida GPS
                  </Text>
                </View>
                <TouchableOpacity onPress={() => router.push('/(tabs)/cardio-start' as any)}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: colors.tint }} numberOfLines={1}>
                    Ver todas →
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.specsGrid}>
                {quickGpsOptions.map(opt => {
                  const Icon = opt.icon;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      activeOpacity={0.75}
                      onPress={() => startGps(opt.id)}
                      style={[styles.quickGpsTile, { backgroundColor: controlColors.backgroundColor }]}
                    >
                      <View style={[styles.quickGpsIcon, { backgroundColor: opt.color + '22' }]}>
                        <Icon size={18} color={opt.color} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.quickGpsTitle, { color: colors.text }]} numberOfLines={1}>
                          {opt.label}
                        </Text>
                        <Text style={[styles.specHint, { color: colors.textSecondary }]} numberOfLines={1}>
                          Tracking GPS
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            </TourTarget>

            {/* Últimas rutas GPS con foto de mapa real */}
            <View style={cardStyle}>
              <View style={styles.spreadRow}>
                <View style={[styles.sectionTitleRow, { flex: 1, minWidth: 0 }]}>
                  <Route size={17} color={colors.tint} />
                  <Text style={[styles.sectionTitle, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
                    Últimas rutas GPS
                  </Text>
                </View>
                {recentGpsRoutes.length > 0 && (
                  <TouchableOpacity onPress={() => router.push('/(tabs)/cardio-routes' as any)}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: colors.tint }} numberOfLines={1}>
                      Ver todas ({recentGpsRoutes.length})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {recentGpsRoutes.length === 0 ? (
                <View style={[styles.emptyRouteBox, { backgroundColor: controlColors.backgroundColor }]}>
                  <Text style={[styles.quickGpsTitle, { color: colors.text, textAlign: 'center' }]}>
                    Aún no hay recorridos con mapa GPS
                  </Text>
                  <Text style={[styles.specHint, { color: colors.textSecondary, textAlign: 'center', marginTop: 2 }]}>
                    Graba una salida con GPS para ver aquí tu recorrido sobre el mapa real.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {(() => {
                    const latest = recentGpsRoutes[0];
                    const paceOrSpeed =
                      latest.discipline === 'cycling' && latest.avgSpeedKmh > 0
                        ? formatSpeedKmh(latest.avgSpeedKmh)
                        : latest.paceLabel;
                    return (
                      <TouchableOpacity
                        activeOpacity={0.86}
                        onPress={() => setSelectedRoute(latest)}
                        style={styles.featuredMapCard}
                      >
                        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                          <CardioMap path={latest.path} color={colors.tint} dark={isDark} />
                        </View>
                        <View style={styles.featuredMapTop}>
                          <View style={styles.featuredTagPill}>
                            <Text style={styles.featuredTagText} numberOfLines={1}>
                              ÚLTIMA RUTA · {latest.date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }).toUpperCase()}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TouchableOpacity
                              onPress={() => setShareSession(latest)}
                              style={styles.featuredIconBtn}
                              hitSlop={8}
                            >
                              <Share2 size={13} color="#ffffff" />
                            </TouchableOpacity>
                            {latest.raw?.id ? (
                              <TouchableOpacity
                                onPress={() => setSessionToDelete(latest)}
                                accessibilityLabel="Eliminar ruta"
                                style={[styles.featuredIconBtn, { backgroundColor: 'rgba(239, 68, 68, 0.85)' }]}
                                hitSlop={8}
                              >
                                <Trash2 size={13} color="#ffffff" />
                              </TouchableOpacity>
                            ) : null}
                            <View style={styles.featuredTagPill}>
                              <MapIcon size={11} color="#ffffff" />
                              <Text style={styles.featuredTagText}>Ampliar</Text>
                            </View>
                          </View>
                        </View>
                        <View style={styles.featuredMapBottom}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.featuredTitle} numberOfLines={1}>
                              {latest.name}
                            </Text>
                            <Text style={styles.featuredMeta} numberOfLines={1}>
                              {formatDurationShort(latest.durationSeconds)} · {paceOrSpeed} · {latest.calories} kcal
                            </Text>
                          </View>
                          <View style={[styles.featuredDistBadge, { backgroundColor: colors.tint }]}>
                            <Text style={[styles.featuredDistText, { color: primaryText }]} numberOfLines={1}>
                              {latest.distanceLabel}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })()}

                  {recentGpsRoutes.length > 1 && (
                    <View style={styles.miniRoutesRow}>
                      {recentGpsRoutes.slice(1, 3).map(session => {
                        const paceOrSpeed =
                          session.discipline === 'cycling' && session.avgSpeedKmh > 0
                            ? formatSpeedKmh(session.avgSpeedKmh)
                            : session.paceLabel;
                        return (
                          <TouchableOpacity
                            key={session.id}
                            activeOpacity={0.82}
                            onPress={() => setSelectedRoute(session)}
                            style={[styles.miniRouteCard, { backgroundColor: controlColors.backgroundColor }]}
                          >
                            <View pointerEvents="none" style={styles.miniRouteMapWrap}>
                              <CardioMap path={session.path} color={colors.tint} dark={isDark} />
                              <View style={styles.miniDistPill}>
                                <Text style={styles.miniDistText}>{session.distanceLabel}</Text>
                              </View>
                            </View>
                            <View style={styles.miniRouteInfo}>
                              <Text style={[styles.miniRouteTitle, { color: colors.text }]} numberOfLines={1}>
                                {session.name}
                              </Text>
                              <Text style={[styles.specHint, { color: colors.textSecondary }]} numberOfLines={1}>
                                {session.date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })} · {paceOrSpeed}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* Gráfico Volumen adaptado */}
            <TourTarget id="#tutorial-cardio-chart">
            <View style={cardStyle}>
              <View style={styles.spreadRow}>
                <View style={[styles.sectionTitleRow, { flex: 1, minWidth: 0 }]}>
                  <TrendingUp size={17} color={colors.tint} />
                  <Text style={[styles.sectionTitle, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
                    Volumen ({metricUnit})
                  </Text>
                </View>
                <View style={[styles.segmentWrap, { backgroundColor: controlColors.backgroundColor }]}>
                  <TouchableOpacity
                    onPress={() => setChartMode('daily')}
                    style={[styles.segmentBtn, chartMode === 'daily' && { backgroundColor: colors.tint }]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.segmentText, { color: chartMode === 'daily' ? primaryText : colors.textSecondary }]}
                    >
                      7 días
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setChartMode('weekly')}
                    style={[styles.segmentBtn, chartMode === 'weekly' && { backgroundColor: colors.tint }]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.segmentText, { color: chartMode === 'weekly' ? primaryText : colors.textSecondary }]}
                    >
                      6 sem
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.chartArea}>
                {chartSeries.map((bar, idx) => {
                  const val = bar.chartValue || 0;
                  const pct = val > 0 ? Math.min(100, Math.max(12, Math.round((val / maxChartVal) * 100))) : 5;
                  const displayVal = metricUnit === 'km' ? `${val}` : `${Math.round(val)}`;
                  return (
                    <View key={`${bar.label}-${idx}`} style={styles.barCol}>
                      <Text style={[styles.barValue, { color: colors.textSecondary }]} numberOfLines={1}>
                        {displayVal}
                      </Text>
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              height: `${pct}%`,
                              backgroundColor: val > 0 ? colors.tint : controlColors.backgroundColor,
                            },
                          ]}
                        />
                      </View>
                      <Text style={[styles.barLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                        {bar.label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Récords y desglose por disciplina */}
            <View style={cardStyle}>
              <View style={styles.sectionTitleRow}>
                <Award size={17} color="#f59e0b" />
                <Text style={[styles.sectionTitle, { color: colors.text }]} numberOfLines={1}>
                  Récords & Disciplinas
                </Text>
              </View>
              <View style={styles.twoColRow}>
                <View style={[styles.subMetricBox, { backgroundColor: controlColors.backgroundColor }]}>
                  <Text style={[styles.subMetricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                    {metricUnit === 'min' ? 'Más larga' : 'Ruta más larga'}
                  </Text>
                  <Text style={[styles.subMetricVal, { color: colors.text }]} numberOfLines={1}>
                    {metricUnit === 'min'
                      ? analytics.longestDurationSession
                        ? formatDurationShort(analytics.longestDurationSession.durationSeconds)
                        : '—'
                      : analytics.longestSession
                      ? analytics.longestSession.distanceLabel
                      : '—'}
                  </Text>
                </View>
                <View style={[styles.subMetricBox, { backgroundColor: controlColors.backgroundColor }]}>
                  <Text style={[styles.subMetricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                    {cardioDiscipline === 'swimming'
                      ? 'Mejor /100m'
                      : cardioDiscipline === 'cycling'
                      ? 'Vel. máx.'
                      : metricUnit === 'min'
                      ? 'RPE medio'
                      : 'Mejor ritmo'}
                  </Text>
                  <Text style={[styles.subMetricVal, { color: colors.text }]} numberOfLines={1}>
                    {cardioDiscipline === 'swimming'
                      ? analytics.avgSwimPaceLabel
                      : cardioDiscipline === 'cycling'
                      ? analytics.fastestSpeedSession
                        ? formatSpeedKmh(analytics.fastestSpeedSession.avgSpeedKmh)
                        : '—'
                      : metricUnit === 'min'
                      ? analytics.avgRpe
                        ? `${analytics.avgRpe.toFixed(1)}/10`
                        : '—'
                      : analytics.fastestPaceSession
                      ? analytics.fastestPaceSession.paceLabel
                      : '—'}
                  </Text>
                </View>
              </View>

              <View style={{ gap: 10, marginTop: 12 }}>
                {disciplineRows.map(row => {
                  const pct = Math.round((row.seconds / maxDisciplineSeconds) * 100);
                  const rowSummary =
                    row.unit === 'm'
                      ? `${Math.round(row.meters).toLocaleString('es-ES')} m`
                      : row.unit === 'min'
                      ? `${Math.round(row.seconds / 60)} min`
                      : `${(row.meters / 1000).toFixed(1)} km`;
                  return (
                    <View key={row.key}>
                      <View style={styles.spreadRow}>
                        <Text style={[styles.disciplineName, { color: colors.text }]} numberOfLines={1}>
                          {row.label}
                        </Text>
                        <Text style={[styles.specHint, { color: colors.textSecondary }]} numberOfLines={1}>
                          {rowSummary} · {row.count} ses.
                        </Text>
                      </View>
                      <View style={[styles.progressTrack, { backgroundColor: controlColors.backgroundColor }]}>
                        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: colors.tint }]} />
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
            </TourTarget>
          </>
        ) : (
          /* Rutas e Historial */
          <>
            <TourTarget id="#tutorial-cardio-routes-filter">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
              contentContainerStyle={styles.chipsRow}
            >
              {[
                { id: 'all' as const, label: `Todas (${analytics.sessions.length})` },
                { id: 'gps' as const, label: `Con distancia (${analytics.gpsSessions.length})` },
              ].map(chip => {
                const active = routesFilter === chip.id;
                return (
                  <TouchableOpacity
                    key={chip.id}
                    onPress={() => setRoutesFilter(chip.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.tint : controlColors.backgroundColor,
                        borderColor: active ? colors.tint : colors.border,
                        borderWidth: isIOS ? 0 : 1,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.chipText, { color: active ? primaryText : colors.textSecondary }]}
                    >
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            </TourTarget>

            <TourTarget id="#tutorial-cardio-routes-list" style={{ gap: 12 }}>
            {visibleRoutes.length === 0 ? (
              <View style={[...cardStyle, { alignItems: 'center', paddingVertical: 32 }]}>
                <Route size={34} color={colors.textMuted} />
                <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 10 }]}>
                  Aún no hay salidas registradas
                </Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary, textAlign: 'center', marginTop: 4 }]}>
                  Inicia una ruta GPS o sesión rápida para ver tus kilómetros, largos o práctica aquí.
                </Text>
              </View>
            ) : (
              visibleRoutes.map(session => (
                <View key={session.id} style={cardStyle}>
                  <View style={styles.spreadRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.sectionTitle, { color: colors.text }]} numberOfLines={1}>
                        {session.name}
                      </Text>
                      <View style={styles.inlineRow}>
                        <Calendar size={12} color={colors.textSecondary} />
                        <Text style={[styles.specHint, { color: colors.textSecondary, flex: 1 }]} numberOfLines={1}>
                          {session.date.toLocaleDateString('es-ES', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                          {session.laps > 0 ? ` · ${session.laps} largos` : ''}
                          {session.rpe > 0 ? ` · RPE ${session.rpe}/10` : ''}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.routeActionRight}>
                      <View style={[styles.distancePill, { backgroundColor: colors.tint + '20' }]}>
                        <Text style={[styles.distancePillText, { color: colors.tint }]} numberOfLines={1}>
                          {session.distanceMeters > 0
                            ? session.distanceLabel
                            : formatDurationShort(session.durationSeconds)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setShareSession(session)}
                        activeOpacity={0.75}
                        accessibilityLabel="Compartir tarjeta"
                        style={[styles.shareIconBtn, { backgroundColor: controlColors.backgroundColor }]}
                      >
                        <Share2 size={15} color={colors.tint} />
                      </TouchableOpacity>
                      {session.raw?.id ? (
                        <TouchableOpacity
                          onPress={() => setSessionToDelete(session)}
                          activeOpacity={0.75}
                          accessibilityLabel="Eliminar registro"
                          style={[styles.shareIconBtn, { backgroundColor: 'rgba(239, 68, 68, 0.14)' }]}
                        >
                          <Trash2 size={15} color="#ef4444" />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>

                  {session.hasGpsRoute && (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => setSelectedRoute(session)}
                      style={styles.mapPreviewBox}
                    >
                      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                        <CardioMap path={session.path} color={colors.tint} dark={isDark} />
                      </View>
                      <View style={styles.mapExpandBadge}>
                        <MapIcon size={12} color="#fff" />
                        <Text style={styles.mapExpandText}>Ver ruta completa</Text>
                      </View>
                    </TouchableOpacity>
                  )}

                  {!session.hasGpsRoute && ((session.summaryBadges?.length || 0) > 0 || session.userNote) ? (
                    <View style={{ gap: 6 }}>
                      {session.summaryBadges?.length > 0 ? (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                          {session.summaryBadges.map((badge, idx) => (
                            <View
                              key={`${session.id}-b-${idx}`}
                              style={{
                                paddingHorizontal: 9,
                                paddingVertical: 4,
                                borderRadius: 999,
                                backgroundColor: controlColors.backgroundColor,
                              }}
                            >
                              <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.textSecondary }} numberOfLines={1}>
                                {badge}
                              </Text>
                            </View>
                          ))}
                        </ScrollView>
                      ) : null}
                      {session.userNote ? (
                        <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textSecondary }} numberOfLines={1}>
                          “{session.userNote}”
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                  <View style={[styles.routeStatsRow, { backgroundColor: controlColors.backgroundColor }]}>
                    <View style={styles.routeStatCell}>
                      <Text style={[styles.specHint, { color: colors.textSecondary }]} numberOfLines={1}>
                        Duración
                      </Text>
                      <Text style={[styles.routeStatVal, { color: colors.text }]} numberOfLines={1}>
                        {formatDurationShort(session.durationSeconds)}
                      </Text>
                    </View>
                    <View style={styles.routeStatCell}>
                      <Text style={[styles.specHint, { color: colors.textSecondary }]} numberOfLines={1}>
                        {session.discipline === 'swimming'
                          ? 'Ritmo /100m'
                          : session.discipline === 'mind' || session.discipline === 'hiit'
                          ? session.boxingRounds > 0
                            ? 'Asaltos'
                            : session.intervalRounds > 0
                            ? 'Rondas'
                            : session.sessionFocus
                            ? 'Foco'
                            : session.rpe > 0
                            ? 'Esfuerzo'
                            : 'Modalidad'
                          : 'Ritmo / Vel.'}
                      </Text>
                      <Text style={[styles.routeStatVal, { color: colors.text }]} numberOfLines={1}>
                        {session.discipline === 'swimming'
                          ? session.swimPaceLabel
                          : session.discipline === 'mind' || session.discipline === 'hiit'
                          ? session.boxingRounds > 0
                            ? `${session.boxingRounds}×${session.boxingRoundMin || 3}m`
                            : session.intervalRounds > 0
                            ? `${session.intervalRounds}`
                            : session.sessionFocus
                            ? session.sessionFocus
                            : session.rpe > 0
                            ? `RPE ${session.rpe}/10`
                            : session.sessionContextLabel || '—'
                          : session.discipline === 'cycling' && session.avgSpeedKmh > 0
                          ? formatSpeedKmh(session.avgSpeedKmh)
                          : session.paceLabel}
                      </Text>
                    </View>
                    <View style={styles.routeStatCell}>
                      <Text style={[styles.specHint, { color: colors.textSecondary }]} numberOfLines={1}>
                        Calorías
                      </Text>
                      <Text style={[styles.routeStatVal, { color: colors.text }]} numberOfLines={1}>
                        {session.calories} kcal
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
            </TourTarget>
          </>
        )}
      </View>

      {selectedRoute && (
        <SwipeableBottomSheet
          visible
          onClose={() => setSelectedRoute(null)}
          height="78%"
          maxHeight="85%"
          isDark={isDark}
          backgroundColor={colors.card}
        >
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.sectionTitle, { color: colors.text }]} numberOfLines={1}>
                {selectedRoute.name}
              </Text>
              <Text style={[styles.specHint, { color: colors.textSecondary }]} numberOfLines={1}>
                {selectedRoute.distanceLabel} · {selectedRoute.paceLabel} ·{' '}
                {formatSpeedKmh(selectedRoute.avgSpeedKmh)}
              </Text>
            </View>
            <View style={styles.routeActionRight}>
              <TouchableOpacity
                onPress={() => {
                  const target = selectedRoute;
                  setSelectedRoute(null);
                  setShareSession(target);
                }}
                style={[styles.shareIconBtn, { backgroundColor: colors.tint + '22' }]}
              >
                <Share2 size={16} color={colors.tint} />
              </TouchableOpacity>
              {selectedRoute.raw?.id ? (
                <TouchableOpacity
                  onPress={() => setSessionToDelete(selectedRoute)}
                  accessibilityLabel="Eliminar registro"
                  style={[styles.shareIconBtn, { backgroundColor: 'rgba(239, 68, 68, 0.14)' }]}
                >
                  <Trash2 size={16} color="#ef4444" />
                </TouchableOpacity>
              ) : null}
              <LiquidCloseButton
                onPress={() => setSelectedRoute(null)}
                accessibilityLabel="Cerrar mapa"
                hitSlop={8}
                iconSize={20}
                iconColor={colors.textSecondary}
                style={{ width: 36, height: 36 }}
              />
            </View>
          </View>
          <View style={{ flex: 1, marginTop: 12, borderRadius: 20, overflow: 'hidden' }}>
            <CardioMap path={selectedRoute.path} color={colors.tint} dark={isDark} />
          </View>
        </SwipeableBottomSheet>
      )}

      {/* Modal editar meta semanal */}
      <Modal
        visible={goalModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGoalModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]} numberOfLines={1}>
              Meta semanal · {activeDisciplineLabel}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
              style={{ flexGrow: 0, marginTop: 10 }}
            >
              {getGoalPresets(metricUnit).map(preset => (
                <TouchableOpacity
                  key={preset}
                  onPress={() => {
                    setCardioGoal(cardioDiscipline, preset);
                    setGoalModalOpen(false);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        weeklyTarget === preset ? colors.tint : controlColors.backgroundColor,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: weeklyTarget === preset ? primaryText : colors.text },
                    ]}
                  >
                    {formatMetricByUnit(preset, metricUnit)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TextInput
              value={goalDraft}
              onChangeText={setGoalDraft}
              keyboardType="decimal-pad"
              placeholder={`Objetivo (${metricUnit})`}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.goalInput,
                {
                  color: colors.text,
                  backgroundColor: controlColors.backgroundColor,
                  borderColor: colors.border,
                },
              ]}
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                onPress={() => setGoalModalOpen(false)}
                style={[styles.modalBtn, { backgroundColor: controlColors.backgroundColor }]}
              >
                <Text style={[styles.chipText, { color: colors.textSecondary }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={saveGoalDraft}
                style={[styles.modalBtn, { backgroundColor: colors.tint }]}
              >
                <Text style={[styles.chipText, { color: primaryText }]}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <CardioShareModal session={shareSession} onClose={() => setShareSession(null)} />

      <ConfirmBottomSheet
        visible={Boolean(sessionToDelete)}
        title="Eliminar registro"
        message={
          sessionToDelete
            ? `¿Seguro que quieres eliminar "${sessionToDelete.name}"? Esta acción no se puede deshacer.`
            : ''
        }
        confirmText={isDeletingSession ? 'Eliminando...' : 'Eliminar'}
        cancelText="Cancelar"
        confirmVariant="danger"
        isLoading={isDeletingSession}
        onConfirm={handleConfirmDeleteSession}
        onCancel={() => {
          if (!isDeletingSession) setSessionToDelete(null);
        }}
      />
    </AnimatedScreen>
  );
}

function keyIsPrimary(key: string) {
  return key === 'running' || key === 'cycling';
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  card: { padding: 16, borderRadius: 22, gap: 8, overflow: 'hidden' },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 18,
  },
  ctaText: { fontSize: 15, fontWeight: '800' },
  chipsScroll: { flexGrow: 0 },
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chipText: { fontSize: 12.5, fontWeight: '700' },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  heroKmRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  heroKmValue: { fontSize: 40, fontWeight: '900', letterSpacing: -1 },
  heroKmUnit: { fontSize: 18, fontWeight: '800' },
  mutedText: { fontSize: 13 },
  twoColRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  subMetricBox: { flex: 1, padding: 12, borderRadius: 16, gap: 2 },
  subMetricLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  subMetricVal: { fontSize: 17, fontWeight: '900' },
  specsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  specTile: { flexBasis: '46%', minWidth: 140, flexGrow: 1, gap: 4 },
  specHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  specLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  specValue: { fontSize: 18, fontWeight: '900', marginTop: 2 },
  specHint: { fontSize: 11.5, fontWeight: '600' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  quickGpsTile: {
    flexBasis: '46%',
    minWidth: 140,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
  },
  quickGpsIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  quickGpsTitle: { fontSize: 13, fontWeight: '800' },
  spreadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  segmentWrap: { flexDirection: 'row', padding: 3, borderRadius: 12, gap: 2 },
  segmentBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  segmentText: { fontSize: 11.5, fontWeight: '800' },
  chartArea: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 148, paddingTop: 12, gap: 6 },
  barCol: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  barTrack: { flex: 1, width: '72%', maxWidth: 28, justifyContent: 'flex-end' },
  barFill: { width: '100%', borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  barValue: { fontSize: 10, fontWeight: '700' },
  barLabel: { fontSize: 11, fontWeight: '700' },
  disciplineName: { fontSize: 13, fontWeight: '700' },
  progressTrack: { height: 7, borderRadius: 999, overflow: 'hidden', marginTop: 4 },
  progressFill: { height: '100%', borderRadius: 999 },
  distancePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  distancePillText: { fontSize: 12, fontWeight: '900' },
  mapPreviewBox: { height: 148, borderRadius: 16, overflow: 'hidden', position: 'relative', marginTop: 4 },
  mapExpandBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.68)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  mapExpandText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  routeStatsRow: { flexDirection: 'row', borderRadius: 16, padding: 10, marginTop: 4 },
  routeStatCell: { flex: 1, alignItems: 'center', gap: 2 },
  routeStatVal: { fontSize: 13, fontWeight: '800' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  goalSection: { marginTop: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  goalLabel: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  goalRightRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  emptyRouteBox: { borderRadius: 16, padding: 16, alignItems: 'center', marginTop: 4 },
  featuredMapCard: {
    height: 196,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  featuredMapTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    gap: 8,
  },
  featuredTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.74)',
  },
  featuredTagText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  featuredIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.74)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredMapBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  featuredTitle: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  featuredMeta: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '600', marginTop: 1 },
  featuredDistBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, flexShrink: 0 },
  featuredDistText: { fontSize: 12, fontWeight: '900' },
  miniRoutesRow: { flexDirection: 'row', gap: 10 },
  miniRouteCard: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  miniRouteMapWrap: { height: 96, width: '100%', position: 'relative' },
  miniDistPill: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.74)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  miniDistText: { color: '#ffffff', fontSize: 10.5, fontWeight: '800' },
  miniRouteInfo: { padding: 10, gap: 2 },
  miniRouteTitle: { fontSize: 12.5, fontWeight: '800' },
  editGoalBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  editGoalText: { fontSize: 11, fontWeight: '800' },
  routeActionRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  shareIconBtn: { width: 32, height: 32, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { borderRadius: 24, borderWidth: 1, padding: 18, gap: 12 },
  goalInput: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16, fontWeight: '800' },
  modalBtnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center' },
});
