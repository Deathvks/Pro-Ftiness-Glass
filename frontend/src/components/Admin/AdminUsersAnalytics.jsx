import React, { useMemo, useState } from 'react';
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
import { Activity, Clock, Globe, Layers, Smartphone, TrendingUp, Users } from 'lucide-react';

const formatDurationShort = (minutes) => {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours >= 100) return `${hours}h`;
  return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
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
  const [timeframe, setTimeframe] = useState('weekly'); // 'weekly' | 'daily'

  const summary = useMemo(() => {
    if (analytics?.summary) return analytics.summary;
    const now = Date.now();
    const total = usersFallback.length;
    const verified = usersFallback.filter(u => Boolean(u.is_verified)).length;
    const onlineNow = usersFallback.filter(u => u.lastSeen && now - Date.parse(u.lastSeen) < 5 * 60 * 1000).length;
    const active24h = usersFallback.filter(u => u.lastSeen && now - Date.parse(u.lastSeen) < 24 * 3600 * 1000).length;
    const active7d = usersFallback.filter(u => u.lastSeen && now - Date.parse(u.lastSeen) < 7 * 24 * 3600 * 1000).length;
    const active30d = usersFallback.filter(u => u.lastSeen && now - Date.parse(u.lastSeen) < 30 * 24 * 3600 * 1000).length;
    const totalAppMinutes = usersFallback.reduce((sum, u) => sum + (Number(u.appMinutes) || 0), 0);
    return {
      totalUsers: total,
      verifiedUsers: verified,
      verificationRate: total > 0 ? Math.round((verified / total) * 100) : 0,
      onlineNow,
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

  const kpiCards = [
    {
      id: 'registered',
      label: 'Registrados',
      value: summary.totalUsers,
      sub: `${summary.verificationRate}% verif.`,
      icon: Users,
      tone: 'text-text-primary',
      iconCls: 'bg-accent/15 text-accent',
    },
    {
      id: 'online',
      label: 'En línea',
      value: summary.onlineNow,
      sub: `24h: ${summary.active24h}`,
      icon: Activity,
      tone: 'text-emerald-500',
      iconCls: 'bg-emerald-500/15 text-emerald-500',
      liveDot: true,
    },
    {
      id: 'weekly',
      label: 'Activos 7d',
      value: summary.active7d,
      sub: `30d: ${summary.active30d}`,
      icon: TrendingUp,
      tone: 'text-sky-500',
      iconCls: 'bg-sky-500/15 text-sky-500',
    },
    {
      id: 'apptime',
      label: 'Tiempo app',
      value: formatDurationShort(summary.totalAppMinutes),
      sub: `Med: ${formatDurationShort(summary.avgAppMinutesPerActiveUser)}`,
      icon: Clock,
      tone: 'text-violet-500',
      iconCls: 'bg-violet-500/15 text-violet-500',
    },
    {
      id: 'sessions',
      label: 'Sesiones',
      value: summary.activeSessions,
      sub: `Entr: ${formatDurationShort(summary.totalWorkoutMinutes)}`,
      icon: Layers,
      tone: 'text-amber-500',
      iconCls: 'bg-amber-500/15 text-amber-500',
    },
  ];

  return (
    <div className="space-y-4 mb-5 w-full min-w-0 max-w-full">
      {/* KPI Strip en una sola línea (scroll horizontal fluido en móvil, grid en escritorio) */}
      <div className="w-full min-w-0 max-w-full flex flex-nowrap items-stretch gap-2.5 overflow-x-auto no-scrollbar py-1 px-0.5 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:overflow-visible sm:p-0">
        {kpiCards.map(({ id, label, value, sub, icon: Icon, tone, iconCls, liveDot }) => (
          <div
            key={id}
            className="min-w-[138px] sm:min-w-0 shrink-0 sm:shrink rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-inset ring-black/5 dark:ring-white/10 px-3.5 py-3 flex flex-col justify-between gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-text-muted whitespace-nowrap">
                {label}
              </span>
              <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 relative ${iconCls}`}>
                {React.createElement(Icon, { size: 13 })}
                {liveDot && summary.onlineNow > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                )}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 whitespace-nowrap">
              <span className={`text-xl sm:text-2xl font-black tabular-nums leading-none ${tone}`}>
                {value}
              </span>
              <span className="text-[10px] font-bold text-text-secondary truncate">
                {sub}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Gráficas: Volumen semanal/diario y Tiempo en la app */}
      <div className="p-4 sm:p-5 bg-black/5 dark:bg-white/5 rounded-[24px] ring-1 ring-black/5 dark:ring-white/10">
        <div className="flex items-center justify-between gap-3 mb-4 flex-nowrap">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-text-primary truncate">
              Volumen y Tiempo en la App
            </h3>
            <p className="text-[11px] text-text-secondary truncate">
              {timeframe === 'weekly' ? 'Últimas 8 semanas · Actualización en vivo' : 'Últimos 14 días · Actualización en vivo'}
            </p>
          </div>
          <div className="flex items-center gap-1 bg-bg-primary p-1 rounded-xl ring-1 ring-black/5 dark:ring-white/10 shrink-0 whitespace-nowrap">
            {[
              { id: 'weekly', label: 'Semanal' },
              { id: 'daily', label: 'Diario' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTimeframe(item.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                  timeframe === item.id
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading && seriesData.length === 0 ? (
          <div className="h-[190px] flex items-center justify-center text-xs font-bold text-text-muted">
            Cargando gráficas de actividad...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Gráfica 1: Usuarios Activos & Nuevos Registros */}
            <div className="rounded-2xl bg-bg-primary/65 ring-1 ring-black/5 dark:ring-white/10 p-3">
              <div className="flex items-center justify-between gap-2 mb-2 whitespace-nowrap">
                <span className="text-xs font-extrabold text-text-primary truncate">
                  Volumen de usuarios ({timeframe === 'weekly' ? 'semanal' : 'diario'})
                </span>
                <span className="text-[10px] font-bold text-text-muted shrink-0">Activos vs Nuevos</span>
              </div>
              <div className="w-full h-[185px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={seriesData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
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
                    <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                    <Bar dataKey="activeUsers" name="Activos" fill="#0ea5e9" radius={[5, 5, 0, 0]} maxBarSize={22} />
                    <Bar dataKey="newUsers" name="Registros" fill="#22c55e" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Gráfica 2: Tiempo en la app (minutos) */}
            <div className="rounded-2xl bg-bg-primary/65 ring-1 ring-black/5 dark:ring-white/10 p-3">
              <div className="flex items-center justify-between gap-2 mb-2 whitespace-nowrap">
                <span className="text-xs font-extrabold text-text-primary truncate">
                  Tiempo en la app y sesiones
                </span>
                <span className="text-[10px] font-bold text-violet-500 shrink-0">
                  Total: {formatDurationShort(summary.totalAppMinutes)}
                </span>
              </div>
              <div className="w-full h-[185px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={seriesData} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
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
                    <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-bg-primary/70 ring-1 ring-inset ring-black/5 dark:ring-white/10 text-[11px] font-bold text-text-primary shrink-0 whitespace-nowrap"
              >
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
    </div>
  );
}
