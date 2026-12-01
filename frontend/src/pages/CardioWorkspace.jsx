/* frontend/src/pages/CardioWorkspace.jsx */
import React, { useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { MapContainer, Polyline, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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
  X,
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import ModalPortal from '../components/ModalPortal';
import useAppStore from '../store/useAppStore';
import { CARDIO_DISCIPLINES, useAppMode } from '../utils/appMode';
import {
  buildCardioAnalytics,
  formatDurationShort,
  formatSpeedKmh,
} from '../utils/cardioAnalytics';

const TILE_URL = 'https://mt{s}.google.com/vt/lyrs=m&hl=es&x={x}&y={y}&z={z}';

function RouteMapPreview({ path, height = 180 }) {
  const bounds = useMemo(() => {
    if (!Array.isArray(path) || path.length < 2) return null;
    try {
      return L.latLngBounds(path);
    } catch {
      return null;
    }
  }, [path]);

  if (!bounds) return null;

  return (
    <div
      className="w-full rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 relative"
      style={{ height }}
    >
      <MapContainer
        bounds={bounds}
        boundsOptions={{ padding: [20, 20] }}
        zoomControl={false}
        scrollWheelZoom={false}
        dragging={false}
        doubleClickZoom={false}
        attributionControl={false}
        className="w-full h-full z-0"
      >
        <TileLayer url={TILE_URL} subdomains={['0', '1', '2', '3']} maxZoom={20} />
        <Polyline
          positions={path}
          pathOptions={{ color: '#22c55e', weight: 4.5, opacity: 0.9 }}
        />
      </MapContainer>
    </div>
  );
}

function DisciplineIcon({ id, className = 'w-4 h-4' }) {
  if (id === 'running') return <Footprints className={className} />;
  if (id === 'cycling') return <Bike className={className} />;
  if (id === 'walking') return <Navigation className={className} />;
  return <Activity className={className} />;
}

export default function CardioWorkspace({ mode = 'dashboard', setView }) {
  const userProfile = useAppStore((state) => state.userProfile);
  const workoutLog = useAppStore((state) => state.workoutLog || []);
  const { cardioDiscipline, setCardioDiscipline } = useAppMode(userProfile);

  const [chartMode, setChartMode] = useState('daily'); // 'daily' | 'weekly'
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [routesFilter, setRoutesFilter] = useState('all'); // 'all' | 'gps'

  const analytics = useMemo(
    () => buildCardioAnalytics(workoutLog, cardioDiscipline),
    [workoutLog, cardioDiscipline]
  );

  const chartSeries = chartMode === 'weekly' ? analytics.weeklySeries : analytics.dailySeries;
  const maxChartKm = Math.max(1, ...chartSeries.map((d) => d.km));

  const visibleRoutes = useMemo(() => {
    if (routesFilter === 'gps') return analytics.sessions.filter((s) => s.hasGpsRoute || s.distanceMeters > 0);
    return analytics.sessions;
  }, [analytics.sessions, routesFilter]);

  const startGpsActivity = (activityId) => {
    setView?.('active-cardio', { activityId });
  };

  const quickLaunchOptions = [
    { id: 'running', label: 'Correr GPS', icon: Footprints, color: 'text-orange-500 bg-orange-500/15' },
    { id: 'cycling', label: 'Ciclismo GPS', icon: Bike, color: 'text-cyan-500 bg-cyan-500/15' },
    { id: 'jogging', label: 'Trotar GPS', icon: Activity, color: 'text-blue-500 bg-blue-500/15' },
    { id: 'walking', label: 'Caminata GPS', icon: Navigation, color: 'text-emerald-500 bg-emerald-500/15' },
  ];

  const disciplineRows = ['running', 'cycling', 'walking', 'other']
    .map((key) => ({ key, ...analytics.disciplineTotals[key] }))
    .filter((row) => row.count > 0 || ['running', 'cycling'].includes(row.key));
  const maxDisciplineMeters = Math.max(1, ...disciplineRows.map((d) => d.meters));

  return (
    <div className="w-full max-w-5xl mx-auto px-4 pb-28 md:p-8 md:pb-10 space-y-6 animate-[fade-in_0.35s_ease-out]">
      <Helmet>
        <title>
          {mode === 'routes' ? 'Rutas GPS y Salidas' : 'Resumen Cardio & Specs'} - Pro Fitness Glass
        </title>
      </Helmet>

      {/* Cabecera */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 md:pt-0">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-accent/15 text-accent mb-2">
            <Gauge className="w-3.5 h-3.5" />
            Modo Runner / Ciclista
          </span>
          <h1 className="text-xl min-[380px]:text-2xl md:text-4xl font-extrabold text-text-primary tracking-tight leading-tight">
            {mode === 'routes' ? 'Rutas GPS y Sesiones' : 'Km, Ritmo & Specs'}
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            {mode === 'routes'
              ? 'Explora tus recorridos guardados, velocidades, ritmos y calorías por salida.'
              : 'Visualiza tus kilómetros acumulados, ritmo medio, velocidad y marcas personales.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setView?.('quickCardio')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-accent text-accent-contrast font-bold text-sm shadow-lg shadow-accent/20 hover:scale-[1.02] active:scale-95 transition-all shrink-0"
        >
          <Play className="w-4 h-4 fill-current" />
          Iniciar Cardio / GPS
        </button>
      </div>

      {/* Filtro de disciplina */}
      <div className="flex items-center gap-2 overflow-x-auto overflow-y-hidden hide-scrollbar py-2 px-1 -mx-1 touch-pan-x">
        {CARDIO_DISCIPLINES.map((disc) => {
          const active = cardioDiscipline === disc.id;
          return (
            <button
              key={disc.id}
              type="button"
              onClick={() => setCardioDiscipline(disc.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-colors shrink-0 ${
                active
                  ? 'bg-accent text-accent-contrast shadow-sm shadow-accent/20'
                  : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary'
              }`}
            >
              <DisciplineIcon id={disc.id} className="w-4 h-4" />
              <span>{disc.label}</span>
            </button>
          );
        })}
      </div>

      {mode === 'dashboard' ? (
        <>
          {/* Tarjeta principal de Kilómetros */}
          <GlassCard className="p-5 sm:p-6 rounded-3xl">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                  Distancia acumulada ({CARDIO_DISCIPLINES.find((d) => d.id === cardioDiscipline)?.label})
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-4xl sm:text-5xl font-black text-text-primary tracking-tight">
                    {analytics.totalKm.toFixed(1)}
                  </span>
                  <span className="text-lg font-extrabold text-accent">km</span>
                </div>
                <p className="text-xs text-text-secondary mt-1.5">
                  {analytics.totalSessions} {analytics.totalSessions === 1 ? 'sesión registrada' : 'sesiones registradas'} ·{' '}
                  {analytics.gpsSessions.length} con distancia medida
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:min-w-[240px]">
                <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5">
                  <p className="text-[11px] font-bold text-text-secondary uppercase">Esta semana</p>
                  <p className="text-lg font-black text-text-primary mt-0.5">
                    {analytics.weekKm.toFixed(1)} <span className="text-xs text-accent">km</span>
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5">
                  <p className="text-[11px] font-bold text-text-secondary uppercase">Este mes</p>
                  <p className="text-lg font-black text-text-primary mt-0.5">
                    {analytics.monthKm.toFixed(1)} <span className="text-xs text-accent">km</span>
                  </p>
                </div>
              </div>
            </div>
          </GlassCard>

          {/* Grid de Specs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <GlassCard className="p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-text-secondary text-xs font-bold uppercase">
                <Timer className="w-4 h-4 text-accent" />
                Ritmo Medio
              </div>
              <p className="text-xl sm:text-2xl font-black text-text-primary mt-2">{analytics.avgPaceLabel}</p>
              <p className="text-[11px] text-text-muted mt-1">Salidas con distancia GPS</p>
            </GlassCard>

            <GlassCard className="p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-text-secondary text-xs font-bold uppercase">
                <Gauge className="w-4 h-4 text-cyan-500" />
                Velocidad Media
              </div>
              <p className="text-xl sm:text-2xl font-black text-text-primary mt-2">{analytics.avgSpeedLabel}</p>
              <p className="text-[11px] text-text-muted mt-1">
                Máx media: {analytics.fastestSpeedSession ? formatSpeedKmh(analytics.fastestSpeedSession.avgSpeedKmh) : '—'}
              </p>
            </GlassCard>

            <GlassCard className="p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-text-secondary text-xs font-bold uppercase">
                <Clock className="w-4 h-4 text-violet-500" />
                Tiempo Activo
              </div>
              <p className="text-xl sm:text-2xl font-black text-text-primary mt-2">
                {formatDurationShort(analytics.totalDurationSeconds)}
              </p>
              <p className="text-[11px] text-text-muted mt-1">Acumulado en la disciplina</p>
            </GlassCard>

            <GlassCard className="p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-text-secondary text-xs font-bold uppercase">
                <Flame className="w-4 h-4 text-orange-500" />
                Calorías Cardio
              </div>
              <p className="text-xl sm:text-2xl font-black text-text-primary mt-2">
                {analytics.totalCalories.toLocaleString('es-ES')} <span className="text-sm font-bold">kcal</span>
              </p>
              <p className="text-[11px] text-text-muted mt-1">Mejor día: {analytics.bestDayKm.toFixed(1)} km</p>
            </GlassCard>
          </div>

          {/* Arranque rápido GPS por deporte */}
          <GlassCard className="p-5 rounded-3xl">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm sm:text-lg font-extrabold text-text-primary flex items-center gap-2 min-w-0 truncate">
                <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-accent shrink-0" />
                <span className="truncate">Salida rápida con GPS</span>
              </h2>
              <button
                type="button"
                onClick={() => setView?.('quickCardio')}
                className="text-xs font-bold text-accent hover:underline shrink-0 whitespace-nowrap"
              >
                <span className="sm:hidden">Ver 18 →</span>
                <span className="hidden sm:inline">Ver las 18 actividades →</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {quickLaunchOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => startGpsActivity(opt.id)}
                  className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-all text-left flex items-center gap-3 active:scale-95"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${opt.color}`}>
                    <opt.icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-text-primary truncate">{opt.label}</p>
                    <p className="text-[10px] text-text-secondary">Tracking en vivo</p>
                  </div>
                </button>
              ))}
            </div>
          </GlassCard>

          {/* Gráfico Diario / Semanal + Desglose por Disciplina */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <GlassCard className="p-5 rounded-3xl">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-sm sm:text-lg font-extrabold text-text-primary flex items-center gap-2 min-w-0 truncate">
                  <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-accent shrink-0" />
                  <span className="truncate">Volumen (km)</span>
                </h2>
                <div className="flex bg-black/5 dark:bg-white/5 p-1 rounded-xl shrink-0">
                  <button
                    type="button"
                    onClick={() => setChartMode('daily')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                      chartMode === 'daily' ? 'bg-accent text-accent-contrast' : 'text-text-secondary'
                    }`}
                  >
                    7 días
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('weekly')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                      chartMode === 'weekly' ? 'bg-accent text-accent-contrast' : 'text-text-secondary'
                    }`}
                  >
                    6 sem
                  </button>
                </div>
              </div>

              <div className="h-44 flex items-end justify-between gap-2 pt-4 overflow-hidden">
                {chartSeries.map((bar, idx) => {
                  const pct = bar.km > 0 ? Math.min(100, Math.max(10, Math.round((bar.km / maxChartKm) * 100))) : 4;
                  return (
                    <div key={`${bar.label}-${idx}`} className="flex-1 min-w-0 flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[10px] font-bold text-text-secondary shrink-0">
                        {bar.km > 0 ? `${bar.km}` : '0'}
                      </span>
                      <div className="w-full max-w-[34px] flex-1 min-h-0 flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-300 ${
                            bar.km > 0 ? 'bg-accent' : 'bg-black/10 dark:bg-white/10'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-text-secondary shrink-0">{bar.label}</span>
                    </div>
                  );
                })}
              </div>
            </GlassCard>

            <GlassCard className="p-5 rounded-3xl">
              <h2 className="text-base sm:text-lg font-extrabold text-text-primary flex items-center gap-2 mb-4">
                <Award className="w-5 h-5 text-amber-500" />
                Récords & Disciplinas
              </h2>

              <div className="grid grid-cols-2 gap-2.5 mb-4">
                <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5">
                  <p className="text-[10px] font-bold uppercase text-text-secondary">Salida más larga</p>
                  <p className="text-base font-black text-text-primary mt-0.5">
                    {analytics.longestSession ? analytics.longestSession.distanceLabel : '—'}
                  </p>
                  <p className="text-[10px] text-text-muted truncate">
                    {analytics.longestSession?.name || 'Sin ruta GPS'}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5">
                  <p className="text-[10px] font-bold uppercase text-text-secondary">Mejor ritmo</p>
                  <p className="text-base font-black text-text-primary mt-0.5">
                    {analytics.fastestPaceSession ? analytics.fastestPaceSession.paceLabel : '—'}
                  </p>
                  <p className="text-[10px] text-text-muted truncate">
                    {analytics.fastestPaceSession?.name || 'Mín. 400 m'}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {disciplineRows.map((row) => {
                  const pct = Math.round((row.meters / maxDisciplineMeters) * 100);
                  return (
                    <div key={row.key}>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-text-primary">{row.label}</span>
                        <span className="text-text-secondary">
                          {(row.meters / 1000).toFixed(1)} km · {row.count} ses.
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          </div>
        </>
      ) : (
        /* Vista de Rutas e Historial Cardio */
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {[
                { id: 'all', label: `Todas (${analytics.sessions.length})` },
                { id: 'gps', label: `Con distancia (${analytics.gpsSessions.length})` },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setRoutesFilter(chip.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    routesFilter === chip.id
                      ? 'bg-accent text-accent-contrast'
                      : 'bg-black/5 dark:bg-white/5 text-text-secondary'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {visibleRoutes.length === 0 ? (
            <GlassCard className="p-8 rounded-3xl text-center">
              <Route className="w-10 h-10 text-text-muted mx-auto mb-3" />
              <h3 className="text-lg font-extrabold text-text-primary">Aún no hay salidas registradas</h3>
              <p className="text-sm text-text-secondary mt-1 mb-5">
                Inicia tu primera ruta GPS o registra una sesión rápida para ver tus kilómetros y ritmos aquí.
              </p>
              <button
                type="button"
                onClick={() => setView?.('quickCardio')}
                className="px-5 py-2.5 rounded-xl bg-accent text-accent-contrast font-bold text-sm"
              >
                Ir a Cardio Rápido
              </button>
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleRoutes.map((session) => (
                <GlassCard key={session.id} className="p-4 sm:p-5 rounded-3xl flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-extrabold text-text-primary">{session.name}</h3>
                      <p className="text-xs text-text-secondary flex items-center gap-1.5 mt-0.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {session.date.toLocaleDateString('es-ES', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-black">
                      {session.distanceMeters > 0 ? session.distanceLabel : formatDurationShort(session.durationSeconds)}
                    </span>
                  </div>

                  {session.hasGpsRoute && (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedRoute(session)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setSelectedRoute(session);
                      }}
                      className="cursor-pointer group relative"
                    >
                      <RouteMapPreview path={session.path} height={150} />
                      <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[10px] font-bold flex items-center gap-1">
                        <MapIcon className="w-3 h-3" />
                        Ampliar
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 text-center bg-black/5 dark:bg-white/5 rounded-2xl p-2.5">
                    <div>
                      <p className="text-[10px] font-bold text-text-secondary uppercase">Duración</p>
                      <p className="text-xs sm:text-sm font-black text-text-primary mt-0.5">
                        {formatDurationShort(session.durationSeconds)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-text-secondary uppercase">Ritmo / Vel.</p>
                      <p className="text-xs sm:text-sm font-black text-text-primary mt-0.5">
                        {session.discipline === 'cycling' && session.avgSpeedKmh > 0
                          ? formatSpeedKmh(session.avgSpeedKmh)
                          : session.paceLabel}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-text-secondary uppercase">Calorías</p>
                      <p className="text-xs sm:text-sm font-black text-text-primary mt-0.5">
                        {session.calories} kcal
                      </p>
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal de mapa ampliado */}
      {selectedRoute && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
            onClick={() => setSelectedRoute(null)}
          >
            <div
              className="bg-bg-primary rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl ring-1 ring-white/15 p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-text-primary">{selectedRoute.name}</h3>
                  <p className="text-xs text-text-secondary">
                    {selectedRoute.distanceLabel} · {selectedRoute.paceLabel} ·{' '}
                    {formatSpeedKmh(selectedRoute.avgSpeedKmh)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRoute(null)}
                  className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-primary"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <RouteMapPreview path={selectedRoute.path} height={360} />
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
