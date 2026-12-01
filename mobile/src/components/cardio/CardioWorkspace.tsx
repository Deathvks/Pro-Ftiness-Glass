import React, { useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
  Play,
  Route,
  Timer,
  TrendingUp,
} from 'lucide-react-native';
import AnimatedScreen from '@/components/AnimatedScreen';
import GlobalHeader from '@/components/GlobalHeader';
import { CardioMap } from '@/components/CardioMap';
import { GlassButton, LiquidCloseButton } from '@/components/ui/GlassButton';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import {
  getAppleCardSurfaceStyle,
  getUnselectedControlColors,
  shouldUseContentGlass,
} from '@/constants/theme';
import { useAppColors } from '@/hooks/useAppColors';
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
  if (id === 'walking') return <Navigation size={size} color={color} />;
  return <Activity size={size} color={color} />;
}

export function CardioWorkspace({ mode = 'dashboard' }: { mode?: 'dashboard' | 'routes' }) {
  const router = useRouter();
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme);
  const userProfile = useAppStore(state => state.userProfile);
  const workoutLog = useAppStore(state => state.workoutLog || []);
  const { cardioDiscipline, setCardioDiscipline } = useAppMode(userProfile);

  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const isIOS = Platform.OS === 'ios';
  const useGlass = shouldUseContentGlass(theme);
  const controlColors = getUnselectedControlColors(theme);
  const primaryText = getContrastTextColor(colors.tint);

  const [chartMode, setChartMode] = useState<'daily' | 'weekly'>('daily');
  const [routesFilter, setRoutesFilter] = useState<'all' | 'gps'>('all');
  const [selectedRoute, setSelectedRoute] = useState<NormalizedCardioSession | null>(null);

  const analytics = useMemo(
    () => buildCardioAnalytics(workoutLog, cardioDiscipline),
    [workoutLog, cardioDiscipline]
  );

  const chartSeries = chartMode === 'weekly' ? analytics.weeklySeries : analytics.dailySeries;
  const maxChartKm = Math.max(1, ...chartSeries.map(b => b.km));
  const visibleRoutes = useMemo(() => {
    if (routesFilter === 'gps') return analytics.sessions.filter(s => s.hasGpsRoute || s.distanceMeters > 0);
    return analytics.sessions;
  }, [analytics.sessions, routesFilter]);

  const disciplineRows = (['running', 'cycling', 'walking', 'other'] as const)
    .map(key => ({ key, ...analytics.disciplineTotals[key] }))
    .filter(row => row.count > 0 || keyIsPrimary(row.key));
  const maxDisciplineMeters = Math.max(1, ...disciplineRows.map(r => r.meters));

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
        <GlassButton
          theme={theme}
          color={colors.tint}
          onPress={() => router.push('/(tabs)/cardio-start' as any)}
          style={styles.ctaButton}
        >
          <Play size={16} color={primaryText} fill={primaryText} />
          <Text style={[styles.ctaText, { color: primaryText }]}>Iniciar Cardio / Ruta GPS</Text>
        </GlassButton>

        {/* Chips de disciplina en una línea deslizable */}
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
                <Text style={[styles.chipText, { color: active ? primaryText : colors.textSecondary }]}>
                  {disc.shortLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {mode === 'dashboard' ? (
          <>
            {/* Hero Km */}
            <View style={cardStyle}>
              {useGlass && (
                <GlassView
                  glassEffectStyle="regular"
                  colorScheme={isDark ? 'dark' : 'light'}
                  style={[StyleSheet.absoluteFill, { borderRadius: 22 }]}
                />
              )}
              <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>
                DISTANCIA TOTAL · {activeDisciplineLabel.toUpperCase()}
              </Text>
              <View style={styles.heroKmRow}>
                <Text style={[styles.heroKmValue, { color: colors.text }]}>{analytics.totalKm.toFixed(1)}</Text>
                <Text style={[styles.heroKmUnit, { color: colors.tint }]}>km</Text>
              </View>
              <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                {analytics.totalSessions} {analytics.totalSessions === 1 ? 'sesión' : 'sesiones'} ·{' '}
                {analytics.gpsSessions.length} con distancia medida
              </Text>

              <View style={styles.twoColRow}>
                <View style={[styles.subMetricBox, { backgroundColor: controlColors.backgroundColor }]}>
                  <Text style={[styles.subMetricLabel, { color: colors.textSecondary }]}>Esta semana</Text>
                  <Text style={[styles.subMetricVal, { color: colors.text }]}>
                    {analytics.weekKm.toFixed(1)} <Text style={{ color: colors.tint }}>km</Text>
                  </Text>
                </View>
                <View style={[styles.subMetricBox, { backgroundColor: controlColors.backgroundColor }]}>
                  <Text style={[styles.subMetricLabel, { color: colors.textSecondary }]}>Este mes</Text>
                  <Text style={[styles.subMetricVal, { color: colors.text }]}>
                    {analytics.monthKm.toFixed(1)} <Text style={{ color: colors.tint }}>km</Text>
                  </Text>
                </View>
              </View>
            </View>

            {/* Grid Specs 2x2 */}
            <View style={styles.specsGrid}>
              <View style={[...cardStyle, styles.specTile]}>
                <View style={styles.specHeader}>
                  <Timer size={15} color={colors.tint} />
                  <Text style={[styles.specLabel, { color: colors.textSecondary }]}>Ritmo medio</Text>
                </View>
                <Text style={[styles.specValue, { color: colors.text }]}>{analytics.avgPaceLabel}</Text>
                <Text style={[styles.specHint, { color: colors.textMuted }]}>Salidas GPS</Text>
              </View>

              <View style={[...cardStyle, styles.specTile]}>
                <View style={styles.specHeader}>
                  <Gauge size={15} color="#06b6d4" />
                  <Text style={[styles.specLabel, { color: colors.textSecondary }]}>Vel. media</Text>
                </View>
                <Text style={[styles.specValue, { color: colors.text }]}>{analytics.avgSpeedLabel}</Text>
                <Text style={[styles.specHint, { color: colors.textMuted }]}>
                  Máx: {analytics.fastestSpeedSession ? formatSpeedKmh(analytics.fastestSpeedSession.avgSpeedKmh) : '—'}
                </Text>
              </View>

              <View style={[...cardStyle, styles.specTile]}>
                <View style={styles.specHeader}>
                  <Clock size={15} color="#8b5cf6" />
                  <Text style={[styles.specLabel, { color: colors.textSecondary }]}>Tiempo</Text>
                </View>
                <Text style={[styles.specValue, { color: colors.text }]}>
                  {formatDurationShort(analytics.totalDurationSeconds)}
                </Text>
                <Text style={[styles.specHint, { color: colors.textMuted }]}>Acumulado</Text>
              </View>

              <View style={[...cardStyle, styles.specTile]}>
                <View style={styles.specHeader}>
                  <Flame size={15} color="#f97316" />
                  <Text style={[styles.specLabel, { color: colors.textSecondary }]}>Calorías</Text>
                </View>
                <Text style={[styles.specValue, { color: colors.text }]}>
                  {analytics.totalCalories.toLocaleString('es-ES')} kcal
                </Text>
                <Text style={[styles.specHint, { color: colors.textMuted }]}>
                  Mejor día: {analytics.bestDayKm.toFixed(1)} km
                </Text>
              </View>
            </View>

            {/* Arranque GPS rápido */}
            <View style={cardStyle}>
              <View style={styles.sectionTitleRow}>
                <MapPin size={17} color={colors.tint} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Salida rápida GPS</Text>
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
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.quickGpsTitle, { color: colors.text }]} numberOfLines={1}>
                          {opt.label}
                        </Text>
                        <Text style={[styles.specHint, { color: colors.textSecondary }]}>Tracking GPS</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Gráfico km */}
            <View style={cardStyle}>
              <View style={styles.spreadRow}>
                <View style={[styles.sectionTitleRow, { flex: 1, minWidth: 0 }]}>
                  <TrendingUp size={17} color={colors.tint} />
                  <Text style={[styles.sectionTitle, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
                    Volumen (km)
                  </Text>
                </View>
                <View style={[styles.segmentWrap, { backgroundColor: controlColors.backgroundColor }]}>
                  <TouchableOpacity
                    onPress={() => setChartMode('daily')}
                    style={[styles.segmentBtn, chartMode === 'daily' && { backgroundColor: colors.tint }]}
                  >
                    <Text style={[styles.segmentText, { color: chartMode === 'daily' ? primaryText : colors.textSecondary }]}>
                      7 días
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setChartMode('weekly')}
                    style={[styles.segmentBtn, chartMode === 'weekly' && { backgroundColor: colors.tint }]}
                  >
                    <Text style={[styles.segmentText, { color: chartMode === 'weekly' ? primaryText : colors.textSecondary }]}>
                      6 sem
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.chartArea}>
                {chartSeries.map((bar, idx) => {
                  const pct = bar.km > 0 ? Math.max(12, Math.round((bar.km / maxChartKm) * 100)) : 5;
                  return (
                    <View key={`${bar.label}-${idx}`} style={styles.barCol}>
                      <Text style={[styles.barValue, { color: colors.textSecondary }]}>{bar.km}</Text>
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              height: `${pct}%`,
                              backgroundColor: bar.km > 0 ? colors.tint : controlColors.backgroundColor,
                            },
                          ]}
                        />
                      </View>
                      <Text style={[styles.barLabel, { color: colors.textSecondary }]}>{bar.label}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Récords y desglose por disciplina */}
            <View style={cardStyle}>
              <View style={styles.sectionTitleRow}>
                <Award size={17} color="#f59e0b" />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Récords & Disciplinas</Text>
              </View>
              <View style={styles.twoColRow}>
                <View style={[styles.subMetricBox, { backgroundColor: controlColors.backgroundColor }]}>
                  <Text style={[styles.subMetricLabel, { color: colors.textSecondary }]}>Ruta más larga</Text>
                  <Text style={[styles.subMetricVal, { color: colors.text }]}>
                    {analytics.longestSession ? analytics.longestSession.distanceLabel : '—'}
                  </Text>
                </View>
                <View style={[styles.subMetricBox, { backgroundColor: controlColors.backgroundColor }]}>
                  <Text style={[styles.subMetricLabel, { color: colors.textSecondary }]}>Mejor ritmo</Text>
                  <Text style={[styles.subMetricVal, { color: colors.text }]}>
                    {analytics.fastestPaceSession ? analytics.fastestPaceSession.paceLabel : '—'}
                  </Text>
                </View>
              </View>

              <View style={{ gap: 10, marginTop: 12 }}>
                {disciplineRows.map(row => {
                  const pct = Math.round((row.meters / maxDisciplineMeters) * 100);
                  return (
                    <View key={row.key}>
                      <View style={styles.spreadRow}>
                        <Text style={[styles.disciplineName, { color: colors.text }]}>{row.label}</Text>
                        <Text style={[styles.specHint, { color: colors.textSecondary }]}>
                          {(row.meters / 1000).toFixed(1)} km · {row.count} ses.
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
          </>
        ) : (
          /* Rutas e Historial */
          <>
            <View style={styles.chipsRow}>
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
                    <Text style={[styles.chipText, { color: active ? primaryText : colors.textSecondary }]}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {visibleRoutes.length === 0 ? (
              <View style={[...cardStyle, { alignItems: 'center', paddingVertical: 32 }]}>
                <Route size={34} color={colors.textMuted} />
                <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 10 }]}>
                  Aún no hay salidas registradas
                </Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary, textAlign: 'center', marginTop: 4 }]}>
                  Inicia una ruta GPS o sesión rápida para ver tus kilómetros y recorridos aquí.
                </Text>
              </View>
            ) : (
              visibleRoutes.map(session => (
                <View key={session.id} style={cardStyle}>
                  <View style={styles.spreadRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.sectionTitle, { color: colors.text }]}>{session.name}</Text>
                      <View style={styles.inlineRow}>
                        <Calendar size={12} color={colors.textSecondary} />
                        <Text style={[styles.specHint, { color: colors.textSecondary }]}>
                          {session.date.toLocaleDateString('es-ES', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.distancePill, { backgroundColor: colors.tint + '20' }]}>
                      <Text style={[styles.distancePillText, { color: colors.tint }]}>
                        {session.distanceMeters > 0
                          ? session.distanceLabel
                          : formatDurationShort(session.durationSeconds)}
                      </Text>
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

                  <View style={[styles.routeStatsRow, { backgroundColor: controlColors.backgroundColor }]}>
                    <View style={styles.routeStatCell}>
                      <Text style={[styles.specHint, { color: colors.textSecondary }]}>Duración</Text>
                      <Text style={[styles.routeStatVal, { color: colors.text }]}>
                        {formatDurationShort(session.durationSeconds)}
                      </Text>
                    </View>
                    <View style={styles.routeStatCell}>
                      <Text style={[styles.specHint, { color: colors.textSecondary }]}>Ritmo / Vel.</Text>
                      <Text style={[styles.routeStatVal, { color: colors.text }]}>
                        {session.discipline === 'cycling' && session.avgSpeedKmh > 0
                          ? formatSpeedKmh(session.avgSpeedKmh)
                          : session.paceLabel}
                      </Text>
                    </View>
                    <View style={styles.routeStatCell}>
                      <Text style={[styles.specHint, { color: colors.textSecondary }]}>Calorías</Text>
                      <Text style={[styles.routeStatVal, { color: colors.text }]}>{session.calories} kcal</Text>
                    </View>
                  </View>
                </View>
              ))
            )}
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
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{selectedRoute.name}</Text>
              <Text style={[styles.specHint, { color: colors.textSecondary }]}>
                {selectedRoute.distanceLabel} · {selectedRoute.paceLabel} ·{' '}
                {formatSpeedKmh(selectedRoute.avgSpeedKmh)}
              </Text>
            </View>
            <LiquidCloseButton
              onPress={() => setSelectedRoute(null)}
              accessibilityLabel="Cerrar mapa"
              hitSlop={8}
              iconSize={20}
              iconColor={colors.textSecondary}
              style={{ width: 36, height: 36 }}
            />
          </View>
          <View style={{ flex: 1, marginTop: 12, borderRadius: 20, overflow: 'hidden' }}>
            <CardioMap path={selectedRoute.path} color={colors.tint} dark={isDark} />
          </View>
        </SwipeableBottomSheet>
      )}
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
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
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
});
