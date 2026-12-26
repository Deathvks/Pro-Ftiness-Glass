/* mobile/src/services/apiClient.js */
import useAppStore from '../store/useAppStore';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { File as ExpoFile } from 'expo-file-system';
import { APP_VERSION } from '../config/version';
import { attachAppCheckHeaderIfNeeded } from './appCheckService';

const getMetroIp = () => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1') return ip;
  }
  const linkingUri = Constants.linkingUri;
  if (linkingUri) {
    const match = linkingUri.match(/:\/\/(.*?)(:\d+)?(\/|$)/);
    if (match && match[1] && match[1] !== 'localhost' && match[1] !== '127.0.0.1') {
      return match[1];
    }
  }
  const expUrl = Constants.experienceUrl;
  if (expUrl) {
    const match = expUrl.match(/:\/\/(.*?)(:\d+)?(\/|$)/);
    if (match && match[1] && match[1] !== 'localhost' && match[1] !== '127.0.0.1') {
      return match[1];
    }
  }
  return null;
};

const resolveBaseUrl = () => {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;

  // Si hay una URL HTTPS configurada explícitamente (túnel ngrok, dominio remoto o producción)
  if (envUrl && envUrl.startsWith('https://')) {
    return envUrl;
  }

  // 1. En dispositivo físico (iPhone/Android real)
  if (Device.isDevice) {
    const metroIp = getMetroIp();
    if (metroIp) {
      return `http://${metroIp}:3001/api`;
    }
    // Si la variable de entorno tiene una IP de red válida
    if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
      return envUrl;
    }
    // Fallback con la IP local de desarrollo (o API canónica en builds de producción)
    return envUrl || (__DEV__ ? 'http://192.168.1.36:3001/api' : 'https://profitnessglass.es/api');
  }

  // 2. En emulador o simulador local
  if (__DEV__) {
    const host = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
    return `http://${host}:3001/api`;
  }

  return envUrl || 'http://127.0.0.1:3001/api';
};

export const API_BASE_URL = resolveBaseUrl();
export const BACKEND_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '');

if (__DEV__) {
  console.log('🌐 [API] Conectando a:', API_BASE_URL);
}

const apiClient = async (endpoint, options = {}) => {
    const token = useAppStore.getState().token;
    const { body, cardioUserId, queueWhenOffline: allowQueue, timeout = 30000, ...customConfig } = options;

    // Headers por defecto.
    const headers = { ...customConfig.headers };

    // Identificamos plataforma para React Native
    let platform = Platform.OS === 'ios' || Platform.OS === 'android' ? 'native' : 'web';
    
    headers['X-App-Platform'] = platform;
    if (APP_VERSION) {
        headers['X-App-Version'] = APP_VERSION;
        headers['X-App-Channel'] = /(?:^|[-.])(beta|alpha|rc)(?:[.-]|\d|$)/i.test(String(APP_VERSION)) ? 'beta' : 'stable';
    }
    headers['X-App-OS'] = Platform.OS;

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    if (platform === 'native') {
        await attachAppCheckHeaderIfNeeded(headers, endpoint, platform);
    }

    const config = {
        method: body ? 'POST' : 'GET',
        ...customConfig,
        headers,
    };

    // Diferenciamos entre body de tipo FormData (para subida de archivos) 
    // y body de tipo JSON (para todo lo demás).
    if (body) {
        if (body instanceof FormData) {
            // En Expo SDK 58+, expo/fetch requiere objetos con .bytes() (como ExpoFile de expo-file-system)
            // o Blob, y lanza "Unsupported FormDataPart implementation" si se pasa un objeto plano { uri, name, type }.
            // Normalizamos automáticamente cualquier entrada { uri, name, type } a un objeto compatible con expo/fetch.
            if (Platform.OS !== 'web' && Array.isArray(body._parts)) {
                body._parts = body._parts.map((part) => {
                    if (!Array.isArray(part) || part.length < 2) return part;
                    const [fieldName, value] = part;
                    if (
                        value &&
                        typeof value === 'object' &&
                        typeof value.uri === 'string' &&
                        !('bytes' in value) &&
                        !(value instanceof Blob)
                    ) {
                        const fileUri = value.uri;
                        const fallbackName = fileUri.split('/').pop() || 'upload.jpg';
                        const fileName = value.name || value.fileName || fallbackName;
                        const mimeType = value.type || value.mimeType || 'application/octet-stream';
                        return [
                            fieldName,
                            {
                                name: fileName,
                                type: mimeType,
                                uri: fileUri,
                                bytes: async () => {
                                    const expoFile = new ExpoFile(fileUri);
                                    return await expoFile.bytes();
                                },
                            },
                        ];
                    }
                    return part;
                });
            }
            // Si es FormData, NO establecemos Content-Type. 
            // El navegador / expo-fetch lo hará automáticamente con el 'boundary' correcto.
            config.body = body;
        } else {
            // Si es un objeto JSON, sí establecemos Content-Type y lo convertimos a string.
            headers['Content-Type'] = 'application/json';
            config.body = JSON.stringify(body);
        }
    }

    const isAuthEndpoint = typeof endpoint === 'string' && endpoint.includes('/auth');
    const isAiEndpoint = typeof endpoint === 'string' && endpoint.includes('/ai/');
    const canQueueWrite = allowQueue !== false && !isAuthEndpoint && !isAiEndpoint && config.method !== 'GET' && !(body instanceof FormData);
    const queueLocally = () => {
        useAppStore.getState().addToSyncQueue({ endpoint, options, cardioUserId });
        const queued = new Error('Sin conexión. Guardado en este móvil y pendiente de sincronización.');
        queued.isQueued = true;
        return queued;
    };

    // Si el sistema ya notificó que no hay red, no esperamos al timeout del fetch.
    if (canQueueWrite && useAppStore.getState().isOnline === false) {
        throw queueLocally();
    }

    const controller = new AbortController();
    const requestTimeout = (config.method === 'GET' || isAiEndpoint) ? timeout : Math.min(timeout, 20000);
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
                        const maintenanceErr = new Error(maintenanceData.message || '🔧 Estamos en mantenimiento. Volvemos enseguida.');
                        maintenanceErr.status = 503;
                        maintenanceErr.isMaintenance = true;
                        throw maintenanceErr;
                    }
                } catch (e) {
                    if (e.isMaintenance) throw e;
                }
            }

            if (response.status === 401 && !endpoint.includes('/auth/login')) {
                useAppStore.getState().handleSessionExpiry();
                // --- CAMBIO: Interrumpir flujo inmediatamente ---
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

            try {
                const errorData = await response.json();
                
                // Priorizamos el mensaje de error específico de nuestra API
                if (errorData.error) {
                    errorMessage = errorData.error;
                    // Luego, los errores de validación de express-validator
                } else if (errorData.errors && Array.isArray(errorData.errors) && errorData.errors.length > 0) {
                    errorMessage = errorData.errors[0].msg;
                } else if (errorData.message) {
                    errorMessage = errorData.message;
                }

                const err = new Error(errorMessage);
                err.data = errorData; // Adjuntamos los datos completos
                err.status = response.status; // FUNDAMENTAL para useOfflineSync
                throw err;
            } catch (parseError) {
                if (parseError.data) throw parseError; // Ya es nuestro error personalizado

                const fallbackErr = new Error(errorMessage);
                fallbackErr.status = response.status;
                throw fallbackErr;
            }
        }

        if (response.status === 204) {
            useAppStore.getState().setIsOnline?.(true);
            return; // No hay contenido que devolver
        }

        const responseData = await response.json();
        useAppStore.getState().setIsOnline?.(true);
        return responseData;
    } catch (error) {
        clearTimeout(timeoutId);

        const errMessage = (error.message || '').toLowerCase();
        const isNetworkFailure = 
            error.name === 'AbortError' || 
            errMessage.includes('failed to fetch') || 
            errMessage.includes('fetch failed') ||
            errMessage.includes('load failed') || 
            errMessage.includes('networkerror') ||
            errMessage.includes('network request failed') ||
            errMessage.includes('fetchrequestcanceledexception') ||
            errMessage.includes('timed out') ||
            errMessage.includes('could not connect');

        // Interceptamos fallos de red (Offline o Timeout por red lentísima) para peticiones de escritura (POST, PUT, DELETE, etc.)
        const queueWhenOffline = allowQueue !== false && !isAuthEndpoint && !isAiEndpoint;

        if (isNetworkFailure && config.method !== 'GET' && queueWhenOffline) {
            // No guardamos FormData en la cola por complejidad de serialización (imágenes, etc.)
            const isFormData = body instanceof FormData;

            if (!isFormData) {
                useAppStore.getState().setIsOnline?.(false);
                console.log('Detectado modo offline o red muy lenta. Añadiendo petición a la cola de sincronización.');
                useAppStore.getState().addToSyncQueue({ endpoint, options, cardioUserId });
                // Lanzamos un error específico para que la UI sepa que se guardó en local
                const queued = new Error('Conexión inestable. Cambio guardado localmente para sincronizar después.');
                queued.isQueued = true;
                throw queued;
            }
        }

        if (isNetworkFailure) {
            if (error.name === 'AbortError') {
                throw new Error('La conexión es muy lenta. Revisa tu internet.');
            }
            throw new Error(`No se pudo conectar con el servidor (${API_BASE_URL}). Verifica que tu PC y el móvil estén en la misma red Wi-Fi y el backend esté encendido.`);
        }
        
        // Si ya hemos procesado el mensaje, simplemente lo volvemos a lanzar.
        throw error;
    }
};

export default apiClient;
