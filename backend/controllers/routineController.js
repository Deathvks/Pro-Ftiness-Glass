/* backend/controllers/routineController.js */
import { validationResult } from 'express-validator';
import models from '../models/index.js';
import { Op } from 'sequelize';
import { addXp } from '../services/gamificationService.js';
import { deleteFile } from '../services/imageService.js';
import { emitToAdminsThrottled } from '../services/socketBus.js';
import { sanitizePlainText } from '../utils/sanitizer.js';
import {
  generateStarterRoutinesForUser,
  getStarterUpgradeStatus as fetchStarterUpgradeStatus,
  ackStarterUpgrade as markStarterUpgradeAccepted,
} from '../services/starterPlanService.js';

const {
  sequelize,
  ExerciseList,
  User,
  Friendship
} = models;

// HELPER PARA COMPROBAR ACCESO SEGURO (Evita errores de tokens o nombres de columnas)
const checkRoutineAccess = async (routine, user) => {
    // Algunos middlewares guardan como userId y otros como id
    const currentUserId = user ? (user.userId || user.id) : null;
    const isPublic = routine.is_public || routine.visibility === 'public';
    const isOwner = currentUserId && String(routine.user_id) === String(currentUserId);
    const isFriendsOnly = routine.visibility === 'friends';

    if (isPublic || isOwner) return true;

    if (isFriendsOnly && currentUserId) {
        try {
            // El modelo Friendship usa requester_id y addressee_id, no user_id y friend_id
            const friendship = await sequelize.models.Friendship.findOne({
                where: {
                    status: 'accepted',
                    [Op.or]: [
                        { requester_id: currentUserId, addressee_id: routine.user_id },
                        { requester_id: routine.user_id, addressee_id: currentUserId }
                    ]
                }
            });

            if (friendship) return true;
        } catch (err) {
            console.error("Error comprobando amistad:", err);
        }
    }
    return false;
};

// OBTENER TODAS LAS RUTINAS (Personales del usuario)
export const getAllRoutines = async (req, res, next) => {
  try {
    

    const includeBlock = [
      {
        model: sequelize.models.RoutineExercise,
        as: 'RoutineExercises',
        required: false,
        include: [
          {
            model: sequelize.models.ExerciseList,
            as: 'ExerciseList',
            required: false,
            attributes: ['image_url_start', 'image_url_end', 'images', 'video_url']
          }
        ]
      },
    ];

    const orderBlock = [
      ['folder', 'ASC'],
      ['id', 'ASC'],
      ['RoutineExercises', 'exercise_order', 'ASC'],
      ['RoutineExercises', 'id', 'ASC'],
    ];

    const formatRoutine = (routine, isFromTrainer = false) => {
      const routineJson = routine.toJSON();
      if (routineJson.RoutineExercises) {
        routineJson.RoutineExercises = routineJson.RoutineExercises.map(ex => {
          if (ex.ExerciseList) {
            if (!ex.image_url_start) ex.image_url_start = ex.ExerciseList.image_url_start;
            ex.image_url_end = ex.ExerciseList.image_url_end;
            ex.images = ex.ExerciseList.images;
            if (!ex.video_url) ex.video_url = ex.ExerciseList.video_url;
            delete ex.ExerciseList;
          }
          return ex;
        });
      }
      if (isFromTrainer) {
        routineJson.is_from_trainer = true;
        routineJson.folder = 'Entrenador Personal';
      }
      return routineJson;
    };

    // 1. Mis rutinas personales (no plantillas)
    const personalRoutines = await sequelize.models.Routine.findAll({
      where: { user_id: req.user.userId, is_trainer_template: false },
      include: includeBlock,
      order: orderBlock,
    });

    // 2. Rutinas asignadas por el entrenador
    const assignedRoutines = await sequelize.models.Routine.findAll({
      include: [
        ...includeBlock,
        {
          model: sequelize.models.User,
          as: 'AssignedClients',
          where: { id: req.user.userId },
          attributes: [],
          through: { attributes: [] }
        }
      ],
      order: orderBlock,
    });

    const routinesData = [
      ...personalRoutines.map(r => formatRoutine(r, false)),
      ...assignedRoutines.map(r => formatRoutine(r, true))
    ];

    res.set('Cache-Control', 'private, max-age=15, stale-while-revalidate=45');
    res.json(routinesData);
  } catch (error) {
    next(error);
  }
};

// OBTENER UNA RUTINA ESPECÍFICA POR ID
export const getRoutineById = async (req, res, next) => {
  try {
    // Quitamos la restricción SQL estricta para poder evaluar el "solo amigos" a través del helper
    const routine = await sequelize.models.Routine.findOne({
      where: { id: req.params.id },
      include: [
        {
          model: sequelize.models.RoutineExercise,
          as: 'RoutineExercises',
          include: [
            {
              model: sequelize.models.ExerciseList,
              as: 'ExerciseList',
              required: false,
              attributes: ['image_url_start', 'image_url_end', 'images', 'video_url']
            }
          ]
        },
        {
          model: sequelize.models.User,
          attributes: ['id', 'username', 'profile_image_url']
        }
      ],
      order: [
        ['RoutineExercises', 'exercise_order', 'ASC'],
        ['RoutineExercises', 'id', 'ASC']
      ],
    });

    if (!routine) {
      return res.status(404).json({ error: 'Rutina no encontrada.' });
    }

    // Usamos el Helper unificado para comprobar si es suya, pública o sois amigos
    const hasAccess = await checkRoutineAccess(routine, req.user);
    if (!hasAccess) {
      return res.status(403).json({ error: 'Acceso denegado. La rutina es privada o solo para amigos.' });
    }

    const routineJson = routine.toJSON();
    if (routineJson.RoutineExercises) {
      routineJson.RoutineExercises = routineJson.RoutineExercises.map(ex => {
        if (ex.ExerciseList) {
          if (!ex.image_url_start) ex.image_url_start = ex.ExerciseList.image_url_start;
          ex.image_url_end = ex.ExerciseList.image_url_end;
          ex.images = ex.ExerciseList.images;
            if (!ex.video_url) ex.video_url = ex.ExerciseList.video_url;
          delete ex.ExerciseList;
        }
        return ex;
      });
    }

    res.json(routineJson);
  } catch (error) {
    next(error);
  }
};

const processAndSaveExercises = async (
  exercises,
  routineId,
  userId,
  transaction
) => {
  if (!exercises || exercises.length === 0) {
    return;
  }

  const exercisesToCreate = await Promise.all(
    exercises.map(async (ex) => {
      let exerciseListId = ex.exercise_list_id ?? ex.exercise_id;
      let exerciseName = ex.name;
      let muscleGroup = ex.muscle_group;
      let imageUrlStart = ex.image_url_start || null;
      let videoUrl = ex.video_url || null;

      const isManual =
        ex.is_manual ||
        (typeof exerciseListId === 'string' && exerciseListId.startsWith('manual_'));

      if (isManual) {
        exerciseListId = null;
        if (!exerciseName) exerciseName = "Ejercicio Manual";
        if (!muscleGroup) muscleGroup = "Varios";
      } else if (exerciseListId && !isNaN(parseInt(exerciseListId))) {
        try {
          let exerciseFromList = await ExerciseList.findByPk(parseInt(exerciseListId), { transaction });

          if (!exerciseFromList && exerciseName) {
            exerciseFromList = await ExerciseList.findOne({
              where: { name: exerciseName },
              transaction
            });
          }

          if (exerciseFromList) {
            exerciseListId = exerciseFromList.id; 
            exerciseName = exerciseFromList.name;
            muscleGroup = exerciseFromList.muscle_group;
            if (!imageUrlStart && exerciseFromList.image_url_start) imageUrlStart = exerciseFromList.image_url_start;
            if (!videoUrl && exerciseFromList.video_url) videoUrl = exerciseFromList.video_url;
          } else {
            console.warn(`Ejercicio '${exerciseName}' no encontrado en la biblioteca bajo el ID ${exerciseListId}.`);
            exerciseListId = null; 
          }
        } catch (findError) {
          console.error(`Error buscando ExerciseList:`, findError);
          exerciseListId = null;
        }
      } else {
        exerciseListId = null;
        if (!exerciseName) {
          exerciseName = "Ejercicio Manual";
          muscleGroup = "Varios";
        }
      }

      // CORRECCIÓN APLICADA AQUÍ: Truncar para que MySQL no lance "Data too long"
      return {
        name: exerciseName ? sanitizePlainText(String(exerciseName)).substring(0, 255) : "Ejercicio Manual",
        muscle_group: muscleGroup ? sanitizePlainText(String(muscleGroup)).substring(0, 100) : "Varios",
        sets: ex.sets,
        reps: ex.reps,
        rest_seconds: ex.rest_seconds,
        image_url_start: imageUrlStart,
        video_url: videoUrl,
        exercise_list_id: exerciseListId ? parseInt(exerciseListId) : null,
        routine_id: routineId,
        superset_group_id: ex.superset_group_id,
        exercise_order: ex.exercise_order,
        reminder: ex.reminder ? sanitizePlainText(String(ex.reminder)).substring(0, 500) : null,
      };
    })
  );

  if (exercisesToCreate.length > 0) {
    await sequelize.models.RoutineExercise.bulkCreate(exercisesToCreate, { transaction });
  }
};

// CREAR UNA NUEVA RUTINA
export const createRoutine = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { name, description, is_public = false, exercises = [], image_url, folder, visibility, is_trainer_template = false } = req.body;
  const cleanName = sanitizePlainText(name);
  if (!cleanName) {
    return res.status(400).json({ error: 'El nombre de la rutina es requerido.' });
  }
  const cleanDescription = description ? sanitizePlainText(description) : null;
  const cleanFolder = folder ? sanitizePlainText(folder) : null;
  const { userId } = req.user;
  const t = await sequelize.transaction();

  try {
    const existingRoutine = await sequelize.models.Routine.findOne({
      where: { name: cleanName, user_id: userId },
      transaction: t,
    });

    if (existingRoutine) {
      await t.rollback();
      return res.status(409).json({ error: 'Ya existe una rutina con este nombre.' });
    }

    const newRoutine = await sequelize.models.Routine.create(
        {
          is_trainer_template,
        name: cleanName,
        description: cleanDescription,
        user_id: userId,
        is_public, 
        visibility: visibility || 'private', 
        folder: cleanFolder,
        downloads_count: 0,
        image_url: image_url || null
      },
      { transaction: t }
    );

    await processAndSaveExercises(exercises, newRoutine.id, userId, t);

    await t.commit();

    try {
      await addXp(userId, 20, 'Rutina creada');
    } catch (gError) {
      console.error('Error gamificación en createRoutine:', gError);
    }

    const result = await sequelize.models.Routine.findByPk(newRoutine.id, {
      include: [{ model: sequelize.models.RoutineExercise, as: 'RoutineExercises' }],
      order: [
        ['RoutineExercises', 'exercise_order', 'ASC'],
        ['RoutineExercises', 'id', 'ASC']
      ],
    });
    emitToAdminsThrottled('admin_users_updated', { userId, reason: 'routine' }, 3000);
    res.status(201).json(result);
  } catch (error) {
    await t.rollback();
    console.error("Error detallado en createRoutine:", error);
    next(error);
  }
};

// ACTUALIZAR UNA RUTINA
export const updateRoutine = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { name, description, is_public, exercises = [], image_url, folder, visibility } = req.body;
  const cleanName = sanitizePlainText(name);
  if (!cleanName) {
    return res.status(400).json({ error: 'El nombre de la rutina es requerido.' });
  }
  const cleanDescription = description !== undefined ? (description ? sanitizePlainText(description) : null) : undefined;
  const cleanFolder = folder !== undefined ? (folder ? sanitizePlainText(folder) : null) : undefined;
  const { userId } = req.user;
  const t = await sequelize.transaction();

  try {
    const existingRoutine = await sequelize.models.Routine.findOne({
      where: {
        name: cleanName,
        user_id: userId,
        id: { [Op.ne]: id },
      },
      transaction: t,
    });

    if (existingRoutine) {
      await t.rollback();
      return res.status(409).json({ error: 'Ya existe otra rutina con este nombre.' });
    }

    const routine = await sequelize.models.Routine.findOne({
      where: { id, user_id: userId },
      include: [{ model: sequelize.models.RoutineExercise, as: 'RoutineExercises' }],
      transaction: t,
    });

    if (!routine) {
      await t.rollback();
      return res.status(404).json({ error: 'Rutina no encontrada' });
    }

    const oldImageUrl = routine.image_url;

    const updateData = { name: cleanName };
    if (cleanDescription !== undefined) updateData.description = cleanDescription;
    if (cleanFolder !== undefined) updateData.folder = cleanFolder;
    if (typeof is_public !== 'undefined') updateData.is_public = is_public;
    if (typeof visibility !== 'undefined') updateData.visibility = visibility;
    if (typeof image_url !== 'undefined') updateData.image_url = image_url;


    await routine.update(updateData, { transaction: t });

    if (image_url !== undefined && oldImageUrl && oldImageUrl !== image_url) {
      if (oldImageUrl.includes('/uploads/')) {
        deleteFile(oldImageUrl);
      }
    }

    const oldExercises = routine.RoutineExercises;
    const renamedExercises = [];
    exercises.forEach((newEx) => {
      const oldEx = oldExercises.find((old) => old.id && old.id === newEx.id) ||
        oldExercises.find((old) => old.exercise_order === newEx.exercise_order && old.name === newEx.name);

      if (oldEx && oldEx.name !== newEx.name && !newEx.exercise_list_id) {
        renamedExercises.push({ oldName: oldEx.name, newName: newEx.name });
      }
    });

    await sequelize.models.RoutineExercise.destroy({ where: { routine_id: id }, transaction: t });
    await processAndSaveExercises(exercises, id, userId, t);

    if (renamedExercises.length > 0) {
      for (const rename of renamedExercises) {
        const workoutLogsForRoutine = await sequelize.models.WorkoutLog.findAll({
          where: { routine_id: id, user_id: userId },
          attributes: ['id'],
          raw: true,
          transaction: t,
        });
        const workoutLogIds = workoutLogsForRoutine.map((log) => log.id);

        if (workoutLogIds.length > 0) {
          await sequelize.models.WorkoutLogDetail.update(
            { exercise_name: rename.newName },
            {
              where: {
                workout_log_id: { [Op.in]: workoutLogIds },
                exercise_name: rename.oldName,
              },
              transaction: t,
            }
          );
        }
        await sequelize.models.PersonalRecord.update(
          { exercise_name: rename.newName },
          {
            where: { user_id: userId, exercise_name: rename.oldName },
            transaction: t,
          }
        );
      }
    }

    await t.commit();
    const result = await sequelize.models.Routine.findByPk(id, {
      include: [{ model: sequelize.models.RoutineExercise, as: 'RoutineExercises' }],
      order: [
        ['RoutineExercises', 'exercise_order', 'ASC'],
        ['RoutineExercises', 'id', 'ASC']
      ],
    });
    res.json(result);
  } catch (error) {
    await t.rollback();
    console.error("Error detallado en updateRoutine:", error);
    next(error);
  }
};

// ELIMINAR UNA RUTINA
export const deleteRoutine = async (req, res, next) => {
  const { id } = req.params;
  const { userId } = req.user;
  const t = await sequelize.transaction();

  try {
    const routine = await sequelize.models.Routine.findOne({
      where: { id, user_id: userId },
      transaction: t,
    });

    if (!routine) {
      await t.rollback();
      return res.status(404).json({ error: 'Rutina no encontrada' });
    }

    const imageUrl = routine.image_url;

    const logsToDelete = await sequelize.models.WorkoutLog.findAll({
      where: { routine_id: id, user_id: userId },
      include: [{ model: sequelize.models.WorkoutLogDetail, as: 'WorkoutLogDetails' }],
      transaction: t,
    });
    const detailsToDelete = logsToDelete.flatMap((log) => log.WorkoutLogDetails);
    const affectedExercises = [
      ...new Set(detailsToDelete.map((d) => d.exercise_name)),
    ];

    await routine.destroy({ transaction: t });

    if (imageUrl && imageUrl.includes('/uploads/')) {
      deleteFile(imageUrl);
    }

    for (const exerciseName of affectedExercises) {
      const currentPR = await sequelize.models.PersonalRecord.findOne({
        where: { user_id: userId, exercise_name: exerciseName },
        transaction: t,
      });

      if (currentPR) {
        const newBestLogDetail = await sequelize.models.WorkoutLogDetail.findOne({
          include: [
            {
              model: sequelize.models.WorkoutLog,
              as: 'WorkoutLog',
              where: { user_id: userId },
              attributes: [],
            },
          ],
          where: { exercise_name: exerciseName },
          order: [['best_set_weight', 'DESC']],
          transaction: t,
        });

        if (newBestLogDetail) {
          const newBestWorkout = await sequelize.models.WorkoutLog.findByPk(
            newBestLogDetail.workout_log_id,
            { attributes: ['workout_date'], transaction: t }
          );
          currentPR.weight_kg = newBestLogDetail.best_set_weight;
          currentPR.date = newBestWorkout.workout_date;
          await currentPR.save({ transaction: t });
        } else {
          await currentPR.destroy({ transaction: t });
        }
      }
    }

    await t.commit();
    res.json({
      message: 'Rutina y su historial eliminados, récords recalculados.',
    });
  } catch (error) {
    await t.rollback();
    next(error);
  }
};

export const deleteAllRoutines = async (req, res, next) => {
  const { userId } = req.user;
  const t = await sequelize.transaction();

  try {
    const routines = await sequelize.models.Routine.findAll({
      where: { user_id: userId },
      transaction: t,
    });

    if (!routines || routines.length === 0) {
      await t.rollback();
      return res.status(200).json({ message: 'No hay rutinas para eliminar.' });
    }

    for (const routine of routines) {
      const logsToDelete = await sequelize.models.WorkoutLog.findAll({
        where: { routine_id: routine.id, user_id: userId },
        transaction: t
      });
      
      for (const log of logsToDelete) {
        await sequelize.models.WorkoutLogSet.destroy({
          where: {
            log_detail_id: (
              await sequelize.models.WorkoutLogDetail.findAll({
                where: { workout_log_id: log.id },
                transaction: t,
              })
            ).map(detail => detail.id),
          },
          transaction: t,
        });
        await sequelize.models.WorkoutLogDetail.destroy({ where: { workout_log_id: log.id }, transaction: t });
        await log.destroy({ transaction: t });
      }

      await sequelize.models.RoutineExercise.destroy({
        where: { routine_id: routine.id },
        transaction: t,
      });

      await routine.destroy({ transaction: t });
    }
    
    await t.commit();
    res.json({ message: 'Todas las rutinas han sido eliminadas' });
  } catch (error) {
    await t.rollback();
    next(error);
  }
};

// --- NUEVOS MÉTODOS SOCIALES PARA RUTINAS ---

// CAMBIAR ESTADO PÚBLICO/PRIVADO
export const togglePublicStatus = async (req, res, next) => {
  const { id } = req.params;
  const { userId } = req.user;

  try {
    const routine = await sequelize.models.Routine.findOne({
      where: { id, user_id: userId }
    });

    if (!routine) return res.status(404).json({ error: 'Rutina no encontrada' });

    if (routine.is_trainer_template) {
      return res.status(403).json({ error: 'Las rutinas de entrenador no pueden hacerse públicas.' });
    }

    routine.is_public = !routine.is_public;
    if (routine.is_public) {
       routine.visibility = 'public';
    } else {
       routine.visibility = 'private';
    }

    await routine.save();

    res.json({ success: true, is_public: routine.is_public, visibility: routine.visibility });
  } catch (error) {
    next(error);
  }
};

// OBTENER RUTINAS PÚBLICAS (COMUNIDAD)
export const getPublicRoutines = async (req, res, next) => {
  try {
    const { sort = 'popular', query } = req.query;

    const whereClause = { 
       [Op.or]: [
          { is_public: true },
          { visibility: 'public' }
       ]
    };

    if (query) {
      whereClause.name = { [Op.like]: `%${query}%` };
    }

    const order = sort === 'recent'
      ? [['created_at', 'DESC']]
      : [['downloads_count', 'DESC']];

    const routines = await sequelize.models.Routine.findAll({
      where: whereClause,
      include: [
        {
          model: User,
          attributes: ['id', 'username', 'profile_image_url']
        },
        {
          model: sequelize.models.RoutineExercise,
          as: 'RoutineExercises',
          attributes: ['name', 'muscle_group']
        }
      ],
      order,
      limit: 50
    });
    res.json(routines);
  } catch (error) {
    next(error);
  }
};

// OBTENER RUTINA PÚBLICA POR ID (Para vista previa)
export const getPublicRoutineById = async (req, res, next) => {
  try {
    const routine = await sequelize.models.Routine.findByPk(req.params.id, {
      include: [
        {
          model: sequelize.models.RoutineExercise,
          as: 'RoutineExercises',
          include: [
            {
              model: sequelize.models.ExerciseList,
              attributes: ['image_url_start', 'image_url_end', 'images', 'video_url']
            }
          ]
        },
        {
          model: User,
          attributes: ['id', 'username', 'profile_image_url']
        }
      ],
      order: [
        ['RoutineExercises', 'exercise_order', 'ASC'],
        ['RoutineExercises', 'id', 'ASC']
      ],
    });

    if (!routine) {
      return res.status(404).json({ error: 'Rutina no encontrada.' });
    }

    // Usamos el Helper
    const hasAccess = await checkRoutineAccess(routine, req.user);

    if (!hasAccess) {
      return res.status(403).json({ error: 'No tienes permiso para ver esta rutina. Es privada o solo para amigos.' });
    }

    // Transformar los datos
    const routineData = routine.toJSON();
    routineData.creatorName = routineData.User ? routineData.User.username : 'Usuario Desconocido';
    routineData.creatorProfileImage = routineData.User ? routineData.User.profile_image_url : null;
    
    // Si el ejercicio no tiene imagen propia, le asignamos la del ExerciseList global
    routineData.exercises = routineData.RoutineExercises.map(ex => {
      if (ex.ExerciseList) {
          if (!ex.image_url_start) ex.image_url_start = ex.ExerciseList.image_url_start;
          if (!ex.video_url) ex.video_url = ex.ExerciseList.video_url; 
          ex.image_url_end = ex.ExerciseList.image_url_end; 
          ex.images = ex.ExerciseList.images;
            if (!ex.video_url) ex.video_url = ex.ExerciseList.video_url;
      }
      // <-- AÑADIDO: Ocultar recordatorios privados de la vista social
      delete ex.reminder; 
      return ex;
    });

    res.json(routineData);
  } catch (error) {
    next(error);
  }
};

// DESCARGAR (COPIAR) RUTINA DE OTRO USUARIO
export const downloadRoutine = async (req, res, next) => {
  const { id } = req.params;
  const { folder } = req.body; 
  const currentUserId = req.user ? (req.user.userId || req.user.id) : null;
  const t = await sequelize.transaction();

  try {
    const sourceRoutine = await sequelize.models.Routine.findByPk(id, {
      include: [{ model: sequelize.models.RoutineExercise, as: 'RoutineExercises' }],
      transaction: t
    });

    if (!sourceRoutine) {
      await t.rollback();
      return res.status(404).json({ error: 'Rutina original no encontrada' });
    }

    // Usamos el Helper
    const hasAccess = await checkRoutineAccess(sourceRoutine, req.user);

    if (!hasAccess) {
      await t.rollback();
      return res.status(403).json({ error: 'Esta rutina es privada o no tienes permiso para importarla.' });
    }

    // Validar si ya tiene (Copia) en el nombre para no duplicarlo
    let newRoutineName = sourceRoutine.name;
    if (!newRoutineName.endsWith(' (Copia)')) {
        newRoutineName += ' (Copia)';
    }

    // Comprobar si ya existe una rutina con este nombre para evitar duplicados
    const existingRoutine = await sequelize.models.Routine.findOne({
      where: { name: newRoutineName, user_id: currentUserId },
      transaction: t
    });

    if (existingRoutine) {
      await t.rollback();
      return res.status(409).json({ error: 'Ya tienes esta rutina importada. Elimínala si deseas volver a descargarla.' });
    }

    const newRoutine = await sequelize.models.Routine.create({
      name: newRoutineName,
      description: sourceRoutine.description,
      user_id: currentUserId,
      is_public: false,
      visibility: 'private',
      folder: folder || null, 
      downloads_count: 0,
      image_url: sourceRoutine.image_url 
    }, { transaction: t });

    const sortedSourceExercises = (sourceRoutine.RoutineExercises || []).slice().sort(
      (a, b) => (a.exercise_order ?? 0) - (b.exercise_order ?? 0)
    );

    const exercisesToCopy = sortedSourceExercises.map((ex, idx) => ({
      exercise_list_id: ex.exercise_list_id,
      name: ex.name,
      muscle_group: ex.muscle_group,
      sets: ex.sets,
      reps: ex.reps,
      rest_seconds: ex.rest_seconds,
      video_url: ex.video_url,
      image_url_start: ex.image_url_start,
      superset_group_id: ex.superset_group_id,
      exercise_order: idx,
      is_manual: ex.exercise_list_id === null,
      reminder: null // <-- AÑADIDO: No copiamos las metas de otras personas
    }));

    await processAndSaveExercises(exercisesToCopy, newRoutine.id, currentUserId, t);

    if (String(sourceRoutine.user_id) !== String(currentUserId)) {
      await sourceRoutine.increment('downloads_count', { transaction: t });
      try {
        await addXp(sourceRoutine.user_id, 5, `Tu rutina "${sourceRoutine.name}" fue descargada`);
      } catch (ignore) { }
    }

    await t.commit();
    res.json({ success: true, message: 'Rutina descargada con éxito', newRoutineId: newRoutine.id });

  } catch (error) {
    await t.rollback();
    next(error);
  }
};

export const generateStarterPlan = async (req, res, next) => {
  try {
    const userId = req.user.userId || req.user.id;
    const { goal } = req.body || {};
    const result = await generateStarterRoutinesForUser(userId, goal);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const getStarterUpgradeStatus = async (req, res, next) => {
  try {
    const userId = req.user.userId || req.user.id;
    const status = await fetchStarterUpgradeStatus(userId);
    res.json(status);
  } catch (error) {
    next(error);
  }
};

export const ackStarterUpgradeNotice = async (req, res, next) => {
  try {
    const userId = req.user.userId || req.user.id;
    const result = await markStarterUpgradeAccepted(userId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

const routineController = {
  getAllRoutines,
  getRoutineById,
  createRoutine,
  updateRoutine,
  deleteRoutine,
  deleteAllRoutines,
  togglePublicStatus,
  getPublicRoutines,
  getPublicRoutineById,
  downloadRoutine,
  generateStarterPlan,
  getStarterUpgradeStatus,
  ackStarterUpgradeNotice
};

export default routineController;
