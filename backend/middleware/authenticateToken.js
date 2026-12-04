/* backend/middleware/authenticateToken.js */
import jwt from 'jsonwebtoken';
import models from '../models/index.js';
import { extractClientMetadata } from '../utils/clientVersion.js';
import { emitToAdminsThrottled } from '../services/socketBus.js';

const { UserSession } = models;

/**
 * Middleware para verificar JWT y gestionar sesión.
 * OPTIMIZADO: Reduce escrituras en DB un 99%.
 */
const authenticateToken = async (req, res, next) => {
    // Obtener el token del header 'Authorization'
    const authHeader = req.headers['authorization'];
    const token = req.cookies?.token || (authHeader && authHeader.split(' ')[1]);

    // Si no hay token, denegar el acceso
    if (token == null) {
        return res.status(401).json({ error: 'Acceso no autorizado. Se requiere token.' });
    }

    try {
        // 1. Verificar firma y expiración del JWT (síncrono/librería - Rápido en CPU)
        const user = jwt.verify(token, process.env.JWT_SECRET);

        // 2. Verificar si la sesión existe en la BBDD (Lectura rápida)
        const session = await UserSession.findOne({ where: { token } });

        if (!session) {
            return res.status(401).json({ error: 'Sesión no válida o expirada (revocada).' });
        }

        // --- OPTIMIZACIÓN CRÍTICA (AHORRO DE DINERO) ---
        // Solo actualizamos 'last_active', 'lastSeen' y 'active_seconds' si han pasado > 2 MINUTOS.
        const twoMinutes = 2 * 60 * 1000;
        const maxActiveGapMs = 15 * 60 * 1000;
        const now = new Date();
        const lastActive = new Date(session.last_active);
        const gapMs = Math.max(0, now.getTime() - lastActive.getTime());
        const clientMeta = extractClientMetadata(req);
        const sessionUpdates = {};
        let heartbeatTriggered = false;

        if (gapMs > twoMinutes) {
            heartbeatTriggered = true;
            sessionUpdates.last_active = now;
            if (gapMs <= maxActiveGapMs) {
                const deltaSeconds = Math.max(1, Math.round(gapMs / 1000));
                sessionUpdates.active_seconds = Number(session.active_seconds || 0) + deltaSeconds;
            }
            models.User.update({ lastSeen: now }, { where: { id: session.user_id } }).catch(err =>
                console.error("[Auth] Error actualizando lastSeen de usuario:", err.message)
            );
        }
        if (clientMeta.appVersion && clientMeta.appVersion !== session.app_version) {
            sessionUpdates.app_version = clientMeta.appVersion;
        }
        if (clientMeta.appChannel && clientMeta.appChannel !== session.app_channel) {
            sessionUpdates.app_channel = clientMeta.appChannel;
        }
        if (clientMeta.appOs && clientMeta.appOs !== session.app_os) {
            sessionUpdates.app_os = clientMeta.appOs;
        }

        if (Object.keys(sessionUpdates).length > 0) {
            // Ejecutamos update en segundo plano (sin await) para no frenar la respuesta
            session.update(sessionUpdates).catch(async (err) => {
                // Fallback seguro si active_seconds aún no existe en BD
                if (sessionUpdates.active_seconds !== undefined) {
                    const { active_seconds: _ignored, ...safeUpdates } = sessionUpdates;
                    if (Object.keys(safeUpdates).length > 0) {
                        await session.update(safeUpdates).catch(() => {});
                    }
                    return;
                }
                console.error("[Auth] Error actualizando heartbeat de sesión:", err.message);
            });
        }
        if (heartbeatTriggered) {
            emitToAdminsThrottled('admin_users_updated', { userId: session.user_id, reason: 'heartbeat' }, 4000);
        }
        // ----------------------------------------------

        // 4. Adjuntar usuario y sesión a la request
        req.user = user;
        req.userSessionId = session.id;
        next();

    } catch (err) {
        return res.status(401).json({ error: 'Token no válido o expirado.' });
    }
};

export default authenticateToken;