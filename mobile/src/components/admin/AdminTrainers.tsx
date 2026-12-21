import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRightLeft, ChevronRight, Dumbbell, Lock, RefreshCw, Users } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { AdminBadge, AdminIconButton, AdminSegments, AdminSelect } from '@/components/admin/AdminControls';
import {
  AdminButton,
  AdminCard,
  AdminEditor,
  AdminInput,
  AdminLoad,
  AdminMetrics,
  AdminRecords,
  AdminText,
  AdminToggle,
  adminDate,
  adminSearch,
  styles,
  useAdminAction,
} from '@/components/admin/AdminUI';
import { SocialUserAvatar } from '@/components/social/SocialUserAvatar';
import {
  ClientBodyEvolutionSection,
  ClientNutritionSection,
  ClientWorkoutsAndPRsSection,
} from '@/components/trainer/ClientProgressSections';
import { useAppColors } from '@/hooks/useAppColors';
import apiClient from '@/services/apiClient';
import type {
  ClientBodyWeightEntry,
  ClientMeasurementEntry,
  ClientNutritionEntry,
  ClientPersonalRecord,
  ClientWaterEntry,
  TrainerClient,
  TrainerRoutine,
  TrainerWorkout,
} from '@/services/trainerService';

type AdminTrainerSummary = {
  id: number;
  name: string;
  username: string;
  email: string;
  role: string;
  profile_image_url?: string | null;
  totalClientsCount: number;
  activeClientsCount: number;
  alertsCount: number;
  criticalCount: number;
  trainedTodayCount: number;
  routinesCount: number;
};

type AdminTrainerPanelData = {
  trainer: AdminTrainerSummary;
  clients: TrainerClient[];
  routines: TrainerRoutine[];
};

type AdminClientDetailData = {
  client: TrainerClient;
  workouts: TrainerWorkout[];
  progress: {
    trainerNotes: string;
    bodyWeight: ClientBodyWeightEntry[];
    bodyMeasurements: ClientMeasurementEntry[];
    nutritionLogs: ClientNutritionEntry[];
    waterLogs: ClientWaterEntry[];
    personalRecords: ClientPersonalRecord[];
  };
};

type AdminLeadRouterCoach = {
  id: number;
  name: string;
  username: string;
  role: string;
  profile_image_url?: string | null;
  acceptsAutoLeads: boolean;
  isEligibleNow: boolean;
  openLeadsCount: number;
  autoTraineesCount: number;
  manualClientsCount: number;
  activeAutoCount: number;
  isNextInQueue: boolean;
};

type AdminLeadLogItem = {
  id: number;
  client_id: number;
  trainer_id: number | null;
  previous_trainer_id: number | null;
  event_type: 'auto_assigned' | 'admin_reassigned' | 'converted_trainee' | 'closed_inactivity';
  reason?: string | null;
  counts_snapshot?: Array<{ trainerId: number; name: string; activeAutoCount: number }> | null;
  created_at: string;
  Client?: {
    id: number;
    name?: string | null;
    username: string;
    role: string;
    trainer_id?: number | null;
    lead_trainer_id?: number | null;
  } | null;
  Trainer?: { id: number; name?: string | null; username: string } | null;
  PreviousTrainer?: { id: number; name?: string | null; username: string } | null;
  AssignedBy?: { id: number; name?: string | null; username: string } | null;
};

type AdminLeadRouterData = {
  queue: AdminLeadRouterCoach[];
  nextTrainer: AdminLeadRouterCoach | null;
  logs: AdminLeadLogItem[];
};

const readStoredOption = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
  try {
    const val = localStorage.getItem(key) as T | null;
    return val && allowed.includes(val) ? val : fallback;
  } catch {
    return fallback;
  }
};

export default function AdminTrainers() {
  const colors = useAppColors();
  const [mainTab, setMainTab] = useState<'trainers' | 'router'>(() =>
    readStoredOption('pfg_admin_trainers_main_tab', ['trainers', 'router'] as const, 'trainers')
  );
  useEffect(() => {
    try { localStorage.setItem('pfg_admin_trainers_main_tab', mainTab); } catch {}
  }, [mainTab]);
  const [search, setSearch] = useState('');
  const [selectedTrainerId, setSelectedTrainerId] = useState<number | null>(null);

  return (
    <AdminLoad<AdminTrainerSummary[]> realtimeEvent={['admin-trainers-updated', 'admin-users-updated']} load={() => apiClient('/admin/trainers')}>
      {(trainers, reloadTrainers) => {
        if (selectedTrainerId !== null) {
          return (
            <TrainerSupervisionView
              trainerId={selectedTrainerId}
              allTrainers={trainers}
              onBack={() => setSelectedTrainerId(null)}
              onChanged={reloadTrainers}
            />
          );
        }

        const filtered = trainers.filter(t => adminSearch(search, t.name, t.username, t.email));
        const totalActiveClients = trainers.reduce((s, t) => s + (t.activeClientsCount || 0), 0);
        const totalAlerts = trainers.reduce((s, t) => s + (t.alertsCount || 0), 0);
        const totalTrainedToday = trainers.reduce((s, t) => s + (t.trainedTodayCount || 0), 0);

        return (
          <>
            <AdminSegments
              options={[
                ['trainers', `Entrenadores (${trainers.length})`],
                ['router', 'Reparto automático'],
              ]}
              value={mainTab}
              onChange={setMainTab}
            />

            {mainTab === 'router' ? (
              <AdminLeadRouterSection allTrainers={trainers} onTrainersChanged={reloadTrainers} />
            ) : (
              <>
                <AdminCard title="Resumen multi-entrenador">
                  <AdminMetrics
                    entries={[
                      ['entrenadores', trainers.length],
                      ['alumnos activos', totalActiveClients],
                      ['con alertas', totalAlerts],
                      ['entrenaron hoy', totalTrainedToday],
                    ]}
                  />
                </AdminCard>

                <View style={styles.toggle}>
                  <View style={{ flex: 1 }}>
                    <AdminInput search label="Buscar entrenador" value={search} onChangeText={setSearch} />
                  </View>
                  <AdminIconButton icon={RefreshCw} label="Actualizar entrenadores" onPress={reloadTrainers} />
                </View>

                <AdminRecords
                  key={search}
                  items={filtered}
                  keyFor={t => String(t.id)}
                  emptyLabel="No hay entrenadores registrados. Asigna rol trainer desde Usuarios."
                  render={trainer => (
                    <AdminCard>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setSelectedTrainerId(trainer.id)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
                      >
                        <SocialUserAvatar user={trainer} size={44} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <AdminText strong numberOfLines={1}>
                              {trainer.name}
                            </AdminText>
                            <AdminBadge tone="accent">{trainer.role === 'admin' ? 'Admin' : 'Trainer'}</AdminBadge>
                          </View>
                          <AdminText secondary numberOfLines={1}>
                            @{trainer.username} · {trainer.email}
                          </AdminText>
                        </View>
                        <ChevronRight size={18} color={colors.textSecondary} />
                      </Pressable>
                      <View style={styles.actions}>
                        <AdminBadge tone="accent">{trainer.activeClientsCount} activos</AdminBadge>
                        {trainer.totalClientsCount > trainer.activeClientsCount && (
                          <AdminBadge tone="neutral">{trainer.totalClientsCount} totales</AdminBadge>
                        )}
                        <AdminBadge tone="neutral">{trainer.routinesCount} rutinas</AdminBadge>
                        {trainer.alertsCount > 0 && <AdminBadge tone="warning">{trainer.alertsCount} en alerta</AdminBadge>}
                      </View>
                    </AdminCard>
                  )}
                />
              </>
            )}
          </>
        );
      }}
    </AdminLoad>
  );
}

function AdminLeadRouterSection({
  allTrainers,
  onTrainersChanged,
}: {
  allTrainers: AdminTrainerSummary[];
  onTrainersChanged: () => void;
}) {
  const { busy, run } = useAdminAction();
  const [reassignTarget, setReassignTarget] = useState<{
    id: number;
    name: string;
    mode: 'lead' | 'trainee';
  } | null>(null);
  const [targetTrainerId, setTargetTrainerId] = useState<string>('');

  const trainerOptions = [
    ['', 'Sin entrenador (independiente)'] as const,
    ...allTrainers.map(t => [String(t.id), `${t.name} · @${t.username}`] as const),
  ];

  const eventLabelMap: Record<AdminLeadLogItem['event_type'], { label: string; tone: 'accent' | 'warning' | 'positive' | 'neutral' }> = {
    auto_assigned: { label: 'Reparto auto', tone: 'accent' },
    admin_reassigned: { label: 'Reasignado', tone: 'warning' },
    converted_trainee: { label: 'Asesorado', tone: 'positive' },
    closed_inactivity: { label: 'Cerrado bot', tone: 'neutral' },
  };

  return (
    <AdminLoad<AdminLeadRouterData> load={() => apiClient('/admin/lead-router')}>
      {(data, reload) => (
        <>
          <AdminCard title="Selector equitativo automático (1, 1, 1…)">
            <AdminText secondary>
              Cada usuario nuevo que consulta sin entrenador va al coach con menos asignaciones activas de la app. Si entra un coach nuevo, recibe primero hasta igualar al resto y luego rotan uno a uno. Los clientes externos manuales no consumen turnos.
            </AdminText>
            <AdminButton icon={RefreshCw} label="Actualizar registro" onPress={reload} />
          </AdminCard>

          {data.queue.map(coach => (
            <AdminCard key={`queue-${coach.id}`}>
              <View style={styles.toggle}>
                <SocialUserAvatar user={coach} size={40} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <AdminText strong numberOfLines={1}>
                      {coach.name}
                    </AdminText>
                    <AdminBadge tone="neutral">{coach.role === 'admin' ? 'Admin' : 'Trainer'}</AdminBadge>
                    {coach.isNextInQueue && <AdminBadge tone="accent">Siguiente en turno</AdminBadge>}
                  </View>
                  <AdminText secondary numberOfLines={1}>
                    @{coach.username}
                  </AdminText>
                </View>
              </View>
              <View style={styles.actions}>
                <AdminBadge tone="accent">
                  App activos: {coach.activeAutoCount} ({coach.openLeadsCount} cons. · {coach.autoTraineesCount} ases.)
                </AdminBadge>
                <AdminBadge tone="neutral">Externos manuales: {coach.manualClientsCount}</AdminBadge>
              </View>
              <AdminToggle
                label="Incluido en reparto automático"
                value={coach.acceptsAutoLeads}
                onChange={nextVal =>
                  void run(
                    () =>
                      apiClient(`/admin/trainers/${coach.id}/auto-leads`, {
                        method: 'PUT',
                        body: { acceptsAutoLeads: nextVal },
                      }),
                    nextVal ? 'Activado en reparto automático.' : 'Pausado del reparto automático.',
                    () => reload()
                  )
                }
              />
            </AdminCard>
          ))}

          <AdminCard title={`Registro del selector (${data.logs.length})`}>
            {data.logs.length === 0 ? (
              <AdminText secondary>Aún no se han producido asignaciones automáticas.</AdminText>
            ) : (
              <View style={{ gap: 10 }}>
                {data.logs.map(log => {
                  const ev = eventLabelMap[log.event_type] || eventLabelMap.auto_assigned;
                  const clientObj = log.Client;
                  const isTrainee = clientObj?.role === 'trainee' || Boolean(clientObj?.trainer_id);
                  const currentCoachId = clientObj?.trainer_id || clientObj?.lead_trainer_id || log.trainer_id || '';

                  return (
                    <AdminCard key={`log-${log.id}`}>
                      <View style={styles.actions}>
                        <AdminBadge tone={ev.tone}>{ev.label}</AdminBadge>
                        {!!log.PreviousTrainer && (
                          <AdminBadge tone="neutral">
                            De {log.PreviousTrainer.name || log.PreviousTrainer.username}
                          </AdminBadge>
                        )}
                        {log.Trainer && (
                          <AdminBadge tone="accent">→ {log.Trainer.name || log.Trainer.username}</AdminBadge>
                        )}
                      </View>
                      <AdminText strong>
                        {clientObj?.name || clientObj?.username || `Usuario #${log.client_id}`}
                      </AdminText>
                      <AdminText secondary>
                        {`${adminDate(log.created_at)}${
                          log.AssignedBy
                            ? ` · Por ${log.AssignedBy.name || log.AssignedBy.username}`
                            : ''
                        }`}
                      </AdminText>
                      {!!log.reason && <AdminText secondary>{log.reason}</AdminText>}
                      {Array.isArray(log.counts_snapshot) && log.counts_snapshot.length > 0 && (
                        <View style={styles.actions}>
                          {log.counts_snapshot.map(snap => (
                            <AdminBadge key={`${log.id}-${snap.trainerId}`} tone="neutral">
                              {snap.name}: {snap.activeAutoCount}
                            </AdminBadge>
                          ))}
                        </View>
                      )}
                      {clientObj?.id && (
                        <AdminButton
                          icon={ArrowRightLeft}
                          label="Reasignar"
                          onPress={() => {
                            setTargetTrainerId(currentCoachId ? String(currentCoachId) : '');
                            setReassignTarget({
                              id: clientObj.id,
                              name: clientObj.name || clientObj.username,
                              mode: isTrainee ? 'trainee' : 'lead',
                            });
                          }}
                        />
                      )}
                    </AdminCard>
                  );
                })}
              </View>
            )}
          </AdminCard>

          {reassignTarget && (
            <AdminEditor
              title={`Reasignar a ${reassignTarget.name}`}
              onClose={() => setReassignTarget(null)}
              busy={busy}
              showCloseButton
            >
              <AdminSelect
                label="Entrenador destino"
                options={trainerOptions}
                value={targetTrainerId}
                onChange={setTargetTrainerId}
              />
              <AdminButton
                label={busy ? 'Guardando…' : 'Confirmar reasignación'}
                variant="primary"
                disabled={busy}
                onPress={() =>
                  void run(
                    () =>
                      apiClient(`/admin/clients/${reassignTarget.id}/reassign`, {
                        method: 'PUT',
                        body: {
                          trainerId: targetTrainerId ? Number(targetTrainerId) : null,
                          mode: reassignTarget.mode,
                        },
                      }),
                    'Asignación actualizada.',
                    () => {
                      setReassignTarget(null);
                      reload();
                      onTrainersChanged();
                    }
                  )
                }
              />
            </AdminEditor>
          )}
        </>
      )}
    </AdminLoad>
  );
}

function TrainerSupervisionView({
  trainerId,
  allTrainers,
  onBack,
  onChanged,
}: {
  trainerId: number;
  allTrainers: AdminTrainerSummary[];
  onBack: () => void;
  onChanged: () => void;
}) {
  const [panelTab, setPanelTab] = useState<'clients' | 'routines'>(() =>
    readStoredOption('pfg_admin_trainers_panel_tab', ['clients', 'routines'] as const, 'clients')
  );
  const [clientFilter, setClientFilter] = useState<'active' | 'alerts' | 'past'>(() =>
    readStoredOption('pfg_admin_trainers_client_filter', ['active', 'alerts', 'past'] as const, 'active')
  );
  useEffect(() => {
    try {
      localStorage.setItem('pfg_admin_trainers_panel_tab', panelTab);
      localStorage.setItem('pfg_admin_trainers_client_filter', clientFilter);
    } catch {}
  }, [panelTab, clientFilter]);
  const [search, setSearch] = useState('');
  const [inspectedClient, setInspectedClient] = useState<TrainerClient | null>(null);
  const [reassignTarget, setReassignTarget] = useState<TrainerClient | null>(null);
  const [newTrainerId, setNewTrainerId] = useState<string>(String(trainerId));
  const { busy, run } = useAdminAction();

  return (
    <AdminLoad<AdminTrainerPanelData>
      query={String(trainerId)}
      load={() => apiClient(`/admin/trainers/${trainerId}`)}
    >
      {(panel, reloadPanel) => {
        const visibleClients = panel.clients.filter(c => {
          if (clientFilter === 'active' && !c.isActive) return false;
          if (clientFilter === 'past' && c.isActive) return false;
          if (clientFilter === 'alerts' && (!c.isActive || !(c.alerts && c.alerts.length > 0))) return false;
          return adminSearch(search, c.name, c.username);
        });

        const trainerOptions = [
          ['', 'Sin entrenador (independiente)'] as const,
          ...allTrainers.map(t => [String(t.id), `${t.name} · @${t.username}`] as const),
        ];

        return (
          <>
            <AdminCard>
              <View style={styles.toggle}>
                <SocialUserAvatar user={panel.trainer} size={44} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AdminText strong numberOfLines={1}>
                    Panel de {panel.trainer.name}
                  </AdminText>
                  <AdminText secondary numberOfLines={1}>
                    @{panel.trainer.username}
                  </AdminText>
                </View>
                <AdminIconButton icon={RefreshCw} label="Recargar" onPress={reloadPanel} />
              </View>
              <AdminButton label="Volver a entrenadores" onPress={onBack} />
            </AdminCard>

            <AdminSegments
              options={[
                ['clients', `Alumnos (${panel.clients.length})`],
                ['routines', `Rutinas (${panel.routines.length})`],
              ]}
              value={panelTab}
              onChange={setPanelTab}
            />

            {panelTab === 'clients' ? (
              <>
                <AdminInput search label="Buscar alumno" value={search} onChangeText={setSearch} />
                <AdminSegments
                  options={[
                    ['active', 'Activos'],
                    ['alerts', 'Con alertas'],
                    ['past', 'Antiguos'],
                  ]}
                  value={clientFilter}
                  onChange={setClientFilter}
                />

                <AdminRecords
                  key={`${clientFilter}:${search}`}
                  items={visibleClients}
                  keyFor={c => String(c.id)}
                  emptyLabel="No hay alumnos en esta vista."
                  render={client => (
                    <AdminCard>
                      <View style={styles.toggle}>
                        <SocialUserAvatar user={client} size={40} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <AdminText strong numberOfLines={1}>
                            {client.name}
                          </AdminText>
                          <AdminText secondary numberOfLines={1}>
                            @{client.username}
                          </AdminText>
                        </View>
                      </View>
                      <View style={styles.actions}>
                        <AdminBadge
                          tone={
                            client.trainedToday
                              ? 'positive'
                              : client.adherenceStatus === 'critical'
                              ? 'danger'
                              : client.adherenceStatus === 'warning'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {client.trainedToday
                            ? 'Entrenó hoy'
                            : client.daysSinceLastWorkout == null
                            ? 'Sin entrenos aún'
                            : `Hace ${client.daysSinceLastWorkout} días`}
                        </AdminBadge>
                        {(client.plannedDaysPerWeek || 0) > 0 && (
                          <AdminBadge tone="accent">
                            {client.workoutsLast7d ?? 0}/{client.plannedDaysPerWeek} sem
                          </AdminBadge>
                        )}
                      </View>
                      {client.isActive && (client.alerts?.length || 0) > 0 && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <AlertTriangle size={13} color="#f59e0b" />
                          <AdminText secondary>{client.alerts?.[0]}</AdminText>
                        </View>
                      )}
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <AdminButton icon={Users} label="Ver ficha" onPress={() => setInspectedClient(client)} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <AdminButton
                            icon={ArrowRightLeft}
                            label="Reasignar"
                            onPress={() => {
                              setNewTrainerId(String(trainerId));
                              setReassignTarget(client);
                            }}
                          />
                        </View>
                      </View>
                    </AdminCard>
                  )}
                />
              </>
            ) : (
              <AdminRecords
                items={panel.routines}
                keyFor={r => String(r.id)}
                emptyLabel="Este entrenador no tiene rutinas plantilla."
                render={routine => (
                  <AdminCard>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Dumbbell size={16} />
                      <AdminText strong numberOfLines={1}>
                        {routine.name}
                      </AdminText>
                    </View>
                    <View style={styles.actions}>
                      <AdminBadge tone="neutral">{routine.RoutineExercises?.length ?? 0} ejercicios</AdminBadge>
                      <AdminBadge tone="accent">{routine.AssignedClients?.length ?? 0} alumnos</AdminBadge>
                    </View>
                  </AdminCard>
                )}
              />
            )}

            {reassignTarget && (
              <AdminEditor
                title={`Reasignar a ${reassignTarget.name}`}
                onClose={() => setReassignTarget(null)}
                busy={busy}
                showCloseButton
              >
                <AdminSelect
                  label="Entrenador destino"
                  options={trainerOptions}
                  value={newTrainerId}
                  onChange={setNewTrainerId}
                />
                <AdminButton
                  label={busy ? 'Guardando…' : 'Confirmar reasignación'}
                  variant="primary"
                  disabled={busy}
                  onPress={() =>
                    void run(
                      () =>
                        apiClient(`/admin/clients/${reassignTarget.id}/reassign`, {
                          method: 'PUT',
                          body: { trainerId: newTrainerId ? Number(newTrainerId) : null },
                        }),
                      'Alumno reasignado.',
                      () => {
                        setReassignTarget(null);
                        reloadPanel();
                        onChanged();
                      }
                    )
                  }
                />
              </AdminEditor>
            )}

            {inspectedClient && (
              <AdminClientDetailSheet
                trainerId={trainerId}
                client={inspectedClient}
                routines={panel.routines}
                onClose={() => setInspectedClient(null)}
              />
            )}
          </>
        );
      }}
    </AdminLoad>
  );
}

function AdminClientDetailSheet({
  trainerId,
  client,
  routines,
  onClose,
}: {
  trainerId: number;
  client: TrainerClient;
  routines: TrainerRoutine[];
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'summary' | 'progress' | 'nutrition' | 'training'>('summary');
  const nutritionTargets = useMemo(() => {
    const { weight, height, age, gender, goal, activity_level } = client;
    if (!weight || !height || !age || !gender || !goal) return null;
    const cal = Math.round(
      (10 * weight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161)) * (activity_level || 1.2) +
        (goal === 'lose' ? -500 : goal === 'gain' ? 500 : 0)
    );
    return {
      calories: cal,
      protein: Math.round(weight * (goal === 'lose' ? 2 : goal === 'gain' ? 1.8 : 1.6)),
      water: Math.round(weight * 35),
      sugar: Math.round((cal * 0.1) / 4),
    };
  }, [client]);

  return (
    <AdminEditor title={client.name} onClose={onClose} showCloseButton>
      <AdminSegments
        options={[
          ['summary', 'Notas'],
          ['progress', 'Peso/Medidas'],
          ['nutrition', 'Nutrición'],
          ['training', 'Entrenos/PRs'],
        ]}
        value={tab}
        onChange={setTab}
      />

      <AdminLoad<AdminClientDetailData>
        query={`${trainerId}:${client.id}`}
        load={() => apiClient(`/admin/trainers/${trainerId}/clients/${client.id}`)}
      >
        {detail => {
          if (tab === 'progress') {
            return (
              <ClientBodyEvolutionSection
                bodyWeight={detail.progress?.bodyWeight || []}
                bodyMeasurements={detail.progress?.bodyMeasurements || []}
                fallbackWeight={client.weight}
              />
            );
          }
          if (tab === 'nutrition') {
            return (
              <ClientNutritionSection
                nutritionLogs={detail.progress?.nutritionLogs || []}
                waterLogs={detail.progress?.waterLogs || []}
                targets={nutritionTargets}
              />
            );
          }
          if (tab === 'training') {
            return (
              <ClientWorkoutsAndPRsSection
                workouts={detail.workouts || []}
                routines={routines}
                personalRecords={detail.progress?.personalRecords || []}
              />
            );
          }
          return (
            <AdminCard title="Notas privadas del entrenador">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Lock size={14} color="#f59e0b" />
                <AdminBadge tone="warning">Supervisión Admin</AdminBadge>
              </View>
              <AdminText secondary>{detail.progress?.trainerNotes || 'Sin notas privadas registradas.'}</AdminText>
            </AdminCard>
          );
        }}
      </AdminLoad>
    </AdminEditor>
  );
}
