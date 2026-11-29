/* backend/controllers/trainerController.js */
import models from '../models/index.js';
import { Op } from 'sequelize';
import { createNotification } from '../services/notificationService.js';
import { sendCoachingLinkedEmail } from '../services/emailService.js';

const { User } = models;

const generateUniqueUsername = async (name, surname1, surname2) => {
    let base = (name.charAt(0) + surname1.substring(0, 3) + surname2.substring(0, 3)).toLowerCase();
    // Quitar acentos y caracteres raros
    base = base.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
    
    let username = base;
    let counter = 1;
    let exists = true;
    
    while (exists) {
        const user = await User.findOne({ where: { username } });
        if (user) {
            username = `${base}${counter}`;
            counter++;
        } else {
            exists = false;
        }
    }
    return username;
};

export const registerClient = async (req, res) => {
    try {
        const { name, surname1, surname2 } = req.body;
        
        if (!name || !surname1 || !surname2) {
            return res.status(400).json({ error: 'Nombre y dos apellidos son requeridos.' });
        }

        const fullName = `${name} ${surname1} ${surname2}`.trim();
        const username = await generateUniqueUsername(name, surname1, surname2);
        const defaultPassword = '123456';
        const dummyEmail = `${username}@profitnessglass.internal`; // Needed because email is unique and required

        const newClient = await User.create({
            name: fullName,
            username: username,
            email: dummyEmail, 
            password_hash: defaultPassword, 
            role: 'trainee',
            trainer_id: req.user.userId,
            force_password_reset: true,
            is_verified: true
        });

        return res.status(201).json({
            message: 'Cliente creado correctamente.',
            tempPassword: defaultPassword,
            client: {
                id: newClient.id,
                name: newClient.name,
                username: newClient.username,
                createdAt: newClient.created_at || newClient.createdAt
            }
        });
    } catch (error) {
        console.error('Error registerClient:', error);
        return res.status(500).json({ error: 'Error interno del servidor.' });
    }
};

export const getClients = async (req, res) => {
    try {
        const { WorkoutLog } = models;

        const clients = await User.findAll({
            where: {
                trainer_id: req.user.userId
            },
            // El panel solo necesita estos campos; no cargar columnas de
            // credenciales, preferencias y datos de cuenta en cada visita.
            attributes: [
                'id', 'name', 'username', 'lastSeen', ['created_at', 'createdAt'], 'profile_image_url',
                'height', 'age', 'gender', 'goal', 'activity_level',
                'anamnesis_data', 'role', 'email'
            ],
            include: [{
                association: 'BodyWeightLogs',
                attributes: ['weight_kg'],
                separate: true,
                limit: 1,
                order: [['log_date', 'DESC'], ['id', 'DESC']]
            }]
        });

        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const startOf7d = new Date(startOfDay);
        startOf7d.setDate(startOf7d.getDate() - 6);
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        const clientIds = clients.map(c => c.id);
        const [lastWorkoutRows, recent7dRows] = clientIds.length > 0
            ? await Promise.all([
                WorkoutLog.findAll({
                    where: { user_id: clientIds },
                    attributes: [
                        'user_id',
                        [models.sequelize.fn('MAX', models.sequelize.col('workout_date')), 'lastWorkoutDate'],
                    ],
                    group: ['user_id'],
                    raw: true,
                }),
                WorkoutLog.findAll({
                    where: {
                        user_id: clientIds,
                        workout_date: { [Op.between]: [startOf7d, endOfDay] },
                    },
                    attributes: ['user_id', 'workout_date'],
                    raw: true,
                }),
            ])
            : [[], []];

        const lastWorkoutByUser = new Map();
        for (const row of lastWorkoutRows) {
            if (row.lastWorkoutDate) {
                lastWorkoutByUser.set(row.user_id, new Date(row.lastWorkoutDate));
            }
        }

        const usersWhoTrainedToday = new Set();
        const weeklyDaysByUser = new Map();
        for (const row of recent7dRows) {
            const dt = new Date(row.workout_date);
            if (Number.isNaN(dt.getTime())) continue;
            if (dt >= startOfDay) {
                usersWhoTrainedToday.add(row.user_id);
            }
            const dayKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
            if (!weeklyDaysByUser.has(row.user_id)) weeklyDaysByUser.set(row.user_id, new Set());
            weeklyDaysByUser.get(row.user_id).add(dayKey);
        }

        const calcDayDiff = (fromDate) => {
            if (!fromDate || Number.isNaN(fromDate.getTime())) return null;
            const target = new Date(fromDate);
            target.setHours(0, 0, 0, 0);
            return Math.max(0, Math.round((startOfDay.getTime() - target.getTime()) / 86400000));
        };

        const formattedClients = clients.map(client => {
            const data = client.anamnesis_data || {};
            const isComplete = Object.keys(data).length > 5;
            const isActive = client.role === 'trainee';
            const lastWorkoutDt = lastWorkoutByUser.get(client.id) || null;
            const daysSinceLastWorkout = calcDayDiff(lastWorkoutDt);
            const workoutsLast7d = weeklyDaysByUser.get(client.id)?.size || 0;
            const plannedDaysPerWeek = Array.isArray(data.trainingDays) ? data.trainingDays.length : 0;
            const createdRaw = client.created_at || client.createdAt;
            const daysSinceSignup = createdRaw ? (calcDayDiff(new Date(createdRaw)) ?? 0) : 0;

            const alerts = [];
            let adherenceStatus = 'on_track';

            if (isActive) {
                if (daysSinceLastWorkout !== null && daysSinceLastWorkout >= 7) {
                    adherenceStatus = 'critical';
                    alerts.push(`Sin entrenar hace ${daysSinceLastWorkout} días`);
                } else if (daysSinceLastWorkout === null && daysSinceSignup >= 3) {
                    adherenceStatus = 'critical';
                    alerts.push('Sin entrenamientos registrados');
                } else if (daysSinceLastWorkout !== null && daysSinceLastWorkout >= 3) {
                    adherenceStatus = 'warning';
                    alerts.push(`Lleva ${daysSinceLastWorkout} días sin entrenar`);
                }

                if (!isComplete) {
                    if (adherenceStatus === 'on_track') adherenceStatus = 'warning';
                    alerts.push('Cuestionario pendiente');
                }

                if (
                    plannedDaysPerWeek > 0 &&
                    workoutsLast7d < Math.max(1, plannedDaysPerWeek - 1) &&
                    daysSinceSignup >= 7 &&
                    daysSinceLastWorkout !== null &&
                    daysSinceLastWorkout < 7
                ) {
                    if (adherenceStatus === 'on_track') adherenceStatus = 'warning';
                    alerts.push(`Adherencia ${workoutsLast7d}/${plannedDaysPerWeek} esta semana`);
                }
            }

            return {
                id: client.id,
                name: client.name,
                username: client.username,
                lastSeen: client.lastSeen,
                createdAt: createdRaw,
                profile_image_url: client.profile_image_url,
                role: client.role === 'admin' ? 'user' : client.role,
                weight: client.BodyWeightLogs?.[0]?.weight_kg ?? null,
                height: client.height,
                age: client.age,
                gender: client.gender,
                goal: client.goal,
                activity_level: client.activity_level,
                isAnamnesisComplete: isComplete,
                anamnesisData: data,
                isActive,
                trainedToday: usersWhoTrainedToday.has(client.id),
                lastWorkoutDate: lastWorkoutDt ? lastWorkoutDt.toISOString() : null,
                daysSinceLastWorkout,
                workoutsLast7d,
                plannedDaysPerWeek,
                adherenceStatus,
                alerts,
                isLinked: client.email && !client.email.endsWith('@profitnessglass.internal')
            };
        });

        return res.json(formattedClients);
    } catch (error) {
        console.error('Error getClients:', error);
        return res.status(500).json({ error: 'Error al obtener clientes.' });
    }
};

export const saveAnamnesis = async (req, res) => {
    try {
        const { clientId } = req.params;
        const { anamnesisData } = req.body;

        const client = await User.findOne({
            where: {
                id: clientId,
                trainer_id: req.user.userId
            }
        });

        if (!client) {
            return res.status(404).json({ error: 'Cliente no encontrado o no autorizado.' });
        }

        const currentData = client.anamnesis_data || {};
        const mergedData = { ...currentData, ...anamnesisData };

        client.anamnesis_data = mergedData;
        await client.save();

        return res.json({ message: 'Datos guardados correctamente.', data: mergedData });
    } catch (error) {
        console.error('Error saveAnamnesis:', error);
        return res.status(500).json({ error: 'Error al guardar cuestionario.' });
    }
};

export const updateClient = async (req, res) => {
    try {
        const { clientId } = req.params;
        const { name, anamnesisData } = req.body;

        const client = await User.findOne({
            where: {
                id: clientId,
                trainer_id: req.user.userId
            }
        });

        if (!client) {
            return res.status(404).json({ error: 'Cliente no encontrado o no autorizado.' });
        }

        if (name) client.name = name;
        if (anamnesisData) {
            const currentData = client.anamnesis_data || {};
            client.anamnesis_data = { ...currentData, ...anamnesisData };
        }

        await client.save();
        return res.json({ message: 'Cliente actualizado correctamente.', client: { id: client.id, name: client.name, username: client.username, anamnesisData: client.anamnesis_data }});
    } catch (error) {
        console.error('Error updateClient:', error);
        return res.status(500).json({ error: 'Error al actualizar cliente.' });
    }
};

export const deleteClient = async (req, res) => {
    try {
        const { clientId } = req.params;

        const client = await User.findOne({
            where: {
                id: clientId,
                trainer_id: req.user.userId
            }
        });

        if (!client) {
            return res.status(404).json({ error: 'Cliente no encontrado o no autorizado.' });
        }

        if (client.email && !client.email.endsWith('@profitnessglass.internal')) {
            client.trainer_id = null;
            client.role = 'user';
        client.trainer_id = null;
        await client.save();
            return res.json({ message: 'El usuario ya existía en la app. Se ha desvinculado de tu asesoría correctamente.' });
        }

        await client.destroy();
        return res.json({ message: 'Cliente eliminado correctamente.' });
    } catch (error) {
        console.error('Error deleteClient:', error);
        return res.status(500).json({ error: 'Error al eliminar cliente.' });
    }
};

export const searchUsers = async (req, res) => {
    try {
        const { q } = req.query;

        let whereClause = {
            trainer_id: null,
            role: 'user'
        };

        if (q && q.trim().length >= 3) {
            whereClause[Op.or] = [
                { username: { [Op.like]: `%${q}%` } },
                { name: { [Op.like]: `%${q}%` } },
                { email: { [Op.like]: `%${q}%` } }
            ];
        }

        const users = await User.findAll({
            where: whereClause,
            attributes: ['id', 'username', 'name', 'email', 'profile_image_url'],
            limit: q && q.trim().length >= 3 ? 10 : 50,
            order: [['created_at', 'DESC']]
        });

        return res.json(users);
    } catch (error) {
        console.error('Error searchUsers:', error);
        return res.status(500).json({ error: 'Error interno del servidor.' });
    }
};

export const linkClient = async (req, res) => {
    try {
        const { clientId } = req.params;
        const user = await User.findOne({ 
            where: { 
                id: clientId, role: 'user'
            } 
        });
        
        if (!user) {
            return res.status(404).json({ error: 'Usuario no encontrado o ya vinculado.' });
        }

        user.trainer_id = req.user.userId;
        user.role = 'trainee';
        await user.save();

        // Obtener el nombre del entrenador
        const trainer = await User.findByPk(req.user.userId);
        const trainerName = trainer ? trainer.name : 'Un entrenador';

        // 1. In-App Notification (which auto-triggers Push)
        await createNotification(user.id, {
            type: 'coaching_added',
            title: '¡Nueva Asesoría!',
            message: `${trainerName} te ha añadido a su asesoría.`,
            data: { url: '/asesoria' }
        });

        // 2. Enviar email (si tiene correo real)
        if (user.email && !user.email.endsWith('@profitnessglass.internal')) {
            await sendCoachingLinkedEmail(user.email);
        }

        return res.json({ message: 'Usuario vinculado exitosamente.' });
    } catch (error) {
        console.error('Error linkClient:', error);
        return res.status(500).json({ error: 'Error interno del servidor.' });
    }
};

export const unlinkClient = async (req, res) => {
    try {
        const { clientId } = req.params;
        const client = await User.findOne({
            where: {
                id: clientId,
                trainer_id: req.user.userId
            }
        });

        if (!client) {
            return res.status(404).json({ error: 'Cliente no encontrado o no autorizado.' });
        }

        client.role = 'user';
        await client.save();

        return res.json({ message: 'Cliente dado de baja correctamente.' });
    } catch (error) {
        console.error('Error unlinkClient:', error);
        return res.status(500).json({ error: 'Error al dar de baja al cliente.' });
    }
};

export const getClientWorkouts = async (req, res) => {
    try {
        const { clientId } = req.params;
        const { WorkoutLog, WorkoutLogDetail, WorkoutLogSet } = models;

        // Verify the client belongs to the trainer
        const client = await User.findOne({
            where: {
                id: clientId,
                trainer_id: req.user.userId
            }
        });

        if (!client) {
            return res.status(404).json({ error: 'Cliente no encontrado o no autorizado.' });
        }

        const history = await WorkoutLog.findAll({
            where: { user_id: clientId },
            include: [{
                model: WorkoutLogDetail,
                as: 'WorkoutLogDetails',
                include: [{
                    model: WorkoutLogSet,
                    as: 'WorkoutLogSets',
                    order: [['set_number', 'ASC']],
                }],
                order: [['id', 'ASC']],
            }],
            order: [['workout_date', 'DESC']],
        });

        const plainHistory = history.map(log => log.get({ plain: true }));

        // Opcional: calcular 1RM
        plainHistory.forEach(log => {
            if (log.WorkoutLogDetails) {
                log.WorkoutLogDetails.forEach(detail => {
                    if (detail.WorkoutLogSets) {
                        detail.WorkoutLogSets.forEach(set => {
                            const weightNum = parseFloat(set.weight_kg);
                            const repsNum = parseInt(set.reps, 10);
                            let estimated1RM = 0;
                            if (!isNaN(weightNum) && !isNaN(repsNum) && weightNum > 0 && repsNum > 0) {
                                estimated1RM = Math.round((weightNum * (1 + repsNum / 30)) * 100) / 100;
                            }
                            set.estimated1RM = estimated1RM;
                        });
                    }
                });
            }
        });

        return res.json(plainHistory);
    } catch (error) {
        console.error('Error getClientWorkouts:', error);
        return res.status(500).json({ error: 'Error al obtener los entrenamientos del cliente.' });
    }
};

// --- RUTINAS DEL ENTRENADOR ---

export const getTrainerRoutines = async (req, res) => {
  try {
    const routines = await models.Routine.findAll({
      where: { user_id: req.user.userId, is_trainer_template: true },
      include: [
        {
          model: models.RoutineExercise,
          as: 'RoutineExercises',
          required: false,
          include: [
            {
              model: models.ExerciseList,
              as: 'ExerciseList',
              required: false,
              attributes: ['image_url_start', 'image_url_end', 'images']
            }
          ]
        },
        {
          model: models.User,
          as: 'AssignedClients',
          attributes: ['id', 'name', 'username', 'profile_image_url'],
          through: { attributes: ['assigned_at'] }
        }
      ],
      order: [
        ['folder', 'ASC'],
        ['id', 'ASC'],
        ['RoutineExercises', 'exercise_order', 'ASC']
      ]
    });
    
    // Normalizar imágenes
    const routinesData = routines.map(routine => {
      const routineJson = routine.toJSON();
      if (routineJson.RoutineExercises) {
        routineJson.RoutineExercises = routineJson.RoutineExercises.map(ex => {
          if (ex.ExerciseList) {
            if (!ex.image_url_start) ex.image_url_start = ex.ExerciseList.image_url_start;
            ex.image_url_end = ex.ExerciseList.image_url_end;
            ex.images = ex.ExerciseList.images;
            delete ex.ExerciseList;
          }
          return ex;
        });
      }
      return routineJson;
    });

    res.json(routinesData);
  } catch (error) {
    console.error('Error fetching trainer routines:', error);
    res.status(500).json({ error: 'Error obteniendo rutinas' });
  }
};

export const createTrainerRoutine = async (req, res) => {
  // Lo implementaremos redirigiendo al RoutineEditor con un flag. 
  // No necesitamos un POST en trainerController si el RoutineEditor hace POST a /api/routines con is_trainer_template.
};

export const assignTrainerRoutine = async (req, res) => {
  try {
    const { routineId } = req.params;
    const { clientIds } = req.body; // Array de IDs de clientes

    const routine = await models.Routine.findOne({
      where: { id: routineId, user_id: req.user.userId, is_trainer_template: true }
    });
    if (!routine) return res.status(404).json({ error: 'Rutina no encontrada' });

    // Validar que los clientes pertenecen a este entrenador (tienen trainer_id = req.user.userId)
    const validClients = await models.User.findAll({
      where: { id: clientIds, trainer_id: req.user.userId }
    });
    
    const validClientIds = validClients.map(c => c.id);

    // Si queremos reemplazar todas las asignaciones o añadir: usaremos setAssignedClients
    // pero tal vez sea mejor hacer bulkCreate para mantener el history, o setAssignedClients de Sequelize
    await routine.setAssignedClients(validClientIds);

    res.json({ success: true, message: 'Rutina asignada correctamente' });
  } catch (error) {
    console.error('Error assigning routine:', error);
    res.status(500).json({ error: 'Error al asignar rutina' });
  }
};

export const unassignTrainerRoutine = async (req, res) => {
  try {
    const { routineId, clientId } = req.params;

    const routine = await models.Routine.findOne({
      where: { id: routineId, user_id: req.user.userId, is_trainer_template: true }
    });
    if (!routine) return res.status(404).json({ error: 'Rutina no encontrada' });

    await routine.removeAssignedClient(clientId);
    res.json({ success: true });
  } catch (error) {
    console.error('Error unassigning routine:', error);
    res.status(500).json({ error: 'Error al desasignar rutina' });
  }
};

export const getClientProgress = async (req, res) => {
  try {
    const { clientId } = req.params;
    const {
      BodyWeightLog,
      BodyMeasurementLog,
      NutritionLog,
      WaterLog,
      PersonalRecord,
    } = models;

    const client = await User.findOne({
      where: { id: clientId, trainer_id: req.user.userId },
      attributes: ['id', 'trainer_notes'],
    });

    if (!client) {
      return res.status(404).json({ error: 'Cliente no encontrado o no autorizado.' });
    }

    const cutoff30 = new Date();
    cutoff30.setDate(cutoff30.getDate() - 30);
    const cutoff30Str = cutoff30.toISOString().slice(0, 10);

    const [bodyWeight, bodyMeasurements, nutritionLogs, waterLogs, personalRecords] = await Promise.all([
      BodyWeightLog.findAll({
        where: { user_id: clientId },
        order: [['log_date', 'ASC'], ['id', 'ASC']],
        raw: true,
      }),
      BodyMeasurementLog.findAll({
        where: { user_id: clientId },
        order: [['log_date', 'ASC'], ['id', 'ASC']],
        raw: true,
      }),
      NutritionLog.findAll({
        where: { user_id: clientId, log_date: { [Op.gte]: cutoff30Str } },
        order: [['log_date', 'DESC'], ['id', 'DESC']],
        raw: true,
      }),
      WaterLog.findAll({
        where: { user_id: clientId, log_date: { [Op.gte]: cutoff30Str } },
        order: [['log_date', 'DESC']],
        raw: true,
      }),
      PersonalRecord.findAll({
        where: { user_id: clientId },
        order: [['date', 'DESC'], ['id', 'DESC']],
        raw: true,
      }),
    ]);

    return res.json({
      trainerNotes: client.trainer_notes || '',
      bodyWeight,
      bodyMeasurements,
      nutritionLogs,
      waterLogs,
      personalRecords,
    });
  } catch (error) {
    console.error('Error getClientProgress:', error);
    return res.status(500).json({ error: 'Error al obtener la evolución del cliente.' });
  }
};

export const saveClientNotes = async (req, res) => {
  try {
    const { clientId } = req.params;
    const rawNotes = req.body?.notes;
    const notes = typeof rawNotes === 'string' ? rawNotes.slice(0, 20000) : '';

    const client = await User.findOne({
      where: { id: clientId, trainer_id: req.user.userId },
      attributes: ['id', 'trainer_notes'],
    });

    if (!client) {
      return res.status(404).json({ error: 'Cliente no encontrado o no autorizado.' });
    }

    client.trainer_notes = notes;
    await client.save();

    return res.json({ success: true, trainerNotes: client.trainer_notes || '' });
  } catch (error) {
    console.error('Error saveClientNotes:', error);
    return res.status(500).json({ error: 'Error al guardar las notas privadas.' });
  }
};

export const duplicateTrainerRoutine = async (req, res) => {
  try {
    const { routineId } = req.params;
    const { name, clientId, replaceAssignment = false } = req.body || {};

    const source = await models.Routine.findOne({
      where: { id: routineId, user_id: req.user.userId, is_trainer_template: true },
      include: [
        {
          model: models.RoutineExercise,
          as: 'RoutineExercises',
          required: false,
        },
      ],
    });

    if (!source) {
      return res.status(404).json({ error: 'Rutina no encontrada.' });
    }

    let targetClient = null;
    if (clientId != null && clientId !== '') {
      targetClient = await User.findOne({
        where: { id: clientId, trainer_id: req.user.userId },
        attributes: ['id', 'name', 'username', 'profile_image_url'],
      });
      if (!targetClient) {
        return res.status(404).json({ error: 'Cliente no encontrado o no autorizado.' });
      }
    }

    const customName = typeof name === 'string' ? name.trim().slice(0, 255) : '';
    const clientFirstName = targetClient?.name ? targetClient.name.split(' ')[0] : '';
    const newName = customName || (clientFirstName ? `${source.name} (${clientFirstName})` : `${source.name} (Copia)`);

    const createdId = await models.sequelize.transaction(async (transaction) => {
      const duplicated = await models.Routine.create(
        {
          user_id: req.user.userId,
          name: newName,
          description: source.description,
          image_url: source.image_url,
          folder: source.folder,
          is_public: false,
          visibility: 'private',
          downloads_count: 0,
          is_trainer_template: true,
        },
        { transaction }
      );

      const sortedExercises = [...(source.RoutineExercises || [])].sort(
        (a, b) => (a.exercise_order || 0) - (b.exercise_order || 0)
      );

      if (sortedExercises.length > 0) {
        await models.RoutineExercise.bulkCreate(
          sortedExercises.map((ex, idx) => ({
            routine_id: duplicated.id,
            exercise_list_id: ex.exercise_list_id || null,
            name: ex.name,
            muscle_group: ex.muscle_group || null,
            sets: ex.sets,
            reps: ex.reps,
            superset_group_id: ex.superset_group_id || null,
            exercise_order: ex.exercise_order ?? idx,
            rest_seconds: ex.rest_seconds ?? 60,
            image_url_start: ex.image_url_start || null,
            video_url: ex.video_url || null,
            reminder: ex.reminder || null,
          })),
          { transaction }
        );
      }

      if (targetClient) {
        await duplicated.setAssignedClients([targetClient.id], { transaction });
        if (replaceAssignment) {
          await source.removeAssignedClient(targetClient.id, { transaction });
        }
      }

      return duplicated.id;
    });

    const hydrated = await models.Routine.findByPk(createdId, {
      include: [
        {
          model: models.RoutineExercise,
          as: 'RoutineExercises',
          required: false,
          include: [
            {
              model: models.ExerciseList,
              as: 'ExerciseList',
              required: false,
              attributes: ['image_url_start', 'image_url_end', 'images'],
            },
          ],
        },
        {
          model: models.User,
          as: 'AssignedClients',
          attributes: ['id', 'name', 'username', 'profile_image_url'],
          through: { attributes: ['assigned_at'] },
        },
      ],
      order: [['RoutineExercises', 'exercise_order', 'ASC']],
    });

    const routineJson = hydrated.toJSON();
    if (routineJson.RoutineExercises) {
      routineJson.RoutineExercises = routineJson.RoutineExercises.map((ex) => {
        if (ex.ExerciseList) {
          if (!ex.image_url_start) ex.image_url_start = ex.ExerciseList.image_url_start;
          ex.image_url_end = ex.ExerciseList.image_url_end;
          ex.images = ex.ExerciseList.images;
          delete ex.ExerciseList;
        }
        return ex;
      });
    }

    return res.status(201).json({
      message: 'Rutina duplicada correctamente.',
      routine: routineJson,
    });
  } catch (error) {
    console.error('Error duplicateTrainerRoutine:', error);
    return res.status(500).json({ error: 'Error al duplicar la rutina.' });
  }
};
