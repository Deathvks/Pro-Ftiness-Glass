/* frontend/src/components/Dashboard/ActivationSection.jsx */
import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  Flame,
  Gift,
  HeartPulse,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Target,
  Utensils,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FaDumbbell } from 'react-icons/fa6';
import GlassCard from '../GlassCard';
import apiClient from '../../services/apiClient';
import { useToast } from '../../hooks/useToast';
import useAppStore from '../../store/useAppStore';

let _activationCache = { key: null, ts: 0, data: null };
const CACHE_TTL_MS = 45000;

const getDismissKey = (userId) => `pfg_activation_dismissed_${userId}`;

export default function ActivationSection({
  userProfile,
  routines = [],
  workoutLog = [],
  nutritionLog = [],
  activeWorkout = null,
  completedRoutineIdsToday = [],
  startWorkout,
  setView,
}) {
  const { t } = useTranslation();
  const { addToast } = useToast();
  const userId = userProfile?.id;

  const cacheKey = `${userId || ''}|${workoutLog.length}|${routines.length}|${nutritionLog.length}|${userProfile?.goal || ''}|${userProfile?.activity_level || ''}`;

  const [data, setData] = useState(() =>
    _activationCache.key === cacheKey ? _activationCache.data : null
  );
  const [claiming, setClaiming] = useState(false);
  const [starting, setStarting] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    if (!userId || typeof localStorage === 'undefined') return false;
    return localStorage.getItem(getDismissKey(userId)) === '1';
  });

  useEffect(() => {
    if (!userId || typeof localStorage === 'undefined') return;
    setDismissed(localStorage.getItem(getDismissKey(userId)) === '1');
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    const now = Date.now();
    if (_activationCache.key === cacheKey && now - _activationCache.ts < CACHE_TTL_MS && _activationCache.data) {
      setData(_activationCache.data);
      return undefined;
    }

    const load = async () => {
      try {
        const res = await apiClient('/gamification/activation');
        if (!active || !res) return;
        _activationCache = { key: cacheKey, ts: Date.now(), data: res };
        setData(res);
      } catch {
        // Silencioso: el fallback local de rutinas cubre la tarjeta "Hoy te toca"
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [userId, cacheKey]);

  const fallbackTodayRoutine = useMemo(() => {
    if (!Array.isArray(routines) || routines.length === 0) return null;
    const completedSet = new Set((completedRoutineIdsToday || []).map((id) => String(id)));
    const next = routines.find((r) => !completedSet.has(String(r.id))) || routines[0];
    return {
      id: next.id,
      name: next.name,
      description: next.description || null,
      reason: 'fallback',
      reasonLabel: completedSet.has(String(next.id))
        ? t('Ya completada hoy', { defaultValue: 'Ya completada hoy' })
        : t('Recomendada para hoy', { defaultValue: 'Recomendada para hoy' }),
      completedToday: completedSet.has(String(next.id)),
      isTrainerAssigned: false,
    };
  }, [routines, completedRoutineIdsToday, t]);

  const todayRoutine = data?.todayRoutine || fallbackTodayRoutine;
  const isCompletedToday = Boolean(
    todayRoutine &&
      (todayRoutine.completedToday ||
        (completedRoutineIdsToday || []).some((id) => String(id) === String(todayRoutine.id)))
  );

  const activation = data?.activation || null;
  const showChecklist = Boolean(
    activation &&
      activation.visible &&
      !activation.bonusClaimed &&
      (!dismissed || activation.canClaim)
  );

  const resolveRoutineObject = (routineMeta) => {
    if (!routineMeta) return null;
    return (
      routines.find((r) => String(r.id) === String(routineMeta.id)) || {
        id: routineMeta.id,
        name: routineMeta.name,
        description: routineMeta.description || '',
      }
    );
  };

  const handleStartTodayRoutine = async () => {
    if (starting) return;
    if (activeWorkout) {
      setView('workout');
      return;
    }
    const target = resolveRoutineObject(todayRoutine);
    if (!target) {
      setView('routines', { openCreate: true, actionTs: Date.now() });
      return;
    }
    setStarting(true);
    try {
      await startWorkout(target);
      setView('workout');
    } finally {
      setStarting(false);
    }
  };

  const handleItemAction = (action) => {
    switch (action) {
      case 'start_routine':
        void handleStartTodayRoutine();
        break;
      case 'nutrition':
        setView('nutrition');
        break;
      case 'profile':
        setView('physicalProfileEditor');
        break;
      case 'routines':
      default:
        setView('routines', { openCreate: routines.length === 0, actionTs: Date.now() });
        break;
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    if (userId && typeof localStorage !== 'undefined') {
      localStorage.setItem(getDismissKey(userId), '1');
    }
  };

  const handleClaimBonus = async () => {
    if (claiming || !activation?.canClaim) return;
    setClaiming(true);
    try {
      const res = await apiClient('/gamification/activation/claim', {
        method: 'POST',
        queueWhenOffline: false,
      });
      if (res?.claimed) {
        _activationCache = {
          key: cacheKey,
          ts: Date.now(),
          data: {
            ...data,
            activation: {
              ...activation,
              visible: false,
              bonusClaimed: true,
              canClaim: false,
            },
          },
        };
        setData(_activationCache.data);
        useAppStore.setState((state) => ({
          gamification: {
            ...(state.gamification || {}),
            xp: res.xp ?? state.gamification?.xp,
            level: res.level ?? state.gamification?.level,
          },
        }));
        addToast(
          t('¡Reto completado! Has ganado +{{xp}} XP', {
            xp: res.xpAdded || activation.bonusXp,
            defaultValue: `¡Reto completado! Has ganado +${res.xpAdded || activation.bonusXp} XP`,
          }),
          'success'
        );
      }
    } catch (err) {
      addToast(
        err?.message || t('No se pudo reclamar la recompensa ahora.', { defaultValue: 'No se pudo reclamar la recompensa ahora.' }),
        'error'
      );
    } finally {
      setClaiming(false);
    }
  };

  const isZeroWorkouts = !workoutLog || workoutLog.length === 0;
  const showTodayHero = !activeWorkout && (todayRoutine || isZeroWorkouts);
  const nextPrTargets = Array.isArray(data?.nextPrTargets) ? data.nextPrTargets : [];
  const primaryTarget = nextPrTargets[0] || null;
  const muscleRecovery = data?.muscleRecovery || null;
  const showRecoveryCard = Boolean(muscleRecovery && muscleRecovery.hasData && Array.isArray(muscleRecovery.groups) && muscleRecovery.groups.length > 0);
  const showTargetsCard = nextPrTargets.length > 0;
  const showPassiveRow = showTargetsCard || showRecoveryCard;
  const streakProtection = data?.streakProtection || null;
  const streakRecovery = streakProtection?.recovery || null;
  const showStreakCard = Boolean(
    streakProtection &&
      (streakRecovery ||
        streakProtection.shieldEarned ||
        streakProtection.currentStreak > 0 ||
        streakProtection.sessionsThisWeek > 0)
  );

  if (!showTodayHero && !showChecklist && !showPassiveRow && !showStreakCard) {
    return null;
  }

  const progressPct = activation
    ? Math.round((activation.completedCount / Math.max(1, activation.totalCount)) * 100)
    : 0;

  return (
    <div className="space-y-4 mb-8">
      {showTodayHero && (
        <div className="flex items-center gap-2 px-1 -mb-1.5">
          <FaDumbbell size={12} className="text-accent shrink-0" />
          <span className="text-[11px] font-black uppercase tracking-[0.14em] text-text-secondary">
            {t('Plan de hoy', { defaultValue: 'Plan de hoy' })}
          </span>
        </div>
      )}
      {showTodayHero && (
        <GlassCard className="glass relative p-5 sm:p-6 rounded-[28px] overflow-hidden border border-accent-border bg-accent-transparent shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div
                className={`w-12 h-12 rounded-[18px] flex items-center justify-center shrink-0 shadow-md ${
                  isCompletedToday
                    ? 'bg-emerald-500 text-white shadow-emerald-500/20'
                    : 'bg-accent text-accent-contrast shadow-accent/25'
                }`}
              >
                {isCompletedToday ? <CheckCircle2 size={24} /> : <Sparkles size={22} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-accent-transparent border border-accent-border text-accent">
                    {isCompletedToday
                      ? t('¡Completado hoy!', { defaultValue: '¡Completado hoy!' })
                      : isZeroWorkouts
                      ? t('Tu primer paso hoy', { defaultValue: 'Tu primer paso hoy' })
                      : t('Hoy te toca', { defaultValue: 'Hoy te toca' })}
                  </span>
                  {todayRoutine?.isTrainerAssigned && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/5 dark:bg-white/10 text-text-secondary">
                      {t('Plan de tu entrenador', { defaultValue: 'Plan de tu entrenador' })}
                    </span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-black text-text-primary leading-snug break-words">
                  {todayRoutine
                    ? todayRoutine.name
                    : t('Empieza en menos de 1 minuto', { defaultValue: 'Empieza en menos de 1 minuto' })}
                </h2>
                <p className="text-xs sm:text-sm text-text-secondary font-medium mt-0.5 leading-relaxed">
                  {todayRoutine
                    ? isCompletedToday
                      ? t('Buen trabajo. Puedes descansar o iniciar otra sesión cuando quieras.', {
                          defaultValue: 'Buen trabajo. Puedes descansar o iniciar otra sesión cuando quieras.',
                        })
                      : todayRoutine.reasonLabel
                    : t('Crea tu primera rutina, importa tu historial desde Hevy o Strong o registra tu primera comida.', {
                        defaultValue:
                          'Crea tu primera rutina, importa tu historial desde Hevy o Strong o registra tu primera comida.',
                      })}
                </p>
                {todayRoutine && !isCompletedToday && primaryTarget && (
                  <div className="mt-2 inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] border border-glass-border max-w-full">
                    <Target size={12} className="text-accent shrink-0" />
                    <span className="text-[11px] font-semibold text-text-secondary">
                      {t('Meta:', { defaultValue: 'Meta:' })}
                    </span>
                    <span className="text-[11px] font-black text-text-primary break-words">
                      {primaryTarget.exerciseName} {primaryTarget.targetDisplay}
                    </span>
                    <span className="text-[10px] font-black text-accent">
                      ({primaryTarget.deltaLabel})
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
              {todayRoutine ? (
                <button
                  type="button"
                  disabled={starting}
                  onClick={handleStartTodayRoutine}
                  className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-accent text-accent-contrast font-black text-sm shadow-md shadow-accent/25 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {starting ? <Loader2 size={15} className="animate-spin" /> : <Play size={14} fill="currentColor" />}
                  <span>
                    {isCompletedToday
                      ? t('Repetir sesión', { defaultValue: 'Repetir sesión' })
                      : isZeroWorkouts
                      ? t('Empezar primer entreno', { defaultValue: 'Empezar primer entreno' })
                      : t('Empezar ahora', { defaultValue: 'Empezar ahora' })}
                  </span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setView('routines', { openCreate: true, actionTs: Date.now() })}
                    className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-accent text-accent-contrast font-black text-sm shadow-md shadow-accent/25 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus size={16} strokeWidth={2.5} />
                    <span>{t('Crear primera rutina', { defaultValue: 'Crear primera rutina' })}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('routines', { openImport: true, actionTs: Date.now() })}
                    className="w-full sm:w-auto px-4 py-3 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-primary font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet size={15} className="text-accent" />
                    <span>{t('Importar Hevy / Strong', { defaultValue: 'Importar Hevy / Strong' })}</span>
                  </button>
                </>
              )}

              {isZeroWorkouts && (
                <button
                  type="button"
                  onClick={() => setView('nutrition')}
                  className="w-full sm:w-auto px-4 py-3 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-primary font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Utensils size={14} className="text-accent" />
                  <span>
                    {nutritionLog && nutritionLog.length > 0
                      ? t('Ver nutrición de hoy', { defaultValue: 'Ver nutrición de hoy' })
                      : t('Primera comida', { defaultValue: 'Primera comida' })}
                  </span>
                </button>
              )}
            </div>
          </div>
        </GlassCard>
      )}

      {showStreakCard && (
        streakRecovery ? (
          <GlassCard className="glass relative p-4 sm:p-5 rounded-[26px] border border-amber-500/35 bg-amber-500/[0.08] shadow-sm min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/35 flex items-center justify-center text-amber-500 shrink-0">
                  <RotateCcw size={19} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-600 dark:text-amber-400">
                      {t('Segunda oportunidad', { defaultValue: 'Segunda oportunidad' })}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-text-secondary">
                      <Clock size={11} />
                      {streakRecovery.hoursLeft <= 24
                        ? t('Quedan {{n}} h', { n: streakRecovery.hoursLeft, defaultValue: `Quedan ${streakRecovery.hoursLeft} h` })
                        : streakRecovery.daysLeft === 1
                        ? t('Queda 1 día', { defaultValue: 'Queda 1 día' })
                        : t('Quedan {{n}} días', { n: streakRecovery.daysLeft, defaultValue: `Quedan ${streakRecovery.daysLeft} días` })}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-text-primary leading-snug">
                    {t('Recupera tu racha de {{n}} días', {
                      n: streakRecovery.lostStreak,
                      defaultValue: `Recupera tu racha de ${streakRecovery.lostStreak} días`,
                    })}
                  </h3>
                  <p className="text-xs text-text-secondary font-medium mt-0.5 leading-relaxed">
                    {t('Completa {{target}} sesiones en días distintos para restaurarla ({{done}}/{{target}}).', {
                      done: streakRecovery.sessionsDone,
                      target: streakRecovery.sessionsTarget,
                      defaultValue: `Completa ${streakRecovery.sessionsTarget} sesiones en días distintos para restaurarla (${streakRecovery.sessionsDone}/${streakRecovery.sessionsTarget}).`,
                    })}
                  </p>
                  <div className="w-full max-w-xs h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden mt-2">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.round((streakRecovery.sessionsDone / Math.max(1, streakRecovery.sessionsTarget)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {!activeWorkout && (
                <button
                  type="button"
                  disabled={starting}
                  onClick={handleStartTodayRoutine}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs sm:text-sm shadow-sm hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-60"
                >
                  <Play size={13} fill="currentColor" />
                  <span>{t('Entrenar hoy', { defaultValue: 'Entrenar hoy' })}</span>
                </button>
              )}
            </div>
          </GlassCard>
        ) : (
          <GlassCard
            className={`glass relative p-4 sm:p-5 rounded-[26px] border shadow-sm min-w-0 ${
              streakProtection.shieldEarned
                ? 'border-emerald-500/35 bg-emerald-500/[0.08]'
                : 'border-glass-border'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                    streakProtection.shieldEarned
                      ? 'bg-emerald-500/20 border-emerald-500/35 text-emerald-500'
                      : 'bg-accent-transparent border-accent-border text-accent'
                  }`}
                >
                  {streakProtection.shieldEarned ? <ShieldCheck size={20} /> : <Shield size={19} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-black text-text-primary leading-tight">
                      {streakProtection.shieldEarned
                        ? t('Escudo semanal activo', { defaultValue: 'Escudo semanal activo' })
                        : t('Escudo semanal: {{done}}/{{target}}', {
                            done: streakProtection.sessionsThisWeek,
                            target: streakProtection.weeklyTarget,
                            defaultValue: `Escudo semanal: ${streakProtection.sessionsThisWeek}/${streakProtection.weeklyTarget}`,
                          })}
                    </h3>
                    {streakProtection.shieldEarned ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                        {t('Racha protegida', { defaultValue: 'Racha protegida' })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black bg-black/5 dark:bg-white/10 text-text-secondary tabular-nums">
                        {streakProtection.sessionsToShield === 1
                          ? t('Falta 1 sesión', { defaultValue: 'Falta 1 sesión' })
                          : t('Faltan {{n}}', { n: streakProtection.sessionsToShield, defaultValue: `Faltan ${streakProtection.sessionsToShield}` })}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-secondary font-medium mt-0.5 leading-snug">
                    {streakProtection.shieldEarned
                      ? t('Has cumplido tu objetivo semanal ({{done}}/{{target}}). Tu racha no se romperá si descansas.', {
                          done: streakProtection.sessionsThisWeek,
                          target: streakProtection.weeklyTarget,
                          defaultValue: `Has cumplido tu objetivo semanal (${streakProtection.sessionsThisWeek}/${streakProtection.weeklyTarget}). Tu racha no se romperá si descansas.`,
                        })
                      : t('Completa tu objetivo semanal para blindar tu racha ante días de descanso.', {
                          defaultValue: 'Completa tu objetivo semanal para blindar tu racha ante días de descanso.',
                        })}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:max-w-[180px] w-full sm:w-auto shrink-0">
                {Array.from({ length: Math.min(7, Math.max(1, streakProtection.weeklyTarget)) }).map((_, idx) => {
                  const filled = idx < streakProtection.sessionsThisWeek;
                  return (
                    <div
                      key={idx}
                      className={`h-2 flex-1 rounded-full transition-all duration-300 ${
                        filled
                          ? streakProtection.shieldEarned
                            ? 'bg-emerald-500'
                            : 'bg-accent'
                          : 'bg-black/10 dark:bg-white/10'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </GlassCard>
        )
      )}

      {showPassiveRow && (
        <div
          className={`grid gap-4 ${
            showTargetsCard && showRecoveryCard ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {showTargetsCard && (
            <GlassCard className="glass p-4 sm:p-5 rounded-[26px] border border-glass-border shadow-sm min-w-0 flex flex-col h-full">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-accent-transparent border border-accent-border flex items-center justify-center text-accent shrink-0">
                    <Target size={16} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-text-primary leading-tight">
                      {t('Tu próximo objetivo', { defaultValue: 'Tu próximo objetivo' })}
                    </h3>
                    <p className="text-[11px] text-text-secondary font-medium leading-tight mt-0.5">
                      {primaryTarget?.fromTodayRoutine
                        ? t('Basado en tu rutina de hoy', { defaultValue: 'Basado en tu rutina de hoy' })
                        : t('Basado en tus últimas sesiones', { defaultValue: 'Basado en tus últimas sesiones' })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col flex-1 justify-center gap-2">
                {nextPrTargets.map((item) => (
                  <div
                    key={item.exerciseName}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2.5 rounded-2xl border border-glass-border bg-black/[0.025] dark:bg-white/[0.04]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-[13px] font-bold text-text-primary leading-snug break-words">
                        {item.exerciseName}
                      </div>
                      <div className="text-[11px] text-text-secondary font-medium mt-0.5">
                        {t('Última:', { defaultValue: 'Última:' })} {item.lastDisplay}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2.5 py-1 rounded-xl bg-accent-transparent border border-accent-border text-[11px] font-black text-accent whitespace-nowrap">
                        {item.targetDisplay}
                      </span>
                      <span className="px-2 py-1 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-[10px] font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {item.deltaLabel}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}

          {showRecoveryCard && (
            <GlassCard className="glass p-4 sm:p-5 rounded-[26px] border border-glass-border shadow-sm min-w-0 flex flex-col h-full">
              <div className="flex items-start gap-2.5 mb-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-500 shrink-0">
                  <HeartPulse size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-text-primary leading-tight">
                    {t('Recuperación muscular', { defaultValue: 'Recuperación muscular' })}
                  </h3>
                  <p className="text-xs text-text-secondary font-medium mt-0.5 leading-snug">
                    {muscleRecovery.summaryLine}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 auto-rows-fr gap-2.5 flex-1">
                {muscleRecovery.groups.map((group) => {
                  const isReady = group.status === 'ready';
                  const isRecovering = group.status === 'recovering';
                  const barColor = isReady
                    ? 'bg-emerald-500'
                    : isRecovering
                    ? 'bg-amber-500'
                    : 'bg-rose-500';
                  const textColor = isReady
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : isRecovering
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400';
                  const badgeBorder = isReady
                    ? 'border-emerald-500/25 bg-emerald-500/[0.08]'
                    : isRecovering
                    ? 'border-amber-500/25 bg-amber-500/[0.08]'
                    : 'border-rose-500/25 bg-rose-500/[0.08]';

                  return (
                    <div
                      key={group.key}
                      className={`p-3 sm:p-3.5 rounded-2xl border ${badgeBorder} min-w-0 flex flex-col justify-center gap-2.5`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-text-primary truncate">
                          {group.label}
                        </span>
                        <span className={`text-xs font-black tabular-nums ${textColor}`}>
                          {group.recoveryPct}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                          style={{ width: `${group.recoveryPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {showChecklist && (
        <GlassCard className="glass relative p-4 sm:p-5 rounded-[28px] overflow-hidden border border-glass-border shadow-sm">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-accent-transparent border border-accent-border flex items-center justify-center text-accent shrink-0">
                <Flame size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm sm:text-base font-black text-text-primary leading-tight">
                    {t('Checklist de primeros 7 días', { defaultValue: 'Checklist de primeros 7 días' })}
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-500 border border-amber-500/25">
                    <Gift size={10} />+{activation.bonusXp} XP
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-text-secondary font-medium mt-0.5 flex items-center gap-1.5">
                  <span>
                    {activation.completedCount}/{activation.totalCount}{' '}
                    {t('completados', { defaultValue: 'completados' })}
                  </span>
                  {activation.daysLeft > 0 && !activation.canClaim && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} />
                        {activation.daysLeft === 1
                          ? t('Queda 1 día', { defaultValue: 'Queda 1 día' })
                          : t('Quedan {{n}} días', { n: activation.daysLeft, defaultValue: `Quedan ${activation.daysLeft} días` })}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {!activation.canClaim && (
              <button
                type="button"
                onClick={handleDismiss}
                aria-label={t('Ocultar checklist', { defaultValue: 'Ocultar checklist' })}
                className="w-8 h-8 rounded-full flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="w-full h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden mb-3.5">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
            {activation.items.map((item) => {
              const isChallenge = item.id === 'starter_challenge';
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.done}
                  onClick={() => handleItemAction(item.action)}
                  className={`w-full text-left px-3 py-2.5 rounded-2xl border transition-all flex items-center gap-2.5 min-w-0 ${
                    item.done
                      ? 'bg-emerald-500/10 border-emerald-500/25 cursor-default'
                      : 'bg-black/[0.03] dark:bg-white/[0.04] border-glass-border hover:border-accent-border hover:bg-accent-transparent cursor-pointer'
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      item.done
                        ? 'bg-emerald-500 text-white'
                        : 'border border-glass-border bg-black/5 dark:bg-white/5 text-text-secondary'
                    }`}
                  >
                    {item.done ? <Check size={13} strokeWidth={3} /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-bold leading-snug break-words ${
                        item.done ? 'text-text-secondary line-through' : 'text-text-primary'
                      }`}
                    >
                      {item.title}
                    </div>
                    {isChallenge && (
                      <div className="text-[10px] font-bold text-accent mt-0.5">
                        {item.progress}/{item.target} {t('sesiones', { defaultValue: 'sesiones' })}
                      </div>
                    )}
                  </div>
                  {!item.done && <ChevronRight size={14} className="text-text-secondary shrink-0" />}
                </button>
              );
            })}
          </div>

          {activation.canClaim && (
            <button
              type="button"
              disabled={claiming}
              onClick={handleClaimBonus}
              className="mt-3.5 w-full py-3 px-4 rounded-2xl bg-accent text-accent-contrast font-black text-sm shadow-md shadow-accent/25 hover:scale-[1.01] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {claiming ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />}
              <span>
                {t('¡Reclamar +{{xp}} XP!', {
                  xp: activation.bonusXp,
                  defaultValue: `¡Reclamar +${activation.bonusXp} XP!`,
                })}
              </span>
            </button>
          )}
        </GlassCard>
      )}
    </div>
  );
}
