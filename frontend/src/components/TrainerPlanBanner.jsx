import React, { useMemo } from 'react';
import { CalendarDays, CheckCircle2, Dumbbell } from 'lucide-react';
import useAppStore from '../store/useAppStore';
import { isWorkoutDoneToday } from '../store/workoutSlice';

const WEEKDAYS = [
  { id: '1', short: 'L', full: 'Lunes' },
  { id: '2', short: 'M', full: 'Martes' },
  { id: '3', short: 'X', full: 'Miércoles' },
  { id: '4', short: 'J', full: 'Jueves' },
  { id: '5', short: 'V', full: 'Viernes' },
  { id: '6', short: 'S', full: 'Sábado' },
  { id: '0', short: 'D', full: 'Domingo' },
];

export default function TrainerPlanBanner({ compact = false, onOpenRoutines }) {
  const userProfile = useAppStore((state) => state.userProfile);
  const workoutLog = useAppStore((state) => state.workoutLog || []);

  const plannedDays = useMemo(() => {
    const raw = userProfile?.anamnesis_data?.trainingDays;
    return Array.isArray(raw) ? raw.map(String) : [];
  }, [userProfile?.anamnesis_data?.trainingDays]);

  const todayId = String(new Date().getDay());
  const trainedToday = useMemo(() => isWorkoutDoneToday(workoutLog), [workoutLog]);

  if (!userProfile?.trainer_id || plannedDays.length === 0) {
    return null;
  }

  const isTrainingDayToday = plannedDays.includes(todayId);
  const trainerName = userProfile?.trainer?.name;

  return (
    <div className={`w-full rounded-[24px] bg-bg-secondary/85 border border-glass-border shadow-sm ${compact ? 'p-4 mb-5' : 'p-4 sm:p-5 mb-6'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-accent-transparent text-accent flex items-center justify-center shrink-0">
            <CalendarDays size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-text-primary truncate">
              Tu plan semanal de entreno
            </h3>
            <p className="text-xs text-text-secondary truncate">
              {trainerName ? `Asignado por ${trainerName}` : 'Asignado por tu entrenador'} · {plannedDays.length} días/sem
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
            trainedToday
              ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/25'
              : isTrainingDayToday
              ? 'bg-accent-transparent text-accent border border-accent-border'
              : 'bg-black/5 dark:bg-white/5 text-text-secondary border border-glass-border'
          }`}
        >
          {trainedToday ? (
            <>
              <CheckCircle2 size={13} />
              <span>¡Entreno de hoy completado!</span>
            </>
          ) : isTrainingDayToday ? (
            <>
              <Dumbbell size={13} />
              <span>Hoy toca entrenar</span>
            </>
          ) : (
            <span>Hoy toca descanso</span>
          )}
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {WEEKDAYS.map((day) => {
          const isPlanned = plannedDays.includes(day.id);
          const isToday = day.id === todayId;
          const isTodayDone = isToday && trainedToday;
          return (
            <div
              key={day.id}
              title={`${day.full}${isPlanned ? ' · Día de entreno' : ' · Descanso'}`}
              className={`flex flex-col items-center justify-center py-2 sm:py-2.5 rounded-2xl border text-center transition-all ${
                isTodayDone
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500 font-black'
                  : isPlanned && isToday
                  ? 'bg-accent text-accent-contrast border-accent shadow-sm font-black'
                  : isPlanned
                  ? 'bg-accent-transparent border-accent-border text-accent font-extrabold'
                  : isToday
                  ? 'bg-bg-primary border-text-muted/40 text-text-primary font-bold'
                  : 'bg-bg-primary/60 border-glass-border text-text-muted font-semibold'
              }`}
            >
              <span className="text-xs sm:text-sm leading-none">{day.short}</span>
              <span className="text-[9px] mt-1 uppercase tracking-wider opacity-85">
                {isToday ? 'Hoy' : isPlanned ? 'ON' : '—'}
              </span>
            </div>
          );
        })}
      </div>

      {onOpenRoutines && isTrainingDayToday && !trainedToday && (
        <button
          type="button"
          onClick={onOpenRoutines}
          className="mt-3 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-accent-transparent border border-accent-border text-accent text-xs font-bold hover:brightness-110 transition-all"
        >
          <Dumbbell size={14} />
          <span>Ir a mis rutinas de hoy</span>
        </button>
      )}
    </div>
  );
}
