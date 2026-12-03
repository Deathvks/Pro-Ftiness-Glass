/* frontend/src/utils/cardioAnalytics.js */
import { CARDIO_ACTIVITIES } from '../data/cardioLibrary';
import { calculateDistance, calculatePace, formatDistance } from './gpsUtils';

const GPS_MARKER = 'GPS_DATA::';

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

export function getCardioDisciplineForActivity(activityId, routineName = '') {
  if (RUNNING_IDS.has(activityId)) return 'running';
  if (CYCLING_IDS.has(activityId)) return 'cycling';
  if (SWIMMING_IDS.has(activityId)) return 'swimming';
  if (MIND_IDS.has(activityId)) return 'mind';
  if (HIIT_IDS.has(activityId)) return 'hiit';
  if (WALKING_IDS.has(activityId)) return 'walking';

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

export function parseCardioNoteMetadata(text) {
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
  let sessionContext = null;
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

export function isCardioWorkoutLog(log) {
  if (!log) return false;
  const { text, path } = extractGpsPayload(log.notes);
  if (path.length > 0) return true;
  if (/cardio r[aá]pido|sesi[oó]n gps/i.test(text)) return true;

  const routineName = String(log.routine_name || '').trim().toLowerCase();
  const matchedActivity = CARDIO_ACTIVITIES.find((act) => act.name.toLowerCase() === routineName);
  if (matchedActivity) return true;

  const hasExercises = Array.isArray(log.exercises) && log.exercises.length > 0;
  if (
    !hasExercises &&
    /correr|running|trotar|ciclismo|spinning|nataci[oó]n|senderismo|caminata|el[ií]ptica|remo|hiit|cardio|yoga|pilates|movilidad|estiramiento|respiraci[oó]n|boxeo|zumba|baile/.test(
      routineName
    )
  ) {
    return true;
  }
  return false;
}

export function formatSwimPace(seconds, meters) {
  if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(meters) || meters < 25) return '—';
  const secPer100m = seconds / (meters / 100);
  const min = Math.floor(secPer100m / 60);
  const sec = Math.round(secPer100m % 60);
  return `${min}:${sec < 10 ? '0' : ''}${sec} /100m`;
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

export function normalizeCardioWorkout(log) {
  const { text, path } = extractGpsPayload(log.notes);
  const routineName = String(log.routine_name || '').trim();
  const matchedActivity = CARDIO_ACTIVITIES.find(
    (act) => act.name.toLowerCase() === routineName.toLowerCase()
  );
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
    id: log.id ?? `${log.workout_date}-${routineName}`,
    raw: log,
    name: routineName || matchedActivity?.name || 'Sesión Cardio',
    activityId,
    activity: matchedActivity || null,
    discipline,
    date: log.workout_date ? new Date(log.workout_date) : new Date(),
    dateIso: log.workout_date || '',
    durationSeconds,
    durationMinutes,
    calories,
    distanceMeters,
    distanceKm: km,
    distanceLabel:
      distanceMeters > 0
        ? discipline === 'swimming'
          ? `${distanceMeters} m`
          : formatDistance(distanceMeters)
        : durationMinutes > 0
        ? `${durationMinutes} min`
        : 'Sin registro',
    avgSpeedKmh,
    paceSecPerKm,
    paceLabel:
      discipline === 'swimming'
        ? swimPaceLabel
        : paceSecPerKm > 0
        ? calculatePace(durationSeconds, distanceMeters)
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

  const isMinutesMode = disciplineFilter === 'mind' || disciplineFilter === 'hiit';
  const isMetersMode = disciplineFilter === 'swimming';
  const metricUnit = isMetersMode ? 'm' : isMinutesMode ? 'min' : 'km';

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
  let longestSession = null;
  let longestDurationSession = null;
  let fastestPaceSession = null;
  let fastestSpeedSession = null;

  const byDayMeters = new Map();
  const byDayMinutes = new Map();
  const disciplineTotals = {
    running: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Running', unit: 'km' },
    cycling: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Ciclismo', unit: 'km' },
    swimming: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Natación', unit: 'm' },
    mind: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Yoga y Mente', unit: 'min' },
    hiit: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'HIIT / Indoor', unit: 'min' },
    walking: { count: 0, meters: 0, seconds: 0, calories: 0, label: 'Trail / Paseo', unit: 'km' },
  };

  allSessions.forEach((s) => {
    const bucket = disciplineTotals[s.discipline] || disciplineTotals.hiit;
    bucket.count += 1;
    bucket.meters += s.distanceMeters;
    bucket.seconds += s.durationSeconds;
    bucket.calories += s.calories;
  });

  sessions.forEach((s) => {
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
  byDayMeters.forEach((val) => {
    if (val > bestDayMeters) bestDayMeters = val;
  });

  let bestDayMinutes = 0;
  byDayMinutes.forEach((val) => {
    if (val > bestDayMinutes) bestDayMinutes = val;
  });

  const dailySeries = [];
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

  const weeklySeries = [];
  for (let w = 5; w >= 0; w -= 1) {
    const start = getMondayStart(now);
    start.setDate(start.getDate() - w * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    let meters = 0;
    let minutes = 0;
    sessions.forEach((s) => {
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
    gpsSessions: sessions.filter((s) => s.hasGpsRoute || s.distanceMeters > 0),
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
    longestSession,
    longestDurationSession,
    fastestPaceSession,
    fastestSpeedSession,
    bestDayKm: bestDayMeters / 1000,
    bestDayMinutes,
    dailySeries,
    weeklySeries,
    disciplineTotals,
  };
}
