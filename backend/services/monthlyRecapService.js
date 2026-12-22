/* backend/services/monthlyRecapService.js */
import { Op } from 'sequelize';
import models from '../models/index.js';
import { trainingDateFormatter, trainingDateKey } from '../utils/weeklyTraining.js';

const {
  User,
  WorkoutLog,
  WorkoutLogDetail,
  WorkoutLogSet,
  PersonalRecord,
} = models;

const MONTH_NAMES_ES = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
];

const formatWeight = (val) => {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return null;
  const rounded = Math.round(num * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',');
};

const getMonthBounds = (monthKey) => {
  const [yearStr, monthStr] = String(monthKey).split('-');
  const year = parseInt(yearStr, 10);
  const monthIdx = parseInt(monthStr, 10) - 1; // 0..11
  const start = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0) - 24 * 60 * 60 * 1000); // margen TZ
  const end = new Date(Date.UTC(year, monthIdx + 1, 1, 0, 0, 0) + 24 * 60 * 60 * 1000);
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  return {
    year,
    monthIdx,
    start,
    end,
    daysInMonth,
    label: `${MONTH_NAMES_ES[monthIdx] || 'MES'} ${year}`,
  };
};

const getCurrentMonthKey = (timezone) => {
  const formatter = trainingDateFormatter(timezone || 'Europe/Madrid');
  const todayKey = trainingDateKey(new Date(), formatter) || new Date().toISOString().slice(0, 10);
  return { todayKey, monthKey: todayKey.slice(0, 7) };
};

const computeBestWorkingWeight = (sets = []) => {
  const nonWarmup = sets.filter(
    (s) =>
      !(s?.is_warmup === true || s?.is_warmup === 1 || s?.is_warmup === 'true') &&
      (parseInt(s?.reps, 10) || 0) > 0
  );
  const effective = nonWarmup.length > 0 ? nonWarmup : sets.filter((s) => (parseInt(s?.reps, 10) || 0) > 0);
  let maxW = 0;
  for (const s of effective) {
    const w = parseFloat(s.weight_kg) || 0;
    if (w > maxW) maxW = w;
  }
  return maxW;
};

export const getMonthlyRecap = async (userId, requestedMonth = null) => {
  const user = await User.findByPk(userId, {
    attributes: ['id', 'username', 'profile_image_url', 'timezone', 'streak', 'level'],
    raw: true,
  });
  if (!user) return null;

  const tz = user.timezone || 'Europe/Madrid';
  const formatter = trainingDateFormatter(tz);
  const { todayKey, monthKey: currentMonthKey } = getCurrentMonthKey(tz);

  // Obtener meses recientes con entrenamientos (últimos 6 meses)
  const sixMonthsAgo = new Date(Date.now() - 190 * 24 * 60 * 60 * 1000);
  const recentDates = await WorkoutLog.findAll({
    where: {
      user_id: userId,
      workout_date: { [Op.gte]: sixMonthsAgo },
    },
    attributes: ['workout_date'],
    order: [['workout_date', 'DESC']],
    raw: true,
  }).catch(() => []);

  const monthSet = new Set();
  for (const row of recentDates) {
    const dKey = trainingDateKey(row.workout_date, formatter);
    if (dKey) monthSet.add(dKey.slice(0, 7));
  }
  monthSet.add(currentMonthKey);
  const availableMonths = [...monthSet].sort((a, b) => (a < b ? 1 : -1)).slice(0, 6);

  let targetMonthKey =
    requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : currentMonthKey;

  // Si no se pidió un mes concreto y el mes actual aún no tiene entrenos, mostrar el último mes activo
  if (!requestedMonth && availableMonths.length > 1) {
    const hasCurrent = recentDates.some((r) => {
      const k = trainingDateKey(r.workout_date, formatter);
      return k && k.startsWith(currentMonthKey);
    });
    if (!hasCurrent) {
      targetMonthKey = availableMonths.find((m) => m !== currentMonthKey) || currentMonthKey;
    }
  }

  const bounds = getMonthBounds(targetMonthKey);
  const elapsedDays =
    targetMonthKey === currentMonthKey
      ? Math.max(1, parseInt(todayKey.slice(8, 10), 10) || bounds.daysInMonth)
      : bounds.daysInMonth;

  const [logs, monthPrs] = await Promise.all([
    WorkoutLog.findAll({
      where: {
        user_id: userId,
        workout_date: {
          [Op.gte]: bounds.start,
          [Op.lte]: bounds.end,
        },
      },
      attributes: ['id', 'workout_date', 'duration_seconds', 'calories_burned', 'routine_name'],
      include: [
        {
          model: WorkoutLogDetail,
          as: 'WorkoutLogDetails',
          attributes: ['id', 'exercise_name', 'total_volume', 'best_set_weight'],
          required: false,
          include: [
            {
              model: WorkoutLogSet,
              as: 'WorkoutLogSets',
              attributes: ['reps', 'weight_kg', 'is_warmup'],
              required: false,
            },
          ],
        },
      ],
      order: [['workout_date', 'ASC']],
    }).catch(() => []),
    PersonalRecord.findAll({
      where: {
        user_id: userId,
        date: {
          [Op.gte]: bounds.start,
          [Op.lte]: bounds.end,
        },
      },
      attributes: ['exercise_name', 'weight_kg', 'date'],
      order: [['weight_kg', 'DESC']],
      raw: true,
    }).catch(() => []),
  ]);

  let totalWorkouts = 0;
  let totalVolume = 0;
  let totalDuration = 0;
  let totalCalories = 0;
  const activeDaySet = new Set();
  const exerciseProgression = new Map(); // normName -> { name, firstW, bestW, sessions }

  for (const rawLog of logs || []) {
    const log = rawLog?.get ? rawLog.get({ plain: true }) : rawLog;
    const dKey = trainingDateKey(log.workout_date, formatter);
    if (!dKey || !dKey.startsWith(targetMonthKey)) continue;

    totalWorkouts += 1;
    activeDaySet.add(dKey);
    totalDuration += Number(log.duration_seconds) || 0;
    totalCalories += Number(log.calories_burned) || 0;

    const details = Array.isArray(log.WorkoutLogDetails) ? log.WorkoutLogDetails : [];
    for (const d of details) {
      const sets = Array.isArray(d.WorkoutLogSets) ? d.WorkoutLogSets : [];
      if (sets.length > 0) {
        let vol = 0;
        for (const s of sets) {
          if (s?.is_warmup === true || s?.is_warmup === 1 || s?.is_warmup === 'true') continue;
          vol += (parseFloat(s.weight_kg) || 0) * (parseInt(s.reps, 10) || 0);
        }
        totalVolume += vol;
      } else {
        totalVolume += parseFloat(d.total_volume) || 0;
      }

      const name = String(d.exercise_name || '').trim();
      const maxW = computeBestWorkingWeight(sets) || parseFloat(d.best_set_weight) || 0;
      if (name && maxW > 0) {
        const norm = name.toLowerCase();
        const prev = exerciseProgression.get(norm);
        if (!prev) {
          exerciseProgression.set(norm, { name, firstW: maxW, bestW: maxW, sessions: 1 });
        } else {
          prev.bestW = Math.max(prev.bestW, maxW);
          prev.sessions += 1;
        }
      }
    }
  }

  // Mejor progreso del mes (ejercicio con mayor subida en kg entre primera y mejor sesión del mes)
  let topImproved = null;
  for (const item of exerciseProgression.values()) {
    const delta = Math.round((item.bestW - item.firstW) * 10) / 10;
    if (item.sessions >= 2 && delta > 0) {
      if (!topImproved || delta > topImproved.deltaKg) {
        topImproved = {
          exerciseName: item.name,
          startWeight: Math.round(item.firstW * 10) / 10,
          endWeight: Math.round(item.bestW * 10) / 10,
          deltaKg: delta,
          deltaLabel: `+${formatWeight(delta)} kg`,
        };
      }
    }
  }

  // Mejor PR del mes
  const filteredPrs = (monthPrs || []).filter((pr) => {
    const dKey = trainingDateKey(pr.date, formatter);
    return dKey && dKey.startsWith(targetMonthKey) && Number(pr.weight_kg) > 0;
  });
  const topPrRow = filteredPrs[0] || null;
  const bestPr = topPrRow
    ? {
        exerciseName: topPrRow.exercise_name,
        weightKg: Math.round(Number(topPrRow.weight_kg) * 10) / 10,
        weightLabel: `${formatWeight(topPrRow.weight_kg)} kg`,
        date: topPrRow.date,
      }
    : null;

  const activeDays = activeDaySet.size;
  const consistencyPct = Math.min(100, Math.round((activeDays / Math.max(1, elapsedDays)) * 100));

  return {
    monthKey: targetMonthKey,
    monthLabel: bounds.label,
    totalWorkouts,
    activeDays,
    daysInPeriod: elapsedDays,
    consistencyPct,
    totalVolume: Math.round(totalVolume),
    totalDuration: Math.round(totalDuration),
    totalCalories: Math.round(totalCalories),
    prCount: filteredPrs.length,
    bestPr,
    topImproved,
    availableMonths: availableMonths.map((key) => ({
      key,
      label: getMonthBounds(key).label,
    })),
    streak: Number(user.streak) || 0,
    level: Number(user.level) || 1,
  };
};
