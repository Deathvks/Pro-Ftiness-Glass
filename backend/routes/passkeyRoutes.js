/* backend/routes/passkeyRoutes.js */
import express from 'express';
import rateLimit from 'express-rate-limit';
import authenticateToken from '../middleware/authenticateToken.js';
import passkeyController from '../controllers/passkeyController.js';

const router = express.Router();

const passkeyLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Demasiados intentos con Passkey. Espera unos minutos e inténtalo de nuevo.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const passkeyManageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { error: 'Demasiadas operaciones de Passkey seguidas. Espera un momento.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rutas públicas (inicio de sesión con Passkey / Face ID / Huella)
router.post('/login/options', passkeyLoginLimiter, passkeyController.getAuthenticationOptions);
router.post('/login/verify', passkeyLoginLimiter, passkeyController.verifyAuthentication);

// Rutas protegidas (gestión de Passkeys del usuario autenticado)
router.get('/', authenticateToken, passkeyController.listPasskeys);
router.post('/register/options', authenticateToken, passkeyManageLimiter, passkeyController.getRegistrationOptions);
router.post('/register/verify', authenticateToken, passkeyManageLimiter, passkeyController.verifyRegistration);
router.delete('/:id', authenticateToken, passkeyManageLimiter, passkeyController.deletePasskey);

export default router;
