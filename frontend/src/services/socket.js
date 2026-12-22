/* frontend/src/services/socket.js */
import { io } from 'socket.io-client';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import useAppStore from '../store/useAppStore';

// Obtenemos la URL base.
const API_URL = import.meta.env.VITE_API_BASE_URL;
const SOCKET_URL = API_URL ? API_URL.replace('/api', '') : 'http://localhost:3001';

let socket;
let socketToken;
let isListenerRegistered = false;
let lastResumeEmitAt = 0;

const emitAppResume = () => {
    const now = Date.now();
    if (now - lastResumeEmitAt < 2000) return;
    lastResumeEmitAt = now;
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('pfg:app-resume'));
    }
};

const reconnectSocketWithFreshToken = () => {
    if (!socket) return;
    const freshToken = useAppStore.getState().token;
    if (freshToken) {
        socket.auth = { token: freshToken };
        socketToken = freshToken;
    }
    if (socket.disconnected && freshToken) {
        if (import.meta.env.MODE === 'development') console.log('🔋 Reanudando: Reconectando socket...');
        socket.connect();
    }
};

export const initSocket = () => {
    const token = useAppStore.getState().token;
    if (socket && socketToken === token) return socket;
    if (socket) disconnectSocket();

    if (!token) {
        console.warn("Intentando conectar socket sin token.");
        return null;
    }

    // Inicializar conexión
    socket = io(SOCKET_URL, {
        auth: {
            token: token
        },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 15000,
        autoConnect: true
    });
    socketToken = token;

    socket.on('connect', function() {
        if (import.meta.env.MODE === 'development') console.log('🟢 Conectado al servidor de Sockets:', this.id);
    });

    socket.on('connect_error', (err) => {
        console.error('🔴 Error de conexión Socket:', err.message);
    });

    socket.on('disconnect', (reason) => {
        console.warn('🟠 Socket desconectado:', reason);
    });

    // --- GESTIÓN DE BATERÍA Y REANUDACIÓN (CAPACITOR + WEB/PWA) ---
    if (!isListenerRegistered) {
        isListenerRegistered = true;

        if (Capacitor.isNativePlatform()) {
            CapApp.addListener('appStateChange', ({ isActive }) => {
                if (isActive) {
                    reconnectSocketWithFreshToken();
                    emitAppResume();
                } else if (socket && socket.connected) {
                    if (import.meta.env.MODE === 'development') console.log('🔋 App en segundo plano: Desconectando socket para ahorrar batería...');
                    socket.disconnect();
                }
            });
        } else if (typeof window !== 'undefined' && typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') {
                    reconnectSocketWithFreshToken();
                    emitAppResume();
                }
            });
            window.addEventListener('pageshow', (evt) => {
                if (evt.persisted) {
                    reconnectSocketWithFreshToken();
                    emitAppResume();
                }
            });
            window.addEventListener('online', () => {
                reconnectSocketWithFreshToken();
                emitAppResume();
            });
        }
    }

    return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
    if (socket) {
        socket.disconnect();
        socket = null;
        socketToken = null;
    }
};
