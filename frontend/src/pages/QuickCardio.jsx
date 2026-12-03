/* frontend/src/pages/QuickCardio.jsx */
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  Bell, ChevronLeft, Clock, Flame, GraduationCap, Play, X, Save, Search,
  Filter, MapPin, BookCopy, Compass, Watch, TrendingUp, RotateCcw, User, Zap
} from 'lucide-react';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { CARDIO_ACTIVITIES, sortAndSplitCardioActivities, getCardioActivityProfile } from '../data/cardioLibrary';
import { getCardioPopularity } from '../services/workoutService';
import { normalizeCardioWorkout, isCardioWorkoutLog } from '../utils/cardioAnalytics';
import { useToast } from '../hooks/useToast';
import GlassCard from '../components/GlassCard';
import Spinner from '../components/Spinner';
import CustomSelect from '../components/CustomSelect';
import ModalPortal from '../components/ModalPortal';
import IndoorLiveTimerModal from '../components/IndoorLiveTimerModal';
import useModalLock from '../hooks/useModalLock';

const INTENSITY_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'Baja', label: 'Baja' },
  { value: 'Media', label: 'Media' },
  { value: 'Alta', label: 'Alta' },
  { value: 'Máxima', label: 'Máxima' },
];

const CLASS_DURATION_PRESETS = [15, 20, 30, 45, 50, 60, 75, 90];
const SWIM_DISTANCE_PRESETS = [500, 1000, 1500, 2000, 2500];
const SESSION_CONTEXT_OPTIONS = [
  { id: 'coach', label: 'Con profesor', icon: GraduationCap },
  { id: 'solo', label: 'Por mi cuenta', icon: User },
  { id: 'watch', label: 'Con reloj', icon: Watch },
];
const LIVE_TIMER_KINDS = new Set(['boxing', 'intervals', 'rowing', 'mind']);

const getSessionNotePlaceholder = (kind, activityId) => {
  if (kind === 'boxing') return 'Ej: Saco pesado, esquivas o sparring suave';
  if (kind === 'swimming') return 'Ej: Series 100m crol + tabla o pullbuoy';
  if (activityId === 'pilates') return 'Ej: Clase de reformer, core y glúteo';
  if (kind === 'mind') return 'Ej: Movilidad de cadera y respiración';
  if (kind === 'intervals') return 'Ej: Circuito con profesor, buen ritmo';
  return 'Ej: Sensaciones, técnica o apunte de clase';
};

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

const formatPaceSeconds = (totalSec) => {
  if (!Number.isFinite(totalSec) || totalSec <= 0 || totalSec > 7200) return null;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.round(totalSec % 60);
  if (secs === 60) return `${mins + 1}:00`;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const ConfigModal = ({ activity, currentWeight, lastSession, initialPrefill, onClose, onSave, onStartGPS, onNotify }) => {
  useModalLock(Boolean(activity));
  const [duration, setDuration] = useState(30);
  const [distanceKm, setDistanceKm] = useState('');
  const [poolLength, setPoolLength] = useState(25);
  const [swimLaps, setSwimLaps] = useState('');
  const [swimMeters, setSwimMeters] = useState('');
  const [rpe, setRpe] = useState(0);
  const [customCalories, setCustomCalories] = useState('');
  const [levelMode, setLevelMode] = useState('hobby');
  const [sessionContext, setSessionContext] = useState('');
  const [sessionFocus, setSessionFocus] = useState('');
  const [sessionBlock, setSessionBlock] = useState('');
  const [boxingRounds, setBoxingRounds] = useState('');
  const [boxingRoundMin, setBoxingRoundMin] = useState('3');
  const [elevationMeters, setElevationMeters] = useState('');
  const [powerWatts, setPowerWatts] = useState('');
  const [cadenceSpm, setCadenceSpm] = useState('');
  const [intervalRounds, setIntervalRounds] = useState('');
  const [userNote, setUserNote] = useState('');
  const [timerOpen, setTimerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activityId = activity?.id || '';
  const profile = useMemo(() => getCardioActivityProfile(activityId), [activityId]);

  const applySessionPrefill = useCallback((source) => {
    if (!source) return;
    if (source.durationMinutes > 0) {
      setDuration(Math.min(180, Math.max(1, source.durationMinutes)));
    }
    if (source.distanceMeters > 0) {
      if (activityId === 'swimming' || activityId === 'rowing') {
        setSwimMeters(String(source.distanceMeters));
        if (source.poolLength === 25 || source.poolLength === 50) {
          setPoolLength(source.poolLength);
        }
        if (source.laps > 0) setSwimLaps(String(source.laps));
      } else {
        setDistanceKm((source.distanceMeters / 1000).toFixed(1));
      }
    }
    if (source.sessionContext) setSessionContext(source.sessionContext);
    if (source.sessionFocus) setSessionFocus(source.sessionFocus);
    if (source.sessionBlock) setSessionBlock(source.sessionBlock);
    if (source.boxingRounds > 0) {
      setLevelMode('pro');
      setBoxingRounds(String(source.boxingRounds));
      if (source.boxingRoundMin > 0) setBoxingRoundMin(String(source.boxingRoundMin));
    }
    if (source.intervalRounds > 0) {
      setLevelMode('pro');
      setIntervalRounds(String(source.intervalRounds));
    }
    if (source.rpe > 0) setRpe(Math.round(source.rpe));
    if (source.userNote) setUserNote(source.userNote);
  }, [activityId]);

  useEffect(() => {
    setDuration(activity?.hasGPS ? 30 : 45);
    setDistanceKm('');
    setPoolLength(25);
    setSwimLaps('');
    setSwimMeters('');
    setRpe(0);
    setCustomCalories('');
    setLevelMode('hobby');
    setSessionContext(activity?.hasGPS ? '' : 'coach');
    setSessionFocus('');
    setSessionBlock('');
    setBoxingRounds('');
    setBoxingRoundMin('3');
    setElevationMeters('');
    setPowerWatts('');
    setCadenceSpm('');
    setIntervalRounds('');
    setUserNote('');
    setTimerOpen(false);
    if (initialPrefill) {
      applySessionPrefill(initialPrefill);
    }
  }, [activityId, activity?.hasGPS, initialPrefill, applySessionPrefill]);

  const isSwim = SWIMMING_IDS.has(activity?.id);
  const isRow = ROWING_IDS.has(activity?.id);
  const supportsKm = DISTANCE_INPUT_IDS.has(activity?.id);

  const estimatedCalories = useMemo(() => {
    if (!activity) return 0;
    const hours = duration / 60;
    return Math.round(activity.mets * currentWeight * hours);
  }, [activity, duration, currentWeight]);

  const parsedCustomCal = parseInt(customCalories, 10);
  const hasCustomCalories = customCalories !== '' && Number.isFinite(parsedCustomCal) && parsedCustomCal > 0;
  const finalCalories = hasCustomCalories ? parsedCustomCal : estimatedCalories;

  const liveSpecLabel = useMemo(() => {
    const durSec = duration * 60;
    if (durSec <= 0) return null;
    const m = parseInt(swimMeters, 10);
    if (isSwim && Number.isFinite(m) && m > 0) {
      const pace = formatPaceSeconds(durSec / (m / 100));
      return pace ? `Ritmo: ${pace} /100m` : null;
    }
    if (isRow && Number.isFinite(m) && m > 0) {
      const split = formatPaceSeconds(durSec / (m / 500));
      return split ? `Parcial: ${split} /500m` : null;
    }
    const km = parseFloat(String(distanceKm).replace(',', '.'));
    if (supportsKm && Number.isFinite(km) && km > 0) {
      if (profile.kind === 'cycling') {
        const speed = km / (duration / 60);
        return Number.isFinite(speed) && speed > 0 ? `Velocidad media: ${speed.toFixed(1)} km/h` : null;
      }
      const pace = formatPaceSeconds(durSec / km);
      return pace ? `Ritmo: ${pace} /km` : null;
    }
    return null;
  }, [duration, swimMeters, distanceKm, isSwim, isRow, supportsKm, profile.kind]);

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

  const handleApplySwimPreset = (metersVal) => {
    setSwimMeters(String(metersVal));
    setSwimLaps(String(Math.max(1, Math.round(metersVal / poolLength))));
  };

  const handleApplyBoxingPreset = (preset) => {
    setBoxingRounds(String(preset.rounds));
    setBoxingRoundMin(String(preset.roundMin));
    const totalMin = Math.min(180, Math.max(5, preset.rounds * (preset.roundMin + preset.restMin)));
    setDuration(totalMin);
  };

  const handleTimerFinish = (timerResult) => {
    setTimerOpen(false);
    if (timerResult.minutes > 0) {
      setDuration(Math.min(180, Math.max(1, timerResult.minutes)));
    }
    if (profile.kind === 'boxing' && timerResult.completedRounds > 0) {
      setLevelMode('pro');
      setBoxingRounds(String(timerResult.completedRounds));
      if (timerResult.roundMinutes > 0) setBoxingRoundMin(String(timerResult.roundMinutes));
    } else if (profile.kind === 'intervals' && timerResult.completedRounds > 0) {
      setLevelMode('pro');
      setIntervalRounds(String(timerResult.completedRounds));
    }
    if (!sessionFocus && timerResult.presetLabel && profile.kind === 'intervals') {
      setSessionBlock(timerResult.presetLabel);
    }
    onNotify?.(`Timer completado (${timerResult.minutes} min). Pulsa Registrar Sesión para guardar.`, 'success');
  };

  const handleSaveInternal = async () => {
    const parsedKm = parseFloat(String(distanceKm).replace(',', '.'));
    const parsedMeters = parseInt(swimMeters, 10);
    const parsedLaps = parseInt(swimLaps, 10);
    const parsedRounds = parseInt(boxingRounds, 10);
    const parsedRoundMin = parseInt(boxingRoundMin, 10);
    const parsedElev = parseInt(elevationMeters, 10);
    const parsedWatts = parseInt(powerWatts, 10);
    const parsedSpm = parseInt(cadenceSpm, 10);
    const parsedIntRounds = parseInt(intervalRounds, 10);

    if (!Number.isFinite(duration) || duration <= 0) {
      onNotify?.('La duración debe ser mayor de 0 minutos.', 'warning');
      return;
    }
    if (isSwim && !(parsedMeters > 0 || parsedLaps > 0)) {
      onNotify?.('Introduce los largos o los metros nadados antes de guardar.', 'warning');
      return;
    }
    if (customCalories !== '' && (!Number.isFinite(parsedCustomCal) || parsedCustomCal <= 0)) {
      onNotify?.('Introduce calorías válidas (> 0) o deja el campo vacío para usar la estimación.', 'warning');
      return;
    }
    if (levelMode === 'pro') {
      if (profile.kind === 'boxing' && !sessionFocus && !(parsedRounds > 0)) {
        onNotify?.('En Modo Pro elige un enfoque de combate o indica los asaltos.', 'warning');
        return;
      }
      if (profile.kind === 'distance' && !(parsedKm > 0) && !(parsedElev > 0) && !sessionFocus) {
        onNotify?.('En Modo Pro indica la distancia en km, desnivel o elige una zona/enfoque.', 'warning');
        return;
      }
      if (profile.kind === 'cycling' && !(parsedKm > 0) && !(parsedWatts > 0) && !(parsedElev > 0) && !sessionFocus) {
        onNotify?.('En Modo Pro indica distancia, potencia (W) o elige el enfoque.', 'warning');
        return;
      }
      if (profile.kind === 'rowing' && !(parsedMeters > 0) && !(parsedSpm > 0) && !sessionFocus) {
        onNotify?.('En Modo Pro indica los metros, cadencia (ppm) o elige el enfoque.', 'warning');
        return;
      }
      if (profile.kind === 'intervals' && !(parsedIntRounds > 0) && !sessionFocus) {
        onNotify?.('En Modo Pro selecciona el protocolo o indica las rondas.', 'warning');
        return;
      }
      if (profile.kind === 'mind' && !sessionFocus) {
        onNotify?.('En Modo Pro selecciona la orientación de la sesión.', 'warning');
        return;
      }
    }

    setIsSubmitting(true);
    await onSave(activity, duration, finalCalories, {
      distanceKm: supportsKm && Number.isFinite(parsedKm) && parsedKm > 0 ? parsedKm : 0,
      meters: (isSwim || isRow) && Number.isFinite(parsedMeters) && parsedMeters > 0 ? parsedMeters : 0,
      laps: isSwim && Number.isFinite(parsedLaps) && parsedLaps > 0 ? parsedLaps : 0,
      poolLength: isSwim ? poolLength : 0,
      rpe: rpe > 0 ? rpe : 0,
      isCustomCalories: hasCustomCalories,
      levelMode,
      sessionContext: sessionContext || '',
      sessionFocus: sessionFocus || '',
      sessionBlock: levelMode === 'pro' ? sessionBlock : '',
      boxingRounds: profile.kind === 'boxing' && levelMode === 'pro' && Number.isFinite(parsedRounds) && parsedRounds > 0 ? parsedRounds : 0,
      boxingRoundMin: profile.kind === 'boxing' && levelMode === 'pro' && Number.isFinite(parsedRoundMin) && parsedRoundMin > 0 ? parsedRoundMin : 0,
      elevationMeters: (profile.kind === 'distance' || profile.kind === 'cycling') && levelMode === 'pro' && Number.isFinite(parsedElev) && parsedElev > 0 ? parsedElev : 0,
      powerWatts: profile.kind === 'cycling' && levelMode === 'pro' && Number.isFinite(parsedWatts) && parsedWatts > 0 ? parsedWatts : 0,
      cadenceSpm: profile.kind === 'rowing' && levelMode === 'pro' && Number.isFinite(parsedSpm) && parsedSpm > 0 ? parsedSpm : 0,
      intervalRounds: profile.kind === 'intervals' && levelMode === 'pro' && Number.isFinite(parsedIntRounds) && parsedIntRounds > 0 ? parsedIntRounds : 0,
      userNote: userNote.trim(),
      liveSpecLabel: liveSpecLabel || '',
    });
    setIsSubmitting(false);
  };

  const min = 1;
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

        <div className="p-5 sm:p-7 overflow-y-auto custom-scrollbar flex-1 space-y-6">
          {/* MODALIDAD REAL + REPETIR ÚLTIMA (en 1 línea) */}
          {!activity.hasGPS && (
            <div className="space-y-3">
              {lastSession && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-accent/10 border border-accent/25">
                  <div className="flex items-center gap-2 min-w-0">
                    <RotateCcw size={14} className="text-accent shrink-0" />
                    <span className="text-[11px] font-extrabold text-text-primary truncate">
                      Última: {lastSession.durationMinutes} min
                      {lastSession.summaryBadges?.[0] ? ` · ${lastSession.summaryBadges[0]}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => applySessionPrefill(lastSession)}
                    className="px-2.5 py-1 rounded-xl bg-accent text-accent-contrast text-[11px] font-black whitespace-nowrap shrink-0 hover:opacity-90"
                  >
                    Cargar
                  </button>
                </div>
              )}

              <div>
                <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block mb-1.5 px-1">
                  ¿Cómo entrenas hoy?
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {SESSION_CONTEXT_OPTIONS.map((opt) => {
                    const OptIcon = opt.icon;
                    const active = sessionContext === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSessionContext(opt.id)}
                        className={`px-2 py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 whitespace-nowrap truncate transition-colors ${
                          active
                            ? 'bg-accent text-accent-contrast shadow-sm'
                            : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        <OptIcon size={13} className="shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {sessionContext === 'solo' && LIVE_TIMER_KINDS.has(profile.kind) && (
                <button
                  type="button"
                  onClick={() => setTimerOpen(true)}
                  className="w-full py-3 px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/20 border border-amber-500/30 text-amber-600 dark:text-amber-300 font-extrabold text-xs flex items-center justify-between gap-2 transition-colors whitespace-nowrap"
                >
                  <span className="flex items-center gap-2 min-w-0 truncate">
                    <Bell size={15} className="shrink-0" />
                    <span className="truncate">Abrir Timer en Vivo (campana y rondas)</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-[10px] font-black uppercase shrink-0">
                    Vivo
                  </span>
                </button>
              )}
            </div>
          )}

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

          {/* SECCIÓN DURACIÓN + PRESETS EN UNA LÍNEA */}
          <div>
            <div className="flex justify-between items-end mb-3 px-1">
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
                step="1"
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

            <div className="flex justify-between text-[10px] font-bold text-text-tertiary uppercase tracking-widest mt-2 px-1">
              <span>1 min</span>
              <span>3 h</span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pt-2.5 pb-0.5 touch-pan-x">
              {CLASS_DURATION_PRESETS.map((presetMin) => {
                const active = duration === presetMin;
                return (
                  <button
                    key={presetMin}
                    type="button"
                    onClick={() => setDuration(presetMin)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-accent text-accent-contrast shadow-sm'
                        : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {presetMin} min
                  </button>
                );
              })}
            </div>
          </div>

          {/* MÉTRICAS OPCIONALES POR DISCIPLINA */}
          {(supportsKm || isSwim || isRow) && (
            <div className="bg-black/5 dark:bg-white/5 rounded-[20px] p-4 ring-1 ring-black/5 dark:ring-white/10 space-y-3">
              {isSwim ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider truncate">
                      Piscina & Distancia (obligatorio)
                    </span>
                    <div className="flex bg-black/5 dark:bg-white/10 p-0.5 rounded-xl shrink-0">
                      {[25, 50].map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={() => handlePoolChange(len)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                            poolLength === len ? 'bg-accent text-accent-contrast' : 'text-text-secondary'
                          }`}
                        >
                          {len}m
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 touch-pan-x">
                    {SWIM_DISTANCE_PRESETS.map((distM) => {
                      const active = Number(swimMeters) === distM;
                      return (
                        <button
                          key={distM}
                          type="button"
                          onClick={() => handleApplySwimPreset(distM)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'bg-accent text-accent-contrast shadow-sm'
                              : 'bg-bg-primary text-text-secondary hover:text-text-primary ring-1 ring-black/10 dark:ring-white/10'
                          }`}
                        >
                          {distM}m
                        </button>
                      );
                    })}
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
                        className="w-full px-3 py-2 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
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
                        className="w-full px-3 py-2 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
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
                    className="w-full px-3 py-2.5 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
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
                    className="w-full px-3 py-2.5 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                  />
                </div>
              )}
            </div>
          )}

          {liveSpecLabel && (
            <div className="px-3.5 py-2 rounded-xl bg-accent/10 border border-accent/25 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-accent truncate">
                Rendimiento calculado
              </span>
              <span className="text-xs font-extrabold text-text-primary shrink-0">{liveSpecLabel}</span>
            </div>
          )}

          {/* ENFOQUE HOBBY VS PRO */}
          <div className="bg-black/5 dark:bg-white/5 rounded-2xl p-3.5 ring-1 ring-black/5 dark:ring-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider truncate">
                Enfoque
              </span>
              <div className="inline-flex items-center p-0.5 rounded-xl bg-black/10 dark:bg-white/10 gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => { setLevelMode('hobby'); setSessionFocus(''); setSessionBlock(''); }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                    levelMode === 'hobby'
                      ? 'bg-accent text-accent-contrast shadow-sm'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Hobby
                </button>
                <button
                  type="button"
                  onClick={() => { setLevelMode('pro'); setSessionFocus(''); }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                    levelMode === 'pro'
                      ? 'bg-accent text-accent-contrast shadow-sm'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Avanzado / Pro
                </button>
              </div>
            </div>

            <p className="text-[11px] text-text-secondary leading-snug">
              {levelMode === 'pro' ? profile.proTip : profile.hobbyTip}
            </p>

            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 touch-pan-x">
              {(levelMode === 'pro' ? profile.proFocuses : profile.hobbyFocuses).map((focus) => {
                const active = sessionFocus === focus;
                return (
                  <button
                    key={focus}
                    type="button"
                    onClick={() => setSessionFocus((prev) => (prev === focus ? '' : focus))}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-accent text-accent-contrast'
                        : 'bg-bg-primary text-text-secondary hover:text-text-primary ring-1 ring-black/10 dark:ring-white/10'
                    }`}
                  >
                    {focus}
                  </button>
                );
              })}
            </div>

            {levelMode === 'pro' && profile.kind === 'boxing' && (
              <div className="space-y-2.5 pt-2 border-t border-black/10 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider truncate">
                    Asaltos rápidos (+1 min descanso)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 touch-pan-x">
                  {(profile.roundPresets || []).map((preset) => {
                    const isSelected = boxingRounds === String(preset.rounds) && boxingRoundMin === String(preset.roundMin);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyBoxingPreset(preset)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                          isSelected
                            ? 'bg-accent text-accent-contrast'
                            : 'bg-bg-primary text-text-secondary hover:text-text-primary ring-1 ring-black/10 dark:ring-white/10'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-text-secondary mb-1">Nº Asaltos</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Ej. 6"
                      value={boxingRounds}
                      onChange={(e) => setBoxingRounds(e.target.value.replace(/[^0-9]/g, ''))}
                      className="w-full px-3 py-2 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-text-secondary mb-1">Min / asalto</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="3"
                      value={boxingRoundMin}
                      onChange={(e) => setBoxingRoundMin(e.target.value.replace(/[^0-9]/g, ''))}
                      className="w-full px-3 py-2 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                    />
                  </div>
                </div>
              </div>
            )}

            {levelMode === 'pro' && profile.kind === 'swimming' && Array.isArray(profile.proBlocks) && (
              <div className="space-y-1.5 pt-2 border-t border-black/10 dark:border-white/10">
                <span className="block text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                  Bloque / Estructura
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 touch-pan-x">
                  {profile.proBlocks.map((block) => (
                    <button
                      key={block}
                      type="button"
                      onClick={() => setSessionBlock((prev) => (prev === block ? '' : block))}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                        sessionBlock === block
                          ? 'bg-accent text-accent-contrast'
                          : 'bg-bg-primary text-text-secondary hover:text-text-primary ring-1 ring-black/10 dark:ring-white/10'
                      }`}
                    >
                      {block}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {levelMode === 'pro' && profile.kind === 'distance' && (
              <div className="pt-2 border-t border-black/10 dark:border-white/10">
                <label className="block text-[11px] font-bold text-text-secondary mb-1">Desnivel positivo (+m)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 180"
                  value={elevationMeters}
                  onChange={(e) => setElevationMeters(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full px-3 py-2 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                />
              </div>
            )}

            {levelMode === 'pro' && profile.kind === 'cycling' && (
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-black/10 dark:border-white/10">
                <div>
                  <label className="block text-[11px] font-bold text-text-secondary mb-1">Potencia media (W)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Ej. 210"
                    value={powerWatts}
                    onChange={(e) => setPowerWatts(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full px-3 py-2 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-text-secondary mb-1">Desnivel (+m)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Ej. 450"
                    value={elevationMeters}
                    onChange={(e) => setElevationMeters(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full px-3 py-2 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                  />
                </div>
              </div>
            )}

            {levelMode === 'pro' && profile.kind === 'rowing' && (
              <div className="pt-2 border-t border-black/10 dark:border-white/10">
                <label className="block text-[11px] font-bold text-text-secondary mb-1">Cadencia (paladas/min)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 24"
                  value={cadenceSpm}
                  onChange={(e) => setCadenceSpm(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full px-3 py-2 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                />
              </div>
            )}

            {levelMode === 'pro' && profile.kind === 'intervals' && (
              <div className="pt-2 border-t border-black/10 dark:border-white/10">
                <label className="block text-[11px] font-bold text-text-secondary mb-1">Rondas completadas</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 8"
                  value={intervalRounds}
                  onChange={(e) => setIntervalRounds(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full px-3 py-2 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm font-bold text-text-primary outline-none focus:ring-accent"
                />
              </div>
            )}
          </div>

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

          {/* APUNTE CORTO DE CLASE / TÉCNICA (1 LÍNEA) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider truncate">
                Apunte rápido (opcional)
              </span>
              <span className="text-[10px] font-semibold text-text-muted shrink-0">
                {userNote.length}/120
              </span>
            </div>
            <input
              type="text"
              maxLength={120}
              placeholder={getSessionNotePlaceholder(profile.kind, activityId)}
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 ring-1 ring-black/10 dark:ring-white/10 text-xs font-bold text-text-primary placeholder:text-text-muted outline-none focus:ring-2 focus:ring-accent"
            />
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
                  className="w-full px-3.5 py-2.5 pr-12 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-2xl font-black font-mono text-text-primary outline-none focus:ring-2 focus:ring-accent"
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
              {sessionContext === 'watch'
                ? 'Copia aquí las kcal totales que marcó tu reloj (Apple Watch, Garmin, etc.) para guardarlo exacto.'
                : `Déjalo vacío para guardar la estimación automática (${estimatedCalories} kcal) o introduce el dato exacto de tu reloj.`}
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
      {timerOpen && (
        <IndoorLiveTimerModal
          activity={activity}
          profileKind={profile.kind}
          initialBoxingRounds={parseInt(boxingRounds, 10) || 0}
          initialBoxingMin={parseInt(boxingRoundMin, 10) || 3}
          onClose={() => setTimerOpen(false)}
          onFinish={handleTimerFinish}
        />
      )}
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
  const [selectedPrefill, setSelectedPrefill] = useState(null);
  const [repeatingId, setRepeatingId] = useState('');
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

  const { lastSessionByActivityId, quickRepeatSessions } = useMemo(() => {
    const byId = new Map();
    const normalized = (Array.isArray(workoutLog) ? workoutLog : [])
      .filter(isCardioWorkoutLog)
      .map(normalizeCardioWorkout)
      .sort((a, b) => b.date.getTime() - a.date.getTime());
    normalized.forEach((s) => {
      if (!s.activityId || !s.activity) return;
      if (!byId.has(s.activityId)) byId.set(s.activityId, s);
    });
    const quick = Array.from(byId.values())
      .filter((s) => !s.activity?.hasGPS)
      .slice(0, 4);
    return { lastSessionByActivityId: byId, quickRepeatSessions: quick };
  }, [workoutLog]);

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
    const contextLabel =
      extras.sessionContext === 'coach'
        ? 'Con profesor'
        : extras.sessionContext === 'solo'
        ? 'Por mi cuenta'
        : extras.sessionContext === 'watch'
        ? 'Con reloj'
        : '';

    const detailParts = [];
    if (contextLabel) detailParts.push(`Modalidad: ${contextLabel}`);
    if (extras.distanceKm > 0) detailParts.push(`Distancia: ${extras.distanceKm} km`);
    if (extras.meters > 0) {
      if (extras.laps > 0 && extras.poolLength > 0) {
        detailParts.push(`Distancia: ${extras.meters} m (${extras.laps} largos, piscina ${extras.poolLength}m)`);
      } else {
        detailParts.push(`Distancia: ${extras.meters} m`);
      }
    }
    if (extras.liveSpecLabel) detailParts.push(extras.liveSpecLabel);
    if (extras.levelMode === 'pro') detailParts.push('Modo Pro');
    if (extras.sessionFocus) detailParts.push(`Foco: ${extras.sessionFocus}`);
    if (extras.sessionBlock) detailParts.push(`Bloque: ${extras.sessionBlock}`);
    if (extras.boxingRounds > 0) {
      detailParts.push(`Asaltos: ${extras.boxingRounds}×${extras.boxingRoundMin || 3} min`);
    }
    if (extras.elevationMeters > 0) detailParts.push(`Desnivel: +${extras.elevationMeters} m`);
    if (extras.powerWatts > 0) detailParts.push(`Potencia: ${extras.powerWatts} W`);
    if (extras.cadenceSpm > 0) detailParts.push(`Cadencia: ${extras.cadenceSpm} ppm`);
    if (extras.intervalRounds > 0) detailParts.push(`Rondas: ${extras.intervalRounds}`);
    if (extras.rpe > 0) detailParts.push(`Esfuerzo ${extras.rpe}/10`);
    if (extras.isCustomCalories) detailParts.push('Calorías de reloj/manual');
    const safeUserNote = String(extras.userNote || '').replace(/\s+/g, ' ').replace(/\./g, ',').trim();
    if (safeUserNote) detailParts.push(`Apunte: ${safeUserNote}`);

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
        setSelectedPrefill(null);
        handleGoBack();
      } else {
        addToast(result.message, 'error');
      }
    } catch (error) {
      console.error(error);
      addToast('Error al guardar la sesión', 'error');
    }
  }, [fetchInitialData, addToast, logWorkout]);

  const handleQuickRepeat = useCallback(async (session) => {
    if (!session?.activity || repeatingId) return;
    setRepeatingId(session.id);
    const durMin = Math.max(1, session.durationMinutes || 30);
    const estCal = Math.round(session.activity.mets * currentWeight * (durMin / 60));
    const cal = session.calories > 0 ? session.calories : estCal;
    try {
      await handleSaveSession(session.activity, durMin, cal, {
        distanceKm: session.activityId === 'swimming' || session.activityId === 'rowing' ? 0 : session.distanceKm || 0,
        meters: session.activityId === 'swimming' || session.activityId === 'rowing' ? session.distanceMeters || 0 : 0,
        laps: session.laps || 0,
        poolLength: session.poolLength || 0,
        rpe: session.rpe || 0,
        levelMode: session.boxingRounds > 0 || session.intervalRounds > 0 ? 'pro' : 'hobby',
        sessionContext: session.sessionContext || 'coach',
        sessionFocus: session.sessionFocus || '',
        sessionBlock: session.sessionBlock || '',
        boxingRounds: session.boxingRounds || 0,
        boxingRoundMin: session.boxingRoundMin || 0,
        intervalRounds: session.intervalRounds || 0,
        userNote: session.userNote || '',
      });
    } finally {
      setRepeatingId('');
    }
  }, [repeatingId, currentWeight, handleSaveSession]);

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
      onClick={() => {
        setSelectedPrefill(null);
        setSelectedActivity(activity);
      }}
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

      {/* Barra 1-línea Repetir Clases / Sesiones en 1 toque */}
      {quickRepeatSessions.length > 0 && (
        <div className="mb-5">
          <div className="flex items-center justify-between gap-2 mb-2 px-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-text-secondary flex items-center gap-1.5 whitespace-nowrap">
              <Zap size={13} className="text-accent shrink-0" /> Repetir clase o sesión en 1 toque
            </span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar py-1 touch-pan-x">
            {quickRepeatSessions.map((session) => {
              const ActIcon = session.activity.icon;
              const isBusy = repeatingId === session.id;
              return (
                <div
                  key={session.id}
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/10 dark:ring-white/10 shrink-0 whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPrefill(session);
                      setSelectedActivity(session.activity);
                    }}
                    className="inline-flex items-center gap-2 text-left min-w-0 hover:text-accent transition-colors"
                  >
                    <ActIcon size={14} className={`${session.activity.color} shrink-0`} />
                    <span className="text-xs font-extrabold text-text-primary whitespace-nowrap">
                      {session.activity.name}
                    </span>
                    <span className="text-[11px] font-bold text-text-secondary whitespace-nowrap">
                      · {session.distanceMeters > 0 ? `${session.distanceMeters}m` : `${session.durationMinutes}m`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(repeatingId)}
                    onClick={() => handleQuickRepeat(session)}
                    className="px-2.5 py-1 rounded-xl bg-accent text-accent-contrast text-[11px] font-black flex items-center gap-1 whitespace-nowrap shrink-0 hover:opacity-90 disabled:opacity-50"
                  >
                    {isBusy ? <Spinner size={12} color="white" /> : <Zap size={11} className="fill-current shrink-0" />}
                    <span>1 toque</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
          key={`${selectedActivity.id}-${selectedPrefill?.id || 'fresh'}`}
          activity={selectedActivity}
          currentWeight={currentWeight}
          lastSession={lastSessionByActivityId.get(selectedActivity.id) || null}
          initialPrefill={selectedPrefill}
          onClose={() => {
            setSelectedActivity(null);
            setSelectedPrefill(null);
          }}
          onSave={handleSaveSession}
          onStartGPS={handleStartGPS}
          onNotify={addToast}
        />
      )}
    </div>
  );
};

export default QuickCardio;
