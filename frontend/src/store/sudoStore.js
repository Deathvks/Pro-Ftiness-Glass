/* frontend/src/store/sudoStore.js */
import { create } from 'zustand';

let pendingPromise = null;
let resolvePending = null;
let rejectPending = null;

const useSudoStore = create((set, get) => ({
  sudoToken: null,
  sudoExpiresAt: 0,
  isOpen: false,
  reason: '',

  getValidToken: () => {
    const { sudoToken, sudoExpiresAt } = get();
    if (!sudoToken || !sudoExpiresAt) return null;
    if (Date.now() >= sudoExpiresAt - 5000) {
      set({ sudoToken: null, sudoExpiresAt: 0 });
      return null;
    }
    return sudoToken;
  },

  setSudoToken: (sudoToken, expiresAt) => {
    set({
      sudoToken: sudoToken || null,
      sudoExpiresAt: expiresAt || Date.now() + 10 * 60 * 1000,
    });
  },

  clearSudo: () => {
    set({ sudoToken: null, sudoExpiresAt: 0, isOpen: false, reason: '' });
    if (rejectPending) {
      const err = new Error('Confirmación de identidad cancelada.');
      err.cancelled = true;
      rejectPending(err);
    }
    pendingPromise = null;
    resolvePending = null;
    rejectPending = null;
  },

  resolveVerification: (sudoToken, expiresAt) => {
    set({
      sudoToken,
      sudoExpiresAt: expiresAt || Date.now() + 10 * 60 * 1000,
      isOpen: false,
      reason: '',
    });
    const res = resolvePending;
    pendingPromise = null;
    resolvePending = null;
    rejectPending = null;
    if (res) res(sudoToken);
  },

  cancelVerification: () => {
    set({ isOpen: false, reason: '' });
    const rej = rejectPending;
    pendingPromise = null;
    resolvePending = null;
    rejectPending = null;
    if (rej) {
      const err = new Error('Confirmación de identidad cancelada.');
      err.cancelled = true;
      rej(err);
    }
  },
}));

export const getValidSudoToken = () => useSudoStore.getState().getValidToken();
export const clearSudoToken = () => useSudoStore.getState().clearSudo();

export const requestSudoVerification = (reason = '') => {
  const existing = getValidSudoToken();
  if (existing) return Promise.resolve(existing);

  if (pendingPromise) return pendingPromise;

  pendingPromise = new Promise((resolve, reject) => {
    resolvePending = resolve;
    rejectPending = reject;
    useSudoStore.setState({ isOpen: true, reason: reason || '' });
  });

  return pendingPromise;
};

export default useSudoStore;
