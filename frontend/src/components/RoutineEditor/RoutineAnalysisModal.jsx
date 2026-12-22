/* frontend/src/components/RoutineEditor/RoutineAnalysisModal.jsx */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Clock,
  Dumbbell,
  Flame,
  Info,
  Layers,
  Lightbulb,
  Loader2,
  ShieldAlert,
  Sparkles,
  Target,
  Timer,
  UserCheck,
  Zap,
} from 'lucide-react';
import { Button } from 'glisse';
import ModalPortal from '../ModalPortal';
import LiquidGlassBackButton, { LiquidGlassCloseButton } from '../LiquidGlassBackButton';
import { analyzeRoutine } from '../../utils/trainerLogic';
import { useAppTheme } from '../../hooks/useAppTheme';
import { analyzeRoutineWithAI } from '../../services/aiService';
import useAppStore from '../../store/useAppStore';
import useModalLock from '../../hooks/useModalLock';

const MUSCLE_LABELS = {
  chest: 'Pecho',
  pecho: 'Pecho',
  pectoral: 'Pecho',
  back: 'Espalda',
  espalda: 'Espalda',
  dorsal: 'Espalda',
  lats: 'Dorsal',
  shoulders: 'Hombros',
  hombros: 'Hombros',
  deltoides: 'Deltoides',
  biceps: 'Bíceps',
  'bíceps': 'Bíceps',
  triceps: 'Tríceps',
  'tríceps': 'Tríceps',
  legs: 'Piernas',
  pierna: 'Piernas',
  quads: 'Cuádriceps',
  hamstrings: 'Isquios',
  glutes: 'Glúteos',
  gluteos: 'Glúteos',
  calves: 'Gemelos',
  core: 'Core',
  abs: 'Abdominales',
  forearm: 'Antebrazo',
  forearms: 'Antebrazos',
  traps: 'Trapecio',
  trapezoids: 'Trapecio',
  isquiotibiales: 'Isquios',
  cuádriceps: 'Cuádriceps',
  cuadriceps: 'Cuádriceps',
  abductores: 'Abductores',
  aductores: 'Aductores',
  abdomen: 'Abdomen',
  lumbares: 'Lumbares',
  pantorrillas: 'Gemelos',
  other: 'Otros',
  otro: 'Otros',
  unknown: 'Sin clasificar',
};

const IGNORED_MUSCLE_KEYS = new Set(['unknown', 'other', 'otro', 'varios', 'sin clasificar']);

const formatPlannedSets = (value) => (Number.isInteger(value) ? value : value.toFixed(1));

const HEAVY_COMPOUND_RE =
  /(sentadilla|press de banca|peso muerto|prensa|hip thrust|dominada|hacka|press militar|remo sentado|remo con barra)/i;

const ISOLATION_OR_CORE_RE =
  /(abductor|aductor|abdominal|abdomen|crunch|plancha|sit up|escalador|gemelo|pantorrilla|curl|extensión|extension|elevaci|facepull|face pull|patada|puente|hiperextensi|pajaro|pájaro)/i;

const estimateRoutineDurationMinutes = (exercises = []) => {
  if (!Array.isArray(exercises) || exercises.length === 0) return 0;
  let totalSec = 0;
  for (const ex of exercises) {
    const sets = Array.isArray(ex.sets) ? ex.sets.length || 3 : Math.max(1, Number(ex.sets) || 3);
    const rest = Math.max(30, Number(ex.rest_seconds) || 75);
    // ~40 s de ejecución por serie + descanso entre series + ~45 s transición/montaje
    totalSec += sets * 40 + Math.max(0, sets - 1) * rest + 45;
  }
  return Math.max(5, Math.round(totalSec / 60 / 5) * 5);
};

const RoutineAnalysisModal = ({ isOpen, onClose, exercises = [] }) => {
  const { resolvedTheme } = useAppTheme();
  const userProfile = useAppStore((state) => state.userProfile);
  const isAdmin = userProfile?.role === 'admin';

  const scrollBodyRef = useRef(null);
  const aiResultRef = useRef(null);
  const [showInfo, setShowInfo] = useState(false);
  const [analysisAnswers, setAnalysisAnswers] = useState({});
  const analysis = useMemo(() => analyzeRoutine(exercises, analysisAnswers), [exercises, analysisAnswers]);

  const [aiResponse, setAiResponse] = useState(null);
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [aiError, setAiError] = useState(null);

  const [remainingUses, setRemainingUses] = useState(() => {
    const saved = localStorage.getItem('ai_remaining_uses');
    return saved !== null ? parseInt(saved, 10) : null;
  });

  const [dailyLimit, setDailyLimit] = useState(() => {
    const saved = localStorage.getItem('ai_daily_limit');
    return saved !== null ? parseInt(saved, 10) : null;
  });

  const [animateBars, setAnimateBars] = useState(false);
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => setAnimateBars(true), 120);
      return () => clearTimeout(timer);
    }
    setAnimateBars(false);
    setShowInfo(false);
    return undefined;
  }, [isOpen]);

  useEffect(() => {
    const handleNav = () => onClose();
    window.addEventListener('app_navigated', handleNav);
    return () => window.removeEventListener('app_navigated', handleNav);
  }, [onClose]);

  useModalLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const lastDate = localStorage.getItem('ai_last_date');
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
    if (lastDate && lastDate !== today) {
      localStorage.removeItem('ai_remaining_uses');
      localStorage.removeItem('ai_daily_limit');
      setRemainingUses(null);
      setDailyLimit(null);
      setAiError(null);
    }
    localStorage.setItem('ai_last_date', today);
  }, [isOpen]);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [showInfo, isOpen]);

  const estimatedMinutes = useMemo(() => estimateRoutineDurationMinutes(exercises), [exercises]);

  const smartAlerts = useMemo(() => {
    if (!analysis || exercises.length === 0) return [];
    const alerts = [...(analysis.suggestions || [])];
    const totalSets = analysis.stats.totalSets || 0;

    if (totalSets >= 24 || estimatedMinutes >= 75) {
      alerts.push({
        type: 'warning',
        title: 'Sesión larga / volumen elevado',
        text: `${totalSets} series (~${estimatedMinutes} min) pueden generar bastante fatiga al final. Si entrenas con alta intensidad, valora recortar 1 serie en los accesorios o dejar 6-7 ejercicios.`,
      });
    }

    const shortRestCompounds = exercises.filter((ex) => {
      const rest = Number(ex.rest_seconds) || 0;
      const exName = ex.name || '';
      if (ISOLATION_OR_CORE_RE.test(exName)) return false;
      return rest > 0 && rest < 90 && HEAVY_COMPOUND_RE.test(exName);
    });
    if (shortRestCompounds.length > 0) {
      const names = shortRestCompounds.slice(0, 2).map((e) => e.name).join(', ');
      alerts.push({
        type: 'tip',
        title: 'Descansos cortos en básicos exigentes',
        text: `En ${names}${shortRestCompounds.length > 2 ? ` (+${shortRestCompounds.length - 2})` : ''} descansar menos de 90 s puede limitar el peso y las repeticiones. Suele rendir mejor 90-150 s.`,
      });
    }

    const muscleEntries = Object.entries(analysis.stats.muscles || {})
      .filter(([muscle]) => !IGNORED_MUSCLE_KEYS.has(muscle))
      .sort((a, b) => b[1] - a[1]);
    const topMuscle = muscleEntries[0];
    if (topMuscle && totalSets >= 8 && topMuscle[1] / totalSets >= 0.5) {
      const percentage = Math.round((topMuscle[1] / totalSets) * 100);
      const label = MUSCLE_LABELS[topMuscle[0]] || (topMuscle[0].charAt(0).toUpperCase() + topMuscle[0].slice(1));
      alerts.push({
        type: 'tip',
        title: `Especialización en ${label}`,
        text: `${label} concentra el ${percentage}% de las series. Bien para un día de enfoque; si buscas más equilibrio, reparte parte del volumen.`,
      });
    }

    const unclassifiedSets = [...IGNORED_MUSCLE_KEYS].reduce(
      (sum, key) => sum + (analysis.stats.muscles[key] || 0),
      0
    );
    if (unclassifiedSets > 0) {
      alerts.push({
        type: 'tip',
        title: 'Completa los grupos musculares',
        text: `${unclassifiedSets} ${unclassifiedSets === 1 ? 'serie no tiene' : 'series no tienen'} un grupo muscular reconocido. Asignarlo mejora la precisión del análisis.`,
      });
    }

    return alerts;
  }, [analysis, exercises, estimatedMinutes]);

  if (!isOpen) return null;

  const isOled = resolvedTheme === 'oled';
  const isDark = resolvedTheme === 'dark';

  const containerBorderClass = isOled ? 'border-white/20' : isDark ? 'border-white/10' : 'border-border';
  const innerBorderClass = isOled ? 'border-white/10' : isDark ? 'border-white/8' : 'border-border';
  const progressTrackClass = isOled ? 'bg-white/10' : isDark ? 'bg-white/5' : 'bg-gray-200/70';

  const getBarColor = (type) => {
    switch (type) {
      case 'push': return 'bg-gradient-to-r from-blue-500 to-cyan-400 shadow-[0_0_12px_rgba(59,130,246,0.4)]';
      case 'pull': return 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_12px_rgba(16,185,129,0.4)]';
      case 'legs': return 'bg-gradient-to-r from-purple-500 to-pink-500 shadow-[0_0_12px_rgba(168,85,247,0.4)]';
      default: return 'bg-gradient-to-r from-amber-500 to-yellow-400';
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'push': return <ArrowUpRight className="w-3.5 h-3.5 text-cyan-400" />;
      case 'pull': return <ArrowDownRight className="w-3.5 h-3.5 text-emerald-400" />;
      case 'legs': return <Dumbbell className="w-3.5 h-3.5 text-purple-400" />;
      default: return <CircleDot className="w-3.5 h-3.5 text-amber-400" />;
    }
  };

  const handleAskAI = async () => {
    setIsLoadingAi(true);
    setAiError(null);
    try {
      const res = await analyzeRoutineWithAI({
        exercises: exercises.map((ex) => ({
          name: ex.name,
          sets: Array.isArray(ex.sets) ? ex.sets.length || 3 : Number(ex.sets) || 3,
          reps: ex.reps || 'no indicado',
          rest_seconds: ex.rest_seconds || null,
          muscle_group: ex.muscle_group || ex.target || ex.category || null,
        })),
        summary: {
          totalSets: analysis?.stats?.totalSets || 0,
          exerciseCount: exercises.length,
          estimatedMinutes,
        },
      });

      const cleaned = String(res.response || '').replace(/\*\*/g, '').trim();
      setAiResponse(cleaned);

      if (res.remaining !== undefined) setRemainingUses(res.remaining);
      if (res.limit !== undefined) setDailyLimit(res.limit);
      setTimeout(() => {
        aiResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (error) {
      const data = error?.response?.data || {};
      const errorMsg = data.error || error?.message || 'Error al conectar con el Entrenador IA.';
      setAiError(errorMsg);
      if (data.remaining !== undefined) setRemainingUses(data.remaining);
      if (data.limit !== undefined) setDailyLimit(data.limit);
      if (!isAdmin && (errorMsg.includes('agotado') || errorMsg.includes('Límite'))) {
        setRemainingUses(0);
      }
    } finally {
      setIsLoadingAi(false);
    }
  };

  const isLimitReached =
    !isAdmin && (remainingUses === 0 || (aiError && aiError.toLowerCase().includes('agotado')));

  const focusType = analysis
    ? ['push', 'pull', 'legs', 'core'].reduce(
        (best, type) => (analysis.stats[type] > analysis.stats[best] ? type : best),
        'push'
      )
    : 'push';
  const focusLabel = { push: 'Empuje', pull: 'Tracción', legs: 'Pierna', core: 'Core' }[focusType];
  const muscleEntries = analysis
    ? Object.entries(analysis.stats.muscles)
        .filter(([muscle]) => !IGNORED_MUSCLE_KEYS.has(muscle))
        .sort((a, b) => b[1] - a[1])
    : [];

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-2xl max-h-[88vh] mt-auto sm:mt-0 flex flex-col rounded-t-[32px] rounded-b-none sm:rounded-3xl shadow-2xl transition-colors duration-300 border overflow-hidden pb-0 animate-[slide-up_0.3s_ease-out] sm:animate-none ${containerBorderClass} ${
            isOled ? 'bg-black' : 'bg-bg-secondary'
          }`}
        >
          {/* Drag handle solo móvil */}
          <div className="w-12 h-1.5 bg-black/10 dark:bg-white/20 rounded-full mx-auto mt-3.5 sm:hidden shrink-0" />

          {/* Header */}
          <div
            className={`px-5 py-4 border-b flex justify-between items-center gap-3 shrink-0 backdrop-blur-md ${
              isOled ? 'bg-black/80 border-white/10' : `bg-bg-secondary/95 ${isDark ? 'border-white/5' : 'border-border'}`
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {showInfo ? (
                <LiquidGlassBackButton
                  onClick={() => setShowInfo(false)}
                  size="md"
                  ariaLabel="Volver"
                  title="Volver"
                  data-glisse-refraction="off"
                />
              ) : (
                <div className="p-2 rounded-xl bg-accent text-accent-contrast shadow-lg shadow-accent/20 shrink-0">
                  <Activity className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className={`text-base sm:text-lg font-bold leading-tight truncate ${isOled || isDark ? 'text-white' : 'text-text-primary'}`}>
                  {showInfo ? 'Cómo funciona el análisis' : 'Análisis de Rutina'}
                </h2>
                <span className={`text-xs font-medium block truncate mt-0.5 ${isOled || isDark ? 'text-gray-400' : 'text-text-secondary'}`}>
                  {showInfo ? 'Todo lo que debes saber' : 'Volumen, duración y reparto'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!showInfo && (
                <Button
                  type="button"
                  variant="glass"
                  size="md"
                  data-glisse-refraction="off"
                  onClick={() => setShowInfo(true)}
                  aria-label="Información del análisis"
                  title="Cómo funciona el análisis"
                  icon={<Info size={18} strokeWidth={2.3} />}
                  className="app-lg-back-btn shrink-0"
                />
              )}
              <LiquidGlassCloseButton onClick={onClose} size="md" />
            </div>
          </div>

          {/* Content sin barra visible */}
          <div ref={scrollBodyRef} className="p-5 space-y-5 overflow-y-auto flex-1 no-scrollbar">
            {showInfo ? (
              <div className="space-y-3 text-left">
                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-3">
                  <Timer size={18} className="text-sky-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-black text-text-primary">Resumen instantáneo (gratis)</h3>
                    <p className="text-[11.5px] text-text-secondary leading-relaxed mt-0.5">
                      Las series, duración estimada, reparto muscular y alertas de descansos o fatiga se calculan al instante en tu dispositivo sin consumir créditos de IA.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-3">
                  <UserCheck size={18} className="text-accent shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-black text-text-primary">Análisis IA con tu contexto real</h3>
                    <p className="text-[11.5px] text-text-secondary leading-relaxed mt-0.5">
                      Al pulsar <strong>Analizar con IA</strong> enviamos tu sesión junto con tu objetivo, edad/sexo/peso y tus entrenamientos de los últimos 7 días para darte hasta 3 ajustes concretos.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-3">
                  <Clock size={18} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-black text-text-primary">Límites de uso</h3>
                    <p className="text-[11.5px] text-text-secondary leading-relaxed mt-0.5">
                      Comparte el cupo diario de <strong>5 consultas de IA</strong> (recarga a medianoche, con 30 s de espera entre envíos).
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
                  <ShieldAlert size={18} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-black text-text-primary">Orientación, no diagnóstico</h3>
                    <p className="text-[11.5px] text-text-secondary leading-relaxed mt-0.5">
                      La IA no sustituye a un médico ni a un entrenador personal si tienes dolor, lesiones o necesitas una planificación semanal personalizada en <strong>Asesoría</strong>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowInfo(false)}
                  className="w-full py-3 rounded-2xl font-black text-sm bg-accent text-bg-secondary hover:opacity-95 transition-opacity cursor-pointer"
                >
                  Volver al análisis
                </button>
              </div>
            ) : !analysis || exercises.length === 0 ? (
              <div className={`text-center py-10 ${isOled || isDark ? 'text-gray-500' : 'text-text-tertiary'}`}>
                <Layers className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-semibold">Añade ejercicios para ver el análisis.</p>
              </div>
            ) : (
              <>
                {/* 4 KPI cards */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className={`p-3.5 sm:p-4 rounded-[22px] border relative overflow-hidden flex flex-col justify-between gap-1 min-w-0 ${innerBorderClass} ${isOled ? 'bg-gradient-to-br from-white/10 to-transparent' : 'bg-gradient-to-br from-bg-tertiary to-bg-secondary'}`}>
                    <Layers className="absolute -top-1 -right-1 w-12 h-12 p-2.5 opacity-10 pointer-events-none" />
                    <span className={`text-[10px] uppercase tracking-wider font-bold z-10 leading-tight ${isOled || isDark ? 'text-gray-400' : 'text-text-secondary'}`}>Total series</span>
                    <span className={`text-3xl font-black tracking-tight tabular-nums leading-none z-10 mt-1 ${isOled || isDark ? 'text-white' : 'text-text-primary'}`}>
                      {analysis.stats.totalSets}
                    </span>
                  </div>

                  <div className={`p-3.5 sm:p-4 rounded-[22px] border relative overflow-hidden flex flex-col justify-between gap-1 min-w-0 ${innerBorderClass} ${isOled ? 'bg-white/5' : 'bg-bg-tertiary'}`}>
                    <ClipboardList className="absolute -top-1 -right-1 w-12 h-12 p-2.5 opacity-10 pointer-events-none" />
                    <span className={`text-[10px] uppercase tracking-wider font-bold z-10 leading-tight ${isOled || isDark ? 'text-gray-400' : 'text-text-secondary'}`}>Ejercicios</span>
                    <span className={`text-3xl font-black tracking-tight tabular-nums leading-none z-10 mt-1 ${isOled || isDark ? 'text-white' : 'text-text-primary'}`}>
                      {exercises.length}
                    </span>
                  </div>

                  <div className={`p-3.5 sm:p-4 rounded-[22px] border relative overflow-hidden flex flex-col justify-between gap-1 min-w-0 ${innerBorderClass} ${isOled ? 'bg-white/5' : 'bg-bg-tertiary'}`}>
                    <Timer className="absolute -top-1 -right-1 w-12 h-12 p-2.5 opacity-10 pointer-events-none" />
                    <span className={`text-[10px] uppercase tracking-wider font-bold z-10 leading-tight ${isOled || isDark ? 'text-gray-400' : 'text-text-secondary'}`}>Duración est.</span>
                    <div className="flex items-baseline gap-1 z-10 mt-1">
                      <span className={`text-3xl font-black tracking-tight tabular-nums leading-none ${isOled || isDark ? 'text-white' : 'text-text-primary'}`}>
                        ~{estimatedMinutes}
                      </span>
                      <span className="text-[10px] text-text-muted font-semibold">min</span>
                    </div>
                  </div>

                  <div className={`p-3.5 sm:p-4 rounded-[22px] border relative overflow-hidden flex flex-col justify-between gap-1 min-w-0 ${innerBorderClass} ${isOled ? 'bg-gradient-to-bl from-accent/20 to-transparent border-accent/30' : 'bg-gradient-to-bl from-accent/10 to-bg-secondary border-accent/20'}`}>
                    <Target className="absolute -top-1 -right-1 w-12 h-12 p-2.5 opacity-20 text-accent pointer-events-none" />
                    <span className={`text-[10px] uppercase tracking-wider font-bold z-10 leading-tight ${isOled || isDark ? 'text-accent/80' : 'text-accent'}`}>Enfoque</span>
                    <div className="flex items-center gap-1.5 z-10 mt-1 min-w-0">
                      <div className="p-1 rounded-full bg-black/20 backdrop-blur-sm shrink-0">
                        {getTypeIcon(focusType)}
                      </div>
                      <span className={`text-base sm:text-lg font-extrabold tracking-tight truncate ${isOled || isDark ? 'text-white' : 'text-text-primary'}`}>
                        {analysis.stats[focusType] > 0 ? focusLabel : 'Variado'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Dos paneles en paralelo en PC (sin anidar tarjetas) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className={`p-4 sm:p-5 rounded-[24px] border ${innerBorderClass} ${isOled ? 'bg-white/5' : 'bg-bg-tertiary'} space-y-4`}>
                    <h3 className={`text-[11px] uppercase tracking-widest font-bold flex items-center gap-2 ${isOled || isDark ? 'text-gray-400' : 'text-text-secondary'}`}>
                      <Flame className="w-4 h-4 text-orange-500" />
                      Patrones de movimiento
                    </h3>
                    <div className="space-y-3.5">
                      {['push', 'pull', 'legs', 'core'].map((type) => {
                        const percentage = Math.max((analysis.stats[type] / Math.max(analysis.stats.totalSets, 1)) * 100, 0);
                        return (
                          <div key={type} className="space-y-1.5">
                            <div className="flex justify-between items-center text-xs">
                              <div className={`flex items-center gap-1.5 font-bold ${isOled || isDark ? 'text-white/90' : 'text-text-primary'}`}>
                                {getTypeIcon(type)}
                                <span>{{ push: 'Empuje', pull: 'Tracción', legs: 'Pierna', core: 'Core' }[type]}</span>
                              </div>
                              <span className={`font-black tabular-nums ${isOled || isDark ? 'text-white' : 'text-text-primary'}`}>
                                {formatPlannedSets(analysis.stats[type])}{' '}
                                <span className={`font-medium ${isOled || isDark ? 'text-gray-500' : 'text-text-tertiary'}`}>eq.</span>
                              </span>
                            </div>
                            <div className={`h-2 w-full rounded-full overflow-hidden ${progressTrackClass} relative`}>
                              <div
                                className={`h-full rounded-full transition-all duration-700 ease-out ${getBarColor(type)}`}
                                style={{ width: animateBars ? `${percentage}%` : '0%' }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {muscleEntries.length > 0 && (
                    <div className={`p-4 sm:p-5 rounded-[24px] border ${innerBorderClass} ${isOled ? 'bg-white/5' : 'bg-bg-tertiary'} space-y-4`}>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className={`text-[11px] font-bold uppercase tracking-widest ${isOled || isDark ? 'text-gray-400' : 'text-text-secondary'}`}>
                          Series por músculo
                        </h3>
                        <span className="text-[10px] font-semibold text-text-muted">Series eq.</span>
                      </div>
                      <div className="space-y-3">
                        {muscleEntries.slice(0, 6).map(([muscle, sets]) => {
                          const percentage = Math.min((sets / Math.max(analysis.stats.totalSets, 1)) * 100, 100);
                          const label =
                            MUSCLE_LABELS[muscle] ||
                            muscle.replace(/[_-]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
                          return (
                            <div key={muscle} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className={`font-bold truncate ${isOled || isDark ? 'text-white/90' : 'text-text-primary'}`}>
                                  {label}
                                </span>
                                <span className="font-extrabold text-text-secondary tabular-nums shrink-0">
                                  {formatPlannedSets(sets)}{' '}
                                  <span className="font-medium text-text-muted">· {Math.round(percentage)}%</span>
                                </span>
                              </div>
                              <div className={`h-2 overflow-hidden rounded-full ${progressTrackClass}`}>
                                <div
                                  className="h-full rounded-full bg-accent transition-all duration-700"
                                  style={{ width: animateBars ? `${percentage}%` : '0%' }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Preguntas contextuales + alertas locales inteligentes */}
                {(analysis.questions.length > 0 || smartAlerts.length > 0) && (
                  <div className="space-y-3">
                    {analysis.questions.map((question) => (
                      <div
                        key={question.id}
                        className={`rounded-[22px] border border-sky-500/20 bg-sky-500/5 p-4 ${isOled ? 'text-gray-300' : 'text-text-secondary'}`}
                      >
                        <div className="mb-2.5 flex items-start gap-2.5">
                          <CircleDot className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
                          <p className={`text-xs sm:text-sm font-bold ${isOled || isDark ? 'text-white' : 'text-text-primary'}`}>
                            {question.text}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 pl-6">
                          {question.options.map((option) => (
                            <button
                              key={String(option.value)}
                              type="button"
                              onClick={() =>
                                setAnalysisAnswers((previous) => ({ ...previous, [question.id]: option.value }))
                              }
                              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                                analysisAnswers[question.id] === option.value
                                  ? 'bg-accent text-accent-contrast'
                                  : 'bg-glass-bg text-text-secondary hover:text-text-primary'
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}

                    {smartAlerts.length > 0 && (
                      <div className={`rounded-[22px] border p-4 ${innerBorderClass} ${isOled ? 'bg-white/5' : 'bg-bg-tertiary'}`}>
                        <h3 className={`mb-2.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest ${isOled || isDark ? 'text-gray-300' : 'text-text-secondary'}`}>
                          <Lightbulb className="h-4 w-4 text-amber-400" /> Observaciones rápidas
                        </h3>
                        <div className="space-y-2">
                          {smartAlerts.map((suggestion, index) => {
                            const isWarning = suggestion.type === 'warning';
                            const Icon = isWarning ? AlertCircle : suggestion.type === 'tip' ? Lightbulb : CheckCircle2;
                            return (
                              <div
                                key={`${suggestion.title}-${index}`}
                                className={`flex items-start gap-2.5 rounded-2xl p-3 ${isWarning ? 'bg-amber-500/10' : 'bg-accent/5'}`}
                              >
                                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${isWarning ? 'text-amber-500' : 'text-accent'}`} />
                                <div className="min-w-0">
                                  <p className={`text-xs font-extrabold ${isOled || isDark ? 'text-white' : 'text-text-primary'}`}>
                                    {suggestion.title}
                                  </p>
                                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-text-secondary">
                                    {suggestion.text}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Bloque de resultado / error IA */}
                {(isLoadingAi || aiError || aiResponse) && (
                  <div ref={aiResultRef} className="space-y-2.5 pt-1">
                    {isLoadingAi && (
                      <div className={`p-5 rounded-2xl border flex items-center justify-center gap-3 ${innerBorderClass} ${isOled ? 'bg-white/5' : 'bg-bg-tertiary'}`}>
                        <Loader2 className="w-5 h-5 text-accent animate-spin" />
                        <span className="text-xs sm:text-sm font-semibold text-text-secondary">
                          Analizando volumen, descansos y tu historial...
                        </span>
                      </div>
                    )}

                    {aiError && (
                      <div className="space-y-2">
                        <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 flex gap-2.5 items-start">
                          <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                          <p className="text-xs sm:text-sm text-red-500">{aiError}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAiError(null)}
                          className="w-full py-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
                        >
                          Descartar error
                        </button>
                      </div>
                    )}

                    {aiResponse && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-accent">
                          <Sparkles className="w-4 h-4" />
                          <span>Análisis personalizado de la IA</span>
                        </div>
                        <div className={`p-4 rounded-2xl border border-accent/25 space-y-2 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${isOled ? 'bg-accent/[0.06] text-gray-100' : 'bg-accent/[0.05] text-text-primary'}`}>
                          {aiResponse}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAiResponse(null);
                            setAiError(null);
                          }}
                          className="w-full py-1.5 text-xs font-semibold text-text-secondary hover:text-red-500 transition-colors cursor-pointer"
                        >
                          Borrar análisis
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer sticky siempre visible: CTA principal "Analizar con IA" */}
          {!showInfo && analysis && exercises.length > 0 && !aiResponse && (
            <div
              className={`px-5 pt-3 pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-4 border-t shrink-0 backdrop-blur-md ${
                isOled ? 'bg-black/85 border-white/10' : `bg-bg-secondary/95 ${isDark ? 'border-white/5' : 'border-border'}`
              }`}
            >
              <button
                type="button"
                onClick={handleAskAI}
                disabled={isLimitReached || isLoadingAi}
                className={`w-full px-4 py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2.5 transition-all shadow-lg ${
                  isLimitReached || isLoadingAi
                    ? 'bg-gray-500/20 text-gray-400 cursor-not-allowed shadow-none'
                    : 'bg-accent text-bg-secondary shadow-accent/25 hover:brightness-105 active:scale-[0.99] cursor-pointer'
                }`}
              >
                {isLoadingAi ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analizando tu sesión...</span>
                  </>
                ) : isLimitReached ? (
                  <>
                    <AlertCircle className="w-4 h-4" />
                    <span>Límite diario alcanzado</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analizar con IA</span>
                    {!isAdmin && remainingUses !== null && (
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-black/15 text-[11px] font-black tabular-nums">
                        {remainingUses}{dailyLimit ? `/${dailyLimit}` : ''}
                      </span>
                    )}
                    {isAdmin && (
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-black/15 text-[10px] font-black uppercase tracking-wider">
                        3.6 Flash
                      </span>
                    )}
                  </>
                )}
              </button>
              {!isAdmin && remainingUses !== null && (
                <p className="text-[10.5px] text-text-secondary text-center mt-1.5 font-medium">
                  Incluye tu objetivo e historial reciente · recarga a medianoche
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
};

export default RoutineAnalysisModal;
