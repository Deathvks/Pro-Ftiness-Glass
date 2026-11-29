import { useMemo, useState } from 'react';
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

export default function AdminTrainers() {
  const colors = useAppColors();
  const [search, setSearch] = useState('');
  const [selectedTrainerId, setSelectedTrainerId] = useState<number | null>(null);

  return (
    <AdminLoad<AdminTrainerSummary[]> load={() => apiClient('/admin/trainers')}>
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
                    <AdminBadge tone="neutral">{trainer.routinesCount} rutinas</AdminBadge>
                    {trainer.alertsCount > 0 && <AdminBadge tone="warning">{trainer.alertsCount} en alerta</AdminBadge>}
                  </View>
                </AdminCard>
              )}
            />
          </>
        );
      }}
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
  const [panelTab, setPanelTab] = useState<'clients' | 'routines'>('clients');
  const [clientFilter, setClientFilter] = useState<'active' | 'alerts' | 'past'>('active');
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
