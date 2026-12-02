/* frontend/src/pages/QuickCardio.jsx */
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { ChevronLeft, Clock, Flame, Play, X, Save, Search, Filter, MapPin, BookCopy, Compass, Watch, TrendingUp, RotateCcw } from 'lucide-react';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { CARDIO_ACTIVITIES, sortAndSplitCardioActivities } from '../data/cardioLibrary';
import { getCardioPopularity } from '../services/workoutService';
import { useToast } from '../hooks/useToast';
import GlassCard from '../components/GlassCard';
import Spinner from '../components/Spinner';
import CustomSelect from '../components/CustomSelect';
import ModalPortal from '../components/ModalPortal';
import useModalLock from '../hooks/useModalLock';

const INTENSITY_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'Baja', label: 'Baja' },
  { value: 'Media', label: 'Media' },
  { value: 'Alta', label: 'Alta' },
  { value: 'Máxima', label: 'Máxima' },
];

// --- FUNCIONES PARA AÑADIR SEGURIDAD A LOS TABS ---
const getTabClass = (isActive) => `mx-1.5 my-2 px-5 py-2.5 text-sm font-bold rounded-full transition-all duration-300 whitespace-nowrap outline-none flex items-center gap-2 flex-shrink-0 ${
    isActive
        ? 'bg-accent text-accent-contrast scale-105'
        : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 hover:text-text-primary'
}`;

// --- COMPONENTE MODAL AISLADO ---
const DISTANCE_INPUT_IDS = new Set(['running', 'jogging', 'cycling', 'spinning', 'walking', 'hiking']);
const SWIMMING_IDS = new Set(['swimming']);
const ROWING_IDS = new Set(['rowing']);

const ConfigModal = ({ activity, currentWeight, onClose, onSave, onStartGPS }) => {
  useModalLock(Boolean(activity));
  const [duration, setDuration] = useState(30);
  const [distanceKm, setDistanceKm] = useState('');
  const [poolLength, setPoolLength] = useState(25);
  const [swimLaps, setSwimLaps] = useState('');
  const [swimMeters, setSwimMeters] = useState('');
  const [rpe, setRpe] = useState(0);
  const [customCalories, setCustomCalories] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSwim = SWIMMING_IDS.has(activity?.id);
  const isRow = ROWING_IDS.has(activity?.id);
  const supportsKm = DISTANCE_INPUT_IDS.has(activity?.id);

  const estimatedCalories = useMemo(() => {
    if (!activity) return 0;
    const hours = duration / 60;
    return Math.round(activity.mets * currentWeight * hours);
  }, [activity, duration, currentWeight]);

  const parsedCustomCal = parseInt(customCalories, 10);
  const hasCustomCalories = customCalories !== '' && Number.isFinite(parsedCustomCal) && parsedCustomCal >= 0;
  const finalCalories = hasCustomCalories ? parsedCustomCal : estimatedCalories;

  const handleLapsChange = (val) => {
    const clean = val.replace(/[^0-9]/g, '');
    setSwimLaps(clean);
    const n = parseInt(clean, 10);
    setSwimMeters(Number.isFinite(n) && n > 0 ? String(n * poolLength) : '');
  };

  const handlePoolChange = (nextLen) => {
    setPoolLength(nextLen);
    const n = parseInt(swimLaps, 10);
    if (Number.isFinite(n) && n > 0) {
      setSwimMeters(String(n * nextLen));
    }
  };

  const handleSaveInternal = async () => {
    setIsSubmitting(true);
    const parsedKm = parseFloat(String(distanceKm).replace(',', '.'));
    const parsedMeters = parseInt(swimMeters, 10);
    const parsedLaps = parseInt(swimLaps, 10);
    await onSave(activity, duration, finalCalories, {
      distanceKm: supportsKm && Number.isFinite(parsedKm) && parsedKm > 0 ? parsedKm : 0,
      meters: (isSwim || isRow) && Number.isFinite(parsedMeters) && parsedMeters > 0 ? parsedMeters : 0,
      laps: isSwim && Number.isFinite(parsedLaps) && parsedLaps > 0 ? parsedLaps : 0,
      poolLength: isSwim ? poolLength : 0,
      rpe: rpe > 0 ? rpe : 0,
      isCustomCalories: hasCustomCalories,
    });
    setIsSubmitting(false);
  };

  const min = 5;
  const max = 180;
  const percentage = ((duration - min) / (max - min)) * 100;

  if (!activity) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-0 !pt-[calc(1rem+var(--safe-top,env(safe-area-inset-top,0px)))] sm:p-4 animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        <GlassCard
          onClick={(e) => e.stopPropagation()}
          className="glass mt-auto sm:mt-0 w-full sm:max-w-md p-0 flex flex-col max-h-[calc(100dvh-var(--safe-top,env(safe-area-inset-top,0px))-1rem)] sm:max-h-[90vh] overflow-hidden shadow-2xl animate-[slide-up_0.3s_ease-out] sm:animate-[scale-in_0.2s_ease-out] relative rounded-t-[32px] rounded-b-none sm:rounded-[32px] border-none ring-1 ring-black/5 dark:ring-white/10 z-10 bg-bg-primary"
        >
          <div className="relative h-44 sm:h-48 shrink-0 overflow-hidden rounded-t-[32px] bg-black/20">
            {activity.image && (
              <img
                src={activity.image}
                alt={activity.name}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25" />
            <div className="absolute top-2.5 inset-x-0 flex justify-center sm:hidden pointer-events-none z-20">
              <span className="h-1.5 w-12 rounded-full bg-white/45" />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="absolute top-4 right-4 p-2.5 rounded-full bg-black/45 hover:bg-black/65 text-white backdrop-blur-md transition-colors z-20 cursor-pointer"
            >
              <X size={20} />
            </button>

          <div className="relative z-10 h-full flex flex-col justify-end p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-2xl ${activity.bg} ${activity.color} backdrop-blur-md ring-1 ring-white/20 shadow-lg shrink-0`}>
                <activity.icon size={24} strokeWidth={1.8} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-white/85 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm mb-1">
                  Intensidad: {activity.intensity}
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight truncate">{activity.name}</h2>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 overflow-y-auto custom-scrollbar flex-1 space-y-8">
          
          {/* SECCIÓN GPS */}
          {activity.hasGPS && (
            <div className="space-y-4">
              <button
                onClick={() => onStartGPS(activity)}
                className="w-full py-4 rounded-[20px] font-bold text-base sm:text-lg bg-accent text-accent-contrast hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg shadow-accent/20"
              >
                <MapPin size={22} strokeWidth={2.5} />
                Iniciar Ruta GPS
              </button>
              <div className="flex items-center justify-center">
                <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">O registra manualmente</span>
              </div>
            </div>
          )}

          {/* SECCIÓN DURACIÓN */}
          <div>
            <div className="flex justify-between items-end mb-4 px-1">
              <label className="text-[11px] sm:text-xs font-bold text-text-secondary uppercase tracking-wider flex items-center gap-2">
                <Clock size={16} className="text-accent" /> Duración
              </label>
              <span className="text-2xl font-black text-accent font-mono tracking-tighter leading-none">{duration} <span className="text-sm">min</span></span>
            </div>

            <div className="relative flex items-center h-6">
              <div className="absolute inset-x-0 h-3 rounded-full bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10 shadow-inner overflow-hidden pointer-events-none">
                <div
                  className="h-full rounded-full"
                  style={{
                    width:
                      percentage <= 0
                        ? '0px'
                        : percentage >= 100
                        ? '100%'
                        : `calc(${percentage}% + ${(12 - percentage * 0.24).toFixed(2)}px)`,
                    background: 'var(--color-accent-gradient, var(--color-accent))'
                  }}
                />
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step="5"
                value={duration}
                onInput={(e) => setDuration(parseInt(e.target.value, 10))}
                onChange={(e) => setDuration(parseInt(e.target.value, 10))}
                className={`relative z-10 w-full h-6 rounded-full cursor-pointer appearance-none outline-none bg-transparent touch-pan-y
                  [&::-webkit-slider-runnable-track]:bg-transparent
                  [&::-moz-range-track]:bg-transparent
                  [&::-webkit-slider-thumb]:appearance-none
                  [&::-webkit-slider-thumb]:w-6
                  [&::-webkit-slider-thumb]:h-6
                  [&::-webkit-slider-thumb]:rounded-full
                  [&::-webkit-slider-thumb]:bg-white
                  [&::-webkit-slider-thumb]:border-[4px]
                  [&::-webkit-slider-thumb]:border-accent
                  [&::-webkit-slider-thumb]:shadow-md
                  [&::-webkit-slider-thumb]:transition-transform
                  [&::-webkit-slider-thumb]:hover:scale-110
                  
                  [&::-moz-range-thumb]:w-6
                  [&::-moz-range-thumb]:h-6
                  [&::-moz-range-thumb]:rounded-full
                  [&::-moz-range-thumb]:bg-white
                  [&::-moz-range-thumb]:border-[4px]
                  [&::-moz-range-thumb]:border-accent
                  [&::-moz-range-thumb]:shadow-md
                  [&::-moz-range-thumb]:transition-transform
                  [&::-moz-range-thumb]:hover:scale-110
                `}
              />
            </div>

            <div className="flex justify-between text-[10px] font-bold text-text-tertiary uppercase tracking-widest mt-3 px-1">
              <span>5 min</span>
              <span>3 h</span>
            </div>
          </div>

          {/* MÉTRICAS OPCIONALES POR DISCIPLINA */}
          {(supportsKm || isSwim || isRow) && (
            <div className="bg-black/5 dark:bg-white/5 rounded-[20px] p-4 ring-1 ring-black/5 dark:ring-white/10 space-y-3">
              {isSwim ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider truncate">
                      Piscina & Distancia (opcional)
                    </span>
                    <div className="flex bg-black/5 dark:bg-white/10 p-0.5 rounded-xl shrink-0">
                      {[25, 50].map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={() => handlePoolChange(len)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                            poolLength === len ? 'bg-accent text-accent-contrast' : 'text-text-secondary'
                          }`}
                        >
                          {len}m
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-text-muted uppercase block mb-1">Largos</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        placeholder="Ej: 40"
                        value={swimLaps}
                        onChange={(e) => handleLapsChange(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-bg-primary/70 ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-text-muted uppercase block mb-1">Metros totales</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        placeholder="Ej: 1000"
                        value={swimMeters}
                        onChange={(e) => setSwimMeters(e.target.value.replace(/[^0-9]/g, ''))}
                        className="w-full px-3 py-2 rounded-xl bg-bg-primary/70 ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                      />
                    </div>
                  </div>
                </>
              ) : isRow ? (
                <div>
                  <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block mb-1.5">
                    Metros recorridos (opcional)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder="Ej: 2000"
                    value={swimMeters}
                    onChange={(e) => setSwimMeters(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full px-3 py-2.5 rounded-xl bg-bg-primary/70 ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                  />
                </div>
              ) : (
                <div>
                  <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block mb-1.5">
                    Distancia en km (opcional)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0"
                    placeholder="Ej: 5.5"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-bg-primary/70 ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                  />
                </div>
              )}
            </div>
          )}

          {/* ESFUERZO PERCIBIDO (RPE) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 px-1">
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider truncate">
                Esfuerzo / Sensación (RPE)
              </span>
              <span className="text-xs font-extrabold text-accent shrink-0">
                {rpe > 0 ? `${rpe}/10` : 'Opcional'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-1">
              {[2, 4, 6, 7, 8, 9, 10].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRpe((prev) => (prev === val ? 0 : val))}
                  className={`flex-1 min-w-[36px] py-1.5 rounded-xl text-xs font-extrabold transition-colors shrink-0 ${
                    rpe === val
                      ? 'bg-accent text-accent-contrast'
                      : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          {/* SECCIÓN QUEMA DE CALORÍAS (ESTIMADA O RELOJ) */}
          <div className="bg-black/5 dark:bg-white/5 rounded-[24px] p-4 sm:p-5 ring-1 ring-black/5 dark:ring-white/10 space-y-3 shadow-inner">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Watch size={15} className="text-accent shrink-0" />
                <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider truncate">
                  Calorías (reloj / manual)
                </span>
              </div>
              {hasCustomCalories ? (
                <button
                  type="button"
                  onClick={() => setCustomCalories('')}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-accent hover:underline shrink-0 whitespace-nowrap"
                >
                  <RotateCcw size={12} />
                  <span>Usar ~{estimatedCalories}</span>
                </button>
              ) : (
                <span className="text-[11px] font-bold text-text-muted shrink-0 whitespace-nowrap">
                  Estimado: ~{estimatedCalories} kcal
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder={String(estimatedCalories)}
                  value={customCalories}
                  onChange={(e) => setCustomCalories(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full px-3.5 py-2.5 pr-12 rounded-xl bg-bg-primary/80 ring-1 ring-black/10 dark:ring-white/10 text-2xl font-black font-mono text-text-primary outline-none focus:ring-2 focus:ring-accent"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-tertiary">
                  kcal
                </span>
              </div>
              <div className={`p-3 rounded-[16px] ${activity.bg} ring-1 ring-black/5 dark:ring-white/10 shrink-0`}>
                <Flame size={26} className={`${activity.color}`} strokeWidth={1.6} />
              </div>
            </div>
            <p className="text-[11px] text-text-muted">
              Déjalo vacío para guardar la estimación automática ({estimatedCalories} kcal) o introduce el dato exacto de tu reloj.
            </p>
          </div>
        </div>

        {/* BOTÓN GUARDAR (Footer) */}
        <div className="p-5 sm:p-6 pb-[calc(1.25rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-6 shrink-0 border-t border-black/5 dark:border-white/10 bg-black/5 dark:bg-white/5 sm:rounded-b-[32px]">
            <button
              onClick={handleSaveInternal}
              disabled={isSubmitting}
              className={`w-full py-4 rounded-[20px] font-bold text-base sm:text-lg flex items-center justify-center gap-2 transition-all shadow-lg hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed
                ${activity.hasGPS
                  ? 'bg-black/5 dark:bg-white/5 text-text-primary ring-1 ring-black/5 dark:ring-white/10 hover:bg-black/10 dark:hover:bg-white/10 shadow-none'
                  : 'bg-accent text-accent-contrast shadow-accent/20'
                }`}
            >
              {isSubmitting ? <Spinner size={24} color={activity.hasGPS ? 'text-accent' : 'white'} /> : (
                <>
                  <Save size={20} strokeWidth={2.5} />
                  {activity.hasGPS ? 'Registrar Manualmente' : 'Registrar Sesión'}
                </>
              )}
            </button>
        </div>

      </GlassCard>
      </div>
    </ModalPortal>
  );
};

const POPULARITY_CACHE_KEY = 'pfg_cardio_popularity_v1';

const QuickCardio = ({ onBack, setView, embedded = false }) => {
  const { addToast } = useToast();
  const { userProfile, bodyWeightLog, workoutLog, fetchInitialData, logWorkout } = useAppStore(useShallow(state => ({
    userProfile: state.userProfile,
    bodyWeightLog: state.bodyWeightLog,
    workoutLog: state.workoutLog,
    fetchInitialData: state.fetchInitialData,
    logWorkout: state.logWorkout
  })));

  const [selectedActivity, setSelectedActivity] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [intensityFilter, setIntensityFilter] = useState('all');
  const [appPopularity, setAppPopularity] = useState(() => {
    try {
      const cached = localStorage.getItem(POPULARITY_CACHE_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const scrollContainerRef = useRef(null);

  useEffect(() => {
    let active = true;
    getCardioPopularity()
      .then((data) => {
        if (!active || !data) return;
        setAppPopularity(data);
        try {
          localStorage.setItem(POPULARITY_CACHE_KEY, JSON.stringify(data));
        } catch {}
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const currentWeight = useMemo(() => {
    if (bodyWeightLog && bodyWeightLog.length > 0) {
      const sorted = [...bodyWeightLog].sort((a, b) => new Date(b.log_date) - new Date(a.log_date));
      return parseFloat(sorted[0].weight_kg) || 75;
    }
    return userProfile?.weight || 75;
  }, [bodyWeightLog, userProfile]);

  const { sorted, popular, others, badgeLabel } = useMemo(
    () => sortAndSplitCardioActivities(CARDIO_ACTIVITIES, appPopularity, workoutLog),
    [appPopularity, workoutLog]
  );

  const isFiltering = Boolean(searchTerm.trim()) || intensityFilter !== 'all';

  const filteredActivities = useMemo(() => {
    return sorted.filter(act => {
      const matchesSearch = act.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesIntensity = intensityFilter === 'all' || act.intensity === intensityFilter;
      return matchesSearch && matchesIntensity;
    });
  }, [sorted, searchTerm, intensityFilter]);

  // Centrar automáticamente la pestaña activa al cargar de forma segura
  useEffect(() => {
    if (scrollContainerRef.current) {
      const activeTab = scrollContainerRef.current.querySelector('[data-active="true"]');
      if (activeTab) {
        const container = scrollContainerRef.current;
        const scrollLeft = activeTab.offsetLeft - container.offsetLeft - (container.clientWidth / 2) + (activeTab.clientWidth / 2);
        container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
      }
    }
  }, []);

  const handleSaveSession = useCallback(async (activity, duration, calories, extras = {}) => {
    const detailParts = [];
    if (extras.distanceKm > 0) detailParts.push(`Distancia: ${extras.distanceKm} km`);
    if (extras.meters > 0) {
      if (extras.laps > 0 && extras.poolLength > 0) {
        detailParts.push(`Distancia: ${extras.meters} m (${extras.laps} largos, piscina ${extras.poolLength}m)`);
      } else {
        detailParts.push(`Distancia: ${extras.meters} m`);
      }
    }
    if (extras.rpe > 0) detailParts.push(`Esfuerzo ${extras.rpe}/10`);
    if (extras.isCustomCalories) detailParts.push('Calorías de reloj/manual');

    const noteSuffix = detailParts.length > 0 ? ` ${detailParts.join(' · ')}.` : '';
    const payload = {
      routineName: activity.name,
      workout_date: new Date().toISOString(),
      duration_seconds: duration * 60,
      calories_burned: calories,
      notes: `Cardio Rápido: ${activity.name} (${activity.intensity}).${noteSuffix} Registrado desde Quick Cardio.`,
      exercises: []
    };

    try {
      const result = await logWorkout(payload);
      await fetchInitialData();

      if (result.success) {
        if (result.message && result.message.includes('Límite de XP')) {
          addToast(result.message, 'warning');
        } else {
          addToast(`¡Sesión de ${activity.name} guardada!`, 'success');
        }

        setSelectedActivity(null);
        handleGoBack();
      } else {
        addToast(result.message, 'error');
      }
    } catch (error) {
      console.error(error);
      addToast('Error al guardar la sesión', 'error');
    }
  }, [fetchInitialData, addToast, logWorkout]);

  const handleStartGPS = useCallback((activity) => {
    if (setView) {
      setView('active-cardio', { activityId: activity.id });
    }
  }, [setView]);

  const handleGoBack = useCallback(() => {
    const origin = localStorage.getItem('quickCardioOrigin');

    if (embedded) {
      localStorage.removeItem('quickCardioOrigin');
      if (setView) setView('cardioDashboard');
      return;
    }

    if (origin === 'routines') {
      localStorage.removeItem('quickCardioOrigin');
      if (setView) setView('routines');
    } else {
      localStorage.removeItem('quickCardioOrigin');
      if (onBack) {
        onBack();
      } else if (setView) {
        setView('dashboard');
      }
    }
  }, [embedded, onBack, setView]);

  const handleTabChange = useCallback((tab) => {
    if (tab === 'quickCardio') return;
    localStorage.removeItem('quickCardioOrigin');
    localStorage.setItem('routinesForceTab', tab);
    if (setView) setView('routines');
  }, [setView]);

  const renderActivityCard = (activity) => (
    <GlassCard
      key={activity.id}
      className="glass p-0 overflow-hidden rounded-[26px] border-none ring-1 ring-black/5 dark:ring-white/10 hover:shadow-lg transition-all cursor-pointer group hover:-translate-y-1 flex flex-col"
      onClick={() => setSelectedActivity(activity)}
    >
      <div className="relative h-36 w-full overflow-hidden bg-black/15">
        {activity.image && (
          <img
            src={activity.image}
            alt={activity.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className={`p-2 rounded-xl ${activity.bg} ${activity.color} backdrop-blur-md ring-1 ring-white/20 shadow-sm shrink-0`}>
            <activity.icon size={18} strokeWidth={1.8} />
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-black/55 text-white backdrop-blur-md ring-1 ring-white/15 whitespace-nowrap shrink-0">
            {activity.intensity}
          </span>
        </div>
        {activity.hasGPS && (
          <span className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent text-accent-contrast text-[10px] font-extrabold shadow-sm whitespace-nowrap">
            <MapPin size={10} strokeWidth={2.5} /> GPS
          </span>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-extrabold text-lg text-text-primary mb-1 group-hover:text-accent transition-colors tracking-tight truncate">
          {activity.name}
        </h3>
        <p className="text-xs font-medium text-text-secondary line-clamp-2 leading-relaxed flex-1">
          {activity.description}
        </p>

        <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap">
            METs: <span className="text-text-primary font-mono text-xs">{activity.mets}</span>
          </span>
          <span className="text-[10px] font-black uppercase tracking-wider text-accent flex items-center gap-1 whitespace-nowrap">
            {activity.hasGPS ? (
              <>Empezar <MapPin size={12} strokeWidth={2.5} /></>
            ) : (
              <>Empezar <Play size={12} strokeWidth={2.5} /></>
            )}
          </span>
        </div>
      </div>
    </GlassCard>
  );

  return (
    <div className="w-full max-w-5xl mx-auto px-4 pb-28 md:p-8 md:pb-8 animate-[fade-in_0.5s_ease_out]">
      <Helmet>
        <title>Cardio Rápido - Pro Fitness Glass</title>
      </Helmet>

      {/* --- ENCABEZADO Y NAVEGACIÓN UNIFICADOS --- */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 mt-6 md:mt-0">

        {/* Título en Desktop */}
        <h1 className="hidden md:block text-3xl md:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-text-primary to-text-secondary tracking-tight shrink-0">
          {embedded ? 'Cardio & GPS' : 'Cardio Rápido'}
        </h1>

        {!embedded && (
        /* Contenedor Flex para el Botón Atrás + Menú de Pestañas (Mobile & Desktop) */
        <div className="flex items-center gap-2 sm:gap-3 max-w-full py-1">

          {/* Botón Volver Atrás */}
          <button
            onClick={handleGoBack}
            title="Volver"
            className="ml-1 p-2.5 shrink-0 rounded-full bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 hover:bg-black/10 dark:hover:bg-white/10 transition-colors text-text-secondary shadow-sm relative z-10"
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>

          {/* Menú Deslizable de Pestañas (Igual a Rutinas) */}
          <div ref={scrollContainerRef} className="flex items-center overflow-x-auto py-2 pl-1 pr-4 -mr-4 md:mx-0 md:px-0 scrollbar-hide flex-1">
            <button
              onClick={() => handleTabChange('myRoutines')}
              className={getTabClass(false)}
            >
              <BookCopy size={18} /> Mis Rutinas
            </button>
            <button
              onClick={() => handleTabChange('explore')}
              className={getTabClass(false)}
            >
              <Compass size={18} /> Explorar
            </button>
            <button
              data-active="true"
              className={getTabClass(true)}
            >
              <Flame size={18} /> Cardio Rápido
            </button>
          </div>

        </div>
        )}
      </div>

      {/* Buscador y Filtros */}
      <div id="tutorial-cardio-search" className="mb-8 flex flex-col sm:flex-row gap-5 sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary" size={18} />
          <input
            type="text"
            placeholder="Buscar actividad..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-3.5 rounded-[20px] bg-black/5 dark:bg-white/5 border-none ring-1 ring-black/5 dark:ring-white/10 focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all text-sm font-bold text-text-primary placeholder:text-text-muted"
          />
        </div>
        <div className="w-full sm:w-48">
          <CustomSelect
            value={intensityFilter}
            onChange={setIntensityFilter}
            options={INTENSITY_OPTIONS}
            icon={Filter}
          />
        </div>
      </div>

      <div id="tutorial-cardio-list" className="space-y-8">
        {isFiltering ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-stretch">
            {filteredActivities.map(renderActivityCard)}
          </div>
        ) : (
          <>
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-xl font-extrabold text-text-primary flex items-center gap-2 min-w-0 truncate">
                  <TrendingUp size={18} className="text-accent shrink-0" />
                  <span className="truncate">Más usadas</span>
                </h2>
                <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-accent/15 text-accent whitespace-nowrap shrink-0">
                  {badgeLabel}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-stretch">
                {popular.map(renderActivityCard)}
              </div>
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-xl font-extrabold text-text-primary truncate">
                  Más actividades y bienestar
                </h2>
                <span className="text-xs font-bold text-text-secondary whitespace-nowrap shrink-0">
                  {others.length} disciplinas
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-stretch">
                {others.map(renderActivityCard)}
              </div>
            </section>
          </>
        )}
      </div>

      {filteredActivities.length === 0 && (
        <div className="text-center py-24 px-4 bg-black/5 dark:bg-white/5 rounded-[32px] ring-1 ring-black/5 dark:ring-white/10 mt-8">
          <div className="w-20 h-20 bg-bg-primary rounded-[24px] mx-auto flex items-center justify-center mb-6 ring-1 ring-black/5 dark:ring-white/10 shadow-sm">
             <Search size={36} className="text-text-muted opacity-50" strokeWidth={1.5} />
          </div>
          <h3 className="text-xl font-extrabold text-text-primary mb-2">No se encontraron actividades</h3>
          <p className="text-sm font-medium text-text-secondary">Prueba buscando con otros términos o filtros.</p>
        </div>
      )}

      {selectedActivity && (
        <ConfigModal
          activity={selectedActivity}
          currentWeight={currentWeight}
          onClose={() => setSelectedActivity(null)}
          onSave={handleSaveSession}
          onStartGPS={handleStartGPS}
        />
      )}
    </div>
  );
};

export default QuickCardio;
