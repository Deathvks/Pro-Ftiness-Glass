/* backend/scripts/cleanupWorkoutDuplicatesAndAnomalies.js */
/**
 * Audita y limpia en base de datos:
 *  1) Entrenamientos duplicados exactos (mismo usuario, rutina, fecha ±60s, duración ±5s y mismos ejercicios).
 *     Conserva siempre el registro más antiguo (menor id) y borra las copias extra.
 *  2) Valores anómalos de estimated_1rm (p. ej. 15 kg x 1010 reps = 520 kg).
 *     Recalcula estimated_1rm usando solo series válidas (1 <= reps <= 30, peso <= 2000, no calentamiento).
 *  3) Lista series con reps > 300 o weight_kg > 2000 para revisión manual (no adivina datos).
 *
 * Uso:
 *   node scripts/cleanupWorkoutDuplicatesAndAnomalies.js           # Solo auditoría (--dry-run)
 *   node scripts/cleanupWorkoutDuplicatesAndAnomalies.js --apply   # Aplica los cambios en transacción
 */
import 'dotenv/config';
import db from '../models/index.js';
import {
  MAX_REPS_PER_SET,
  MAX_WEIGHT_KG,
  DUPLICATE_DATE_WINDOW_MS,
  DUPLICATE_DURATION_WINDOW_SEC,
  calculate1RM,
  selectBestSetFor1RM,
  normalizeExerciseNamesSignature,
} from '../utils/workoutValidation.js';

const { WorkoutLog, WorkoutLogDetail, WorkoutLogSet, sequelize } = db;
const APPLY = process.argv.includes('--apply');

const formatLogSummary = (log) => {
  const dt = log.workout_date ? new Date(log.workout_date).toISOString() : 'N/A';
  return `id=${log.id} user=${log.user_id} routine="${log.routine_name}" date=${dt} dur=${log.duration_seconds}s details=${(log.WorkoutLogDetails || []).length}`;
};

async function run() {
  console.log(`=== Limpieza de entrenamientos (${APPLY ? 'APPLY' : 'DRY-RUN'}) ===`);

  const allLogs = await WorkoutLog.findAll({
    include: [
      {
        model: WorkoutLogDetail,
        as: 'WorkoutLogDetails',
        required: false,
        include: [
          {
            model: WorkoutLogSet,
            as: 'WorkoutLogSets',
            required: false,
          },
        ],
      },
    ],
    order: [['user_id', 'ASC'], ['workout_date', 'ASC'], ['id', 'ASC']],
  });

  console.log(`Total de workout_logs analizados: ${allLogs.length}`);

  // 1) Agrupar duplicados reales por usuario
  const keptByUser = new Map();
  const duplicateLogsToDelete = [];
  const duplicateGroups = new Map();

  for (const log of allLogs) {
    const uid = log.user_id;
    const logTime = new Date(log.workout_date).getTime();
    const logDur = Number(log.duration_seconds) || 0;
    const logRoutine = String(log.routine_name || '').trim().toLowerCase();
    const details = Array.isArray(log.WorkoutLogDetails) ? log.WorkoutLogDetails : [];
    const exSignature = normalizeExerciseNamesSignature(details.map((d) => d.exercise_name));

    if (!keptByUser.has(uid)) keptByUser.set(uid, []);
    const candidates = keptByUser.get(uid);

    const matchedKeeper = candidates.find((k) => {
      if (k.routine !== logRoutine) return false;
      if (Math.abs(k.time - logTime) > DUPLICATE_DATE_WINDOW_MS) return false;
      if (Math.abs(k.dur - logDur) > DUPLICATE_DURATION_WINDOW_SEC) return false;
      if (k.detailCount !== details.length) return false;
      if (k.exSignature !== exSignature) return false;
      return true;
    });

    if (matchedKeeper) {
      duplicateLogsToDelete.push(log);
      if (!duplicateGroups.has(matchedKeeper.log.id)) {
        duplicateGroups.set(matchedKeeper.log.id, { keeper: matchedKeeper.log, dupes: [] });
      }
      duplicateGroups.get(matchedKeeper.log.id).dupes.push(log);
    } else {
      candidates.push({ log, routine: logRoutine, time: logTime, dur: logDur, detailCount: details.length, exSignature });
    }
  }

  console.log(`\nGrupos de entrenamientos duplicados encontrados: ${duplicateGroups.size}`);
  console.log(`Registros duplicados a eliminar: ${duplicateLogsToDelete.length}`);
  for (const { keeper, dupes } of duplicateGroups.values()) {
    console.log(`  CONSERVAR: ${formatLogSummary(keeper)}`);
    for (const d of dupes) {
      console.log(`    ELIMINAR: ${formatLogSummary(d)}`);
    }
  }

  // 2) Auditar estimated_1rm anómalos y series fuera de rango (solo sobre logs que se conservan)
  const duplicateIdSet = new Set(duplicateLogsToDelete.map((l) => l.id));
  const detailUpdates = [];
  const anomalousSets = [];

  for (const log of allLogs) {
    if (duplicateIdSet.has(log.id)) continue;
    for (const detail of log.WorkoutLogDetails || []) {
      const sets = Array.isArray(detail.WorkoutLogSets) ? detail.WorkoutLogSets : [];
      for (const s of sets) {
        const reps = parseInt(s.reps, 10) || 0;
        const weight = parseFloat(s.weight_kg) || 0;
        if (reps > MAX_REPS_PER_SET || weight > MAX_WEIGHT_KG || reps < 0 || weight < 0) {
          anomalousSets.push({
            setId: s.id,
            detailId: detail.id,
            workoutId: log.id,
            userId: log.user_id,
            exercise: detail.exercise_name,
            weight,
            reps,
          });
        }
      }

      const current1RM = detail.estimated_1rm != null ? Number(detail.estimated_1rm) : null;
      const bestWeight = detail.best_set_weight != null ? Number(detail.best_set_weight) : 0;
      const bestSetFor1RM = selectBestSetFor1RM(sets);
      const recomputed1RM = bestSetFor1RM ? calculate1RM(bestSetFor1RM.weight_kg, bestSetFor1RM.reps) : 0;
      const expected1RM = recomputed1RM > 0 ? recomputed1RM : null;

      const isInflated = current1RM != null && bestWeight > 0 && current1RM > bestWeight * 2;
      if (isInflated && current1RM !== expected1RM) {
        detailUpdates.push({
          detailId: detail.id,
          workoutId: log.id,
          userId: log.user_id,
          exercise: detail.exercise_name,
          old1RM: current1RM,
          new1RM: expected1RM,
        });
      }
    }
  }

  console.log(`\nValores estimated_1rm inflados a corregir: ${detailUpdates.length}`);
  for (const u of detailUpdates) {
    console.log(`  detail=${u.detailId} workout=${u.workoutId} user=${u.userId} "${u.exercise}": ${u.old1RM} kg -> ${u.new1RM ?? 'NULL'}`);
  }

  console.log(`\nSeries fuera de rango (reps>${MAX_REPS_PER_SET} o kg>${MAX_WEIGHT_KG}) para revisión manual: ${anomalousSets.length}`);
  for (const s of anomalousSets) {
    console.log(`  set=${s.setId} detail=${s.detailId} workout=${s.workoutId} user=${s.userId} "${s.exercise}": ${s.weight} kg x ${s.reps} reps`);
  }

  if (!APPLY) {
    console.log('\nModo DRY-RUN: no se modificó la base de datos. Ejecuta con --apply para limpiar.');
    await sequelize.close();
    return;
  }

  if (duplicateLogsToDelete.length === 0 && detailUpdates.length === 0) {
    console.log('\nNada que limpiar.');
    await sequelize.close();
    return;
  }

  const t = await sequelize.transaction();
  try {
    if (duplicateLogsToDelete.length > 0) {
      const dupeLogIds = duplicateLogsToDelete.map((l) => l.id);
      const dupeDetails = await WorkoutLogDetail.findAll({
        where: { workout_log_id: dupeLogIds },
        attributes: ['id'],
        transaction: t,
      });
      const dupeDetailIds = dupeDetails.map((d) => d.id);

      if (dupeDetailIds.length > 0) {
        await WorkoutLogSet.destroy({ where: { log_detail_id: dupeDetailIds }, transaction: t });
        await WorkoutLogDetail.destroy({ where: { id: dupeDetailIds }, transaction: t });
      }
      await WorkoutLog.destroy({ where: { id: dupeLogIds }, transaction: t });
    }

    for (const u of detailUpdates) {
      await WorkoutLogDetail.update(
        { estimated_1rm: u.new1RM },
        { where: { id: u.detailId }, transaction: t }
      );
    }

    await t.commit();
    console.log(`\nLimpieza completada: ${duplicateLogsToDelete.length} entrenamientos duplicados eliminados y ${detailUpdates.length} valores estimated_1rm corregidos.`);
  } catch (err) {
    await t.rollback();
    console.error('Error durante la limpieza (rollback aplicado):', err);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

run().catch((err) => {
  console.error('Error fatal:', err);
  process.exit(1);
});
