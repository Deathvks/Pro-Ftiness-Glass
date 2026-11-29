import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Copy, Pencil, Plus } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { AdminSegments } from '@/components/admin/AdminControls';
import { AdminButton, AdminCard, AdminEditor, AdminLoad, AdminMetrics, AdminScreen, AdminText, styles, useAdminAction } from '@/components/admin/AdminUI';
import { SocialUserAvatar } from '@/components/social/SocialUserAvatar';
import {
  ClientBodyEvolutionSection,
  ClientNutritionSection,
  ClientWorkoutsAndPRsSection,
  TrainerPrivateNotesCard,
} from '@/components/trainer/ClientProgressSections';
import { TrainerAnamnesis } from '@/components/trainer/TrainerAnamnesis';
import { TrainerRoutineCover } from '@/components/trainer/TrainerRoutines';
import { useAppColors } from '@/hooks/useAppColors';
import {
  TRAINING_DAYS,
  duplicateTrainerRoutine,
  saveTrainerAnamnesis,
  seedTrainerClientDemoData,
  trainerClientProgress,
  trainerClients,
  trainerRoutines,
  trainerWorkouts,
  type TrainerClient,
  type TrainerRoutine,
} from '@/services/trainerService';

type DetailTab = 'summary' | 'progress' | 'nutrition' | 'training';

const TAB_OPTIONS = [
  ['summary', 'Resumen'],
  ['progress', 'Peso/Medidas'],
  ['nutrition', 'Nutrición'],
  ['training', 'Entrenos/PRs'],
] as const;

export default function TrainerClientScreen() {
  const { id, mode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const router = useRouter();
  const [edit, setEdit] = useState(mode === 'edit');
  return (
    <AdminScreen title={edit ? 'Editar cuestionario' : 'Ficha del cliente'} fallback="/trainerPanel">
      <AdminLoad load={trainerClients}>
        {(clients, reload) => {
          const client = clients.find(person => String(person.id) === id && person.isActive);
          if (!client) return <AdminCard><AdminText>Cliente activo no encontrado.</AdminText></AdminCard>;
          if (edit) {
            return (
              <TrainerAnamnesis
                client={client}
                editing
                onFinish={() => {
                  if (mode === 'edit' && router.canGoBack()) router.back();
                  else {
                    reload();
                    setEdit(false);
                  }
                }}
              />
            );
          }
          return <ClientDetail key={client.id} client={client} onEdit={() => setEdit(true)} />;
        }}
      </AdminLoad>
    </AdminScreen>
  );
}

function ClientDetail({ client, onEdit }: { client: TrainerClient; onEdit: () => void }) {
  const router = useRouter();
  const colors = useAppColors();
  const { busy, run } = useAdminAction();
  const [activeTab, setActiveTab] = useState<DetailTab>('summary');
  const [savedNotesOverride, setSavedNotesOverride] = useState<string | null>(null);
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [physicalProfile, setPhysicalProfile] = useState(() => ({
    weight: client.weight ?? null,
    height: client.height ?? null,
    age: client.age ?? null,
    gender: client.gender ?? null,
    goal: client.goal ?? null,
    activity_level: client.activity_level ?? null,
  }));
  const [days, setDays] = useState(() =>
    Array.isArray(client.anamnesisData?.trainingDays) ? client.anamnesisData.trainingDays.map(String) : []
  );

  const { weight, height, age, gender, goal, activity_level: activity } = physicalProfile;
  const calories =
    weight && height && age && gender && goal
      ? Math.round(
          (10 * weight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161)) * (activity || 1.2) +
            (goal === 'lose' ? -500 : goal === 'gain' ? 500 : 0)
        )
      : null;

  const nutritionTargets =
    calories && weight
      ? {
          calories,
          protein: Math.round(weight * (goal === 'lose' ? 2 : goal === 'gain' ? 1.8 : 1.6)),
          water: Math.round(weight * 35),
          sugar: Math.round((calories * 0.1) / 4),
        }
      : null;

  return (
    <>
      <AdminCard>
        <View style={styles.toggle}>
          <SocialUserAvatar user={client} size={52} />
          <View style={{ flex: 1 }}>
            <AdminText strong>{client.name}</AdminText>
            <AdminText secondary>@{client.username}</AdminText>
          </View>
        </View>
        <AdminButton icon={Pencil} label="Editar cuestionario" onPress={onEdit} />
      </AdminCard>

      <AdminSegments options={TAB_OPTIONS} value={activeTab} onChange={setActiveTab} />

      <AdminLoad
        query={String(client.id)}
        load={() => Promise.all([trainerWorkouts(client.id), trainerRoutines(), trainerClientProgress(client.id)])}
      >
        {([workouts, routines, progress], reload) => {
          const assigned = routines.filter(routine =>
            routine.AssignedClients?.some(person => person.id === client.id)
          );

          const openRoutineEditor = (routineId: number) =>
            router.push({ pathname: '/routine-editor', params: { trainer: '1', id: String(routineId) } });

          const handlePersonalize = (routine: TrainerRoutine, replaceAssignment = true) =>
            void run(
              async () => {
                const res = await duplicateTrainerRoutine(routine.id, {
                  clientId: client.id,
                  replaceAssignment,
                });
                return res.routine;
              },
              'Copia personalizada creada.',
              created => {
                setCloneModalOpen(false);
                reload();
                if (created?.id) openRoutineEditor(created.id);
              }
            );

          const handleSeedDemo = (scope: 'body' | 'nutrition' | 'workouts') =>
            void run(
              async () => {
                const res = await seedTrainerClientDemoData(client.id, scope);
                if (res?.clientProfile) {
                  setPhysicalProfile({
                    weight: res.clientProfile.weight ?? physicalProfile.weight ?? null,
                    height: res.clientProfile.height ?? physicalProfile.height ?? null,
                    age: res.clientProfile.age ?? physicalProfile.age ?? null,
                    gender: res.clientProfile.gender ?? physicalProfile.gender ?? null,
                    goal: res.clientProfile.goal ?? physicalProfile.goal ?? null,
                    activity_level: res.clientProfile.activity_level ?? physicalProfile.activity_level ?? null,
                  });
                }
              },
              'Datos de prueba generados.',
              reload
            );

          const latestLoggedWeight = progress.bodyWeight?.length
            ? parseFloat(String(progress.bodyWeight[progress.bodyWeight.length - 1].weight_kg))
            : null;
          const resolvedWeight = latestLoggedWeight ?? physicalProfile.weight;
          const resolvedCalories =
            resolvedWeight && height && age && gender && goal
              ? Math.round(
                  (10 * resolvedWeight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161)) *
                    (activity || 1.2) +
                    (goal === 'lose' ? -500 : goal === 'gain' ? 500 : 0)
                )
              : calories;
          const effectiveNutritionTargets =
            resolvedCalories && resolvedWeight
              ? {
                  calories: resolvedCalories,
                  protein: Math.round(resolvedWeight * (goal === 'lose' ? 2 : goal === 'gain' ? 1.8 : 1.6)),
                  water: Math.round(resolvedWeight * 35),
                  sugar: Math.round((resolvedCalories * 0.1) / 4),
                }
              : nutritionTargets;

          if (activeTab === 'progress') {
            return (
              <ClientBodyEvolutionSection
                bodyWeight={progress.bodyWeight}
                bodyMeasurements={progress.bodyMeasurements}
                fallbackWeight={resolvedWeight ?? undefined}
                onSeedDemo={() => handleSeedDemo('body')}
                seedingDemo={busy}
              />
            );
          }

          if (activeTab === 'nutrition') {
            return (
              <ClientNutritionSection
                nutritionLogs={progress.nutritionLogs}
                waterLogs={progress.waterLogs}
                targets={effectiveNutritionTargets}
                onSeedDemo={() => handleSeedDemo('nutrition')}
                seedingDemo={busy}
              />
            );
          }

          if (activeTab === 'training') {
            return (
              <ClientWorkoutsAndPRsSection
                workouts={workouts}
                routines={routines}
                personalRecords={progress.personalRecords}
                onSeedDemo={() => handleSeedDemo('workouts')}
                seedingDemo={busy}
              />
            );
          }

          const effectiveNotes = savedNotesOverride ?? (progress.trainerNotes || '');

          return (
            <>
              <TrainerPrivateNotesCard
                key={`${client.id}:${effectiveNotes}`}
                clientId={client.id}
                initialNotes={effectiveNotes}
                onSaved={setSavedNotesOverride}
              />

              <AdminCard title="Metas nutricionales">
                {effectiveNutritionTargets ? (
                  <AdminMetrics
                    entries={[
                      ['kcal', effectiveNutritionTargets.calories],
                      ['g de proteína', effectiveNutritionTargets.protein],
                      ['ml de agua', effectiveNutritionTargets.water],
                      ['g de azúcar', effectiveNutritionTargets.sugar],
                    ]}
                  />
                ) : (
                  <AdminText secondary>Faltan datos del perfil para calcular las metas.</AdminText>
                )}
              </AdminCard>

              <AdminCard title="Días de entrenamiento (Plan)">
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {TRAINING_DAYS.map(([day, label]) => {
                    const selected = days.includes(day);
                    const shortLetter = label === 'Miércoles' ? 'X' : label[0];
                    return (
                      <Pressable
                        key={day}
                        accessibilityRole="checkbox"
                        accessibilityLabel={label}
                        accessibilityState={{ checked: selected, disabled: busy }}
                        disabled={busy}
                        style={{
                          flex: 1,
                          height: 50,
                          borderRadius: 14,
                          borderWidth: 1.5,
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 4,
                          borderColor: selected ? colors.tint : colors.border,
                          backgroundColor: selected ? colors.tint + '1F' : colors.card,
                        }}
                        onPress={() =>
                          void run(async () => {
                            const next = selected ? days.filter(value => value !== day) : [...days, day];
                            await saveTrainerAnamnesis(client.id, { trainingDays: next });
                            setDays(next);
                          })
                        }
                      >
                        <Text
                          style={{
                            color: selected ? colors.tint : colors.textSecondary,
                            fontWeight: selected ? '900' : '600',
                            fontSize: 13,
                          }}
                        >
                          {shortLetter}
                        </Text>
                        <View
                          style={{
                            width: 5,
                            height: 5,
                            borderRadius: 2.5,
                            backgroundColor: selected ? colors.tint : 'transparent',
                          }}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </AdminCard>

              <AdminCard title="Rutinas asignadas">
                {routines.length > 0 && (
                  <AdminButton
                    icon={Plus}
                    label="Clonar plantilla para este cliente"
                    disabled={busy}
                    onPress={() => setCloneModalOpen(true)}
                  />
                )}
                {assigned.length ? (
                  <View style={{ gap: 10 }}>
                    {assigned.map(routine => (
                      <View
                        key={routine.id}
                        style={{
                          gap: 10,
                          padding: 12,
                          borderRadius: 16,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.card,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <TrainerRoutineCover imageUrl={routine.image_url} size={44} />
                          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                            <AdminText strong numberOfLines={1}>
                              {routine.name}
                            </AdminText>
                            <AdminText secondary numberOfLines={1}>
                              {routine.RoutineExercises?.length ?? 0} ejercicios ·{' '}
                              {routine.AssignedClients?.length ?? 1} asignados
                            </AdminText>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <AdminButton
                              icon={Pencil}
                              label="Editar"
                              disabled={busy}
                              onPress={() => openRoutineEditor(routine.id)}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <AdminButton
                              icon={Copy}
                              label="Personalizar"
                              variant="primary"
                              disabled={busy}
                              onPress={() => handlePersonalize(routine, true)}
                            />
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <AdminText secondary>Este cliente no tiene rutinas asignadas.</AdminText>
                )}
              </AdminCard>
              {cloneModalOpen && (
                <AdminEditor
                  title={`Clonar plantilla (${client.name.split(' ')[0]})`}
                  onClose={() => setCloneModalOpen(false)}
                  busy={busy}
                  showCloseButton
                >
                  <AdminText secondary>
                    Selecciona una plantilla para crearle una copia personalizada y abrir el editor.
                  </AdminText>
                  <View style={{ gap: 8 }}>
                    {routines.map(r => {
                      const alreadyAssigned = assigned.some(a => a.id === r.id);
                      return (
                        <Pressable
                          key={r.id}
                          disabled={busy}
                          onPress={() => handlePersonalize(r, alreadyAssigned)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 10,
                            padding: 12,
                            borderRadius: 16,
                            borderWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: colors.card,
                          }}
                        >
                          <TrainerRoutineCover imageUrl={r.image_url} size={38} />
                          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                            <AdminText strong numberOfLines={1}>
                              {r.name}
                            </AdminText>
                            <AdminText secondary numberOfLines={1}>
                              {r.RoutineExercises?.length ?? 0} ejercicios
                              {alreadyAssigned ? ' · Ya asignada' : ''}
                            </AdminText>
                          </View>
                          <Copy size={16} color={colors.tint} />
                        </Pressable>
                      );
                    })}
                  </View>
                </AdminEditor>
              )}
            </>
          );
        }}
      </AdminLoad>
    </>
  );
}
