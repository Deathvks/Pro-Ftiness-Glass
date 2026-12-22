/* backend/services/activationService.js */
import { Op } from 'sequelize';
import models from '../models/index.js';
import { addXp, getStreakProtectionState } from './gamificationService.js';
import { getPassiveValueState } from './passiveValueService.js';
import { describeSmartRoutineReason, pickSmartRoutine } from '../utils/smartRoutine.js';
import { trainingDateFormatter, trainingDateKey } from '../utils/weeklyTraining.js';

const {
  User,
  Routine,
  RoutineAssignment,
  WorkoutLog,
  NutritionLog,
  WaterLog,
  XpLog,
  sequelize,
} = models;

export const ACTIVATION_BONUS_XP = 200;
export const ACTIVATION_BONUS_REASON = 'Checklist Primeros 7 Días';
const STARTER_SESSION_TARGET = 2;

const getLocalDayContext = (timezone) => {
  const tz = timezone || 'Europe/Madrid';
  const formatter = trainingDateFormatter(tz);
  const now = new Date();
  const todayKey = trainingDateKey(now, formatter) || now.toISOString().slice(0, 10);
  const dayOfWeek = new Date(`${todayKey}T12:00:00`).getDay();
  return { tz, formatter, todayKey, dayOfWeek };
};

export const getActivationState = async (userId) => {
  const now = new Date();
  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [
    user,
    userRoutines,
    assignedRows,
    recentWorkouts,
    totalWorkouts,
    recent7dWorkouts,
    nutritionCount,
    waterCount,
    claimedLog,
  ] = await Promise.all([
    User.findByPk(userId, {
      attributes: [
        'id',
        'created_at',
        'timezone',
        'goal',
        'activity_level',
        'trainer_id',
        'streak',
        'last_activity_date',
        'daily_gamification_state',
      ],
      raw: true,
    }),
    Routine.findAll({
      where: { user_id: userId, is_trainer_template: false },
      attributes: ['id', 'name', 'description'],
      order: [['id', 'ASC']],
      raw: true,
    }),
    RoutineAssignment
      ? RoutineAssignment.findAll({
          where: { client_id: userId },
          include: [{
            model: Routine,
            attributes: ['id', 'name', 'description'],
            required: true,
          }],
        }).catch(() => [])
      : Promise.resolve([]),
    WorkoutLog.findAll({
      where: { user_id: userId, workout_date: { [Op.gte]: sixtyDaysAgo } },
      attributes: ['id', 'routine_id', 'routine_name', 'workout_date'],
      order: [['workout_date', 'DESC']],
      raw: true,
    }),
    WorkoutLog.count({ where: { user_id: userId } }),
    WorkoutLog.count({ where: { user_id: userId, workout_date: { [Op.gte]: sevenDaysAgo } } }),
    NutritionLog.count({ where: { user_id: userId } }),
    WaterLog.count({ where: { user_id: userId, quantity_ml: { [Op.gt]: 0 } } }),
    XpLog.findOne({
      where: { user_id: userId, reason: ACTIVATION_BONUS_REASON },
      attributes: ['id', 'created_at'],
      raw: true,
    }),
  ]);

  if (!user) return null;

  const { tz, formatter, todayKey, dayOfWeek } = getLocalDayContext(user.timezone);

  const assignedList = (assignedRows || [])
    .map((row) => row?.Routine?.get ? row.Routine.get({ plain: true }) : row?.Routine)
    .filter((r) => r && r.id && r.name);

  const usingAssigned = assignedList.length > 0;
  const candidateRoutines = usingAssigned ? assignedList : (userRoutines || []);

  // Comprobar qué rutinas ya se completaron hoy en la zona horaria local
  const completedTodayIds = new Set();
  for (const w of recentWorkouts || []) {
    const wKey = trainingDateKey(w.workout_date, formatter);
    if (wKey === todayKey && w.routine_id) {
      completedTodayIds.add(String(w.routine_id));
    }
  }

  // Priorizar rutinas aún no completadas hoy si hay más de una; si todas están hechas, mostrar la recomendada como completada
  const remainingRoutines = candidateRoutines.filter((r) => !completedTodayIds.has(String(r.id)));
  const poolForPick = remainingRoutines.length > 0 ? remainingRoutines : candidateRoutines;

  const { routine: pickedRoutine, reason } = pickSmartRoutine(
    poolForPick,
    recentWorkouts,
    [],
    dayOfWeek,
    tz
  );

  const todayRoutine = pickedRoutine
    ? {
        id: pickedRoutine.id,
        name: pickedRoutine.name,
        description: pickedRoutine.description || null,
        reason,
        reasonLabel: describeSmartRoutineReason(reason, dayOfWeek),
        completedToday: completedTodayIds.has(String(pickedRoutine.id)),
        isTrainerAssigned: usingAssigned,
      }
    : null;

  const createdAtMs = user.created_at ? new Date(user.created_at).getTime() : now.getTime();
  const accountAgeDays = Math.max(0, Math.floor((now.getTime() - createdAtMs) / (24 * 60 * 60 * 1000)));
  const daysLeft = Math.max(0, 7 - accountAgeDays);

  const routineCount = candidateRoutines.length;
  const hasNutritionOrWater = nutritionCount > 0 || waterCount > 0;
  const hasWeeklyGoal = Boolean(user.goal || user.activity_level);
  const starterCurrent = Math.min(STARTER_SESSION_TARGET, Math.max(recent7dWorkouts, Math.min(totalWorkouts, STARTER_SESSION_TARGET)));
  const starterDone = totalWorkouts >= STARTER_SESSION_TARGET;

  const items = [
    {
      id: 'routine',
      title: 'Elige o crea tu rutina',
      done: routineCount >= 1,
      action: 'routines',
    },
    {
      id: 'first_workout',
      title: 'Registra tu 1er entreno',
      done: totalWorkouts >= 1,
      action: pickedRoutine ? 'start_routine' : 'routines',
    },
    {
      id: 'nutrition_or_water',
      title: 'Registra 1 comida o agua',
      done: hasNutritionOrWater,
      action: 'nutrition',
    },
    {
      id: 'weekly_goal',
      title: 'Fija tu objetivo semanal',
      done: hasWeeklyGoal,
      action: 'profile',
    },
    {
      id: 'starter_challenge',
      title: `Mini-reto: ${STARTER_SESSION_TARGET} sesiones`,
      progress: starterCurrent,
      target: STARTER_SESSION_TARGET,
      done: starterDone,
      action: pickedRoutine ? 'start_routine' : 'routines',
    },
  ];

  const completedCount = items.filter((item) => item.done).length;
  const totalCount = items.length;
  const allCompleted = completedCount === totalCount;
  const bonusClaimed = Boolean(claimedLog);

  // Mostrar checklist mientras la cuenta sea nueva (<= 14 días), no haya llegado a 2 entrenos
  // o haya completado todo y aún tenga el bonus pendiente de reclamar.
  const visible = !bonusClaimed && (accountAgeDays <= 14 || totalWorkouts < STARTER_SESSION_TARGET || allCompleted);

  const [passiveValue, streakProtection] = await Promise.all([
    getPassiveValueState(userId, pickedRoutine?.id || null).catch(() => ({
      nextPrTargets: [],
      muscleRecovery: {
        hasData: false,
        summaryLine: 'Registra tu primera sesión para ver qué grupos están recuperados.',
        groups: [],
      },
    })),
    getStreakProtectionState(user).catch(() => null),
  ]);

  return {
    todayRoutine,
    activation: {
      visible,
      accountAgeDays,
      daysLeft,
      completedCount,
      totalCount,
      allCompleted,
      bonusXp: ACTIVATION_BONUS_XP,
      bonusClaimed,
      canClaim: allCompleted && !bonusClaimed,
      starterChallenge: {
        current: starterCurrent,
        target: STARTER_SESSION_TARGET,
        completed: starterDone,
        daysLeft,
      },
      items,
    },
    nextPrTargets: passiveValue.nextPrTargets,
    muscleRecovery: passiveValue.muscleRecovery,
    streakProtection,
  };
};

export const claimActivationBonus = async (userId) => {
  const preCheck = await getActivationState(userId);
  if (!preCheck) {
    return { status: 404, error: 'Usuario no encontrado' };
  }
  if (preCheck.activation.bonusClaimed) {
    return { status: 409, error: 'Ya has reclamado la recompensa de arranque', alreadyClaimed: true };
  }
  if (!preCheck.activation.allCompleted) {
    return { status: 400, error: 'Completa todos los pasos del checklist antes de reclamar el bonus.' };
  }

  return sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!user) {
      return { status: 404, error: 'Usuario no encontrado' };
    }

    const existing = await XpLog.findOne({
      where: { user_id: userId, reason: ACTIVATION_BONUS_REASON },
      transaction,
      attributes: ['id'],
    });
    if (existing) {
      return { status: 409, error: 'Ya has reclamado la recompensa de arranque', alreadyClaimed: true };
    }

    const xpResult = await addXp(userId, ACTIVATION_BONUS_XP, ACTIVATION_BONUS_REASON, {
      transaction,
      userInstance: user,
    });

    return {
      status: 200,
      claimed: true,
      xpAdded: xpResult.xpAdded,
      xp: xpResult.xp,
      level: xpResult.level,
      leveledUp: xpResult.leveledUp,
    };
  });
};
