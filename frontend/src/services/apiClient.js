/* frontend/src/services/apiClient.js */
import useAppStore from '../store/useAppStore';
import { clearSudoToken, getValidSudoToken, requestSudoVerification } from '../store/sudoStore';
import { Capacitor } from '@capacitor/core';
import { APP_VERSION } from '../config/version';
import { attachAppCheckHeaderIfNeeded } from './appCheckService';

const CANONICAL_API_BASE_URL = 'https://profitnessglass.es/api';

const resolveApiBaseUrl = () => {
    const envUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();
    const isLocalDev = typeof window !== 'undefined' && 
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
        !Capacitor.isNativePlatform();

    if (isLocalDev) {
        if (envUrl && (envUrl.startsWith('/') || envUrl.includes('localhost') || envUrl.includes('127.0.0.1'))) {
            return envUrl;
        }
        return '/api';
    }
    if (!envUrl || envUrl.includes('localhost') || envUrl.includes('10.0.2.2') || envUrl.includes('zeabur')) {
        return CANONICAL_API_BASE_URL;
    }
    return envUrl;
};

const API_BASE_URL = resolveApiBaseUrl();

const apiClient = async (endpoint, options = {}) => {
    const token = useAppStore.getState().token;
    const { body, queueWhenOffline = true, _sudoRetried = false, ...customConfig } = options;

    // Headers por defecto.
    const headers = { ...customConfig.headers };

    // --- MODIFICADO: Identificamos si es Nativo, PWA o Web Normal ---
    let platform = 'web';
    if (Capacitor.isNativePlatform()) {
        platform = 'native';
    } else if (typeof window !== 'undefined') {
        // Detecta PWA instalada en Chrome/Edge/Android
        if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
            platform = 'pwa';
        } 
        // Detecta PWA instalada en iOS Safari
        else if (window.navigator && window.navigator.standalone === true) {
            platform = 'pwa';
        }
    }
    
    headers['X-App-Platform'] = platform;
    if (APP_VERSION) {
        headers['X-App-Version'] = APP_VERSION;
        headers['X-App-Channel'] = /(?:^|[-.])(beta|alpha|rc)(?:[.-]|\d|$)/i.test(String(APP_VERSION)) ? 'beta' : 'stable';
    }
    headers['X-App-OS'] = Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web';

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const sudoToken = getValidSudoToken();
    if (sudoToken && !headers['X-Sudo-Token']) {
        headers['X-Sudo-Token'] = sudoToken;
    }

    if (platform === 'native') {
        await attachAppCheckHeaderIfNeeded(headers, endpoint, platform);
    }

    const config = {
        method: body ? 'POST' : 'GET',
        credentials: 'include',
        ...customConfig,
        headers,
    };

    // Diferenciamos entre body de tipo FormData (para subida de archivos) 
    // y body de tipo JSON (para todo lo demás).
    if (body) {
        if (body instanceof FormData) {
            // Si es FormData, NO establecemos Content-Type. 
            // El navegador lo hará automáticamente con el 'boundary' correcto.
            config.body = body;
        } else {
            // Si es un objeto JSON, sí establecemos Content-Type y lo convertimos a string.
            headers['Content-Type'] = 'application/json';
            config.body = JSON.stringify(body);
        }
    }

    const controller = new AbortController();
    const requestTimeout = customConfig.timeout || 20000;
    const timeoutId = setTimeout(() => controller.abort(), requestTimeout);
    config.signal = controller.signal;

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
        clearTimeout(timeoutId);

        if (!response.ok) {
            // Si la respuesta es un error (ej: 4xx, 5xx), intentamos leer el cuerpo del error.

            // --- MANTENIMIENTO: Detectar si el servidor está en modo mantenimiento ---
            if (response.status === 503) {
                try {
                    const maintenanceData = await response.json();
                    if (maintenanceData.error === 'maintenance') {
                        const maintenanceErr = new Error(maintenanceData.message || 'Estamos en mantenimiento. Volvemos enseguida.');
                        maintenanceErr.status = 503;
                        maintenanceErr.isMaintenance = true;
                        throw maintenanceErr;
                    }
                } catch (e) {
                    if (e.isMaintenance) throw e;
                }
            }

            // Solo expirar la sesión si la respuesta corresponde al token que
            // sigue activo. Peticiones antiguas pueden responder después de
            // cerrar sesión o iniciar una sesión nueva.
            if (
                response.status === 401 &&
                token &&
                useAppStore.getState().token === token &&
                !endpoint.startsWith('/auth/')
            ) {
                const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
                const isPublic = currentPath.startsWith('/noticias') ||
                                 currentPath === '/calculadora-1rm' ||
                                 currentPath === '/calculadora-calorias-macros' ||
                                 currentPath === '/ejercicios' ||
                                 currentPath.startsWith('/ejercicios/') ||
                                 currentPath === '/rutinas' ||
                                 currentPath.startsWith('/rutinas/') ||
                                 currentPath === '/sobre-nosotros' ||
                                 currentPath === '/faq' ||
                                 currentPath === '/privacy' ||
                                 currentPath === '/cookies' ||
                                 currentPath === '/politica-cookies' ||
                                 currentPath === '/politica-de-cookies' ||
                                 currentPath === '/terms' ||
                                 currentPath === '/aviso-legal' ||
                                 currentPath === '/legal' ||
                                 currentPath.startsWith('/share/');
                if (isPublic) {
                    useAppStore.getState().handleLogout();
                } else {
                    useAppStore.getState().handleSessionExpiry();
                }
                throw new Error('Sesión expirada');
            }

            const getStatusFallback = (status) => {
                if (status === 400) return 'La solicitud no es válida. Revisa los datos e inténtalo de nuevo.';
                if (status === 403) return 'No tienes permiso para ver este recurso.';
                if (status === 404) return 'No se encontró el recurso solicitado.';
                if (status === 408 || status === 504) return 'El servidor tardó demasiado en responder. Reintenta en unos segundos.';
                if (status === 429) return 'Demasiadas peticiones seguidas. Espera unos segundos e inténtalo de nuevo.';
                if (status === 502 || status === 503) return 'Servicio temporalmente no disponible. Inténtalo de nuevo en unos segundos.';
                if (status >= 500) return 'Error interno del servidor. Inténtalo más tarde.';
                return `Error inesperado (${status}).`;
            };

            let errorMessage = getStatusFallback(response.status);

            let errorData = null;
            try {
                errorData = await response.json();
                
                // Priorizamos el mensaje de error específico de nuestra API
                if (errorData.error) {
                    errorMessage = errorData.error;
                    // Luego, los errores de validación de express-validator
                } else if (errorData.errors && Array.isArray(errorData.errors) && errorData.errors.length > 0) {
                    errorMessage = errorData.errors[0].msg;
                } else if (errorData.message) {
                    errorMessage = errorData.message;
                }
            } catch {
                // respuesta no JSON; usamos fallback de estado HTTP
            }

            // Sudo Mode: si una acción sensible pide re-confirmación, abrimos SudoModal y reintentamos 1 vez
            if (
                response.status === 403 &&
                errorData?.code === 'SUDO_REQUIRED' &&
                !_sudoRetried &&
                typeof endpoint === 'string' &&
                !endpoint.startsWith('/auth/sudo')
            ) {
                clearSudoToken();
                await requestSudoVerification(errorMessage);
                return apiClient(endpoint, { ...options, _sudoRetried: true });
            }

            const err = new Error(errorMessage);
            if (errorData) err.data = errorData; // Adjuntamos los datos completos
            err.status = response.status; // FUNDAMENTAL para useOfflineSync
            throw err;
        }

        if (response.status === 204) {
            return; // No hay contenido que devolver
        }

        return response.json();
    } catch (error) {
        clearTimeout(timeoutId);
        const errMessage = (error.message || '').toLowerCase();
        const isNetworkFailure = 
            error.name === 'AbortError' || 
            errMessage.includes('failed to fetch') || 
            errMessage.includes('load failed') || 
            errMessage.includes('networkerror') ||
            errMessage.includes('network request failed');

        // Interceptamos fallos de red (Offline o Timeout por red lentísima) para peticiones de escritura (POST, PUT, DELETE, etc.)
        const isAiEndpoint = typeof endpoint === 'string' && endpoint.includes('/ai/');
        if (isNetworkFailure && config.method !== 'GET' && queueWhenOffline && !isAiEndpoint) {
            // No guardamos FormData en la cola por complejidad de serialización (imágenes, etc.)
            const isFormData = body instanceof FormData;

            if (!isFormData) {
                console.log('Detectado modo offline o red muy lenta. Añadiendo petición a la cola de sincronización.');
                useAppStore.getState().addToSyncQueue({ endpoint, options });
                // Lanzamos un error específico para que la UI sepa que se guardó en local
                const queuedErr = new Error('Conexión inestable. Cambio guardado localmente para sincronizar después.');
                queuedErr.isQueued = true;
                throw queuedErr;
            }
        }

        if (isNetworkFailure) {
            if (error.name === 'AbortError') {
                throw new Error('La conexión es muy lenta. Revisa tu internet.');
            }
            throw new Error('No se pudo conectar con el servidor. Revisa tu conexión a internet.');
        }
        
        // Si ya hemos procesado el mensaje, simplemente lo volvemos a lanzar.
        throw error;
    }
};

export { API_BASE_URL };
export default apiClient;
