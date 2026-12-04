import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  ChevronLeft,
  Dumbbell,
  LayoutGrid,
  RefreshCw,
  Search,
  Trophy,
  UserCheck,
  Users,
  Utensils,
} from 'lucide-react';
import apiClient from '../../services/apiClient';
import { useToast } from '../../hooks/useToast';
import UserAvatar from '../UserAvatar';
import ModalPortal from '../ModalPortal';
import Spinner from '../Spinner';
import CustomSelect from '../CustomSelect';
import {
  ClientBodyEvolutionSection,
  ClientNutritionSection,
  ClientWorkoutsAndPRsSection,
  TrainerPrivateNotesCard,
} from '../TrainerPanel/ClientProgressSections';

export default function AdminTrainersPanel() {
  const { addToast } = useToast();
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [selectedTrainerId, setSelectedTrainerId] = useState(null);
  const [trainerPanel, setTrainerPanel] = useState(null);
  const [loadingPanel, setLoadingPanel] = useState(false);
  const [panelTab, setPanelTab] = useState('clients'); // 'clients' | 'routines'
  const [clientFilter, setClientFilter] = useState('active'); // 'active' | 'alerts' | 'past'
  const [clientSearch, setClientSearch] = useState('');

  // Client supervision detail modal
  const [inspectedClient, setInspectedClient] = useState(null);
  const [inspectedDetail, setInspectedDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState('summary');

  // Reassign modal
  const [reassignClient, setReassignClient] = useState(null);
  const [targetTrainerId, setTargetTrainerId] = useState('');
  const [reassigning, setReassigning] = useState(false);

  // Auto-router queue & audit log
  const [mainTab, setMainTab] = useState('trainers'); // 'trainers' | 'router'
  const [leadRouterData, setLeadRouterData] = useState({ queue: [], nextTrainer: null, logs: [] });
  const [loadingRouter, setLoadingRouter] = useState(false);
  const [togglingCoachId, setTogglingCoachId] = useState(null);

  const fetchTrainers = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await apiClient('/admin/trainers');
      setTrainers(Array.isArray(data) ? data : []);
    } catch {
      if (!silent) addToast('Error al cargar entrenadores', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [addToast]);

  const fetchLeadRouter = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingRouter(true);
      const data = await apiClient('/admin/lead-router');
      setLeadRouterData({
        queue: Array.isArray(data?.queue) ? data.queue : [],
        nextTrainer: data?.nextTrainer || null,
        logs: Array.isArray(data?.logs) ? data.logs : [],
      });
    } catch {
      if (!silent) addToast('Error al cargar el registro del reparto automático', 'error');
    } finally {
      if (!silent) setLoadingRouter(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchTrainers(false);
    fetchLeadRouter(false);
    let timer;
    const handleLiveUpdate = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        fetchTrainers(true);
        fetchLeadRouter(true);
      }, 600);
    };
    window.addEventListener('admin-trainers-updated', handleLiveUpdate);
    window.addEventListener('admin-users-updated', handleLiveUpdate);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('admin-trainers-updated', handleLiveUpdate);
      window.removeEventListener('admin-users-updated', handleLiveUpdate);
    };
  }, [fetchTrainers, fetchLeadRouter]);

  const loadTrainerPanel = useCallback(
    async (trainerId) => {
      try {
        setSelectedTrainerId(trainerId);
        setLoadingPanel(true);
        const data = await apiClient(`/admin/trainers/${trainerId}`);
        setTrainerPanel(data);
      } catch {
        addToast('Error al cargar el panel del entrenador', 'error');
      } finally {
        setLoadingPanel(false);
      }
    },
    [addToast]
  );

  const openClientDetail = async (client) => {
    if (!selectedTrainerId) return;
    setInspectedClient(client);
    setDetailTab('summary');
    setLoadingDetail(true);
    try {
      const res = await apiClient(`/admin/trainers/${selectedTrainerId}/clients/${client.id}`);
      setInspectedDetail(res);
    } catch {
      addToast('Error al cargar la ficha del alumno', 'error');
      setInspectedClient(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleToggleCoachAutoLeads = async (coach) => {
    if (!coach || togglingCoachId) return;
    setTogglingCoachId(coach.id);
    try {
      const nextVal = !coach.acceptsAutoLeads;
      const res = await apiClient(`/admin/trainers/${coach.id}/auto-leads`, {
        method: 'PUT',
        body: { acceptsAutoLeads: nextVal },
      });
      addToast(res?.message || 'Estado actualizado', 'success');
      await fetchLeadRouter();
    } catch (err) {
      addToast(err?.response?.data?.error || 'Error al actualizar estado en ruleta', 'error');
    } finally {
      setTogglingCoachId(null);
    }
  };

  const handleReassign = async () => {
    if (!reassignClient || reassigning) return;
    setReassigning(true);
    try {
      const res = await apiClient(`/admin/clients/${reassignClient.id}/reassign`, {
        method: 'PUT',
        body: {
          trainerId: targetTrainerId ? Number(targetTrainerId) : null,
          mode: reassignClient.reassignMode || undefined,
        },
      });
      addToast(res?.message || 'Cliente actualizado', 'success');
      setReassignClient(null);
      await Promise.all([
        fetchTrainers(),
        fetchLeadRouter(),
        selectedTrainerId ? loadTrainerPanel(selectedTrainerId) : Promise.resolve(),
      ]);
    } catch (err) {
      addToast(err?.response?.data?.error || 'Error al reasignar cliente', 'error');
    } finally {
      setReassigning(false);
    }
  };

  const filteredTrainers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return trainers;
    return trainers.filter(
      (t) => t.name?.toLowerCase().includes(q) || t.username?.toLowerCase().includes(q) || t.email?.toLowerCase().includes(q)
    );
  }, [trainers, search]);

  const totals = useMemo(() => {
    return trainers.reduce(
      (acc, t) => ({
        trainers: acc.trainers + 1,
        activeClients: acc.activeClients + (t.activeClientsCount || 0),
        alerts: acc.alerts + (t.alertsCount || 0),
        trainedToday: acc.trainedToday + (t.trainedTodayCount || 0),
      }),
      { trainers: 0, activeClients: 0, alerts: 0, trainedToday: 0 }
    );
  }, [trainers]);

  const trainerSelectOptions = useMemo(() => ([
    { value: '', label: 'Sin entrenador (usuario independiente)' },
    ...trainers.map((t) => ({
      value: String(t.id),
      label: `${t.name} (@${t.username})`,
    })),
  ]), [trainers]);

  const filteredPanelClients = useMemo(() => {
    const list = trainerPanel?.clients || [];
    const q = clientSearch.trim().toLowerCase();
    return list.filter((c) => {
      if (clientFilter === 'active' && !c.isActive) return false;
      if (clientFilter === 'past' && c.isActive) return false;
      if (clientFilter === 'alerts' && (!c.isActive || !(c.alerts?.length > 0))) return false;
      if (!q) return true;
      return c.name?.toLowerCase().includes(q) || c.username?.toLowerCase().includes(q);
    });
  }, [trainerPanel?.clients, clientFilter, clientSearch]);

  const renderReassignModal = () =>
    reassignClient && (
      <ModalPortal>
        <div
          onClick={() => !reassigning && setReassignClient(null)}
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center pt-[calc(var(--safe-top,env(safe-area-inset-top,0px))+16px)] px-0 sm:p-4 pb-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-bg-primary w-full max-w-md rounded-t-[32px] rounded-b-none sm:rounded-3xl border border-b-0 sm:border-b border-glass-border p-5 sm:p-6 pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom,0px))+20px)] sm:pb-6 shadow-2xl space-y-4 animate-[slide-up_0.3s_ease-out] sm:animate-none"
          >
            <div className="w-12 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto -mt-1 sm:hidden" />
            <h3 className="text-lg font-black text-text-primary">
              {reassignClient.reassignMode === 'lead' ? 'Reasignar consulta' : 'Reasignar alumno'}
            </h3>
            <p className="text-sm text-text-secondary">
              Elige el nuevo entrenador de <strong>{reassignClient.name || reassignClient.username}</strong> o desvincúlalo de cualquier entrenador.
            </p>
            <CustomSelect
              value={targetTrainerId}
              onChange={(val) => setTargetTrainerId(val ?? '')}
              options={trainerSelectOptions}
              placeholder="Selecciona un entrenador"
              searchable={trainers.length > 5}
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={reassigning}
                onClick={() => setReassignClient(null)}
                className="flex-1 py-2.5 rounded-xl bg-bg-secondary border border-glass-border text-sm font-bold text-text-primary disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={reassigning}
                onClick={handleReassign}
                className="flex-1 py-2.5 rounded-xl bg-accent text-accent-contrast text-sm font-bold disabled:opacity-60"
              >
                {reassigning ? 'Guardando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      </ModalPortal>
    );

  if (selectedTrainerId) {
    const trainer = trainerPanel?.trainer || trainers.find((t) => t.id === selectedTrainerId);
    const routines = trainerPanel?.routines || [];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedTrainerId(null);
                setTrainerPanel(null);
              }}
              className="p-2 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-primary transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            {trainer && <UserAvatar user={trainer} size={11} className="shrink-0" />}
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-text-primary truncate">
                Panel de {trainer?.name || 'Entrenador'}
              </h2>
              <p className="text-xs text-text-secondary truncate">
                @{trainer?.username} · {trainer?.role === 'admin' ? 'Admin / Coach' : 'Entrenador'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadTrainerPanel(selectedTrainerId)}
            disabled={loadingPanel}
            className="p-2.5 rounded-xl bg-bg-secondary border border-glass-border text-text-primary hover:border-accent/40 transition-colors"
            title="Actualizar panel del entrenador"
          >
            <RefreshCw size={17} className={loadingPanel ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Sub-tabs del entrenador */}
        <div className="flex gap-2 p-1.5 rounded-2xl bg-bg-secondary border border-glass-border w-fit max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setPanelTab('clients')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              panelTab === 'clients' ? 'bg-accent text-accent-contrast shadow-sm' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Alumnos ({trainerPanel?.clients?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('routines')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              panelTab === 'routines' ? 'bg-accent text-accent-contrast shadow-sm' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Rutinas ({routines.length})
          </button>
        </div>

        {loadingPanel && !trainerPanel ? (
          <div className="flex justify-center p-10">
            <Spinner size={28} />
          </div>
        ) : panelTab === 'clients' ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Buscar alumno de este entrenador..."
                  className="w-full rounded-xl bg-bg-secondary border border-glass-border pl-10 pr-4 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/40"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {[
                  { id: 'active', label: 'Activos' },
                  { id: 'alerts', label: 'Con alertas' },
                  { id: 'past', label: 'Antiguos' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setClientFilter(f.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                      clientFilter === f.id
                        ? 'bg-accent text-accent-contrast border-accent'
                        : 'bg-bg-secondary text-text-secondary border-glass-border'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredPanelClients.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-black/5 dark:bg-white/5 text-sm text-text-secondary">
                No hay alumnos en esta vista.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredPanelClients.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-2xl bg-bg-secondary border border-glass-border flex flex-col gap-3"
                  >
                    <div
                      onClick={() => openClientDetail(c)}
                      className="flex items-center gap-3 cursor-pointer"
                    >
                      <UserAvatar user={c} size={11} className="shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-text-primary truncate">{c.name}</p>
                        <p className="text-xs text-text-secondary truncate">@{c.username}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          c.trainedToday
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : c.adherenceStatus === 'critical'
                            ? 'bg-red-500/15 text-red-500'
                            : c.adherenceStatus === 'warning'
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-black/5 dark:bg-white/5 text-text-secondary'
                        }`}
                      >
                        {c.trainedToday
                          ? 'Entrenó hoy'
                          : c.daysSinceLastWorkout == null
                          ? 'Sin entrenos aún'
                          : `Hace ${c.daysSinceLastWorkout} días`}
                      </span>
                      {c.plannedDaysPerWeek > 0 && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-accent/15 text-accent">
                          {c.workoutsLast7d ?? 0}/{c.plannedDaysPerWeek} sem
                        </span>
                      )}
                      {c.alerts?.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-500">
                          <AlertTriangle size={12} />
                          {c.alerts[0]}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-glass-border">
                      <button
                        type="button"
                        onClick={() => openClientDetail(c)}
                        className="flex-1 py-2 px-3 rounded-xl bg-accent/10 text-accent text-xs font-bold hover:bg-accent/20 transition-colors"
                      >
                        Ver ficha
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReassignClient(c);
                          setTargetTrainerId(String(selectedTrainerId));
                        }}
                        className="inline-flex items-center gap-1.5 py-2 px-3 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border text-xs font-bold text-text-secondary hover:text-text-primary transition-colors"
                      >
                        <ArrowRightLeft size={13} />
                        <span>Reasignar</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {routines.length === 0 ? (
              <div className="col-span-full p-8 text-center rounded-2xl bg-black/5 dark:bg-white/5 text-sm text-text-secondary">
                Este entrenador aún no ha creado rutinas plantilla.
              </div>
            ) : (
              routines.map((r) => (
                <div key={r.id} className="p-4 rounded-2xl bg-bg-secondary border border-glass-border space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-text-primary truncate">{r.name}</p>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-accent/15 text-accent shrink-0">
                      {r.RoutineExercises?.length || 0} ej.
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary">
                    Asignada a {r.AssignedClients?.length || 0} alumno(s)
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {/* Modal reasignar alumno */}
        {renderReassignModal()}

        {/* Modal detalle supervisión alumno */}
        {inspectedClient && (
          <ModalPortal disableSwipeToClose>
            <div
              className="fixed inset-0 z-[115] bg-bg-primary overflow-y-auto overscroll-y-contain pt-[calc(var(--safe-top,env(safe-area-inset-top,0px))+12px)] pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom,0px))+24px)]"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            >
              <div className="max-w-4xl mx-auto px-4 pb-6 pt-2 sm:p-6 space-y-5">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedClient(null);
                      setInspectedDetail(null);
                    }}
                    className="p-2 rounded-full bg-bg-secondary border border-glass-border text-text-primary"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <UserAvatar user={inspectedClient} size={11} />
                  <div className="min-w-0">
                    <h3 className="text-lg font-black text-text-primary truncate">{inspectedClient.name}</h3>
                    <p className="text-xs text-text-secondary">
                      Supervisión Admin · Entrenador: {trainer?.name}
                    </p>
                  </div>
                </div>

                <div className="flex gap-1.5 p-1.5 rounded-2xl bg-bg-secondary border border-glass-border overflow-x-auto">
                  {[
                    { id: 'summary', label: 'Resumen', icon: LayoutGrid },
                    { id: 'progress', label: 'Peso y Medidas', icon: Activity },
                    { id: 'nutrition', label: 'Nutrición', icon: Utensils },
                    { id: 'training', label: 'Entrenos y PRs', icon: Trophy },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDetailTab(tab.id)}
                        className={`flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                          detailTab === tab.id ? 'bg-accent text-accent-contrast' : 'text-text-secondary'
                        }`}
                      >
                        <Icon size={14} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {loadingDetail || !inspectedDetail ? (
                  <div className="flex justify-center p-10">
                    <Spinner size={28} />
                  </div>
                ) : detailTab === 'summary' ? (
                  <div className="space-y-4">
                    <div className="bg-bg-secondary border border-glass-border rounded-2xl p-4 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                        Notas privadas del entrenador
                      </p>
                      <p className="text-sm text-text-primary whitespace-pre-wrap">
                        {inspectedDetail.progress?.trainerNotes || 'Sin notas privadas registradas.'}
                      </p>
                    </div>
                  </div>
                ) : detailTab === 'progress' ? (
                  <ClientBodyEvolutionSection
                    bodyWeight={inspectedDetail.progress?.bodyWeight || []}
                    bodyMeasurements={inspectedDetail.progress?.bodyMeasurements || []}
                  />
                ) : detailTab === 'nutrition' ? (
                  <ClientNutritionSection
                    nutritionLogs={inspectedDetail.progress?.nutritionLogs || []}
                    waterLogs={inspectedDetail.progress?.waterLogs || []}
                  />
                ) : (
                  <ClientWorkoutsAndPRsSection
                    workouts={inspectedDetail.workouts || []}
                    personalRecords={inspectedDetail.progress?.personalRecords || []}
                    setDetailedLog={() => {}}
                  />
                )}
              </div>
            </div>
          </ModalPortal>
        )}
      </div>
    );
  }

  const eventBadgeMap = {
    auto_assigned: { label: 'Reparto auto', cls: 'bg-accent/15 text-accent' },
    admin_reassigned: { label: 'Reasignado', cls: 'bg-amber-500/15 text-amber-500' },
    converted_trainee: { label: 'Pasó a Asesorado', cls: 'bg-emerald-500/15 text-emerald-500' },
    closed_inactivity: { label: 'Cerrado bot', cls: 'bg-black/10 dark:bg-white/10 text-text-secondary' },
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-2 p-1.5 rounded-2xl bg-bg-secondary border border-glass-border w-full sm:w-fit overflow-x-auto">
        <button
          type="button"
          onClick={() => setMainTab('trainers')}
          className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            mainTab === 'trainers' ? 'bg-accent text-accent-contrast shadow-sm' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          Entrenadores ({totals.trainers})
        </button>
        <button
          type="button"
          onClick={() => {
            setMainTab('router');
            fetchLeadRouter();
          }}
          className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            mainTab === 'router' ? 'bg-accent text-accent-contrast shadow-sm' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          Reparto automático ({leadRouterData.logs.length})
        </button>
      </div>

      {mainTab === 'router' ? (
        <div className="space-y-5">
          <div className="p-4 sm:p-5 rounded-3xl bg-bg-secondary border border-glass-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-black text-text-primary">Selector equitativo automático (1, 1, 1…)</p>
              <p className="text-xs text-text-secondary leading-relaxed">
                Cada usuario nuevo que escribe sin entrenador se asigna al entrenador con menos leads/asesorados activos del reparto app. Si entra un coach nuevo con 0, recibe primero hasta igualar y luego rotan uno a uno. Los clientes traídos de fuera no quitan turnos.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchLeadRouter}
              disabled={loadingRouter}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border text-xs font-bold text-text-primary shrink-0"
            >
              <RefreshCw size={14} className={loadingRouter ? 'animate-spin' : ''} />
              <span>Actualizar</span>
            </button>
          </div>

          {/* Estado actual por entrenador */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {leadRouterData.queue.map((coach) => (
              <div
                key={coach.id}
                className={`p-4 rounded-2xl bg-bg-secondary border space-y-3 ${
                  coach.isNextInQueue ? 'border-accent/50 ring-1 ring-accent/25' : 'border-glass-border'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar user={coach} size={10} className="shrink-0" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-bold text-sm text-text-primary truncate">{coach.name}</p>
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-black/5 dark:bg-white/10 text-text-secondary">
                          {coach.role === 'admin' ? 'Admin' : 'Trainer'}
                        </span>
                        {coach.isNextInQueue && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-accent text-accent-contrast">
                            Siguiente en turno
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-text-secondary truncate">@{coach.username}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingCoachId === coach.id}
                    onClick={() => handleToggleCoachAutoLeads(coach)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all shrink-0 ${
                      coach.acceptsAutoLeads
                        ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                        : 'bg-black/5 dark:bg-white/5 text-text-muted border-glass-border'
                    }`}
                  >
                    {togglingCoachId === coach.id
                      ? '...'
                      : coach.acceptsAutoLeads
                      ? 'En reparto'
                      : 'Pausado'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-accent/10 text-accent">
                    App activos: {coach.activeAutoCount} ({coach.openLeadsCount} cons. · {coach.autoTraineesCount} ases.)
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/5 text-text-secondary">
                    Externos manuales: {coach.manualClientsCount}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Registro histórico del selector automático */}
          <div className="space-y-3">
            <h3 className="text-sm font-black text-text-primary uppercase tracking-wider">
              Registro de asignaciones y reasignaciones
            </h3>
            {loadingRouter && leadRouterData.logs.length === 0 ? (
              <div className="flex justify-center p-8">
                <Spinner size={24} />
              </div>
            ) : leadRouterData.logs.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-black/5 dark:bg-white/5 text-sm text-text-secondary">
                Aún no se han producido asignaciones automáticas de consultas nuevas.
              </div>
            ) : (
              <div className="space-y-2.5">
                {leadRouterData.logs.map((log) => {
                  const badge = eventBadgeMap[log.event_type] || eventBadgeMap.auto_assigned;
                  const clientObj = log.Client;
                  const canReassign = Boolean(clientObj?.id);
                  const currentCoachId = clientObj?.trainer_id || clientObj?.lead_trainer_id || log.trainer_id || '';
                  const isTrainee = clientObj?.role === 'trainee' || Boolean(clientObj?.trainer_id);

                  return (
                    <div
                      key={log.id}
                      className="p-4 rounded-2xl bg-bg-secondary border border-glass-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                            {badge.label}
                          </span>
                          <p className="text-sm font-bold text-text-primary truncate">
                            {clientObj?.name || clientObj?.username || `Usuario #${log.client_id}`}
                          </p>
                          {log.Trainer && (
                            <span className="text-xs font-bold text-accent">
                              → {log.Trainer.name || log.Trainer.username}
                            </span>
                          )}
                          {log.PreviousTrainer && (
                            <span className="text-[11px] text-text-muted">
                              (antes: {log.PreviousTrainer.name || log.PreviousTrainer.username})
                            </span>
                          )}
                        </div>
                        {log.reason && (
                          <p className="text-xs text-text-secondary">{log.reason}</p>
                        )}
                        {Array.isArray(log.counts_snapshot) && log.counts_snapshot.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {log.counts_snapshot.map((snap) => (
                              <span
                                key={snap.trainerId}
                                className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/5 text-[10px] font-semibold text-text-secondary"
                              >
                                {snap.name}: {snap.activeAutoCount}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="text-[10px] text-text-muted">
                          {new Date(log.created_at).toLocaleString('es-ES', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {log.AssignedBy ? ` · Por Admin: ${log.AssignedBy.name || log.AssignedBy.username}` : ''}
                        </p>
                      </div>

                      {canReassign && (
                        <button
                          type="button"
                          onClick={() => {
                            setReassignClient({
                              ...clientObj,
                              reassignMode: isTrainee ? 'trainee' : 'lead',
                            });
                            setTargetTrainerId(currentCoachId ? String(currentCoachId) : '');
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border text-xs font-bold text-text-primary hover:border-accent/40 shrink-0"
                        >
                          <ArrowRightLeft size={13} />
                          <span>Reasignar</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-black/5 dark:bg-white/5 rounded-2xl p-4 border border-glass-border">
              <p className="text-xs font-bold text-text-secondary uppercase">Entrenadores</p>
              <p className="text-2xl font-black text-text-primary mt-1">{totals.trainers}</p>
            </div>
            <div className="bg-black/5 dark:bg-white/5 rounded-2xl p-4 border border-glass-border">
              <p className="text-xs font-bold text-text-secondary uppercase">Alumnos activos</p>
              <p className="text-2xl font-black text-text-primary mt-1">{totals.activeClients}</p>
            </div>
            <div className="bg-amber-500/10 rounded-2xl p-4 border border-amber-500/20">
              <p className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase">En alerta</p>
              <p className="text-2xl font-black text-amber-500 mt-1">{totals.alerts}</p>
            </div>
            <div className="bg-emerald-500/10 rounded-2xl p-4 border border-emerald-500/20">
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase">Entrenaron hoy</p>
              <p className="text-2xl font-black text-emerald-500 mt-1">{totals.trainedToday}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar entrenador por nombre, usuario o email..."
                className="w-full rounded-xl bg-bg-secondary border border-glass-border pl-10 pr-4 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/40"
              />
            </div>
            <button
              type="button"
              onClick={fetchTrainers}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-bg-secondary border border-glass-border text-xs sm:text-sm font-bold text-text-primary hover:border-accent/40 transition-colors"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Actualizar</span>
            </button>
          </div>

          {loading && trainers.length === 0 ? (
            <div className="flex justify-center p-10">
              <Spinner size={28} />
            </div>
          ) : filteredTrainers.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-black/5 dark:bg-white/5 text-sm text-text-secondary">
              No hay entrenadores registrados. Asigna el rol «trainer» a cualquier usuario desde Usuarios.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTrainers.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => loadTrainerPanel(t.id)}
                  className="text-left p-4 sm:p-5 rounded-3xl bg-bg-secondary border border-glass-border hover:border-accent/40 transition-all space-y-3 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <UserAvatar user={t} size={12} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-black text-text-primary truncate">{t.name}</p>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent/15 text-accent">
                          {t.role === 'admin' ? 'Admin' : 'Trainer'}
                        </span>
                      </div>
                      <p className="text-xs text-text-secondary truncate">@{t.username} · {t.email}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/5 text-text-primary">
                      <Users size={13} className="text-accent" />
                      {t.activeClientsCount} activos ({t.totalClientsCount} total)
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/5 text-text-secondary">
                      <Dumbbell size={13} />
                      {t.routinesCount} rutinas
                    </span>
                    {t.alertsCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500">
                        <AlertTriangle size={13} />
                        {t.alertsCount} en alerta
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {renderReassignModal()}
    </div>
  );
}
