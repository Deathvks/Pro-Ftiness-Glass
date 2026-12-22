/* backend/routes/ai.js */
import express from 'express';
import rateLimit from 'express-rate-limit';
import authenticateToken from '../middleware/authenticateToken.js';
import authorizeAdmin from '../middleware/authorizeAdmin.js';
import { analyzeRoutine, askAI, generateRoutine, parseMealText, scanFood, suggestMeal, swapExercise } from '../controllers/aiController.js';

const router = express.Router();

// Limitar llamadas de IA para evitar abusos de cuota o ataques de denegación de servicio
const aiRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutos
  max: 30, // máximo 30 peticiones por ventana de 10 min por IP
  message: { error: 'Has alcanzado el límite temporal de consultas de IA. Inténtalo de nuevo en unos minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/ask', authenticateToken, aiRateLimiter, askAI);
router.post('/generate-routine', authenticateToken, aiRateLimiter, generateRoutine);
router.post('/analyze-routine', authenticateToken, aiRateLimiter, analyzeRoutine);
router.post('/swap-exercise', authenticateToken, aiRateLimiter, swapExercise);
router.post('/parse-meal-text', authenticateToken, aiRateLimiter, parseMealText);
router.post('/suggest-meal', authenticateToken, aiRateLimiter, suggestMeal);
// Escáner nutricional por foto deshabilitado para usuarios (solo admin hasta su lanzamiento)
router.post('/scan-food', authenticateToken, authorizeAdmin, express.json({ limit: '10mb' }), aiRateLimiter, scanFood);

export default router;
