/* frontend/src/store/authSlice.js */
import * as authService from '../services/authService';
import * as passkeyService from '../services/passkeyService';
import { clearSudoToken } from './sudoStore';
import * as userService from '../services/userService';
import { clearDevicePush, updatePushPreferences } from '../services/notificationService';
import { APP_VERSION, CURRENT_WELCOME_TITLE, hasSeenCurrentWelcome, isNewerVersion } from '../config/version';
import { EMAIL_CONSENT_VERSION } from '../config/emailConsent';
import { PUSH_CONSENT_VERSION } from '../config/pushConsent';

const CACHE_VERSION_KEY = 'pfg_cache_version';
const INITIAL_CACHE_KEY = 'pfg_cached_initial_state_v1';
export const COOKIE_CONSENT_KEY = 'cookie_consent';
export const COOKIE_CONSENT_VERSION_KEY = 'cookie_consent_version';
// Incrementar esta versión invalida consentimientos previos para volver a mostrar el modal a todos los usuarios.
export const COOKIE_CONSENT_VERSION = '2026-11-17-v2';

const getStoredCookieConsent = () => {
    const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
    const consentVersion = localStorage.getItem(COOKIE_CONSENT_VERSION_KEY);
    if (!consent || consentVersion !== COOKIE_CONSENT_VERSION) {
        return null;
    }
    return consent;
};

const getCachedUserProfile = () => {
    try {
        if (!localStorage.getItem('pro_fitness_token')) return null;
        const raw = localStorage.getItem(INITIAL_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed?.userProfile && typeof parsed.userProfile === 'object' && parsed.userProfile.id
            ? parsed.userProfile
            : null;
    } catch {
        return null;
    }
};

// Esta función se encarga de limpiar el almacenamiento local relacionado con la sesión.
const deleteIndexedDbSafe = (dbName) => {
    try {
        if (typeof indexedDB === 'undefined') return;
        const req = indexedDB.deleteDatabase(dbName);
        req.onerror = () => {};
        req.onblocked = () => {};
    } catch {
        // ignore
    }
};

const purgePrivateBrowserCaches = ({ clearOfflineQueue = false } = {}) => {
    try {
        if (typeof caches !== 'undefined') {
            caches.delete('api-read-cache').catch(() => {});
            caches.delete('user-uploads-cache').catch(() => {});
        }
    } catch {
        // ignore
    }
    if (clearOfflineQueue) {
        deleteIndexedDbSafe('workbox-background-sync');
        deleteIndexedDbSafe('PFGBugReportDB');
    }
    try {
        if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
            navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_PRIVATE_CACHES' });
        }
    } catch {
        // ignore
    }
};

const clearAuthStorage = ({ isManualLogout = false } = {}) => {
    const keysToRemove = [
        'pro_fitness_token',
        'fittrack_token',
        INITIAL_CACHE_KEY,
        'lastView',
        'templateRoutinesSearchQuery',
        'templateRoutinesSelectedCategory',
        'templateRoutinesSelectedDifficulty',
        'templateRoutinesShowFilters',
        'pfg_social_feed_cache',
        'pfg_social_feed_scope',
        'viewed_stories_cache',
        'user_gym',
        'pfg_last_login_check_date',
        'pfg_pending_target_view',
        'onboarding_data',
        'temp_onboarding_data',
        'onboarding_step',
        'pending_ref',
        'bug_report_draft',
    ];

    if (isManualLogout) {
        keysToRemove.push('offline_sync_queue');
    }

    for (const key of keysToRemove) {
        try {
            localStorage.removeItem(key);
        } catch {
            // ignore
        }
    }

    try {
        for (let i = localStorage.length - 1; i >= 0; i -= 1) {
            const k = localStorage.key(i);
            if (k && (k.startsWith('user_gym_') || k.startsWith('pfg_unread_'))) {
                localStorage.removeItem(k);
            }
        }
    } catch {
        // ignore
    }

    try {
        if (typeof sessionStorage !== 'undefined') {
            sessionStorage.clear();
        }
    } catch {
        // ignore
    }

    purgePrivateBrowserCaches({ clearOfflineQueue: isManualLogout });
};

// Definimos el "slice" o parte del store que gestiona la autenticación y el perfil.
export const createAuthSlice = (set, get) => {
    const cachedProfile = getCachedUserProfile();
    const syncConsentPreferences = async ({
        googleSignIn,
        emailActivity,
        emailMarketing,
        emailCoaching,
        pushTraining,
        pushCoaching,
        pushNews,
    }) => {
        const consentValue = googleSignIn ? 'accepted' : 'declined';
        localStorage.setItem(COOKIE_CONSENT_KEY, consentValue);
        localStorage.setItem(COOKIE_CONSENT_VERSION_KEY, COOKIE_CONSENT_VERSION);
        set({ cookieConsent: consentValue, cookieBannerForceConfig: false });

        if (!get().isAuthenticated || !localStorage.getItem('pro_fitness_token')) {
            return;
        }

        const payload = {
            email_activity_notifications: Boolean(emailActivity),
            email_marketing_consent: Boolean(emailMarketing),
            email_coaching_consent: Boolean(emailCoaching),
            ...(emailMarketing || emailCoaching ? { emailConsentVersion: EMAIL_CONSENT_VERSION } : {}),
        };

        const pushEntries = [
            ['training', pushTraining],
            ['coaching', pushCoaching],
            ['news', pushNews],
        ].filter(([, value]) => typeof value === 'boolean');

        try {
            const [response] = await Promise.all([
                userService.updateUserProfile(payload),
                ...pushEntries.map(([purpose, granted]) =>
                    updatePushPreferences(purpose, Boolean(granted), PUSH_CONSENT_VERSION).catch(() => null)
                ),
            ]);
            const updatedProfile = response?.user || response;
            set((state) => {
                const prevPush = state.userProfile?.push_consents || {};
                const nextPush = { ...prevPush };
                const nowIso = new Date().toISOString();
                for (const [purpose, granted] of pushEntries) {
                    nextPush[purpose] = granted
                        ? { version: PUSH_CONSENT_VERSION, grantedAt: prevPush[purpose]?.grantedAt || nowIso }
                        : { ...(prevPush[purpose] || {}), withdrawnAt: nowIso };
                }

                return {
                    userProfile: updatedProfile && typeof updatedProfile === 'object' && updatedProfile.id
                        ? { ...state.userProfile, ...updatedProfile, push_consents: nextPush }
                        : {
                            ...(state.userProfile || {}),
                            email_activity_notifications: payload.email_activity_notifications,
                            email_marketing_consent: payload.email_marketing_consent,
                            email_coaching_consent: payload.email_coaching_consent,
                            push_consents: nextPush,
                        },
                };
            });
        } catch (error) {
            console.warn('No se pudieron sincronizar las preferencias de consentimiento:', error);
        }
    };

    return {
    // --- ESTADO INICIAL ---
    isAuthenticated: !!localStorage.getItem('pro_fitness_token'),
    token: localStorage.getItem('pro_fitness_token'),
    userProfile: cachedProfile,
    isLoading: !cachedProfile,
    showWelcomeModal: false,
    welcomeRemoteVersion: null,
    welcomeRemoteData: null,
    show2FAPromo: false,
    tourActive: false,
    sessionExpired: false, // <-- NUEVO: Estado para el modal instantáneo de caducidad

    // --- INICIO MODIFICACIÓN 2FA ---
    // Estado para saber si estamos esperando el código de segunda fase
    twoFactorPending: null, // Contendrá { userId, method, email? } si se requiere 2FA
    // --- FIN MODIFICACIÓN 2FA ---

    // Inicializamos leyendo directamente para evitar "flash" del banner.
    // Requerimos coincidencia de versión para volver a mostrar el aviso cuando cambien las condiciones.
    cookieConsent: getStoredCookieConsent(),
    cookieBannerForceConfig: false,

    // --- ACCIONES ---

    // Inicia sesión: guarda el token, actualiza el estado.
    // MODIFICADO: Ahora guarda también el userProfile si viene en la respuesta.
    handleLogin: async (credentials) => {
        const response = await authService.loginUser(credentials);

        // --- INICIO MODIFICACIÓN 2FA ---
        // Si el backend indica que se requiere 2FA, guardamos estado y paramos aquí.
        if (response.requires2FA) {
            set({
                twoFactorPending: {
                    userId: response.userId,
                    method: response.method,
                    email: credentials.email,
                    rememberMe: credentials.rememberMe
                }
            });
            return;
        }
        // --- FIN MODIFICACIÓN 2FA ---

        // Flujo normal si no hay 2FA o ya devolvió token
        // MODIFICACIÓN: Extraemos 'user' además del token
        const { token, user } = response;

        localStorage.removeItem('fittrack_token');
        localStorage.setItem('pro_fitness_token', token);
        try { sessionStorage.setItem('pfg_pwa_just_logged_in', '1'); } catch {}

        // Al establecer isAuthenticated: true, el componente MainAppLayout se montará.
        // Guardamos userProfile inmediatamente para tener la foto y datos disponibles.
        set({
            token,
            isAuthenticated: true,
            twoFactorPending: null,
            userProfile: user || null, // Guardamos el usuario si existe
            sessionExpired: false // Reiniciamos por si acaso
        });
    },

    // Inicia sesión con Passkey (Face ID / Touch ID / Huella / Windows Hello)
    handlePasskeyLogin: async ({ email = '', rememberMe = true } = {}) => {
        const response = await passkeyService.loginWithPasskey({ email, rememberMe });
        const { token, user } = response;

        localStorage.removeItem('fittrack_token');
        localStorage.setItem('pro_fitness_token', token);
        try { sessionStorage.setItem('pfg_pwa_just_logged_in', '1'); } catch {}

        set({
            token,
            isAuthenticated: true,
            twoFactorPending: null,
            userProfile: user || null,
            sessionExpired: false
        });
    },

    // Inicia sesión con Google
    handleGoogleLogin: async (payload) => {
        // CORRECCIÓN: Compatibilidad con LoginScreen.jsx (si llega string, lo hace objeto)
        const finalPayload = typeof payload === 'string' ? { token: payload } : payload;
        const response = await authService.googleLogin(finalPayload);

        if (response.requires2FA) {
            set({
                twoFactorPending: {
                    userId: response.userId,
                    method: response.method
                }
            });
            return;
        }

        const { token, user } = response;

        localStorage.removeItem('fittrack_token');
        localStorage.setItem('pro_fitness_token', token);
        try { sessionStorage.setItem('pfg_pwa_just_logged_in', '1'); } catch {}

        set({
            token,
            isAuthenticated: true,
            twoFactorPending: null,
            userProfile: user || null,
            sessionExpired: false
        });
    },

    // Inicia sesión con Discord
    handleDiscordLogin: async (payload) => {
        // CORRECCIÓN: Compatibilidad con LoginScreen.jsx
        const finalPayload = typeof payload === 'string' ? { token: payload } : payload;
        const response = await authService.discordLogin(finalPayload);

        if (response.requires2FA) {
            set({
                twoFactorPending: {
                    userId: response.userId,
                    method: response.method
                }
            });
            return;
        }

        const { token, user } = response;

        localStorage.removeItem('fittrack_token');
        localStorage.setItem('pro_fitness_token', token);
        try { sessionStorage.setItem('pfg_pwa_just_logged_in', '1'); } catch {}

        set({
            token,
            isAuthenticated: true,
            twoFactorPending: null,
            userProfile: user || null,
            sessionExpired: false
        });
    },

    // Inicia sesión con Facebook
    handleFacebookLogin: async (payload) => {
        // CORRECCIÓN: Compatibilidad con LoginScreen.jsx
        const finalPayload = typeof payload === 'string' ? { token: payload } : payload;
        const response = await authService.facebookLogin(finalPayload);

        if (response.requires2FA) {
            set({
                twoFactorPending: {
                    userId: response.userId,
                    method: response.method
                }
            });
            return;
        }

        const { token, user } = response;

        localStorage.removeItem('fittrack_token');
        localStorage.setItem('pro_fitness_token', token);
        try { sessionStorage.setItem('pfg_pwa_just_logged_in', '1'); } catch {}

        set({
            token,
            isAuthenticated: true,
            twoFactorPending: null,
            userProfile: user || null,
            sessionExpired: false
        });
    },

    // Inicia sesión con X
    handleXLogin: async (payload) => {
        // payload siempre suele ser objeto { code, redirectUri, codeVerifier }
        const response = await authService.xLogin(payload);

        if (response.requires2FA) {
            set({
                twoFactorPending: {
                    userId: response.userId,
                    method: response.method
                }
            });
            return;
        }

        const { token, user } = response;

        localStorage.removeItem('fittrack_token');
        localStorage.setItem('pro_fitness_token', token);
        try { sessionStorage.setItem('pfg_pwa_just_logged_in', '1'); } catch {}

        set({
            token,
            isAuthenticated: true,
            twoFactorPending: null,
            userProfile: user || null,
            sessionExpired: false
        });
    },

    // Inicia sesión con GitHub
    handleGithubLogin: async (payload) => {
        // CORRECCIÓN: Compatibilidad con LoginScreen.jsx (GitHub usa 'code')
        const finalPayload = typeof payload === 'string' ? { code: payload } : payload;
        const response = await authService.githubLogin(finalPayload);

        if (response.requires2FA) {
            set({
                twoFactorPending: {
                    userId: response.userId,
                    method: response.method
                }
            });
            return;
        }

        const { token, user } = response;

        localStorage.removeItem('fittrack_token');
        localStorage.setItem('pro_fitness_token', token);
        try { sessionStorage.setItem('pfg_pwa_just_logged_in', '1'); } catch {}

        set({
            token,
            isAuthenticated: true,
            twoFactorPending: null,
            userProfile: user || null,
            sessionExpired: false
        });
    },

    // Inicia sesión con Spotify
    handleSpotifyLogin: async (payload) => {
        // payload siempre suele ser objeto { code, redirectUri }
        const response = await authService.spotifyLogin(payload);

        if (response.requires2FA) {
            set({
                twoFactorPending: {
                    userId: response.userId,
                    method: response.method
                }
            });
            return;
        }

        const { token, user } = response;

        localStorage.removeItem('fittrack_token');
        localStorage.setItem('pro_fitness_token', token);
        try { sessionStorage.setItem('pfg_pwa_just_logged_in', '1'); } catch {}

        set({
            token,
            isAuthenticated: true,
            twoFactorPending: null,
            userProfile: user || null,
            sessionExpired: false
        });
    },

    // --- INICIO MODIFICACIÓN 2FA ---
    // Nueva acción para completar el login con el código 2FA
    handleVerify2FA: async (verificationData) => {
        // verificationData trae { userId, token/code, method }
        // MODIFICACIÓN: Extraemos 'user' además del token si el backend lo devuelve
        const { token, user } = await authService.verify2FALogin(verificationData);

        localStorage.removeItem('fittrack_token');
        localStorage.setItem('pro_fitness_token', token);
        try { sessionStorage.setItem('pfg_pwa_just_logged_in', '1'); } catch {}

        // Limpiamos el estado pendiente y marcamos autenticado.
        set({
            token,
            isAuthenticated: true,
            twoFactorPending: null,
            userProfile: user || null,
            sessionExpired: false
        });
    },

    // Acción para cancelar el proceso de 2FA y volver al login normal
    cancelTwoFactor: () => {
        set({ twoFactorPending: null });
    },
    // --- FIN MODIFICACIÓN 2FA ---

    // Cierra sesión (LOGOUT MANUAL)
    handleLogout: () => {
        clearSudoToken();
        if (get().isAuthenticated) void clearDevicePush().catch(() => console.warn('No se pudo desvincular el dispositivo push.'));
        clearAuthStorage({ isManualLogout: true });
        // MODIFICACIÓN: No limpiamos el estado del workout para que persista
        // get().clearWorkoutState(); 
        get().clearDataState();
        set({
            isAuthenticated: false,
            token: null,
            userProfile: null,
            isLoading: false,
            twoFactorPending: null,
            sessionExpired: false
            // NO reseteamos cookieConsent aquí
        });
    },

    // Maneja la EXPIRACIÓN DE SESIÓN (LOGOUT AUTOMÁTICO)
    handleSessionExpiry: () => {
        clearAuthStorage();
        // Mantenemos el workout activo en localStorage (NO llamamos a clearWorkoutState)
        get().clearDataState();

        // <-- MODIFICADO: Solo eliminamos el token y activamos la caducidad.
        // Mantenemos isAuthenticated en true temporalmente y el perfil para que no salte al login y la interfaz de fondo no cambie bruscamente.
        set({
            token: null,
            isLoading: false,
            twoFactorPending: null,
            sessionExpired: true // Activamos el modal
        });
    },

    // Actualiza el perfil del usuario (llamada completa al backend + recarga)
    updateUserProfile: async (formData) => {
        try {
            await userService.updateUserProfile(formData);
            await get().fetchInitialData();
            return { success: true, message: 'Perfil actualizado.' };
        } catch (error) {
            return { success: false, message: `Error: ${error.message}` };
        }
    },

    // Acción para actualizar manualmente el estado del perfil localmente (sin llamada al backend)
    // Útil para actualizaciones optimistas o cambios simples.
    setUserProfile: (profile) => {
        set({ userProfile: profile });
    },

    // Comprueba si se debe mostrar el modal de bienvenida
    checkWelcomeModal: () => {
        const lastSeenVersion = localStorage.getItem('lastSeenVersion');
        const lastSeenWelcomeTitle = localStorage.getItem('lastSeenWelcomeTitle');
        const currentWelcomeTitle = CURRENT_WELCOME_TITLE;
        const shouldShow = !hasSeenCurrentWelcome(lastSeenWelcomeTitle, currentWelcomeTitle);
        if (!shouldShow) {
            localStorage.setItem('lastSeenVersion', APP_VERSION);
            localStorage.setItem('lastSeenWelcomeTitle', currentWelcomeTitle);
            localStorage.setItem(CACHE_VERSION_KEY, APP_VERSION);
        }
        if (shouldShow) {
            localStorage.setItem(CACHE_VERSION_KEY, APP_VERSION);
            set({ showWelcomeModal: true });
        }
    },

    // Dispara el modal de bienvenida en caliente cuando /version.json detecta nueva versión sin recargar la página
    triggerRemoteWelcomeModal: (remoteVersion, remoteData = null) => {
        const targetVersion = remoteVersion || APP_VERSION;
        const lastSeenVersion = localStorage.getItem('lastSeenVersion');
        const shouldShow = !lastSeenVersion || isNewerVersion(lastSeenVersion, targetVersion);
        if (shouldShow) {
            set({
                showWelcomeModal: true,
                welcomeRemoteVersion: targetVersion,
                welcomeRemoteData: remoteData || null,
                show2FAPromo: false,
                tourActive: false,
            });
        }
    },

    // Cierra el modal de bienvenida
    closeWelcomeModal: () => {
        const effectiveVersion = get().welcomeRemoteVersion || APP_VERSION;
        const lastSeenVersion = localStorage.getItem('lastSeenVersion');
        if (!lastSeenVersion || isNewerVersion(lastSeenVersion, effectiveVersion) || lastSeenVersion === effectiveVersion) {
            localStorage.setItem('lastSeenVersion', effectiveVersion);
            localStorage.setItem(CACHE_VERSION_KEY, effectiveVersion);
        }
        const effectiveTitle = get().welcomeRemoteData?.welcome?.title || CURRENT_WELCOME_TITLE;
        localStorage.setItem('lastSeenWelcomeTitle', effectiveTitle);
        set({ showWelcomeModal: false, welcomeRemoteVersion: null, welcomeRemoteData: null });
    },

    setShow2FAPromo: (val) => set({ show2FAPromo: val }),
    setTourActive: (val) => set({ tourActive: val }),

    // --- GESTIÓN DE COOKIES ---
    checkCookieConsent: () => {
        set({ cookieConsent: getStoredCookieConsent() });
    },

    handleAcceptCookies: () => syncConsentPreferences({
        googleSignIn: true,
        emailActivity: true,
        emailMarketing: true,
        emailCoaching: true,
        pushTraining: true,
        pushCoaching: true,
        pushNews: true,
    }),

    handleDeclineCookies: () => syncConsentPreferences({
        googleSignIn: false,
        emailActivity: false,
        emailMarketing: false,
        emailCoaching: false,
        pushTraining: false,
        pushCoaching: false,
        pushNews: false,
    }),

    handleSaveCookiePreferences: (preferences = {}) => syncConsentPreferences({
        googleSignIn: Boolean(preferences.googleSignIn),
        emailActivity: Boolean(preferences.emailActivity),
        emailMarketing: Boolean(preferences.emailMarketing),
        emailCoaching: Boolean(preferences.emailCoaching),
        pushTraining: Boolean(preferences.pushTraining),
        pushCoaching: Boolean(preferences.pushCoaching),
        pushNews: Boolean(preferences.pushNews),
    }),

    resetCookieConsent: (openConfig = false) => {
        localStorage.removeItem(COOKIE_CONSENT_KEY);
        localStorage.removeItem(COOKIE_CONSENT_VERSION_KEY);
        set({ cookieConsent: null, cookieBannerForceConfig: Boolean(openConfig) });
    },
    };
};
