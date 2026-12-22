/* frontend/src/services/socket.js */
import { DeviceEventEmitter } from 'react-native';
import { io } from 'socket.io-client';


import useAppStore from '../store/useAppStore';
import { BACKEND_BASE_URL } from './apiClient';

const SOCKET_URL = BACKEND_BASE_URL || 'http://localhost:3001';

let socket;
let socketToken;
let isListenerRegistered = false;
let lastAppState = 'active';
let lastResumeEmitAt = 0;

export const initSocket = () => {
    // Obtener el token actual del store para autenticación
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
        if (__DEV__) console.log('🟢 Conectado al servidor de Sockets:', this.id);
    });

    socket.on('connect_error', (err) => {
        console.error('🔴 Error de conexión Socket:', err.message);
    });

    socket.on('disconnect', (reason) => {
        console.warn('🟠 Socket desconectado:', reason);
    });

    // --- GESTIÓN DE BATERÍA Y REANUDACIÓN EN PRIMER PLANO ---
    // Registramos el listener solo una vez para evitar duplicados
    if (!isListenerRegistered) {
        isListenerRegistered = true;
        
        const { AppState } = require('react-native');
        lastAppState = AppState.currentState || 'active';
        AppState.addEventListener('change', (nextAppState) => {
            const wasBackgrounded = lastAppState === 'background' || lastAppState === 'inactive';
            lastAppState = nextAppState;
            if (nextAppState === 'active') {
                const freshToken = useAppStore.getState().token;
                if (socket && freshToken) {
                    socket.auth = { token: freshToken };
                    socketToken = freshToken;
                    if (socket.disconnected) {
                        if (__DEV__) console.log('🟢 App en primer plano: Reconectando socket...');
                        socket.connect();
                    }
                }
                const now = Date.now();
                if (wasBackgrounded && now - lastResumeEmitAt > 2000) {
                    lastResumeEmitAt = now;
                    DeviceEventEmitter.emit('app-resumed');
                }
            } else if (nextAppState.match(/inactive|background/)) {
                if (socket && socket.connected) {
                    if (__DEV__) console.log('🔴 App en segundo plano: Desconectando socket para ahorrar batería...');
                    socket.disconnect();
                }
            }
        });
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
