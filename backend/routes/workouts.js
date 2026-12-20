/* backend/routes/workouts.js */
import express from 'express';
import { body } from 'express-validator';
import workoutController from '../controllers/workoutController.js';
import authenticateToken from '../middleware/authenticateToken.js';
import { MAX_REPS_PER_SET, MAX_WEIGHT_KG } from '../utils/workoutValidation.js';

const router = express.Router();

router.use(authenticateToken);

// --- INICIO DE LA VALIDACIÓN ---
const workoutLogValidationRules = [
    body('routineName').trim().notEmpty().withMessage('El nombre de la rutina es requerido.'),
    body('duration_seconds').isInt({ min: 0 }).withMessage('La duración debe ser un número.'),
    body('details.*.exerciseName').trim().notEmpty().withMessage('El nombre del ejercicio es requerido.'),
    body('details.*.setsDone.*.reps')
        .isInt({ min: 0, max: MAX_REPS_PER_SET })
        .withMessage(`Las repeticiones deben estar entre 0 y ${MAX_REPS_PER_SET}.`),
    body('details.*.setsDone.*.weight_kg')
        .isFloat({ min: 0, max: MAX_WEIGHT_KG })
        .withMessage(`El peso debe estar entre 0 y ${MAX_WEIGHT_KG} kg.`),
    // AÑADIDO: Validación para is_warmup
    body('details.*.setsDone.*.is_warmup').optional().isBoolean().withMessage('El campo is_warmup debe ser verdadero o falso.')
];
// --- FIN ---

// CAMBIO: '/workouts' -> '/'
router.get('/', workoutController.getWorkoutHistory);
// Estadísticas globales de uso de cardio para ordenar actividades populares
router.get('/cardio-popularity', workoutController.getCardioPopularity);
// Exportar historial en CSV
router.get('/export/csv', workoutController.exportWorkoutsCSV);
// Importar historial desde CSV (Hevy / Strong / Pro Fitness Glass)
router.post('/import', workoutController.importWorkouts);
// CAMBIO: '/workouts' -> '/'
router.post('/', workoutLogValidationRules, workoutController.logWorkoutSession);
// CAMBIO: '/workouts/:workoutId' -> '/:workoutId'
router.put('/:workoutId', workoutController.updateWorkoutLog);
// CAMBIO: '/workouts/:workoutId' -> '/:workoutId'
router.delete('/:workoutId', workoutController.deleteWorkoutLog);

export default router;