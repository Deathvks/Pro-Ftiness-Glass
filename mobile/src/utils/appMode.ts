import { useCallback, useSyncExternalStore } from 'react';

export type AppModeId = 'normal' | 'cardio' | 'trainer' | 'admin';
export type CardioDisciplineId = 'all' | 'running' | 'cycling' | 'swimming' | 'mind' | 'hiit' | 'walking';

export const MODE_VISIBLE_TABS: Record<AppModeId, readonly string[]> = {
  normal: ['index', 'social', 'nutrition', 'routines', 'hub'],
  cardio: ['cardio-dashboard', 'cardio-start', 'cardio-routes', 'nutrition', 'hub'],
  trainer: ['trainer-clients', 'trainer-chats', 'trainer-routines', 'trainer-exercises', 'hub'],
  admin: ['admin-panel', 'admin-notifications', 'admin-security', 'trainer-exercises', 'hub'],
};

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

export const CARDIO_DISCIPLINES: {
  id: CardioDisciplineId;
  label: string;
  shortLabel: string;
  unit: 'km' | 'm' | 'min';
  defaultGoal: number;
}[] = [
  { id: 'all', label: 'Todo', shortLabel: 'Todos', unit: 'km', defaultGoal: 25 },
  { id: 'running', label: 'Running', shortLabel: 'Running', unit: 'km', defaultGoal: 20 },
  { id: 'cycling', label: 'Ciclismo', shortLabel: 'Ciclismo', unit: 'km', defaultGoal: 60 },
  { id: 'swimming', label: 'Natación', shortLabel: 'Natación', unit: 'm', defaultGoal: 2000 },
  { id: 'mind', label: 'Yoga y Mente', shortLabel: 'Yoga', unit: 'min', defaultGoal: 90 },
  { id: 'hiit', label: 'HIIT / Indoor', shortLabel: 'Indoor', unit: 'min', defaultGoal: 120 },
  { id: 'walking', label: 'Trail / Paseo', shortLabel: 'Trail', unit: 'km', defaultGoal: 15 },
];

const modeListeners = new Set<() => void>();
const disciplineListeners = new Set<() => void>();
const goalListeners = new Set<() => void>();
let storeRevision = 0;

const CACHED_USER_META_KEY = 'pfg_cached_user_meta';
let pendingModeNavigation: { mode: AppModeId; tab: string } | null = null;

function notifyListeners(set: Set<() => void>) {
  storeRevision += 1;
  set.forEach(listener => listener());
}

function subscribeAppModeStore(listener: () => void) {
  modeListeners.add(listener);
  disciplineListeners.add(listener);
  goalListeners.add(listener);
  return () => {
    modeListeners.delete(listener);
    disciplineListeners.delete(listener);
    goalListeners.delete(listener);
  };
}

function getAppModeSnapshot() {
  return storeRevision;
}

export function cacheUserModeIdentity(userProfile: any) {
  if (userProfile?.id == null) return;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        CACHED_USER_META_KEY,
        JSON.stringify({
          id: userProfile.id,
          role: userProfile.role || 'user',
        })
      );
    }
  } catch {}
  notifyListeners(modeListeners);
}

export function clearCachedUserModeIdentity() {
  pendingModeNavigation = null;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(CACHED_USER_META_KEY);
    }
  } catch {}
  notifyListeners(modeListeners);
}

export function resolveEffectiveUserProfile(userProfile: any): any {
  if (userProfile?.id != null) return userProfile;
  try {
    if (typeof localStorage !== 'undefined') {
      const token = localStorage.getItem('pro_fitness_token');
      if (!token) return userProfile;
      const raw = localStorage.getItem(CACHED_USER_META_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.id != null) return parsed;
      }
    }
  } catch {}
  return userProfile;
}

export function setPendingModeNavigation(mode: AppModeId, tab: string) {
  pendingModeNavigation = { mode, tab };
  notifyListeners(modeListeners);
}

export function clearPendingModeNavigation(mode?: AppModeId) {
  if (!pendingModeNavigation) return;
  if (mode && pendingModeNavigation.mode !== mode) return;
  pendingModeNavigation = null;
  notifyListeners(modeListeners);
}

export function getPendingModeNavigation() {
  return pendingModeNavigation;
}

const getModeStorageKey = (userId: string | number | null | undefined) =>
  userId != null ? `pfg_app_mode_u${userId}` : 'pfg_app_mode_guest';

const getDisciplineStorageKey = (userId: string | number | null | undefined) =>
  userId != null ? `pfg_cardio_discipline_u${userId}` : 'pfg_cardio_discipline_guest';

const getGoalsStorageKey = (userId: string | number | null | undefined) =>
  userId != null ? `pfg_cardio_goals_u${userId}` : 'pfg_cardio_goals_guest';

export function getDefaultCardioGoals(): Record<CardioDisciplineId, number> {
  const defaults = {} as Record<CardioDisciplineId, number>;
  CARDIO_DISCIPLINES.forEach(d => {
    defaults[d.id] = d.defaultGoal;
  });
  return defaults;
}

export function readStoredCardioGoals(userProfile: any): Record<CardioDisciplineId, number> {
  const defaults = getDefaultCardioGoals();
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getGoalsStorageKey(userProfile?.id));
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const merged = { ...defaults };
        CARDIO_DISCIPLINES.forEach(d => {
          const val = Number(parsed[d.id]);
          if (Number.isFinite(val) && val > 0) merged[d.id] = val;
        });
        return merged;
      }
    }
  } catch {}
  return defaults;
}

export function setStoredCardioGoal(
  disciplineId: CardioDisciplineId,
  targetValue: number,
  userProfile: any
): Record<CardioDisciplineId, number> {
  const current = readStoredCardioGoals(userProfile);
  const disc = CARDIO_DISCIPLINES.find(d => d.id === disciplineId) || CARDIO_DISCIPLINES[0];
  const parsed = Number(targetValue);
  const nextVal = Number.isFinite(parsed) && parsed > 0 ? parsed : disc.defaultGoal;
  const next = { ...current, [disc.id]: nextVal };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getGoalsStorageKey(userProfile?.id), JSON.stringify(next));
    }
  } catch {}
  notifyListeners(goalListeners);
  return next;
}

export function getNormalizedUserRole(userProfile: any): string {
  const effective = resolveEffectiveUserProfile(userProfile);
  return String(effective?.role || 'user').toLowerCase().trim();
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
  if (role === 'admin') {
    return userProfile?.two_factor_enabled ? 'admin' : 'normal';
  }
  if (role === 'trainer') return 'trainer';
  return 'normal';
}

export function readStoredAppMode(userProfile: any): AppModeId {
  const effective = resolveEffectiveUserProfile(userProfile);
  const allowed = getAllowedAppModes(effective);
  const fallback = getDefaultAppMode(effective);
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getModeStorageKey(effective?.id)) as AppModeId | null;
      if (raw && allowed.includes(raw)) {
        if (raw === 'admin' && !effective?.two_factor_enabled) {
          return 'normal';
        }
        return raw;
      }
    }
  } catch {}
  return fallback;
}

export function setStoredAppMode(nextMode: AppModeId, userProfile: any): AppModeId {
  const effective = resolveEffectiveUserProfile(userProfile);
  const allowed = getAllowedAppModes(effective);
  const sanitized = allowed.includes(nextMode) ? nextMode : getDefaultAppMode(effective);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getModeStorageKey(effective?.id), sanitized);
    }
  } catch {}
  notifyListeners(modeListeners);
  return sanitized;
}

export function readStoredCardioDiscipline(userProfile: any): CardioDisciplineId {
  const effective = resolveEffectiveUserProfile(userProfile);
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getDisciplineStorageKey(effective?.id)) as CardioDisciplineId | null;
      if (raw && CARDIO_DISCIPLINES.some(d => d.id === raw)) return raw;
    }
  } catch {}
  return 'all';
}

export function setStoredCardioDiscipline(discipline: CardioDisciplineId, userProfile: any): CardioDisciplineId {
  const effective = resolveEffectiveUserProfile(userProfile);
  const valid = CARDIO_DISCIPLINES.some(d => d.id === discipline) ? discipline : 'all';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getDisciplineStorageKey(effective?.id), valid);
    }
  } catch {}
  notifyListeners(disciplineListeners);
  return valid;
}

export function getInitialTabNameForMode(mode: AppModeId, userProfile: any): string {
  const safeMode = isModeAllowedForUser(mode, userProfile) ? mode : getDefaultAppMode(userProfile);
  switch (safeMode) {
    case 'trainer':
      return 'trainer-clients';
    case 'admin':
      return 'admin-panel';
    case 'cardio':
      return 'cardio-dashboard';
    case 'normal':
    default:
      return 'index';
  }
}

export function getTabRouteForName(tabName: string): string {
  if (!tabName || tabName === 'index') return '/(tabs)';
  return `/(tabs)/${tabName}`;
}

export function getInitialTabRouteForMode(mode: AppModeId, userProfile: any): string {
  return getTabRouteForName(getInitialTabNameForMode(mode, userProfile));
}

export function getModeForTabRoute(
  route: string,
  currentMode: AppModeId,
  userProfile: any
): AppModeId | null {
  const clean = String(route || '').split('?')[0].replace(/\/+$/, '');
  if (!clean.startsWith('/(tabs)') && clean !== '/' && clean !== '') return null;
  const rawSegment =
    clean === '/' || clean === '' || clean === '/(tabs)' || clean === '/(tabs)/index'
      ? 'index'
      : clean.replace(/^\/\(tabs\)\//, '');
  const activeTabs = MODE_VISIBLE_TABS[currentMode] || MODE_VISIBLE_TABS.normal;
  if (activeTabs.includes(rawSegment)) return null;

  const allowed = getAllowedAppModes(userProfile);
  // Prioriza normal -> cardio -> trainer -> admin para rutas compartidas como nutrition o trainer-exercises
  const priorityOrder: AppModeId[] = ['normal', 'cardio', 'trainer', 'admin'];
  for (const candidate of priorityOrder) {
    if (allowed.includes(candidate) && MODE_VISIBLE_TABS[candidate].includes(rawSegment)) {
      return candidate;
    }
  }
  return null;
}

export function useAppMode(userProfile: any) {
  const revision = useSyncExternalStore(
    subscribeAppModeStore,
    getAppModeSnapshot,
    getAppModeSnapshot
  );
  const effectiveProfile = resolveEffectiveUserProfile(userProfile);
  const userId = effectiveProfile?.id ?? null;
  const role = getNormalizedUserRole(effectiveProfile);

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

  const setCardioGoal = useCallback(
    (disciplineId: CardioDisciplineId, targetValue: number) => {
      return setStoredCardioGoal(disciplineId, targetValue, { id: userId });
    },
    [userId]
  );

  // `revision` participa explícitamente en el cálculo para que React Compiler recompute en cada cambio.
  const allowedModes = revision >= 0 ? getAllowedAppModes({ id: userId, role }) : [];
  const appMode = revision >= 0 ? readStoredAppMode({ id: userId, role }) : 'normal';
  const cardioDiscipline = revision >= 0 ? readStoredCardioDiscipline({ id: userId }) : 'all';
  const cardioGoals = revision >= 0 ? readStoredCardioGoals({ id: userId }) : getDefaultCardioGoals();
  const pendingModeTarget = revision >= 0 ? getPendingModeNavigation() : null;

  return {
    appMode,
    allowedModes,
    setAppMode,
    cardioDiscipline,
    setCardioDiscipline,
    cardioGoals,
    setCardioGoal,
    pendingModeTarget,
    setPendingModeTarget: setPendingModeNavigation,
    clearPendingModeTarget: clearPendingModeNavigation,
  };
}
