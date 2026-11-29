import express from 'express';
import authenticateToken from '../middleware/authenticateToken.js';
import { authorizeTrainer } from '../middleware/authorizeAdmin.js';
import { registerClient, getClients, saveAnamnesis, updateClient, searchUsers, linkClient, unlinkClient, getClientWorkouts, getClientProgress, saveClientNotes, seedClientDemoData, getTrainerRoutines, assignTrainerRoutine, unassignTrainerRoutine, duplicateTrainerRoutine } from '../controllers/trainerController.js';

const router = express.Router();

router.use(authenticateToken, authorizeTrainer);
router.get('/users/search', searchUsers);
router.post('/clients', registerClient);
router.get('/clients', getClients);
router.put('/clients/:clientId', updateClient);
router.put('/clients/:clientId/link', linkClient);
router.put('/clients/:clientId/unlink', unlinkClient);
router.post('/clients/:clientId/anamnesis', saveAnamnesis);
router.get('/clients/:clientId/workouts', getClientWorkouts);
router.get('/clients/:clientId/progress', getClientProgress);
router.put('/clients/:clientId/notes', saveClientNotes);
router.post('/clients/:clientId/demo-data', seedClientDemoData);
router.get('/routines', getTrainerRoutines);
router.post('/routines/:routineId/duplicate', duplicateTrainerRoutine);
router.put('/routines/:routineId/assign', assignTrainerRoutine);
router.delete('/routines/:routineId/assign/:clientId', unassignTrainerRoutine);

export default router;
