import { useCallback, useEffect, useState } from 'react';

export type AppModeId = 'normal' | 'cardio' | 'trainer' | 'admin';
export type CardioDisciplineId = 'all' | 'running' | 'cycling' | 'walking';

export interface AppModeDefinition {
  id: AppModeId;
  label: string;
  shortLabel: string;
  description: string;
  badge: string;
}

export const APP_MODES: Record<AppModeId, AppModeDefinition> = {
  normal: {
    id: 'normal',
    label: 'Vista Normal',
    shortLabel: 'Normal',
    description: 'Entrenos de fuerza, rutinas, nutrición y comunidad completa.',
    badge: 'Completa',
  },
  cardio: {
    id: 'cardio',
    label: 'Modo Runner / Ciclista',
    shortLabel: 'Cardio',
    description: 'Dashboard de kilómetros, ritmos, rutas GPS, marcas y cardio rápido.',
    badge: 'Cardio & GPS',
  },
  trainer: {
    id: 'trainer',
    label: 'Modo Entrenador',
    shortLabel: 'Entrenador',
    description: 'Solo lo que necesita un coach: clientes, chats, rutinas y ejercicios.',
    badge: 'Coach',
  },
  admin: {
    id: 'admin',
    label: 'Modo Administrador',
    shortLabel: 'Admin',
    description: 'Panel de sistema, usuarios, seguridad y gestión integral.',
    badge: 'Admin',
  },
};

export const CARDIO_DISCIPLINES: { id: CardioDisciplineId; label: string; shortLabel: string }[] = [
  { id: 'all', label: 'Todo el cardio', shortLabel: 'Todos' },
  { id: 'running', label: 'Running', shortLabel: 'Running' },
  { id: 'cycling', label: 'Ciclismo', shortLabel: 'Ciclismo' },
  { id: 'walking', label: 'Caminar / Trail', shortLabel: 'Caminar' },
];

const modeListeners = new Set<() => void>();
const disciplineListeners = new Set<() => void>();

const getModeStorageKey = (userId: string | number | null | undefined) =>
  userId != null ? `pfg_app_mode_u${userId}` : 'pfg_app_mode_guest';

const getDisciplineStorageKey = (userId: string | number | null | undefined) =>
  userId != null ? `pfg_cardio_discipline_u${userId}` : 'pfg_cardio_discipline_guest';

export function getNormalizedUserRole(userProfile: any): string {
  return String(userProfile?.role || 'user').toLowerCase().trim();
}

export function getAllowedAppModes(userProfile: any): AppModeId[] {
  const role = getNormalizedUserRole(userProfile);
  if (role === 'admin') {
    return ['admin', 'trainer', 'cardio', 'normal'];
  }
  if (role === 'trainer') {
    return ['trainer', 'cardio', 'normal'];
  }
  return ['normal', 'cardio'];
}

export function isModeAllowedForUser(mode: AppModeId, userProfile: any): boolean {
  return getAllowedAppModes(userProfile).includes(mode);
}

export function getDefaultAppMode(userProfile: any): AppModeId {
  const role = getNormalizedUserRole(userProfile);
  if (role === 'admin') return 'admin';
  if (role === 'trainer') return 'trainer';
  return 'normal';
}

export function readStoredAppMode(userProfile: any): AppModeId {
  const allowed = getAllowedAppModes(userProfile);
  const fallback = getDefaultAppMode(userProfile);
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getModeStorageKey(userProfile?.id)) as AppModeId | null;
      if (raw && allowed.includes(raw)) return raw;
    }
  } catch {}
  return fallback;
}

export function setStoredAppMode(nextMode: AppModeId, userProfile: any): AppModeId {
  const allowed = getAllowedAppModes(userProfile);
  const sanitized = allowed.includes(nextMode) ? nextMode : getDefaultAppMode(userProfile);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getModeStorageKey(userProfile?.id), sanitized);
    }
  } catch {}
  modeListeners.forEach(listener => listener());
  return sanitized;
}

export function readStoredCardioDiscipline(userProfile: any): CardioDisciplineId {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getDisciplineStorageKey(userProfile?.id)) as CardioDisciplineId | null;
      if (raw && CARDIO_DISCIPLINES.some(d => d.id === raw)) return raw;
    }
  } catch {}
  return 'all';
}

export function setStoredCardioDiscipline(discipline: CardioDisciplineId, userProfile: any): CardioDisciplineId {
  const valid = CARDIO_DISCIPLINES.some(d => d.id === discipline) ? discipline : 'all';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getDisciplineStorageKey(userProfile?.id), valid);
    }
  } catch {}
  disciplineListeners.forEach(listener => listener());
  return valid;
}

export function getInitialTabRouteForMode(mode: AppModeId, userProfile: any): string {
  const safeMode = isModeAllowedForUser(mode, userProfile) ? mode : getDefaultAppMode(userProfile);
  switch (safeMode) {
    case 'trainer':
      return '/(tabs)/trainer-clients';
    case 'admin':
      return '/(tabs)/admin-panel';
    case 'cardio':
      return '/(tabs)/cardio-dashboard';
    case 'normal':
    default:
      return '/(tabs)';
  }
}

export function useAppMode(userProfile: any) {
  const userId = userProfile?.id ?? null;
  const role = getNormalizedUserRole(userProfile);
  const [, setRevision] = useState(0);

  useEffect(() => {
    const bump = () => setRevision(v => v + 1);
    modeListeners.add(bump);
    disciplineListeners.add(bump);
    return () => {
      modeListeners.delete(bump);
      disciplineListeners.delete(bump);
    };
  }, []);

  const setAppMode = useCallback(
    (nextMode: AppModeId) => {
      const updated = setStoredAppMode(nextMode, { id: userId, role });
      return updated;
    },
    [userId, role]
  );

  const setCardioDiscipline = useCallback(
    (nextDiscipline: CardioDisciplineId) => {
      const updated = setStoredCardioDiscipline(nextDiscipline, { id: userId });
      return updated;
    },
    [userId]
  );

  const allowedModes = getAllowedAppModes({ id: userId, role });
  const appMode = readStoredAppMode({ id: userId, role });
  const cardioDiscipline = readStoredCardioDiscipline({ id: userId });

  return {
    appMode,
    allowedModes,
    setAppMode,
    cardioDiscipline,
    setCardioDiscipline,
  };
}
