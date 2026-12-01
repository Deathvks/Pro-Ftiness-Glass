/* frontend/src/utils/cardioAnalytics.js */
import { CARDIO_ACTIVITIES } from '../data/cardioLibrary';
import { calculateDistance, calculatePace, formatDistance } from './gpsUtils';

const GPS_MARKER = 'GPS_DATA::';

const RUNNING_IDS = new Set(['running', 'jogging']);
const CYCLING_IDS = new Set(['cycling', 'spinning']);
const WALKING_IDS = new Set(['walking', 'hiking', 'stairs']);

export function getCardioDisciplineForActivity(activityId, routineName = '') {
  if (RUNNING_IDS.has(activityId)) return 'running';
  if (CYCLING_IDS.has(activityId)) return 'cycling';
  if (WALKING_IDS.has(activityId)) return 'walking';

  const normalized = String(routineName || '').toLowerCase();
  if (/correr|running|trotar|jogging|carrera|marat[oó]n|10k|5k/.test(normalized)) return 'running';
  if (/ciclismo|bici|spinning|cycling|mtb|gravel|rodillo/.test(normalized)) return 'cycling';
  if (/caminar|caminata|senderismo|hiking|trail|escaleras|paseo/.test(normalized)) return 'walking';
  return 'other';
}

export function extractGpsPayload(notes) {
  if (typeof notes !== 'string') return { text: '', path: [] };
  const idx = notes.indexOf(GPS_MARKER);
  if (idx === -1) return { text: notes.trim(), path: [] };
  const text = notes.slice(0, idx).trim();
  try {
    const parsed = JSON.parse(notes.slice(idx + GPS_MARKER.length));
    const path = Array.isArray(parsed)
      ? parsed.filter(
          (pt) =>
            Array.isArray(pt) &&
            pt.length >= 2 &&
            typeof pt[0] === 'number' &&
            typeof pt[1] === 'number' &&
            Math.abs(pt[0]) <= 90 &&
            Math.abs(pt[1]) <= 180
        )
      : [];
    return { text, path };
  } catch {
    return { text, path: [] };
  }
}

export function computePathDistanceMeters(path) {
  if (!Array.isArray(path) || path.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += calculateDistance(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]);
  }
  return total;
}

function parseDistanceFromNotes(text) {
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

export function isCardioWorkoutLog(log) {
  if (!log) return false;
  const { text, path } = extractGpsPayload(log.notes);
  if (path.length > 0) return true;
  if (/cardio r[aá]pido|sesi[oó]n gps/i.test(text)) return true;

  const routineName = String(log.routine_name || '').trim().toLowerCase();
  const matchedActivity = CARDIO_ACTIVITIES.find((act) => act.name.toLowerCase() === routineName);
  if (matchedActivity) return true;

  const hasExercises = Array.isArray(log.exercises) && log.exercises.length > 0;
  if (!hasExercises && /correr|running|trotar|ciclismo|spinning|nataci[oó]n|senderismo|caminata|el[ií]ptica|remo|hiit|cardio/i.test(routineName)) {
    return true;
  }
  return false;
}

export function normalizeCardioWorkout(log) {
  const { text, path } = extractGpsPayload(log.notes);
  const routineName = String(log.routine_name || '').trim();
  const matchedActivity = CARDIO_ACTIVITIES.find(
    (act) => act.name.toLowerCase() === routineName.toLowerCase()
  );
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
    id: log.id ?? `${log.workout_date}-${routineName}`,
    raw: log,
    name: routineName || matchedActivity?.name || 'Sesión Cardio',
    activityId,
    activity: matchedActivity || null,
    discipline,
    date: log.workout_date ? new Date(log.workout_date) : new Date(),
    dateIso: log.workout_date || '',
    durationSeconds,
    calories,
    distanceMeters,
    distanceKm: km,
    distanceLabel: distanceMeters > 0 ? formatDistance(distanceMeters) : 'Sin GPS',
    avgSpeedKmh,
    paceSecPerKm,
    paceLabel: paceSecPerKm > 0 ? calculatePace(durationSeconds, distanceMeters) : '—',
    path,
    hasGpsRoute: path.length >= 2,
    noteText: text,
  };
}

export function formatSpeedKmh(speedKmh) {
  if (!Number.isFinite(speedKmh) || speedKmh <= 0) return '0.0 km/h';
  return `${speedKmh.toFixed(1)} km/h`;
}

export function formatDurationShort(totalSeconds) {
  const sec = Math.max(0, Math.round(totalSeconds || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m} min`;
  return `${sec} s`;
}

export function formatPaceSeconds(secPerKm) {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '—';
  const min = Math.floor(secPerKm / 60);
  const sec = Math.round(secPerKm % 60);
  return `${min}:${sec < 10 ? '0' : ''}${sec} /km`;
}

function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function getMondayStart(date) {
  const d = startOfDay(date);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function buildCardioAnalytics(workoutLog = [], disciplineFilter = 'all') {
  const allSessions = (Array.isArray(workoutLog) ? workoutLog : [])
    .filter(isCardioWorkoutLog)
    .map(normalizeCardioWorkout)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  const sessions =
    disciplineFilter && disciplineFilter !== 'all'
      ? allSessions.filter((s) => s.discipline === disciplineFilter)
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
  let longestSession = null;
  let fastestPaceSession = null;
  let fastestSpeedSession = null;

  const byDayMeters = new Map();
  const disciplineTotals = {
    running: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Running' },
    cycling: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Ciclismo' },
    walking: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Caminar / Trail' },
    other: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Otros cardio' },
  };

  allSessions.forEach((s) => {
    const bucket = disciplineTotals[s.discipline] || disciplineTotals.other;
    bucket.count += 1;
    bucket.meters += s.distanceMeters;
    bucket.seconds += s.durationSeconds;
    bucket.calories += s.calories;
  });

  sessions.forEach((s) => {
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
  byDayMeters.forEach((val) => {
    if (val > bestDayMeters) bestDayMeters = val;
  });

  // Últimos 7 días (barra de km diarios)
  const dailySeries = [];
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

  // Últimas 6 semanas (barra semanal)
  const weeklySeries = [];
  for (let w = 5; w >= 0; w -= 1) {
    const start = getMondayStart(now);
    start.setDate(start.getDate() - w * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    let meters = 0;
    sessions.forEach((s) => {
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
    gpsSessions: sessions.filter((s) => s.hasGpsRoute || s.distanceMeters > 0),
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
    longestSession,
    fastestPaceSession,
    fastestSpeedSession,
    bestDayKm: bestDayMeters / 1000,
    dailySeries,
    weeklySeries,
    disciplineTotals,
  };
}
