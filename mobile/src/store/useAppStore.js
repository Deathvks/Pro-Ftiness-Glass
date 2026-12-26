import '@/utils/localStoragePolyfill';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { Appearance, Platform } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { getThemeBaseBackground } from '@/constants/theme';
import { CHRISTMAS_MISSION_SEEN_PREFIX } from '@/utils/christmasTheme';
import { createAuthSlice } from './authSlice';
import { createDataSlice } from './dataSlice';
import { createWorkoutSlice } from './workoutSlice';
import { createNotificationSlice } from './notificationSlice';
import { createGamificationSlice } from './gamificationSlice';
import { createSocialSlice } from './socialSlice';
import { createSyncSlice } from './syncSlice';
import { createStorySlice } from './storySlice';
import { createRoutineEditorSlice } from './routineEditorSlice';

// 'system' es una preferencia del usuario; el resto de la app trabaja siempre con el tema resuelto
export const resolveTheme = (pref) => {
    if (pref === 'system') {
        return Appearance.getColorScheme() === 'light' ? 'light' : 'dark';
    }
    return pref || 'oled';
};

let themeTestInterval = null;
const clearThemeTestInterval = () => {
    if (themeTestInterval) {
        clearInterval(themeTestInterval);
        themeTestInterval = null;
    }
};

const isDarkTheme = theme => !['light', 'ocean', 'desert'].includes(theme);
let nativeScheme;
let nativeBackground;
let nativeNavigationStyle;

export const applyNativeColorScheme = (pref, theme) => {
    if (Platform.OS === 'web') return;

    const scheme = pref === 'system' ? 'unspecified' : isDarkTheme(theme) ? 'dark' : 'light';
    if (scheme !== nativeScheme) {
        try {
            Appearance.setColorScheme(scheme);
            nativeScheme = scheme;
        } catch {}
    }

    if (Platform.OS !== 'android') return;

    const active = pref === 'system' ? resolveTheme(pref) : theme;
    const background = getThemeBaseBackground(active);
    if (background !== nativeBackground) {
        try {
            nativeBackground = background;
            void SystemUI.setBackgroundColorAsync(background).catch(() => {
                if (nativeBackground === background) nativeBackground = undefined;
            });
        } catch {
            nativeBackground = undefined;
        }
    }

    const style = isDarkTheme(active) ? 'light' : 'dark';
    if (style !== nativeNavigationStyle) {
        try {
            const NavigationBar = require('expo-navigation-bar');
            NavigationBar.setStyle(style);
            nativeNavigationStyle = style;
        } catch {}
    }
};

const initialThemePref = (typeof localStorage !== 'undefined' ? localStorage.getItem('theme') : null) || 'oled';

const useAppStore = create((set, get) => ({
    hydrateFromStorage: () => {
        if (typeof localStorage === 'undefined') return;
        
        const theme = localStorage.getItem('theme');
        if (theme) set({ themePreference: theme, theme: resolveTheme(theme) });
        
        const accent = localStorage.getItem('accent');
        if (accent) set({ accent });
        
        const haptics = localStorage.getItem('hapticsEnabled');
        if (haptics !== null) {
            try { set({ hapticsEnabled: JSON.parse(haptics) }); } catch(e){}
        }

        const galaxyEffects = localStorage.getItem('galaxyEffectsEnabled');
        if (galaxyEffects !== null) {
            try { set({ galaxyEffectsEnabled: JSON.parse(galaxyEffects) }); } catch(e){}
        }

        const christmasEffects = localStorage.getItem('christmasEffectsEnabled');
        if (christmasEffects !== null) {
            try { set({ christmasEffectsEnabled: JSON.parse(christmasEffects) }); } catch(e){}
        }
        
        const tours = ['tourCompleted', 'nutritionTourCompleted', 'routineTourCompleted', 'socialTourCompleted', 'hubTourCompleted'];
        const uid = get().userProfile?.id;
        tours.forEach(tour => {
            if (localStorage.getItem(tour) === 'true' || (uid && localStorage.getItem(`${tour}_${uid}`) === 'true')) {
                set({ [tour]: true });
            }
        });
        
        const routineDraft = localStorage.getItem('routineEditorState');
        if (routineDraft) {
            try { set({ routineEditorState: JSON.parse(routineDraft) }); } catch(e){}
        }
        
        // Hydrate AI queries
        const lastDate = localStorage.getItem('ai_last_date');
        const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
        let aiRemaining = localStorage.getItem('ai_remaining_uses');
        let aiLimit = localStorage.getItem('ai_daily_limit');
        
        if (lastDate !== today) {
            localStorage.removeItem('ai_remaining_uses');
            localStorage.setItem('ai_last_date', today);
            aiRemaining = null;
        }
        
        if (aiRemaining !== null) {
            set(state => ({
                gamification: {
                    ...state.gamification,
                    ai_queries_remaining: parseInt(aiRemaining, 10),
                    ai_queries_limit: aiLimit ? parseInt(aiLimit, 10) : 5
                }
            }));
        }

        // Rehidratar entrenamiento activo y temporizador de descanso tras initLocalStorage()
        get().hydrateWorkoutFromStorage?.();
    },
    isAppLocked: false,
    setAppLocked: (locked) => set({ isAppLocked: Boolean(locked) }),
    themePreference: initialThemePref,
    theme: resolveTheme(initialThemePref),
    setTheme: (pref) => {
        const current = get();
        if (pref === current.themePreference && !current.themeTest) return;
        clearThemeTestInterval();
        const resolved = pref === 'system' && current.themeTest?.previousTheme && pref === current.themePreference
            ? current.themeTest.previousTheme
            : resolveTheme(pref);
        set({ themePreference: pref, theme: resolved, themeTest: null });
        if (typeof localStorage !== 'undefined') localStorage.setItem('theme', pref);
    },
    // Re-sincroniza el tema cuando el usuario usa "Sistema" y cambia el modo del dispositivo
    syncSystemTheme: () => {
        const { themePreference, themeTest, theme } = get();
        if (themePreference === 'system' && !themeTest) {
            const resolved = resolveTheme('system');
            if (resolved !== theme) set({ theme: resolved });
        }
    },

    // --- Prueba temporal de temas bloqueados (igual que la web) ---
    themeTest: null, // { name, timeLeft, previousTheme }
    startThemeTest: (name = 'galaxy', durationSecs = 10) => {
        clearThemeTestInterval();
        const { theme, themeTest } = get();
        const previousTheme = themeTest?.previousTheme ?? theme;
        set({ theme: name, themeTest: { name, timeLeft: durationSecs, previousTheme } });
        themeTestInterval = setInterval(() => {
            const current = get().themeTest;
            if (!current) {
                clearThemeTestInterval();
                return;
            }
            const left = current.timeLeft - 1;
            if (left <= 0) {
                clearThemeTestInterval();
                const pref = get().themePreference || 'oled';
                const resolved = pref === 'system' ? current.previousTheme : resolveTheme(pref);
                set({ themeTest: null, theme: resolved });
            } else {
                set({ themeTest: { ...current, timeLeft: left } });
            }
        }, 1000);
    },
    cancelThemeTest: () => {
        const { themePreference, themeTest } = get();
        if (!themeTest) return;
        clearThemeTestInterval();
        const resolved = themePreference === 'system' ? themeTest.previousTheme : resolveTheme(themePreference);
        set({ themeTest: null, theme: resolved });
    },
    accent: (typeof localStorage !== 'undefined' && (typeof localStorage !== 'undefined' ? localStorage.getItem('accent') : null)) || '#3b82f6',
    setAccent: (accent) => {
        set({ accent });
        if (typeof localStorage !== 'undefined') if (typeof localStorage !== 'undefined') localStorage.setItem('accent', accent);
    },
    galaxyEffectsEnabled: (typeof localStorage !== 'undefined' && localStorage.getItem('galaxyEffectsEnabled') !== null)
        ? localStorage.getItem('galaxyEffectsEnabled') === 'true'
        : true,
    setGalaxyEffectsEnabled: (enabled) => {
        set({ galaxyEffectsEnabled: enabled });
        if (typeof localStorage !== 'undefined') localStorage.setItem('galaxyEffectsEnabled', JSON.stringify(enabled));
    },
    christmasEffectsEnabled: (typeof localStorage !== 'undefined' && localStorage.getItem('christmasEffectsEnabled') !== null)
        ? localStorage.getItem('christmasEffectsEnabled') === 'true'
        : true,
    setChristmasEffectsEnabled: (enabled) => {
        set({ christmasEffectsEnabled: enabled });
        if (typeof localStorage !== 'undefined') localStorage.setItem('christmasEffectsEnabled', JSON.stringify(enabled));
    },
    applyUnlockedBadges: (badges) => {
        if (!Array.isArray(badges)) return;
        set((state) => ({
            userProfile: state.userProfile
                ? { ...state.userProfile, unlocked_badges: badges }
                : state.userProfile,
            gamification: {
                ...state.gamification,
                unlockedBadges: badges,
            },
        }));
    },
    applyChristmasRewardResult: (res) => {
        if (!res || typeof res !== 'object') return;
        set((state) => {
            const nextBadges = Array.isArray(res.unlocked_badges)
                ? res.unlocked_badges
                : (state.gamification?.unlockedBadges || []);
            const nextXp = res.xp !== undefined ? Number(res.xp) : (state.gamification?.xp ?? state.userProfile?.xp);
            const nextLevel = res.level !== undefined ? Number(res.level) : (state.gamification?.level ?? state.userProfile?.level);
            return {
                userProfile: state.userProfile
                    ? {
                        ...state.userProfile,
                        unlocked_badges: nextBadges,
                        ...(nextXp !== undefined ? { xp: nextXp } : {}),
                        ...(nextLevel !== undefined ? { level: nextLevel } : {}),
                        christmasXpBonusPending: false,
                        christmasXpBonusClaimed: true,
                    }
                    : state.userProfile,
                gamification: {
                    ...state.gamification,
                    unlockedBadges: nextBadges,
                    ...(nextXp !== undefined ? { xp: nextXp } : {}),
                    ...(nextLevel !== undefined ? { level: nextLevel } : {}),
                    ...(res.xpBoost !== undefined ? { xpBoost: res.xpBoost } : {}),
                },
            };
        });
    },
    showChristmasUnlockModal: false,
    christmasUnlockMeta: null,
    openChristmasUnlockModal: (meta = null) => set({ showChristmasUnlockModal: true, christmasUnlockMeta: meta }),
    closeChristmasUnlockModal: () => set({ showChristmasUnlockModal: false, christmasUnlockMeta: null }),
    christmasMissionSeen: false,
    syncChristmasMissionSeen: async (userId) => {
        if (!userId) return;
        try {
            const val = await AsyncStorage.getItem(`${CHRISTMAS_MISSION_SEEN_PREFIX}${userId}`);
            const next = val === 'true';
            if (get().christmasMissionSeen !== next) {
                set({ christmasMissionSeen: next });
            }
        } catch {}
    },
    markChristmasMissionSeen: (userId) => {
        set({ christmasMissionSeen: true });
        if (!userId) return;
        AsyncStorage.setItem(`${CHRISTMAS_MISSION_SEEN_PREFIX}${userId}`, 'true').catch(() => {});
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(`${CHRISTMAS_MISSION_SEEN_PREFIX}${userId}`, 'true');
            }
        } catch {}
    },
    gymPassPromoTrigger: 0,
    notifyWorkoutCompletedForPromo: () => set((state) => ({ gymPassPromoTrigger: (state.gymPassPromoTrigger || 0) + 1 })),
    hubHighlights: {
        userId: null,
        guiasSeen: true,
        tutorialsSeen: true,
        asesoriaSeen: true,
        challengesSeen: true,
        gymPassSeen: true,
        securityBiometricSeen: true,
    },
    syncHubHighlights: async (userId) => {
        if (!userId) return;
        try {
            const [guiasVal, tutorialsVal, asesoriaVal, challengesVal, gymPassVal, securityBiometricVal] = await Promise.all([
                AsyncStorage.getItem(`visited_guias_${userId}`),
                AsyncStorage.getItem(`tutorials_opened_from_hub_${userId}`),
                AsyncStorage.getItem(`visited_asesoria_${userId}`),
                AsyncStorage.getItem(`visited_challenges_v2_${userId}`),
                AsyncStorage.getItem(`visited_gym_pass_v1_${userId}`),
                AsyncStorage.getItem(`visited_security_biometric_v1_${userId}`),
            ]);
            set((state) => {
                const prev = state.hubHighlights;
                const sameUser = prev?.userId === userId;
                const nextGuias = guiasVal === 'true' || (sameUser && prev.guiasSeen === true && prev._markedGuias === true);
                const nextTutorials = tutorialsVal === 'true' || (sameUser && prev.tutorialsSeen === true && prev._markedTutorials === true);
                const nextAsesoria = asesoriaVal === 'true' || (sameUser && prev.asesoriaSeen === true && prev._markedAsesoria === true);
                const nextChallenges = challengesVal === 'true' || (sameUser && prev.challengesSeen === true && prev._markedChallenges === true);
                const nextGymPass = gymPassVal === 'true' || (sameUser && prev.gymPassSeen === true && prev._markedGymPass === true);
                const nextSecurityBiometric = securityBiometricVal === 'true' || (sameUser && prev.securityBiometricSeen === true && prev._markedSecurityBiometric === true);
                if (
                    sameUser &&
                    prev.guiasSeen === nextGuias &&
                    prev.tutorialsSeen === nextTutorials &&
                    prev.asesoriaSeen === nextAsesoria &&
                    prev.challengesSeen === nextChallenges &&
                    prev.gymPassSeen === nextGymPass &&
                    prev.securityBiometricSeen === nextSecurityBiometric
                ) {
                    return state;
                }
                return {
                    hubHighlights: {
                        userId,
                        guiasSeen: nextGuias,
                        tutorialsSeen: nextTutorials,
                        asesoriaSeen: nextAsesoria,
                        challengesSeen: nextChallenges,
                        gymPassSeen: nextGymPass,
                        securityBiometricSeen: nextSecurityBiometric,
                        _markedGuias: sameUser ? Boolean(prev._markedGuias) : false,
                        _markedTutorials: sameUser ? Boolean(prev._markedTutorials) : false,
                        _markedAsesoria: sameUser ? Boolean(prev._markedAsesoria) : false,
                        _markedChallenges: sameUser ? Boolean(prev._markedChallenges) : false,
                        _markedGymPass: sameUser ? Boolean(prev._markedGymPass) : false,
                        _markedSecurityBiometric: sameUser ? Boolean(prev._markedSecurityBiometric) : false,
                    },
                };
            });
        } catch {}
    },
    markHubHighlightSeen: (userId, key) => {
        const keyMap = {
            guias: { storage: 'visited_guias_', field: 'guiasSeen', mark: '_markedGuias' },
            tutorials: { storage: 'tutorials_opened_from_hub_', field: 'tutorialsSeen', mark: '_markedTutorials' },
            asesoria: { storage: 'visited_asesoria_', field: 'asesoriaSeen', mark: '_markedAsesoria' },
            challenges: { storage: 'visited_challenges_v2_', field: 'challengesSeen', mark: '_markedChallenges' },
            gymPass: { storage: 'visited_gym_pass_v1_', field: 'gymPassSeen', mark: '_markedGymPass' },
            securityBiometric: { storage: 'visited_security_biometric_v1_', field: 'securityBiometricSeen', mark: '_markedSecurityBiometric' },
        };
        const meta = keyMap[key];
        if (!meta || !userId) return;
        set((state) => {
            const prev = state.hubHighlights?.userId === userId
                ? state.hubHighlights
                : { userId, guiasSeen: true, tutorialsSeen: true, asesoriaSeen: true, challengesSeen: true, gymPassSeen: true, securityBiometricSeen: true };
            return {
                hubHighlights: {
                    ...prev,
                    userId,
                    [meta.field]: true,
                    [meta.mark]: true,
                },
            };
        });
        AsyncStorage.setItem(`${meta.storage}${userId}`, 'true').catch(() => {});
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(`${meta.storage}${userId}`, 'true');
            }
        } catch {}
    },
    ...createAuthSlice(set, get),
    ...createDataSlice(set, get),
    ...createWorkoutSlice(set, get),
    ...createNotificationSlice(set, get),
    ...createGamificationSlice(set, get),
    ...createSocialSlice(set, get),
    ...createSyncSlice(set, get),
    ...createStorySlice(set, get),
    ...createRoutineEditorSlice(set, get),

    // --- Animations Queue ---
    referralAnimationQueue: [],
    addReferralAnimation: (data) => set((state) => ({
        referralAnimationQueue: [...state.referralAnimationQueue, data]
    })),
    shiftReferralAnimation: () => set((state) => ({
        referralAnimationQueue: state.referralAnimationQueue.slice(1)
    })),

    // --- Configuración Global: Vibración (Haptics) ---
    hapticsEnabled: (() => {
        try {
            const stored = (typeof localStorage !== 'undefined' ? localStorage.getItem('hapticsEnabled') : null);
            return stored === null ? true : JSON.parse(stored);
        } catch (e) {
            return true;
        }
    })(),

    setHapticsEnabled: (enabled) => {
        try {
            if (typeof localStorage !== 'undefined') localStorage.setItem('hapticsEnabled', JSON.stringify(enabled));
        } catch (e) {
            console.warn('Error saving haptics preference', e);
        }
        set({ hapticsEnabled: enabled });
    },

    // --- Configuración Global: Sonido de Descanso ---
    restSoundEnabled: (() => {
        try {
            const stored = (typeof localStorage !== 'undefined' ? localStorage.getItem('restSoundEnabled') : null);
            return stored === null ? true : JSON.parse(stored);
        } catch (e) {
            return true;
        }
    })(),

    setRestSoundEnabled: (enabled) => {
        try {
            if (typeof localStorage !== 'undefined') localStorage.setItem('restSoundEnabled', JSON.stringify(enabled));
        } catch (e) {
            console.warn('Error saving rest sound preference', e);
        }
        set({ restSoundEnabled: enabled });
    },

    // --- Tutoriales guiados interactivos bajo demanda ---
    activeTutorial: null,
    showTutorialsCenter: false,
    setShowTutorialsCenter: (visible) => set({ showTutorialsCenter: Boolean(visible) }),
    startPageTutorial: (tutorial, returnToHub = false) => set({
        activeTutorial: tutorial ? { tutorial, returnToHub: Boolean(returnToHub), startedAt: Date.now() } : null,
    }),
    clearPageTutorial: () => set({ activeTutorial: null }),

    // --- Configuración Global: Tour Guiado General ---
    tourCompleted: (() => {
        try {
            return (typeof localStorage !== 'undefined' ? localStorage.getItem('tourCompleted') : null) === 'true';
        } catch (e) {
            return false;
        }
    })(),

    completeTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('tourCompleted', 'true');
                const uid = get().userProfile?.id;
                if (uid) localStorage.setItem(`tourCompleted_${uid}`, 'true');
            }
        } catch (e) {
            console.warn(e);
        }
        set({ tourCompleted: true });
    },

    resetTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('tourCompleted');
                const uid = get().userProfile?.id;
                if (uid) localStorage.removeItem(`tourCompleted_${uid}`);
            }
        } catch (e) { }
        set({ tourCompleted: false });
    },

    // --- Configuración Global: Tour Nutrición ---
    nutritionTourCompleted: (() => {
        try {
            return (typeof localStorage !== 'undefined' ? localStorage.getItem('nutritionTourCompleted') : null) === 'true';
        } catch (e) {
            return false;
        }
    })(),

    completeNutritionTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('nutritionTourCompleted', 'true');
                const uid = get().userProfile?.id;
                if (uid) localStorage.setItem(`nutritionTourCompleted_${uid}`, 'true');
            }
        } catch (e) {
            console.warn(e);
        }
        set({ nutritionTourCompleted: true });
    },

    resetNutritionTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('nutritionTourCompleted');
                const uid = get().userProfile?.id;
                if (uid) localStorage.removeItem(`nutritionTourCompleted_${uid}`);
            }
        } catch (e) { }
        set({ nutritionTourCompleted: false });
    },

    // --- Configuración Global: Tour Rutinas ---
    routineTourCompleted: (() => {
        try {
            return (typeof localStorage !== 'undefined' ? localStorage.getItem('routineTourCompleted') : null) === 'true';
        } catch (e) {
            return false;
        }
    })(),

    completeRoutineTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('routineTourCompleted', 'true');
                const uid = get().userProfile?.id;
                if (uid) localStorage.setItem(`routineTourCompleted_${uid}`, 'true');
            }
        } catch (e) {
            console.warn(e);
        }
        set({ routineTourCompleted: true });
    },

    resetRoutineTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('routineTourCompleted');
                const uid = get().userProfile?.id;
                if (uid) localStorage.removeItem(`routineTourCompleted_${uid}`);
            }
        } catch (e) { }
        set({ routineTourCompleted: false });
    },

    // --- Configuración Global: Tour Social ---
    socialTourCompleted: (() => {
        try {
            return (typeof localStorage !== 'undefined' ? localStorage.getItem('socialTourCompleted') : null) === 'true';
        } catch (e) {
            return false;
        }
    })(),

    completeSocialTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('socialTourCompleted', 'true');
                const uid = get().userProfile?.id;
                if (uid) localStorage.setItem(`socialTourCompleted_${uid}`, 'true');
            }
        } catch (e) {
            console.warn(e);
        }
        set({ socialTourCompleted: true });
    },

    resetSocialTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('socialTourCompleted');
                const uid = get().userProfile?.id;
                if (uid) localStorage.removeItem(`socialTourCompleted_${uid}`);
            }
        } catch (e) { }
        set({ socialTourCompleted: false });
    },

    // --- Configuración Global: Tour Hub ---
    hubTourCompleted: (() => {
        try {
            return (typeof localStorage !== 'undefined' ? localStorage.getItem('hubTourCompleted') : null) === 'true';
        } catch (e) {
            return false;
        }
    })(),

    completeHubTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('hubTourCompleted', 'true');
                const uid = get().userProfile?.id;
                if (uid) localStorage.setItem(`hubTourCompleted_${uid}`, 'true');
            }
        } catch (e) {
            console.warn(e);
        }
        set({ hubTourCompleted: true });
    },

    resetHubTour: () => {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('hubTourCompleted');
                const uid = get().userProfile?.id;
                if (uid) localStorage.removeItem(`hubTourCompleted_${uid}`);
            }
        } catch (e) { }
        set({ hubTourCompleted: false });
    },

    // Sincronización bidireccional de tours para el usuario activo
    syncToursForUser: (profile) => {
        if (!profile?.id || typeof localStorage === 'undefined') return;
        const uid = profile.id;
        const tourList = [
            'tourCompleted',
            'nutritionTourCompleted',
            'routineTourCompleted',
            'socialTourCompleted',
            'hubTourCompleted',
        ];
        tourList.forEach((key) => {
            try {
                const userDone = localStorage.getItem(`${key}_${uid}`) === 'true';
                const globalDone = localStorage.getItem(key) === 'true';
                if (userDone && !globalDone) {
                    localStorage.setItem(key, 'true');
                } else if (globalDone && !userDone) {
                    localStorage.setItem(`${key}_${uid}`, 'true');
                }
                if (userDone || globalDone) {
                    set({ [key]: true });
                }
            } catch {}
        });
    }
}));

export default useAppStore;
