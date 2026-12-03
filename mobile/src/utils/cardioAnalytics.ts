import { CARDIO_ACTIVITIES, type CardioActivity } from '@/data/cardioActivities';
import { cardioDistance, formatCardioDistance, formatCardioPace, readCardioNotes, type CardioPoint } from '@/utils/cardio';
import type { CardioDisciplineId } from '@/utils/appMode';

const RUNNING_IDS = new Set(['running', 'jogging']);
const CYCLING_IDS = new Set(['cycling', 'spinning']);
const SWIMMING_IDS = new Set(['swimming']);
const MIND_IDS = new Set(['yoga', 'pilates', 'mobility', 'breathwork']);
const HIIT_IDS = new Set([
  'hiit',
  'boxing',
  'rowing',
  'elliptical',
  'jump_rope',
  'dance',
  'burpees',
  'jumping_jacks',
  'mountain_climbers',
]);
const WALKING_IDS = new Set(['walking', 'hiking', 'stairs']);

export type ResolvedCardioDiscipline = 'running' | 'cycling' | 'swimming' | 'mind' | 'hiit' | 'walking';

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
  durationMinutes: number;
  calories: number;
  distanceMeters: number;
  distanceKm: number;
  distanceLabel: string;
  avgSpeedKmh: number;
  paceSecPerKm: number;
  paceLabel: string;
  swimPaceLabel: string;
  laps: number;
  poolLength: number;
  rpe: number;
  sessionContext: 'coach' | 'solo' | 'watch' | null;
  sessionContextLabel: string;
  sessionFocus: string;
  sessionBlock: string;
  boxingRounds: number;
  boxingRoundMin: number;
  intervalRounds: number;
  userNote: string;
  summaryBadges: string[];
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
  if (activityId && SWIMMING_IDS.has(activityId)) return 'swimming';
  if (activityId && MIND_IDS.has(activityId)) return 'mind';
  if (activityId && HIIT_IDS.has(activityId)) return 'hiit';
  if (activityId && WALKING_IDS.has(activityId)) return 'walking';

  const normalized = String(routineName || '').toLowerCase();
  if (/correr|running|trotar|jogging|carrera|marat[oó]n|10k|5k/.test(normalized)) return 'running';
  if (/ciclismo|bici|spinning|cycling|mtb|gravel|rodillo/.test(normalized)) return 'cycling';
  if (/nataci[oó]n|nadar|piscina|largos|crol|espalda|braza|mariposa/.test(normalized)) return 'swimming';
  if (/yoga|pilates|movilidad|estiramiento|respiraci[oó]n|breath|meditaci[oó]n|mindfulness/.test(normalized)) return 'mind';
  if (/hiit|boxeo|kickboxing|remo|el[ií]ptica|cuerda|comba|baile|zumba|burpees|jumping|escaladores|t[aá]bata/.test(normalized)) {
    return 'hiit';
  }
  if (/caminar|caminata|senderismo|hiking|trail|escaleras|paseo/.test(normalized)) return 'walking';
  return 'hiit';
}

export function computePathDistanceMeters(path: CardioPoint[]): number {
  if (!Array.isArray(path) || path.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += cardioDistance(path[i - 1], path[i]);
  }
  return total;
}

export function parseCardioNoteMetadata(text: string): {
  distanceMeters: number;
  laps: number;
  poolLength: number;
  rpe: number;
  sessionContext: 'coach' | 'solo' | 'watch' | null;
  sessionContextLabel: string;
  sessionFocus: string;
  sessionBlock: string;
  boxingRounds: number;
  boxingRoundMin: number;
  intervalRounds: number;
  userNote: string;
} {
  if (!text) {
    return {
      distanceMeters: 0,
      laps: 0,
      poolLength: 0,
      rpe: 0,
      sessionContext: null,
      sessionContextLabel: '',
      sessionFocus: '',
      sessionBlock: '',
      boxingRounds: 0,
      boxingRoundMin: 0,
      intervalRounds: 0,
      userNote: '',
    };
  }

  let distanceMeters = 0;
  const kmMatch = text.match(/(\d+(?:[.,]\d+)?)\s*km/i);
  if (kmMatch) {
    const val = parseFloat(kmMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0) distanceMeters = val * 1000;
  } else {
    const mMatch = text.match(/(\d+(?:[.,]\d+)?)\s*m(?:\b|\.)/i);
    if (mMatch) {
      const val = parseFloat(mMatch[1].replace(',', '.'));
      if (Number.isFinite(val) && val > 0) distanceMeters = val;
    }
  }

  const lapsMatch = text.match(/(\d+)\s*largos/i);
  const laps = lapsMatch ? parseInt(lapsMatch[1], 10) : 0;

  const poolMatch = text.match(/piscina\s*(\d{2})\s*m/i);
  const poolLength = poolMatch ? parseInt(poolMatch[1], 10) : 0;

  if (distanceMeters <= 0 && laps > 0) {
    distanceMeters = laps * (poolLength || 25);
  }

  const rpeMatch = text.match(/(?:RPE|Esfuerzo)\s*(\d+(?:[.,]\d+)?)\s*\/\s*10/i);
  const rpe = rpeMatch ? Math.min(10, Math.max(1, parseFloat(rpeMatch[1].replace(',', '.')))) : 0;

  const modeMatch = text.match(/Modalidad:\s*([^·.\n]+)/i);
  const rawMode = modeMatch ? modeMatch[1].trim() : '';
  let sessionContext: 'coach' | 'solo' | 'watch' | null = null;
  let sessionContextLabel = '';
  if (/profesor|clase/i.test(rawMode)) {
    sessionContext = 'coach';
    sessionContextLabel = 'Con profesor';
  } else if (/cuenta|libre|timer/i.test(rawMode)) {
    sessionContext = 'solo';
    sessionContextLabel = 'Por mi cuenta';
  } else if (/reloj/i.test(rawMode)) {
    sessionContext = 'watch';
    sessionContextLabel = 'Con reloj';
  }

  const focusMatch = text.match(/Foco:\s*([^·.\n]+)/i);
  const sessionFocus = focusMatch ? focusMatch[1].trim() : '';

  const blockMatch = text.match(/Bloque:\s*([^·.\n]+)/i);
  const sessionBlock = blockMatch ? blockMatch[1].trim() : '';

  const boxingMatch = text.match(/Asaltos:\s*(\d+)\s*[×x]\s*(\d+)\s*min/i);
  const boxingRounds = boxingMatch ? parseInt(boxingMatch[1], 10) : 0;
  const boxingRoundMin = boxingMatch ? parseInt(boxingMatch[2], 10) : 0;

  const intervalMatch = text.match(/Rondas:\s*(\d+)/i);
  const intervalRounds = intervalMatch ? parseInt(intervalMatch[1], 10) : 0;

  const noteMatch = text.match(/Apunte:\s*([^\n]+?)(?:\.\s*(?:Registrado desde Quick Cardio|$)|$)/i);
  const userNote = noteMatch ? noteMatch[1].trim().replace(/\.$/, '') : '';

  return {
    distanceMeters: Math.max(0, Math.round(distanceMeters)),
    laps,
    poolLength,
    rpe,
    sessionContext,
    sessionContextLabel,
    sessionFocus,
    sessionBlock,
    boxingRounds,
    boxingRoundMin,
    intervalRounds,
    userNote,
  };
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
    /correr|running|trotar|ciclismo|spinning|nataci[oó]n|senderismo|caminata|el[ií]ptica|remo|hiit|cardio|yoga|pilates|movilidad|estiramiento|respiraci[oó]n|boxeo|zumba|baile/.test(
      routineName
    )
  );
}

export function formatSwimPace(seconds: number, meters: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(meters) || meters < 25) return '—';
  const secPer100m = seconds / (meters / 100);
  const min = Math.floor(secPer100m / 60);
  const sec = Math.round(secPer100m % 60);
  return `${min}:${sec < 10 ? '0' : ''}${sec} /100m`;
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

export function normalizeCardioWorkout(log: any): NormalizedCardioSession {
  const { text, path } = readCardioNotes(log.notes);
  const routineName = String(log.routine_name || '').trim();
  const matchedActivity =
    CARDIO_ACTIVITIES.find(act => act.name.toLowerCase() === routineName.toLowerCase()) || null;
  const activityId = matchedActivity?.id || null;
  const discipline = getCardioDisciplineForActivity(activityId, routineName);
  const meta = parseCardioNoteMetadata(text);

  const pathMeters = computePathDistanceMeters(path);
  const resolvedMeters = pathMeters > 0 ? pathMeters : meta.distanceMeters;
  const distanceMeters = Math.max(0, Math.round(resolvedMeters));
  const durationSeconds = Math.max(0, Number(log.duration_seconds) || 0);
  const durationMinutes = Math.round(durationSeconds / 60);
  const calories = Math.max(0, Number(log.calories_burned) || 0);

  const km = distanceMeters / 1000;
  const hours = durationSeconds / 3600;
  const avgSpeedKmh = hours > 0 && km > 0 ? km / hours : 0;
  const paceSecPerKm = km >= 0.05 && durationSeconds > 0 ? durationSeconds / km : 0;
  const swimPaceLabel = discipline === 'swimming' ? formatSwimPace(durationSeconds, distanceMeters) : '—';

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
    durationMinutes,
    calories,
    distanceMeters,
    distanceKm: km,
    distanceLabel:
      distanceMeters > 0
        ? discipline === 'swimming'
          ? `${distanceMeters} m`
          : formatCardioDistance(distanceMeters)
        : durationMinutes > 0
        ? `${durationMinutes} min`
        : 'Sin registro',
    avgSpeedKmh,
    paceSecPerKm,
    paceLabel:
      discipline === 'swimming'
        ? swimPaceLabel
        : paceSecPerKm > 0
        ? formatCardioPace(durationSeconds, distanceMeters)
        : '—',
    swimPaceLabel,
    laps: meta.laps,
    poolLength: meta.poolLength,
    rpe: meta.rpe,
    sessionContext: meta.sessionContext,
    sessionContextLabel: meta.sessionContextLabel,
    sessionFocus: meta.sessionFocus,
    sessionBlock: meta.sessionBlock,
    boxingRounds: meta.boxingRounds,
    boxingRoundMin: meta.boxingRoundMin,
    intervalRounds: meta.intervalRounds,
    userNote: meta.userNote,
    summaryBadges: [
      meta.sessionContextLabel,
      meta.boxingRounds > 0 ? `${meta.boxingRounds}×${meta.boxingRoundMin || 3} min` : '',
      meta.intervalRounds > 0 ? `${meta.intervalRounds} rondas` : '',
      meta.laps > 0 ? `${meta.laps} largos${meta.poolLength ? ` (${meta.poolLength}m)` : ''}` : '',
      meta.sessionFocus,
      meta.sessionBlock,
      meta.rpe > 0 ? `RPE ${meta.rpe}/10` : '',
    ].filter(Boolean),
    path,
    hasGpsRoute: path.length >= 2,
    noteText: text,
  };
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

  const isMinutesMode = disciplineFilter === 'mind' || disciplineFilter === 'hiit';
  const isMetersMode = disciplineFilter === 'swimming';
  const metricUnit: 'km' | 'm' | 'min' = isMetersMode ? 'm' : isMinutesMode ? 'min' : 'km';

  const now = new Date();
  const weekStart = getMondayStart(now);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  let totalMeters = 0;
  let weekMeters = 0;
  let monthMeters = 0;
  let totalDurationSeconds = 0;
  let weekDurationSeconds = 0;
  let monthDurationSeconds = 0;
  let weekSessionCount = 0;
  let totalCalories = 0;
  let totalLaps = 0;
  let gpsDistanceSeconds = 0;
  let gpsTotalMeters = 0;
  let swimDistanceSeconds = 0;
  let swimTotalMeters = 0;
  let rpeSum = 0;
  let rpeCount = 0;
  let longestSession: NormalizedCardioSession | null = null;
  let longestDurationSession: NormalizedCardioSession | null = null;
  let fastestPaceSession: NormalizedCardioSession | null = null;
  let fastestSpeedSession: NormalizedCardioSession | null = null;

  const byDayMeters = new Map<string, number>();
  const byDayMinutes = new Map<string, number>();
  const disciplineTotals: Record<
    ResolvedCardioDiscipline,
    { count: number; meters: number; seconds: number; calories: number; label: string; unit: 'km' | 'm' | 'min' }
  > = {
    running: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Running', unit: 'km' },
    cycling: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Ciclismo', unit: 'km' },
    swimming: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Natación', unit: 'm' },
    mind: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Yoga y Mente', unit: 'min' },
    hiit: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'HIIT / Indoor', unit: 'min' },
    walking: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Trail / Paseo', unit: 'km' },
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
    totalLaps += s.laps || 0;

    if (s.rpe > 0) {
      rpeSum += s.rpe;
      rpeCount += 1;
    }

    if (s.date >= weekStart) {
      weekMeters += s.distanceMeters;
      weekDurationSeconds += s.durationSeconds;
      weekSessionCount += 1;
    }
    if (s.date >= monthStart) {
      monthMeters += s.distanceMeters;
      monthDurationSeconds += s.durationSeconds;
    }

    if (s.distanceMeters >= 50 && s.durationSeconds > 0) {
      if (s.discipline === 'swimming') {
        swimDistanceSeconds += s.durationSeconds;
        swimTotalMeters += s.distanceMeters;
      } else {
        gpsDistanceSeconds += s.durationSeconds;
        gpsTotalMeters += s.distanceMeters;
      }
    }

    if (!longestSession || s.distanceMeters > longestSession.distanceMeters) {
      if (s.distanceMeters > 0) longestSession = s;
    }
    if (!longestDurationSession || s.durationSeconds > longestDurationSession.durationSeconds) {
      if (s.durationSeconds > 0) longestDurationSession = s;
    }
    if (s.paceSecPerKm > 0 && s.distanceMeters >= 400 && s.discipline !== 'swimming') {
      if (!fastestPaceSession || s.paceSecPerKm < fastestPaceSession.paceSecPerKm) {
        fastestPaceSession = s;
      }
    }
    if (s.avgSpeedKmh > 0 && s.distanceMeters >= 400 && s.discipline !== 'swimming') {
      if (!fastestSpeedSession || s.avgSpeedKmh > fastestSpeedSession.avgSpeedKmh) {
        fastestSpeedSession = s;
      }
    }

    const dayKey = startOfDay(s.date).toISOString().slice(0, 10);
    byDayMeters.set(dayKey, (byDayMeters.get(dayKey) || 0) + s.distanceMeters);
    byDayMinutes.set(dayKey, (byDayMinutes.get(dayKey) || 0) + s.durationMinutes);
  });

  let bestDayMeters = 0;
  byDayMeters.forEach(val => {
    if (val > bestDayMeters) bestDayMeters = val;
  });

  let bestDayMinutes = 0;
  byDayMinutes.forEach(val => {
    if (val > bestDayMinutes) bestDayMinutes = val;
  });

  const dailySeries: { key: string; label: string; meters: number; minutes: number; km: number; chartValue: number }[] = [];
  const weekdayLabels = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  for (let i = 6; i >= 0; i -= 1) {
    const d = startOfDay(now);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const meters = byDayMeters.get(key) || 0;
    const minutes = byDayMinutes.get(key) || 0;
    const km = Number((meters / 1000).toFixed(2));
    const chartValue = isMetersMode ? meters : isMinutesMode ? minutes : km;
    dailySeries.push({
      key,
      label: weekdayLabels[d.getDay()],
      meters,
      minutes,
      km,
      chartValue,
    });
  }

  const weeklySeries: { label: string; meters: number; minutes: number; km: number; chartValue: number }[] = [];
  for (let w = 5; w >= 0; w -= 1) {
    const start = getMondayStart(now);
    start.setDate(start.getDate() - w * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    let meters = 0;
    let minutes = 0;
    sessions.forEach(s => {
      if (s.date >= start && s.date < end) {
        meters += s.distanceMeters;
        minutes += s.durationMinutes;
      }
    });
    const km = Number((meters / 1000).toFixed(1));
    const chartValue = isMetersMode ? meters : isMinutesMode ? minutes : km;
    weeklySeries.push({
      label: w === 0 ? 'Esta' : `S-${w}`,
      meters,
      minutes,
      km,
      chartValue,
    });
  }

  const avgPaceSecPerKm =
    gpsTotalMeters >= 100 && gpsDistanceSeconds > 0
      ? gpsDistanceSeconds / (gpsTotalMeters / 1000)
      : 0;
  const avgSpeedKmh =
    gpsTotalMeters >= 100 && gpsDistanceSeconds > 0
      ? gpsTotalMeters / 1000 / (gpsDistanceSeconds / 3600)
      : 0;

  const avgSwimPaceLabel = formatSwimPace(swimDistanceSeconds, swimTotalMeters);
  const weekDurationMinutes = Math.round(weekDurationSeconds / 60);
  const monthDurationMinutes = Math.round(monthDurationSeconds / 60);
  const totalDurationMinutes = Math.round(totalDurationSeconds / 60);
  const weekMetricValue = isMetersMode ? weekMeters : isMinutesMode ? weekDurationMinutes : weekMeters / 1000;

  return {
    allSessions,
    sessions,
    gpsSessions: sessions.filter(s => s.hasGpsRoute || s.distanceMeters > 0),
    metricUnit,
    totalSessions: sessions.length,
    weekSessionCount,
    totalMeters,
    totalKm: totalMeters / 1000,
    weekMeters,
    weekKm: weekMeters / 1000,
    monthKm: monthMeters / 1000,
    totalDurationSeconds,
    totalDurationMinutes,
    weekDurationMinutes,
    monthDurationMinutes,
    weekMetricValue,
    totalCalories,
    totalLaps,
    avgRpe: rpeCount > 0 ? Number((rpeSum / rpeCount).toFixed(1)) : 0,
    avgPaceSecPerKm,
    avgPaceLabel: formatPaceSeconds(avgPaceSecPerKm),
    avgSpeedKmh,
    avgSpeedLabel: formatSpeedKmh(avgSpeedKmh),
    avgSwimPaceLabel,
    longestSession: longestSession as NormalizedCardioSession | null,
    longestDurationSession: longestDurationSession as NormalizedCardioSession | null,
    fastestPaceSession: fastestPaceSession as NormalizedCardioSession | null,
    fastestSpeedSession: fastestSpeedSession as NormalizedCardioSession | null,
    bestDayKm: bestDayMeters / 1000,
    bestDayMinutes,
    dailySeries,
    weeklySeries,
    disciplineTotals,
  };
}
