/* backend/services/starterPlanService.js */
import models from '../models/index.js';
import {
  STARTER_PLAN_VERSION,
  LEGACY_STARTER_NAMES,
  getStarterPlan,
  inferStarterGoalFromRoutineNames,
} from '../utils/starterPlans.js';

const { sequelize, Routine, RoutineExercise, ExerciseList, User } = models;

const parseState = (raw) => {
  if (!raw) return {};
  if (typeof raw === 'object') return { ...raw };
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const loadCatalogMap = async (plans, transaction) => {
  const ids = new Set();
  for (const r of plans) {
    for (const ex of r.exercises) ids.add(ex.exercise_list_id);
  }
  const rows = await ExerciseList.findAll({
    where: { id: [...ids] },
    transaction,
  });
  return new Map(rows.map((row) => [Number(row.id), row]));
};

const buildRoutineExercisesPayload = (templateExercises, catalogMap, routineId) => {
  const out = [];
  templateExercises.forEach((ex, idx) => {
    const catalog = catalogMap.get(Number(ex.exercise_list_id));
    if (!catalog) return;
    out.push({
      routine_id: routineId,
      exercise_list_id: catalog.id,
      name: String(catalog.name || '').substring(0, 255),
      muscle_group: String(catalog.muscle_group || 'Varios').substring(0, 100),
      sets: ex.sets,
      reps: ex.reps,
      rest_seconds: ex.rest_seconds,
      image_url_start: catalog.image_url_start || null,
      video_url: catalog.video_url || null,
      exercise_order: idx,
      reminder: ex.reminder ? String(ex.reminder).substring(0, 500) : null,
      superset_group_id: null,
    });
  });
  return out;
};

/**
 * Crea las 3 rutinas curadas del Plan Inicial para un usuario nuevo (idempotente por nombre).
 */
export const generateStarterRoutinesForUser = async (userId, rawGoal) => {
  const { goal, routines: templates } = getStarterPlan(rawGoal);
  const t = await sequelize.transaction();
  try {
    const catalogMap = await loadCatalogMap(templates, t);
    const created = [];

    for (const tpl of templates) {
      const existing = await Routine.findOne({
        where: { user_id: userId, name: tpl.name },
        transaction: t,
      });
      if (existing) {
        created.push(existing);
        continue;
      }

      const routine = await Routine.create(
        {
          user_id: userId,
          name: tpl.name,
          description: tpl.description,
          folder: 'Plan Inicial',
          is_public: false,
          visibility: 'private',
          downloads_count: 0,
          is_trainer_template: false,
        },
        { transaction: t }
      );

      const exPayload = buildRoutineExercisesPayload(tpl.exercises, catalogMap, routine.id);
      if (exPayload.length > 0) {
        await RoutineExercise.bulkCreate(exPayload, { transaction: t });
      }
      created.push(routine);
    }

    await t.commit();
    return { goal, count: created.length, routineIds: created.map((r) => r.id) };
  } catch (err) {
    await t.rollback();
    throw err;
  }
};

/**
 * Detecta y actualiza de forma NO destructiva las rutinas antiguas sin vincular del "Plan Inicial"
 * preservando cada routine.id para no romper historial ni avisos.
 */
export const upgradeLegacyStarterRoutinesForUser = async (userId, { dryRun = false } = {}) => {
  const user = await User.findByPk(userId, {
    attributes: ['id', 'username', 'goal', 'daily_gamification_state'],
  });
  if (!user) return { upgraded: false, reason: 'user_not_found' };

  const starterRoutines = await Routine.findAll({
    where: { user_id: userId, folder: 'Plan Inicial', is_trainer_template: false },
    include: [{ model: RoutineExercise, as: 'RoutineExercises' }],
    order: [['id', 'ASC']],
  });

  if (starterRoutines.length === 0) {
    return { upgraded: false, reason: 'no_starter_routines' };
  }

  // Solo tocamos rutinas cuyo nombre sea exactamente uno de los antiguos Y tengan 0 ejercicios vinculados al catálogo.
  const eligible = starterRoutines.filter((r) => {
    const lowerName = String(r.name || '').trim().toLowerCase();
    if (!LEGACY_STARTER_NAMES.has(lowerName)) return false;
    const exs = r.RoutineExercises || [];
    const linkedCount = exs.filter((e) => e.exercise_list_id != null).length;
    return linkedCount === 0;
  });

  if (eligible.length === 0) {
    return { upgraded: false, reason: 'customized_or_already_upgraded' };
  }

  const inferredGoal = inferStarterGoalFromRoutineNames(
    eligible.map((r) => r.name),
    user.goal
  );
  const { routines: templates } = getStarterPlan(inferredGoal);

  if (dryRun) {
    return {
      upgraded: true,
      dryRun: true,
      userId: user.id,
      username: user.username,
      goal: inferredGoal,
      routineCount: eligible.length,
      from: eligible.map((r) => r.name),
      to: templates.slice(0, eligible.length).map((r) => r.name),
    };
  }

  const t = await sequelize.transaction();
  try {
    const catalogMap = await loadCatalogMap(templates, t);
    const updatedNames = [];

    for (let i = 0; i < eligible.length && i < templates.length; i++) {
      const targetRoutine = eligible[i];
      const tpl = templates[i];

      // Evitar colisión de nombre con otra rutina existente del usuario
      const nameConflict = await Routine.findOne({
        where: { user_id: userId, name: tpl.name },
        transaction: t,
      });
      const finalName = nameConflict && nameConflict.id !== targetRoutine.id
        ? targetRoutine.name
        : tpl.name;

      await targetRoutine.update(
        {
          name: finalName,
          description: tpl.description,
          folder: 'Plan Inicial',
        },
        { transaction: t }
      );

      await RoutineExercise.destroy({
        where: { routine_id: targetRoutine.id },
        transaction: t,
      });

      const exPayload = buildRoutineExercisesPayload(tpl.exercises, catalogMap, targetRoutine.id);
      if (exPayload.length > 0) {
        await RoutineExercise.bulkCreate(exPayload, { transaction: t });
      }
      updatedNames.push(finalName);
    }

    const state = parseState(user.daily_gamification_state);
    state.starter_plan_v2 = {
      version: STARTER_PLAN_VERSION,
      pending: true,
      goal: inferredGoal,
      routine_count: updatedNames.length,
      routine_names: updatedNames,
      upgraded_at: new Date().toISOString(),
      accepted_at: null,
    };
    user.daily_gamification_state = state;
    user.changed('daily_gamification_state', true);
    await user.save({ transaction: t });

    await t.commit();
    return {
      upgraded: true,
      userId: user.id,
      username: user.username,
      goal: inferredGoal,
      routineCount: updatedNames.length,
      routineNames: updatedNames,
    };
  } catch (err) {
    await t.rollback();
    throw err;
  }
};

export const getStarterUpgradeStatus = async (userId) => {
  const user = await User.findByPk(userId, {
    attributes: ['id', 'daily_gamification_state'],
  });
  if (!user) return { pending: false };
  const state = parseState(user.daily_gamification_state);
  const info = state.starter_plan_v2;
  if (!info || !info.pending) {
    return { pending: false };
  }
  return {
    pending: true,
    version: info.version || STARTER_PLAN_VERSION,
    goal: info.goal || 'maintain',
    routineCount: info.routine_count || 3,
    routineNames: Array.isArray(info.routine_names) ? info.routine_names : [],
    upgradedAt: info.upgraded_at || null,
  };
};

export const ackStarterUpgrade = async (userId) => {
  const user = await User.findByPk(userId, {
    attributes: ['id', 'daily_gamification_state'],
  });
  if (!user) return { ok: false };
  const state = parseState(user.daily_gamification_state);
  if (state.starter_plan_v2) {
    state.starter_plan_v2 = {
      ...state.starter_plan_v2,
      pending: false,
      accepted_at: new Date().toISOString(),
    };
    user.daily_gamification_state = state;
    user.changed('daily_gamification_state', true);
    await user.save();
  }
  return { ok: true };
};
