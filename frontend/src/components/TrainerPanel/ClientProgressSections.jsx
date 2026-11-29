import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplet,
  Dumbbell,
  Flame,
  Lock,
  Ruler,
  Save,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  Utensils,
} from 'lucide-react';
import { BodyWeightChart, ExerciseChart, MeasurementChart } from '../progress/ProgressCharts';
import CalendarView from '../progress/CalendarView';

const MEASUREMENT_ZONES = [
  { id: 'cintura', label: 'Cintura' },
  { id: 'pecho', label: 'Pecho' },
  { id: 'biceps', label: 'Bíceps' },
  { id: 'muslos', label: 'Muslos' },
  { id: 'caderas', label: 'Caderas' },
  { id: 'hombros', label: 'Hombros' },
  { id: 'gemelos', label: 'Gemelos' },
  { id: 'cuello', label: 'Cuello' },
  { id: 'antebrazos', label: 'Antebrazos' },
];

const MEAL_LABELS = {
  breakfast: 'Desayuno',
  lunch: 'Almuerzo',
  dinner: 'Cena',
  snack: 'Snack',
};

const toDateKey = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

const getTodayKey = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatShortDate = (dateStr) => {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
};

const formatFullDate = (dateStr) => {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: 'short' });
};

export function TrainerPrivateNotesCard({ notes, savedNotes, onChange, onSave, saving }) {
  const hasChanges = notes !== savedNotes;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <h2 className="text-lg font-bold flex items-center gap-2 text-text-primary">
          <Lock size={18} className="text-amber-500" />
          Notas privadas del entrenador
        </h2>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
          <Lock size={11} />
          Solo visible para ti
        </span>
      </div>

      <div className="bg-bg-secondary border border-glass-border rounded-3xl p-4 sm:p-6 shadow-sm space-y-3">
        <textarea
          value={notes}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          maxLength={5000}
          placeholder="Observaciones técnicas, molestias, ajustes pendientes de carga o dieta, feedback de la última revisión..."
          className="w-full rounded-2xl bg-bg-primary border border-glass-border px-4 py-3 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/40 resize-none h-32 sm:h-36 overflow-y-auto"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-text-secondary">
            {hasChanges ? 'Tienes cambios sin guardar' : savedNotes ? 'Notas guardadas y privadas' : 'Sin notas registradas'} · {notes.length}/5000
          </span>
          <button
            type="button"
            disabled={!hasChanges || saving}
            onClick={onSave}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all active:scale-95 ${
              hasChanges && !saving
                ? 'bg-accent text-accent-contrast shadow-md shadow-accent/20 hover:brightness-110'
                : 'bg-black/5 dark:bg-white/5 text-text-muted cursor-not-allowed'
            }`}
          >
            <Save size={15} />
            {saving ? 'Guardando...' : 'Guardar notas'}
          </button>
        </div>
      </div>
    </section>
  );
}

export function ClientBodyEvolutionSection({
  bodyWeight = [],
  bodyMeasurements = [],
  fallbackWeight,
  loading,
  onSeedDemo,
  seedingDemo,
}) {
  const [showAllWeights, setShowAllWeights] = useState(false);
  const [userSelectedZone, setUserSelectedZone] = useState(null);

  const weightChartData = useMemo(() => {
    return (bodyWeight || [])
      .map((row) => {
        const w = parseFloat(row.weight_kg);
        const ts = new Date(row.log_date).getTime();
        if (Number.isNaN(w) || Number.isNaN(ts)) return null;
        return { timestamp: ts, 'Peso (kg)': w, rawDate: toDateKey(row.log_date) };
      })
      .filter(Boolean)
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [bodyWeight]);

  const weightStats = useMemo(() => {
    if (!weightChartData.length) {
      return fallbackWeight ? { current: parseFloat(fallbackWeight), initial: null, delta: null, count: 0 } : null;
    }
    const first = weightChartData[0]['Peso (kg)'];
    const current = weightChartData[weightChartData.length - 1]['Peso (kg)'];
    return {
      current,
      initial: first,
      delta: Math.round((current - first) * 10) / 10,
      count: weightChartData.length,
    };
  }, [weightChartData, fallbackWeight]);

  const measurementsByZone = useMemo(() => {
    const grouped = {};
    for (const row of bodyMeasurements || []) {
      const zone = row.measure_type;
      const val = parseFloat(row.value);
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
    if (userSelectedZone) return userSelectedZone;
    const firstWithData = MEASUREMENT_ZONES.find((z) => measurementsByZone[z.id]?.length);
    return firstWithData?.id || 'cintura';
  }, [userSelectedZone, measurementsByZone]);

  const activeZoneMeta = MEASUREMENT_ZONES.find((z) => z.id === activeZone) || { id: activeZone, label: activeZone };
  const activeMeasurementData = measurementsByZone[activeZone] || [];

  const zoneSummaries = useMemo(() => {
    return MEASUREMENT_ZONES.map((z) => {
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
    }).filter(Boolean);
  }, [measurementsByZone]);

  const recentWeightRows = useMemo(() => {
    const desc = [...weightChartData].reverse();
    return showAllWeights ? desc : desc.slice(0, 6);
  }, [weightChartData, showAllWeights]);

  if (loading && !bodyWeight.length && !bodyMeasurements.length) {
    return (
      <div className="flex justify-center p-10">
        <div className="w-7 h-7 border-3 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Peso Corporal */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-lg font-bold flex items-center gap-2 text-text-primary">
            <Activity size={18} className="text-accent" />
            Evolución de Peso Corporal
          </h2>
          {onSeedDemo && (
            <button
              type="button"
              disabled={seedingDemo}
              onClick={onSeedDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent/10 text-accent border border-accent/25 text-xs font-bold hover:bg-accent/20 active:scale-95 transition-all disabled:opacity-50"
            >
              <Sparkles size={13} />
              <span>{seedingDemo ? 'Generando...' : 'Datos de prueba'}</span>
            </button>
          )}
        </div>

        {weightStats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-bg-secondary border border-glass-border rounded-2xl p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Actual</p>
              <p className="text-xl font-black text-text-primary mt-0.5">{weightStats.current} kg</p>
            </div>
            <div className="bg-bg-secondary border border-glass-border rounded-2xl p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Inicial</p>
              <p className="text-xl font-black text-text-primary mt-0.5">
                {weightStats.initial != null ? `${weightStats.initial} kg` : '—'}
              </p>
            </div>
            <div className="bg-bg-secondary border border-glass-border rounded-2xl p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Variación</p>
              <p
                className={`text-xl font-black mt-0.5 flex items-center gap-1 ${
                  weightStats.delta == null || weightStats.delta === 0
                    ? 'text-text-primary'
                    : weightStats.delta < 0
                    ? 'text-emerald-500'
                    : 'text-sky-500'
                }`}
              >
                {weightStats.delta != null ? (
                  <>
                    {weightStats.delta > 0 ? `+${weightStats.delta}` : weightStats.delta} kg
                  </>
                ) : (
                  '—'
                )}
              </p>
            </div>
            <div className="bg-bg-secondary border border-glass-border rounded-2xl p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Pesajes</p>
              <p className="text-xl font-black text-text-primary mt-0.5">{weightStats.count}</p>
            </div>
          </div>
        )}

        <BodyWeightChart data={weightChartData} compactHeading />

        {recentWeightRows.length > 0 && (
          <div className="bg-bg-secondary border border-glass-border rounded-3xl p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                Últimos registros de peso
              </span>
              {weightChartData.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllWeights((prev) => !prev)}
                  className="text-xs font-bold text-accent hover:underline"
                >
                  {showAllWeights ? 'Ver menos' : `Ver todos (${weightChartData.length})`}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {recentWeightRows.map((entry, idx) => (
                <div
                  key={`${entry.rawDate}-${idx}`}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-bg-primary border border-glass-border"
                >
                  <span className="text-xs font-medium text-text-secondary">{formatFullDate(entry.rawDate)}</span>
                  <span className="text-sm font-black text-text-primary">{entry['Peso (kg)']} kg</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Medidas Corporales */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold flex items-center gap-2 px-1 text-text-primary">
          <Ruler size={18} className="text-purple-500" />
          Medidas Corporales
        </h2>

        {/* Selector de zona */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {MEASUREMENT_ZONES.map((zone) => {
            const count = measurementsByZone[zone.id]?.length || 0;
            const isSelected = activeZone === zone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setUserSelectedZone(zone.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 border ${
                  isSelected
                    ? 'bg-purple-500 text-white border-purple-500 shadow-sm'
                    : count > 0
                    ? 'bg-bg-secondary text-text-primary border-glass-border hover:border-purple-500/40'
                    : 'bg-bg-secondary/50 text-text-muted border-glass-border/60'
                }`}
              >
                <span>{zone.label}</span>
                {count > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-purple-500/15 text-purple-500'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <MeasurementChart data={activeMeasurementData} measureLabel={activeZoneMeta.label} />

        {zoneSummaries.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {zoneSummaries.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => setUserSelectedZone(z.id)}
                className={`text-left p-3.5 rounded-2xl border transition-all ${
                  activeZone === z.id
                    ? 'bg-purple-500/10 border-purple-500/40'
                    : 'bg-bg-secondary border-glass-border hover:border-purple-500/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text-secondary">{z.label}</span>
                  <span className="text-[10px] font-semibold text-text-muted">{formatShortDate(z.date)}</span>
                </div>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-lg font-black text-text-primary">
                    {z.latest} {z.unit}
                  </span>
                  {z.count > 1 && (
                    <span
                      className={`text-[11px] font-bold ${
                        z.delta > 0 ? 'text-sky-500' : z.delta < 0 ? 'text-emerald-500' : 'text-text-muted'
                      }`}
                    >
                      {z.delta > 0 ? `+${z.delta}` : z.delta} cm
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function ClientNutritionSection({ nutritionLogs = [], waterLogs = [], targets, loading, onSeedDemo, seedingDemo }) {
  const [expandedDay, setExpandedDay] = useState(null);
  const todayKey = useMemo(() => getTodayKey(), []);

  const { dailyList, todaySummary, avg7d } = useMemo(() => {
    const byDate = {};

    const ensureDay = (dateKey) => {
      if (!byDate[dateKey]) {
        byDate[dateKey] = {
          date: dateKey,
          calories: 0,
          protein: 0,
          carbs: 0,
          fats: 0,
          sugars: 0,
          water: 0,
          meals: [],
        };
      }
      return byDate[dateKey];
    };

    for (const row of nutritionLogs || []) {
      const dateKey = toDateKey(row.log_date);
      if (!dateKey) continue;
      const day = ensureDay(dateKey);
      day.calories += Number(row.calories) || 0;
      day.protein += Number(row.protein_g) || 0;
      day.carbs += Number(row.carbs_g) || 0;
      day.fats += Number(row.fats_g) || 0;
      day.sugars += Number(row.sugars_g) || 0;
      day.meals.push(row);
    }

    for (const row of waterLogs || []) {
      const dateKey = toDateKey(row.log_date);
      if (!dateKey) continue;
      const day = ensureDay(dateKey);
      day.water += Number(row.quantity_ml) || 0;
    }

    const sortedDays = Object.values(byDate).sort((a, b) => b.date.localeCompare(a.date));

    const cutoff7 = new Date();
    cutoff7.setDate(cutoff7.getDate() - 6);
    const cutoff7Key = `${cutoff7.getFullYear()}-${String(cutoff7.getMonth() + 1).padStart(2, '0')}-${String(
      cutoff7.getDate()
    ).padStart(2, '0')}`;

    const recent7 = sortedDays.filter((d) => d.date >= cutoff7Key);
    const mealDays7 = recent7.filter((d) => d.meals.length > 0);
    const waterDays7 = recent7.filter((d) => d.water > 0);

    const avg = (arr, field) =>
      arr.length ? Math.round(arr.reduce((acc, item) => acc + item[field], 0) / arr.length) : 0;

    return {
      dailyList: sortedDays,
      todaySummary: byDate[todayKey] || null,
      avg7d: {
        daysWithMeals: mealDays7.length,
        daysWithWater: waterDays7.length,
        calories: avg(mealDays7, 'calories'),
        protein: avg(mealDays7, 'protein'),
        carbs: avg(mealDays7, 'carbs'),
        fats: avg(mealDays7, 'fats'),
        sugars: avg(mealDays7, 'sugars'),
        water: avg(waterDays7, 'water'),
      },
    };
  }, [nutritionLogs, waterLogs, todayKey]);

  if (loading && !nutritionLogs.length && !waterLogs.length) {
    return (
      <div className="flex justify-center p-10">
        <div className="w-7 h-7 border-3 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const macroCards = [
    {
      label: 'Calorías',
      unit: 'kcal',
      todayVal: Math.round(todaySummary?.calories || 0),
      avgVal: avg7d.calories,
      targetVal: targets?.calories || null,
      barClass: 'bg-orange-500',
      icon: Flame,
      iconClass: 'text-orange-500',
    },
    {
      label: 'Proteína',
      unit: 'g',
      todayVal: Math.round(todaySummary?.protein || 0),
      avgVal: avg7d.protein,
      targetVal: targets?.protein || null,
      barClass: 'bg-emerald-500',
      icon: Sparkles,
      iconClass: 'text-emerald-500',
    },
    {
      label: 'Agua',
      unit: 'ml',
      todayVal: Math.round(todaySummary?.water || 0),
      avgVal: avg7d.water,
      targetVal: targets?.water || null,
      barClass: 'bg-sky-500',
      icon: Droplet,
      iconClass: 'text-sky-500',
    },
    {
      label: 'Azúcar',
      unit: 'g',
      todayVal: Math.round(todaySummary?.sugars || 0),
      avgVal: avg7d.sugars,
      targetVal: targets?.sugar || null,
      barClass: 'bg-pink-500',
      icon: Activity,
      iconClass: 'text-pink-500',
    },
    {
      label: 'Carbohidratos',
      unit: 'g',
      todayVal: Math.round(todaySummary?.carbs || 0),
      avgVal: avg7d.carbs,
      targetVal: null,
      barClass: 'bg-amber-500',
      icon: Utensils,
      iconClass: 'text-amber-500',
    },
    {
      label: 'Grasas',
      unit: 'g',
      todayVal: Math.round(todaySummary?.fats || 0),
      avgVal: avg7d.fats,
      targetVal: null,
      barClass: 'bg-violet-500',
      icon: Utensils,
      iconClass: 'text-violet-500',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-lg font-bold flex items-center gap-2 text-text-primary">
            <Utensils size={18} className="text-orange-500" />
            Consumo Real vs Objetivos
          </h2>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-text-secondary">
              Últimos 30 días ({dailyList.length} días)
            </span>
            {onSeedDemo && (
              <button
                type="button"
                disabled={seedingDemo}
                onClick={onSeedDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent/10 text-accent border border-accent/25 text-xs font-bold hover:bg-accent/20 active:scale-95 transition-all disabled:opacity-50"
              >
                <Sparkles size={13} />
                <span>{seedingDemo ? 'Generando...' : 'Datos de prueba'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {macroCards.map((item) => {
            const Icon = item.icon;
            const pct = item.targetVal ? Math.min(100, Math.round((item.todayVal / item.targetVal) * 100)) : null;
            return (
              <div key={item.label} className="bg-bg-secondary border border-glass-border rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-text-secondary flex items-center gap-1.5">
                    <Icon size={14} className={item.iconClass} />
                    {item.label}
                  </span>
                  {item.targetVal && (
                    <span className="text-[11px] font-bold text-text-muted">
                      Meta: {item.targetVal} {item.unit}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="text-xl font-black text-text-primary">{item.todayVal}</span>
                    <span className="text-xs font-bold text-text-secondary ml-1">{item.unit} hoy</span>
                  </div>
                  <span className="text-xs font-semibold text-text-secondary">
                    Media 7d: <strong className="text-text-primary">{item.avgVal}</strong> {item.unit}
                  </span>
                </div>

                {pct !== null && (
                  <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${item.barClass}`} style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-base font-bold px-1 text-text-primary">Diario de Comidas Reciente</h3>

        {dailyList.length === 0 ? (
          <div className="bg-bg-secondary border border-glass-border rounded-3xl p-6 text-center">
            <p className="text-sm text-text-secondary font-medium">
              El cliente no ha registrado comidas ni agua en los últimos 30 días.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {dailyList.slice(0, 14).map((day) => {
              const isExpanded = expandedDay === day.date;
              const isToday = day.date === todayKey;
              return (
                <div
                  key={day.date}
                  className="bg-bg-secondary border border-glass-border rounded-2xl overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedDay(isExpanded ? null : day.date)}
                    className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-black text-text-primary capitalize">
                        {isToday ? 'Hoy' : formatFullDate(day.date)}
                      </span>
                      <span className="text-[11px] font-semibold text-text-muted">
                        ({day.meals.length} {day.meals.length === 1 ? 'comida' : 'comidas'})
                      </span>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 text-xs font-bold">
                      <span className="text-orange-500">{Math.round(day.calories)} kcal</span>
                      <span className="text-emerald-500">P {Math.round(day.protein)}g</span>
                      <span className="text-amber-500 hidden sm:inline">C {Math.round(day.carbs)}g</span>
                      <span className="text-violet-500 hidden sm:inline">G {Math.round(day.fats)}g</span>
                      <span className="text-sky-500">{Math.round(day.water)} ml</span>
                      {isExpanded ? <ChevronUp size={16} className="text-text-muted" /> : <ChevronDown size={16} className="text-text-muted" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-glass-border space-y-2">
                      {day.meals.length === 0 ? (
                        <p className="text-xs text-text-secondary">Solo registro de hidratación ({Math.round(day.water)} ml).</p>
                      ) : (
                        day.meals.map((meal) => (
                          <div
                            key={meal.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-bg-primary border border-glass-border text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent font-bold text-[10px]">
                                  {MEAL_LABELS[meal.meal_type] || meal.meal_type}
                                </span>
                                <span className="font-bold text-text-primary truncate">{meal.description}</span>
                              </div>
                              {meal.weight_g ? (
                                <span className="text-[11px] text-text-muted">{meal.weight_g} g</span>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-2.5 font-semibold text-text-secondary shrink-0">
                              <span className="text-text-primary font-black">{meal.calories || 0} kcal</span>
                              <span>P:{Math.round(meal.protein_g || 0)}</span>
                              <span>C:{Math.round(meal.carbs_g || 0)}</span>
                              <span>G:{Math.round(meal.fats_g || 0)}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function ClientWorkoutsAndPRsSection({
  workouts = [],
  personalRecords = [],
  loading,
  setDetailedLog,
  onSeedDemo,
  seedingDemo,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedExerciseUser, setSelectedExerciseUser] = useState(null);

  const { exerciseList, seriesByExercise, prSummaryList } = useMemo(() => {
    const map = {};

    const chronologicalWorkouts = [...(workouts || [])].sort(
      (a, b) => new Date(a.workout_date).getTime() - new Date(b.workout_date).getTime()
    );

    for (const log of chronologicalWorkouts) {
      const ts = new Date(log.workout_date).getTime();
      if (Number.isNaN(ts)) continue;
      for (const detail of log.WorkoutLogDetails || []) {
        const name = detail.exercise_name?.trim();
        if (!name) continue;

        let maxWeight = parseFloat(detail.best_set_weight) || 0;
        let max1RM = 0;

        for (const set of detail.WorkoutLogSets || []) {
          const w = parseFloat(set.weight_kg) || 0;
          const r = parseInt(set.reps, 10) || 0;
          const e1rm = parseFloat(set.estimated1RM) || (w > 0 && r > 0 ? Math.round(w * (1 + r / 30) * 100) / 100 : 0);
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

        const existingSameDay = map[name].points.find((p) => p.date === ts);
        if (existingSameDay) {
          existingSameDay['Peso Máximo (kg)'] = Math.max(existingSameDay['Peso Máximo (kg)'], maxWeight);
          existingSameDay['1RM Estimado (kg)'] = Math.max(existingSameDay['1RM Estimado (kg)'], max1RM);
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

    // Merge official personal records by exercise_name
    const officialMap = {};
    for (const pr of personalRecords || []) {
      const name = pr.exercise_name?.trim();
      const w = parseFloat(pr.weight_kg) || 0;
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

    const summary = allNames.map((name) => {
      const ex = map[name];
      const off = officialMap[name];
      const topWeight = Math.max(off?.weight || 0, ex?.bestWeight || 0);
      const gain = ex && ex.points.length > 1 ? Math.round((ex.latestWeight - ex.firstWeight) * 10) / 10 : null;
      return {
        name,
        prWeight: topWeight,
        isOfficial: Boolean(off),
        best1RM: ex?.best1RM || 0,
        sessions: ex?.points.length || 0,
        gain,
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
    const list = q ? prSummaryList.filter((item) => item.name.toLowerCase().includes(q)) : prSummaryList;
    return list.slice(0, 12);
  }, [prSummaryList, searchTerm]);

  return (
    <div className="space-y-6">
      {/* PRs y Mejores Marcas */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-lg font-bold flex items-center gap-2 text-text-primary">
            <Trophy size={18} className="text-amber-500" />
            Marcas Personales (PRs)
          </h2>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-text-secondary">{prSummaryList.length} ejercicios</span>
            {onSeedDemo && (
              <button
                type="button"
                disabled={seedingDemo}
                onClick={onSeedDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent/10 text-accent border border-accent/25 text-xs font-bold hover:bg-accent/20 active:scale-95 transition-all disabled:opacity-50"
              >
                <Sparkles size={13} />
                <span>{seedingDemo ? 'Generando...' : 'Datos de prueba'}</span>
              </button>
            )}
          </div>
        </div>

        {prSummaryList.length > 0 ? (
          <div className="space-y-3">
            {prSummaryList.length > 6 && (
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar ejercicio para ver su PR..."
                  className="w-full rounded-2xl bg-bg-secondary border border-glass-border pl-10 pr-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/40"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredPRs.map((item) => {
                const isSelected = activeExercise === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    disabled={!item.hasChart}
                    onClick={() => item.hasChart && setSelectedExerciseUser(item.name)}
                    className={`text-left p-4 rounded-2xl border transition-all ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500/40 ring-1 ring-amber-500/20'
                        : 'bg-bg-secondary border-glass-border hover:border-accent/40'
                    } ${!item.hasChart ? 'opacity-80 cursor-default' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-text-primary line-clamp-1">{item.name}</p>
                      {item.isOfficial && (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-black">
                          <Award size={10} />
                          PR
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between gap-2 mt-2">
                      <div>
                        <span className="text-xl font-black text-text-primary">{item.prWeight} kg</span>
                        {item.best1RM > 0 && (
                          <span className="text-[11px] font-semibold text-text-muted ml-2">
                            1RM est: {Math.round(item.best1RM)} kg
                          </span>
                        )}
                      </div>

                      {item.gain !== null && item.gain !== 0 && (
                        <span
                          className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${
                            item.gain > 0 ? 'text-emerald-500' : 'text-rose-500'
                          }`}
                        >
                          {item.gain > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                          {item.gain > 0 ? `+${item.gain}` : item.gain} kg
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-text-muted mt-1">
                      {item.sessions > 0 ? `${item.sessions} sesiones` : 'Marca manual'} · {formatShortDate(toDateKey(item.lastDate))}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="bg-bg-secondary border border-glass-border rounded-3xl p-6 text-center">
            <p className="text-sm text-text-secondary font-medium">Aún no hay marcas registradas para este cliente.</p>
          </div>
        )}
      </section>

      {/* Gráfica de evolución del ejercicio seleccionado */}
      {activeExercise && seriesByExercise[activeExercise] && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h3 className="text-base font-bold flex items-center gap-2 text-text-primary">
              <Dumbbell size={17} className="text-indigo-500" />
              Progresión por Ejercicio
            </h3>
            <select
              value={activeExercise}
              onChange={(e) => setSelectedExerciseUser(e.target.value)}
              aria-label="Seleccionar ejercicio"
              className="rounded-xl bg-bg-secondary border border-glass-border px-3 py-1.5 text-xs sm:text-sm font-bold text-text-primary max-w-full sm:max-w-xs focus:outline-none focus:ring-2 focus:ring-accent/40"
            >
              {exerciseList.map((name) => (
                <option key={name} value={name}>
                  {name} ({seriesByExercise[name].points.length})
                </option>
              ))}
            </select>
          </div>

          <ExerciseChart
            data={seriesByExercise[activeExercise].points}
            exerciseName={activeExercise}
            isTrainerView
          />
        </section>
      )}

      {/* Calendario */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold flex items-center gap-2 px-1 text-text-primary">
          <CheckCircle2 size={18} className="text-emerald-500" />
          Historial Realizado
        </h2>
        {loading && !workouts.length ? (
          <div className="flex justify-center p-8">
            <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="bg-bg-secondary border border-glass-border rounded-3xl p-4 shadow-sm">
            <CalendarView setDetailedLog={setDetailedLog} workouts={workouts} />
          </div>
        )}
      </section>
    </div>
  );
}
