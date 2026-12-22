/* frontend/src/services/socialService.js */
import apiClient from './apiClient';

const socialService = {
    // Buscar usuarios por nombre o username
    searchUsers: async (query) => {
        return await apiClient(`/social/search?query=${encodeURIComponent(query)}`);
    },

    // Enviar solicitud de amistad
    sendFriendRequest: async (targetUserId) => {
        return await apiClient('/social/request', {
            body: { targetUserId }
        });
    },

    // Obtener solicitudes pendientes (enviadas y recibidas)
    getFriendRequests: async () => {
        return await apiClient(`/social/requests?_t=${Date.now()}`);
    },

    // Responder a una solicitud (accept/reject)
    respondFriendRequest: async (requestId, action) => {
        return await apiClient('/social/respond', {
            body: { requestId, action }
        });
    },

    // Obtener lista de amigos
    getFriends: async () => {
        return await apiClient(`/social/friends?_t=${Date.now()}`);
    },

    // Obtener leaderboard global (xp | consistency | streak)
    getLeaderboard: async (type = 'xp') => {
        const safeType = ['xp', 'consistency', 'streak'].includes(type) ? type : 'xp';
        return await apiClient(`/social/leaderboard?type=${encodeURIComponent(safeType)}`);
    },

    // Eliminar a un amigo
    removeFriend: async (friendId) => {
        return await apiClient('/social/remove', {
            body: { friendId }
        });
    },

    // Obtener perfil público de un usuario
    getPublicProfile: async (userId) => {
        return await apiClient(`/social/profile/${userId}`);
    },

    // --- SQUADS / CLANES ---

    // Crear un nuevo squad
    createSquad: async (data) => {
        return await apiClient('/squads', {
            body: data
        });
    },

    // Unirse a un squad mediante código
    joinSquad: async (invite_code) => {
        return await apiClient('/squads/join', {
            body: { invite_code }
        });
    },

    // Obtener la lista de squads del usuario
    getMySquads: async () => {
        return await apiClient('/squads/my-squads');
    },

    // Obtener el ranking de un squad específico
    getSquadLeaderboard: async (squadId) => {
        return await apiClient(`/squads/${squadId}/leaderboard`);
    },

    // Abandonar un squad (solo para miembros)
    leaveSquad: async (squadId) => {
        return await apiClient(`/squads/${squadId}/leave`, {
            method: 'DELETE'
        });
    },

    // Eliminar un squad (solo para el admin)
    deleteSquad: async (squadId) => {
        return await apiClient(`/squads/${squadId}`, {
            method: 'DELETE'
        });
    },

    // --- FEED / MURO ---

    getFeed: async (params = {}) => {
        const query = new URLSearchParams();
        if (params?.scope) {
            query.append('scope', params.scope);
        }
        if (params?.gymFilter && params.gymFilter !== 'all') {
            query.append('gymFilter', params.gymFilter);
        }
        if (params?.includeOlder) {
            query.append('includeOlder', 'true');
        }
        query.append('_t', String(Date.now()));
        const qs = query.toString() ? `?${query.toString()}` : '';
        return await apiClient(`/social/feed${qs}`);
    },

    toggleLike: async (workoutId, reactionType = 'fire') => {
        return await apiClient(`/social/workout/${workoutId}/like`, {
            method: 'POST',
            body: { reactionType }
        });
    },

    addComment: async (workoutId, comment) => {
        return await apiClient(`/social/workout/${workoutId}/comment`, {
            method: 'POST',
            body: { comment }
        });
    },

    deleteComment: async (commentId) => {
        return await apiClient(`/social/comment/${commentId}`, {
            method: 'DELETE'
        });
    }
};

export default socialService;