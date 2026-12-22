/* backend/controllers/sessionController.js */
import models from '../models/index.js';
import { getCleanClientIp } from '../utils/ipGeo.js';

const { UserSession } = models;

// Obtener todas las sesiones activas del usuario
export const getUserSessions = async (req, res, next) => {
    try {
        const userId = req.user.userId;
        const currentSessionId = req.userSessionId; // Viene del middleware authenticateToken

        let sessions;
        try {
            sessions = await UserSession.findAll({
                where: { user_id: userId },
                order: [['last_active', 'DESC']],
                attributes: ['id', 'device_type', 'device_name', 'ip_address', 'country', 'city', 'last_active', 'created_at']
            });
        } catch {
            // Fallback defensivo si country/city aún no han sido migradas
            sessions = await UserSession.findAll({
                where: { user_id: userId },
                order: [['last_active', 'DESC']],
                attributes: ['id', 'device_type', 'device_name', 'ip_address', 'last_active', 'created_at']
            });
        }

        // Añadir flag 'is_current' para que el front sepa cuál es la actual
        const sessionsWithCurrentFlag = sessions.map(session => ({
            ...session.toJSON(),
            is_current: session.id === currentSessionId
        }));

        res.json(sessionsWithCurrentFlag);
    } catch (error) {
        next(error);
    }
};

// Revocar (eliminar) una sesión específica
export const revokeSession = async (req, res, next) => {
    try {
        const userId = req.user.userId;
        const { sessionId } = req.params;

        const session = await UserSession.findOne({
            where: {
                id: sessionId,
                user_id: userId
            }
        });

        if (!session) {
            return res.status(404).json({ error: 'Sesión no encontrada.' });
        }

        const deviceLabel = session.device_name || 'Dispositivo desconocido';
        const sessionIp = session.ip_address || 'IP desconocida';
        await session.destroy();

        try {
            const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
            void logSecurityEvent({
                eventType: 'SESSION_REVOKED',
                ipAddress: getCleanClientIp(req),
                userId,
                userAgent: req.headers['user-agent'] || '',
                req,
                details: `Sesión revocada manualmente: ${deviceLabel} (${sessionIp})`
            });
        } catch {}

        res.json({ message: 'Sesión cerrada correctamente.' });
    } catch (error) {
        next(error);
    }
};

// Revocar todas las sesiones EXCEPTO la actual
export const revokeAllOtherSessions = async (req, res, next) => {
    try {
        const userId = req.user.userId;
        const currentSessionId = req.userSessionId;

        if (!currentSessionId) {
            return res.status(400).json({ error: 'No se pudo identificar la sesión actual.' });
        }

        // Importante: Usar Op.ne (not equal)
        const { Op } = models.sequelize.Sequelize;

        const revokedCount = await UserSession.destroy({
            where: {
                user_id: userId,
                id: { [Op.ne]: currentSessionId }
            }
        });

        try {
            const { logSecurityEvent } = await import('../middleware/securityMonitor.js');
            void logSecurityEvent({
                eventType: 'SESSIONS_REVOKED_ALL',
                ipAddress: getCleanClientIp(req),
                userId,
                userAgent: req.headers['user-agent'] || '',
                req,
                details: `Cerradas todas las demás sesiones (${revokedCount}).`
            });
        } catch {}

        res.json({ message: 'Se han cerrado todas las otras sesiones.', revokedCount });
    } catch (error) {
        next(error);
    }
};