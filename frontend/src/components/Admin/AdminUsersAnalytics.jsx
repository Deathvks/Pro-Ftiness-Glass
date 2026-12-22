import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Clock, Dumbbell, Globe, HelpCircle, Layers, Smartphone, TrendingUp, Users } from 'lucide-react';
import { Button } from 'glisse';
import GlassSegmentedTabs from '../GlassSegmentedTabs';
import ModalPortal from '../ModalPortal';
import UserAvatar from '../UserAvatar';
import useModalLock from '../../hooks/useModalLock';
import { LiquidGlassCloseButton } from '../LiquidGlassBackButton';

const formatLiveElapsed = (startedAt, nowMs) => {
  if (!startedAt) return 'Recién empezado';
  const startMs = typeof startedAt === 'number' ? startedAt : Date.parse(startedAt);
  if (!Number.isFinite(startMs) || startMs <= 0) return 'Recién empezado';
  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  if (totalSec < 60) return `Hace ${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins < 60) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${String(remMins).padStart(2, '0')}m`;
};

const formatDurationShort = (minutes) => {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours >= 100) return `${hours}h`;
  return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
};

const ChartLegend = ({ payload }) => {
  if (!payload || !payload.length) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-2.5 px-2 w-full">
      {payload.map((entry) => (
        <div key={entry.dataKey || entry.value} className="inline-flex items-center gap-1.5 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-[11px] font-bold text-text-secondary leading-tight whitespace-nowrap">
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  );
};

const AnalyticsTooltip = ({ active, payload, label, suffix = '' }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white/95 dark:bg-black/90 backdrop-blur-md p-2.5 rounded-2xl ring-1 ring-black/10 dark:ring-white/10 shadow-xl text-left">
      <p className="text-[11px] font-black text-text-secondary mb-1">{label}</p>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-text-primary font-semibold">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
            {entry.name}
          </span>
          <span className="font-black tabular-nums" style={{ color: entry.color }}>
            {suffix === 'min' ? formatDurationShort(entry.value) : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
};

export default function AdminUsersAnalytics({ analytics, isLoading = false, usersFallback = [] }) {
  const [timeframe, setTimeframe] = useState(() => {
    try {
      const saved = localStorage.getItem('admin_users_analytics_timeframe');
      return saved === 'daily' || saved === 'weekly' ? saved : 'weekly';
    } catch {
      return 'weekly';
    }
  });
  useEffect(() => {
    try { localStorage.setItem('admin_users_analytics_timeframe', timeframe); } catch {}
  }, [timeframe]);
  const [showGuide, setShowGuide] = useState(false);
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [liveNowMs, setLiveNowMs] = useState(() => Date.now());

  useModalLock(showGuide || showLiveModal);

  useEffect(() => {
    if (!showLiveModal) return undefined;
    setLiveNowMs(Date.now());
    const t = setInterval(() => setLiveNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [showLiveModal]);

  const summary = useMemo(() => {
    if (analytics?.summary) return analytics.summary;
    const now = Date.now();
    const total = usersFallback.length;
    const verified = usersFallback.filter(u => Boolean(u.is_verified)).length;
    const onlineNow = usersFallback.filter(u => u.lastSeen && now - Date.parse(u.lastSeen) < 5 * 60 * 1000).length;
    const trainingNow = usersFallback.filter(u => Boolean(u.isTrainingNow)).length;
    const active24h = usersFallback.filter(u => u.lastSeen && now - Date.parse(u.lastSeen) < 24 * 3600 * 1000).length;
    const active7d = usersFallback.filter(u => u.lastSeen && now - Date.parse(u.lastSeen) < 7 * 24 * 3600 * 1000).length;
    const active30d = usersFallback.filter(u => u.lastSeen && now - Date.parse(u.lastSeen) < 30 * 24 * 3600 * 1000).length;
    const totalAppMinutes = usersFallback.reduce((sum, u) => sum + (Number(u.appMinutes) || 0), 0);
    return {
      totalUsers: total,
      verifiedUsers: verified,
      verificationRate: total > 0 ? Math.round((verified / total) * 100) : 0,
      onlineNow,
      trainingNow,
      active24h,
      active7d,
      active30d,
      activeSessions: usersFallback.reduce((sum, u) => sum + (Number(u.sessionCount) || 0), 0),
      totalAppMinutes,
      totalWorkoutMinutes: usersFallback.reduce((sum, u) => sum + (Number(u.workoutMinutes) || 0), 0),
      avgAppMinutesPerActiveUser: active30d > 0 ? Math.round(totalAppMinutes / active30d) : 0,
    };
  }, [analytics, usersFallback]);

  const seriesData = useMemo(() => {
    if (!analytics) return [];
    return timeframe === 'daily'
      ? (Array.isArray(analytics.dailyVolume) ? analytics.dailyVolume : [])
      : (Array.isArray(analytics.weeklyVolume) ? analytics.weeklyVolume : []);
  }, [analytics, timeframe]);

  const platforms = useMemo(
    () => (Array.isArray(analytics?.platforms) ? analytics.platforms : []),
    [analytics]
  );

  const liveWorkouts = useMemo(
    () => (Array.isArray(analytics?.liveWorkouts) ? analytics.liveWorkouts : []),
    [analytics]
  );

  const enrichedLiveWorkouts = useMemo(() => {
    const userMap = new Map(usersFallback.map((u) => [Number(u.id), u]));
    return liveWorkouts.map((entry) => {
      const u = userMap.get(Number(entry.userId)) || null;
      return {
        ...entry,
        user: u,
        username: u?.username || u?.name || `Usuario #${entry.userId}`,
        fullName: u?.name && u?.name !== u?.username ? u.name : null,
      };
    });
  }, [liveWorkouts, usersFallback]);

  const kpiCards = [
    {
      id: 'registered',
      label: 'Registrados',
      value: summary.totalUsers,
      sub: `${summary.verificationRate}% verif.`,
      hint: 'Cuentas totales creadas y porcentaje con email verificado.',
      icon: Users,
      tone: 'text-text-primary',
      iconCls: 'bg-accent/15 text-accent',
    },
    {
      id: 'online',
      label: 'En línea',
      value: summary.onlineNow,
      sub: `24h: ${summary.active24h}`,
      hint: 'Actividad en los últimos 5 min. "24h" indica activos en el último día.',
      icon: Activity,
      tone: 'text-emerald-500',
      iconCls: 'bg-emerald-500/15 text-emerald-500',
      liveDot: summary.onlineNow > 0,
      liveDotCls: 'bg-emerald-400',
    },
    {
      id: 'training',
      label: 'Entrenando',
      value: summary.trainingNow || 0,
      sub: liveWorkouts.length === 1
        ? (liveWorkouts[0].routineName || 'En vivo')
        : (summary.trainingNow > 0 ? 'En vivo' : 'Nadie ahora'),
      hint: 'Usuarios con un entrenamiento activo (mantiene 15 min de margen si bloquean el móvil o cambian de app; desaparece al instante al terminar o cancelar).',
      icon: Dumbbell,
      tone: summary.trainingNow > 0 ? 'text-orange-500' : 'text-text-primary',
      iconCls: 'bg-orange-500/15 text-orange-500',
      liveDot: (summary.trainingNow || 0) > 0,
      liveDotCls: 'bg-orange-400',
    },
    {
      id: 'weekly',
      label: 'Activos 7d',
      value: summary.active7d,
      sub: `30d: ${summary.active30d}`,
      hint: 'Usuarios únicos con actividad en la última semana y en los últimos 30 días.',
      icon: TrendingUp,
      tone: 'text-sky-500',
      iconCls: 'bg-sky-500/15 text-sky-500',
    },
    {
      id: 'apptime',
      label: 'Tiempo app',
      value: formatDurationShort(summary.totalAppMinutes),
      sub: `Med: ${formatDurationShort(summary.avgAppMinutesPerActiveUser)}`,
      hint: 'Tiempo acumulado en sesiones + entrenos. "Med" es la media por usuario activo (30d).',
      icon: Clock,
      tone: 'text-violet-500',
      iconCls: 'bg-violet-500/15 text-violet-500',
    },
    {
      id: 'sessions',
      label: 'Sesiones',
      value: summary.activeSessions,
      sub: `Entr: ${formatDurationShort(summary.totalWorkoutMinutes)}`,
      hint: 'Sesiones activas en los últimos 30 días. "Entr" es la duración total entrenada.',
      icon: Layers,
      tone: 'text-amber-500',
      iconCls: 'bg-amber-500/15 text-amber-500',
    },
  ];

  const chartLegendGuide = [
    {
      color: '#0ea5e9',
      title: 'Activos (Azul)',
      description: 'Usuarios únicos (nuevos o veteranos ya registrados) que entraron, usaron sesión o entrenaron esa semana o día.',
    },
    {
      color: '#22c55e',
      title: 'Registros (Verde)',
      description: 'Solo cuentas completamente nuevas creadas durante esa semana o día.',
    },
    {
      color: '#8b5cf6',
      title: 'Tiempo app (Morado)',
      description: 'Minutos de uso activo en sesiones + duración real de entrenamientos guardados.',
    },
    {
      color: '#f59e0b',
      title: 'Entrenos (Ámbar)',
      description: 'Número de entrenamientos completados y guardados en ese periodo.',
    },
  ];

  return (
    <div className="space-y-4 mb-5 w-full min-w-0 max-w-full">
      {/* KPI Strip en una sola línea (scroll horizontal fluido en móvil, grid en escritorio) */}
      <div className="w-full min-w-0 max-w-full flex flex-nowrap items-stretch gap-2.5 overflow-x-auto no-scrollbar py-1 px-0.5 sm:grid sm:grid-cols-3 lg:grid-cols-6 sm:overflow-visible sm:p-0">
        {kpiCards.map(({ id, label, value, sub, hint, icon: Icon, tone, iconCls, liveDot, liveDotCls }) => (
          <button
            key={id}
            type="button"
            onClick={() => (id === 'training' ? setShowLiveModal(true) : setShowGuide(true))}
            title={id === 'training' ? 'Ver usuarios entrenando ahora' : hint}
            className="min-w-[136px] sm:min-w-0 shrink-0 sm:shrink rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 ring-1 ring-inset ring-black/5 dark:ring-white/10 px-3 py-3 flex flex-col justify-between gap-1.5 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="text-[10px] font-black uppercase tracking-wider text-text-muted whitespace-nowrap">
                {label}
              </span>
              <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 relative ${iconCls}`}>
                {React.createElement(Icon, { size: 13 })}
                {liveDot && (
                  <span className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ${liveDotCls || 'bg-emerald-400'} animate-ping`} />
                )}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 whitespace-nowrap w-full">
              <span className={`text-xl font-black tabular-nums leading-none ${tone}`}>
                {value}
              </span>
              <span className="text-[10px] font-bold text-text-secondary truncate">
                {sub}
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Gráficas: Volumen semanal/diario y Tiempo en la app */}
      <div className="p-4 sm:p-5 bg-black/5 dark:bg-white/5 rounded-[24px] ring-1 ring-inset ring-black/5 dark:ring-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-text-primary leading-tight">
              Volumen y Tiempo en la App
            </h3>
            <p className="text-[11px] text-text-secondary">
              {timeframe === 'weekly' ? 'Últimas 8 semanas · En vivo' : 'Últimos 14 días · En vivo'}
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 shrink-0 whitespace-nowrap">
            <div>
              <GlassSegmentedTabs
                preset="compact"
                id="admin-analytics-timeframe"
                size="sm"
                ariaLabel="Temporalidad de analítica"
                value={timeframe}
                onChange={setTimeframe}
                items={[
                  { value: 'weekly', label: 'Semanal' },
                  { value: 'daily', label: 'Diario' },
                ]}
              />
            </div>
            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={() => setShowGuide(true)}
              className="app-lg-news-pill px-3 py-1.5 text-[11px] font-extrabold gap-1.5"
              title="Qué significa cada dato, color e icono"
              aria-label="Guía de métricas y colores"
            >
              <HelpCircle size={13} />
              <span className="hidden sm:inline">Leyenda</span>
            </Button>
          </div>
        </div>

        {isLoading && seriesData.length === 0 ? (
          <div className="h-[190px] flex items-center justify-center text-xs font-bold text-text-muted">
            Cargando gráficas de actividad...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Gráfica 1: Usuarios Activos & Nuevos Registros */}
            <div className="rounded-2xl bg-bg-primary/65 ring-1 ring-inset ring-black/5 dark:ring-white/10 p-3">
              <div className="flex items-center justify-between gap-2 mb-1 whitespace-nowrap">
                <span className="text-xs font-extrabold text-text-primary truncate">
                  Volumen de usuarios ({timeframe === 'weekly' ? 'semanal' : 'diario'})
                </span>
                <span className="text-[10px] font-bold text-text-muted shrink-0">Uso vs Altas</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-text-secondary mb-2">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#0ea5e9] shrink-0" />
                  <span><strong>Activos:</strong> usuarios únicos (nuevos + veteranos)</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0" />
                  <span><strong>Registros:</strong> altas nuevas</span>
                </span>
              </div>
              <div className="w-full h-[205px] sm:h-[195px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={seriesData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<AnalyticsTooltip />} />
                    <Legend content={<ChartLegend />} />
                    <Bar dataKey="activeUsers" name="Activos (quien la usó)" fill="#0ea5e9" radius={[5, 5, 0, 0]} maxBarSize={22} />
                    <Bar dataKey="newUsers" name="Registros (nuevos)" fill="#22c55e" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Gráfica 2: Tiempo en la app (minutos) */}
            <div className="rounded-2xl bg-bg-primary/65 ring-1 ring-inset ring-black/5 dark:ring-white/10 p-3">
              <div className="flex items-center justify-between gap-2 mb-1 whitespace-nowrap">
                <span className="text-xs font-extrabold text-text-primary truncate">
                  Tiempo en la app y entrenos
                </span>
                <span className="text-[10px] font-bold text-violet-500 shrink-0">
                  Total: {formatDurationShort(summary.totalAppMinutes)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-text-secondary mb-2">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#8b5cf6] shrink-0" />
                  <span><strong>Tiempo app:</strong> sesión + entreno</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#f59e0b] shrink-0" />
                  <span><strong>Entrenos:</strong> sesiones guardadas</span>
                </span>
              </div>
              <div className="w-full h-[205px] sm:h-[195px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={seriesData} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="appTimeGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<AnalyticsTooltip suffix="min" />} />
                    <Legend content={<ChartLegend />} />
                    <Area
                      type="monotone"
                      dataKey="appMinutes"
                      name="Tiempo app (min)"
                      stroke="#8b5cf6"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#appTimeGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="workouts"
                      name="Entrenos"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      fillOpacity={0}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Desglose de plataformas en una línea */}
        {platforms.length > 0 && (
          <div className="w-full min-w-0 mt-3 pt-3 border-t border-black/5 dark:border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar flex-nowrap py-0.5">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-text-muted shrink-0 whitespace-nowrap">
              <Globe size={12} />
              Plataformas:
            </span>
            {platforms.map((item) => (
              <div
                key={item.platform}
                title={`${item.label}: ${item.users} usuarios distintos · ${formatDurationShort(item.appMinutes)} en sesiones`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-bg-primary/70 ring-1 ring-inset ring-black/5 dark:ring-white/10 text-[11px] font-bold text-text-primary shrink-0 whitespace-nowrap">
                <Smartphone size={11} className="text-accent shrink-0" />
                <span>{item.label}</span>
                <span className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[10px] font-black tabular-nums">
                  {item.users}u
                </span>
                <span className="text-[10px] text-violet-500 font-extrabold tabular-nums">
                  {formatDurationShort(item.appMinutes)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal usuarios entrenando ahora (bottom sheet en móvil, centrado en escritorio) */}
      {showLiveModal && (
        <ModalPortal onClose={() => setShowLiveModal(false)}>
          <div
            onClick={() => setShowLiveModal(false)}
            className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-bg-primary rounded-t-[28px] sm:rounded-[28px] p-5 pb-[calc(1.25rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:p-6 max-w-lg w-full shadow-2xl border border-glass-border max-h-[82vh] flex flex-col text-left"
            >
              {/* Tirador visual solo en móvil */}
              <div className="sm:hidden w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25 mx-auto mb-3.5 shrink-0" />

              <div className="flex items-start justify-between gap-3 mb-4 shrink-0">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span className="w-9 h-9 rounded-xl bg-orange-500/15 text-orange-500 flex items-center justify-center shrink-0 relative">
                    <Dumbbell size={18} />
                    {enrichedLiveWorkouts.length > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-orange-400 animate-ping" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base sm:text-lg font-black text-text-primary leading-snug">
                      Entrenando ahora ({enrichedLiveWorkouts.length})
                    </h3>
                    <p className="text-[11px] sm:text-xs text-text-secondary leading-snug mt-0.5">
                      Sesiones activas en vivo (margen de 15 min si bloquean el móvil).
                    </p>
                  </div>
                </div>
                <LiquidGlassCloseButton
                  onClick={() => setShowLiveModal(false)}
                  ariaLabel="Cerrar"
                  className="shrink-0"
                />
              </div>

              <div className="overflow-y-auto custom-scrollbar space-y-2.5 pr-0.5">
                {enrichedLiveWorkouts.length === 0 ? (
                  <div className="py-10 px-4 text-center rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-glass-border">
                    <Dumbbell size={28} className="mx-auto text-text-muted opacity-50 mb-2" />
                    <p className="text-sm font-bold text-text-primary">Nadie entrenando ahora</p>
                    <p className="text-xs text-text-secondary mt-1">
                      Cuando un usuario inicie una rutina o cardio aparecerá aquí al instante.
                    </p>
                  </div>
                ) : (
                  enrichedLiveWorkouts.map((entry) => {
                    const startDate = entry.startedAt ? new Date(entry.startedAt) : null;
                    const startStr = startDate && !Number.isNaN(startDate.getTime())
                      ? startDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
                      : null;
                    return (
                      <div
                        key={entry.userId}
                        className="flex items-center gap-3 p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border"
                      >
                        <UserAvatar
                          user={entry.user || { id: entry.userId, username: entry.username }}
                          size={12}
                          showNetworkStatus={false}
                          className="shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-black text-text-primary truncate">
                              @{entry.username}
                            </span>
                            {entry.fullName && (
                              <span className="text-[11px] font-medium text-text-secondary truncate">
                                ({entry.fullName})
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-orange-500 mt-0.5 min-w-0">
                            <Dumbbell size={12} className="shrink-0" />
                            <span className="truncate">{entry.routineName || 'Entrenamiento'}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-semibold text-text-secondary">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock size={11} />
                              {formatLiveElapsed(entry.startedAt || entry.updatedAt, liveNowMs)}
                            </span>
                            {startStr && (
                              <span>• Desde {startStr}</span>
                            )}
                            {entry.isPaused && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 text-[10px] font-black">
                                En pausa
                              </span>
                            )}
                            {!entry.isPaused && entry.inBackground && (
                              <span className="px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-500 text-[10px] font-black">
                                2.º plano
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal guía de iconos, colores y métricas */}
      {showGuide && (
        <ModalPortal onClose={() => setShowGuide(false)}>
          <div
            onClick={() => setShowGuide(false)}
            className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-bg-primary rounded-t-[28px] sm:rounded-[28px] p-5 pb-[calc(1.25rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:p-6 max-w-xl w-full shadow-2xl border border-glass-border max-h-[85vh] overflow-y-auto custom-scrollbar text-left"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <span className="w-8 h-8 rounded-xl bg-accent/15 text-accent flex items-center justify-center shrink-0 mt-0.5">
                  <HelpCircle size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base sm:text-lg font-black text-text-primary leading-snug">
                    Qué significa cada métrica y color
                  </h3>
                  <p className="text-[11px] sm:text-xs text-text-secondary leading-snug mt-0.5">
                    Referencia rápida de tarjetas, reloj y gráficas
                  </p>
                </div>
              </div>
              <LiquidGlassCloseButton
                onClick={() => setShowGuide(false)}
                ariaLabel="Cerrar guía"
                className="shrink-0"
              />
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-[11px] font-black uppercase tracking-wider text-text-muted mb-2">
                  Tarjetas superiores (por icono)
                </h4>
                <div className="space-y-2">
                  {kpiCards.map(({ id, label, hint, icon: Icon, iconCls }) => (
                    <div key={id} className="flex items-start gap-3 p-2.5 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-inset ring-black/5 dark:ring-white/10">
                      <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconCls}`}>
                        {React.createElement(Icon, { size: 14 })}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-text-primary">{label}</p>
                        <p className="text-[11px] text-text-secondary leading-snug">{hint}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-black uppercase tracking-wider text-text-muted mb-2">
                  Colores de las gráficas (Activos vs Registros)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {chartLegendGuide.map((item) => (
                    <div key={item.title} className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-inset ring-black/5 dark:ring-white/10">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 mt-1"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-black text-text-primary">{item.title}</p>
                        <p className="text-[11px] text-text-secondary leading-snug">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-inset ring-black/5 dark:ring-white/10 flex items-start gap-2.5">
                <span className="w-7 h-7 rounded-xl bg-violet-500/15 text-violet-500 flex items-center justify-center shrink-0">
                  <Clock size={14} />
                </span>
                <div className="text-[11px] text-text-secondary leading-snug">
                  <strong className="text-text-primary block mb-0.5">Reloj ⏱ en cada usuario y Plataformas</strong>
                  En cada fila del directorio, el badge morado <strong className="text-violet-500">⏱ Xm / Xh</strong> muestra el <strong className="text-text-primary">tiempo total en la app</strong> de ese usuario (minutos activos en sesiones + duración de sus entrenamientos guardados). En plataformas, <strong className="text-text-primary">Xu</strong> son usuarios distintos y al lado el tiempo acumulado en esa plataforma.
                </div>
              </div>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
