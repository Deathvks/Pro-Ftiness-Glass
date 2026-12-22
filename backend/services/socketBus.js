/* backend/services/socketBus.js */
let ioInstance = null;

export const setIO = (io) => {
  ioInstance = io || null;
};

export const getIO = () => ioInstance;

export const emitToUser = (userId, eventName, payload) => {
  if (!ioInstance || !userId) return;
  try {
    ioInstance.to(String(userId)).emit(eventName, payload);
  } catch (err) {
    console.warn(`[SocketBus] Error emitting ${eventName} to user ${userId}:`, err.message);
  }
};

export const emitToAdmins = (eventName, payload) => {
  if (!ioInstance) return;
  try {
    ioInstance.to('admin').emit(eventName, payload);
  } catch (err) {
    console.warn(`[SocketBus] Error emitting ${eventName} to admins:`, err.message);
  }
};

const adminThrottleTimers = new Map();

export const emitToAdminsThrottled = (eventName, payload = {}, minIntervalMs = 3000) => {
  if (!ioInstance || !eventName) return;
  const now = Date.now();
  const entry = adminThrottleTimers.get(eventName);
  if (entry?.timer) {
    entry.latestPayload = payload;
    return;
  }
  const elapsed = entry ? now - entry.lastSentAt : minIntervalMs;
  if (elapsed >= minIntervalMs) {
    adminThrottleTimers.set(eventName, { lastSentAt: now, timer: null, latestPayload: payload });
    emitToAdmins(eventName, payload);
    return;
  }
  const nextEntry = {
    lastSentAt: entry.lastSentAt,
    latestPayload: payload,
    timer: setTimeout(() => {
      const current = adminThrottleTimers.get(eventName);
      if (!current) return;
      current.timer = null;
      current.lastSentAt = Date.now();
      emitToAdmins(eventName, current.latestPayload);
    }, minIntervalMs - elapsed),
  };
  adminThrottleTimers.set(eventName, nextEntry);
};

const LIVE_WORKOUT_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const LIVE_WORKOUT_DISCONNECT_GRACE_MS = 15 * 60 * 1000; // 15 min de margen al bloquear el móvil o cambiar de app
const liveWorkoutsByUser = new Map();

const clearEntryTimer = (entry) => {
  if (entry?.disconnectTimer) {
    clearTimeout(entry.disconnectTimer);
    entry.disconnectTimer = null;
  }
};

const pruneStaleLiveWorkouts = () => {
  const now = Date.now();
  const maxAgeCutoff = now - LIVE_WORKOUT_MAX_AGE_MS;
  for (const [uid, entry] of liveWorkoutsByUser.entries()) {
    const expiredMaxAge = entry.updatedAt < maxAgeCutoff;
    const graceExpired =
      entry.socketIds.size === 0 &&
      (!entry.disconnectedAt || now - entry.disconnectedAt >= LIVE_WORKOUT_DISCONNECT_GRACE_MS);
    if (expiredMaxAge || graceExpired) {
      clearEntryTimer(entry);
      liveWorkoutsByUser.delete(uid);
    }
  }
};

export const getLiveWorkoutsSnapshot = () => {
  pruneStaleLiveWorkouts();
  const users = Array.from(liveWorkoutsByUser.values()).map((entry) => ({
    userId: entry.userId,
    routineName: entry.routineName,
    startedAt: entry.startedAt,
    updatedAt: entry.updatedAt,
    isPaused: Boolean(entry.isPaused),
    inBackground: entry.socketIds.size === 0,
  }));
  return { count: users.length, users };
};

const broadcastLiveWorkouts = (userId) => {
  const snapshot = getLiveWorkoutsSnapshot();
  emitToAdmins('admin_live_workouts', snapshot);
  emitToAdminsThrottled('admin_users_updated', { userId, reason: 'live_workout' }, 1200);
};

export const setLiveWorkoutState = (userId, socketId, payload = {}) => {
  const uid = Number(userId);
  if (!Number.isFinite(uid) || !socketId) return;
  const active = Boolean(payload?.active);
  if (active) {
    const existing = liveWorkoutsByUser.get(uid);
    clearEntryTimer(existing);
    const socketIds = existing?.socketIds || new Set();
    socketIds.add(socketId);
    liveWorkoutsByUser.set(uid, {
      userId: uid,
      routineName: typeof payload.routineName === 'string' && payload.routineName.trim()
        ? payload.routineName.trim().slice(0, 80)
        : 'Entrenamiento',
      startedAt: payload.startedAt || existing?.startedAt || new Date().toISOString(),
      isPaused: Boolean(payload.isPaused),
      socketIds,
      disconnectedAt: null,
      disconnectTimer: null,
      updatedAt: Date.now(),
    });
    broadcastLiveWorkouts(uid);
    return;
  }

  // Señal explícita de fin/cancelación: borrar inmediatamente
  const existing = liveWorkoutsByUser.get(uid);
  if (!existing) return;
  clearEntryTimer(existing);
  liveWorkoutsByUser.delete(uid);
  broadcastLiveWorkouts(uid);
};

export const clearSocketLiveWorkouts = (socketId) => {
  if (!socketId) return;
  const now = Date.now();
  let changedUserId = null;

  for (const [uid, entry] of liveWorkoutsByUser.entries()) {
    if (!entry.socketIds.delete(socketId)) continue;
    if (entry.socketIds.size === 0) {
      entry.disconnectedAt = now;
      clearEntryTimer(entry);
      entry.disconnectTimer = setTimeout(() => {
        const current = liveWorkoutsByUser.get(uid);
        if (!current) return;
        if (current.socketIds.size === 0) {
          clearEntryTimer(current);
          liveWorkoutsByUser.delete(uid);
          broadcastLiveWorkouts(uid);
        }
      }, LIVE_WORKOUT_DISCONNECT_GRACE_MS);
      if (typeof entry.disconnectTimer.unref === 'function') {
        entry.disconnectTimer.unref();
      }
      changedUserId = uid;
    }
  }

  if (changedUserId !== null) {
    broadcastLiveWorkouts(changedUserId);
  }
};

export const clearLiveWorkoutForUser = (userId) => {
  const uid = Number(userId);
  if (!Number.isFinite(uid)) return;
  const existing = liveWorkoutsByUser.get(uid);
  if (existing) {
    clearEntryTimer(existing);
    liveWorkoutsByUser.delete(uid);
    broadcastLiveWorkouts(uid);
  }
};
