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
  X,
} from 'lucide-react';
import CardioShareModal from '../components/CardioShareModal';
import ConfirmationModal from '../components/ConfirmationModal';
import GlassCard from '../components/GlassCard';
import ModalPortal from '../components/ModalPortal';
import { useToast } from '../hooks/useToast';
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
  if (id === 'swimming') return <Waves className={className} />;
  if (id === 'mind') return <Sparkles className={className} />;
  if (id === 'hiit') return <Flame className={className} />;
  if (id === 'walking') return <Navigation className={className} />;
  return <Activity className={className} />;
}

function formatMetricByUnit(value, unit) {
  if (unit === 'm') return `${Math.round(value || 0).toLocaleString('es-ES')} m`;
  if (unit === 'min') return `${Math.round(value || 0)} min`;
  return `${Number(value || 0).toFixed(1)} km`;
}

function getGoalPresets(unit) {
  if (unit === 'm') return [1500, 3000, 5000, 8000];
  if (unit === 'min') return [60, 120, 180, 240];
  return [10, 20, 35, 50];
}

export default function CardioWorkspace({ mode = 'dashboard', setView }) {
  const { addToast } = useToast();
  const userProfile = useAppStore((state) => state.userProfile);
  const workoutLog = useAppStore((state) => state.workoutLog || []);
  const deleteWorkoutLog = useAppStore((state) => state.deleteWorkoutLog);
  const { cardioDiscipline, setCardioDiscipline, cardioGoals, setCardioGoal } = useAppMode(userProfile);

  const [chartMode, setChartMode] = useState('daily'); // 'daily' | 'weekly'
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [shareSession, setShareSession] = useState(null);
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [isDeletingSession, setIsDeletingSession] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');
  const [routesFilter, setRoutesFilter] = useState('all'); // 'all' | 'gps'

  const handleConfirmDeleteSession = async () => {
    if (!sessionToDelete || isDeletingSession) return;
    const rawId = sessionToDelete.raw?.id ?? sessionToDelete.id;
    if (!rawId) {
      addToast('No se encontró el identificador del registro.', 'error');
      setSessionToDelete(null);
      return;
    }
    setIsDeletingSession(true);
    try {
      const result = await deleteWorkoutLog(rawId);
      if (result?.success) {
        addToast(result.message || 'Registro eliminado.', 'success');
        if (selectedRoute && (selectedRoute.raw?.id ?? selectedRoute.id) === rawId) {
          setSelectedRoute(null);
        }
        setSessionToDelete(null);
      } else {
        addToast(result?.message || 'Error al eliminar el registro.', 'error');
      }
    } catch {
      addToast('Error al eliminar el registro.', 'error');
    } finally {
      setIsDeletingSession(false);
    }
  };

  const activeDiscipline =
    CARDIO_DISCIPLINES.find((d) => d.id === cardioDiscipline) || CARDIO_DISCIPLINES[0];

  const analytics = useMemo(
    () => buildCardioAnalytics(workoutLog, cardioDiscipline),
    [workoutLog, cardioDiscipline]
  );

  const chartSeries = chartMode === 'weekly' ? analytics.weeklySeries : analytics.dailySeries;
  const maxChartVal = Math.max(1, ...chartSeries.map((d) => d.chartValue || 0));

  const weeklyTarget =
    Number(cardioGoals?.[cardioDiscipline] ?? activeDiscipline.defaultGoal) || activeDiscipline.defaultGoal;
  const goalPct =
    weeklyTarget > 0 ? Math.min(100, Math.round((analytics.weekMetricValue / weeklyTarget) * 100)) : 0;

  const openGoalEditor = () => {
    setGoalDraft(String(weeklyTarget));
    setEditingGoal(true);
  };

  const saveGoalDraft = () => {
    const num = Number(String(goalDraft).replace(',', '.'));
    if (Number.isFinite(num) && num > 0) {
      setCardioGoal(cardioDiscipline, num);
    }
    setEditingGoal(false);
  };

  const visibleRoutes = useMemo(() => {
    if (routesFilter === 'gps') return analytics.sessions.filter((s) => s.hasGpsRoute || s.distanceMeters > 0);
    return analytics.sessions;
  }, [analytics.sessions, routesFilter]);

  const recentGpsRoutes = useMemo(
    () =>
      analytics.gpsSessions.filter(
        (s) => s.hasGpsRoute && Array.isArray(s.path) && s.path.length >= 2
      ),
    [analytics.gpsSessions]
  );

  const startGpsActivity = (activityId) => {
    setView?.('active-cardio', { activityId });
  };

  const quickLaunchOptions = [
    { id: 'running', label: 'Correr GPS', icon: Footprints, color: 'text-orange-500 bg-orange-500/15' },
    { id: 'cycling', label: 'Ciclismo GPS', icon: Bike, color: 'text-cyan-500 bg-cyan-500/15' },
    { id: 'jogging', label: 'Trotar GPS', icon: Activity, color: 'text-blue-500 bg-blue-500/15' },
    { id: 'walking', label: 'Caminata GPS', icon: Navigation, color: 'text-emerald-500 bg-emerald-500/15' },
  ];

  const disciplineRows = ['running', 'cycling', 'swimming', 'mind', 'hiit', 'walking']
    .map((key) => ({ key, ...analytics.disciplineTotals[key] }))
    .filter((row) => row.count > 0 || ['running', 'cycling'].includes(row.key));
  const maxDisciplineSeconds = Math.max(1, ...disciplineRows.map((d) => d.seconds));

  const metricUnit = analytics.metricUnit;
  const heroMainValue =
    metricUnit === 'm'
      ? Math.round(analytics.totalMeters).toLocaleString('es-ES')
      : metricUnit === 'min'
      ? String(analytics.totalDurationMinutes)
      : analytics.totalKm.toFixed(1);
  const heroWeekText =
    metricUnit === 'm'
      ? `${Math.round(analytics.weekMeters).toLocaleString('es-ES')}`
      : metricUnit === 'min'
      ? `${analytics.weekDurationMinutes}`
      : analytics.weekKm.toFixed(1);
  const heroMonthText =
    metricUnit === 'm'
      ? `${Math.round(analytics.monthKm * 1000).toLocaleString('es-ES')}`
      : metricUnit === 'min'
      ? `${analytics.monthDurationMinutes}`
      : analytics.monthKm.toFixed(1);

  const specTiles = useMemo(() => {
    if (cardioDiscipline === 'swimming') {
      return [
        {
          label: 'Ritmo /100m',
          value: analytics.avgSwimPaceLabel,
          hint: 'Media en piscina',
          icon: Timer,
          iconColor: 'text-accent',
        },
        {
          label: 'Largos totales',
          value: String(analytics.totalLaps),
          hint: `${Math.round(analytics.weekMeters).toLocaleString('es-ES')} m esta sem.`,
          icon: Waves,
          iconColor: 'text-cyan-500',
        },
        {
          label: 'Tiempo activo',
          value: formatDurationShort(analytics.totalDurationSeconds),
          hint: `${analytics.weekSessionCount} ses. esta semana`,
          icon: Clock,
          iconColor: 'text-violet-500',
        },
        {
          label: 'Calorías',
          value: `${analytics.totalCalories.toLocaleString('es-ES')} kcal`,
          hint: `RPE medio: ${analytics.avgRpe ? analytics.avgRpe.toFixed(1) : '—'}`,
          icon: Flame,
          iconColor: 'text-orange-500',
        },
      ];
    }

    if (cardioDiscipline === 'mind') {
      return [
        {
          label: 'Sesiones semana',
          value: String(analytics.weekSessionCount),
          hint: `${analytics.totalSessions} en total`,
          icon: Sparkles,
          iconColor: 'text-accent',
        },
        {
          label: 'Esfuerzo RPE',
          value: analytics.avgRpe ? `${analytics.avgRpe.toFixed(1)}/10` : '—',
          hint: 'Sensación percibida',
          icon: Gauge,
          iconColor: 'text-cyan-500',
        },
        {
          label: 'Tiempo activo',
          value: formatDurationShort(analytics.totalDurationSeconds),
          hint: `${analytics.weekDurationMinutes} min esta sem.`,
          icon: Clock,
          iconColor: 'text-violet-500',
        },
        {
          label: 'Mejor día',
          value: `${analytics.bestDayMinutes} min`,
          hint: `${analytics.totalCalories.toLocaleString('es-ES')} kcal totales`,
          icon: Flame,
          iconColor: 'text-orange-500',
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
          hint: `${analytics.weekSessionCount} esta semana`,
          icon: Timer,
          iconColor: 'text-accent',
        },
        {
          label: 'Esfuerzo RPE',
          value: analytics.avgRpe ? `${analytics.avgRpe.toFixed(1)}/10` : '—',
          hint: 'Intensidad media',
          icon: Gauge,
          iconColor: 'text-cyan-500',
        },
        {
          label: 'Tiempo activo',
          value: formatDurationShort(analytics.totalDurationSeconds),
          hint: `${analytics.monthDurationMinutes} min este mes`,
          icon: Clock,
          iconColor: 'text-violet-500',
        },
        {
          label: 'Calorías',
          value: `${analytics.totalCalories.toLocaleString('es-ES')} kcal`,
          hint: `Mejor día: ${analytics.bestDayMinutes} min`,
          icon: Flame,
          iconColor: 'text-orange-500',
        },
      ];
    }

    if (cardioDiscipline === 'cycling') {
      return [
        {
          label: 'Velocidad media',
          value: analytics.avgSpeedLabel,
          hint: `Máx: ${analytics.fastestSpeedSession ? formatSpeedKmh(analytics.fastestSpeedSession.avgSpeedKmh) : '—'}`,
          icon: Gauge,
          iconColor: 'text-cyan-500',
        },
        {
          label: 'Ritmo medio',
          value: analytics.avgPaceLabel,
          hint: 'Salidas con distancia',
          icon: Timer,
          iconColor: 'text-accent',
        },
        {
          label: 'Tiempo activo',
          value: formatDurationShort(analytics.totalDurationSeconds),
          hint: `${analytics.weekSessionCount} ses. esta semana`,
          icon: Clock,
          iconColor: 'text-violet-500',
        },
        {
          label: 'Calorías',
          value: `${analytics.totalCalories.toLocaleString('es-ES')} kcal`,
          hint: `Mejor día: ${analytics.bestDayKm.toFixed(1)} km`,
          icon: Flame,
          iconColor: 'text-orange-500',
        },
      ];
    }

    return [
      {
        label: 'Ritmo medio',
        value: analytics.avgPaceLabel,
        hint: 'Salidas con distancia',
        icon: Timer,
        iconColor: 'text-accent',
      },
      {
        label: 'Velocidad media',
        value: analytics.avgSpeedLabel,
        hint: `Máx: ${analytics.fastestSpeedSession ? formatSpeedKmh(analytics.fastestSpeedSession.avgSpeedKmh) : '—'}`,
        icon: Gauge,
        iconColor: 'text-cyan-500',
      },
      {
        label: 'Tiempo activo',
        value: formatDurationShort(analytics.totalDurationSeconds),
        hint: `${analytics.weekSessionCount} ses. esta semana`,
        icon: Clock,
        iconColor: 'text-violet-500',
      },
      {
        label: 'Calorías',
        value: `${analytics.totalCalories.toLocaleString('es-ES')} kcal`,
        hint: `Mejor día: ${analytics.bestDayKm.toFixed(1)} km`,
        icon: Flame,
        iconColor: 'text-orange-500',
      },
    ];
  }, [analytics, cardioDiscipline]);

  return (
    <div className="w-full max-w-5xl mx-auto px-4 pb-28 md:p-8 md:pb-10 space-y-6 animate-[fade-in_0.35s_ease-out]">
      <Helmet>
        <title>
          {mode === 'routes' ? 'Rutas GPS y Salidas' : 'Resumen Cardio & Specs'} - Pro Fitness Glass
        </title>
      </Helmet>

      {/* Cabecera */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 md:pt-0">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-accent/15 text-accent mb-2 whitespace-nowrap">
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span>Cardio, Rutas & Bienestar</span>
          </span>
          <h1 className="text-xl min-[380px]:text-2xl md:text-4xl font-extrabold text-text-primary tracking-tight leading-tight truncate">
            {mode === 'routes' ? 'Rutas GPS y Sesiones' : 'Km, Ritmo & Specs'}
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            {mode === 'routes'
              ? 'Explora tus recorridos, natación, sesiones mind y comparte tarjetas.'
              : 'Visualiza tu volumen, ritmo, velocidad, metas semanales y marcas personales.'}
          </p>
        </div>

        <button
          id="tutorial-cardio-start"
          type="button"
          onClick={() => setView?.('quickCardio')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-accent text-accent-contrast font-bold text-sm shadow-lg shadow-accent/20 hover:scale-[1.02] active:scale-95 transition-all shrink-0 whitespace-nowrap"
        >
          <Play className="w-4 h-4 fill-current shrink-0" />
          <span>Iniciar Cardio / GPS</span>
        </button>
      </div>

      {/* Filtro de disciplina en una línea deslizable */}
      <div id="tutorial-cardio-disciplines" className="flex items-center gap-2 overflow-x-auto overflow-y-hidden hide-scrollbar py-2 px-1 touch-pan-x">
        {CARDIO_DISCIPLINES.map((disc) => {
          const active = cardioDiscipline === disc.id;
          return (
            <button
              key={disc.id}
              type="button"
              onClick={() => {
                setCardioDiscipline(disc.id);
                setEditingGoal(false);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-colors shrink-0 ${
                active
                  ? 'bg-accent text-accent-contrast shadow-sm shadow-accent/20'
                  : 'border border-transparent bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary'
              }`}
            >
              <DisciplineIcon id={disc.id} className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">{disc.label}</span>
            </button>
          );
        })}
      </div>

      {mode === 'dashboard' ? (
        <>
          {/* Tarjeta principal + Meta semanal */}
          <GlassCard id="tutorial-cardio-hero" className="p-5 sm:p-6 rounded-3xl">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-text-secondary truncate">
                  {metricUnit === 'min' ? 'Tiempo de práctica' : 'Distancia acumulada'} ({activeDiscipline.label})
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-4xl sm:text-5xl font-black text-text-primary tracking-tight">
                    {heroMainValue}
                  </span>
                  <span className="text-lg font-extrabold text-accent">{metricUnit}</span>
                </div>
                <p className="text-xs text-text-secondary mt-1.5 truncate">
                  {analytics.totalSessions} {analytics.totalSessions === 1 ? 'sesión registrada' : 'sesiones registradas'} ·{' '}
                  {metricUnit === 'm'
                    ? `${analytics.totalLaps} largos totales`
                    : metricUnit === 'min'
                    ? `RPE medio ${analytics.avgRpe ? analytics.avgRpe.toFixed(1) : '—'}`
                    : `${analytics.gpsSessions.length} con distancia medida`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:min-w-[240px] shrink-0">
                <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5">
                  <p className="text-[11px] font-bold text-text-secondary uppercase truncate">Esta semana</p>
                  <p className="text-lg font-black text-text-primary mt-0.5 whitespace-nowrap">
                    {heroWeekText} <span className="text-xs text-accent">{metricUnit}</span>
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5">
                  <p className="text-[11px] font-bold text-text-secondary uppercase truncate">Este mes</p>
                  <p className="text-lg font-black text-text-primary mt-0.5 whitespace-nowrap">
                    {heroMonthText} <span className="text-xs text-accent">{metricUnit}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Meta Semanal Interactivo */}
            <div className="mt-5 pt-4 border-t border-black/10 dark:border-white/10">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Target className="w-4 h-4 text-accent shrink-0" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-text-primary truncate">
                    Meta semanal
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold text-text-secondary whitespace-nowrap">
                    {formatMetricByUnit(analytics.weekMetricValue, metricUnit)} /{' '}
                    {formatMetricByUnit(weeklyTarget, metricUnit)} ({goalPct}%)
                  </span>
                  <button
                    type="button"
                    onClick={() => (editingGoal ? setEditingGoal(false) : openGoalEditor())}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 text-[11px] font-bold text-accent hover:bg-accent/15 transition-colors whitespace-nowrap"
                  >
                    <Pencil className="w-3 h-3 shrink-0" />
                    <span>{editingGoal ? 'Cerrar' : 'Editar'}</span>
                  </button>
                </div>
              </div>

              <div className="h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-300"
                  style={{ width: `${goalPct}%` }}
                />
              </div>

              {editingGoal && (
                <div className="mt-3 p-3 rounded-2xl bg-black/5 dark:bg-white/5 space-y-2.5">
                  <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar py-0.5">
                    {getGoalPresets(metricUnit).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setGoalDraft(String(preset));
                          setCardioGoal(cardioDiscipline, preset);
                          setEditingGoal(false);
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                          Number(weeklyTarget) === preset
                            ? 'bg-accent text-accent-contrast'
                            : 'bg-white/70 dark:bg-white/10 text-text-primary'
                        }`}
                      >
                        {formatMetricByUnit(preset, metricUnit)}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      step={metricUnit === 'km' ? '0.5' : '1'}
                      value={goalDraft}
                      onChange={(e) => setGoalDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveGoalDraft();
                      }}
                      placeholder={`Objetivo (${metricUnit})`}
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-bg-primary/80 border border-black/10 dark:border-white/10 text-sm font-bold text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                    <button
                      type="button"
                      onClick={saveGoalDraft}
                      className="px-4 py-1.5 rounded-xl bg-accent text-accent-contrast text-xs font-extrabold whitespace-nowrap shrink-0"
                    >
                      Guardar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Grid de Specs */}
          <div id="tutorial-cardio-specs" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {specTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <GlassCard key={tile.label} className="p-4 rounded-2xl min-w-0">
                  <div className="flex items-center gap-1.5 text-text-secondary text-xs font-bold uppercase min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${tile.iconColor}`} />
                    <span className="truncate whitespace-nowrap">{tile.label}</span>
                  </div>
                  <p className="text-xl sm:text-2xl font-black text-text-primary mt-2 truncate">{tile.value}</p>
                  <p className="text-[11px] text-text-muted mt-1 truncate">{tile.hint}</p>
                </GlassCard>
              );
            })}
          </div>

          {/* Arranque rápido GPS por deporte */}
          <GlassCard id="tutorial-cardio-quickgps" className="p-5 rounded-3xl">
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
                <span className="sm:hidden">Ver 21 →</span>
                <span className="hidden sm:inline">Ver las 21 actividades →</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {quickLaunchOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => startGpsActivity(opt.id)}
                  className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-all text-left flex items-center gap-3 active:scale-95 min-w-0"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${opt.color}`}>
                    <opt.icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-text-primary truncate">{opt.label}</p>
                    <p className="text-[10px] text-text-secondary truncate">Tracking en vivo</p>
                  </div>
                </button>
              ))}
            </div>
          </GlassCard>

          {/* Últimas rutas GPS con foto de mapa real */}
          <GlassCard id="tutorial-cardio-recent-routes" className="p-5 rounded-3xl">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="text-sm sm:text-lg font-extrabold text-text-primary flex items-center gap-2 min-w-0 truncate">
                <Route className="w-4 h-4 sm:w-5 sm:h-5 text-accent shrink-0" />
                <span className="truncate">Últimas rutas GPS</span>
              </h2>
              {recentGpsRoutes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setView?.('cardioRoutes')}
                  className="text-xs font-bold text-accent hover:underline shrink-0 whitespace-nowrap"
                >
                  Ver todas ({recentGpsRoutes.length}) →
                </button>
              )}
            </div>

            {recentGpsRoutes.length === 0 ? (
              <div className="rounded-2xl bg-black/5 dark:bg-white/5 px-4 py-6 text-center space-y-2.5">
                <p className="text-xs sm:text-sm font-bold text-text-primary">
                  Aún no hay recorridos con mapa GPS en {activeDiscipline.label.toLowerCase()}
                </p>
                <p className="text-xs text-text-secondary">
                  Graba una salida con GPS para ver aquí tu recorrido sobre el mapa real.
                </p>
                <button
                  type="button"
                  onClick={() => setView?.('quickCardio')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-accent-contrast text-xs font-extrabold active:scale-95 transition-transform"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Iniciar ruta GPS</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {(() => {
                  const latest = recentGpsRoutes[0];
                  const paceOrSpeed =
                    latest.discipline === 'cycling' && latest.avgSpeedKmh > 0
                      ? formatSpeedKmh(latest.avgSpeedKmh)
                      : latest.paceLabel;
                  return (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedRoute(latest)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setSelectedRoute(latest);
                      }}
                      className="relative rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 cursor-pointer group"
                    >
                      <RouteMapPreview path={latest.path} height={215} />
                      <div className="absolute inset-x-0 top-0 p-3 flex items-center justify-between gap-2 z-[400] pointer-events-none">
                        <span className="px-2.5 py-1 rounded-full bg-black/75 text-white text-[10px] font-black uppercase tracking-wider whitespace-nowrap">
                          Última ruta · {latest.date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}
                        </span>
                        <div className="flex items-center gap-1.5 pointer-events-auto">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShareSession(latest);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/75 hover:bg-black/90 text-white text-[11px] font-bold whitespace-nowrap transition-colors"
                          >
                            <Share2 className="w-3 h-3" />
                            <span>Compartir</span>
                          </button>
                          {latest.raw?.id && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSessionToDelete(latest);
                              }}
                              aria-label="Eliminar ruta"
                              title="Eliminar registro"
                              className="inline-flex items-center justify-center p-1.5 rounded-full bg-red-500/85 hover:bg-red-500 text-white transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/75 text-white text-[11px] font-bold whitespace-nowrap">
                            <MapIcon className="w-3 h-3" />
                            <span>Ampliar</span>
                          </span>
                        </div>
                      </div>
                      <div className="absolute inset-x-0 bottom-0 p-3.5 pt-10 bg-gradient-to-t from-black/90 via-black/60 to-transparent z-[400] pointer-events-none">
                        <div className="flex items-end justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm sm:text-base font-extrabold text-white truncate">
                              {latest.name}
                            </p>
                            <p className="text-[11px] text-white/80 font-semibold mt-0.5 truncate">
                              {formatDurationShort(latest.durationSeconds)} · {paceOrSpeed} · {latest.calories} kcal
                            </p>
                          </div>
                          <span className="px-3 py-1 rounded-full bg-accent text-accent-contrast text-xs sm:text-sm font-black shrink-0 whitespace-nowrap shadow-md">
                            {latest.distanceLabel}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {recentGpsRoutes.length > 1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {recentGpsRoutes.slice(1, 3).map((session) => {
                      const paceOrSpeed =
                        session.discipline === 'cycling' && session.avgSpeedKmh > 0
                          ? formatSpeedKmh(session.avgSpeedKmh)
                          : session.paceLabel;
                      return (
                        <button
                          key={session.id}
                          type="button"
                          onClick={() => setSelectedRoute(session)}
                          className="text-left rounded-2xl overflow-hidden bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border border-black/5 dark:border-white/10 transition-colors group"
                        >
                          <div className="relative pointer-events-none">
                            <RouteMapPreview path={session.path} height={112} />
                            <span className="absolute bottom-2 right-2 z-[400] px-2.5 py-0.5 rounded-full bg-black/75 text-white text-[11px] font-black">
                              {session.distanceLabel}
                            </span>
                          </div>
                          <div className="p-3 flex items-center justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-extrabold text-text-primary truncate group-hover:text-accent transition-colors">
                                {session.name}
                              </p>
                              <p className="text-[11px] text-text-secondary truncate mt-0.5">
                                {session.date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })} · {paceOrSpeed}
                              </p>
                            </div>
                            <span className="text-[11px] font-bold text-text-muted shrink-0 whitespace-nowrap">
                              {formatDurationShort(session.durationSeconds)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </GlassCard>

          {/* Gráfico Diario / Semanal + Desglose por Disciplina */}
          <div id="tutorial-cardio-chart" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <GlassCard className="p-5 rounded-3xl">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-sm sm:text-lg font-extrabold text-text-primary flex items-center gap-2 min-w-0 truncate">
                  <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-accent shrink-0" />
                  <span className="truncate">Volumen ({metricUnit})</span>
                </h2>
                <div className="flex bg-black/5 dark:bg-white/5 p-1 rounded-xl shrink-0">
                  <button
                    type="button"
                    onClick={() => setChartMode('daily')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      chartMode === 'daily' ? 'bg-accent text-accent-contrast' : 'text-text-secondary'
                    }`}
                  >
                    7 días
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('weekly')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      chartMode === 'weekly' ? 'bg-accent text-accent-contrast' : 'text-text-secondary'
                    }`}
                  >
                    6 sem
                  </button>
                </div>
              </div>

              <div className="h-44 flex items-end justify-between gap-2 pt-4 overflow-hidden">
                {chartSeries.map((bar, idx) => {
                  const val = bar.chartValue || 0;
                  const pct = val > 0 ? Math.min(100, Math.max(10, Math.round((val / maxChartVal) * 100))) : 4;
                  const displayVal = metricUnit === 'km' ? (val > 0 ? `${val}` : '0') : `${Math.round(val)}`;
                  return (
                    <div key={`${bar.label}-${idx}`} className="flex-1 min-w-0 flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[10px] font-bold text-text-secondary shrink-0 truncate max-w-full">
                        {displayVal}
                      </span>
                      <div className="w-full max-w-[34px] flex-1 min-h-0 flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-300 ${
                            val > 0 ? 'bg-accent' : 'bg-black/10 dark:bg-white/10'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-text-secondary shrink-0 whitespace-nowrap">{bar.label}</span>
                    </div>
                  );
                })}
              </div>
            </GlassCard>

            <GlassCard className="p-5 rounded-3xl">
              <h2 className="text-base sm:text-lg font-extrabold text-text-primary flex items-center gap-2 mb-4 truncate">
                <Award className="w-5 h-5 text-amber-500 shrink-0" />
                <span className="truncate">Récords & Disciplinas</span>
              </h2>

              <div className="grid grid-cols-2 gap-2.5 mb-4">
                <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 min-w-0">
                  <p className="text-[10px] font-bold uppercase text-text-secondary truncate">
                    {metricUnit === 'min' ? 'Sesión más larga' : 'Salida más larga'}
                  </p>
                  <p className="text-base font-black text-text-primary mt-0.5 truncate">
                    {metricUnit === 'min'
                      ? analytics.longestDurationSession
                        ? formatDurationShort(analytics.longestDurationSession.durationSeconds)
                        : '—'
                      : analytics.longestSession
                      ? analytics.longestSession.distanceLabel
                      : '—'}
                  </p>
                  <p className="text-[10px] text-text-muted truncate">
                    {(metricUnit === 'min' ? analytics.longestDurationSession?.name : analytics.longestSession?.name) || 'Sin registro'}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 min-w-0">
                  <p className="text-[10px] font-bold uppercase text-text-secondary truncate">
                    {cardioDiscipline === 'swimming'
                      ? 'Mejor /100m'
                      : cardioDiscipline === 'cycling'
                      ? 'Velocidad máx.'
                      : metricUnit === 'min'
                      ? 'RPE medio'
                      : 'Mejor ritmo'}
                  </p>
                  <p className="text-base font-black text-text-primary mt-0.5 truncate">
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
                  </p>
                  <p className="text-[10px] text-text-muted truncate">
                    {cardioDiscipline === 'cycling'
                      ? analytics.fastestSpeedSession?.name || 'Mín. 400 m'
                      : metricUnit === 'min'
                      ? 'Intensidad percibida'
                      : analytics.fastestPaceSession?.name || 'Mín. 400 m'}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {disciplineRows.map((row) => {
                  const pct = Math.round((row.seconds / maxDisciplineSeconds) * 100);
                  const rowSummary =
                    row.unit === 'm'
                      ? `${Math.round(row.meters).toLocaleString('es-ES')} m`
                      : row.unit === 'min'
                      ? `${Math.round(row.seconds / 60)} min`
                      : `${(row.meters / 1000).toFixed(1)} km`;
                  return (
                    <div key={row.key}>
                      <div className="flex justify-between items-center gap-2 text-xs font-bold mb-1">
                        <span className="text-text-primary truncate">{row.label}</span>
                        <span className="text-text-secondary whitespace-nowrap shrink-0">
                          {rowSummary} · {row.count} ses.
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
          <div id="tutorial-cardio-routes-filter" className="flex items-center justify-between gap-2 overflow-x-auto overflow-y-hidden hide-scrollbar py-2 px-1 touch-pan-x">
            <div className="flex items-center gap-2 shrink-0">
              {[
                { id: 'all', label: `Todas (${analytics.sessions.length})` },
                { id: 'gps', label: `Con distancia (${analytics.gpsSessions.length})` },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setRoutesFilter(chip.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    routesFilter === chip.id
                      ? 'bg-accent text-accent-contrast'
                      : 'border border-transparent bg-black/5 dark:bg-white/5 text-text-secondary'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div id="tutorial-cardio-routes-list">
          {visibleRoutes.length === 0 ? (
            <GlassCard className="p-8 rounded-3xl text-center">
              <Route className="w-10 h-10 text-text-muted mx-auto mb-3" />
              <h3 className="text-lg font-extrabold text-text-primary">Aún no hay salidas registradas</h3>
              <p className="text-sm text-text-secondary mt-1 mb-5">
                Inicia tu primera ruta GPS o registra una sesión rápida para ver tus kilómetros, largos o práctica aquí.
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
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-extrabold text-text-primary truncate">{session.name}</h3>
                      <p className="text-xs text-text-secondary flex items-center gap-1.5 mt-0.5 truncate">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {session.date.toLocaleDateString('es-ES', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                          {session.laps > 0 ? ` · ${session.laps} largos` : ''}
                          {session.rpe > 0 ? ` · RPE ${session.rpe}/10` : ''}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-black whitespace-nowrap">
                        {session.distanceMeters > 0 ? session.distanceLabel : formatDurationShort(session.durationSeconds)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShareSession(session)}
                        title="Compartir tarjeta"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 text-text-primary hover:bg-accent/15 hover:text-accent text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        <Share2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden min-[380px]:inline">Compartir</span>
                      </button>
                      {session.raw?.id && (
                        <button
                          type="button"
                          onClick={() => setSessionToDelete(session)}
                          aria-label="Eliminar registro"
                          title="Eliminar registro"
                          className="p-1.5 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-500 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      )}
                    </div>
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

                  {!session.hasGpsRoute && (session.summaryBadges?.length > 0 || session.userNote) && (
                    <div className="space-y-1.5">
                      {session.summaryBadges?.length > 0 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 touch-pan-x">
                          {session.summaryBadges.map((badge, idx) => (
                            <span
                              key={`${session.id}-b-${idx}`}
                              className="px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 text-[10px] font-extrabold text-text-secondary whitespace-nowrap shrink-0"
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                      )}
                      {session.userNote && (
                        <p className="text-xs font-medium text-text-secondary truncate px-0.5">
                          “{session.userNote}”
                        </p>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 text-center bg-black/5 dark:bg-white/5 rounded-2xl p-2.5">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-text-secondary uppercase truncate">Duración</p>
                      <p className="text-xs sm:text-sm font-black text-text-primary mt-0.5 truncate">
                        {formatDurationShort(session.durationSeconds)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-text-secondary uppercase truncate">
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
                      </p>
                      <p className="text-xs sm:text-sm font-black text-text-primary mt-0.5 truncate">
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
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-text-secondary uppercase truncate">Calorías</p>
                      <p className="text-xs sm:text-sm font-black text-text-primary mt-0.5 truncate">
                        {session.calories} kcal
                      </p>
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
          </div>
        </div>
      )}

      {/* Modal de mapa ampliado */}
      {selectedRoute && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 !pt-[calc(1rem+var(--safe-top,env(safe-area-inset-top,0px)))] sm:p-4 animate-[fade-in_0.2s_ease-out]"
            onClick={() => setSelectedRoute(null)}
          >
            <div
              className="bg-bg-primary mt-auto sm:mt-0 w-full sm:max-w-2xl max-h-[calc(100dvh-var(--safe-top,env(safe-area-inset-top,0px))-1rem)] sm:max-h-[90vh] overflow-y-auto rounded-t-[32px] rounded-b-none sm:rounded-[32px] shadow-2xl ring-1 ring-white/15 p-5 pb-[calc(1.5rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-5 space-y-4 animate-[slide-up_0.28s_ease-out] sm:animate-[scale-in_0.2s_ease-out]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-center sm:hidden -mt-1">
                <span className="h-1.5 w-12 rounded-full bg-black/15 dark:bg-white/25" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-extrabold text-text-primary truncate">{selectedRoute.name}</h3>
                  <p className="text-xs text-text-secondary truncate">
                    {selectedRoute.distanceLabel} · {selectedRoute.paceLabel} ·{' '}
                    {formatSpeedKmh(selectedRoute.avgSpeedKmh)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedRoute;
                      setSelectedRoute(null);
                      setShareSession(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent text-accent-contrast text-xs font-bold whitespace-nowrap"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Compartir</span>
                  </button>
                  {selectedRoute.raw?.id && (
                    <button
                      type="button"
                      onClick={() => setSessionToDelete(selectedRoute)}
                      aria-label="Eliminar registro"
                      title="Eliminar registro"
                      className="p-2 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-500 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedRoute(null)}
                    className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-primary"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <RouteMapPreview path={selectedRoute.path} height={360} />
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal compartir tarjeta */}
      <CardioShareModal session={shareSession} onClose={() => setShareSession(null)} />

      {/* Confirmación de eliminación */}
      {sessionToDelete && (
        <ConfirmationModal
          title="Eliminar registro"
          message={`¿Seguro que quieres eliminar "${sessionToDelete.name}"? Esta acción no se puede deshacer.`}
          confirmText={isDeletingSession ? 'Eliminando...' : 'Eliminar'}
          cancelText="Cancelar"
          confirmVariant="danger"
          isLoading={isDeletingSession}
          onConfirm={handleConfirmDeleteSession}
          onCancel={() => {
            if (!isDeletingSession) setSessionToDelete(null);
          }}
        />
      )}
    </div>
  );
}
