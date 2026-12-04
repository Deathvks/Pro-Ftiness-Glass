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
const liveWorkoutsByUser = new Map();

const pruneStaleLiveWorkouts = () => {
  const cutoff = Date.now() - LIVE_WORKOUT_MAX_AGE_MS;
  for (const [uid, entry] of liveWorkoutsByUser.entries()) {
    if (entry.updatedAt < cutoff || entry.socketIds.size === 0) {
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
    const socketIds = existing?.socketIds || new Set();
    socketIds.add(socketId);
    liveWorkoutsByUser.set(uid, {
      userId: uid,
      routineName: typeof payload.routineName === 'string' && payload.routineName.trim()
        ? payload.routineName.trim().slice(0, 80)
        : 'Entrenamiento',
      startedAt: payload.startedAt || existing?.startedAt || new Date().toISOString(),
      socketIds,
      updatedAt: Date.now(),
    });
    broadcastLiveWorkouts(uid);
    return;
  }

  const existing = liveWorkoutsByUser.get(uid);
  if (!existing) return;
  existing.socketIds.delete(socketId);
  if (existing.socketIds.size === 0) {
    liveWorkoutsByUser.delete(uid);
  }
  broadcastLiveWorkouts(uid);
};

export const clearSocketLiveWorkouts = (socketId) => {
  if (!socketId) return;
  let changedUserId = null;
  for (const [uid, entry] of liveWorkoutsByUser.entries()) {
    if (entry.socketIds.delete(socketId) && entry.socketIds.size === 0) {
      liveWorkoutsByUser.delete(uid);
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
  if (liveWorkoutsByUser.delete(uid)) {
    broadcastLiveWorkouts(uid);
  }
};
