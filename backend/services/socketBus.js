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
