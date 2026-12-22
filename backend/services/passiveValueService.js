/* backend/services/passiveValueService.js */
import { Op } from 'sequelize';
import models from '../models/index.js';

const {
  WorkoutLog,
  WorkoutLogDetail,
  WorkoutLogSet,
  RoutineExercise,
  ExerciseList,
} = models;

const formatWeight = (val) => {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return null;
  const rounded = Math.round(num * 10) / 10;
  return Number.isInteger(rounded)
    ? String(rounded)
    : String(rounded).replace('.', ',');
};

const normalizeText = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const MUSCLE_GROUPS = [
  { key: 'chest', label: 'Pecho', recoveryHours: 60 },
  { key: 'back', label: 'Espalda', recoveryHours: 60 },
  { key: 'legs', label: 'Pierna', recoveryHours: 72 },
  { key: 'shoulders', label: 'Hombro', recoveryHours: 48 },
  { key: 'arms', label: 'Brazos', recoveryHours: 48 },
  { key: 'core', label: 'Core', recoveryHours: 36 },
];

const mapMuscleTokenToBuckets = (rawMuscle) => {
  const normalized = normalizeText(rawMuscle);
  if (!normalized) return [];
  const buckets = new Set();

  if (/(chest|pector|pecho|serrato|serratus)/.test(normalized)) buckets.add('chest');
  if (/(back|espalda|lat|dorsal|trap|lumbar|romboid|rhomboid)/.test(normalized)) buckets.add('back');
  if (/(leg|pierna|quad|cuadricep|hamstring|isquio|femoral|glute|gluteo|calf|calves|gemelo|soleo|aductor|adductor|abductor|hip)/.test(normalized)) {
    buckets.add('legs');
  }
  if (/(shoulder|hombro|deltoid|deltoide)/.test(normalized)) buckets.add('shoulders');
  if (/(bicep|tricep|arm|brazo|forearm|antebrazo|braquial|brachial)/.test(normalized)) buckets.add('arms');
  if (/(ab|abdominal|oblicu|oblique|core)/.test(normalized)) buckets.add('core');

  return [...buckets];
};

const inferBucketsFromExerciseName = (name) => {
  const n = normalizeText(name);
  if (!n) return [];
  const buckets = new Set();

  if (/(press banca|bench press|apertura|fly|pec deck|cruces|push ?up|flexion|fondos|dips|pecho|chest)/.test(n)) {
    buckets.add('chest');
  }
  if (/(dominada|pull ?up|chin ?up|jalon|lat pull|remo|row|peso muerto|deadlift|hiperextension|pullover|espalda)/.test(n)) {
    buckets.add('back');
  }
  if (/(sentadilla|squat|prensa|leg press|zancada|lunge|bulgara|bulgarian|extension de cuadricep|leg extension|curl femoral|leg curl|hip thrust|glute|gemelo|calf|peso muerto rumano|rdl|abductor|aductor)/.test(n)) {
    buckets.add('legs');
  }
  if (/(press militar|overhead|shoulder press|elevacion lateral|lateral raise|elevacion frontal|face pull|pajaro|rear delt|hombro|arnold|encogimiento|shrug)/.test(n)) {
    buckets.add('shoulders');
  }
  if (/(curl|bicep|tricep|frances|skull|cuerda|pushdown|patada|hammer|martillo|antebrazo|forearm|wrist)/.test(n)) {
    buckets.add('arms');
  }
  if (/(plancha|plank|crunch|abdominal|ab wheel|rueda abdominal|elevacion de piernas|leg raise|russian twist|oblicu|dead bug|pallof)/.test(n)) {
    buckets.add('core');
  }

  return [...buckets];
};

const computeNextTarget = ({ exerciseName, weight, reps, fromTodayRoutine }) => {
  const w = Number(weight) || 0;
  const r = Math.max(1, parseInt(reps, 10) || 1);

  if (w > 0) {
    const cleanW = formatWeight(w);
    if (r >= 12) {
      const nextWeight = Math.round((w + 2.5) * 10) / 10;
      const nextReps = Math.max(8, r - 2);
      return {
        exerciseName,
        lastDisplay: `${cleanW} kg × ${r}`,
        targetDisplay: `${formatWeight(nextWeight)} kg × ${nextReps}`,
        deltaLabel: '+2,5 kg',
        suggestionText: `Sube a ${formatWeight(nextWeight)} kg buscando ${nextReps} reps`,
        fromTodayRoutine,
      };
    }

    const nextReps = r + 1;
    return {
      exerciseName,
      lastDisplay: `${cleanW} kg × ${r}`,
      targetDisplay: `${cleanW} kg × ${nextReps}`,
      deltaLabel: '+1 rep',
      suggestionText: `Mantén ${cleanW} kg e intenta ${nextReps} reps`,
      fromTodayRoutine,
    };
  }

  const nextReps = r + 1;
  return {
    exerciseName,
    lastDisplay: `${r} reps`,
    targetDisplay: `${nextReps} reps`,
    deltaLabel: '+1 rep',
    suggestionText: `Supera tus ${r} reps llegando a ${nextReps}`,
    fromTodayRoutine,
  };
};

const pickBestSet = (sets = []) => {
  const validNonWarmup = sets.filter(
    (s) =>
      !(s?.is_warmup === true || s?.is_warmup === 1 || s?.is_warmup === 'true') &&
      (parseInt(s?.reps, 10) || 0) > 0
  );
  const effective =
    validNonWarmup.length > 0
      ? validNonWarmup
      : sets.filter((s) => (parseInt(s?.reps, 10) || 0) > 0);

  if (!effective.length) return null;

  let best = null;
  let bestScore = -1;
  for (const s of effective) {
    const w = parseFloat(s.weight_kg) || 0;
    const r = parseInt(s.reps, 10) || 0;
    // Epley simplificado para elegir la serie más representativa
    const score = w > 0 ? w * (1 + Math.min(r, 20) / 30) : r;
    if (score > bestScore) {
      bestScore = score;
      best = { weight: w, reps: r };
    }
  }
  return best;
};

const buildRecoverySummaryLine = (groups, hasData) => {
  if (!hasData) {
    return 'Registra tu primera sesión para ver qué grupos están recuperados.';
  }

  const ready = groups.filter((g) => g.status === 'ready');
  const recoveringOrFatigued = groups
    .filter((g) => g.status !== 'ready')
    .sort((a, b) => a.recoveryPct - b.recoveryPct);

  if (recoveringOrFatigued.length === 0) {
    return 'Todos tus grupos musculares están recuperados y listos.';
  }

  const joinNames = (list) => {
    const names = list.map((g) => g.label);
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} y ${names[1]}`;
    return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
  };

  const parts = [];
  if (ready.length > 0) {
    const topReady = ready.slice(0, 2);
    parts.push(
      `${joinNames(topReady)} ${topReady.length === 1 ? 'listo' : 'listos'}`
    );
  }

  const mostFatigued = recoveringOrFatigued[0];
  if (mostFatigued) {
    parts.push(`${mostFatigued.label} al ${mostFatigued.recoveryPct} %`);
  }

  return parts.join(' · ');
};

export const getPassiveValueState = async (userId, todayRoutineId = null) => {
  const now = Date.now();
  const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

  const [recentLogs, routineExercises] = await Promise.all([
    WorkoutLog.findAll({
      where: {
        user_id: userId,
        workout_date: { [Op.gte]: sixtyDaysAgo },
      },
      attributes: ['id', 'routine_id', 'workout_date'],
      include: [
        {
          model: WorkoutLogDetail,
          as: 'WorkoutLogDetails',
          attributes: ['id', 'exercise_name', 'best_set_weight'],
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
      order: [['workout_date', 'DESC']],
      limit: 25,
    }).catch(() => []),
    todayRoutineId
      ? RoutineExercise.findAll({
          where: { routine_id: todayRoutineId },
          attributes: ['name', 'muscle_group', 'exercise_order'],
          order: [['exercise_order', 'ASC']],
          raw: true,
        }).catch(() => [])
      : Promise.resolve([]),
  ]);

  // 1) Calcular mejores / últimos registros por ejercicio para "Tu próximo objetivo de PR"
  const exerciseHistory = new Map(); // normalizedName -> { name, weight, reps, dateMs }
  const recent7dDetails = [];

  for (const rawLog of recentLogs || []) {
    const log = rawLog?.get ? rawLog.get({ plain: true }) : rawLog;
    const logMs = new Date(log.workout_date).getTime();
    if (Number.isNaN(logMs)) continue;

    const details = Array.isArray(log.WorkoutLogDetails) ? log.WorkoutLogDetails : [];
    for (const detail of details) {
      const name = String(detail?.exercise_name || '').trim();
      if (!name) continue;
      const norm = normalizeText(name);
      const sets = Array.isArray(detail?.WorkoutLogSets) ? detail.WorkoutLogSets : [];
      const bestSet = pickBestSet(sets);

      if (bestSet && !exerciseHistory.has(norm)) {
        exerciseHistory.set(norm, {
          name,
          weight: bestSet.weight,
          reps: bestSet.reps,
          dateMs: logMs,
        });
      }

      if (logMs >= sevenDaysAgo.getTime()) {
        const workingSetCount = sets.filter(
          (s) => !(s?.is_warmup === true || s?.is_warmup === 1 || s?.is_warmup === 'true')
        ).length;
        recent7dDetails.push({
          name,
          norm,
          logMs,
          workingSetCount: Math.max(1, workingSetCount || sets.length || 3),
        });
      }
    }
  }

  // Seleccionar hasta 3 próximos retos: priorizar los de la rutina de hoy
  const targets = [];
  const addedNorms = new Set();

  for (const re of routineExercises || []) {
    if (targets.length >= 3) break;
    const norm = normalizeText(re.name);
    if (!norm || addedNorms.has(norm)) continue;
    const hist = exerciseHistory.get(norm);
    if (!hist) continue;
    addedNorms.add(norm);
    targets.push(
      computeNextTarget({
        exerciseName: hist.name,
        weight: hist.weight,
        reps: hist.reps,
        fromTodayRoutine: true,
      })
    );
  }

  if (targets.length < 3) {
    const fallbackEntries = [...exerciseHistory.entries()]
      .filter(([norm]) => !addedNorms.has(norm))
      .sort((a, b) => {
        // Priorizar ejercicios con carga y recientes
        const scoreA = (a[1].weight > 0 ? 1e13 : 0) + a[1].dateMs;
        const scoreB = (b[1].weight > 0 ? 1e13 : 0) + b[1].dateMs;
        return scoreB - scoreA;
      });

    for (const [norm, hist] of fallbackEntries) {
      if (targets.length >= 3) break;
      addedNorms.add(norm);
      targets.push(
        computeNextTarget({
          exerciseName: hist.name,
          weight: hist.weight,
          reps: hist.reps,
          fromTodayRoutine: false,
        })
      );
    }
  }

  // 2) Calcular recuperación muscular de los últimos 7 días
  const uniqueNames = [...new Set(recent7dDetails.map((d) => d.name))];
  const muscleLookup = new Map(); // normalizedName -> muscle_group string

  if (uniqueNames.length > 0) {
    const catalogRows = await ExerciseList.findAll({
      where: { name: { [Op.in]: uniqueNames } },
      attributes: ['name', 'muscle_group'],
      raw: true,
    }).catch(() => []);

    for (const row of catalogRows) {
      muscleLookup.set(normalizeText(row.name), row.muscle_group || '');
    }
  }

  const fatigueByKey = new Map(MUSCLE_GROUPS.map((g) => [g.key, 0]));
  const lastHitMsByKey = new Map();
  let hasMuscleData = false;

  for (const entry of recent7dDetails) {
    const dbMuscle = muscleLookup.get(entry.norm);
    const rawBuckets = mapMuscleTokenToBuckets(dbMuscle);
    const buckets =
      rawBuckets.length > 0 ? rawBuckets : inferBucketsFromExerciseName(entry.name);

    if (buckets.length === 0) continue;
    hasMuscleData = true;

    const hoursAgo = Math.max(0, (now - entry.logMs) / (60 * 60 * 1000));
    const stimulusFactor = Math.min(1, Math.max(0.45, entry.workingSetCount / 5));

    for (const key of buckets) {
      const cfg = MUSCLE_GROUPS.find((g) => g.key === key);
      if (!cfg) continue;
      if (hoursAgo >= cfg.recoveryHours) continue;

      const decay = 1 - hoursAgo / cfg.recoveryHours;
      const addedFatigue = decay * stimulusFactor * 68;
      fatigueByKey.set(key, Math.min(92, (fatigueByKey.get(key) || 0) + addedFatigue));

      const prevMs = lastHitMsByKey.get(key) || 0;
      if (entry.logMs > prevMs) lastHitMsByKey.set(key, entry.logMs);
    }
  }

  const groups = MUSCLE_GROUPS.map((cfg) => {
    const fatigue = fatigueByKey.get(cfg.key) || 0;
    const recoveryPct = Math.max(10, Math.min(100, Math.round(100 - fatigue)));
    const status =
      recoveryPct >= 90 ? 'ready' : recoveryPct >= 60 ? 'recovering' : 'fatigued';
    const lastMs = lastHitMsByKey.get(cfg.key) || null;
    const hoursAgo = lastMs ? Math.round((now - lastMs) / (60 * 60 * 1000)) : null;

    return {
      key: cfg.key,
      label: cfg.label,
      recoveryPct,
      status,
      hoursAgo,
    };
  });

  return {
    nextPrTargets: targets,
    muscleRecovery: {
      hasData: hasMuscleData,
      summaryLine: buildRecoverySummaryLine(groups, hasMuscleData),
      groups,
    },
  };
};
