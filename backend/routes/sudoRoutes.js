/* backend/routes/sudoRoutes.js */
import express from 'express';
import rateLimit from 'express-rate-limit';
import authenticateToken from '../middleware/authenticateToken.js';
import sudoController from '../controllers/sudoController.js';

const router = express.Router();

const sudoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: { error: 'Demasiados intentos de confirmación. Espera unos minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const sudoEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Demasiados códigos enviados. Espera unos minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(authenticateToken);

router.get('/methods', sudoController.getSudoMethods);
router.post('/email-code', sudoEmailLimiter, sudoController.sendSudoEmailCode);
router.post('/verify-password', sudoLimiter, sudoController.verifySudoPassword);
router.post('/verify-2fa', sudoLimiter, sudoController.verifySudo2FA);
router.post('/passkey/options', sudoLimiter, sudoController.getSudoPasskeyOptions);
router.post('/passkey/verify', sudoLimiter, sudoController.verifySudoPasskey);

export default router;
