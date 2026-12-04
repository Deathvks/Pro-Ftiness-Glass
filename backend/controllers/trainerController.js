/* backend/controllers/trainerController.js */
import models from '../models/index.js';
import { Op } from 'sequelize';
import { createNotification } from '../services/notificationService.js';
import { sendCoachingLinkedEmail } from '../services/emailService.js';
import { recordLeadAssignmentEvent } from '../services/leadRouterService.js';
import { emitToAdminsThrottled } from '../services/socketBus.js';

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
            lead_trainer_id: null,
            assignment_source: 'manual',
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
                createdAt: newClient.created_at || newClient.createdAt || newClient.getDataValue?.('created_at') || new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Error registerClient:', error);
        return res.status(500).json({ error: 'Error interno del servidor.' });
    }
};

export const buildTrainerClientsWithAdherence = async (trainerId) => {
    const { WorkoutLog } = models;

    const clients = await User.findAll({
        where: {
            trainer_id: trainerId
        },
        // El panel solo necesita estos campos; no cargar columnas de
        // credenciales, preferencias y datos de cuenta en cada visita.
        attributes: [
            'id', 'name', 'username', 'lastSeen', 'created_at', 'profile_image_url',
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

    return clients.map(client => {
        const plain = client.get({ plain: true });
        const data = plain.anamnesis_data || {};
        const isComplete = Object.keys(data).length > 5;
        const isActive = plain.role === 'trainee';
        const lastWorkoutDt = lastWorkoutByUser.get(plain.id) || null;
        const daysSinceLastWorkout = calcDayDiff(lastWorkoutDt);
        const workoutsLast7d = weeklyDaysByUser.get(plain.id)?.size || 0;
        const plannedDaysPerWeek = Array.isArray(data.trainingDays) ? data.trainingDays.length : 0;
        const createdRaw = plain.created_at || plain.createdAt || client.getDataValue?.('created_at') || null;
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
            id: plain.id,
            name: plain.name,
            username: plain.username,
            lastSeen: plain.lastSeen,
            createdAt: createdRaw,
            profile_image_url: plain.profile_image_url,
            role: plain.role === 'admin' ? 'user' : plain.role,
            weight: plain.BodyWeightLogs?.[0]?.weight_kg ?? null,
            height: plain.height,
            age: plain.age,
            gender: plain.gender,
            goal: plain.goal,
            activity_level: plain.activity_level,
            isAnamnesisComplete: isComplete,
            anamnesisData: data,
            isActive,
            trainedToday: usersWhoTrainedToday.has(plain.id),
            lastWorkoutDate: lastWorkoutDt ? lastWorkoutDt.toISOString() : null,
            daysSinceLastWorkout,
            workoutsLast7d,
            plannedDaysPerWeek,
            adherenceStatus,
            alerts,
            isLinked: plain.email && !plain.email.endsWith('@profitnessglass.internal')
        };
    });
};

export const getClients = async (req, res) => {
    try {
        const formattedClients = await buildTrainerClientsWithAdherence(req.user.userId);
        return res.json(formattedClients);
    } catch (error) {
        console.error('Error getClients:', error);
        return res.status(500).json({ error: 'Error al obtener clientes.' });
    }
};

const WEEKDAY_NAMES_ES = {
    '1': 'Lunes',
    '2': 'Martes',
    '3': 'Miércoles',
    '4': 'Jueves',
    '5': 'Viernes',
    '6': 'Sábado',
    '0': 'Domingo',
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
        const prevDays = Array.isArray(currentData.trainingDays) ? [...currentData.trainingDays].map(String).sort() : [];
        const mergedData = { ...currentData, ...anamnesisData };
        const nextDays = Array.isArray(mergedData.trainingDays) ? [...mergedData.trainingDays].map(String).sort() : [];

        client.anamnesis_data = mergedData;
        await client.save();

        if (
            Array.isArray(anamnesisData?.trainingDays) &&
            nextDays.length > 0 &&
            JSON.stringify(prevDays) !== JSON.stringify(nextDays)
        ) {
            const ordered = ['1', '2', '3', '4', '5', '6', '0'].filter(d => nextDays.includes(d));
            const dayLabels = ordered.map(d => WEEKDAY_NAMES_ES[d] || d).join(', ');
            createNotification(client.id, {
                type: 'training_plan_updated',
                title: 'Plan de entrenamiento actualizado',
                message: `Tu entrenador ha programado tus días de entreno: ${dayLabels}.`,
                data: { url: '/routines', days: ordered },
                pushPurpose: 'service',
            }).catch(err => console.error('Error notificando plan semanal:', err.message));
        }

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

export const searchUsers = async (req, res) => {
    try {
        const { q } = req.query;

        let whereClause = {
            trainer_id: null,
            role: 'user',
            [Op.or]: [
                { lead_trainer_id: null },
                { lead_trainer_id: req.user.userId },
            ],
        };

        if (q && q.trim().length >= 3) {
            whereClause[Op.and] = [{
                [Op.or]: [
                    { username: { [Op.like]: `%${q}%` } },
                    { name: { [Op.like]: `%${q}%` } },
                    { email: { [Op.like]: `%${q}%` } }
                ]
            }];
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
                id: clientId,
                role: 'user',
                [Op.and]: [
                    { [Op.or]: [{ trainer_id: null }, { trainer_id: req.user.userId }] },
                    { [Op.or]: [{ lead_trainer_id: null }, { lead_trainer_id: req.user.userId }] },
                ],
            }
        });

        if (!user) {
            return res.status(404).json({ error: 'Usuario no encontrado o ya asignado a otro entrenador.' });
        }

        const wasAutoLead =
            Boolean(user.lead_trainer_id && String(user.lead_trainer_id) === String(req.user.userId)) ||
            user.assignment_source === 'auto_lead';

        user.trainer_id = req.user.userId;
        user.lead_trainer_id = null;
        user.assignment_source = wasAutoLead ? 'auto_lead' : 'manual';
        user.role = 'trainee';
        await user.save();

        if (wasAutoLead) {
            await recordLeadAssignmentEvent({
                clientId: user.id,
                trainerId: req.user.userId,
                eventType: 'converted_trainee',
                reason: 'Consulta asignada automáticamente convertida en asesorado activo',
            });
        }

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

        emitToAdminsThrottled('admin_trainers_updated', { reason: 'client_linked', userId: user.id }, 1500);
        emitToAdminsThrottled('admin_users_updated', { reason: 'role_changed', userId: user.id }, 1500);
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

        emitToAdminsThrottled('admin_trainers_updated', { reason: 'client_unlinked', userId: client.id }, 1500);
        emitToAdminsThrottled('admin_users_updated', { reason: 'role_changed', userId: client.id }, 1500);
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

export const seedClientDemoData = async (req, res) => {
  try {
    const { clientId } = req.params;
    const scope = req.body?.scope || 'all';
    const {
      BodyWeightLog,
      BodyMeasurementLog,
      NutritionLog,
      WaterLog,
      WorkoutLog,
      WorkoutLogDetail,
      WorkoutLogSet,
      PersonalRecord,
    } = models;

    const client = await User.findOne({
      where: { id: clientId, trainer_id: req.user.userId },
      attributes: ['id', 'goal', 'name', 'height', 'age', 'gender', 'activity_level'],
    });

    if (!client) {
      return res.status(404).json({ error: 'Cliente no encontrado o no autorizado.' });
    }

    const daysAgo = (days) => {
      const d = new Date();
      d.setDate(d.getDate() - days);
      d.setHours(18, 0, 0, 0);
      return d;
    };

    const dateOnlyAgo = (days) => {
      const d = daysAgo(days);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    let resolvedWeight = null;

    await models.sequelize.transaction(async (transaction) => {
      // Asegurar datos físicos mínimos para poder calcular recomendaciones nutricionales en el acto
      const needsPhysicalDefaults =
        !client.height || !client.age || !client.gender || !client.goal || !client.activity_level;
      if (needsPhysicalDefaults && (scope === 'body' || scope === 'nutrition' || scope === 'all')) {
        if (!client.height) client.height = 176;
        if (!client.age) client.age = 28;
        if (!client.gender) client.gender = 'male';
        if (!client.goal) client.goal = 'gain';
        if (!client.activity_level) client.activity_level = 1.55;
        await client.save({ transaction });
      }

      const existingLatestWeight = await BodyWeightLog.findOne({
        where: { user_id: client.id },
        order: [['log_date', 'DESC'], ['id', 'DESC']],
        transaction,
      });
      resolvedWeight = existingLatestWeight ? parseFloat(existingLatestWeight.weight_kg) : 76.5;

      if (scope === 'nutrition' && !existingLatestWeight) {
        await BodyWeightLog.create(
          { user_id: client.id, weight_kg: resolvedWeight, log_date: daysAgo(0) },
          { transaction }
        );
      }

      if (scope === 'body' || scope === 'all') {
        const baseWeight = resolvedWeight;
        const stepDelta = client.goal === 'lose' ? -0.35 : client.goal === 'gain' ? 0.25 : -0.1;

        const weightOffsets = [49, 42, 35, 28, 21, 14, 7, 3, 1, 0];
        const weightRows = weightOffsets.map((days, idx) => {
          const val = Math.round((baseWeight - stepDelta * (weightOffsets.length - 1 - idx) + (idx % 2 === 0 ? 0.1 : -0.1)) * 10) / 10;
          return {
            user_id: client.id,
            weight_kg: Math.max(40, val),
            log_date: daysAgo(days),
          };
        });
        await BodyWeightLog.bulkCreate(weightRows, { transaction });
        resolvedWeight = weightRows[weightRows.length - 1].weight_kg;

        const measureZones = [
          { type: 'cintura', base: 84, delta: -0.6 },
          { type: 'pecho', base: 101, delta: 0.4 },
          { type: 'biceps', base: 36.2, delta: 0.2 },
          { type: 'muslos', base: 57.5, delta: 0.3 },
          { type: 'caderas', base: 96.5, delta: -0.2 },
          { type: 'hombros', base: 117, delta: 0.4 },
        ];
        const measureDays = [42, 28, 14, 7, 0];
        const measurementRows = [];
        for (const z of measureZones) {
          measureDays.forEach((days, idx) => {
            measurementRows.push({
              user_id: client.id,
              measure_type: z.type,
              value: Math.round((z.base + z.delta * idx) * 10) / 10,
              unit: 'cm',
              log_date: daysAgo(days),
            });
          });
        }
        await BodyMeasurementLog.bulkCreate(measurementRows, { transaction });
      }

      if (scope === 'nutrition' || scope === 'all') {
        const sampleMeals = [
          { meal_type: 'breakfast', description: 'Porridge de avena con proteína whey y plátano', calories: 480, protein_g: 34, carbs_g: 62, fats_g: 9, sugars_g: 14, weight_g: 320 },
          { meal_type: 'lunch', description: 'Pechuga de pollo a la plancha con arroz basmati y brócoli', calories: 690, protein_g: 52, carbs_g: 76, fats_g: 16, sugars_g: 4, weight_g: 450 },
          { meal_type: 'snack', description: 'Yogur griego natural con nueces y arándanos', calories: 270, protein_g: 18, carbs_g: 16, fats_g: 14, sugars_g: 9, weight_g: 210 },
          { meal_type: 'dinner', description: 'Salmón al horno con boniato asado y espárragos', calories: 640, protein_g: 44, carbs_g: 48, fats_g: 28, sugars_g: 7, weight_g: 390 },
        ];

        const mealRows = [];
        const waterRows = [];
        for (let d = 0; d < 10; d++) {
          const dateKey = dateOnlyAgo(d);
          const factor = d % 3 === 0 ? 1.05 : d % 2 === 0 ? 0.95 : 1.0;
          for (const meal of sampleMeals) {
            mealRows.push({
              user_id: client.id,
              log_date: dateKey,
              meal_type: meal.meal_type,
              description: meal.description,
              calories: Math.round(meal.calories * factor),
              protein_g: Math.round(meal.protein_g * factor),
              carbs_g: Math.round(meal.carbs_g * factor),
              fats_g: Math.round(meal.fats_g * factor),
              sugars_g: Math.round(meal.sugars_g * factor),
              weight_g: meal.weight_g,
            });
          }
          waterRows.push({
            user_id: client.id,
            log_date: dateKey,
            quantity_ml: 2000 + ((d * 250) % 900),
          });
        }
        await NutritionLog.bulkCreate(mealRows, { transaction });
        await WaterLog.bulkCreate(waterRows, { transaction });
      }

      if (scope === 'workouts' || scope === 'all') {
        const sessionPlan = [
          {
            routine_name: 'Empuje (Pecho, Hombro, Tríceps)',
            exercises: [
              { name: 'Press de Banca', baseWeight: 70, reps: 8 },
              { name: 'Press Militar', baseWeight: 42.5, reps: 8 },
            ],
          },
          {
            routine_name: 'Tirón (Espalda y Bíceps)',
            exercises: [
              { name: 'Remo con Barra', baseWeight: 67.5, reps: 8 },
              { name: 'Jalón al Pecho', baseWeight: 60, reps: 10 },
            ],
          },
          {
            routine_name: 'Pierna Completa',
            exercises: [
              { name: 'Sentadilla', baseWeight: 90, reps: 6 },
              { name: 'Peso Muerto Rumano', baseWeight: 95, reps: 8 },
            ],
          },
        ];

        const workoutOffsets = [26, 22, 19, 15, 12, 8, 4, 1];
        const maxRecordMap = {};

        for (let i = 0; i < workoutOffsets.length; i++) {
          const tpl = sessionPlan[i % sessionPlan.length];
          const wDate = daysAgo(workoutOffsets[i]);
          const progressStep = Math.floor(i / sessionPlan.length) * 2.5;

          const log = await WorkoutLog.create(
            {
              user_id: client.id,
              routine_name: tpl.routine_name,
              workout_date: wDate,
              duration_seconds: 3100 + (i % 3) * 350,
              calories_burned: 380 + (i % 3) * 45,
              visibility: 'private',
            },
            { transaction }
          );

          for (const ex of tpl.exercises) {
            const topWeight = ex.baseWeight + progressStep;
            const totalVol = Math.round((topWeight * ex.reps * 3) * 100) / 100;

            const detail = await WorkoutLogDetail.create(
              {
                workout_log_id: log.id,
                exercise_name: ex.name,
                total_volume: totalVol,
                best_set_weight: topWeight,
              },
              { transaction }
            );

            await WorkoutLogSet.bulkCreate(
              [
                { log_detail_id: detail.id, set_number: 1, reps: ex.reps + 1, weight_kg: topWeight - 5 },
                { log_detail_id: detail.id, set_number: 2, reps: ex.reps, weight_kg: topWeight },
                { log_detail_id: detail.id, set_number: 3, reps: Math.max(5, ex.reps - 1), weight_kg: topWeight },
              ],
              { transaction }
            );

            if (!maxRecordMap[ex.name] || topWeight >= maxRecordMap[ex.name].weight) {
              maxRecordMap[ex.name] = { weight: topWeight, date: wDate };
            }
          }
        }

        const prRows = Object.entries(maxRecordMap).map(([exercise_name, info]) => ({
          user_id: client.id,
          exercise_name,
          weight_kg: info.weight,
          date: info.date,
        }));
        if (prRows.length > 0) {
          await PersonalRecord.bulkCreate(prRows, { transaction });
        }
      }
    });

    return res.json({
      success: true,
      scope,
      message: 'Datos de prueba generados correctamente.',
      clientProfile: {
        weight: resolvedWeight,
        height: client.height,
        age: client.age,
        gender: client.gender,
        goal: client.goal,
        activity_level: client.activity_level,
      },
    });
  } catch (error) {
    console.error('Error seedClientDemoData:', error);
    return res.status(500).json({ error: 'Error al generar datos de prueba.' });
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
