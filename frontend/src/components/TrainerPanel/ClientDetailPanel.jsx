import ModalPortal from '../ModalPortal';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BeakerIcon,
  CalendarDaysIcon,
  ChartPieIcon,
  ChevronLeftIcon,
  FireIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline';
import { Activity, Copy, Dumbbell, LayoutGrid, Pencil, Plus, Trophy, Utensils } from 'lucide-react';
import apiClient from '../../services/apiClient';
import { useToast } from '../../hooks/useToast';
import UserAvatar from '../UserAvatar';
import {
  ClientBodyEvolutionSection,
  ClientNutritionSection,
  ClientWorkoutsAndPRsSection,
  TrainerPrivateNotesCard,
} from './ClientProgressSections';

const DailyDetailView = React.lazy(() => import('../progress/DailyDetailView'));
const RoutineEditor = React.lazy(() => import('../../pages/RoutineEditor'));

const WEEKDAYS = [
  { id: '1', label: 'Lunes', short: 'L' },
  { id: '2', label: 'Martes', short: 'M' },
  { id: '3', label: 'Miércoles', short: 'X' },
  { id: '4', label: 'Jueves', short: 'J' },
  { id: '5', label: 'Viernes', short: 'V' },
  { id: '6', label: 'Sábado', short: 'S' },
  { id: '0', label: 'Domingo', short: 'D' },
];

const TABS = [
  { id: 'summary', label: 'Resumen', icon: LayoutGrid },
  { id: 'progress', label: 'Peso y Medidas', icon: Activity },
  { id: 'nutrition', label: 'Nutrición', icon: Utensils },
  { id: 'training', label: 'Entrenos y PRs', icon: Trophy },
];

// Fast Cache for Client Detail
const clientDetailCache = new Map();

export default function ClientDetailPanel({ client, onBack }) {
  const cached = clientDetailCache.get(client.id);
  const [activeTab, setActiveTab] = useState('summary');
  const [workouts, setWorkouts] = useState(() => cached?.workouts || []);
  const [assignedRoutines, setAssignedRoutines] = useState(() => cached?.assignedRoutines || []);
  const [allRoutines, setAllRoutines] = useState(() => cached?.allRoutines || []);
  const [editingRoutineId, setEditingRoutineId] = useState(null);
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [cloningId, setCloningId] = useState(null);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [physicalProfile, setPhysicalProfile] = useState(() => ({
    weight: client?.weight ?? null,
    height: client?.height ?? null,
    age: client?.age ?? null,
    gender: client?.gender ?? null,
    goal: client?.goal ?? null,
    activity_level: client?.activity_level ?? null,
  }));
  const [progress, setProgress] = useState(
    () =>
      cached?.progress || {
        trainerNotes: '',
        bodyWeight: [],
        bodyMeasurements: [],
        nutritionLogs: [],
        waterLogs: [],
        personalRecords: [],
      }
  );
  const [loading, setLoading] = useState(() => !cached);

  const [notesState, setNotesState] = useState(() => ({
    draft: cached?.progress?.trainerNotes || '',
    saved: cached?.progress?.trainerNotes || '',
  }));
  const [savingNotes, setSavingNotes] = useState(false);

  const [trainingDays, setTrainingDays] = useState(client?.anamnesisData?.trainingDays || []);
  const [savingDays, setSavingDays] = useState(false);
  const [detailedLog, setDetailedLog] = useState(null);

  const { addToast } = useToast();

  useEffect(() => {
    let active = true;
    const loadClientDetail = async () => {
      try {
        const entry = clientDetailCache.get(client.id);
        if (!entry) setLoading(true);
        else {
          const initialNotes = entry.progress?.trainerNotes || '';
          setNotesState({ draft: initialNotes, saved: initialNotes });
        }

        const [workoutsData, routinesData, progressData] = await Promise.all([
          apiClient(`/trainer/clients/${client.id}/workouts`),
          apiClient('/trainer/routines'),
          apiClient(`/trainer/clients/${client.id}/progress`),
        ]);

        if (!active) return;

        const wData = workoutsData || [];
        const allList = routinesData || [];
        const assigned = allList.filter((r) => r.AssignedClients?.some((c) => c.id === client.id));
        const normalizedProgress = {
          trainerNotes: progressData?.trainerNotes || '',
          bodyWeight: progressData?.bodyWeight || [],
          bodyMeasurements: progressData?.bodyMeasurements || [],
          nutritionLogs: progressData?.nutritionLogs || [],
          waterLogs: progressData?.waterLogs || [],
          personalRecords: progressData?.personalRecords || [],
        };

        setWorkouts(wData);
        setAllRoutines(allList);
        setAssignedRoutines(assigned);
        setProgress(normalizedProgress);
        setNotesState((prev) => ({
          draft: prev.draft !== prev.saved ? prev.draft : normalizedProgress.trainerNotes,
          saved: normalizedProgress.trainerNotes,
        }));
        clientDetailCache.set(client.id, {
          workouts: wData,
          allRoutines: allList,
          assignedRoutines: assigned,
          progress: normalizedProgress,
        });
      } catch (err) {
        console.error(err);
        if (active) addToast('Error al cargar datos del cliente', 'error');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadClientDetail();
    return () => {
      active = false;
    };
  }, [client.id, addToast]);

  const reloadRoutines = async () => {
    try {
      const allList = (await apiClient('/trainer/routines')) || [];
      const assigned = allList.filter((r) => r.AssignedClients?.some((c) => c.id === client.id));
      setAllRoutines(allList);
      setAssignedRoutines(assigned);
      const existing = clientDetailCache.get(client.id);
      if (existing) {
        clientDetailCache.set(client.id, { ...existing, allRoutines: allList, assignedRoutines: assigned });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handlePersonalizeRoutine = async (routine, replaceAssignment = true) => {
    if (cloningId) return;
    setCloningId(routine.id);
    try {
      const res = await apiClient(`/trainer/routines/${routine.id}/duplicate`, {
        method: 'POST',
        body: {
          clientId: client.id,
          replaceAssignment,
        },
      });
      const created = res?.routine;
      addToast(`Copia creada para ${client.name.split(' ')[0]}`, 'success');
      setCloneModalOpen(false);
      await reloadRoutines();
      if (created?.id) {
        setEditingRoutineId(created.id);
      }
    } catch (err) {
      addToast(err?.response?.data?.error || 'Error al personalizar la rutina', 'error');
    } finally {
      setCloningId(null);
    }
  };

  const handleSeedDemo = async (scope) => {
    if (seedingDemo) return;
    setSeedingDemo(true);
    try {
      const res = await apiClient(`/trainer/clients/${client.id}/demo-data`, {
        method: 'POST',
        body: { scope },
      });
      if (res?.clientProfile) {
        setPhysicalProfile(res.clientProfile);
        Object.assign(client, res.clientProfile);
      }
      const [workoutsData, progressData] = await Promise.all([
        apiClient(`/trainer/clients/${client.id}/workouts`),
        apiClient(`/trainer/clients/${client.id}/progress`),
      ]);
      const wData = workoutsData || [];
      const normalizedProgress = {
        trainerNotes: progressData?.trainerNotes || '',
        bodyWeight: progressData?.bodyWeight || [],
        bodyMeasurements: progressData?.bodyMeasurements || [],
        nutritionLogs: progressData?.nutritionLogs || [],
        waterLogs: progressData?.waterLogs || [],
        personalRecords: progressData?.personalRecords || [],
      };
      setWorkouts(wData);
      setProgress(normalizedProgress);
      const existing = clientDetailCache.get(client.id);
      if (existing) {
        clientDetailCache.set(client.id, { ...existing, workouts: wData, progress: normalizedProgress });
      }
      addToast('Datos de prueba generados', 'success');
    } catch (err) {
      addToast(err?.response?.data?.error || 'Error al generar datos de prueba', 'error');
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      const res = await apiClient(`/trainer/clients/${client.id}/notes`, {
        method: 'PUT',
        body: { notes: notesState.draft },
      });
      const persisted = res?.trainerNotes ?? notesState.draft;
      setNotesState({ draft: persisted, saved: persisted });
      setProgress((prev) => {
        const next = { ...prev, trainerNotes: persisted };
        const existing = clientDetailCache.get(client.id);
        if (existing) clientDetailCache.set(client.id, { ...existing, progress: next });
        return next;
      });
      addToast('Notas privadas guardadas', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al guardar las notas privadas', 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const toggleDay = async (dayId) => {
    if (savingDays) return;
    const newDays = trainingDays.includes(dayId)
      ? trainingDays.filter((d) => d !== dayId)
      : [...trainingDays, dayId];

    setTrainingDays(newDays);
    setSavingDays(true);
    try {
      const updatedAnamnesis = { ...client.anamnesisData, trainingDays: newDays };
      await apiClient(`/trainer/clients/${client.id}/anamnesis`, {
        method: 'POST',
        body: { anamnesisData: updatedAnamnesis },
      });
      client.anamnesisData = updatedAnamnesis;
    } catch (err) {
      console.error(err);
      addToast('Error al guardar días de entrenamiento', 'error');
    } finally {
      setSavingDays(false);
    }
  };

  const latestWeight = useMemo(() => {
    if (progress.bodyWeight?.length) {
      const last = progress.bodyWeight[progress.bodyWeight.length - 1];
      return parseFloat(last.weight_kg);
    }
    return physicalProfile.weight ? parseFloat(physicalProfile.weight) : null;
  }, [progress.bodyWeight, physicalProfile.weight]);

  const targets = useMemo(() => {
    const weight = latestWeight ?? (physicalProfile.weight ? parseFloat(physicalProfile.weight) : null);
    const { height, age, gender, goal, activity_level } = physicalProfile;
    if (!weight || !height || !age || !gender || !goal) {
      return null;
    }

    const bmr = 10 * weight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161);
    let cal = bmr * (activity_level || 1.2);
    if (goal === 'lose') cal -= 500;
    if (goal === 'gain') cal += 500;
    cal = Math.round(cal);

    let protMult = 1.6;
    if (goal === 'lose') protMult = 2.0;
    else if (goal === 'gain') protMult = 1.8;

    return {
      calories: cal,
      protein: Math.round(weight * protMult),
      water: Math.round(weight * 35),
      sugar: Math.round((cal * 0.1) / 4),
    };
  }, [latestWeight, physicalProfile]);

  return (
    <div className="w-full h-full pb-[calc(var(--safe-bottom)+20px)] pt-[var(--safe-top)] overflow-y-auto">
      <div className="px-4 pt-5 pb-28 md:pb-10 md:p-8 max-w-4xl mx-auto space-y-6 relative">
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Volver a clientes"
              className="w-10 h-10 shrink-0 -ml-1 rounded-full flex items-center justify-center text-text-primary hover:bg-bg-secondary/70 transition-colors active:scale-95"
            >
              <ChevronLeftIcon className="w-6 h-6" />
            </button>

            <UserAvatar user={client} size={14} className="shrink-0 ring-2 ring-black/5 dark:ring-white/10 shadow-sm" />

            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black text-text-primary truncate">{client.name}</h1>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xs sm:text-sm text-text-secondary">@{client.username}</p>
                {latestWeight ? (
                  <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent text-[11px] font-bold">
                    {latestWeight} kg
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Navegación por secciones */}
        <div className="flex items-center gap-1.5 p-1.5 bg-bg-secondary border border-glass-border rounded-2xl overflow-x-auto no-scrollbar shadow-sm">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-fit inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'summary' && (
          <div className="space-y-6">
            <TrainerPrivateNotesCard
              notes={notesState.draft}
              savedNotes={notesState.saved}
              onChange={(val) => setNotesState((prev) => ({ ...prev, draft: val }))}
              onSave={handleSaveNotes}
              saving={savingNotes}
            />

            {/* Nutrición y Macros recomendados */}
            <section className="space-y-3">
              <h2 className="text-lg font-bold flex items-center gap-2 px-1 text-text-primary">
                <ChartPieIcon className="w-5 h-5 text-purple-500" />
                Recomendaciones de Nutrición
              </h2>
              <div className="bg-bg-secondary border border-glass-border rounded-3xl p-5 sm:p-6 shadow-sm">
                {targets ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    <div className="flex flex-col items-center justify-center p-4 bg-orange-500/10 rounded-2xl ring-1 ring-orange-500/20">
                      <FireIcon className="w-6 h-6 text-orange-500 mb-2" />
                      <span className="text-2xl font-black text-text-primary">{targets.calories}</span>
                      <span className="text-xs text-text-secondary font-bold">Kcal</span>
                    </div>
                    <div className="flex flex-col items-center justify-center p-4 bg-blue-500/10 rounded-2xl ring-1 ring-blue-500/20">
                      <BeakerIcon className="w-6 h-6 text-blue-500 mb-2" />
                      <span className="text-2xl font-black text-text-primary">{targets.water}</span>
                      <span className="text-xs text-text-secondary font-bold">ml Agua</span>
                    </div>
                    <div className="flex flex-col items-center justify-center p-4 bg-green-500/10 rounded-2xl ring-1 ring-green-500/20">
                      <ChartPieIcon className="w-6 h-6 text-green-500 mb-2" />
                      <span className="text-2xl font-black text-text-primary">{targets.protein}</span>
                      <span className="text-xs text-text-secondary font-bold">g Proteína</span>
                    </div>
                    <div className="flex flex-col items-center justify-center p-4 bg-pink-500/10 rounded-2xl ring-1 ring-pink-500/20">
                      <ChartPieIcon className="w-6 h-6 text-pink-500 mb-2" />
                      <span className="text-2xl font-black text-text-primary">{targets.sugar}</span>
                      <span className="text-xs text-text-secondary font-bold">g Azúcar</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 text-text-secondary p-4 bg-black/5 dark:bg-white/5 rounded-2xl">
                    <InformationCircleIcon className="w-6 h-6 shrink-0" />
                    <p className="text-sm">
                      El usuario no tiene suficientes datos físicos registrados (peso, altura, edad, etc.) para calcular sus metas nutricionales.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Días planificados */}
            <section className="space-y-3">
              <h2 className="text-lg font-bold flex items-center gap-2 px-1 text-text-primary">
                <CalendarDaysIcon className="w-5 h-5 text-accent" />
                Días de Entrenamiento (Plan)
              </h2>
              <div className="bg-bg-secondary border border-glass-border rounded-3xl p-4 sm:p-6 shadow-sm">
                <div className="flex justify-between items-center gap-1.5 sm:gap-3">
                  {WEEKDAYS.map((day) => {
                    const isSelected = trainingDays.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        disabled={savingDays}
                        onClick={() => toggleDay(day.id)}
                        className={`flex-1 relative flex items-center justify-center h-13 sm:h-16 rounded-2xl border-2 transition-all duration-300 active:scale-90 touch-manipulation ${
                          isSelected
                            ? 'border-accent bg-accent/10 text-accent font-black shadow-md shadow-accent/10'
                            : 'border-glass-border bg-bg-primary text-text-secondary font-medium hover:border-accent/40'
                        }`}
                      >
                        <span className="text-sm sm:text-base leading-none">{day.short}</span>
                        <div
                          className={`absolute bottom-2 w-1.5 h-1.5 rounded-full transition-colors ${
                            isSelected ? 'bg-accent' : 'bg-transparent'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Rutinas Asignadas */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="text-lg font-bold flex items-center gap-2 text-text-primary">
                  <Dumbbell size={20} className="text-accent" />
                  Rutinas Asignadas
                </h2>
                {allRoutines.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCloneModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent/10 text-accent border border-accent/25 text-xs font-bold hover:bg-accent/20 active:scale-95 transition-all"
                  >
                    <Plus size={14} />
                    <span>Clonar plantilla</span>
                  </button>
                )}
              </div>
              <div className="bg-bg-secondary border border-glass-border rounded-3xl p-5 sm:p-6 shadow-sm">
                {loading && !assignedRoutines.length ? (
                  <div className="flex justify-center p-4">
                    <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : assignedRoutines.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {assignedRoutines.map((routine) => (
                      <div
                        key={routine.id}
                        className="flex flex-col gap-3 p-4 bg-bg-primary border border-glass-border rounded-2xl"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {routine.image_url ? (
                            <img src={routine.image_url} alt={routine.name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                          ) : (
                            <div className="w-12 h-12 bg-black/5 dark:bg-white/5 rounded-xl flex items-center justify-center shrink-0">
                              <Dumbbell size={20} className="text-text-muted" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-text-primary truncate">{routine.name}</p>
                            <p className="text-xs text-text-secondary truncate">
                              {routine.RoutineExercises?.length || 0} ejercicios · {routine.AssignedClients?.length || 1} asignados
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-glass-border">
                          <button
                            type="button"
                            disabled={Boolean(cloningId)}
                            onClick={() => setEditingRoutineId(routine.id)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border text-xs font-bold text-text-primary hover:border-accent/40 transition-colors"
                          >
                            <Pencil size={13} />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(cloningId)}
                            onClick={() => handlePersonalizeRoutine(routine, true)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-accent/10 text-accent border border-accent/25 text-xs font-bold hover:bg-accent/20 transition-colors disabled:opacity-50"
                            title="Crear una copia independiente solo para este cliente"
                          >
                            <Copy size={13} />
                            <span>{cloningId === routine.id ? 'Clonando...' : 'Personalizar'}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center p-6 bg-black/5 dark:bg-white/5 rounded-2xl">
                    <p className="text-sm text-text-secondary font-medium">Este cliente no tiene rutinas asignadas.</p>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'progress' && (
          <ClientBodyEvolutionSection
            bodyWeight={progress.bodyWeight}
            bodyMeasurements={progress.bodyMeasurements}
            fallbackWeight={client.weight}
            loading={loading}
            onSeedDemo={() => handleSeedDemo('body')}
            seedingDemo={seedingDemo}
          />
        )}

        {activeTab === 'nutrition' && (
          <ClientNutritionSection
            nutritionLogs={progress.nutritionLogs}
            waterLogs={progress.waterLogs}
            targets={targets}
            loading={loading}
            onSeedDemo={() => handleSeedDemo('nutrition')}
            seedingDemo={seedingDemo}
          />
        )}

        {activeTab === 'training' && (
          <ClientWorkoutsAndPRsSection
            workouts={workouts}
            personalRecords={progress.personalRecords}
            loading={loading}
            setDetailedLog={setDetailedLog}
            onSeedDemo={() => handleSeedDemo('workouts')}
            seedingDemo={seedingDemo}
          />
        )}
      </div>

      {/* Modal / Vista de Detalle Diario */}
      {detailedLog && detailedLog.length > 0 && (
        <ModalPortal disableSwipeToClose>
          <div className="fixed inset-0 z-[100] bg-bg-primary overflow-y-auto overscroll-y-contain animate-fade-in-up" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
            <div className="sticky top-0 z-10 bg-bg-primary/80 backdrop-blur-xl border-b border-glass-border px-4 py-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDetailedLog(null)}
                className="p-2 -ml-2 text-text-primary hover:bg-white/10 rounded-full transition-colors active:scale-95"
              >
                <ChevronLeftIcon className="w-6 h-6" />
              </button>
              <h2 className="text-xl font-bold">
                Detalle del {new Date(detailedLog[0].workout_date).toLocaleDateString()}
              </h2>
            </div>
            <div className="p-4 max-w-3xl mx-auto pb-safe">
              <React.Suspense fallback={null}>
                <DailyDetailView logs={detailedLog} onClose={() => setDetailedLog(null)} isTrainerMode={true} />
              </React.Suspense>
            </div>
          </div>
        </ModalPortal>
      )}
      {/* Modal Clonar Plantilla para este Cliente */}
      {cloneModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-bg-primary max-w-md w-full rounded-3xl border border-glass-border p-6 shadow-2xl space-y-4">
              <div>
                <h3 className="text-xl font-black text-text-primary">Clonar plantilla para {client.name.split(' ')[0]}</h3>
                <p className="text-sm text-text-secondary mt-1">
                  Elige una plantilla de tu biblioteca para crearle una copia personalizada y abrir el editor.
                </p>
              </div>
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {allRoutines.map((r) => {
                  const alreadyAssigned = assignedRoutines.some((a) => a.id === r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={Boolean(cloningId)}
                      onClick={() => handlePersonalizeRoutine(r, alreadyAssigned)}
                      className="w-full text-left flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-bg-secondary border border-glass-border hover:border-accent/40 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-text-primary truncate">{r.name}</p>
                        <p className="text-xs text-text-secondary">
                          {r.RoutineExercises?.length || 0} ejercicios{alreadyAssigned ? ' · Ya asignada' : ''}
                        </p>
                      </div>
                      <Copy size={16} className="text-accent shrink-0" />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setCloneModalOpen(false)}
                className="w-full py-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border text-sm font-bold text-text-primary"
              >
                Cerrar
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Editor inline de rutina personalizada */}
      {editingRoutineId && (
        <ModalPortal disableSwipeToClose>
          <div className="fixed inset-0 z-[105] bg-bg-primary overflow-y-auto overscroll-y-contain" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
            <div className="sticky top-0 z-20 bg-bg-primary/85 backdrop-blur-xl border-b border-glass-border px-4 py-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setEditingRoutineId(null);
                  reloadRoutines();
                }}
                className="p-2 -ml-1 text-text-primary hover:bg-black/5 dark:hover:bg-white/10 rounded-full transition-colors"
              >
                <ChevronLeftIcon className="w-6 h-6" />
              </button>
              <h2 className="text-lg font-black text-text-primary">Personalizar rutina</h2>
            </div>
            <div className="max-w-4xl mx-auto p-4 pb-safe">
              <React.Suspense fallback={null}>
                <RoutineEditor
                  routine={{ id: editingRoutineId }}
                  isTrainerTemplate={true}
                  onSave={() => {
                    setEditingRoutineId(null);
                    reloadRoutines();
                  }}
                  onCancel={() => {
                    setEditingRoutineId(null);
                    reloadRoutines();
                  }}
                />
              </React.Suspense>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
