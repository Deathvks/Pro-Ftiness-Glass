import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BellRing,
  Bot,
  Check,
  Dumbbell,
  Edit,
  Flame,
  RefreshCw,
  Shield,
  Smartphone,
  Sparkles,
  Sprout,
  Target,
  User as UserIcon,
  Utensils,
  X,
} from 'lucide-react';
import ModalPortal from '../ModalPortal';
import useModalLock from '../../hooks/useModalLock';
import UserAvatar from '../UserAvatar';
import Spinner from '../Spinner';
import { getUserDetail } from '../../services/adminService';

const GOAL_LABELS = {
  lose: 'Perder grasa',
  lose_weight: 'Perder peso',
  cut: 'Definición',
  maintain: 'Mantenerse',
  gain: 'Ganar músculo',
  gain_muscle: 'Ganar músculo',
  bulk: 'Volumen',
  recomp: 'Recomposición',
};

const GENDER_LABELS = {
  male: 'Hombre',
  female: 'Mujer',
  other: 'Otro',
};

const MEAL_LABELS = {
  breakfast: 'Desayuno',
  lunch: 'Comida',
  dinner: 'Cena',
  snack: 'Snack',
};

const VISIBILITY_LABELS = {
  public: 'Pública',
  friends: 'Solo amigos',
  private: 'Privada',
};

const CONTEXT_LABELS = {
  coach: 'Con profesor',
  solo: 'Por mi cuenta',
  watch: 'Con reloj',
};

const ORIGIN_META = {
  ai: {
    label: 'Con IA',
    className: 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400',
    hint: 'Generada con el entrenador/generador de IA',
  },
  starter: {
    label: 'Acercamiento inicial',
    className: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    hint: 'Creada automáticamente al empezar cuando el usuario estaba vacío',
  },
  trainer: {
    label: 'Plantilla Coach',
    className: 'bg-orange-500/15 text-orange-500',
    hint: 'Plantilla o asignación de entrenador',
  },
  template: {
    label: 'Plantilla',
    className: 'bg-sky-500/15 text-sky-500',
    hint: 'Copiada de las plantillas de exploración',
  },
  cardio: {
    label: 'Cardio libre',
    className: 'bg-emerald-500/15 text-emerald-500',
    hint: 'Sesión rápida de cardio sin rutina',
  },
  manual: {
    label: 'Manual',
    className: 'bg-black/5 dark:bg-white/10 text-text-secondary',
    hint: 'Creada manualmente por el usuario',
  },
};

const AI_ACTION_LABELS = {
  routine_generate: 'Rutina generada con IA',
  routine_analyze: 'Análisis de rutina',
  exercise_explain: 'Técnica de ejercicio',
  food_scan: 'Escáner de comida IA',
  coach_query: 'Consulta al Entrenador IA',
};

const OriginBadge = ({ origin }) => {
  const meta = ORIGIN_META[origin] || ORIGIN_META.manual;
  return (
    <span
      title={meta.hint}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black ${meta.className}`}
    >
      {origin === 'ai' && <Sparkles size={10} />}
      {origin === 'starter' && <Sprout size={10} />}
      <span>{meta.label}</span>
    </span>
  );
};

const OAUTH_PROVIDERS = [
  ['google_id', 'Google'],
  ['discord_id', 'Discord'],
  ['x_id', 'X'],
  ['github_id', 'GitHub'],
  ['spotify_id', 'Spotify'],
  ['facebook_id', 'Facebook'],
];

const formatDateShort = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatDateTimeShort = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
};

const formatDuration = (seconds) => {
  const s = Math.max(0, Number(seconds) || 0);
  if (!s) return '—';
  const mins = Math.round(s / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
};

const AdminUserDetailModal = ({ user, initialTab = 'profile', onClose, onEditUser }) => {
  useModalLock(Boolean(user));
  const [activeTab, setActiveTab] = useState(initialTab || 'profile');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detail, setDetail] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab || 'profile');
  }, [user?.id, initialTab]);

  useEffect(() => {
    if (!user?.id) return undefined;
    let cancelled = false;
    setLoading(true);
    setError(null);

    getUserDetail(user.id)
      .then((res) => {
        if (!cancelled) {
          setDetail(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'No se pudo cargar la ficha del usuario.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, reloadTick]);

  useEffect(() => {
    if (!user) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [user, onClose]);

  const mergedUser = detail?.user || user;
  const counts = {
    routines: detail?.counts?.routines ?? Number(user?.routineCount || 0),
    workouts: detail?.counts?.workouts ?? Number(user?.workoutCount || 0),
    nutrition: detail?.counts?.nutrition ?? Number(user?.nutritionCount || 0),
    ai: detail?.counts?.ai ?? Number(user?.aiCount || 0),
  };

  const nutritionByDate = useMemo(() => {
    const logs = detail?.nutritionLogs || [];
    const groups = new Map();
    for (const item of logs) {
      const key = item.log_date || 'Sin fecha';
      if (!groups.has(key)) {
        groups.set(key, {
          date: key,
          calories: 0,
          protein: 0,
          carbs: 0,
          fats: 0,
          items: [],
        });
      }
      const g = groups.get(key);
      g.calories += Number(item.calories) || 0;
      g.protein += Number(item.protein_g) || 0;
      g.carbs += Number(item.carbs_g) || 0;
      g.fats += Number(item.fats_g) || 0;
      g.items.push(item);
    }
    const waterMap = new Map(
      (detail?.waterLogs || []).map((w) => [w.log_date, Number(w.quantity_ml) || 0])
    );
    return Array.from(groups.values()).map((g) => ({
      ...g,
      waterMl: waterMap.get(g.date) ?? null,
    }));
  }, [detail]);

  if (!user) return null;

  const tabs = [
    { id: 'profile', label: 'Perfil', icon: UserIcon },
    { id: 'routines', label: `Rutinas (${counts.routines})`, icon: Dumbbell },
    { id: 'workouts', label: `Entrenos (${counts.workouts})`, icon: Activity },
    { id: 'nutrition', label: `Nutrición (${counts.nutrition})`, icon: Utensils },
    { id: 'ai', label: `IA (${counts.ai})`, icon: Bot },
  ];

  const linkedProviders = OAUTH_PROVIDERS.filter(([field]) => Boolean(mergedUser?.[field])).map(
    ([, label]) => label
  );

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[115] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-2xl bg-bg-primary border border-b-0 sm:border-b border-glass-border rounded-t-[28px] rounded-b-none sm:rounded-[28px] shadow-2xl flex flex-col max-h-[90vh] sm:max-h-[86vh] overflow-hidden animate-[slide-up_0.25s_ease-out] sm:animate-[scale-in_0.2s_ease-out]"
        >
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" />
          </div>

          {/* Header */}
          <div className="px-5 pt-3 sm:pt-5 pb-3 border-b border-black/5 dark:border-white/10 shrink-0">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <UserAvatar user={mergedUser} size={12} className="shrink-0 ring-2 ring-black/5 dark:ring-white/10" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-black text-text-primary truncate">
                      {mergedUser?.username || mergedUser?.name || 'Usuario'}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-accent/15 text-accent">
                      {mergedUser?.role || 'user'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-black/5 dark:bg-white/10 text-text-secondary">
                      Lvl {mergedUser?.level || 1}
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary truncate mt-0.5">{mergedUser?.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {typeof onEditUser === 'function' && (
                  <button
                    type="button"
                    onClick={() => onEditUser(mergedUser)}
                    className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-secondary hover:text-accent transition-colors"
                    title="Editar usuario"
                    aria-label="Editar usuario"
                  >
                    <Edit size={17} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-secondary hover:text-text-primary transition-colors"
                  aria-label="Cerrar ficha de usuario"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Tabs en 1 línea */}
            <div className="flex items-center gap-1.5 mt-3.5 overflow-x-auto no-scrollbar pb-0.5">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 transition-all ${
                      active
                        ? 'bg-accent text-accent-contrast shadow-sm'
                        : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Body (safe-bottom dentro del scroll para que ningún fondo tape contenido abajo) */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-5 pb-[calc(1.75rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-6 space-y-4 custom-scrollbar text-left">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <Spinner size={28} />
                <p className="text-xs font-semibold text-text-secondary">Cargando ficha del usuario...</p>
              </div>
            ) : error ? (
              <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-5 text-center space-y-3">
                <p className="text-sm font-bold text-red-500">{error}</p>
                <button
                  type="button"
                  onClick={() => setReloadTick((v) => v + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-accent-contrast text-xs font-bold"
                >
                  <RefreshCw size={14} />
                  Reintentar
                </button>
              </div>
            ) : activeTab === 'profile' ? (
              <div className="space-y-4">
                {/* Datos físicos */}
                <div className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-4 space-y-3">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-accent flex items-center gap-1.5">
                    <Target size={13} />
                    Perfil físico y actividad
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Objetivo</span>
                      <span className="text-xs font-extrabold text-text-primary">
                        {GOAL_LABELS[mergedUser?.goal] || mergedUser?.goal || 'Sin definir'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Edad / Género</span>
                      <span className="text-xs font-extrabold text-text-primary">
                        {mergedUser?.age ? `${mergedUser.age} años` : '—'} ·{' '}
                        {GENDER_LABELS[mergedUser?.gender] || mergedUser?.gender || '—'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Altura / Peso</span>
                      <span className="text-xs font-extrabold text-text-primary">
                        {mergedUser?.height ? `${mergedUser.height} cm` : '—'} ·{' '}
                        {mergedUser?.latestWeightKg != null ? `${mergedUser.latestWeightKg} kg` : '—'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Meta Kcal / Prot</span>
                      <span className="text-xs font-extrabold text-text-primary">
                        {mergedUser?.target_calories ? `${mergedUser.target_calories} kcal` : '—'} ·{' '}
                        {mergedUser?.target_protein ? `${mergedUser.target_protein} g P` : '—'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Racha / XP</span>
                      <span className="text-xs font-extrabold text-text-primary">
                        {mergedUser?.streak || 0} días · {mergedUser?.xp || 0} XP
                      </span>
                    </div>
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Invitaciones</span>
                      <span className="text-xs font-extrabold text-text-primary">
                        {mergedUser?.referralCount || 0}{' '}
                        {mergedUser?.referral_code ? `(${mergedUser.referral_code})` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Cuenta, entrenador y consentimientos */}
                <div className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-4 space-y-2.5">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-accent flex items-center gap-1.5">
                    <BellRing size={13} />
                    Cuenta, avisos y accesos
                  </h4>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className={`px-2.5 py-1 rounded-lg ${mergedUser?.is_verified ? 'bg-emerald-500/15 text-emerald-500' : 'bg-red-500/15 text-red-500'}`}>
                      {mergedUser?.is_verified ? 'Email verificado ✓' : 'Sin verificar'}
                    </span>
                    <span className={`px-2.5 py-1 rounded-lg ${mergedUser?.two_factor_enabled ? 'bg-emerald-500/15 text-emerald-500' : 'bg-black/5 dark:bg-white/10 text-text-secondary'}`}>
                      2FA {mergedUser?.two_factor_enabled ? 'Activo ✓' : 'Off'}
                    </span>
                    <span className={`px-2.5 py-1 rounded-lg ${mergedUser?.is_public_profile ? 'bg-sky-500/15 text-sky-500' : 'bg-black/5 dark:bg-white/10 text-text-secondary'}`}>
                      Perfil {mergedUser?.is_public_profile ? 'Público' : 'Privado'}
                    </span>
                    <span className={`px-2.5 py-1 rounded-lg ${mergedUser?.email_activity_notifications ? 'bg-sky-500/15 text-sky-500' : 'bg-black/5 dark:bg-white/10 text-text-muted'}`}>
                      Email actividad {mergedUser?.email_activity_notifications ? '✓' : 'No'}
                    </span>
                    <span className={`px-2.5 py-1 rounded-lg ${mergedUser?.email_marketing_consent ? 'bg-amber-500/15 text-amber-500' : 'bg-black/5 dark:bg-white/10 text-text-muted'}`}>
                      Email entreno {mergedUser?.email_marketing_consent ? '✓' : 'No'}
                    </span>
                    <span className={`px-2.5 py-1 rounded-lg ${mergedUser?.email_coaching_consent ? 'bg-violet-500/15 text-violet-500' : 'bg-black/5 dark:bg-white/10 text-text-muted'}`}>
                      Email coach {mergedUser?.email_coaching_consent ? '✓' : 'No'}
                    </span>
                  </div>
                  <div className="text-xs text-text-secondary space-y-1 pt-1">
                    <div>
                      <strong className="text-text-primary">Alta:</strong> {formatDateTimeShort(mergedUser?.createdAt)} ·{' '}
                      <strong className="text-text-primary">Última vez:</strong> {formatDateTimeShort(mergedUser?.lastSeen)}
                    </div>
                    <div>
                      <strong className="text-text-primary">Zona horaria:</strong> {mergedUser?.timezone || 'Europe/Madrid'}
                      {mergedUser?.training_reminder_hour != null ? ` · Recordatorio ${String(mergedUser.training_reminder_hour).padStart(2, '0')}:00` : ''}
                    </div>
                    {mergedUser?.trainer && (
                      <div>
                        <strong className="text-text-primary">
                          {mergedUser.trainer.relationship === 'assigned' ? 'Entrenador asignado:' : 'Consulta (lead):'}
                        </strong>{' '}
                        @{mergedUser.trainer.username || mergedUser.trainer.name}
                      </div>
                    )}
                    {linkedProviders.length > 0 && (
                      <div>
                        <strong className="text-text-primary">OAuth vinculado:</strong> {linkedProviders.join(', ')}
                      </div>
                    )}
                  </div>
                </div>

                {/* Acercamiento inicial y uso de IA */}
                <div className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-accent flex items-center gap-1.5">
                      <Sprout size={13} />
                      Acercamiento inicial y actividad IA
                    </h4>
                    <button
                      type="button"
                      onClick={() => setActiveTab('ai')}
                      className="text-[11px] font-black text-fuchsia-600 dark:text-fuchsia-400 hover:underline"
                    >
                      Ver detalle IA →
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className={`px-2.5 py-1 rounded-lg ${(detail?.originSummary?.routines?.starter || 0) > 0 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-black/5 dark:bg-white/10 text-text-muted'}`}>
                      Acercamiento inicial: {detail?.originSummary?.routines?.starter || 0} rut.
                    </span>
                    <span className={`px-2.5 py-1 rounded-lg ${(detail?.originSummary?.routines?.ai || 0) > 0 ? 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400' : 'bg-black/5 dark:bg-white/10 text-text-muted'}`}>
                      Rutinas IA: {detail?.originSummary?.routines?.ai || 0}
                    </span>
                    <span className={`px-2.5 py-1 rounded-lg ${counts.ai > 0 ? 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400' : 'bg-black/5 dark:bg-white/10 text-text-muted'}`}>
                      Acciones IA: {counts.ai}
                    </span>
                    {Number(detail?.aiActivity?.todayCount || 0) > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-accent/15 text-accent">
                        Hoy con IA: {detail.aiActivity.todayCount}
                      </span>
                    )}
                  </div>
                </div>

                {/* Sesiones recientes */}
                {Array.isArray(detail?.sessions) && detail.sessions.length > 0 && (
                  <div className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-4 space-y-2.5">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-accent flex items-center gap-1.5">
                      <Smartphone size={13} />
                      Dispositivos y versiones recientes
                    </h4>
                    <div className="space-y-1.5">
                      {detail.sessions.map((s, idx) => (
                        <div
                          key={`${s.device_type}-${s.app_version}-${idx}`}
                          className="flex items-center justify-between gap-2 text-xs rounded-xl bg-bg-primary/70 px-3 py-2 border border-black/5 dark:border-white/5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold text-text-primary uppercase">{s.device_type || 'web'}</span>
                            {s.app_os && <span className="text-text-muted">{s.app_os}</span>}
                            {s.app_version && (
                              <span className="px-1.5 py-0.5 rounded bg-accent/15 text-accent text-[10px] font-black">
                                v{s.app_version}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-text-muted shrink-0">{formatDateTimeShort(s.last_active)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : activeTab === 'routines' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-black/5 dark:bg-white/5 px-3.5 py-2.5 text-[11px] font-bold">
                  <span className="text-text-secondary mr-1">Origen:</span>
                  <span className="px-2 py-0.5 rounded-md bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400">
                    Con IA: {detail?.originSummary?.routines?.ai || 0}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    Acercamiento: {detail?.originSummary?.routines?.starter || 0}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-text-secondary">
                    Manual: {detail?.originSummary?.routines?.manual || 0}
                  </span>
                  {(detail?.originSummary?.routines?.trainer || 0) > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-500">
                      Coach: {detail.originSummary.routines.trainer}
                    </span>
                  )}
                  {(detail?.originSummary?.routines?.template || 0) > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-500">
                      Plantilla: {detail.originSummary.routines.template}
                    </span>
                  )}
                </div>

                {!detail?.routines?.length ? (
                  <div className="rounded-2xl bg-black/5 dark:bg-white/5 p-6 text-center space-y-1.5">
                    <p className="text-sm font-bold text-text-primary">Sin rutinas todavía</p>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Cuando el usuario está vacío y completa el onboarding se genera el plan de acercamiento inicial automáticamente, o puede crear sus propias rutinas manuales o con IA.
                    </p>
                  </div>
                ) : (
                  detail.routines.map((routine) => (
                    <div
                      key={routine.id}
                      className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h5 className="font-extrabold text-sm text-text-primary">{routine.name}</h5>
                            <OriginBadge origin={routine.origin} />
                            {routine.folder && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-500/15 text-sky-500">
                                {routine.folder}
                              </span>
                            )}
                          </div>
                          {routine.origin === 'starter' && (
                            <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                              Info de acercamiento inicial generada al estar vacío para que el usuario empiece.
                            </p>
                          )}
                          {routine.origin === 'ai' && (
                            <p className="text-[11px] font-semibold text-fuchsia-600 dark:text-fuchsia-400 mt-1">
                              Diseñada mediante el generador de rutinas con IA.
                            </p>
                          )}
                          {routine.description && (
                            <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">{routine.description}</p>
                          )}
                        </div>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-black/5 dark:bg-white/10 text-text-secondary shrink-0">
                          {VISIBILITY_LABELS[routine.visibility] || routine.visibility}
                        </span>
                      </div>

                      {routine.exercises?.length > 0 ? (
                        <div className="space-y-1.5 pt-1 border-t border-black/5 dark:border-white/5">
                          {routine.exercises.map((ex) => (
                            <div
                              key={ex.id}
                              className="flex items-center justify-between gap-2 text-xs rounded-xl bg-bg-primary/70 px-3 py-1.5 border border-black/5 dark:border-white/5"
                            >
                              <span className="font-semibold text-text-primary truncate">{ex.name}</span>
                              <span className="text-[11px] font-bold text-text-secondary shrink-0">
                                {ex.sets} × {ex.reps}
                                {ex.muscle_group ? ` · ${ex.muscle_group}` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-text-muted italic">Sin ejercicios añadidos.</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            ) : activeTab === 'workouts' ? (
              <div className="space-y-3">
                {!detail?.workouts?.length ? (
                  <div className="rounded-2xl bg-black/5 dark:bg-white/5 p-6 text-center space-y-1.5">
                    <p className="text-sm font-bold text-text-primary">Sin entrenamientos registrados</p>
                    <p className="text-xs text-text-secondary">
                      {(detail?.originSummary?.routines?.starter || 0) > 0
                        ? 'Tiene rutinas de acercamiento inicial listas, pero todavía no ha completado su primera sesión.'
                        : 'No hay entrenamientos registrados ni sesiones rápidas para este usuario.'}
                    </p>
                  </div>
                ) : (
                  detail.workouts.map((w) => {
                    const summary = w.notesSummary;
                    const isCardio = Boolean(summary?.isCardio);
                    const distText =
                      summary?.distanceMeters >= 1000
                        ? `${(summary.distanceMeters / 1000).toFixed(2)} km`
                        : summary?.distanceMeters > 0
                        ? `${summary.distanceMeters} m`
                        : null;

                    return (
                      <div
                        key={w.id}
                        className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h5 className="font-extrabold text-sm text-text-primary">{w.routine_name}</h5>
                              {w.origin && <OriginBadge origin={w.origin} />}
                              {isCardio && w.origin !== 'cardio' && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-500">
                                  Cardio
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-text-secondary">
                              {formatDateTimeShort(w.workout_date)} · {formatDuration(w.duration_seconds)}
                              {w.calories_burned ? ` · ${w.calories_burned} kcal` : ''}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-black/5 dark:bg-white/10 text-text-secondary shrink-0">
                            {VISIBILITY_LABELS[w.visibility] || w.visibility}
                          </span>
                        </div>

                        {isCardio && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold pt-1">
                            {distText && (
                              <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-500">{distText}</span>
                            )}
                            {summary?.laps > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-500">
                                {summary.laps} largos
                              </span>
                            )}
                            {summary?.sessionContext && (
                              <span className="px-2 py-0.5 rounded-md bg-accent/15 text-accent">
                                {CONTEXT_LABELS[summary.sessionContext] || summary.sessionContext}
                              </span>
                            )}
                            {summary?.rpe != null && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-500">
                                RPE {summary.rpe}/10
                              </span>
                            )}
                            {summary?.hasGpsRoute && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500">Ruta GPS</span>
                            )}
                            {summary?.note && (
                              <p className="w-full text-xs font-medium text-text-secondary italic mt-1">
                                “{summary.note}”
                              </p>
                            )}
                          </div>
                        )}

                        {!isCardio && summary?.text && (
                          <p className="text-xs text-text-secondary italic">{summary.text}</p>
                        )}

                        {w.details?.length > 0 && (
                          <div className="space-y-1 pt-1.5 border-t border-black/5 dark:border-white/5">
                            {w.details.map((det) => (
                              <div
                                key={det.id}
                                className="flex items-center justify-between gap-2 text-xs rounded-xl bg-bg-primary/70 px-3 py-1.5 border border-black/5 dark:border-white/5"
                              >
                                <span className="font-semibold text-text-primary truncate">{det.exercise_name}</span>
                                <span className="text-[11px] font-bold text-text-secondary shrink-0">
                                  {det.setsCount} ser.
                                  {det.best_set_weight ? ` · Máx ${Number(det.best_set_weight)} kg` : ''}
                                  {det.estimated_1rm ? ` · 1RM ${Number(det.estimated_1rm)} kg` : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ) : activeTab === 'nutrition' ? (
              <div className="space-y-3">
                {nutritionByDate.length === 0 ? (
                  <div className="rounded-2xl bg-black/5 dark:bg-white/5 p-6 text-center space-y-1.5">
                    <p className="text-sm font-bold text-text-primary">Sin comidas registradas</p>
                    <p className="text-xs text-text-secondary">
                      Aún no ha registrado comidas manualmente ni mediante el escáner nutricional con IA.
                    </p>
                  </div>
                ) : (
                  nutritionByDate.map((day) => (
                    <div
                      key={day.date}
                      className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-extrabold text-sm text-text-primary">{formatDateShort(day.date)}</span>
                        <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-black">
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-500">
                            {Math.round(day.calories)} kcal
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-500">
                            P {Math.round(day.protein)}g
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500">
                            C {Math.round(day.carbs)}g
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-500">
                            G {Math.round(day.fats)}g
                          </span>
                          {day.waterMl != null && day.waterMl > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-500">
                              💧 {day.waterMl} ml
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-1 border-t border-black/5 dark:border-white/5">
                        {day.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 text-xs rounded-xl bg-bg-primary/70 px-3 py-1.5 border border-black/5 dark:border-white/5"
                          >
                            <div className="min-w-0 flex-1 flex items-center gap-1.5">
                              <span className="text-[10px] font-black uppercase text-accent shrink-0">
                                {MEAL_LABELS[item.meal_type] || item.meal_type}
                              </span>
                              <span className="font-semibold text-text-primary truncate">{item.description}</span>
                              {item.origin === 'ai' && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-fuchsia-500/15 text-fuchsia-500 shrink-0">
                                  IA
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-bold text-text-secondary shrink-0">
                              {Math.round(Number(item.calories) || 0)} kcal
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-4 space-y-3">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-fuchsia-600 dark:text-fuchsia-400 flex items-center gap-1.5">
                    <Bot size={13} />
                    Resumen de uso de IA
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Total IA</span>
                      <span className="text-xs font-extrabold text-text-primary">{counts.ai} acciones</span>
                    </div>
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Consultas hoy</span>
                      <span className="text-xs font-extrabold text-text-primary">
                        {detail?.aiActivity?.todayCount || 0} {mergedUser?.role === 'admin' ? '(∞)' : '/ 5'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Rutinas con IA</span>
                      <span className="text-xs font-extrabold text-text-primary">
                        {detail?.aiActivity?.aiRoutinesCount || 0}
                      </span>
                    </div>
                    <div className="rounded-xl bg-bg-primary/70 p-2.5 border border-black/5 dark:border-white/5">
                      <span className="block text-[10px] font-bold uppercase text-text-muted">Último uso IA</span>
                      <span className="text-xs font-extrabold text-text-primary">
                        {formatDateShort(detail?.aiActivity?.lastActivityAt)}
                      </span>
                    </div>
                  </div>
                </div>

                {Array.isArray(detail?.aiActivity?.challenges) && detail.aiActivity.challenges.length > 0 && (
                  <div className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-4 space-y-2">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-accent">
                      Actividad IA acumulada (retos e hitos)
                    </h4>
                    <div className="space-y-1.5">
                      {detail.aiActivity.challenges.map((ch) => (
                        <div
                          key={ch.challengeId}
                          className="flex items-center justify-between gap-2 text-xs rounded-xl bg-bg-primary/70 px-3 py-2 border border-black/5 dark:border-white/5"
                        >
                          <span className="font-bold text-text-primary">{ch.label}</span>
                          <span className="text-[11px] font-black text-fuchsia-600 dark:text-fuchsia-400 shrink-0">
                            {ch.progress} {ch.progress === 1 ? 'vez' : 'veces'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-text-secondary px-1">
                    Historial detallado de peticiones con IA ({detail?.aiActivity?.logs?.length || 0})
                  </h4>
                  {!detail?.aiActivity?.logs?.length ? (
                    <div className="rounded-2xl bg-black/5 dark:bg-white/5 p-6 text-center space-y-1.5">
                      <p className="text-sm font-bold text-text-primary">
                        {counts.ai > 0 ? 'Uso previo registrado por contador/retos' : 'Este usuario aún no ha usado la IA'}
                      </p>
                      <p className="text-xs text-text-secondary leading-relaxed">
                        {counts.ai > 0
                          ? 'Las próximas consultas, análisis de rutinas, explicaciones o escaneos de comida quedarán guardados aquí con el prompt exacto y el resultado.'
                          : 'Cuando genere una rutina con IA, pida análisis, explicaciones técnicas o escanee comida, aparecerá aquí todo lo que hace.'}
                      </p>
                    </div>
                  ) : (
                    detail.aiActivity.logs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400">
                              {AI_ACTION_LABELS[log.action_type] || log.title}
                            </span>
                            {log.model_used && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-black/5 dark:bg-white/10 text-text-muted">
                                {log.model_used}
                              </span>
                            )}
                            {log.status === 'rejected' && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-500">
                                Rechazada
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-text-muted shrink-0">
                            {formatDateTimeShort(log.created_at)}
                          </span>
                        </div>
                        {log.prompt_preview && (
                          <div className="text-xs text-text-primary bg-bg-primary/70 rounded-xl px-3 py-2 border border-black/5 dark:border-white/5">
                            <span className="text-[10px] font-black uppercase text-text-muted block mb-0.5">Qué pidió:</span>
                            <p className="leading-snug">{log.prompt_preview}</p>
                          </div>
                        )}
                        {log.response_preview && (
                          <div className="text-xs text-text-secondary bg-bg-primary/50 rounded-xl px-3 py-2 border border-black/5 dark:border-white/5">
                            <span className="text-[10px] font-black uppercase text-fuchsia-600 dark:text-fuchsia-400 block mb-0.5">Respuesta IA:</span>
                            <p className="leading-snug">{log.response_preview}</p>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};

export default AdminUserDetailModal;
