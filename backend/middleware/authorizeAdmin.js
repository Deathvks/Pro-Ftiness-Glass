import models from '../models/index.js';
import { monitorAdminRequestContext } from '../services/loginAlertService.js';

const authorizeRoles = (roles, message) => async (req, res, next) => {
    try {
        const account = req.user?.userId == null
            ? null
            : await models.User.findByPk(req.user.userId, {
                attributes: ['role', 'two_factor_enabled'],
                raw: true
            });

        if (!roles.includes(account?.role)) {
            return res.status(403).json({ error: message });
        }

        // Las cuentas de administrador deben tener 2FA activado para operar funciones privilegiadas
        if (account.role === 'admin' && !account.two_factor_enabled) {
            return res.status(403).json({
                error: 'La verificación en dos pasos (2FA) es obligatoria para cuentas de administrador. Actívala en Ajustes > Seguridad.',
                code: 'ADMIN_2FA_REQUIRED',
            });
        }

        // A long-lived session can predate a promotion or a demotion.
        req.user.role = account.role;

        if (account.role === 'admin') {
            void monitorAdminRequestContext({ userId: req.user.userId, req });
        }

        return next();
    } catch (error) {
        return next(error);
    }
};

export const authorizeTrainer = authorizeRoles(['trainer', 'admin'], 'Acceso denegado. Se requiere rol de entrenador.');
export default authorizeRoles(['admin'], 'Acceso denegado. Se requiere rol de administrador.');
