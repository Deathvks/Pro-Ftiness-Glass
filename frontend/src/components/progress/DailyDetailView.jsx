import ModalPortal from '../ModalPortal';
/* frontend/src/components/progress/DailyDetailView.jsx */
import React, { useState, useMemo } from 'react';
import {
  Trash2, Link2, Flame, BarChartHorizontal, TrendingUp, Layers, Dumbbell, Link, MapPin, Maximize2, Share2, CalendarClock, ArrowLeft, Check, Pencil, Plus, X } from
'lucide-react';
import { LiquidGlassCloseButton } from '../LiquidGlassBackButton';
import { MapContainer, TileLayer, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { useTranslation } from 'react-i18next';
import ConfirmationModal from '../ConfirmationModal';
import WorkoutSummaryModal from '../WorkoutSummaryModal';
import WorkoutTimeRange from './WorkoutTimeRange';
import { calculateCalories } from '../../utils/helpers';
import { formatDate, toLocalDateTimeInputValue, fromLocalDateTimeInputValue } from '../../utils/dateUtils';
import useAppStore from '../../store/useAppStore';
import { useToast } from '../../hooks/useToast';
import { useAppTheme } from '../../hooks/useAppTheme';

const DailyDetailView = ({ logs, onClose, isTrainerMode = false }) => {
  const { t } = useTranslation(['exercise_names']);
  const { accent } = useAppTheme();

  // AÑADIDO: Traemos 'routines' para buscar el nombre actualizado
  const { userProfile, bodyWeightLog, deleteWorkoutLog, updateWorkoutDate, updateWorkoutSets, routines } = useAppStore((state) => ({
    userProfile: state.userProfile,
    bodyWeightLog: state.bodyWeightLog,
    deleteWorkoutLog: state.deleteWorkoutLog,
    updateWorkoutDate: state.updateWorkoutDate,
    updateWorkoutSets: state.updateWorkoutSets,
    routines: state.routines
  }));
  const { addToast } = useToast();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [logToDelete, setLogToDelete] = useState(null);
  const [deletedLogIds, setDeletedLogIds] = useState([]);
  const [dateOverrides, setDateOverrides] = useState({});
  const [workoutOverrides, setWorkoutOverrides] = useState({});
  const [editingLogId, setEditingLogId] = useState(null);
  const [editingDateValue, setEditingDateValue] = useState('');
  const [isSavingDate, setIsSavingDate] = useState(false);
  const [editingSetsLogId, setEditingSetsLogId] = useState(null);
  const [draftDetails, setDraftDetails] = useState([]);
  const [isSavingSets, setIsSavingSets] = useState(false);

  // Estado para compartir
  const [shareData, setShareData] = useState(null);

  // Estado para el mapa expandido
  const [expandedMapPath, setExpandedMapPath] = useState(null);

  // Estilo de borde MUY sutil para modo oscuro/OLED.
  const subtleBorderClass = 'border-transparent dark:border-white/10';

  const handleDeleteClick = (log) => {
    setLogToDelete(log);
    setShowDeleteConfirm(true);
  };

  const handleShareClick = (log) => {
    // Normalizar detalles para el componente de compartir
    const rawDetails = log.WorkoutLogDetails || [];

    const normalizedDetails = rawDetails.map((ex) => {
      const rawSets = ex.WorkoutLogSets || [];

      const normalizedSets = rawSets.map((s) => ({
        weight_kg: parseFloat(s.weight_kg || 0),
        reps: parseFloat(s.reps || 0),
        is_dropset: !!s.is_dropset,
        is_warmup: !!s.is_warmup,
        set_number: parseInt(s.set_number || 0),
        rir: s.rir !== null && s.rir !== undefined ? parseFloat(s.rir) : null
      }));

      const exName = ex.exercise_name || "Ejercicio";

      return {
        exerciseName: exName,
        setsDone: normalizedSets
      };
    });

    // LÓGICA DE ACTUALIZACIÓN DE NOMBRE:
    // Buscamos si existe la rutina actual en el store con el mismo ID.
    // Si existe, usamos su nombre nuevo. Si no, usamos el histórico del log.
    const currentRoutine = routines.find((r) => r.id === log.routine_id);
    const displayRoutineName = currentRoutine ? currentRoutine.name : log.routine_name;

    setShareData({
      routineName: displayRoutineName,
      duration_seconds: log.duration_seconds || 0,
      calories_burned: log.calories_burned || 0,
      details: normalizedDetails,
      notes: log.notes,
      workout_date: log.workout_date
    });
  };

  const confirmDelete = async () => {
    if (logToDelete) {
      const idToDelete = logToDelete.id;
      const result = await deleteWorkoutLog(idToDelete);

      if (result.success) {
        addToast(result.message, 'success');
        const newDeletedIds = [...deletedLogIds, idToDelete];
        setDeletedLogIds(newDeletedIds);

        const remainingLogs = logs.filter((l) => !newDeletedIds.includes(l.id));
        if (remainingLogs.length === 0) {
          onClose();
        }
      } else {
        addToast(result.message, 'error');
      }
      setShowDeleteConfirm(false);
      setLogToDelete(null);
    }
  };

  const cancelDelete = () => {
    setShowDeleteConfirm(false);
    setLogToDelete(null);
  };

  // Helper para extraer datos de GPS de las notas
  const extractGpsData = (notes) => {
    if (!notes || typeof notes !== 'string') return null;
    const gpsMarker = 'GPS_DATA::';
    const parts = notes.split(gpsMarker);
    if (parts.length > 1) {
      try {
        const path = JSON.parse(parts[1]);
        const userNote = parts[0].trim();
        return { path, userNote };
      } catch (e) {
        console.error("Error parsing GPS data", e);
        return null;
      }
    }
    return null;
  };

  const groupExercises = (exercises) => {
    if (!exercises || exercises.length === 0) return [];
    const groups = [];
    let currentGroup = [];
    for (const ex of exercises) {
      if (currentGroup.length === 0) {
        currentGroup.push(ex);
        continue;
      }
      if (ex.superset_group_id !== null && ex.superset_group_id === currentGroup[0].superset_group_id) {
        currentGroup.push(ex);
      } else {
        groups.push(currentGroup);
        currentGroup = [ex];
      }
    }
    if (currentGroup.length > 0) {
      groups.push(currentGroup);
    }
    return groups;
  };

  const latestWeight = useMemo(() => {
    if (!bodyWeightLog || bodyWeightLog.length === 0) return 75;
    const sortedLog = [...bodyWeightLog].sort((a, b) => new Date(b.log_date) - new Date(a.log_date));
    return parseFloat(sortedLog[0].weight_kg);
  }, [bodyWeightLog]);

  const openedDayKey = useMemo(() => (logs[0]?.workout_date ? formatDate(logs[0].workout_date) : ''), [logs]);

  const handleStartEditDate = (log) => {
    setEditingLogId(log.id);
    setEditingDateValue(toLocalDateTimeInputValue(log.workout_date));
  };

  const handleShiftDayBack = () => {
    const base = editingDateValue ? new Date(editingDateValue) : new Date();
    if (isNaN(base.getTime())) return;
    base.setDate(base.getDate() - 1);
    setEditingDateValue(toLocalDateTimeInputValue(base));
  };

  const handleSaveDate = async (log) => {
    const iso = fromLocalDateTimeInputValue(editingDateValue, log.workout_date);
    if (!iso) {
      addToast('Fecha u hora inválida.', 'error');
      return;
    }

    setIsSavingDate(true);
    const result = await updateWorkoutDate(log.id, iso);
    setIsSavingDate(false);

    if (result.success) {
      addToast(result.message, 'success');
      const nextDate = result.workout_date || iso;
      setDateOverrides((prev) => ({ ...prev, [log.id]: nextDate }));
      setEditingLogId(null);

      // Si el entrenamiento se movió a otro día distinto al modal abierto, cerrarlo o quitarlo de esta vista
      const newDayKey = formatDate(nextDate);
      if (openedDayKey && newDayKey && newDayKey !== openedDayKey) {
        const nextDeleted = [...deletedLogIds, log.id];
        setDeletedLogIds(nextDeleted);
        const remaining = logs.filter((l) => !nextDeleted.includes(l.id));
        if (remaining.length === 0) {
          onClose();
        }
      }
    } else {
      addToast(result.message, 'error');
    }
  };

  const handleStartEditSets = (log) => {
    if (editingSetsLogId === log.id) {
      setEditingSetsLogId(null);
      setDraftDetails([]);
      return;
    }
    setEditingLogId(null);
    const details = (log.WorkoutLogDetails || []).map((ex) => ({
      id: ex.id,
      exercise_name: ex.exercise_name,
      sets: (ex.WorkoutLogSets || []).map((s, idx) => ({
        set_number: s.set_number ?? idx + 1,
        weight_kg: s.weight_kg !== undefined && s.weight_kg !== null ? String(s.weight_kg) : '',
        reps: s.reps !== undefined && s.reps !== null ? String(s.reps) : '',
        rir: s.rir !== undefined && s.rir !== null ? String(s.rir) : '',
        is_warmup: Boolean(s.is_warmup),
        is_dropset: Boolean(s.is_dropset),
      })),
    }));
    setDraftDetails(details);
    setEditingSetsLogId(log.id);
  };

  const handleUpdateDraftSet = (detailIdx, setIdx, field, rawVal) => {
    setDraftDetails((prev) =>
      prev.map((det, dI) => {
        if (dI !== detailIdx) return det;
        return {
          ...det,
          sets: det.sets.map((s, sI) => {
            if (sI !== setIdx) return s;
            if (field === 'is_warmup' || field === 'is_dropset') {
              return { ...s, [field]: !s[field] };
            }
            if (field === 'reps') {
              const digits = String(rawVal ?? '').replace(/[^0-9]/g, '');
              if (!digits) return { ...s, reps: '' };
              const clamped = Math.min(300, parseInt(digits, 10));
              return { ...s, reps: String(clamped) };
            }
            if (field === 'weight_kg' || field === 'rir') {
              let clean = String(rawVal ?? '').replace(',', '.').replace(/[^0-9.]/g, '');
              const firstDot = clean.indexOf('.');
              if (firstDot !== -1) {
                clean = clean.slice(0, firstDot + 1) + clean.slice(firstDot + 1).replace(/\./g, '');
              }
              const maxVal = field === 'weight_kg' ? 2000 : 10;
              const num = parseFloat(clean);
              if (!isNaN(num) && num > maxVal) clean = String(maxVal);
              return { ...s, [field]: clean };
            }
            return { ...s, [field]: rawVal };
          }),
        };
      })
    );
  };

  const handleAddDraftSet = (detailIdx) => {
    setDraftDetails((prev) =>
      prev.map((det, dI) => {
        if (dI !== detailIdx) return det;
        const last = det.sets[det.sets.length - 1];
        return {
          ...det,
          sets: [
            ...det.sets,
            {
              set_number: det.sets.length + 1,
              weight_kg: last ? last.weight_kg : '',
              reps: last ? last.reps : '',
              rir: '',
              is_warmup: false,
              is_dropset: false,
            },
          ],
        };
      })
    );
  };

  const handleRemoveDraftSet = (detailIdx, setIdx) => {
    setDraftDetails((prev) =>
      prev.map((det, dI) => {
        if (dI !== detailIdx) return det;
        const nextSets = det.sets
          .filter((_, sI) => sI !== setIdx)
          .map((s, idx) => ({ ...s, set_number: idx + 1 }));
        return { ...det, sets: nextSets };
      })
    );
  };

  const handleSaveSets = async (log) => {
    if (isSavingSets) return;
    setIsSavingSets(true);
    const payload = draftDetails.map((det) => ({
      id: det.id,
      sets: det.sets.map((s, idx) => ({
        set_number: idx + 1,
        weight_kg: parseFloat(String(s.weight_kg).replace(',', '.')) || 0,
        reps: Math.min(300, Math.max(0, parseInt(String(s.reps), 10) || 0)),
        rir: String(s.rir).trim() === '' ? null : Math.min(10, Math.max(0, parseFloat(String(s.rir).replace(',', '.')) || 0)),
        is_warmup: Boolean(s.is_warmup),
        is_dropset: Boolean(s.is_dropset),
      })),
    }));

    const result = await updateWorkoutSets(log.id, payload);
    setIsSavingSets(false);

    if (result?.success) {
      addToast(result.message || 'Series y pesos actualizados.', 'success');
      if (result.workout) {
        setWorkoutOverrides((prev) => ({ ...prev, [log.id]: result.workout }));
      }
      setEditingSetsLogId(null);
      setDraftDetails([]);
    } else {
      addToast(result?.message || 'Error al guardar cambios.', 'error');
    }
  };

  const visibleLogs = logs
    .filter((log) => !deletedLogIds.includes(log.id))
    .map((log) => {
      const base = workoutOverrides[log.id] ? { ...log, ...workoutOverrides[log.id] } : log;
      return dateOverrides[log.id] ? { ...base, workout_date: dateOverrides[log.id] } : base;
    });

  const totalDuration = visibleLogs.reduce((acc, log) => acc + log.duration_seconds, 0);
  const totalCalories = visibleLogs.reduce((acc, log) => {
    const calories = log.calories_burned || calculateCalories(log.duration_seconds, latestWeight);
    return acc + calories;
  }, 0);

  // Componente auxiliar para renderizar una fila de serie
  const SetRow = ({ set, isWarmup }) =>
  <li className={`flex items-center justify-between p-2 rounded-lg text-xs ${isWarmup ? 'bg-orange-500/10 text-orange-600 border border-orange-500/20' : 'bg-bg-primary shadow-sm'}`}>
      <span className="flex items-center gap-2">
        <span className={`font-mono font-bold ${isWarmup ? 'text-orange-600' : 'text-accent'}`}>
          {set.reps}
        </span>
        <span className="text-[10px] uppercase text-text-tertiary">reps</span>
        <span className="text-text-tertiary">×</span>
        <span className={`font-mono font-bold ${isWarmup ? 'text-orange-600' : 'text-text-primary'}`}>
          {set.weight_kg}
        </span>
        <span className="text-[10px] uppercase text-text-tertiary">kg</span>
        
        {set.rir !== null && set.rir !== undefined &&
      <>
            <span className="text-text-tertiary mx-1">@</span>
            <span className={`font-mono font-bold ${isWarmup ? 'text-orange-600' : 'text-text-primary'}`}>
              {set.rir}
            </span>
            <span className="text-[10px] uppercase text-text-tertiary ml-0.5">rir</span>
          </>
      }
      </span>

      <div className="flex gap-1">
        {set.is_dropset &&
      <span className="bg-red-500/10 text-red-500 font-bold px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider border border-red-500/20">
            Dropset
          </span>
      }
      </div>
    </li>;


  // Componente para renderizar un bloque de ejercicio
  const ExerciseBlock = ({ exercise, isSupersetItem = false }) => {
    const sets = exercise.WorkoutLogSets || [];
    const warmupSets = sets.filter((s) => s.is_warmup);
    const workSets = sets.filter((s) => !s.is_warmup);

    return (
      <div className="w-full">
        {/* Encabezado del Ejercicio */}
        <div className="flex justify-between items-start mb-2">
          <div className="flex items-center gap-2">
            {isSupersetItem && <div className="w-1.5 h-1.5 rounded-full bg-accent mt-1"></div>}
            <p className="font-bold text-sm text-text-primary">
              {t(exercise.exercise_name, { ns: 'exercise_names', defaultValue: exercise.exercise_name })}
            </p>
          </div>
          <div className="text-[10px] text-text-tertiary flex flex-col items-end">
            <span className="flex items-center gap-1"><BarChartHorizontal size={10} /> Vol: {exercise.total_volume}kg</span>
            <span className="flex items-center gap-1"><TrendingUp size={10} /> Max: {exercise.best_set_weight}kg</span>
          </div>
        </div>

        <div className={`space-y-2 ${isSupersetItem ? `pl-3 border-l ${subtleBorderClass} ml-0.5` : ''}`}>
          {/* Sección de Calentamiento */}
          {warmupSets.length > 0 &&
          <div>
              <p className="text-[10px] font-bold text-orange-500/80 uppercase tracking-wider mb-1 flex items-center gap-1">
                <Flame size={10} /> Calentamiento
              </p>
              <ul className="space-y-1">
                {warmupSets.map((set, i) => <SetRow key={i} set={set} isWarmup={true} />)}
              </ul>
            </div>
          }

          {/* Sección de Series Efectivas */}
          {workSets.length > 0 ?
          <div>
              {warmupSets.length > 0 &&
            <p className="text-[10px] font-bold text-accent/80 uppercase tracking-wider mb-1 flex items-center gap-1 mt-2">
                  <Dumbbell size={10} /> Series Efectivas
                </p>
            }
              <ul className="space-y-1">
                {workSets.map((set, i) => <SetRow key={i} set={set} isWarmup={false} />)}
              </ul>
            </div> :

          sets.length === 0 && <p className="text-xs text-text-tertiary italic">Sin series registradas</p>
          }
        </div>
      </div>);

  };

  return (
    <>
      <ModalPortal>
        <div 
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-[fade-in_0.2s_ease-out] p-0 sm:p-4 pt-[var(--safe-top,env(safe-area-inset-top,0px))]"
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          {/* Contenedor Modal: En móvil se abre como Bottom Sheet a altura completa (92vh) con swipe pill */}
          <div className={`relative w-full max-w-2xl p-0 flex flex-col bg-bg-primary rounded-t-[32px] sm:rounded-3xl shadow-2xl border ${subtleBorderClass} h-[92vh] sm:h-auto sm:max-h-[90vh] overflow-hidden animate-[slide-up_0.3s_ease-out] sm:animate-[scale-in_0.2s_ease-out]`}>
            {/* Indicador visual de arrastre / pill para móvil */}
            <div className="w-12 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto my-2.5 sm:hidden shrink-0" />

            {/* Header (Fijo) */}
            <div className={`px-5 py-4 sm:p-6 border-b ${subtleBorderClass} bg-bg-secondary flex justify-between items-center z-10 shrink-0`}>
              <div>
                <h3 className="text-xl font-bold text-text-primary">Resumen del Día</h3>
                {logs.length > 0 &&
                  <p className="text-text-muted text-sm capitalize">{new Date(logs[0].workout_date).toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                  }
              </div>
              <LiquidGlassCloseButton onClick={onClose} />
            </div>

            {/* Estadísticas (Fijo) */}
            <div className={`grid grid-cols-2 gap-4 text-center shrink-0 p-4 bg-bg-primary border-b ${subtleBorderClass}`}>
              <div className={`bg-bg-secondary p-2 rounded-xl border ${subtleBorderClass} shadow-sm`}>
                <span className="text-xs text-text-secondary block mb-1">Duración</span>
                <strong className="text-lg text-text-primary">{Math.round(totalDuration / 60)} min</strong>
              </div>
              <div className={`bg-bg-secondary p-2 rounded-xl border ${subtleBorderClass} shadow-sm`}>
                <span className="text-xs text-text-secondary block mb-1">Calorías</span>
                <strong className="text-lg text-text-primary">{totalCalories} kcal</strong>
              </div>
            </div>

            {/* Lista Scrollable (Flexible) */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 flex flex-col gap-4 bg-bg-primary min-h-0 pb-[calc(var(--safe-bottom)+2rem)] sm:pb-6">
            {visibleLogs.map((log) => {
                const exerciseGroups = groupExercises(log.WorkoutLogDetails);
                const isCardioOnly = !log.WorkoutLogDetails || log.WorkoutLogDetails.length === 0;
                const gpsData = extractGpsData(log.notes); // Extraer datos GPS si existen

                return (
                  <div key={log.id} className={`bg-bg-secondary rounded-2xl overflow-hidden border ${subtleBorderClass} shadow-sm shrink-0`}>
                  {/* Header de la Rutina */}
                  <div className={`flex justify-between items-center p-4 bg-gray-500/5 border-b ${subtleBorderClass}`}>
                    {/* AÑADIDO: Visualización también actualizada en la lista, por consistencia */}
                    <h5 className="font-bold text-accent truncate pr-4 text-base">
                      {routines.find((r) => r.id === log.routine_id)?.name || log.routine_name}
                    </h5>
                    <div className="flex items-center gap-1 shrink-0">
                      {!isTrainerMode &&
                        <>
                          {!isCardioOnly && (
                            <button
                              onClick={() => handleStartEditSets(log)}
                              className={`p-2 -m-1 mr-1 rounded-full transition ${editingSetsLogId === log.id ? 'text-accent bg-accent/15' : 'text-text-muted hover:text-accent hover:bg-white/5'}`}
                              title="Editar series y pesos"
                              aria-label="Editar series y pesos">
                              <Pencil size={17} />
                            </button>
                          )}
                          <button
                            onClick={() => (editingLogId === log.id ? setEditingLogId(null) : handleStartEditDate(log))}
                            className={`p-2 -m-1 mr-1 rounded-full transition ${editingLogId === log.id ? 'text-accent bg-accent/15' : 'text-text-muted hover:text-accent hover:bg-white/5'}`}
                            title="Cambiar fecha de inicio">
                            <CalendarClock size={18} />
                          </button>
                          <button
                            onClick={() => handleShareClick(log)}
                            className="p-2 -m-1 mr-1 rounded-full text-text-muted hover:text-accent hover:bg-white/5 transition"
                            title="Compartir">
                            
                            <Share2 size={18} />
                          </button>
                          <button
                            onClick={() => handleDeleteClick(log)}
                            className="p-2 -m-1 rounded-full text-text-muted hover:text-red-500 hover:bg-white/5 transition"
                            title="Eliminar">
                            
                            <Trash2 size={18} />
                          </button>
                        </>
                        }
                    </div>
                  </div>

                  <div className="p-4 space-y-4">

                    <WorkoutTimeRange
                      startDate={log.workout_date}
                      durationSeconds={log.duration_seconds}
                      showYear
                    />

                    {editingLogId === log.id && (
                      <div className={`p-3 rounded-xl bg-bg-primary border ${subtleBorderClass} space-y-2.5`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-text-primary flex items-center gap-1.5">
                            <CalendarClock size={14} className="text-accent" />
                            Ajustar fecha y hora de inicio
                          </span>
                          <button
                            type="button"
                            onClick={handleShiftDayBack}
                            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 transition flex items-center gap-1"
                          >
                            <ArrowLeft size={12} />
                            Mover al día anterior
                          </button>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="datetime-local"
                            value={editingDateValue}
                            onChange={(e) => setEditingDateValue(e.target.value)}
                            className="flex-1 px-3 py-2 rounded-xl bg-bg-secondary border border-glass-border text-xs font-mono text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50"
                          />
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSaveDate(log)}
                              disabled={isSavingDate}
                              className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-accent text-accent-contrast text-xs font-bold hover:opacity-90 transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              <Check size={14} />
                              {isSavingDate ? 'Guardando...' : 'Guardar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingLogId(null)}
                              className="px-3 py-2 rounded-xl bg-bg-secondary border border-glass-border text-xs font-semibold text-text-secondary hover:text-text-primary transition"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>

                        {editingDateValue && (
                          <WorkoutTimeRange
                            startDate={fromLocalDateTimeInputValue(editingDateValue, log.workout_date)}
                            durationSeconds={log.duration_seconds}
                            showYear
                          />
                        )}
                      </div>
                    )}

                    {/* Mapa GPS si existe */}
                    {gpsData && gpsData.path && gpsData.path.length > 0 &&
                      <div
                        className={`bg-bg-primary rounded-xl overflow-hidden border ${subtleBorderClass} h-40 relative z-0 cursor-pointer group`}
                        onClick={() => setExpandedMapPath(gpsData.path)}>
                        
                        <MapContainer
                          center={gpsData.path[Math.floor(gpsData.path.length / 2)]}
                          zoom={14}
                          style={{ height: '100%', width: '100%' }}
                          zoomControl={false}
                          attributionControl={false}
                          dragging={false} // Mapa estático
                          scrollWheelZoom={false}
                          doubleClickZoom={false}>
                          
                          <TileLayer
                            url="https://mt{s}.google.com/vt/lyrs=m&hl=es&x={x}&y={y}&z={z}"
                            subdomains={['0', '1', '2', '3']}
                            maxZoom={20}
                            attribution="&copy; Google Maps" />
                          
                          <Polyline
                            positions={gpsData.path}
                            pathOptions={{ color: '#22c55e', weight: 4, opacity: 0.8 }} />
                          
                        </MapContainer>

                        {/* Overlay y Botón de expansión */}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors z-[401]" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-[402] bg-black/50 p-2 rounded-full text-white backdrop-blur-sm">
                          <Maximize2 size={20} />
                        </div>

                        <div className="absolute top-2 right-2 bg-black/50 backdrop-blur-sm px-2 py-1 rounded text-[10px] text-white flex items-center gap-1 z-[400]">
                          <MapPin size={10} /> Ruta GPS
                        </div>
                      </div>
                      }

                    {/* Notas (Priorizar nota limpia si hay GPS, sino nota completa) */}
                    {(gpsData ? gpsData.userNote : log.notes) &&
                      <div className={`bg-bg-primary p-3 rounded-xl border ${subtleBorderClass}`}>
                        <p className="font-semibold text-xs text-accent mb-1 flex items-center gap-1"><Link2 size={10} /> Notas</p>
                        <p className="text-sm text-text-secondary whitespace-pre-wrap italic">
                          "{gpsData ? gpsData.userNote : log.notes}"
                        </p>
                      </div>
                      }

                    {isCardioOnly ?
                      <div className={`flex justify-around text-center py-3 bg-bg-primary rounded-xl border ${subtleBorderClass}`}>
                        <div>
                          <p className="text-xs text-text-tertiary mb-1">Tiempo</p>
                          <p className="font-mono font-bold text-xl text-text-primary">{Math.round(log.duration_seconds / 60)}<span className="text-xs ml-1 font-sans text-text-tertiary">min</span></p>
                        </div>
                        <div>
                          <p className="text-xs text-text-tertiary mb-1">Energía</p>
                          <p className="font-mono font-bold text-xl text-text-primary">{log.calories_burned}<span className="text-xs ml-1 font-sans text-text-tertiary">kcal</span></p>
                        </div>
                      </div> :

                      editingSetsLogId === log.id ? (
                        <div className="space-y-4">
                          {draftDetails.map((det, dIdx) => (
                            <div key={det.id} className={`p-3 rounded-xl bg-bg-primary border ${subtleBorderClass} space-y-2.5`}>
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-bold text-sm text-text-primary truncate">
                                  {t(det.exercise_name, { ns: 'exercise_names', defaultValue: det.exercise_name })}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => handleAddDraftSet(dIdx)}
                                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent/15 text-accent text-[11px] font-bold hover:bg-accent/25 transition"
                                >
                                  <Plus size={12} />
                                  Añadir serie
                                </button>
                              </div>

                              {det.sets.length === 0 ? (
                                <p className="text-xs text-text-tertiary italic py-1">Sin series. Pulsa «Añadir serie» para crear una.</p>
                              ) : (
                                <>
                                  <div className="grid grid-cols-12 gap-1.5 text-[10px] font-bold uppercase text-text-tertiary text-center px-0.5">
                                    <span className="col-span-2">#</span>
                                    <span className="col-span-3">Kg</span>
                                    <span className="col-span-3">Reps</span>
                                    <span className="col-span-2">RIR</span>
                                    <span className="col-span-2">Acc.</span>
                                  </div>
                                  <div className="space-y-1.5">
                                    {det.sets.map((s, sIdx) => (
                                      <div key={sIdx} className="grid grid-cols-12 gap-1.5 items-center">
                                        <button
                                          type="button"
                                          onClick={() => handleUpdateDraftSet(dIdx, sIdx, 'is_warmup')}
                                          title={s.is_warmup ? 'Calentamiento (toca para pasar a efectiva)' : 'Serie efectiva (toca para calentamiento)'}
                                          className={`col-span-2 h-9 rounded-lg text-xs font-black flex items-center justify-center transition ${
                                            s.is_warmup
                                              ? 'bg-orange-500/15 text-orange-500 border border-orange-500/30'
                                              : 'bg-bg-secondary text-text-secondary border border-glass-border'
                                          }`}
                                        >
                                          {s.is_warmup ? <Flame size={13} /> : sIdx + 1}
                                        </button>
                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          value={s.weight_kg}
                                          onChange={(e) => handleUpdateDraftSet(dIdx, sIdx, 'weight_kg', e.target.value)}
                                          placeholder="0"
                                          aria-label={`Peso serie ${sIdx + 1}`}
                                          className="col-span-3 h-9 min-w-0 rounded-lg bg-bg-secondary border border-glass-border px-1.5 text-center text-xs font-mono font-bold text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50"
                                        />
                                        <input
                                          type="text"
                                          inputMode="numeric"
                                          maxLength={3}
                                          value={s.reps}
                                          onChange={(e) => handleUpdateDraftSet(dIdx, sIdx, 'reps', e.target.value)}
                                          placeholder="0"
                                          aria-label={`Repeticiones serie ${sIdx + 1}`}
                                          className="col-span-3 h-9 min-w-0 rounded-lg bg-bg-secondary border border-glass-border px-1.5 text-center text-xs font-mono font-bold text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50"
                                        />
                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          value={s.rir}
                                          onChange={(e) => handleUpdateDraftSet(dIdx, sIdx, 'rir', e.target.value)}
                                          placeholder="-"
                                          aria-label={`RIR serie ${sIdx + 1}`}
                                          className="col-span-2 h-9 min-w-0 rounded-lg bg-bg-secondary border border-glass-border px-1 text-center text-xs font-mono text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50"
                                        />
                                        <div className="col-span-2 flex items-center justify-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => handleUpdateDraftSet(dIdx, sIdx, 'is_dropset')}
                                            title="Dropset"
                                            className={`h-8 w-7 rounded-lg text-[9px] font-black transition ${
                                              s.is_dropset
                                                ? 'bg-red-500/20 text-red-500 border border-red-500/30'
                                                : 'bg-bg-secondary text-text-tertiary border border-glass-border'
                                            }`}
                                          >
                                            DS
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleRemoveDraftSet(dIdx, sIdx)}
                                            title="Eliminar serie"
                                            aria-label={`Eliminar serie ${sIdx + 1}`}
                                            className="h-8 w-7 rounded-lg bg-bg-secondary text-text-tertiary hover:text-red-500 border border-glass-border flex items-center justify-center transition"
                                          >
                                            <X size={12} />
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </>
                              )}
                            </div>
                          ))}

                          <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => { setEditingSetsLogId(null); setDraftDetails([]); }}
                              disabled={isSavingSets}
                              className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-bg-primary border border-glass-border text-xs font-bold text-text-secondary hover:text-text-primary transition"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveSets(log)}
                              disabled={isSavingSets}
                              className="flex-1 px-4 py-2.5 rounded-xl bg-accent text-accent-contrast text-xs font-bold hover:opacity-90 transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              <Check size={14} />
                              {isSavingSets ? 'Guardando...' : 'Guardar series y pesos'}
                            </button>
                          </div>
                        </div>
                      ) :

                      exerciseGroups.map((group, groupIndex) => {
                        const isSuperset = group.length > 1;

                        if (isSuperset) {
                          return (
                            <div key={groupIndex} className={`rounded-xl border ${subtleBorderClass} bg-accent/5 overflow-hidden`}>
                              {/* Header de Superserie */}
                              <div className={`bg-accent/10 px-3 py-2 flex items-center justify-between border-b ${subtleBorderClass}`}>
                                <div className="flex items-center gap-2">
                                  <Layers size={14} className="text-accent" />
                                  <span className="text-xs font-bold text-accent uppercase tracking-wider">Superserie</span>
                                </div>
                                <Link size={12} className="text-accent/50" />
                              </div>

                              <div className="p-3">
                                {group.map((exercise, exIdx) =>
                                <div key={exIdx} className="relative">
                                    {exIdx > 0 &&
                                  <div className="flex justify-center my-3 opacity-30">
                                        <div className="w-0.5 h-4 bg-accent"></div>
                                      </div>
                                  }
                                    <ExerciseBlock exercise={exercise} isSupersetItem={true} />
                                  </div>
                                )}
                              </div>
                            </div>);

                        } else {
                          // Ejercicio Individual
                          return (
                            <div key={groupIndex} className="last:mb-0">
                              <ExerciseBlock exercise={group[0]} isSupersetItem={false} />
                              {groupIndex < exerciseGroups.length - 1 && <div className={`my-4 border-b ${subtleBorderClass}`}></div>}
                            </div>);

                        }
                      })
                      }
                  </div>
                </div>);

              })}
          </div>
        </div>
      </div></ModalPortal>

      {/* MODAL DEL MAPA EXPANDIDO */}
      {expandedMapPath && <ModalPortal>
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-[fade-in_0.2s_ease-out] !pt-[calc(1rem+var(--safe-top))] !pb-[calc(1rem+var(--safe-bottom))]">
          <div className={`relative w-full h-full max-w-4xl max-h-[85vh] bg-bg-primary rounded-2xl overflow-hidden shadow-2xl border ${subtleBorderClass} flex flex-col`}>
            <div className="absolute top-4 right-4 z-[1000]">
              <LiquidGlassCloseButton
                tone="dark"
                onClick={() => setExpandedMapPath(null)}
              />
            </div>
            <MapContainer
              center={expandedMapPath[Math.floor(expandedMapPath.length / 2)]}
              zoom={15}
              style={{ height: '100%', width: '100%' }}>
              
              <TileLayer
                url="https://mt{s}.google.com/vt/lyrs=m&hl=es&x={x}&y={y}&z={z}"
                subdomains={['0', '1', '2', '3']}
                maxZoom={20}
                attribution="&copy; Google Maps" />
              <Polyline positions={expandedMapPath} pathOptions={{ color: '#22c55e', weight: 5, opacity: 0.9 }} />
            </MapContainer>
          </div>
        </div></ModalPortal>
      }

      {showDeleteConfirm &&
      <ConfirmationModal
        message="¿Borrar este entrenamiento? No podrás recuperarlo."
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
        confirmText="Sí, borrar"
        cancelText="Cancelar" />

      }

      {/* MODAL DE COMPARTIR */}
      {shareData &&
      <WorkoutSummaryModal
        workoutData={shareData}
        onClose={() => setShareData(null)}
        isShareMode={true}
        userName={userProfile?.username}
        accentColor={accent} />

      }
    </>);

};

export default DailyDetailView;