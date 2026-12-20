/* frontend/src/store/syncSlice.js */
import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'offline_sync_queue';

const getInitialQueue = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return stored ? JSON.parse(stored) : [];
    } catch (e) {
        console.error('Failed to parse offline sync queue from localStorage', e);
        return [];
    }
};

const saveQueue = (queue) => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    } catch (e) {
        console.error('Failed to save offline sync queue to localStorage', e);
    }
};

const stableStringify = (value) => {
    if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
    if (value && typeof value === 'object') {
        return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
    }
    return JSON.stringify(value);
};

const stripClientRequestId = (obj) =>
    obj && typeof obj === 'object'
        ? Object.fromEntries(Object.entries(obj).filter(([key]) => key !== 'client_request_id'))
        : obj;

const getRequestSignature = (item) => stableStringify({
    endpoint: item.endpoint,
    options: (item.endpoint === '/workouts' || item.endpoint === '/nutrition/food') && item.options?.body
        ? { ...item.options, body: stripClientRequestId(item.options.body) }
        : item.endpoint === '/nutrition/food/bulk' && Array.isArray(item.options?.body?.logs)
            ? { ...item.options, body: { ...item.options.body, logs: item.options.body.logs.map(stripClientRequestId) } }
            : item.options,
});

const dedupeQueue = (queue) => {
    const seen = new Set();
    return queue.filter(item => {
        const signature = getRequestSignature(item);
        if (seen.has(signature)) return false;
        seen.add(signature);
        return true;
    });
};

const initialQueue = dedupeQueue(getInitialQueue());
saveQueue(initialQueue);

export const createSyncSlice = (set, get) => ({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    setIsOnline: (status) => set({ isOnline: status }),
    syncQueue: initialQueue,
    isSyncing: false,

    // Añadir una petición a la cola
    addToSyncQueue: (request) => {
        const { endpoint, options } = request;
        const currentQueue = get().syncQueue;

        // Evitamos duplicados exactos muy seguidos (opcional, pero recomendado)
        const requestSignature = getRequestSignature({ endpoint, options });
        const isDuplicate = currentQueue.some(item => getRequestSignature(item) === requestSignature);

        if (isDuplicate) return;

        const newQueue = dedupeQueue([...currentQueue, {
            id: uuidv4(),
            endpoint,
            options,
            timestamp: Date.now(),
            retryCount: 0
        }]);
        
        saveQueue(newQueue);
        set({ syncQueue: newQueue });
    },

    // Eliminar una petición de la cola (por éxito o descarte)
    removeFromSyncQueue: (id) => {
        const newQueue = get().syncQueue.filter(item => item.id !== id);
        saveQueue(newQueue);
        set({ syncQueue: newQueue });
    },

    // Actualizar estado de sincronización
    setSyncing: (status) => set({ isSyncing: status }),

    // Limpiar toda la cola (útil al cerrar sesión)
    clearSyncQueue: () => {
        saveQueue([]);
        set({ syncQueue: [] });
    },
});
