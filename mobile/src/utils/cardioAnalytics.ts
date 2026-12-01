import { CARDIO_ACTIVITIES, type CardioActivity } from '@/data/cardioActivities';
import { cardioDistance, formatCardioDistance, formatCardioPace, readCardioNotes, type CardioPoint } from '@/utils/cardio';
import type { CardioDisciplineId } from '@/utils/appMode';

const RUNNING_IDS = new Set(['running', 'jogging']);
const CYCLING_IDS = new Set(['cycling', 'spinning']);
const WALKING_IDS = new Set(['walking', 'hiking', 'stairs']);

export type ResolvedCardioDiscipline = 'running' | 'cycling' | 'walking' | 'other';

export interface NormalizedCardioSession {
  id: string;
  raw: any;
  name: string;
  activityId: string | null;
  activity: CardioActivity | null;
  discipline: ResolvedCardioDiscipline;
  date: Date;
  dateIso: string;
  durationSeconds: number;
  calories: number;
  distanceMeters: number;
  distanceKm: number;
  distanceLabel: string;
  avgSpeedKmh: number;
  paceSecPerKm: number;
  paceLabel: string;
  path: CardioPoint[];
  hasGpsRoute: boolean;
  noteText: string;
}

export function getCardioDisciplineForActivity(
  activityId: string | null,
  routineName = ''
): ResolvedCardioDiscipline {
  if (activityId && RUNNING_IDS.has(activityId)) return 'running';
  if (activityId && CYCLING_IDS.has(activityId)) return 'cycling';
  if (activityId && WALKING_IDS.has(activityId)) return 'walking';

  const normalized = String(routineName || '').toLowerCase();
  if (/correr|running|trotar|jogging|carrera|marat[oó]n|10k|5k/.test(normalized)) return 'running';
  if (/ciclismo|bici|spinning|cycling|mtb|gravel|rodillo/.test(normalized)) return 'cycling';
  if (/caminar|caminata|senderismo|hiking|trail|escaleras|paseo/.test(normalized)) return 'walking';
  return 'other';
}

export function computePathDistanceMeters(path: CardioPoint[]): number {
  if (!Array.isArray(path) || path.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += cardioDistance(path[i - 1], path[i]);
  }
  return total;
}

function parseDistanceFromNotes(text: string): number {
  if (!text) return 0;
  const kmMatch = text.match(/(\d+(?:[.,]\d+)?)\s*km/i);
  if (kmMatch) {
    const val = parseFloat(kmMatch[1].replace(',', '.'));
    return Number.isFinite(val) ? val * 1000 : 0;
  }
  const mMatch = text.match(/(\d+(?:[.,]\d+)?)\s*m(?:\b|\.)/i);
  if (mMatch) {
    const val = parseFloat(mMatch[1].replace(',', '.'));
    return Number.isFinite(val) ? val : 0;
  }
  return 0;
}

export function isCardioWorkoutLog(log: any): boolean {
  if (!log) return false;
  const { text, path } = readCardioNotes(log.notes);
  if (path.length > 0) return true;
  if (/cardio r[aá]pido|sesi[oó]n gps/i.test(text)) return true;

  const routineName = String(log.routine_name || '').trim().toLowerCase();
  if (CARDIO_ACTIVITIES.some(act => act.name.toLowerCase() === routineName)) return true;

  const hasExercises = Array.isArray(log.exercises) && log.exercises.length > 0;
  return (
    !hasExercises &&
    /correr|running|trotar|ciclismo|spinning|nataci[oó]n|senderismo|caminata|el[ií]ptica|remo|hiit|cardio/i.test(
      routineName
    )
  );
}

export function normalizeCardioWorkout(log: any): NormalizedCardioSession {
  const { text, path } = readCardioNotes(log.notes);
  const routineName = String(log.routine_name || '').trim();
  const matchedActivity =
    CARDIO_ACTIVITIES.find(act => act.name.toLowerCase() === routineName.toLowerCase()) || null;
  const activityId = matchedActivity?.id || null;
  const discipline = getCardioDisciplineForActivity(activityId, routineName);

  const pathMeters = computePathDistanceMeters(path);
  const parsedMeters = pathMeters > 0 ? pathMeters : parseDistanceFromNotes(text);
  const distanceMeters = Math.max(0, Math.round(parsedMeters));
  const durationSeconds = Math.max(0, Number(log.duration_seconds) || 0);
  const calories = Math.max(0, Number(log.calories_burned) || 0);

  const km = distanceMeters / 1000;
  const hours = durationSeconds / 3600;
  const avgSpeedKmh = hours > 0 && km > 0 ? km / hours : 0;
  const paceSecPerKm = km >= 0.05 && durationSeconds > 0 ? durationSeconds / km : 0;

  return {
    id: String(log.id ?? `${log.workout_date}-${routineName}`),
    raw: log,
    name: routineName || matchedActivity?.name || 'Sesión Cardio',
    activityId,
    activity: matchedActivity,
    discipline,
    date: log.workout_date ? new Date(log.workout_date) : new Date(),
    dateIso: String(log.workout_date || ''),
    durationSeconds,
    calories,
    distanceMeters,
    distanceKm: km,
    distanceLabel: distanceMeters > 0 ? formatCardioDistance(distanceMeters) : 'Sin GPS',
    avgSpeedKmh,
    paceSecPerKm,
    paceLabel: paceSecPerKm > 0 ? formatCardioPace(durationSeconds, distanceMeters) : '—',
    path,
    hasGpsRoute: path.length >= 2,
    noteText: text,
  };
}

export function formatSpeedKmh(speedKmh: number): string {
  if (!Number.isFinite(speedKmh) || speedKmh <= 0) return '0.0 km/h';
  return `${speedKmh.toFixed(1)} km/h`;
}

export function formatDurationShort(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m} min`;
  return `${sec} s`;
}

export function formatPaceSeconds(secPerKm: number): string {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '—';
  const min = Math.floor(secPerKm / 60);
  const sec = Math.round(secPerKm % 60);
  return `${min}:${sec < 10 ? '0' : ''}${sec} /km`;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function getMondayStart(date: Date): Date {
  const d = startOfDay(date);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function buildCardioAnalytics(workoutLog: any[] = [], disciplineFilter: CardioDisciplineId = 'all') {
  const allSessions = (Array.isArray(workoutLog) ? workoutLog : [])
    .filter(isCardioWorkoutLog)
    .map(normalizeCardioWorkout)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  const sessions =
    disciplineFilter && disciplineFilter !== 'all'
      ? allSessions.filter(s => s.discipline === disciplineFilter)
      : allSessions;

  const now = new Date();
  const weekStart = getMondayStart(now);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  let totalMeters = 0;
  let weekMeters = 0;
  let monthMeters = 0;
  let totalDurationSeconds = 0;
  let totalCalories = 0;
  let gpsDistanceSeconds = 0;
  let gpsTotalMeters = 0;
  let longestSession: NormalizedCardioSession | null = null;
  let fastestPaceSession: NormalizedCardioSession | null = null;
  let fastestSpeedSession: NormalizedCardioSession | null = null;

  const byDayMeters = new Map<string, number>();
  const disciplineTotals: Record<
    ResolvedCardioDiscipline,
    { count: number; meters: number; seconds: number; calories: number; label: string }
  > = {
    running: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Running' },
    cycling: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Ciclismo' },
    walking: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Caminar / Trail' },
    other: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Otros cardio' },
  };

  allSessions.forEach(s => {
    const bucket = disciplineTotals[s.discipline];
    bucket.count += 1;
    bucket.meters += s.distanceMeters;
    bucket.seconds += s.durationSeconds;
    bucket.calories += s.calories;
  });

  sessions.forEach(s => {
    totalMeters += s.distanceMeters;
    totalDurationSeconds += s.durationSeconds;
    totalCalories += s.calories;

    if (s.date >= weekStart) weekMeters += s.distanceMeters;
    if (s.date >= monthStart) monthMeters += s.distanceMeters;

    if (s.distanceMeters >= 50 && s.durationSeconds > 0) {
      gpsDistanceSeconds += s.durationSeconds;
      gpsTotalMeters += s.distanceMeters;
    }

    if (!longestSession || s.distanceMeters > longestSession.distanceMeters) {
      if (s.distanceMeters > 0) longestSession = s;
    }
    if (s.paceSecPerKm > 0 && s.distanceMeters >= 400) {
      if (!fastestPaceSession || s.paceSecPerKm < fastestPaceSession.paceSecPerKm) {
        fastestPaceSession = s;
      }
    }
    if (s.avgSpeedKmh > 0 && s.distanceMeters >= 400) {
      if (!fastestSpeedSession || s.avgSpeedKmh > fastestSpeedSession.avgSpeedKmh) {
        fastestSpeedSession = s;
      }
    }

    const dayKey = startOfDay(s.date).toISOString().slice(0, 10);
    byDayMeters.set(dayKey, (byDayMeters.get(dayKey) || 0) + s.distanceMeters);
  });

  let bestDayMeters = 0;
  byDayMeters.forEach(val => {
    if (val > bestDayMeters) bestDayMeters = val;
  });

  const dailySeries: { key: string; label: string; meters: number; km: number }[] = [];
  const weekdayLabels = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  for (let i = 6; i >= 0; i -= 1) {
    const d = startOfDay(now);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const meters = byDayMeters.get(key) || 0;
    dailySeries.push({
      key,
      label: weekdayLabels[d.getDay()],
      meters,
      km: Number((meters / 1000).toFixed(2)),
    });
  }

  const weeklySeries: { label: string; meters: number; km: number }[] = [];
  for (let w = 5; w >= 0; w -= 1) {
    const start = getMondayStart(now);
    start.setDate(start.getDate() - w * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    let meters = 0;
    sessions.forEach(s => {
      if (s.date >= start && s.date < end) meters += s.distanceMeters;
    });
    weeklySeries.push({
      label: w === 0 ? 'Esta' : `S-${w}`,
      meters,
      km: Number((meters / 1000).toFixed(1)),
    });
  }

  const avgPaceSecPerKm =
    gpsTotalMeters >= 100 && gpsDistanceSeconds > 0
      ? gpsDistanceSeconds / (gpsTotalMeters / 1000)
      : 0;
  const avgSpeedKmh =
    gpsTotalMeters >= 100 && gpsDistanceSeconds > 0
      ? (gpsTotalMeters / 1000) / (gpsDistanceSeconds / 3600)
      : 0;

  return {
    allSessions,
    sessions,
    gpsSessions: sessions.filter(s => s.hasGpsRoute || s.distanceMeters > 0),
    totalSessions: sessions.length,
    totalMeters,
    totalKm: totalMeters / 1000,
    weekKm: weekMeters / 1000,
    monthKm: monthMeters / 1000,
    totalDurationSeconds,
    totalCalories,
    avgPaceSecPerKm,
    avgPaceLabel: formatPaceSeconds(avgPaceSecPerKm),
    avgSpeedKmh,
    avgSpeedLabel: formatSpeedKmh(avgSpeedKmh),
    longestSession: longestSession as NormalizedCardioSession | null,
    fastestPaceSession: fastestPaceSession as NormalizedCardioSession | null,
    fastestSpeedSession: fastestSpeedSession as NormalizedCardioSession | null,
    bestDayKm: bestDayMeters / 1000,
    dailySeries,
    weeklySeries,
    disciplineTotals,
  };
}
