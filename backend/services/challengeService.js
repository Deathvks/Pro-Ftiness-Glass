import models from '../models/index.js';
import { addXp } from './gamificationService.js';

const { User, UserChallenge, XpLog, sequelize } = models;

const REFERRAL_INVITER_XP = 1000;
const REFERRAL_INVITED_XP = 1000;
const REFERRAL_WELCOME_REASON = 'Bono de bienvenida por invitación';
const CHRISTMAS_CHALLENGE_DEADLINE = new Date('2027-01-07T04:59:59.999Z');

// Definición de retos
export const CHALLENGES = {
    // Evento temporal de Navidad (hasta fin del 6 de enero)
    event_christmas_winter_streak: {
        type: 'general',
        seasonal: 'christmas',
        expiresAt: '2027-01-06',
        target: 5,
        xp: 400,
        badgeId: 'event_christmas_2026',
        title: 'Racha de Invierno ❄️',
        desc: 'Completa 5 entrenamientos antes del 6 de enero • +400 XP e insignia exclusiva',
    },

    // Diarios
    daily_progressive_overload: { type: 'daily', target: 4, xp: 0, title: 'Sobrecarga Progresiva', desc: 'Mantén el peso y haz más repeticiones (Otorga 25 XP al instante)' },
    daily_5_meals: { type: 'daily', target: 5, xp: 50, title: 'Registra 5 comidas', desc: 'Registra al menos 5 alimentos hoy' },
    daily_calories: { type: 'daily', target: 1, xp: 50, title: 'Calorías completadas', desc: 'Alcanza tu objetivo calórico diario' },
    daily_protein: { type: 'daily', target: 1, xp: 50, title: 'Proteína completada', desc: 'Alcanza tu objetivo de proteínas diario' },
    daily_workout: { type: 'daily', target: 1, xp: 100, title: '¡A sudar!', desc: 'Realiza un entrenamiento hoy' },
    daily_water: { type: 'daily', target: 1, xp: 30, title: 'Mantente hidratado', desc: 'Registra el agua recomendada hoy' },
    
    // Generales: Sociales
    social_add_1_friend: { type: 'general', target: 1, xp: 100, title: 'Tu primer amigo', desc: 'Agrega 1 amigo a tu lista' },
    social_add_3_friends: { type: 'general', target: 3, xp: 200, title: 'Creciendo el círculo', desc: 'Agrega 3 amigos' },
    social_add_5_friends: { type: 'general', target: 5, xp: 300, title: 'Influencer de gimnasio', desc: 'Agrega 5 amigos' },
    social_share_workout: { type: 'daily', target: 1, xp: 25, title: 'Presume tu esfuerzo', desc: 'Publica un entrenamiento en el Muro (Global, Mi Gimnasio o Amigos) • Suma +25 XP' },
    social_comment_post: { type: 'daily', target: 2, xp: 25, title: 'Conversador del Muro', desc: 'Comenta en 2 publicaciones del Muro (Global, Mi Gimnasio o Amigos) • Suma +25 XP' },
    social_like_post: { type: 'daily', target: 2, xp: 25, title: 'Reacciones de Gimnasio', desc: 'Envía 2 reacciones rápidas (🔥 Fuego, 💪 Bestia, 🫡 Respeto o 🏆 PR) en el Muro • Suma +25 XP' },
    social_upload_story: { type: 'general', target: 1, xp: 50, title: 'Un día en mi vida', desc: 'Sube una historia' },
    
    // Generales: Nutrición
    nutri_scan_3_barcodes: { type: 'general', target: 3, xp: 150, title: 'Lector rápido', desc: 'Escanea tres códigos de barras' },
    nutri_save_favorite: { type: 'general', target: 1, xp: 50, title: 'Mi favorito', desc: 'Guarda una comida en favoritos' },
    nutri_search_meal: { type: 'general', target: 1, xp: 30, title: 'Explorador', desc: 'Busca una comida en la base de datos' },
    nutri_3_days_week: { type: 'weekly', target: 3, xp: 150, title: 'Ritmo Nutricional', desc: 'Registra comidas al menos 3 días esta semana' },
    
    // Generales: IA
    ai_ask_query: { type: 'general', target: 1, xp: 50, title: 'Mente inquieta', desc: 'Pide una consulta a la IA' },
    ai_create_routine: { type: 'general', target: 1, xp: 100, title: 'Entrenador IA', desc: 'Crea una rutina con la IA' },
    ai_explain_exercise: { type: 'general', target: 1, xp: 50, title: 'Estudiante', desc: 'Solicita a la IA que te explique un ejercicio' },
    
    // Generales: Entrenamiento
    train_2_workouts_week: { type: 'weekly', target: 2, xp: 150, title: 'Segundo Paso', desc: 'Registra 2 entrenamientos esta semana' },
    train_3_workouts_week: { type: 'weekly', target: 3, xp: 300, title: 'Constancia pura', desc: 'Registra 3 entrenamientos esta semana' },
    train_pr_random: { type: 'general', target: 1, xp: 500, title: 'Superando límites', desc: 'Supera el peso en tu ejercicio atascado' }
};

// Obtiene la fecha de hoy en España (YYYY-MM-DD)
export const getSpainDate = () => {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" }); 
    // en-CA format is YYYY-MM-DD which is very useful for DB string comparison
};

// Devuelve el rango { mondayStr, sundayStr } (YYYY-MM-DD) de la semana actual en España
export const getSpainWeekRange = () => {
    const d = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
    const day = d.getDay() || 7;
    d.setHours(0, 0, 0, 0);
    const monday = new Date(d);
    monday.setDate(d.getDate() - day + 1);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const fmt = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    return { mondayStr: fmt(monday), sundayStr: fmt(sunday) };
};

// Comprueba si una fecha es de la semana actual en España (lunes a domingo)
export const isSameSpainWeek = (dateStr) => {
    const d = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
    const day = d.getDay() || 7; // Lunes = 1, Domingo = 7
    d.setHours(0, 0, 0, 0);
    const monday = new Date(d);
    monday.setDate(d.getDate() - day + 1); // Lunes de esta semana
    
    const compareDate = new Date(dateStr);
    return compareDate >= monday;
};

/**
 * Procesa el progreso de un reto para un usuario.
 * @param {Number} userId - ID del usuario.
 * @param {String} challengeKey - ID del reto en el diccionario CHALLENGES.
 * @param {Number} increment - Cuánto avanza (normalmente 1).
 * @param {Object} opts - transaction, etc.
 */
export const trackChallenge = async (userId, challengeKey, increment = 1, opts = {}) => {
    const t = opts.transaction || await sequelize.transaction();
    try {
        const challengeDef = CHALLENGES[challengeKey];
        if (!challengeDef) {
            if (!opts.transaction) await t.rollback();
            return { error: 'Reto desconocido' };
        }

        if (challengeDef.seasonal === 'christmas' && Date.now() > CHRISTMAS_CHALLENGE_DEADLINE.getTime()) {
            if (!opts.transaction) await t.rollback();
            return { success: true, completedNow: false, expired: true };
        }

        const todaySpain = getSpainDate();

        // 1. Obtener o crear el UserChallenge (bloqueo para concurrencia)
        let userChallenge = await UserChallenge.findOne({
            where: { userId, challengeId: challengeKey },
            lock: true,
            transaction: t
        });

        if (!userChallenge) {
            userChallenge = await UserChallenge.create({
                userId,
                challengeId: challengeKey,
                progress: 0,
                completed: false
            }, { transaction: t });
        }

        let needsReset = false;
        const lastUpdated = userChallenge.updatedAt || userChallenge.updated_at;
        if (userChallenge.progress > 0 && lastUpdated) {
            const lastUpdatedStr = new Date(lastUpdated).toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" });
            
            if (challengeDef.type === 'daily' && lastUpdatedStr !== todaySpain) {
                needsReset = true;
            } else if (challengeDef.type === 'weekly' && !isSameSpainWeek(lastUpdated)) {
                needsReset = true;
            }
        }

        if (needsReset) {
            userChallenge.progress = 0;
            userChallenge.completed = false;
            // No reseteamos last_completed_at para mantener histórico, solo al completarlo de nuevo lo actualizamos
        }

        if (userChallenge.completed) {
            // Ya completado en este periodo (o general ya hecho)
            if (!opts.transaction) await t.commit();
            return { success: true, completedNow: false };
        }

        if (typeof opts.setProgress === 'number') {
            userChallenge.progress = Math.max(userChallenge.progress, opts.setProgress);
        } else {
            userChallenge.progress += increment;
        }
        if (userChallenge.progress > challengeDef.target) userChallenge.progress = challengeDef.target;

        let completedNow = false;
        let xpResult = null;
        let unlockedBadge = null;

        let pendingAfterCommit = null;

        if (userChallenge.progress >= challengeDef.target) {
            userChallenge.completed = true;
            userChallenge.last_completed_at = new Date();
            completedNow = true;
            // Otorgar XP (con multiplicador semanal si aplica) sin duplicar push de XP junto al de Reto Completado
            xpResult = await addXp(userId, challengeDef.xp, `Reto: ${challengeDef.title}`, {
                transaction: t,
                skipXpNotification: true,
            });
            const awardedXp = xpResult?.xpAdded ?? challengeDef.xp;

            // Otorgar insignia exclusiva de evento si corresponde
            if (challengeDef.badgeId) {
                try {
                    const user = await User.findByPk(userId, { attributes: ['id', 'unlocked_badges'], transaction: t });
                    if (user) {
                        let currentBadges = [];
                        if (typeof user.unlocked_badges === 'string') {
                            try { currentBadges = JSON.parse(user.unlocked_badges) || []; } catch { currentBadges = []; }
                        } else if (Array.isArray(user.unlocked_badges)) {
                            currentBadges = [...user.unlocked_badges];
                        }
                        if (!currentBadges.includes(challengeDef.badgeId)) {
                            currentBadges.push(challengeDef.badgeId);
                            await user.update({ unlocked_badges: JSON.stringify(currentBadges) }, { transaction: t });
                            unlockedBadge = challengeDef.badgeId;
                        }
                    }
                } catch (badgeErr) {
                    console.error('Error otorgando insignia de reto:', badgeErr);
                }
            }

            // Deferir notificación y evento WebSocket hasta DESPUÉS del commit para evitar deadlocks en InnoDB
            pendingAfterCommit = async () => {
                try {
                    const { createNotification } = await import('./notificationService.js');
                    await createNotification(userId, {
                        type: 'success',
                        title: '¡Reto Completado!',
                        message: awardedXp > 0
                            ? `Has completado el reto: ${challengeDef.title} (+${awardedXp} XP)`
                            : `Has completado el reto: ${challengeDef.title}`,
                        data: { type: 'challenge', challengeId: challengeKey, xp: awardedXp }
                    });
                } catch (err) {
                    console.error("Error enviando push de reto:", err);
                }

                try {
                    const { io } = await import('../server.js');
                    if (io) {
                        io.to(userId.toString()).emit('GAMIFICATION_EVENT', {
                            type: 'challenge_completed',
                            title: '¡Reto Completado!',
                            message: challengeDef.title,
                            xpAdded: awardedXp,
                            leveledUp: xpResult?.leveledUp,
                            newLevel: xpResult?.level,
                            xpBoost: xpResult?.xpBoost ?? null,
                            badgeUnlocked: unlockedBadge || undefined,
                        });
                    }
                } catch (err) {
                    console.error("Error emitiendo evento gamification:", err);
                }
            };
        }

        await userChallenge.save({ transaction: t });

        if (!opts.transaction) {
            await t.commit();
            if (pendingAfterCommit) {
                void pendingAfterCommit();
            }
        } else if (pendingAfterCommit && typeof opts.transaction.afterCommit === 'function') {
            opts.transaction.afterCommit(() => {
                void pendingAfterCommit();
            });
        }

        return { 
            success: true, 
            completedNow, 
            progress: userChallenge.progress, 
            target: challengeDef.target,
            xpResult,
            unlockedBadge
        };
    } catch (error) {
        if (!opts.transaction) await t.rollback();
        console.error('Error en trackChallenge:', error);
        return { error: error.message };
    }
};

/**
 * Otorgar XP directo infinito sin barra de progreso (por ejemplo, referidos).
 */
export const grantInfiniteChallengeXp = async (userId, title, xp, opts = {}) => {
    const xpResult = await addXp(userId, xp, `Reto Infinito: ${title}`, { ...opts, skipXpNotification: true });
    const awardedXp = xpResult?.xpAdded ?? xp;

    try {
        const { createNotification } = await import('./notificationService.js');
        await createNotification(userId, {
            type: opts.notificationType || 'success',
            title: '¡Reto Completado!',
            message: `Has completado el reto: ${title} (+${awardedXp} XP)`,
            data: { type: 'challenge', friendName: opts.friendName, xp: awardedXp }
        });
    } catch (err) {
        console.error("Error enviando push de reto infinito:", err);
    }

    try {
        const { io } = await import('../server.js');
        if (io) {
            io.to(userId.toString()).emit('GAMIFICATION_EVENT', {
                type: opts.notificationType === 'referral_success' ? 'referral_success' : 'challenge_completed',
                title: '¡Reto Completado!',
                message: title,
                xpAdded: awardedXp,
                leveledUp: xpResult?.leveledUp,
                newLevel: xpResult?.level,
                xpBoost: xpResult?.xpBoost ?? null,
                friendName: opts.friendName
            });
        }
    } catch (err) {
        console.error("Error emitiendo evento gamification infinito:", err);
    }

    return xpResult;
};

/**
 * Otorga +1.000 XP tanto al usuario que invita como al nuevo invitado de forma idempotente.
 */
export const grantMutualReferralBonus = async (referrerId, invitedUser) => {
    if (!referrerId || !invitedUser?.id) return null;
    if (Number(referrerId) === Number(invitedUser.id)) return null;

    try {
        const alreadyRewarded = await XpLog.findOne({
            where: { user_id: invitedUser.id, reason: REFERRAL_WELCOME_REASON },
            attributes: ['id']
        });
        if (alreadyRewarded) return { alreadyRewarded: true };

        const referrer = await User.findByPk(referrerId, {
            attributes: ['id', 'username', 'name']
        });
        if (!referrer) return null;

        const friendName =
            invitedUser.name ||
            invitedUser.username ||
            invitedUser.email?.split('@')[0] ||
            'Tu amigo';

        const inviterXpResult = await grantInfiniteChallengeXp(
            referrer.id,
            'Invitar a un amigo',
            REFERRAL_INVITER_XP,
            {
                notificationType: 'referral_success',
                friendName
            }
        );

        const inviterName = referrer.username || referrer.name || 'tu amigo';
        const invitedXpResult = await addXp(
            invitedUser.id,
            REFERRAL_INVITED_XP,
            REFERRAL_WELCOME_REASON,
            { skipXpNotification: true }
        );

        try {
            const { createNotification } = await import('./notificationService.js');
            await createNotification(invitedUser.id, {
                type: 'referral_welcome',
                title: '¡Bono de Bienvenida!',
                message: `Te has unido con la invitación de ${inviterName} y ambos ganáis +${REFERRAL_INVITED_XP} XP.`,
                data: {
                    type: 'referral_welcome',
                    inviterName,
                    friendName: inviterName,
                    xp: REFERRAL_INVITED_XP
                }
            });
        } catch (notifErr) {
            console.error('Error enviando notificación de bienvenida por referido:', notifErr);
        }

        try {
            const { io } = await import('../server.js');
            if (io) {
                io.to(invitedUser.id.toString()).emit('GAMIFICATION_EVENT', {
                    type: 'referral_welcome',
                    title: '¡Bono de Bienvenida!',
                    message: `Invitación de ${inviterName}`,
                    xpAdded: REFERRAL_INVITED_XP,
                    leveledUp: invitedXpResult?.leveledUp,
                    newLevel: invitedXpResult?.level,
                    inviterName,
                    friendName: inviterName
                });
            }
        } catch (socketErr) {
            console.error('Error emitiendo evento referral_welcome:', socketErr);
        }

        return { inviterXpResult, invitedXpResult };
    } catch (err) {
        console.error('Error otorgando bono mutuo de referido:', err);
        return null;
    }
};

export const getChallengesForUser = async (userId) => {
    const userChallenges = await UserChallenge.findAll({ where: { userId } });
    const todaySpain = getSpainDate();
    
    // Construir el mapa de estado actualizando lógicamente (sin guardar) los reseteos diarios
    const stateMap = {};
    for (const uc of userChallenges) {
        let isCompleted = uc.completed;
        let progress = uc.progress;

        const lastUpdated = uc.updatedAt || uc.updated_at;
        if (progress > 0 && lastUpdated) {
            const def = CHALLENGES[uc.challengeId];
            if (def) {
                const lastUpdatedStr = new Date(lastUpdated).toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" });
                if (def.type === 'daily' && lastUpdatedStr !== todaySpain) {
                    isCompleted = false;
                    progress = 0;
                } else if (def.type === 'weekly' && !isSameSpainWeek(lastUpdated)) {
                    isCompleted = false;
                    progress = 0;
                }
            }
        }
        
        stateMap[uc.challengeId] = {
            progress,
            completed: isCompleted
        };
    }

    // Unir la lista estática con el estado del usuario (ocultando retos de temporada expirados si no se completaron)
    const isChristmasActive = Date.now() <= CHRISTMAS_CHALLENGE_DEADLINE.getTime();
    const result = Object.keys(CHALLENGES)
        .filter(key => {
            const def = CHALLENGES[key];
            if (def.seasonal === 'christmas' && !isChristmasActive) {
                return Boolean(stateMap[key]?.completed);
            }
            return true;
        })
        .map(key => {
            const def = CHALLENGES[key];
            const state = stateMap[key] || { progress: 0, completed: false };
            return {
                id: key,
                ...def,
                progress: state.progress,
                completed: state.completed
            };
        });

    return result;
};

export default {
    CHALLENGES,
    trackChallenge,
    grantInfiniteChallengeXp,
    getChallengesForUser
};
