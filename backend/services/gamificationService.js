/* backend/services/gamificationService.js */
import models from '../models/index.js';
import { createNotification } from './notificationService.js';
import { formatXpReason } from '../config/pushContent.js';
import { getWeeklyTrainingTarget, trainingDateFormatter, trainingDateKey } from '../utils/weeklyTraining.js';
import {
    createXpBoostPayload,
    formatXpMultiplierLabel,
    getActiveXpBoostFromState,
    getActiveXpBoostFromUser,
    getBestMilestoneBoostCrossed,
    parseDailyGamificationState,
} from '../utils/xpBoost.js';

const { User, NutritionLog, XpLog, WorkoutLog, Sequelize, sequelize } = models;

export const DAILY_LOGIN_XP = 25;
export const WEIGHT_UPDATE_XP = 10;
export const WORKOUT_COMPLETION_XP = 50;
export const FOOD_LOG_XP = 5;
export const WATER_LOG_XP = 5;
export const CALORIE_TARGET_XP = 50;
export const CREATINA_LOG_XP = 5;
export const PROGRESSIVE_OVERLOAD_XP = 25;

// Configuración de límites diarios
const LIMITS = {
    food_logs: 5,
    workouts: 2,
    creatina: 2,
    water_xp: 50,
    progressive_overload: 4
};

const BADGES_CONFIG = {
    'first_login': { name: 'Primer Paso', xp: 50 },
    'first_workout': { name: 'Primer Sudor', xp: 100 },
    'streak_3': { name: 'En Llamas (Racha 3)', xp: 150 },
    'streak_7': { name: 'Imparable (Racha 7)', xp: 300 },
    'streak_30': { name: 'Leyenda (Racha 30)', xp: 1000 },
    'nutrition_master': { name: 'Chef', xp: 100 }
};

const STREAK_THRESHOLDS = { 3: 'streak_3', 7: 'streak_7', 30: 'streak_30' };

// Fórmula de Nivel
const calculateLevel = (xp) => Math.max(1, Math.floor((-350 + Math.sqrt(202500 + 200 * xp)) / 100));

// --- HELPER: Normalizar fecha ---
const normalizeDate = (inputDate) => {
    try {
        const d = inputDate ? new Date(inputDate) : new Date();
        return d.toISOString().split('T')[0];
    } catch (e) {
        console.error('Error normalizando fecha:', e);
        return new Date().toISOString().split('T')[0];
    }
};

const STREAK_RECOVERY_MIN_STREAK = 3;
const STREAK_RECOVERY_TARGET_SESSIONS = 2;
const STREAK_RECOVERY_WINDOW_MS = 4 * 24 * 60 * 60 * 1000; // 4 días

const getActiveStreakRecoveryFromState = (state, nowMs = Date.now()) => {
    const rec = state?.streak_recovery;
    if (!rec || typeof rec !== 'object') return null;
    const lostStreak = parseInt(rec.lostStreak, 10) || 0;
    const expiresAt = Number(rec.expiresAt) || 0;
    if (lostStreak < STREAK_RECOVERY_MIN_STREAK || expiresAt <= nowMs || rec.recovered) return null;
    return {
        lostStreak,
        startedAt: Number(rec.startedAt) || nowMs,
        expiresAt,
        sessionsDone: Math.max(0, parseInt(rec.sessionsDone, 10) || 0),
        sessionsTarget: Math.max(1, parseInt(rec.sessionsTarget, 10) || STREAK_RECOVERY_TARGET_SESSIONS),
        lastSessionDate: rec.lastSessionDate || null,
        recovered: false,
    };
};

// --- HELPER PRIVADO: GESTIÓN DE ESTADO ---
const getDailyState = (user, rawDate) => {
    const nowMs = Date.now();
    const dateKey = trainingDateKey(rawDate ?? new Date(), trainingDateFormatter(user?.timezone)) || normalizeDate(rawDate);
    // Aseguramos que daily_gamification_state sea un objeto y preservamos xp_boost y streak_recovery
    let state = parseDailyGamificationState(user.daily_gamification_state);
    const preservedBoost = state.xp_boost && typeof state.xp_boost === 'object' ? state.xp_boost : null;
    const preservedRecovery = getActiveStreakRecoveryFromState(state, nowMs);

    // Si cambia el día, reseteamos contadores diarios manteniendo boost activo y segunda oportunidad
    if (state.date !== dateKey) {
        state = {
            date: dateKey,
            food_logs: 0,
            workouts: 0,
            creatina: 0,
            water_xp: 0,
            progressive_overload: 0,
            daily_login: false,
            ...(preservedBoost ? { xp_boost: preservedBoost } : {}),
            ...(preservedRecovery ? { streak_recovery: preservedRecovery } : {}),
        };
    } else {
        // Asegurar que existan las propiedades si el día es el mismo pero la estructura cambió
        if (state.creatina === undefined) state.creatina = 0;
        if (state.water_xp === undefined) state.water_xp = 0;
        if (state.workouts === undefined) state.workouts = 0;
        if (state.food_logs === undefined) state.food_logs = 0;
        if (state.progressive_overload === undefined) state.progressive_overload = 0;
        if (state.daily_login === undefined) state.daily_login = false;
        if (preservedBoost) state.xp_boost = preservedBoost;
        if (preservedRecovery) state.streak_recovery = preservedRecovery;
        else if (state.streak_recovery) delete state.streak_recovery;
    }
    return state;
};

// --- FUNCIONES PRINCIPALES ---

export const addXp = async (userId, amount, reason = 'Actividad completada', opts = {}) => {
    try {
        const { transaction, userInstance, nowMs = Date.now(), skipXpNotification = false } = opts;

        let user = userInstance;
        if (!user) {
            user = await User.findByPk(userId, { transaction });
        }

        if (!user) throw new Error('Usuario no encontrado');

        if (reason === 'Login Diario' || reason === 'Login diario') {
            const state = getDailyState(user, new Date(nowMs));
            if (state.daily_login) {
                return {
                    success: true,
                    xp: user.xp,
                    level: user.level,
                    xpAdded: 0,
                    baseXp: 0,
                    xpMultiplier: 1,
                    xpBoost: getActiveXpBoostFromUser(user, nowMs),
                };
            }
            state.daily_login = true;
            user.daily_gamification_state = state;
            user.changed('daily_gamification_state', true);
        }

        const activeBoost = amount > 0 ? getActiveXpBoostFromUser(user, nowMs) : null;
        const appliedMultiplier = activeBoost?.multiplier > 1 ? activeBoost.multiplier : 1;
        const effectiveAmount = amount > 0 ? Math.round(amount * appliedMultiplier) : amount;

        const oldLevel = user.level;
        const oldXp = user.xp;
        user.xp += effectiveAmount;

        // --- CORRECCIÓN CRÍTICA ---
        // Calculamos y asignamos el nivel ANTES de guardar en la DB.
        const newLevel = calculateLevel(user.xp);
        let leveledUp = false;
        let boostActivated = null;
        let crossedBoost = null;

        if (newLevel !== oldLevel) {
            user.level = newLevel;
            if (newLevel > oldLevel) {
                leveledUp = true;
                crossedBoost = getBestMilestoneBoostCrossed(oldLevel, newLevel);
                if (crossedBoost) {
                    const currentState = parseDailyGamificationState(user.daily_gamification_state);
                    const shouldActivateBoost =
                        !activeBoost || crossedBoost.multiplier >= activeBoost.multiplier;
                    if (shouldActivateBoost) {
                        boostActivated = createXpBoostPayload(crossedBoost.level, crossedBoost.multiplier, nowMs);
                        currentState.xp_boost = boostActivated;
                        user.daily_gamification_state = currentState;
                        user.changed('daily_gamification_state', true);
                    }
                }
            }
        }

        // Limpiar un boost caducado si no se ha activado uno nuevo en este turno
        if (!boostActivated) {
            const currentState = parseDailyGamificationState(user.daily_gamification_state);
            if (currentState.xp_boost && !getActiveXpBoostFromState(currentState, nowMs)) {
                delete currentState.xp_boost;
                user.daily_gamification_state = currentState;
                user.changed('daily_gamification_state', true);
            }
        }

        const currentBoostAfter = getActiveXpBoostFromUser(user, nowMs);

        // Ahora sí guardamos, con XP, Level y Boost actualizados simultáneamente
        await user.save({ transaction });

        const runAfterCommit = (fn) => {
            if (transaction && typeof transaction.afterCommit === 'function') {
                transaction.afterCommit(fn);
            } else {
                fn();
            }
        };

        if (leveledUp) {
            let extraMsg = '';
            if (newLevel === 5) extraMsg += '\n¡Desbloqueas 5 nuevos colores pastel para la app!';
            if (newLevel === 10) extraMsg += '\n¡Desbloqueas 5 nuevos pasteles vibrantes para la app!';
            if (boostActivated) {
                extraMsg += `\n¡Boost semanal ${formatXpMultiplierLabel(boostActivated.multiplier)} activo durante 7 días!`;
            }
            const levelMsg = `¡Felicidades! Has alcanzado el Nivel ${newLevel}.${extraMsg}`;
            runAfterCommit(() => {
                void createNotification(userId, {
                    type: 'success',
                    title: '¡Subida de Nivel!',
                    message: levelMsg,
                    data: { type: 'level_up', newLevel, xpBoost: currentBoostAfter }
                });

                // Emitir evento socket para el Toast global en tiempo real
                if (process.env.NODE_ENV !== 'test') {
                    try {
                        import('../server.js').then(({ io }) => {
                            if (io) {
                                io.to(userId.toString()).emit('GAMIFICATION_EVENT', {
                                    type: 'level_up',
                                    newLevel: newLevel,
                                    leveledUp: true,
                                    xpBoost: currentBoostAfter,
                                    boostActivated,
                                });
                            }
                        });
                    } catch (err) {
                        console.error("Error emitiendo level_up socket:", err);
                    }
                }
            });
        }

        if (effectiveAmount !== 0) {
            await XpLog.create({
                user_id: user.id,
                amount: effectiveAmount,
                reason: reason,
                previous_xp: oldXp,
                new_xp: user.xp
            }, { transaction });
        }

        if (effectiveAmount > 0 && !skipXpNotification) {
            const boostLabel = appliedMultiplier > 1 ? ` (${formatXpMultiplierLabel(appliedMultiplier)})` : '';
            runAfterCommit(() => {
                void createNotification(userId, {
                    type: 'success',
                    title: `+${effectiveAmount} XP${appliedMultiplier > 1 ? ` · ${formatXpMultiplierLabel(appliedMultiplier)}` : ''}`,
                    message: `Has ganado ${effectiveAmount} XP por ${formatXpReason(reason)}${boostLabel}.`,
                    data: {
                        type: 'xp',
                        amount: effectiveAmount,
                        baseAmount: amount,
                        multiplier: appliedMultiplier,
                        reason,
                    }
                });
            });
        }

        return {
            success: true,
            xp: user.xp,
            level: user.level,
            leveledUp,
            xpAdded: effectiveAmount,
            baseXp: amount,
            xpMultiplier: appliedMultiplier,
            xpBoost: currentBoostAfter,
            boostActivated,
        };
    } catch (error) {
        console.error('Error en addXp:', error);
        return { success: false, error: error.message, xpAdded: 0 };
    }
};

export const unlockBadge = async (userId, badgeId, opts = {}) => {
    try {
        const { transaction, userInstance } = opts;
        let user = userInstance;
        if (!user) user = await User.findByPk(userId, { transaction });
        if (!user) throw new Error('Usuario no encontrado');

        const badge = BADGES_CONFIG[badgeId];
        if (!badge) return { success: false, error: 'Insignia desconocida' };

        let currentBadges = [];
        try {
            currentBadges = typeof user.unlocked_badges === 'string'
                ? JSON.parse(user.unlocked_badges)
                : (user.unlocked_badges || []);
        } catch { currentBadges = []; }

        if (currentBadges.includes(badgeId)) return { success: true, unlocked: false };

        currentBadges.push(badgeId);
        user.unlocked_badges = JSON.stringify(currentBadges);
        await user.save({ transaction });

        const xpResult = await addXp(userId, badge.xp, `Insignia: ${badge.name}`, {
            transaction,
            userInstance: user,
            skipXpNotification: true,
        });
        const awardedXp = xpResult?.xpAdded ?? badge.xp;

        createNotification(userId, {
            type: 'success',
            title: '¡Insignia Desbloqueada!',
            message: `Has conseguido: ${badge.name} (+${awardedXp} XP)`,
            data: { type: 'badge', badgeId, badgeName: badge.name, xp: awardedXp }
        });

        return { ...xpResult, unlocked: true };
    } catch (error) {
        console.error('Error en unlockBadge:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Cuenta cuántos días laborables (lunes a viernes) transcurrieron estrictamente
 * entre startDateStr (YYYY-MM-DD) y endDateStr (YYYY-MM-DD), sin incluir ni startDate ni endDate.
 * Sábados y domingos se consideran días de descanso protegidos y no cuentan como días perdidos.
 */
export const countMissedWeekdays = (startDateStr, endDateStr, shieldedWeekMondayStr = null) => {
    if (!startDateStr || !endDateStr) return 0;
    const start = new Date(startDateStr + 'T00:00:00Z');
    const end = new Date(endDateStr + 'T00:00:00Z');
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) return 0;

    let shieldEnd = null;
    if (shieldedWeekMondayStr) {
        const monday = new Date(shieldedWeekMondayStr + 'T00:00:00Z');
        if (!isNaN(monday.getTime())) {
            shieldEnd = new Date(monday);
            shieldEnd.setUTCDate(shieldEnd.getUTCDate() + 7);
        }
    }

    let missed = 0;
    const cur = new Date(start);
    cur.setUTCDate(cur.getUTCDate() + 1);

    while (cur < end) {
        const dayOfWeek = cur.getUTCDay(); // 0 = Domingo, 6 = Sábado
        const isProtectedByWeeklyShield = shieldEnd && cur < shieldEnd;
        if (dayOfWeek !== 0 && dayOfWeek !== 6 && !isProtectedByWeeklyShield) {
            missed++;
        }
        cur.setUTCDate(cur.getUTCDate() + 1);
    }

    return missed;
};

const getShieldedWeekMondayIfEarned = async (user, lastActivityStr, transaction) => {
    try {
        if (!user?.id || !lastActivityStr || !WorkoutLog) return null;
        const monday = new Date(`${lastActivityStr}T00:00:00Z`);
        if (isNaN(monday.getTime())) return null;
        monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);

        // La consulta incluye un día de margen por el desfase entre UTC y el calendario del usuario.
        const rangeStart = new Date(monday);
        rangeStart.setUTCDate(monday.getUTCDate() - 1);
        const rangeEnd = new Date(`${lastActivityStr}T00:00:00Z`);
        rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 2);

        const Op = Sequelize.Op;
        const logs = await WorkoutLog.findAll({
            where: {
                user_id: user.id,
                workout_date: {
                    [Op.gte]: rangeStart,
                    [Op.lt]: rangeEnd
                }
            },
            attributes: ['workout_date'],
            transaction
        });

        const mondayKey = normalizeDate(monday);
        const formatter = trainingDateFormatter(user.timezone);
        const uniqueDays = new Set(
            logs
                .map(log => trainingDateKey(log.workout_date, formatter))
                .filter(day => day && day >= mondayKey && day <= lastActivityStr)
        );

        return uniqueDays.size >= getWeeklyTrainingTarget(user.activity_level) ? mondayKey : null;
    } catch (e) {
        return null;
    }
};

export const getUnprotectedWeekdays = async (user, start, end, { transaction, threshold = 3 } = {}) => {
    const missed = countMissedWeekdays(start, end);
    if (missed < threshold) return missed;
    const shieldedMonday = await getShieldedWeekMondayIfEarned(user, start, transaction);
    return shieldedMonday ? countMissedWeekdays(start, end, shieldedMonday) : missed;
};

export const getStreakProtectionState = async (user, nowMs = Date.now()) => {
    if (!user?.id) return null;
    const tz = user.timezone || 'Europe/Madrid';
    const formatter = trainingDateFormatter(tz);
    const todayKey = trainingDateKey(new Date(nowMs), formatter) || normalizeDate(new Date(nowMs));
    const monday = new Date(`${todayKey}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const mondayKey = normalizeDate(monday);

    const rangeStart = new Date(monday);
    rangeStart.setUTCDate(monday.getUTCDate() - 1);
    const rangeEnd = new Date(`${todayKey}T00:00:00Z`);
    rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 2);

    const Op = Sequelize.Op;
    const logs = await WorkoutLog.findAll({
        where: {
            user_id: user.id,
            workout_date: {
                [Op.gte]: rangeStart,
                [Op.lt]: rangeEnd,
            },
        },
        attributes: ['workout_date'],
        raw: true,
    }).catch(() => []);

    const uniqueDays = new Set(
        (logs || [])
            .map((log) => trainingDateKey(log.workout_date, formatter))
            .filter((day) => day && day >= mondayKey && day <= todayKey)
    );

    const weeklyTarget = getWeeklyTrainingTarget(user.activity_level);
    const sessionsThisWeek = uniqueDays.size;
    const shieldEarned = sessionsThisWeek >= weeklyTarget;
    const sessionsToShield = Math.max(0, weeklyTarget - sessionsThisWeek);

    const lastActiveStr = user.last_activity_date ? normalizeDate(user.last_activity_date) : null;
    const missedWeekdays =
        lastActiveStr && lastActiveStr < todayKey
            ? await getUnprotectedWeekdays(user, lastActiveStr, todayKey)
            : 0;

    const currentState = parseDailyGamificationState(user.daily_gamification_state);
    const activeRec = getActiveStreakRecoveryFromState(currentState, nowMs);

    let recovery = null;
    if (activeRec && (Number(user.streak) || 0) < activeRec.lostStreak) {
        const remainingMs = Math.max(0, activeRec.expiresAt - nowMs);
        const hoursLeft = Math.ceil(remainingMs / (60 * 60 * 1000));
        const daysLeft = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
        recovery = {
            lostStreak: activeRec.lostStreak,
            sessionsDone: activeRec.sessionsDone,
            sessionsTarget: activeRec.sessionsTarget,
            hoursLeft,
            daysLeft,
            expiresAt: activeRec.expiresAt,
        };
    }

    return {
        currentStreak: Number(user.streak) || 0,
        weeklyTarget,
        sessionsThisWeek,
        shieldEarned,
        sessionsToShield,
        missedWeekdays,
        daysRemainingBeforeBreak: Math.max(0, 3 - missedWeekdays),
        recovery,
    };
};

export const checkStreak = async (userId, rawDate, opts = {}) => {
    try {
        const { transaction, userInstance } = opts;
        let user = userInstance;
        if (!user) user = await User.findByPk(userId, { transaction });
        if (!user) return { success: false, error: 'Usuario no encontrado' };

        const nowMs = Date.now();
        const todayDateStr = trainingDateKey(rawDate ?? new Date(), trainingDateFormatter(user.timezone));
        if (!todayDateStr) return { success: false, error: 'Fecha de entrenamiento inválida' };
        const lastActivityStr = user.last_activity_date ? normalizeDate(user.last_activity_date) : null;

        // Si ya registró entrenamiento hoy, mantenemos la racha actual sin duplicar
        if (lastActivityStr === todayDateStr) {
            return { success: true, streak: user.streak };
        }

        const currentState = parseDailyGamificationState(user.daily_gamification_state);
        let activeRecovery = getActiveStreakRecoveryFromState(currentState, nowMs);
        let recoveredStreak = null;
        let stateModified = false;

        if (!lastActivityStr) {
            user.streak = 1;
        } else {
            const lastTime = new Date(lastActivityStr + 'T00:00:00').getTime();
            const todayTime = new Date(todayDateStr + 'T00:00:00').getTime();

            if (todayTime < lastTime) {
                // Registro de fecha anterior a la última conocida: no aumentamos racha
                return { success: true, streak: user.streak };
            }

            // Calculamos cuántos días laborables (lunes a viernes) se perdieron entre el último entrenamiento y hoy
            const missedWeekdays = await getUnprotectedWeekdays(user, lastActivityStr, todayDateStr, { transaction });

            if (missedWeekdays <= 2) {
                // No se perdió ningún día de entrenamiento requerido (fueron días consecutivos o fin de semana de descanso)
                user.streak = (user.streak || 0) + 1;
                const badgeId = STREAK_THRESHOLDS[user.streak];
                if (badgeId) await unlockBadge(userId, badgeId, { transaction, userInstance: user });
            } else {
                const previousStreak = Number(user.streak) || 0;
                user.streak = 1;
                if (previousStreak >= STREAK_RECOVERY_MIN_STREAK && !activeRecovery) {
                    activeRecovery = {
                        lostStreak: previousStreak,
                        startedAt: nowMs,
                        expiresAt: nowMs + STREAK_RECOVERY_WINDOW_MS,
                        sessionsDone: 1,
                        sessionsTarget: STREAK_RECOVERY_TARGET_SESSIONS,
                        lastSessionDate: todayDateStr,
                        recovered: false,
                    };
                    currentState.streak_recovery = activeRecovery;
                    stateModified = true;
                }
            }
        }

        // Si ya había una "Segunda oportunidad" activa y este entreno es en un día distinto, avanza
        if (activeRecovery && activeRecovery.lastSessionDate !== todayDateStr) {
            const nextDone = activeRecovery.sessionsDone + 1;
            if (nextDone >= activeRecovery.sessionsTarget) {
                recoveredStreak = activeRecovery.lostStreak;
                user.streak = Math.max(Number(user.streak) || 0, recoveredStreak);
                delete currentState.streak_recovery;
            } else {
                currentState.streak_recovery = {
                    ...activeRecovery,
                    sessionsDone: nextDone,
                    lastSessionDate: todayDateStr,
                };
            }
            stateModified = true;
        }

        if (stateModified) {
            user.daily_gamification_state = currentState;
            user.changed('daily_gamification_state', true);
        }

        user.last_activity_date = todayDateStr;
        await user.save({ transaction });

        if (recoveredStreak) {
            const notifyRecovered = () => {
                void createNotification(userId, {
                    type: 'success',
                    title: `¡Racha de ${recoveredStreak} días recuperada!`,
                    message: 'Has completado tu segunda oportunidad. Sigue así y no pierdas el ritmo.',
                    data: { type: 'streak_recovered', streak: recoveredStreak },
                });
            };
            if (transaction && typeof transaction.afterCommit === 'function') {
                transaction.afterCommit(notifyRecovered);
            } else {
                notifyRecovered();
            }
        }

        return { success: true, streak: user.streak, recoveredStreak };
    } catch (error) {
        console.error('Error en checkStreak:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Sincroniza y valida la racha del usuario: si ha transcurrido más de 2 días laborables (lunes a viernes)
 * sin entrenar desde su último registro (no cubiertos por el escudo semanal), la racha se reinicia a 0
 * y activa una "Segunda oportunidad" si la racha era >= 3 días.
 */
export const syncUserStreak = async (userIdOrUser, rawDate = null, opts = {}) => {
    try {
        const { transaction } = opts;
        let user = typeof userIdOrUser === 'object' && userIdOrUser !== null
            ? userIdOrUser
            : await User.findByPk(userIdOrUser, { transaction });

        if (!user || !user.streak || !user.last_activity_date) return user?.streak || 0;

        const nowMs = Date.now();
        const todayStr = trainingDateKey(rawDate ?? new Date(), trainingDateFormatter(user.timezone));
        const lastActiveStr = normalizeDate(user.last_activity_date);

        if (!todayStr || lastActiveStr >= todayStr) return user.streak;

        const missedWeekdays = await getUnprotectedWeekdays(user, lastActiveStr, todayStr, { transaction });

        if (missedWeekdays > 2) {
            const previousStreak = Number(user.streak) || 0;
            user.streak = 0;

            if (previousStreak >= STREAK_RECOVERY_MIN_STREAK) {
                const currentState = parseDailyGamificationState(user.daily_gamification_state);
                const existing = getActiveStreakRecoveryFromState(currentState, nowMs);
                if (!existing) {
                    currentState.streak_recovery = {
                        lostStreak: previousStreak,
                        startedAt: nowMs,
                        expiresAt: nowMs + STREAK_RECOVERY_WINDOW_MS,
                        sessionsDone: 0,
                        sessionsTarget: STREAK_RECOVERY_TARGET_SESSIONS,
                        lastSessionDate: null,
                        recovered: false,
                    };
                    user.daily_gamification_state = currentState;
                    user.changed('daily_gamification_state', true);
                }
            }

            await user.save({ transaction });
        }

        return user.streak;
    } catch (error) {
        console.error('Error en syncUserStreak:', error);
        return 0;
    }
};

// --- MODIFICADO: WORKOUTS ---
// Ahora acepta activityName para personalizar la razón del XP
export const processWorkoutGamification = async (userId, workoutDate, activityName = 'Entrenamiento') => {
    const t = await sequelize.transaction();
    try {
        const user = await User.findByPk(userId, { transaction: t, lock: true });
        if (!user) throw new Error('Usuario no encontrado');

        const state = getDailyState(user, workoutDate);

        if (state.workouts < LIMITS.workouts) {
            state.workouts++;
            user.daily_gamification_state = state;
            user.changed('daily_gamification_state', true);
            await user.save({ transaction: t });

            // Usamos activityName en la razón del XP
            const result = await addXp(userId, WORKOUT_COMPLETION_XP, `${activityName} completado`, { transaction: t, userInstance: user });

            // Detectar si acabamos de llegar al límite
            if (state.workouts === LIMITS.workouts) {
                result.limitReachedNow = true;
            }

            await checkStreak(userId, workoutDate, { transaction: t, userInstance: user });
            await unlockBadge(userId, 'first_workout', { transaction: t, userInstance: user });

            await t.commit();
            return result;
        }

        await t.commit();
        // Devolvemos razón explícita para el frontend
        return { xpAdded: 0, reason: 'daily_limit_reached' };

    } catch (error) {
        await t.rollback();
        console.error('Error procesando workout gamification:', error);
        return { xpAdded: 0 };
    }
};

// --- MODIFICADO: FOOD ---
export const processFoodGamification = async (userId, logDate) => {
    const t = await sequelize.transaction();
    try {
        const user = await User.findByPk(userId, { transaction: t, lock: true });
        if (!user) throw new Error('Usuario no encontrado');

        const state = getDailyState(user, logDate);

        if (state.food_logs < LIMITS.food_logs) {
            state.food_logs++;
            user.daily_gamification_state = state;
            user.changed('daily_gamification_state', true);

            await user.save({ transaction: t });

            const result = await addXp(userId, FOOD_LOG_XP, 'Comida registrada', { transaction: t, userInstance: user });

            // Detectar límite
            if (state.food_logs === LIMITS.food_logs) {
                result.limitReachedNow = true;
            }

            const totalCount = await NutritionLog.count({ where: { user_id: userId }, transaction: t });
            if (totalCount >= 5) {
                await unlockBadge(userId, 'nutrition_master', { transaction: t, userInstance: user });
            }

            await t.commit();
            return result;
        }

        await t.commit();
        return { xpAdded: 0, reason: 'daily_limit_reached' };

    } catch (error) {
        await t.rollback();
        console.error('Error procesando food gamification:', error);
        return { xpAdded: 0 };
    }
};

export const processCreatinaGamification = async (userId, logDate) => {
    const t = await sequelize.transaction();
    try {
        const user = await User.findByPk(userId, { transaction: t, lock: true });
        if (!user) throw new Error('Usuario no encontrado');

        const state = getDailyState(user, logDate);

        if (state.creatina < LIMITS.creatina) {
            state.creatina++;
            user.daily_gamification_state = state;
            user.changed('daily_gamification_state', true);
            await user.save({ transaction: t });

            const result = await addXp(userId, CREATINA_LOG_XP, 'Creatina registrada', { transaction: t, userInstance: user });

            if (state.creatina === LIMITS.creatina) {
                result.limitReachedNow = true;
            }

            await t.commit();
            return result;
        }

        await t.commit();
        return { xpAdded: 0, reason: 'daily_limit_reached' };

    } catch (error) {
        await t.rollback();
        console.error('Error procesando creatina gamification:', error);
        return { xpAdded: 0 };
    }
};

export const getWaterXpToday = async (userId, logDate) => {
    try {
        const user = await User.findByPk(userId);
        if (!user) return 0;
        const state = getDailyState(user, logDate);
        return state.water_xp || 0;
    } catch (e) {
        console.error('Error getWaterXpToday:', e);
        return 0;
    }
};

export const addWaterXpToday = async (userId, logDate, amount) => {
    const t = await sequelize.transaction();
    try {
        const user = await User.findByPk(userId, { transaction: t, lock: true });
        if (!user) throw new Error('Usuario no encontrado');

        const state = getDailyState(user, logDate);
        state.water_xp = (state.water_xp || 0) + amount;

        user.daily_gamification_state = state;
        user.changed('daily_gamification_state', true);
        await user.save({ transaction: t });

        await t.commit();
        return true;
    } catch (e) {
        await t.rollback();
        console.error('Error addWaterXpToday:', e);
        return false;
    }
};

export default {
    addXp,
    unlockBadge,
    checkStreak,
    syncUserStreak,
    countMissedWeekdays,
    processWorkoutGamification,
    processFoodGamification,
    processCreatinaGamification,
    getWaterXpToday,
    addWaterXpToday,
    getActiveXpBoostFromUser,
    DAILY_LOGIN_XP,
    WEIGHT_UPDATE_XP,
    WORKOUT_COMPLETION_XP,
    FOOD_LOG_XP,
    WATER_LOG_XP,
    CALORIE_TARGET_XP,
    CREATINA_LOG_XP,
    LIMITS
};
export const processProgressiveOverload = async (userId, exerciseName, rawDate, t) => {
    try {
        const user = await User.findByPk(userId, { transaction: t });
        if (!user) return null;

        const state = getDailyState(user, rawDate);
        if (state.progressive_overload >= LIMITS.progressive_overload) {
            return { success: true, xpAdded: 0, limitReached: true }; // Se da la enhorabuena sin XP
        }

        const xpResult = await addXp(userId, PROGRESSIVE_OVERLOAD_XP, 'Sobrecarga Progresiva: ' + exerciseName, {
            transaction: t,
            userInstance: user,
            skipXpNotification: true,
        });
        
        state.progressive_overload += 1;
        user.daily_gamification_state = state;
        user.changed('daily_gamification_state', true);
        await user.save({ transaction: t });

        return { ...xpResult, limitReached: false };
    } catch (error) {
        console.error('Error in processProgressiveOverload:', error);
        return { success: false, error: error.message };
    }
};
