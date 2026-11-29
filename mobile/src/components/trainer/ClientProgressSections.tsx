import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Award, ChevronDown, ChevronUp, Lock, Save, Sparkles, Trophy } from 'lucide-react-native';
import { AdminBadge, AdminMeter, AdminSelect } from '@/components/admin/AdminControls';
import { AdminButton, AdminCard, AdminInput, AdminMetrics, AdminText, useAdminAction } from '@/components/admin/AdminUI';
import { CalendarProgressView } from '@/components/progress/CalendarProgressView';
import { BodyWeightChart, ExerciseChart, MeasurementChart } from '@/components/progress/ProgressCharts';
import { useAppColors } from '@/hooks/useAppColors';
import {
  saveTrainerClientNotes,
  type ClientBodyWeightEntry,
  type ClientMeasurementEntry,
  type ClientNutritionEntry,
  type ClientPersonalRecord,
  type ClientWaterEntry,
  type TrainerRoutine,
  type TrainerWorkout,
} from '@/services/trainerService';

export const MEASUREMENT_ZONES = [
  { id: 'cintura', label: 'Cintura' },
  { id: 'pecho', label: 'Pecho' },
  { id: 'biceps', label: 'Bíceps' },
  { id: 'muslos', label: 'Muslos' },
  { id: 'caderas', label: 'Caderas' },
  { id: 'hombros', label: 'Hombros' },
  { id: 'gemelos', label: 'Gemelos' },
  { id: 'cuello', label: 'Cuello' },
  { id: 'antebrazos', label: 'Antebrazos' },
] as const;

const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Desayuno',
  lunch: 'Almuerzo',
  dinner: 'Cena',
  snack: 'Snack',
};

const toDateKey = (value?: string | null) => {
  if (!value) return '';
  return String(value).slice(0, 10);
};

const buildLocalDateKey = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getOffsetDateKey = (baseKey: string, deltaDays: number) => {
  const parts = baseKey.split('-').map(Number);
  if (parts.length !== 3) return baseKey;
  const dt = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays);
  return buildLocalDateKey(dt);
};

const formatShortDate = (dateStr?: string | null) => {
  const key = toDateKey(dateStr);
  if (!key) return '—';
  const dt = new Date(`${key}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return key;
  return dt.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
};

const formatFullDate = (dateStr?: string | null) => {
  const key = toDateKey(dateStr);
  if (!key) return '—';
  const dt = new Date(`${key}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return key;
  return dt.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: 'short' });
};

export function TrainerPrivateNotesCard({
  clientId,
  initialNotes,
  onSaved,
}: {
  clientId: number;
  initialNotes: string;
  onSaved?: (notes: string) => void;
}) {
  const [notes, setNotes] = useState(initialNotes);
  const [savedNotes, setSavedNotes] = useState(initialNotes);
  const { busy, run } = useAdminAction();
  const hasChanges = notes !== savedNotes;

  return (
    <AdminCard title="Notas privadas del entrenador">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Lock size={14} color="#f59e0b" />
          <AdminBadge tone="warning">Solo visible para ti</AdminBadge>
        </View>
        <AdminText secondary>
          {hasChanges ? 'Sin guardar' : savedNotes ? 'Guardado' : 'Vacío'} · {notes.length}/5000
        </AdminText>
      </View>

      <AdminInput
        label="Notas privadas"
        search
        multiline
        scrollEnabled
        value={notes}
        onChangeText={setNotes}
        maxLength={5000}
        style={{ minHeight: 108, maxHeight: 170 }}
        placeholder="Observaciones técnicas, molestias, ajustes pendientes de carga o dieta..."
      />

      <AdminButton
        icon={Save}
        label={busy ? 'Guardando...' : 'Guardar notas'}
        variant={hasChanges ? 'primary' : 'plain'}
        disabled={!hasChanges || busy}
        onPress={() =>
          void run(
            async () => {
              const res = await saveTrainerClientNotes(clientId, notes);
              const persisted = res?.trainerNotes ?? notes;
              setNotes(persisted);
              setSavedNotes(persisted);
              onSaved?.(persisted);
            },
            'Notas privadas guardadas'
          )
        }
      />
    </AdminCard>
  );
}

export function ClientBodyEvolutionSection({
  bodyWeight,
  bodyMeasurements,
  fallbackWeight,
  onSeedDemo,
  seedingDemo,
}: {
  bodyWeight: ClientBodyWeightEntry[];
  bodyMeasurements: ClientMeasurementEntry[];
  fallbackWeight?: number;
  onSeedDemo?: () => void;
  seedingDemo?: boolean;
}) {
  const colors = useAppColors();
  const [showAllWeights, setShowAllWeights] = useState(false);
  const [selectedZoneUser, setSelectedZoneUser] = useState<string | null>(null);

  const weightChartData = useMemo(() => {
    return (bodyWeight || [])
      .map(row => {
        const w = parseFloat(String(row.weight_kg));
        const ts = new Date(row.log_date).getTime();
        if (Number.isNaN(w) || Number.isNaN(ts)) return null;
        return { timestamp: ts, 'Peso (kg)': w, rawDate: toDateKey(row.log_date) };
      })
      .filter((x): x is { timestamp: number; 'Peso (kg)': number; rawDate: string } => Boolean(x))
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [bodyWeight]);

  const weightMetrics = useMemo(() => {
    if (!weightChartData.length) {
      return fallbackWeight
        ? ([
            ['peso actual', `${fallbackWeight} kg`],
            ['registros', 0],
          ] as const)
        : null;
    }
    const first = weightChartData[0]['Peso (kg)'];
    const current = weightChartData[weightChartData.length - 1]['Peso (kg)'];
    const delta = Math.round((current - first) * 10) / 10;
    const deltaLabel = delta > 0 ? `+${delta} kg` : `${delta} kg`;
    return [
      ['peso actual', `${current} kg`],
      ['inicial', `${first} kg`],
      ['variación', deltaLabel],
      ['pesajes', weightChartData.length],
    ] as const;
  }, [weightChartData, fallbackWeight]);

  const measurementsByZone = useMemo(() => {
    const grouped: Record<string, { timestamp: number; value: number; unit: string; rawDate: string }[]> = {};
    for (const row of bodyMeasurements || []) {
      const zone = row.measure_type;
      const val = parseFloat(String(row.value));
      const ts = new Date(row.log_date).getTime();
      if (!zone || Number.isNaN(val) || Number.isNaN(ts)) continue;
      if (!grouped[zone]) grouped[zone] = [];
      grouped[zone].push({
        timestamp: ts,
        value: val,
        unit: row.unit || 'cm',
        rawDate: toDateKey(row.log_date),
      });
    }
    for (const key of Object.keys(grouped)) {
      grouped[key].sort((a, b) => a.timestamp - b.timestamp);
    }
    return grouped;
  }, [bodyMeasurements]);

  const activeZone = useMemo(() => {
    if (selectedZoneUser) return selectedZoneUser;
    const firstWithData = MEASUREMENT_ZONES.find(z => measurementsByZone[z.id]?.length);
    return firstWithData?.id || 'cintura';
  }, [selectedZoneUser, measurementsByZone]);

  const activeZoneMeta = MEASUREMENT_ZONES.find(z => z.id === activeZone) || { id: activeZone, label: activeZone };
  const activeMeasurementData = measurementsByZone[activeZone] || [];

  const zoneSummaries = useMemo(() => {
    return MEASUREMENT_ZONES.map(z => {
      const entries = measurementsByZone[z.id];
      if (!entries?.length) return null;
      const latest = entries[entries.length - 1];
      const prev = entries.length > 1 ? entries[entries.length - 2] : entries[0];
      const delta = Math.round((latest.value - prev.value) * 10) / 10;
      return {
        ...z,
        latest: latest.value,
        unit: latest.unit || 'cm',
        date: latest.rawDate,
        delta,
        count: entries.length,
      };
    }).filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [measurementsByZone]);

  const recentWeights = useMemo(() => {
    const reversed = [...weightChartData].reverse();
    return showAllWeights ? reversed : reversed.slice(0, 6);
  }, [weightChartData, showAllWeights]);

  return (
    <View style={{ gap: 14 }}>
      {onSeedDemo && (
        <AdminButton
          icon={Sparkles}
          label={seedingDemo ? 'Generando...' : 'Rellenar peso y medidas de prueba'}
          disabled={seedingDemo}
          onPress={onSeedDemo}
        />
      )}
      <AdminCard title="Peso corporal">
        {weightMetrics ? (
          <AdminMetrics entries={weightMetrics} />
        ) : (
          <AdminText secondary>Sin registros de peso corporal.</AdminText>
        )}
      </AdminCard>

      <BodyWeightChart data={weightChartData} compactHeading />

      {recentWeights.length > 0 && (
        <AdminCard title="Últimos pesajes">
          <View style={{ gap: 8 }}>
            {recentWeights.map((entry, idx) => (
              <View
                key={`${entry.rawDate}-${idx}`}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                }}
              >
                <AdminText secondary>{formatFullDate(entry.rawDate)}</AdminText>
                <AdminText strong>{entry['Peso (kg)']} kg</AdminText>
              </View>
            ))}
            {weightChartData.length > 6 && (
              <Pressable onPress={() => setShowAllWeights(prev => !prev)} style={{ paddingVertical: 6 }}>
                <Text style={{ color: colors.tint, fontWeight: '700', textAlign: 'center', fontSize: 13 }}>
                  {showAllWeights ? 'Ver menos' : `Ver todos (${weightChartData.length})`}
                </Text>
              </Pressable>
            )}
          </View>
        </AdminCard>
      )}

      <AdminCard title="Medidas corporales">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {MEASUREMENT_ZONES.map(zone => {
            const count = measurementsByZone[zone.id]?.length || 0;
            const selected = activeZone === zone.id;
            return (
              <Pressable
                key={zone.id}
                onPress={() => setSelectedZoneUser(zone.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: selected ? '#a855f7' : colors.border,
                  backgroundColor: selected ? '#a855f7' : colors.card,
                }}
              >
                <Text style={{ color: selected ? '#fff' : colors.text, fontWeight: '700', fontSize: 13 }}>
                  {zone.label}
                </Text>
                {count > 0 && (
                  <Text style={{ color: selected ? '#fff' : '#a855f7', fontWeight: '900', fontSize: 11 }}>
                    {count}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        {zoneSummaries.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {zoneSummaries.map(z => (
              <Pressable
                key={z.id}
                onPress={() => setSelectedZoneUser(z.id)}
                style={{
                  flexBasis: '47%',
                  flexGrow: 1,
                  padding: 12,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: activeZone === z.id ? '#a855f7' : colors.border,
                  backgroundColor: activeZone === z.id ? '#a855f71A' : colors.card,
                  gap: 4,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <AdminText secondary>{z.label}</AdminText>
                  <Text style={{ color: colors.textSecondary, fontSize: 11 }}>{formatShortDate(z.date)}</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <AdminText strong>
                    {z.latest} {z.unit}
                  </AdminText>
                  {z.count > 1 && (
                    <Text
                      style={{
                        color: z.delta > 0 ? '#38bdf8' : z.delta < 0 ? '#22c55e' : colors.textSecondary,
                        fontSize: 12,
                        fontWeight: '700',
                      }}
                    >
                      {z.delta > 0 ? `+${z.delta}` : z.delta} cm
                    </Text>
                  )}
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </AdminCard>

      <MeasurementChart data={activeMeasurementData} measureLabel={activeZoneMeta.label} />
    </View>
  );
}

export function ClientNutritionSection({
  nutritionLogs,
  waterLogs,
  targets,
  onSeedDemo,
  seedingDemo,
}: {
  nutritionLogs: ClientNutritionEntry[];
  waterLogs: ClientWaterEntry[];
  targets: { calories: number; protein: number; water: number; sugar: number } | null;
  onSeedDemo?: () => void;
  seedingDemo?: boolean;
}) {
  const colors = useAppColors();
  const [todayKey] = useState(() => buildLocalDateKey(new Date()));
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  const { dailyList, todaySummary, avg7d } = useMemo(() => {
    const byDate: Record<
      string,
      {
        date: string;
        calories: number;
        protein: number;
        carbs: number;
        fats: number;
        sugars: number;
        water: number;
        meals: ClientNutritionEntry[];
      }
    > = {};

    const ensureDay = (key: string) => {
      if (!byDate[key]) {
        byDate[key] = { date: key, calories: 0, protein: 0, carbs: 0, fats: 0, sugars: 0, water: 0, meals: [] };
      }
      return byDate[key];
    };

    for (const row of nutritionLogs || []) {
      const key = toDateKey(row.log_date);
      if (!key) continue;
      const day = ensureDay(key);
      day.calories += Number(row.calories) || 0;
      day.protein += Number(row.protein_g) || 0;
      day.carbs += Number(row.carbs_g) || 0;
      day.fats += Number(row.fats_g) || 0;
      day.sugars += Number(row.sugars_g) || 0;
      day.meals.push(row);
    }

    for (const row of waterLogs || []) {
      const key = toDateKey(row.log_date);
      if (!key) continue;
      const day = ensureDay(key);
      day.water += Number(row.quantity_ml) || 0;
    }

    const sortedDays = Object.values(byDate).sort((a, b) => b.date.localeCompare(a.date));
    const cutoff7Key = getOffsetDateKey(todayKey, -6);
    const recent7 = sortedDays.filter(d => d.date >= cutoff7Key);
    const mealDays7 = recent7.filter(d => d.meals.length > 0);
    const waterDays7 = recent7.filter(d => d.water > 0);

    const avg = (arr: typeof sortedDays, field: 'calories' | 'protein' | 'carbs' | 'fats' | 'sugars' | 'water') =>
      arr.length ? Math.round(arr.reduce((sum, item) => sum + item[field], 0) / arr.length) : 0;

    return {
      dailyList: sortedDays,
      todaySummary: byDate[todayKey] || null,
      avg7d: {
        calories: avg(mealDays7, 'calories'),
        protein: avg(mealDays7, 'protein'),
        carbs: avg(mealDays7, 'carbs'),
        fats: avg(mealDays7, 'fats'),
        sugars: avg(mealDays7, 'sugars'),
        water: avg(waterDays7, 'water'),
      },
    };
  }, [nutritionLogs, waterLogs, todayKey]);

  const rows = [
    {
      label: 'Calorías',
      unit: 'kcal',
      todayVal: Math.round(todaySummary?.calories || 0),
      avgVal: avg7d.calories,
      targetVal: targets?.calories || null,
      color: '#f97316',
    },
    {
      label: 'Proteína',
      unit: 'g',
      todayVal: Math.round(todaySummary?.protein || 0),
      avgVal: avg7d.protein,
      targetVal: targets?.protein || null,
      color: '#22c55e',
    },
    {
      label: 'Agua',
      unit: 'ml',
      todayVal: Math.round(todaySummary?.water || 0),
      avgVal: avg7d.water,
      targetVal: targets?.water || null,
      color: '#0ea5e9',
    },
    {
      label: 'Azúcar',
      unit: 'g',
      todayVal: Math.round(todaySummary?.sugars || 0),
      avgVal: avg7d.sugars,
      targetVal: targets?.sugar || null,
      color: '#ec4899',
    },
    {
      label: 'Carbohidratos',
      unit: 'g',
      todayVal: Math.round(todaySummary?.carbs || 0),
      avgVal: avg7d.carbs,
      targetVal: null,
      color: '#eab308',
    },
    {
      label: 'Grasas',
      unit: 'g',
      todayVal: Math.round(todaySummary?.fats || 0),
      avgVal: avg7d.fats,
      targetVal: null,
      color: '#8b5cf6',
    },
  ];

  return (
    <View style={{ gap: 14 }}>
      {onSeedDemo && (
        <AdminButton
          icon={Sparkles}
          label={seedingDemo ? 'Generando...' : 'Rellenar nutrición de prueba'}
          disabled={seedingDemo}
          onPress={onSeedDemo}
        />
      )}
      <AdminCard title="Consumo real vs objetivos (30d)">
        <View style={{ gap: 12 }}>
          {rows.map(item => {
            const pct = item.targetVal ? Math.min(100, Math.round((item.todayVal / item.targetVal) * 100)) : null;
            return (
              <View key={item.label} style={{ gap: 5 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <AdminText strong>{item.label}</AdminText>
                  <AdminText secondary>
                    Hoy {item.todayVal} {item.unit} · Media 7d: {item.avgVal} {item.unit}
                    {item.targetVal ? ` · Meta: ${item.targetVal}` : ''}
                  </AdminText>
                </View>
                {pct !== null && <AdminMeter value={pct} color={item.color} label={item.label} />}
              </View>
            );
          })}
        </View>
      </AdminCard>

      <AdminCard title="Diario de comidas reciente">
        {dailyList.length === 0 ? (
          <AdminText secondary>El cliente no ha registrado comidas ni agua en los últimos 30 días.</AdminText>
        ) : (
          <View style={{ gap: 10 }}>
            {dailyList.slice(0, 14).map(day => {
              const expanded = expandedDay === day.date;
              const isToday = day.date === todayKey;
              return (
                <View
                  key={day.date}
                  style={{
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                    overflow: 'hidden',
                  }}
                >
                  <Pressable
                    onPress={() => setExpandedDay(expanded ? null : day.date)}
                    style={{
                      padding: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <AdminText strong>{isToday ? 'Hoy' : formatFullDate(day.date)}</AdminText>
                      <AdminText secondary>
                        {Math.round(day.calories)} kcal · P {Math.round(day.protein)}g · C {Math.round(day.carbs)}g · G{' '}
                        {Math.round(day.fats)}g · {Math.round(day.water)} ml
                      </AdminText>
                    </View>
                    {expanded ? (
                      <ChevronUp size={18} color={colors.textSecondary} />
                    ) : (
                      <ChevronDown size={18} color={colors.textSecondary} />
                    )}
                  </Pressable>

                  {expanded && (
                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, padding: 10, gap: 8 }}>
                      {day.meals.length === 0 ? (
                        <AdminText secondary>Solo registro de agua ({Math.round(day.water)} ml).</AdminText>
                      ) : (
                        day.meals.map(meal => (
                          <View
                            key={meal.id}
                            style={{
                              padding: 10,
                              borderRadius: 12,
                              borderWidth: 1,
                              borderColor: colors.border,
                              gap: 4,
                            }}
                          >
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <AdminBadge tone="accent">{MEAL_LABELS[meal.meal_type] || meal.meal_type}</AdminBadge>
                              <AdminText strong>{meal.calories || 0} kcal</AdminText>
                            </View>
                            <AdminText>{meal.description}</AdminText>
                            <AdminText secondary>
                              P {Math.round(meal.protein_g || 0)}g · C {Math.round(meal.carbs_g || 0)}g · G{' '}
                              {Math.round(meal.fats_g || 0)}g{meal.weight_g ? ` · ${meal.weight_g}g` : ''}
                            </AdminText>
                          </View>
                        ))
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </AdminCard>
    </View>
  );
}

export function ClientWorkoutsAndPRsSection({
  workouts,
  routines,
  personalRecords,
  onSeedDemo,
  seedingDemo,
}: {
  workouts: TrainerWorkout[];
  routines: TrainerRoutine[];
  personalRecords: ClientPersonalRecord[];
  onSeedDemo?: () => void;
  seedingDemo?: boolean;
}) {
  const colors = useAppColors();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedExerciseUser, setSelectedExerciseUser] = useState<string | null>(null);

  const { exerciseList, seriesByExercise, prSummaryList } = useMemo(() => {
    const map: Record<
      string,
      {
        name: string;
        points: { date: number; 'Peso Máximo (kg)': number; '1RM Estimado (kg)': number }[];
        bestWeight: number;
        best1RM: number;
        latestWeight: number;
        firstWeight: number;
        lastDate: string;
      }
    > = {};

    const chronological = [...(workouts || [])].sort(
      (a, b) => new Date(a.workout_date).getTime() - new Date(b.workout_date).getTime()
    );

    for (const log of chronological) {
      const ts = new Date(log.workout_date).getTime();
      if (Number.isNaN(ts)) continue;
      for (const detail of log.WorkoutLogDetails || []) {
        const name = detail.exercise_name?.trim();
        if (!name) continue;

        let maxWeight = parseFloat(String(detail.best_set_weight || 0)) || 0;
        let max1RM = 0;

        for (const set of detail.WorkoutLogSets || []) {
          const w = parseFloat(String(set.weight_kg || 0)) || 0;
          const r = parseInt(String(set.reps || 0), 10) || 0;
          const e1rm =
            parseFloat(String(set.estimated1RM || 0)) ||
            (w > 0 && r > 0 ? Math.round(w * (1 + r / 30) * 100) / 100 : 0);
          if (w > maxWeight) maxWeight = w;
          if (e1rm > max1RM) max1RM = e1rm;
        }

        if (maxWeight <= 0 && max1RM <= 0) continue;

        if (!map[name]) {
          map[name] = {
            name,
            points: [],
            bestWeight: 0,
            best1RM: 0,
            latestWeight: 0,
            firstWeight: maxWeight,
            lastDate: log.workout_date,
          };
        }

        const existing = map[name].points.find(p => p.date === ts);
        if (existing) {
          existing['Peso Máximo (kg)'] = Math.max(existing['Peso Máximo (kg)'], maxWeight);
          existing['1RM Estimado (kg)'] = Math.max(existing['1RM Estimado (kg)'], max1RM);
        } else {
          map[name].points.push({
            date: ts,
            'Peso Máximo (kg)': maxWeight,
            '1RM Estimado (kg)': max1RM,
          });
        }

        map[name].bestWeight = Math.max(map[name].bestWeight, maxWeight);
        map[name].best1RM = Math.max(map[name].best1RM, max1RM);
        map[name].latestWeight = maxWeight;
        map[name].lastDate = log.workout_date;
      }
    }

    const officialMap: Record<string, { name: string; weight: number; date: string }> = {};
    for (const pr of personalRecords || []) {
      const name = pr.exercise_name?.trim();
      const w = parseFloat(String(pr.weight_kg)) || 0;
      if (!name || w <= 0) continue;
      if (!officialMap[name] || w > officialMap[name].weight) {
        officialMap[name] = { name, weight: w, date: pr.date };
      }
    }

    const allNames = Array.from(new Set([...Object.keys(map), ...Object.keys(officialMap)])).sort((a, b) => {
      const countA = map[a]?.points.length || 0;
      const countB = map[b]?.points.length || 0;
      if (countB !== countA) return countB - countA;
      return a.localeCompare(b);
    });

    const summary = allNames.map(name => {
      const ex = map[name];
      const off = officialMap[name];
      return {
        name,
        prWeight: Math.max(off?.weight || 0, ex?.bestWeight || 0),
        isOfficial: Boolean(off),
        best1RM: ex?.best1RM || 0,
        sessions: ex?.points.length || 0,
        gain: ex && ex.points.length > 1 ? Math.round((ex.latestWeight - ex.firstWeight) * 10) / 10 : null,
        lastDate: off?.date || ex?.lastDate || null,
        hasChart: Boolean(ex?.points.length),
      };
    });

    return {
      exerciseList: Object.keys(map).sort((a, b) => (map[b]?.points.length || 0) - (map[a]?.points.length || 0)),
      seriesByExercise: map,
      prSummaryList: summary,
    };
  }, [workouts, personalRecords]);

  const activeExercise = useMemo(() => {
    if (selectedExerciseUser && seriesByExercise[selectedExerciseUser]) return selectedExerciseUser;
    return exerciseList[0] || '';
  }, [selectedExerciseUser, seriesByExercise, exerciseList]);

  const filteredPRs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = q ? prSummaryList.filter(item => item.name.toLowerCase().includes(q)) : prSummaryList;
    return list.slice(0, 12);
  }, [prSummaryList, searchTerm]);

  const exerciseSelectOptions = useMemo(
    () => exerciseList.map(name => [name, `${name} (${seriesByExercise[name].points.length})`] as const),
    [exerciseList, seriesByExercise]
  );

  return (
    <View style={{ gap: 14 }}>
      {onSeedDemo && (
        <AdminButton
          icon={Sparkles}
          label={seedingDemo ? 'Generando...' : 'Rellenar entrenos y PRs de prueba'}
          disabled={seedingDemo}
          onPress={onSeedDemo}
        />
      )}
      <AdminCard title="Marcas personales (PRs)">
        {prSummaryList.length > 0 ? (
          <View style={{ gap: 10 }}>
            {prSummaryList.length > 5 && (
              <AdminInput label="Buscar ejercicio..." search value={searchTerm} onChangeText={setSearchTerm} />
            )}
            <View style={{ gap: 8 }}>
              {filteredPRs.map(item => {
                const selected = activeExercise === item.name;
                return (
                  <Pressable
                    key={item.name}
                    disabled={!item.hasChart}
                    onPress={() => item.hasChart && setSelectedExerciseUser(item.name)}
                    style={{
                      padding: 12,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: selected ? '#f59e0b' : colors.border,
                      backgroundColor: selected ? '#f59e0b1A' : colors.card,
                      gap: 4,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Trophy size={15} color="#f59e0b" />
                        <AdminText strong numberOfLines={1}>
                          {item.name}
                        </AdminText>
                      </View>
                      {item.isOfficial && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Award size={12} color="#f59e0b" />
                          <AdminBadge tone="warning">PR</AdminBadge>
                        </View>
                      )}
                    </View>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <AdminText strong>
                        {item.prWeight} kg
                        {item.best1RM > 0 ? ` · 1RM est: ${Math.round(item.best1RM)} kg` : ''}
                      </AdminText>
                      {item.gain !== null && item.gain !== 0 && (
                        <Text
                          style={{
                            color: item.gain > 0 ? '#22c55e' : '#ef4444',
                            fontSize: 12,
                            fontWeight: '700',
                          }}
                        >
                          {item.gain > 0 ? `+${item.gain}` : item.gain} kg
                        </Text>
                      )}
                    </View>

                    <AdminText secondary>
                      {item.sessions > 0 ? `${item.sessions} sesiones` : 'Marca manual'} ·{' '}
                      {formatShortDate(item.lastDate)}
                    </AdminText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <AdminText secondary>Aún no hay marcas registradas para este cliente.</AdminText>
        )}
      </AdminCard>

      {activeExercise && seriesByExercise[activeExercise] && (
        <View style={{ gap: 10 }}>
          <AdminCard title="Progresión por ejercicio">
            <AdminSelect
              label="Ejercicio"
              options={exerciseSelectOptions}
              value={activeExercise}
              onChange={setSelectedExerciseUser}
            />
          </AdminCard>
          <ExerciseChart data={seriesByExercise[activeExercise].points} exerciseName={activeExercise} />
        </View>
      )}

      <AdminText strong>Historial realizado</AdminText>
      <CalendarProgressView clientHistory={{ workouts, routines }} />
    </View>
  );
}
