import apiClient, { API_BASE_URL } from './apiClient';
import useAppStore from '../store/useAppStore';

/**
 * Obtiene la lista completa de usuarios.
 */
export const getAllUsers = () => {
    return apiClient('/admin/users');
};

export const getUserAnalytics = () => {
    return apiClient('/admin/users/analytics');
};

/**
 * Obtiene la ficha completa de un usuario (perfil, rutinas, entrenos y nutrición).
 */
export const getUserDetail = (userId) => {
    return apiClient(`/admin/users/${userId}/detail`);
};

/**
 * Actualiza los datos de un usuario.
 * @param {number} userId - ID del usuario a actualizar.
 * @param {object} userData - Datos a actualizar (name, email, role).
 */
export const updateUser = (userId, userData) => {
    return apiClient(`/admin/users/${userId}`, {
        method: 'PUT',
        body: userData,
    });
};

/**
 * Elimina un usuario.
 * @param {number} userId - ID del usuario a eliminar.
 */
export const deleteUser = (userId) => {
    return apiClient(`/admin/users/${userId}`, {
        method: 'DELETE',
    });
};

/**
 * Crea un nuevo usuario.
 * @param {object} userData - Datos del nuevo usuario (name, email, password, role).
 */
export const createUser = (userData) => {
    return apiClient('/admin/users', {
        method: 'POST',
        body: userData,
    });
};

/**
 * Actualiza la foto de perfil de un entrenador.
 * @param {number} userId - ID del entrenador.
 * @param {FormData} formData - Objeto FormData con 'profileImage'.
 */
export const updateTrainerProfileImage = (userId, formData) => {
    return apiClient(`/admin/users/${userId}/profile-image`, {
        method: 'POST',
        body: formData,
    });
};

/**
 * Elimina la foto de perfil de un entrenador.
 * @param {number} userId - ID del entrenador.
 */
export const deleteTrainerProfileImage = (userId) => {
    return apiClient(`/admin/users/${userId}/profile-image`, {
        method: 'DELETE',
    });
};

export const getSetting = (key) => {
    return apiClient(`/admin/settings/${key}`);
};

export const updateSetting = (key, value) => {
    return apiClient(`/admin/settings/${key}`, {
        method: 'POST',
        body: { value },
    });
};

export const getPushLogs = (page = 1, status = 'all', title = '', range = 30, search = '', type = 'all') => {
    let url = `/admin/push-logs?page=${page}&limit=20&status=${status}&range=${range}`;
    if (title) url += `&title=${encodeURIComponent(title)}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (type && type !== 'all') url += `&type=${encodeURIComponent(type)}`;
    return apiClient(url);
};

export const sendCustomPush = (pushData) => {
    return apiClient('/admin/push-send', {
        method: 'POST',
        body: pushData,
    });
};

export const getCronJobs = () => {
    return apiClient('/admin/cron-jobs');
};

export const testCronJob = (jobId) => {
    return apiClient(`/admin/cron-jobs/test/${jobId}`, {
        method: 'POST',
    });
};
export const freeServerMemory = () => {
    return apiClient('/admin/free-memory', {
        method: 'POST',
    });
};

export const getSystemStats = () => {
    return apiClient('/admin/system-stats');
};


export const getEmailLogs = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiClient('/admin/email-logs?' + qs);
};

export const getEmailStats = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiClient('/admin/email-stats?' + qs);
};

export const getEmailPreviews = () => apiClient('/admin/email-previews');

export const getEmailUnsubscribeTestStatus = () => apiClient('/admin/email-unsubscribe-test', { cache: 'no-store' });

export const sendEmailUnsubscribeTest = (category, checkOnly) => apiClient('/admin/email-unsubscribe-test', {
    method: 'POST',
    body: { category, checkOnly },
    queueWhenOffline: false,
    timeout: 30000
});

export const getNotificationTestStatus = () => apiClient('/admin/notification-tests/status', { cache: 'no-store' });

export const getNotificationReview = () => apiClient('/admin/notification-tests/review', { cache: 'no-store' });

export const updateNotificationReview = (check, reviewed) => apiClient('/admin/notification-tests/review', {
    method: 'PUT', body: { check, reviewed }, queueWhenOffline: false
});

export const sendPushDeviceTest = (endpoint, purpose) => apiClient('/admin/notification-tests/push', {
    method: 'POST', body: { endpoint, purpose }, queueWhenOffline: false, timeout: 30000
});

export const sendEmailMailboxTest = () => apiClient('/admin/email-mailbox-test', {
    method: 'POST',
    body: {},
    queueWhenOffline: false,
    timeout: 30000
});


export const getRetentionRescueDashboard = () => {
    return apiClient('/admin/retention-rescue');
};

export const triggerRetentionRescue = (payload = {}) => {
    return apiClient('/admin/retention-rescue/send', {
        method: 'POST',
        body: payload,
    });
};

/**
 * Obtiene el estado y métricas detalladas de los recursos del servidor VPS.
 */
export const getServerResources = () => {
    return apiClient('/admin/server-resources');
};

// --- Bandeja real IMAP (soporte, notificaciones, privacidad) ---
export const getInboxAccounts = () => apiClient('/admin/inbox/accounts', { cache: 'no-store' });

export const getInboxMessages = (params = {}) => {
    const query = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiClient(`/admin/inbox/messages?${query}`, { cache: 'no-store', timeout: 25000 });
};

export const getInboxMessageDetail = (uid, { mailbox, folder = 'INBOX', markRead = true }) => {
    const query = new URLSearchParams({ mailbox, folder, markRead: String(markRead) }).toString();
    return apiClient(`/admin/inbox/messages/${uid}?${query}`, { cache: 'no-store', timeout: 25000 });
};

export const fetchInboxAttachmentBlob = async (uid, index, { mailbox, folder = 'INBOX', download = false }) => {
    const token = useAppStore.getState().token;
    const query = new URLSearchParams({
        mailbox,
        folder,
        download: download ? 'true' : 'false',
    }).toString();
    const headers = {};
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`${API_BASE_URL}/admin/inbox/messages/${uid}/attachments/${index}?${query}`, {
        method: 'GET',
        credentials: 'include',
        headers,
    });
    if (!res.ok) {
        let errMsg = 'No se pudo descargar el adjunto.';
        try {
            const data = await res.json();
            if (data?.error) errMsg = data.error;
        } catch {}
        throw new Error(errMsg);
    }
    const blob = await res.blob();
    return {
        blob,
        contentType: res.headers.get('content-type') || blob.type || 'application/octet-stream',
    };
};

export const updateInboxMessageFlags = (uid, payload) =>
    apiClient(`/admin/inbox/messages/${uid}/flags`, {
        method: 'PATCH',
        body: payload,
        queueWhenOffline: false,
    });

export const updateInboxMessageMeta = (uid, payload) =>
    apiClient(`/admin/inbox/messages/${uid}/meta`, {
        method: 'PUT',
        body: payload,
        queueWhenOffline: false,
    });

export const moveInboxMessage = (uid, payload) =>
    apiClient(`/admin/inbox/messages/${uid}/move`, {
        method: 'POST',
        body: payload,
        queueWhenOffline: false,
        timeout: 25000,
    });

export const deleteInboxMessage = (uid, { mailbox, folder = 'INBOX', permanent = false }) => {
    const query = new URLSearchParams({ mailbox, folder, permanent: String(permanent) }).toString();
    return apiClient(`/admin/inbox/messages/${uid}?${query}`, {
        method: 'DELETE',
        queueWhenOffline: false,
        timeout: 25000,
    });
};

export const replyInboxMessage = (uid, payload) =>
    apiClient(`/admin/inbox/messages/${uid}/reply`, {
        method: 'POST',
        body: payload,
        queueWhenOffline: false,
        timeout: 30000,
    });

export const getInboxRules = () => apiClient('/admin/inbox/rules', { cache: 'no-store' });

export const upsertInboxRule = (payload) =>
    apiClient('/admin/inbox/rules', {
        method: 'POST',
        body: payload,
        queueWhenOffline: false,
    });

export const deleteInboxRule = (id) =>
    apiClient(`/admin/inbox/rules/${id}`, {
        method: 'DELETE',
        queueWhenOffline: false,
    });
