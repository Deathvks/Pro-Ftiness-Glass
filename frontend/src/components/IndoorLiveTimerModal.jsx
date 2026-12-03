import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCircle2, Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import ModalPortal from './ModalPortal';
import useModalLock from '../hooks/useModalLock';
import { playBoxingBellSound, playIntervalCueSound } from '../utils/timerSound';

const buildPresetsForKind = (kind, activityId) => {
  if (kind === 'boxing') {
    return [
      { id: '4x2', label: '4×2 min', rounds: 4, workSec: 120, restSec: 60 },
      { id: '6x3', label: '6×3 min', rounds: 6, workSec: 180, restSec: 60 },
      { id: '8x3', label: '8×3 min', rounds: 8, workSec: 180, restSec: 60 },
      { id: '12x3', label: '12×3 min', rounds: 12, workSec: 180, restSec: 60 },
      { id: '5x5', label: '5×5 MMA', rounds: 5, workSec: 300, restSec: 60 },
    ];
  }
  if (kind === 'mind' || activityId === 'breathwork') {
    return [
      { id: 'mind-15', label: '15 min', rounds: 1, workSec: 900, restSec: 0 },
      { id: 'mind-30', label: '30 min', rounds: 1, workSec: 1800, restSec: 0 },
      { id: 'mind-45', label: '45 min', rounds: 1, workSec: 2700, restSec: 0 },
      { id: 'breath-4x4', label: '4×4 min', rounds: 4, workSec: 240, restSec: 30 },
    ];
  }
  return [
    { id: 'tabata', label: 'Tabata 20/10', rounds: 8, workSec: 20, restSec: 10 },
    { id: '30-30', label: '10×30/30s', rounds: 10, workSec: 30, restSec: 30 },
    { id: '45-15', label: '8×45/15s', rounds: 8, workSec: 45, restSec: 15 },
    { id: 'emom-10', label: '10×60s', rounds: 10, workSec: 50, restSec: 10 },
  ];
};

const formatClock = (totalSec) => {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

export default function IndoorLiveTimerModal({ activity, profileKind, initialBoxingRounds, initialBoxingMin, onClose, onFinish }) {
  useModalLock(Boolean(activity));
  const presets = useMemo(
    () => buildPresetsForKind(profileKind, activity?.id),
    [profileKind, activity?.id]
  );

  const initialPreset = useMemo(() => {
    if (profileKind === 'boxing' && initialBoxingRounds > 0) {
      const workSec = Math.max(60, (initialBoxingMin || 3) * 60);
      return {
        id: 'custom',
        label: `${initialBoxingRounds}×${initialBoxingMin || 3} min`,
        rounds: initialBoxingRounds,
        workSec,
        restSec: 60,
      };
    }
    return presets[1] || presets[0];
  }, [presets, profileKind, initialBoxingRounds, initialBoxingMin]);

  const [selectedPreset, setSelectedPreset] = useState(initialPreset);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'work' | 'rest' | 'done'
  const [roundIndex, setRoundIndex] = useState(1);
  const [remainingSec, setRemainingSec] = useState(initialPreset.workSec);
  const [isRunning, setIsRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [totalElapsedSec, setTotalElapsedSec] = useState(0);
  const [completedRounds, setCompletedRounds] = useState(0);
  const wakeLockRef = useRef(null);
  const warnedTenRef = useRef(false);

  const cueBell = useCallback(() => {
    if (soundOn) playBoxingBellSound();
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([120, 60, 120]);
      } catch (e) {
        console.warn(e);
      }
    }
  }, [soundOn]);

  const cueSoft = useCallback((type) => {
    if (soundOn) playIntervalCueSound(type);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(80);
      } catch (e) {
        console.warn(e);
      }
    }
  }, [soundOn]);

  // Screen WakeLock while running
  useEffect(() => {
    let active = true;
    const acquire = async () => {
      if (!isRunning || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (active) wakeLockRef.current = lock;
        else lock.release?.().catch(() => {});
      } catch (e) {
        console.warn('WakeLock no disponible:', e);
      }
    };
    if (isRunning) void acquire();
    return () => {
      active = false;
      if (wakeLockRef.current) {
        wakeLockRef.current.release?.().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [isRunning]);

  useEffect(() => {
    if (!isRunning || phase === 'idle' || phase === 'done') return undefined;
    const interval = setInterval(() => {
      setTotalElapsedSec((prev) => prev + 1);
      setRemainingSec((prev) => {
        const next = prev - 1;
        if (phase === 'work' && next === 10 && selectedPreset.workSec > 20 && !warnedTenRef.current) {
          warnedTenRef.current = true;
          cueSoft('warn');
        }
        if (next > 0) return next;

        warnedTenRef.current = false;
        if (phase === 'work') {
          setCompletedRounds((r) => Math.max(r, roundIndex));
          if (roundIndex >= selectedPreset.rounds) {
            cueBell();
            setPhase('done');
            setIsRunning(false);
            return 0;
          }
          if (selectedPreset.restSec > 0) {
            cueSoft('rest');
            setPhase('rest');
            return selectedPreset.restSec;
          }
          cueBell();
          setRoundIndex((r) => r + 1);
          return selectedPreset.workSec;
        }

        // phase === 'rest'
        cueBell();
        setPhase('work');
        setRoundIndex((r) => r + 1);
        return selectedPreset.workSec;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, phase, roundIndex, selectedPreset, cueBell, cueSoft]);

  if (!activity) return null;

  const handleSelectPreset = (preset) => {
    setIsRunning(false);
    setPhase('idle');
    setSelectedPreset(preset);
    setRoundIndex(1);
    setRemainingSec(preset.workSec);
    setTotalElapsedSec(0);
    setCompletedRounds(0);
    warnedTenRef.current = false;
  };

  const handleTogglePlay = () => {
    if (phase === 'idle' || phase === 'done') {
      if (phase === 'done') {
        setRoundIndex(1);
        setRemainingSec(selectedPreset.workSec);
        setTotalElapsedSec(0);
        setCompletedRounds(0);
      }
      warnedTenRef.current = false;
      setPhase('work');
      setIsRunning(true);
      cueBell();
      return;
    }
    setIsRunning((prev) => !prev);
  };

  const handleSkipPhase = () => {
    warnedTenRef.current = false;
    if (phase === 'work') {
      setCompletedRounds((r) => Math.max(r, roundIndex));
      if (roundIndex >= selectedPreset.rounds) {
        cueBell();
        setPhase('done');
        setIsRunning(false);
        setRemainingSec(0);
      } else if (selectedPreset.restSec > 0) {
        cueSoft('rest');
        setPhase('rest');
        setRemainingSec(selectedPreset.restSec);
      } else {
        cueBell();
        setRoundIndex((r) => r + 1);
        setRemainingSec(selectedPreset.workSec);
      }
    } else if (phase === 'rest') {
      cueBell();
      setPhase('work');
      setRoundIndex((r) => r + 1);
      setRemainingSec(selectedPreset.workSec);
    }
  };

  const handleFinishAndSave = () => {
    setIsRunning(false);
    const activeRounds = Math.max(completedRounds, phase === 'work' ? roundIndex : 0);
    const roundedMinutes = Math.max(5, Math.round(Math.max(60, totalElapsedSec) / 60 / 5) * 5 || Math.ceil(totalElapsedSec / 60));
    onFinish({
      minutes: Math.max(1, Math.round(totalElapsedSec / 60)) || Math.round((selectedPreset.rounds * (selectedPreset.workSec + selectedPreset.restSec)) / 60),
      suggestedMinutes: roundedMinutes,
      completedRounds: activeRounds,
      roundMinutes: Math.max(1, Math.round(selectedPreset.workSec / 60)),
      presetLabel: selectedPreset.label,
    });
  };

  const phaseTotal = phase === 'rest' ? Math.max(1, selectedPreset.restSec) : Math.max(1, selectedPreset.workSec);
  const progress = phase === 'done' ? 1 : phase === 'idle' ? 0 : Math.min(1, Math.max(0, (phaseTotal - remainingSec) / phaseTotal));
  const strokeDash = 2 * Math.PI * 84;
  const phaseColor =
    phase === 'rest' ? '#0ea5e9' : phase === 'done' ? '#22c55e' : profileKind === 'mind' ? '#8b5cf6' : '#f97316';
  const phaseLabel =
    phase === 'idle'
      ? 'LISTO'
      : phase === 'work'
      ? profileKind === 'boxing'
        ? 'COMBATE'
        : profileKind === 'mind'
        ? 'SESIÓN'
        : 'TRABAJO'
      : phase === 'rest'
      ? 'DESCANSO'
      : 'COMPLETADO';

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 !pt-[calc(1rem+var(--safe-top,env(safe-area-inset-top,0px)))] sm:p-4"
        onClick={onClose}
      >
        <div
          className="bg-bg-primary mt-auto sm:mt-0 w-full sm:max-w-md rounded-t-[32px] rounded-b-none sm:rounded-[32px] ring-1 ring-black/10 dark:ring-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header en 1 línea */}
          <div className="px-5 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell size={18} className="text-accent shrink-0" />
              <h3 className="text-base font-black text-text-primary truncate">{activity.name}</h3>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSoundOn((s) => !s)}
                aria-label={soundOn ? 'Silenciar campana' : 'Activar campana'}
                className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-secondary hover:text-text-primary transition-colors"
              >
                {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar timer"
                className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-secondary hover:text-text-primary transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="p-5 pb-[calc(1.5rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-6 space-y-5 overflow-y-auto">
            {/* Presets en una línea horizontal */}
            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 touch-pan-x">
              {presets.map((preset) => {
                const active = selectedPreset.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-accent text-accent-contrast shadow-sm'
                        : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Anillo principal */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="relative w-52 h-52 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
                  <circle cx="100" cy="100" r="84" fill="none" stroke="currentColor" className="text-black/10 dark:text-white/10" strokeWidth="12" />
                  <circle
                    cx="100"
                    cy="100"
                    r="84"
                    fill="none"
                    stroke={phaseColor}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={strokeDash}
                    strokeDashoffset={strokeDash * (1 - progress)}
                    style={{ transition: 'stroke-dashoffset 0.35s linear, stroke 0.25s ease' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest mb-1.5 whitespace-nowrap"
                    style={{ backgroundColor: `${phaseColor}22`, color: phaseColor }}
                  >
                    {phaseLabel}
                  </span>
                  <span className="text-5xl font-black font-mono tracking-tight text-text-primary leading-none">
                    {formatClock(remainingSec)}
                  </span>
                  <span className="text-xs font-bold text-text-secondary mt-2 whitespace-nowrap">
                    {selectedPreset.rounds > 1
                      ? `Ronda ${Math.min(roundIndex, selectedPreset.rounds)} / ${selectedPreset.rounds}`
                      : `Acumulado: ${formatClock(totalElapsedSec)}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Controles en una línea */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleSelectPreset(selectedPreset)}
                className="py-3 rounded-2xl bg-black/5 dark:bg-white/10 text-text-primary font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
              >
                <RotateCcw size={15} className="shrink-0" />
                <span>Reiniciar</span>
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                className="py-3 rounded-2xl bg-accent text-accent-contrast font-black text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-accent/20 whitespace-nowrap hover:scale-[1.02] active:scale-95 transition-all"
              >
                {isRunning ? <Pause size={16} className="shrink-0" /> : <Play size={16} className="fill-current shrink-0" />}
                <span>{isRunning ? 'Pausar' : phase === 'idle' ? 'Empezar' : 'Seguir'}</span>
              </button>
              <button
                type="button"
                onClick={handleSkipPhase}
                disabled={phase === 'idle' || phase === 'done'}
                className="py-3 rounded-2xl bg-black/5 dark:bg-white/10 text-text-primary font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-40 hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
              >
                <SkipForward size={15} className="shrink-0" />
                <span>Saltar</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleFinishAndSave}
              className="w-full py-3.5 rounded-2xl bg-emerald-500 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 hover:opacity-95 active:scale-95 transition-all whitespace-nowrap"
            >
              <CheckCircle2 size={18} className="shrink-0" />
              <span>Finalizar y pasar al registro</span>
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
