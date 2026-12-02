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
