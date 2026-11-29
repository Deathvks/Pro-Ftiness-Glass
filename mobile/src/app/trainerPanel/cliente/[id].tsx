import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pencil } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { AdminSegments } from '@/components/admin/AdminControls';
import { AdminButton, AdminCard, AdminLoad, AdminMetrics, AdminScreen, AdminText, styles, useAdminAction } from '@/components/admin/AdminUI';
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
  saveTrainerAnamnesis,
  trainerClientProgress,
  trainerClients,
  trainerRoutines,
  trainerWorkouts,
  type TrainerClient,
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
  const colors = useAppColors();
  const { busy, run } = useAdminAction();
  const [activeTab, setActiveTab] = useState<DetailTab>('summary');
  const [savedNotesOverride, setSavedNotesOverride] = useState<string | null>(null);
  const [days, setDays] = useState(() =>
    Array.isArray(client.anamnesisData?.trainingDays) ? client.anamnesisData.trainingDays.map(String) : []
  );

  const { weight, height, age, gender, goal, activity_level: activity } = client;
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
        {([workouts, routines, progress]) => {
          const assigned = routines.filter(routine =>
            routine.AssignedClients?.some(person => person.id === client.id)
          );

          if (activeTab === 'progress') {
            return (
              <ClientBodyEvolutionSection
                bodyWeight={progress.bodyWeight}
                bodyMeasurements={progress.bodyMeasurements}
                fallbackWeight={client.weight}
              />
            );
          }

          if (activeTab === 'nutrition') {
            return (
              <ClientNutritionSection
                nutritionLogs={progress.nutritionLogs}
                waterLogs={progress.waterLogs}
                targets={nutritionTargets}
              />
            );
          }

          if (activeTab === 'training') {
            return (
              <ClientWorkoutsAndPRsSection
                workouts={workouts}
                routines={routines}
                personalRecords={progress.personalRecords}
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
                {nutritionTargets ? (
                  <AdminMetrics
                    entries={[
                      ['kcal', nutritionTargets.calories],
                      ['g de proteína', nutritionTargets.protein],
                      ['ml de agua', nutritionTargets.water],
                      ['g de azúcar', nutritionTargets.sugar],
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
                {assigned.length ? (
                  <View style={{ gap: 10 }}>
                    {assigned.map(routine => (
                      <View
                        key={routine.id}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 12,
                          padding: 10,
                          borderRadius: 16,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.card,
                        }}
                      >
                        <TrainerRoutineCover imageUrl={routine.image_url} size={44} />
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <AdminText strong numberOfLines={1}>
                            {routine.name}
                          </AdminText>
                          <AdminText secondary numberOfLines={1}>
                            {routine.RoutineExercises?.length ?? 0} ejercicios
                          </AdminText>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <AdminText secondary>Este cliente no tiene rutinas asignadas.</AdminText>
                )}
              </AdminCard>
            </>
          );
        }}
      </AdminLoad>
    </>
  );
}
