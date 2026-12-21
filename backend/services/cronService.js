/* backend/services/cronService.js */
import cron from 'node-cron';
import { Op } from 'sequelize';
import axios from 'axios';
import db from '../models/index.js';
import { createNotification } from './notificationService.js';
import { cleanOrphanedImages, deleteFile } from './imageService.js';
import { sendBotReminderEmail, sendTrainerTrainingDayEmail, sendWeeklyRecapEmail } from './emailService.js';
import { getUnprotectedWeekdays } from './gamificationService.js';
import { getWeeklyTrainingTarget } from '../utils/weeklyTraining.js';
import { newsAutomationService } from './newsAutomationService.js';
import { runRetentionRescueBatch } from './retentionRescueService.js';
import { recordLeadAssignmentEvent } from './leadRouterService.js';
import { supportContact } from '../config/mailContacts.js';

/**
 * Obtiene la hora y fecha local para una zona horaria dada.
 */
const getLocalTime = (timezone) => {
  try {
    const tz = timezone || 'Europe/Madrid';
    const now = new Date();
    const hour = parseInt(now.toLocaleTimeString('en-US', { timeZone: tz, hour12: false, hour: 'numeric' }), 10);
    const day = parseInt(now.toLocaleDateString('en-US', { timeZone: tz, day: 'numeric' }), 10);
    const date = now.toLocaleDateString('sv-SE', { timeZone: tz }); // Formato YYYY-MM-DD
    const dayOfWeek = new Date(date + 'T12:00:00').getDay(); // 0 = Domingo, 6 = Sábado

    return { hour, day, date, dayOfWeek };
  } catch (error) {
    const now = new Date();
    return {
      hour: now.getUTCHours(),
      day: now.getUTCDate(),
      date: now.toISOString().split('T')[0],
      dayOfWeek: now.getUTCDay()
    };
  }
};

/**
 * Envía notificaciones a un usuario (Push + Interna) delegando en notificationService.
 */
const notifyUser = async (userId, payload) => {
  try {
    await createNotification(userId, {
      type: payload.type || 'info',
      title: payload.title,
      message: payload.body,
      data: { url: payload.url },
      pushPurpose: payload.pushPurpose ?? null
    });
  } catch (error) {
    console.error(`[Cron] Error notificando a ${userId}:`, error.message);
  }
};

/**
 * Notifica por push a cuentas nuevas que cumplieron 24 horas y llevan un
 * tiempo sin actividad. Si vuelven a la app, el prompt se muestra allí.
 */
const checkNewUserRatingPrompt = () => {
  cron.schedule('*/5 * * * *', async () => {
    try {
      const now = Date.now();
      const eligibleAt = now - 24 * 60 * 60 * 1000;
      const windowStart = eligibleAt - 10 * 60 * 1000;
      const inactiveBefore = new Date(now - 15 * 60 * 1000);

      const users = await db.User.findAll({
        where: {
          role: { [Op.ne]: 'admin' },
          created_at: { [Op.between]: [new Date(windowStart), new Date(eligibleAt)] },
          [Op.or]: [
            { lastSeen: { [Op.lt]: inactiveBefore } },
            { lastSeen: null }
          ]
        },
        attributes: ['id'],
        include: [{
          model: db.PushSubscription,
          as: 'PushSubscriptions',
          required: true,
          attributes: []
        }]
      });

      for (const user of users) {
        const [existingRating, existingPrompt] = await Promise.all([
          db.AppRating.findOne({ where: { user_id: user.id }, attributes: ['id'] }),
          db.Notification.findOne({
            where: { user_id: user.id, type: 'app_rating_prompt' },
            attributes: ['id']
          })
        ]);

        if (existingRating || existingPrompt) continue;

        await createNotification(user.id, {
          type: 'app_rating_prompt',
          title: '¿Qué te parece Pro Fitness Glass?',
          message: 'Ya llevas 24 horas con la app. Cuando vuelvas, cuéntanos qué te parece.',
          data: { url: '/', action: 'open_rating_prompt' },
          pushPurpose: null
        });
      }
    } catch (error) {
      console.error('[Cron] Error enviando el prompt de valoración:', error.message);
    }
  });
};

/**
 * TAREA 1: Recordatorio de Nutrición
 * (Minuto 0)
 */
const checkNutritionGoals = () => {
  cron.schedule('0 * * * *', async () => {
    try {
      const users = await db.User.findAll({
        where: {
          [Op.or]: [
            { target_calories: { [Op.gt]: 0 } },
            { target_protein: { [Op.gt]: 0 } },
          ],
        },
        attributes: ['id', 'target_calories', 'target_protein', 'timezone']
      });

      const targetUsers = users.filter(user => getLocalTime(user.timezone).hour === 20);
      if (!targetUsers.length) return;

      console.log(`[Cron] Nutrición: Procesando ${targetUsers.length} usuarios.`);

      await Promise.all(targetUsers.map(async (user) => {
        const { date: localDate } = getLocalTime(user.timezone);

        const logs = await db.NutritionLog.findAll({
          where: { user_id: user.id, log_date: localDate },
          attributes: ['calories', 'protein_g']
        });

        const totalCals = logs.reduce((sum, log) => sum + (parseFloat(log.calories) || 0), 0);
        const totalProt = logs.reduce((sum, log) => sum + (parseFloat(log.protein_g) || 0), 0);

        const caloriesMet = user.target_calories > 0 && totalCals >= user.target_calories;
        const proteinMet = user.target_protein > 0 && totalProt >= user.target_protein;

        if ((user.target_calories > 0 && !caloriesMet) || (user.target_protein > 0 && !proteinMet)) {
          return notifyUser(user.id, {
            title: '¡No olvides tus metas!',
            body: 'Aún no has completado tus objetivos de hoy. ¡Tú puedes!',
            url: '/nutrition',
          });
        }
      }));
    } catch (error) {
      console.error('[Cron] Error tarea nutrición:', error.message);
    }
  });
};

/**
 * TAREA CREATINA: Recordatorio de Creatina
 * Se ejecuta en el minuto 8 para no saturar con las otras tareas.
 */
const checkCreatineReminder = () => {
  cron.schedule('8 * * * *', async () => {
    try {
      // 1. Obtener usuarios distintos que tienen registros de creatina (usuarios que toman creatina)
      const creatineUsers = await db.CreatinaLog.findAll({
        attributes: ['user_id'],
        group: ['user_id']
      });
      
      const userIds = creatineUsers.map(u => u.user_id);
      if (!userIds.length) return;

      const users = await db.User.findAll({
        where: { id: { [Op.in]: userIds } },
        attributes: ['id', 'timezone'],
        include: [{
          model: db.PushSubscription,
          as: 'PushSubscriptions',
          required: true,
          attributes: []
        }]
      });

      // 2. Filtrar a los que son las 10:00 AM localmente (buena hora para recordatorio de creatina)
      const targetUsers = users.filter(user => getLocalTime(user.timezone).hour === 10);
      if (!targetUsers.length) return;

      console.log(`[Cron] Creatina: Procesando ${targetUsers.length} usuarios.`);

      await Promise.all(targetUsers.map(async (user) => {
        const { date: localDate } = getLocalTime(user.timezone);

        // 3. Verificar si ya registró hoy
        const loggedToday = await db.CreatinaLog.findOne({
          where: { user_id: user.id, log_date: localDate }
        });

        // 4. Si no ha registrado hoy, notificar
        if (!loggedToday) {
          const payload = {
            title: "💊 Tu creatina",
            body: "No olvides registrar tu dosis diaria para no perder el progreso.",
            url: "/hub/progress?tab=creatina"
          };
          await notifyUser(user.id, payload);
        }
      }));
    } catch (error) {
      console.error('[Cron] Error tarea creatina:', error.message);
    }
  });
};

/**
 * TAREA 2: Recordatorio de Entrenamiento (hora personalizada por usuario, defecto 10:00)
 * (Minuto 5)
 */
const WEEKDAY_NAMES_ES = {
  0: 'Domingo',
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
};

/**
 * Selecciona de forma inteligente qué rutina sugerir hoy:
 * 1) Patrón de día de la semana (si ha hecho una rutina >= 2 veces este mismo día en los últimos 60 días).
 * 2) Rotación por historial (la rutina que lleva más tiempo sin entrenar).
 * 3) Rotación entre avisos para usuarios nuevos o sin historial (evita repetir siempre la misma).
 */
const pickSmartRoutine = (routines, recentWorkouts, recentReminders, localDayOfWeek, timezone) => {
  if (!Array.isArray(routines) || routines.length === 0) return { routine: null, reason: 'none' };
  if (routines.length === 1) return { routine: routines[0], reason: 'single' };

  const tz = timezone || 'Europe/Madrid';
  const routineById = new Map(routines.map((r) => [String(r.id), r]));
  const lastTrainedAt = new Map();
  const weekdayCounts = new Map(); // routineId -> count on localDayOfWeek

  for (const w of recentWorkouts || []) {
    const rid = w.routine_id ? String(w.routine_id) : null;
    if (!rid || !routineById.has(rid)) continue;

    const wDate = new Date(w.workout_date);
    if (Number.isNaN(wDate.getTime())) continue;

    if (!lastTrainedAt.has(rid) || wDate.getTime() > lastTrainedAt.get(rid)) {
      lastTrainedAt.set(rid, wDate.getTime());
    }

    let wDay = wDate.getUTCDay();
    try {
      const weekdayShort = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: tz }).format(wDate);
      const mapDay = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      if (weekdayShort in mapDay) wDay = mapDay[weekdayShort];
    } catch { /* fallback UTC */ }

    if (wDay === localDayOfWeek) {
      weekdayCounts.set(rid, (weekdayCounts.get(rid) || 0) + 1);
    }
  }

  const lastRemindedIds = (recentReminders || [])
    .map((n) => {
      try {
        const parsed = typeof n.data === 'string' ? JSON.parse(n.data) : n.data;
        if (parsed?.routine_id && routineById.has(String(parsed.routine_id))) {
          return String(parsed.routine_id);
        }
      } catch { /* ignore */ }
      if (n.title) {
        const match = routines.find((r) => r.name && n.title.includes(r.name));
        if (match) return String(match.id);
      }
      return null;
    })
    .filter(Boolean);
  const lastRemindedId = lastRemindedIds[0] || null;

  // 1) Patrón real del día de la semana (>= 2 sesiones ese mismo día y distinta de ayer si hay opción)
  const weekdayMatches = [...weekdayCounts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1]);
  if (weekdayMatches.length > 0) {
    const topRoutine = routineById.get(weekdayMatches[0][0]);
    if (topRoutine) {
      return { routine: topRoutine, reason: 'weekday_pattern' };
    }
  }

  // 2) Si hay historial de entrenamientos, elegir la rutina que lleva más tiempo sin hacerse
  //    (si nunca se ha hecho alguna, rotar primero entre las pendientes evitando repetir el último aviso)
  if (lastTrainedAt.size > 0) {
    const neverTrained = routines.filter((r) => !lastTrainedAt.has(String(r.id)));
    if (neverTrained.length > 0) {
      const nextNew = neverTrained.find((r) => String(r.id) !== lastRemindedId) || neverTrained[0];
      return { routine: nextNew, reason: 'rotation' };
    }
    const sortedByOldest = [...routines].sort(
      (a, b) => (lastTrainedAt.get(String(a.id)) || 0) - (lastTrainedAt.get(String(b.id)) || 0)
    );
    const chosen = sortedByOldest.find((r) => String(r.id) !== lastRemindedId) || sortedByOldest[0];
    return { routine: chosen, reason: 'history_rotation' };
  }

  // 3) Usuario nuevo sin entrenamientos guardados: ir rotando paso a paso (1 -> 2 -> 3)
  if (lastRemindedId) {
    const prevIdx = routines.findIndex((r) => String(r.id) === lastRemindedId);
    if (prevIdx >= 0) {
      return { routine: routines[(prevIdx + 1) % routines.length], reason: 'starter_rotation' };
    }
  }

  return { routine: routines[0], reason: 'starter_rotation' };
};

const checkTrainingReminder = () => {
  cron.schedule('5 * * * *', async () => {
    try {
      const [pushUsers, plannedTrainees] = await Promise.all([
        db.User.findAll({
          attributes: ['id', 'name', 'email', 'role', 'trainer_id', 'anamnesis_data', 'timezone', 'training_reminder_hour'],
          include: [{
            model: db.PushSubscription,
            as: 'PushSubscriptions',
            required: true,
            attributes: []
          }]
        }),
        db.User.findAll({
          where: {
            role: 'trainee',
            trainer_id: { [Op.ne]: null }
          },
          attributes: ['id', 'name', 'email', 'role', 'trainer_id', 'anamnesis_data', 'timezone', 'training_reminder_hour'],
        }),
      ]);

      const mergedById = new Map();
      for (const u of [...pushUsers, ...plannedTrainees]) {
        if (!mergedById.has(u.id)) mergedById.set(u.id, u);
      }

      const targetUsers = [];
      for (const user of mergedById.values()) {
        const plannedDays = Array.isArray(user.anamnesis_data?.trainingDays)
          ? user.anamnesis_data.trainingDays.map(String)
          : [];
        const hasTrainerPlan = user.role === 'trainee' && user.trainer_id && plannedDays.length > 0;
        const preferredHour = Number.isInteger(user.training_reminder_hour)
          ? user.training_reminder_hour
          : (hasTrainerPlan ? 9 : 10);
        const local = getLocalTime(user.timezone);

        if (local.hour !== preferredHour) continue;
        if (hasTrainerPlan && !plannedDays.includes(String(local.dayOfWeek))) {
          // Es día de descanso según el plan del entrenador
          continue;
        }
        targetUsers.push({ user, localDate: local.date, dayOfWeek: local.dayOfWeek, hasTrainerPlan });
      }

      if (targetUsers.length === 0) return;

      const trainerIdsNeeded = [...new Set(targetUsers.filter(t => t.hasTrainerPlan).map(t => t.user.trainer_id))];
      const trainersMap = new Map();
      if (trainerIdsNeeded.length > 0) {
        const trainers = await db.User.findAll({
          where: { id: trainerIdsNeeded },
          attributes: ['id', 'name'],
          raw: true,
        });
        for (const tr of trainers) trainersMap.set(tr.id, tr.name);
      }

      const twentyHoursAgo = new Date(Date.now() - 20 * 60 * 60 * 1000);
      const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      let sentCount = 0;

      await Promise.all(targetUsers.map(async ({ user, localDate, dayOfWeek, hasTrainerPlan }) => {
        const [recentWorkouts, alreadyNotifiedToday, recentReminders, userRoutines, assignedRoutines] = await Promise.all([
          db.WorkoutLog.findAll({
            where: { user_id: user.id, workout_date: { [Op.gte]: sixtyDaysAgo } },
            attributes: ['routine_id', 'routine_name', 'workout_date'],
            order: [['workout_date', 'DESC']],
            limit: 120,
            raw: true
          }),
          db.Notification.findOne({
            where: {
              user_id: user.id,
              type: { [Op.in]: ['training_reminder', 'trainer_training_day'] },
              created_at: { [Op.gte]: twentyHoursAgo }
            },
            attributes: ['id'],
            raw: true
          }),
          db.Notification.findAll({
            where: {
              user_id: user.id,
              type: { [Op.in]: ['training_reminder', 'trainer_training_day'] },
            },
            attributes: ['title', 'data', 'created_at'],
            order: [['created_at', 'DESC']],
            limit: 5,
            raw: true
          }),
          db.Routine.findAll({
            where: { user_id: user.id },
            attributes: ['id', 'name'],
            order: [['id', 'ASC']],
            raw: true
          }),
          hasTrainerPlan && db.RoutineAssignment
            ? db.RoutineAssignment.findAll({
                where: { client_id: user.id },
                include: [{ model: db.Routine, attributes: ['id', 'name'], required: true }],
              })
            : Promise.resolve([])
        ]);

        if (alreadyNotifiedToday) return;
        const latestWorkout = recentWorkouts[0] || null;
        if (latestWorkout?.workout_date) {
          const tz = user.timezone || 'Europe/Madrid';
          let workoutLocalDate;
          try {
            workoutLocalDate = new Date(latestWorkout.workout_date).toLocaleDateString('sv-SE', { timeZone: tz });
          } catch {
            workoutLocalDate = new Date(latestWorkout.workout_date).toISOString().split('T')[0];
          }
          if (workoutLocalDate === localDate) return;
        }

        sentCount += 1;

        if (hasTrainerPlan) {
          const dayLabel = WEEKDAY_NAMES_ES[dayOfWeek] || 'Hoy';
          const trainerName = trainersMap.get(user.trainer_id) || 'tu entrenador';
          const assignedList = (assignedRoutines || [])
            .map(a => a.Routine)
            .filter(r => r && r.name);
          const { routine: pickedAssigned } = pickSmartRoutine(
            assignedList,
            recentWorkouts,
            recentReminders,
            dayOfWeek,
            user.timezone
          );
          const routineNames = pickedAssigned
            ? [pickedAssigned.name, ...assignedList.filter(r => r.id !== pickedAssigned.id).map(r => r.name)]
            : assignedList.map(r => r.name);

          await notifyUser(user.id, {
            type: 'trainer_training_day',
            title: `Hoy toca entrenar (${dayLabel})`,
            message: routineNames.length
              ? `Plan de ${trainerName} · Rutina: ${routineNames[0]}.`
              : `Tu entrenador ${trainerName} marcó el ${dayLabel.toLowerCase()} como día de entreno.`,
            data: pickedAssigned
              ? { url: '/routines', routine_id: pickedAssigned.id, routine_name: pickedAssigned.name }
              : { url: '/routines' },
            pushPurpose: 'service',
          });

          if (user.email && !user.email.endsWith('@profitnessglass.internal')) {
            await sendTrainerTrainingDayEmail({
              userId: user.id,
              email: user.email,
              userName: user.name,
              trainerName,
              dayLabel,
              routineNames,
            });
          }
          return;
        }

        const dayLabel = (WEEKDAY_NAMES_ES[dayOfWeek] || 'hoy').toLowerCase();
        const { routine: picked, reason } = pickSmartRoutine(
          userRoutines,
          recentWorkouts,
          recentReminders,
          dayOfWeek,
          user.timezone
        );
        const routineName = picked?.name;
        const message = !routineName
          ? '¿Listo para tu entrenamiento de hoy? ¡Vamos a por ello!'
          : reason === 'weekday_pattern'
            ? `Según tu historial de los ${dayLabel}, hoy toca "${routineName}". 💪`
            : reason === 'history_rotation' || reason === 'rotation'
              ? `"${routineName}" es la que toca retomar hoy en tu rotación. 💪`
              : `Tu rutina "${routineName}" está lista para registrar series hoy. 💪`;

        await notifyUser(user.id, {
          type: 'training_reminder',
          title: routineName ? `Hoy toca: ${routineName}` : '¡Es hora de moverse!',
          message,
          data: picked
            ? { url: '/routines', routine_id: picked.id, routine_name: picked.name, reason }
            : { url: '/routines' },
          pushPurpose: 'training'
        });
      }));

      if (sentCount > 0) {
        console.log(`[Cron] Entrenamiento: Notificando a ${sentCount} usuarios en su horario.`);
      }
    } catch (error) {
      console.error('[Cron] Error tarea entrenamiento:', error.message);
    }
  });
};

/**
 * TAREA 3: Recordatorio de Peso
 * (Minuto 10)
 */
const checkWeightLogReminder = () => {
  cron.schedule('10 * * * *', async () => {
    try {
      const allUsers = await db.User.findAll({ attributes: ['id', 'timezone'] });

      const targetUsers = allUsers.filter(user => {
        const { hour, day } = getLocalTime(user.timezone);
        return day === 1 && hour === 9;
      });

      if (!targetUsers.length) return;

      console.log(`[Cron] Peso: Verificando ${targetUsers.length} usuarios.`);
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      await Promise.all(targetUsers.map(async (user) => {
        const lastLog = await db.BodyWeightLog.findOne({
          where: { user_id: user.id },
          order: [['log_date', 'DESC']],
          attributes: ['log_date']
        });

        if (!lastLog || new Date(lastLog.log_date) < thirtyDaysAgo) {
          return notifyUser(user.id, {
            title: 'Registro de Progreso Mensual',
            body: '¡Hola! Ha pasado un tiempo. No olvides registrar tu peso.',
            url: '/progress',
          });
        }
      }));
    } catch (error) {
      console.error('[Cron] Error tarea peso:', error.message);
    }
  });
};

/**
 * TAREA 4: Limpieza de imágenes huérfanas
 * (Mantenido a las 4 AM los domingos, ya que no choca con tareas horarias)
 */
const scheduleImageCleanup = () => {
  cron.schedule('0 4 * * 0', async () => {
    try {
      await cleanOrphanedImages();
    } catch (error) {
      console.error('[Cron] Error limpieza imágenes:', error.message);
    }
  });
};

/**
 * TAREA 5: Limpieza de Historias Expiradas
 * (Minuto 15)
 */
const cleanupExpiredStories = () => {
  cron.schedule('15 * * * *', async () => {
    try {
      const now = new Date();
      const expiredStories = await db.Story.findAll({
        where: { expires_at: { [Op.lt]: now } }
      });

      if (!expiredStories.length) return;

      console.log(`[Cron] Historias: Eliminando ${expiredStories.length} expiradas.`);

      await Promise.all(expiredStories.map(async (story) => {
        if (story.url) {
          await deleteFile(story.url).catch(e => console.error(`[Cron] Error fichero historia:`, e.message));
        }
        return story.destroy();
      }));
    } catch (error) {
      console.error('[Cron] Error limpieza historias:', error.message);
    }
  });
};

/**
 * TAREA 6: Streak Wars (Notificar a amigos si pierdes la racha)
 * (Minuto 20)
 */
const checkStreakWars = () => {
  cron.schedule('20 * * * *', async () => {
    try {
      // 1. Obtener solo usuarios con racha activa
      const users = await db.User.findAll({
        where: { streak: { [Op.gt]: 0 } },
        attributes: ['id', 'username', 'streak', 'last_activity_date', 'timezone', 'activity_level']
      });

      // 2. Filtrar a los que se les acaba el día (20:00h) y no han entrenado hoy
      const targetUsers = (await Promise.all(users.map(async user => {
        const { hour, date: localDate, dayOfWeek } = getLocalTime(user.timezone);
        // Sábados y domingos son días de descanso protegidos: no se envía alerta de peligro en fin de semana
        if (dayOfWeek === 0 || dayOfWeek === 6) return false;
        if (hour !== 20 || !user.last_activity_date) return false;

        // Si el último registro de actividad es anterior a hoy, está en peligro
        const lastActiveDate = new Date(user.last_activity_date).toISOString().split('T')[0];
        const missed = await getUnprotectedWeekdays(user, lastActiveDate, localDate, { threshold: 2 });
        return missed >= 2 ? user : null;
      }))).filter(Boolean);

      if (!targetUsers.length) return;
      console.log(`[Cron] Streak Wars: ${targetUsers.length} usuarios en peligro de perder racha.`);

      // 3. Obtener redes sociales de estos usuarios y notificar en paralelo
      await Promise.all(targetUsers.map(async (dangerUser) => {
        // 1. Notificar primero y directamente al propio usuario cuya racha peligra
        await notifyUser(dangerUser.id, {
          title: '🔥 ¡Tu racha está en peligro!',
          body: `Llevas una racha de ${dangerUser.streak} ${dangerUser.streak === 1 ? 'día' : 'días'} y aún no has entrenado hoy. ¡Completa tu entrenamiento antes de que acabe el día para no perderla!`,
          url: '/routines',
          pushPurpose: 'training'
        });

        const [friendships, squadMemberships] = await Promise.all([
          db.Friendship.findAll({
            where: {
              [Op.or]: [{ requester_id: dangerUser.id }, { addressee_id: dangerUser.id }],
              status: 'accepted'
            },
            attributes: ['requester_id', 'addressee_id']
          }),
          db.SquadMember.findAll({
            where: { user_id: dangerUser.id },
            attributes: ['squad_id']
          })
        ]);

        const friendIds = friendships.map(f => f.requester_id === dangerUser.id ? f.addressee_id : f.requester_id);
        const squadIds = squadMemberships.map(s => s.squad_id);

        let squadMateIds = [];
        if (squadIds.length > 0) {
          const mates = await db.SquadMember.findAll({
            where: { squad_id: { [Op.in]: squadIds }, user_id: { [Op.ne]: dangerUser.id } },
            attributes: ['user_id']
          });
          squadMateIds = mates.map(m => m.user_id);
        }

        // Set unifica IDs repetidos (por si son amigos y del mismo squad) y EXCLUYE al propio usuario
        const usersToNotify = [...new Set([...friendIds, ...squadMateIds])].filter(id => id !== dangerUser.id);

        await Promise.all(usersToNotify.map(notifyId =>
          notifyUser(notifyId, {
            title: '🔥 ¡Racha en peligro!',
            body: `Tu amigo ${dangerUser.username || 'alguien de tu equipo'} está a punto de perder su racha de ${dangerUser.streak} ${dangerUser.streak === 1 ? 'día' : 'días'}. ¡Empújale a entrenar!`,
            url: `/social`,
          })
        ));
      }));
    } catch (error) {
      console.error('[Cron] Error tarea Streak Wars:', error.message);
    }
  });
};

/**
 * TAREA 7: Limpieza de Rachas Muertas (Reset a 0)
 * (Minuto 30)
 */
const resetInactiveStreaks = () => {
  cron.schedule('30 * * * *', async () => {
    try {
      // 1. Obtener solo usuarios con racha > 0
      const users = await db.User.findAll({
        where: { streak: { [Op.gt]: 0 } },
        attributes: ['id', 'streak', 'last_activity_date', 'timezone', 'activity_level']
      });

      let resetCount = 0;

      await Promise.all(users.map(async (user) => {
        if (!user.last_activity_date) {
          user.streak = 0;
          await user.save();
          resetCount++;
          return;
        }

        const { date: localDate } = getLocalTime(user.timezone);

        // Parseamos las fechas usando formato YYYY-MM-DD para evitar diferencias de horas
        const lastActiveDate = new Date(user.last_activity_date).toISOString().split('T')[0];

        // Calculamos cuántos días laborables (lunes a viernes) se han perdido
        // Sábados y domingos son días de descanso protegidos y no cuentan como días perdidos
        const missedWeekdays = await getUnprotectedWeekdays(user, lastActiveDate, localDate);

        // Si ha transcurrido al menos 1 día laborable requerido sin entrenar, el usuario ha perdido la racha
        if (missedWeekdays > 2) {
          const oldStreak = user.streak;
          user.streak = 0;
          await user.save();
          resetCount++;

          // Notificar al usuario que ha perdido su racha
          notifyUser(user.id, {
            title: '💔 Racha perdida',
            body: `Has perdido tu racha de ${oldStreak} ${oldStreak === 1 ? 'día' : 'días'} por no haber entrenado. ¡Hoy es un buen día para empezar de nuevo!`,
            url: '/routines',
            pushPurpose: 'training'
          }).catch(err => console.error(`[Cron] Error notificando pérdida de racha a ${user.id}:`, err.message));
        }
      }));

      if (resetCount > 0) {
        console.log(`[Cron] Rachas Muertas: Se han reiniciado a 0 las rachas de ${resetCount} usuarios inactivos.`);
      }
    } catch (error) {
      console.error('[Cron] Error tarea reset de rachas:', error.message);
    }
  });
};


/**
 * Bot de chats de asesoría para prospectos
 */
const checkChatBotReminders = () => {
  cron.schedule('0 9-21 * * *', async () => {
    try {
      console.log('[Cron] Iniciando revisión de bot de chats de asesoría...');
      const { User, Message } = db;
      
      const prospects = await User.findAll({ where: { role: 'user' } });
      const trainers = await User.findAll({ where: { role: { [Op.in]: ['admin', 'trainer'] } } });
      const trainerIds = trainers.map(t => t.id);
      if (trainerIds.length === 0) return;

      const primaryTrainer = trainers.find(t => t.role === 'trainer') || trainers[0];

      for (const prospect of prospects) {
        const assignedLeadCoachId = prospect.lead_trainer_id || prospect.trainer_id || null;
        const threadWhere = assignedLeadCoachId
          ? {
              [Op.or]: [
                { sender_id: prospect.id, receiver_id: assignedLeadCoachId },
                { sender_id: assignedLeadCoachId, receiver_id: prospect.id }
              ]
            }
          : {
              [Op.or]: [
                { sender_id: prospect.id, receiver_id: { [Op.in]: trainerIds } },
                { sender_id: { [Op.in]: trainerIds }, receiver_id: prospect.id }
              ]
            };

        const lastMsg = await Message.findOne({
          where: threadWhere,
          order: [['created_at', 'DESC'], ['id', 'DESC']]
        });

        if (!lastMsg || lastMsg.is_closed) continue;

        // Último mensaje escrito por alguien que NO sea el bot (prospecto o respuesta humana del entrenador)
        // Esto define el inicio del ciclo actual de inactividad.
        const lastNonBotMsg = await Message.findOne({
          where: {
            [Op.and]: [threadWhere],
            is_closed: { [Op.not]: true },
            [Op.or]: [
              { attachment_type: null },
              { attachment_type: { [Op.ne]: 'bot_reply' } }
            ],
            bot_reminder_level: { [Op.or]: [null, 0] }
          },
          order: [['created_at', 'DESC'], ['id', 'DESC']]
        });

        // Mensajes del bot enviados en el ciclo actual (desde el último mensaje no-bot)
        const cycleRemindersWhere = {
          ...threadWhere,
          is_closed: { [Op.not]: true },
          bot_reminder_level: { [Op.gt]: 0 }
        };
        if (lastNonBotMsg) {
          cycleRemindersWhere.created_at = { [Op.gte]: lastNonBotMsg.created_at };
        }

        const cycleReminders = await Message.findAll({
          where: cycleRemindersWhere,
          order: [['bot_reminder_level', 'DESC'], ['created_at', 'ASC'], ['id', 'ASC']]
        });

        // Nivel actual real del ciclo (máximo nivel ya enviado en este ciclo)
        const maxCycleLevel = cycleReminders.length > 0
          ? Math.max(...cycleReminders.map(r => r.bot_reminder_level || 0))
          : 0;
        const level = Math.max(lastMsg.bot_reminder_level || 0, maxCycleLevel);

        // Fecha de referencia para calcular las horas hacia el siguiente nivel:
        // Si ya hay un recordatorio del nivel actual, usamos el primer mensaje de ese nivel
        // (así un duplicado accidental nunca reinicia ni desfasa el contador de horas).
        const currentLevelMsg = level > 0
          ? cycleReminders.find(r => (r.bot_reminder_level || 0) === level)
          : null;
        const referenceDate = new Date((currentLevelMsg || lastMsg).created_at);

        const now = new Date();
        const diffHours = (now.getTime() - referenceDate.getTime()) / (1000 * 60 * 60);

        // Determinar el entrenador remitente del hilo
        const targetTrainerId = (prospect.lead_trainer_id && trainerIds.includes(prospect.lead_trainer_id))
          ? prospect.lead_trainer_id
          : (prospect.trainer_id && trainerIds.includes(prospect.trainer_id))
            ? prospect.trainer_id
            : (trainerIds.includes(lastMsg.sender_id)
                ? lastMsg.sender_id
                : (trainerIds.includes(lastMsg.receiver_id) ? lastMsg.receiver_id : primaryTrainer.id));

        let nextLevel = null;
        let title = '';
        let text = '';

        if (level === 0 && diffHours >= 72) {
          nextLevel = 1;
          title = '¿Continuamos con tu cambio?';
          text = 'Hola, he visto que dejaste el chat abierto. Si tienes cualquier duda sobre la asesoría o quieres empezar, ¡escríbeme por aquí y nos ponemos a ello!';
        } else if (level === 1 && diffHours >= 48) {
          nextLevel = 2;
          title = 'Aún estás a tiempo de empezar 💪';
          text = 'Solo te escribo para recordarte que sigo por aquí si necesitas ayuda para dar el primer paso. Si no estás interesado, no te preocupes.';
        } else if (level === 2 && diffHours >= 24) {
          nextLevel = 3;
          title = 'Último aviso antes de cerrar el chat ⏳';
          text = 'Si no recibo respuesta en 1 día, cerraré esta conversación para mantener el buzón limpio. Siempre podrás volver a solicitar asesoría más adelante.';
        } else if (level === 3 && diffHours >= 24) {
          nextLevel = 4;
        }

        if (nextLevel === 4) {
          console.log(`[Cron] Cerrando chat unificado de prospecto ${prospect.id}`);
          
          await Message.update(
            { is_closed: true },
            { where: threadWhere }
          );

          // Liberar turno y limpiar asignación temporal de consulta al cerrar por inactividad
          const prevCoachId = prospect.lead_trainer_id || prospect.trainer_id || null;
          prospect.trainer_id = null;
          prospect.lead_trainer_id = null;
          await prospect.save();

          if (prevCoachId) {
            await recordLeadAssignmentEvent({
              clientId: prospect.id,
              trainerId: null,
              previousTrainerId: prevCoachId,
              eventType: 'closed_inactivity',
              reason: 'Consulta cerrada por inactividad tras los avisos automáticos',
            });
          }

          createNotification(prospect.id, {
            type: 'chat_closed',
            title: 'Conversación cerrada por inactividad',
            message: 'Tu chat de asesoría ha sido cerrado. Puedes volver a solicitarla cuando quieras.',
            data: { url: '/asesoria' }
          });

        } else if (nextLevel !== null) {
          // Doble verificación de idempotencia: nunca enviar el mismo nivel dos veces en el mismo ciclo
          const alreadySentInCycle = cycleReminders.some(r => (r.bot_reminder_level || 0) >= nextLevel);
          if (alreadySentInCycle) continue;

          console.log(`[Cron] Enviando aviso nivel ${nextLevel} a prospecto ${prospect.id} (trainer ${targetTrainerId})`);
          
          const newMsg = await Message.create({
            sender_id: targetTrainerId,
            receiver_id: prospect.id,
            content: text,
            bot_reminder_level: nextLevel, attachment_type: 'bot_reply', created_at: new Date(),
            bot_push_status: 'pending', bot_email_status: 'pending'
          });

          let pushStat = 'error';
          let emailStat = 'error';

          try {
            const delivery = await createNotification(prospect.id, {
              type: 'chat_message', title: title, message: text,
              data: { url: '/asesoria', reminderLevel: nextLevel }, pushPurpose: 'coaching'
            });
            pushStat = delivery.pushStatus === 'success' ? 'ok' : delivery.pushStatus;
          } catch(e) {}

          try {
            const delivery = await sendBotReminderEmail(prospect.email, prospect.name || prospect.username, nextLevel);
            emailStat = delivery?.skipped ? 'skipped' : 'ok';
          } catch(e) { console.error('[Cron] Error email bot', e); }

          newMsg.bot_push_status = pushStat;
          newMsg.bot_email_status = emailStat;
          await newMsg.save();
        }
      }
      console.log('[Cron] Revisión de bot finalizada.');
    } catch(err) {
      console.error('[Cron] Error bot de chats:', err.message);
    }
  }, {
      timezone: 'Europe/Madrid'
    });
};

export const autoHealPendingWelcomeMessages = async () => {
  try {
    const { User, Message } = db;
    const trainersAndAdmins = await User.findAll({
      where: { role: { [Op.in]: ['admin', 'trainer'] } },
      attributes: ['id', 'role']
    });
    const trainerAdminIds = trainersAndAdmins.map(u => u.id);
    if (trainerAdminIds.length === 0) return;

    const primaryTrainer = trainersAndAdmins.find(u => u.role === 'trainer') || trainersAndAdmins[0];

    const prospects = await User.findAll({
      where: { role: 'user' },
      attributes: ['id']
    });

    for (const prospect of prospects) {
      const threadWhere = {
        [Op.or]: [
          { sender_id: prospect.id, receiver_id: { [Op.in]: trainerAdminIds } },
          { sender_id: { [Op.in]: trainerAdminIds }, receiver_id: prospect.id }
        ]
      };

      const lastMsg = await Message.findOne({
        where: threadWhere,
        order: [['created_at', 'DESC'], ['id', 'DESC']]
      });

      if (!lastMsg || lastMsg.is_closed) continue;

      // 1. Auto-limpieza de recordatorios duplicados del mismo nivel en el ciclo activo
      const lastNonBotMsg = await Message.findOne({
        where: {
          ...threadWhere,
          is_closed: { [Op.not]: true },
          [Op.or]: [
            { attachment_type: null },
            { attachment_type: { [Op.ne]: 'bot_reply' } }
          ],
          bot_reminder_level: { [Op.or]: [null, 0] }
        },
        order: [['created_at', 'DESC'], ['id', 'DESC']]
      });

      const cycleRemindersWhere = {
        ...threadWhere,
        is_closed: { [Op.not]: true },
        bot_reminder_level: { [Op.gt]: 0 }
      };
      if (lastNonBotMsg) {
        cycleRemindersWhere.created_at = { [Op.gte]: lastNonBotMsg.created_at };
      }

      const cycleReminders = await Message.findAll({
        where: cycleRemindersWhere,
        order: [['created_at', 'ASC'], ['id', 'ASC']]
      });

      const seenLevels = new Set();
      for (const rem of cycleReminders) {
        const lvl = rem.bot_reminder_level || 0;
        if (lvl > 0) {
          if (seenLevels.has(lvl)) {
            console.log(`[BOT-AUTOHEAL] Eliminando recordatorio duplicado nivel ${lvl} (msg ${rem.id}) para prospecto ${prospect.id}`);
            await rem.destroy();
          } else {
            seenLevels.add(lvl);
          }
        }
      }

      // 2. Si el último mensaje del hilo unificado es del prospecto y no hay respuesta posterior, crear bienvenida única
      if (lastMsg.sender_id === prospect.id) {
        const hasReplyAfter = await Message.count({
          where: {
            receiver_id: prospect.id,
            created_at: { [Op.gt]: lastMsg.created_at },
            [Op.or]: [
              { attachment_type: 'bot_reply' },
              { sender_id: { [Op.in]: trainerAdminIds } }
            ]
          }
        });

        if (hasReplyAfter === 0) {
          const targetTrainerId = trainerAdminIds.includes(lastMsg.receiver_id)
            ? lastMsg.receiver_id
            : primaryTrainer.id;
          console.log(`[BOT-AUTOHEAL] Creando respuesta de bienvenida pendiente para prospecto ${prospect.id}`);
          const botContent = "Hola, tus mensajes son totalmente privados. Recibirás respuesta de tu entrenador en un máximo de 2 horas por lo general. Se te avisará por correo o [notificaciones push] cuando esto suceda.";
          await Message.create({
            sender_id: targetTrainerId,
            receiver_id: prospect.id,
            content: botContent,
            attachment_type: 'bot_reply',
            created_at: new Date(new Date(lastMsg.created_at).getTime() + 1000)
          });
        }
      }
    }
  } catch (err) {
    console.error('[BOT-AUTOHEAL] Error:', err);
  }
};

export const startCronJobs = () => {
  console.log('[Cron] Iniciando tareas (Optimizado)...');
  checkNewUserRatingPrompt();
  checkNutritionGoals();
  checkCreatineReminder();
  checkTrainingReminder();
  checkWeightLogReminder();
  scheduleImageCleanup();
  cleanupExpiredStories();
  checkStreakWars();
  resetInactiveStreaks();
  checkChatBotReminders(); // <-- Añadido el nuevo vigilante
  checkEarly24hNudge(); // <-- Toque amable a las 24h si aún no empezó
  checkWeeklySummaryEmail(); // <-- Resumen semanal por correo los domingos
  checkInactivityRescue(); // <-- Detector de abandono temprano y rescate +72h
  scheduleDailyNewsAutomation();
  syncStaleLocalFoods();
  cron.schedule('40 3 * * *', async () => {
    try {
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      await db.PushDeliveryLog.destroy({ where: { created_at: { [Op.lt]: cutoff } } });
      // Eliminar suscripciones push sin renovar en más de 60 días
      const staleSubCutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      const removedSubs = await db.PushSubscription.destroy({ where: { updated_at: { [Op.lt]: staleSubCutoff } } });
      if (removedSubs > 0) {
        console.log(`[Push] Eliminadas ${removedSubs} suscripciones push inactivas (>60 días).`);
      }
    } catch (error) {
      console.error('[Push] Error limpiando los registros de entrega:', error.name);
    }
  });

  // Ejecución inmediata en arranque tras 3 segundos para reparar chats pendientes
  setTimeout(() => {
    autoHealPendingWelcomeMessages().catch(e => console.error('[BOT] Error en auto-heal de inicio:', e));
  }, 3000);
};

/**
 * TAREA 8: Detector de abandono temprano / Rescate Día 3 (+72h sin actividad)
 * Corre en el minuto 25 de cada hora y envía notificaciones Push, In-App y Email
 * ultra-personalizados según lo que el usuario sí hizo (rutina creada o mejor marca en ejercicio).
 */
const checkInactivityRescue = () => {
  cron.schedule('25 * * * *', async () => {
    try {
      const result = await runRetentionRescueBatch({ isManual: false, limit: 15 });
      if (result.processedCount > 0) {
        console.log(
          `[Cron] Rescate 72h: Enviados ${result.processedCount} rescates personalizados (${result.remainingEligibleCount} pendientes en cola).`
        );
      }
    } catch (error) {
      console.error('[Cron] Error en detector de rescate 72h:', error.message);
    }
  });
};

/**
 * TAREA 8B: Toque amable a las 24h (minuto 35) para recién registrados que aún no registraron ni entreno ni comida.
 */
const checkEarly24hNudge = () => {
  cron.schedule('35 * * * *', async () => {
    try {
      const now = Date.now();
      const windowEnd = new Date(now - 24 * 60 * 60 * 1000);
      const windowStart = new Date(now - 36 * 60 * 60 * 1000);

      const candidates = await db.User.findAll({
        where: {
          role: { [Op.ne]: 'admin' },
          created_at: { [Op.between]: [windowStart, windowEnd] }
        },
        attributes: ['id', 'timezone']
      });

      const daytimeCandidates = candidates.filter(u => {
        const { hour } = getLocalTime(u.timezone);
        return hour >= 11 && hour <= 20;
      });
      if (!daytimeCandidates.length) return;

      let sent = 0;
      for (const user of daytimeCandidates.slice(0, 25)) {
        const [workoutCount, nutritionCount, alreadyNudged, routine] = await Promise.all([
          db.WorkoutLog.count({ where: { user_id: user.id } }),
          db.NutritionLog.count({ where: { user_id: user.id } }),
          db.Notification.findOne({
            where: { user_id: user.id, type: 'early_nudge_24h' },
            attributes: ['id'],
            raw: true
          }),
          db.Routine.findOne({
            where: { user_id: user.id },
            attributes: ['name'],
            order: [['created_at', 'DESC'], ['id', 'DESC']],
            raw: true
          })
        ]);

        if (workoutCount > 0 || nutritionCount > 0 || alreadyNudged) continue;

        const rName = routine?.name;
        await notifyUser(user.id, {
          type: 'early_nudge_24h',
          title: rName ? `¿Estrenamos "${rName}" hoy?` : 'Tu primer entreno en 1 minuto',
          body: rName
            ? `Ya tienes "${rName}" lista desde ayer. Completa tu primera sesión para fijar marcas base.`
            : 'Crea una rutina rápida o importa tu historial en Rutinas para arrancar tu semana.',
          url: '/routines',
          pushPurpose: 'training'
        });
        sent += 1;
      }

      if (sent > 0) {
        console.log(`[Cron] Nudge 24h: Enviados ${sent} recordatorios tempranos.`);
      }
    } catch (error) {
      console.error('[Cron] Error en nudge temprano 24h:', error.message);
    }
  });
};

/**
 * TAREA 8C: Resumen semanal por correo los domingos a las 19:00 hora local (solo con consentimiento training + email verificado).
 */
const checkWeeklySummaryEmail = () => {
  cron.schedule('45 * * * *', async () => {
    try {
      const candidates = await db.User.findAll({
        where: {
          role: { [Op.ne]: 'admin' },
          is_verified: true,
          email_marketing_consent: true
        },
        attributes: ['id', 'email', 'username', 'name', 'timezone', 'activity_level', 'created_at']
      });

      const sundayEveningUsers = candidates.filter(u => {
        const { hour, dayOfWeek } = getLocalTime(u.timezone);
        return dayOfWeek === 0 && hour === 19;
      });
      if (!sundayEveningUsers.length) return;

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      const sevenDaysDateOnly = sevenDaysAgo.toISOString().split('T')[0];

      let sent = 0;
      for (const user of sundayEveningUsers.slice(0, 20)) {
        const alreadySent = await db.Notification.findOne({
          where: {
            user_id: user.id,
            type: 'weekly_email_recap',
            created_at: { [Op.gte]: fiveDaysAgo }
          },
          attributes: ['id'],
          raw: true
        });
        if (alreadySent) continue;

        const [workouts, nutritionLogs, prsCount] = await Promise.all([
          db.WorkoutLog.findAll({
            where: { user_id: user.id, workout_date: { [Op.gte]: sevenDaysAgo } },
            attributes: ['duration_seconds'],
            raw: true
          }),
          db.NutritionLog.findAll({
            where: { user_id: user.id, log_date: { [Op.gte]: sevenDaysDateOnly } },
            attributes: ['log_date'],
            raw: true
          }),
          db.PersonalRecord.count({
            where: { user_id: user.id, date: { [Op.gte]: sevenDaysAgo } }
          })
        ]);

        const nutritionDaysCount = new Set(nutritionLogs.map(n => n.log_date)).size;
        const isEarlyUser = user.created_at && new Date(user.created_at) >= fourteenDaysAgo;
        if (workouts.length === 0 && nutritionDaysCount === 0 && !isEarlyUser) continue;

        const totalDurationSeconds = workouts.reduce((sum, w) => sum + (Number(w.duration_seconds) || 0), 0);
        const result = await sendWeeklyRecapEmail({
          userId: user.id,
          email: user.email,
          userName: user.username || user.name || 'Atleta',
          stats: {
            workoutsCount: workouts.length,
            nutritionDaysCount,
            prsCount,
            totalDurationSeconds,
            weeklyTargetDays: getWeeklyTrainingTarget(user.activity_level)
          }
        });

        if (!result?.skipped) {
          await createNotification(user.id, {
            type: 'weekly_email_recap',
            title: 'Resumen semanal enviado',
            message: `Hemos enviado tu resumen semanal por correo (${workouts.length} entrenos).`,
            data: { url: '/progress' },
            pushPurpose: null
          });
          sent += 1;
        }
      }

      if (sent > 0) {
        console.log(`[Cron] Resumen semanal correo: Enviados ${sent} correos.`);
      }
    } catch (error) {
      console.error('[Cron] Error en resumen semanal correo:', error.message);
    }
  });
};

/**
 * Smart Sync: Sincronización nocturna de alimentos cacheados con más de 30 días.
 * Corre a las 04:00 AM hora de Madrid con rate-limiting cuidadoso (1.5s entre peticiones).
 */
const syncStaleLocalFoods = () => {
  cron.schedule('0 4 * * *', async () => {
    try {
      const { LocalFood } = db;
      if (!LocalFood) return;

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const staleFoods = await LocalFood.findAll({
        where: {
          barcode: { [Op.ne]: null },
          [Op.or]: [
            { last_synced_at: null },
            { last_synced_at: { [Op.lt]: thirtyDaysAgo } }
          ]
        },
        order: [['last_synced_at', 'ASC']],
        limit: 50
      });

      if (staleFoods.length === 0) return;

      console.log(`[Cron] Smart Sync: Iniciando actualización de ${staleFoods.length} alimentos antiguos de OpenFoodFacts...`);
      let updatedCount = 0;

      for (const food of staleFoods) {
        try {
          const apiUrl = `https://world.openfoodfacts.org/api/v2/product/${food.barcode}.json?fields=product_name,product_name_es,generic_name,brands,nutriments,serving_quantity`;
          const response = await axios.get(apiUrl, {
            timeout: 8000,
            headers: { 'User-Agent': `ProFitnessGlass - Android - Version 7.12.0 - https://profitnessglass.es - ${supportContact}` }
          });

          if (response.data && response.data.status === 1 && response.data.product) {
            const p = response.data.product;
            const nutriments = p.nutriments || {};

            const calories = Math.round(parseFloat(nutriments['energy-kcal_100g'] ?? nutriments['energy-kcal'] ?? 0));
            const protein_g = Math.round(parseFloat(nutriments.proteins_100g ?? nutriments.proteins ?? 0) * 10) / 10;
            const carbs_g = Math.round(parseFloat(nutriments.carbohydrates_100g ?? nutriments.carbohydrates ?? 0) * 10) / 10;
            const fats_g = Math.round(parseFloat(nutriments.fat_100g ?? nutriments.fat ?? 0) * 10) / 10;
            const sugars_g = Math.round(parseFloat(nutriments.sugars_100g ?? nutriments.sugars ?? 0) * 10) / 10;
            const brand = p.brands ? p.brands.split(',')[0].trim() : food.brand;
            const serving_quantity = parseFloat(p.serving_quantity) || food.serving_quantity;

            await food.update({
              calories: calories || food.calories,
              protein_g: protein_g || food.protein_g,
              carbs_g: carbs_g || food.carbs_g,
              fats_g: fats_g || food.fats_g,
              sugars_g: sugars_g || food.sugars_g,
              brand,
              serving_quantity,
              last_synced_at: new Date()
            });
            updatedCount++;
          } else {
            // Si el producto ya no existe en OFF o no tiene status 1, renovamos last_synced_at para no reintentar continuamente
            await food.update({ last_synced_at: new Date() });
          }
        } catch (itemErr) {
          console.error(`[Cron] Smart Sync: Error actualizando barcode ${food.barcode}:`, itemErr.message);
          if (itemErr.response && itemErr.response.status === 404) {
            await food.update({ last_synced_at: new Date() }).catch(() => {});
          }
        }

        // Delay de 1500ms entre productos para respetar la API de OpenFoodFacts
        await new Promise(resolve => setTimeout(resolve, 1500));
      }

      console.log(`[Cron] Smart Sync: Finalizada actualización. ${updatedCount}/${staleFoods.length} alimentos actualizados.`);
    } catch (error) {
      console.error('[Cron] Smart Sync: Error en tarea nocturna:', error.message);
    }
  }, { timezone: 'Europe/Madrid' });
};

/**
 * Automatización diaria de noticias con Gemini
 * Verifica cada minuto si ha llegado la hora de generación programada
 */
const scheduleDailyNewsAutomation = () => {
  cron.schedule('* * * * *', async () => {
    try {
      const now = Date.now();
      const status = newsAutomationService.getStatus();
      if (!status.isGenerating && status.nextRunAt && now >= new Date(status.nextRunAt).getTime()) {
        console.log('[Cron] Hora programada de creación diaria de noticias alcanzada. Iniciando Gemini...');
        await newsAutomationService.executeDailyNewsGeneration({ isManual: false });
      }
    } catch (e) {
      console.error('[Cron] Error en el cron de automatización de noticias:', e.message);
    }
  });
};



