/* frontend/src/services/userService.js */
import apiClient, { API_BASE_URL } from './apiClient';
import useAppStore from '../store/useAppStore';
import { clearSudoToken, getValidSudoToken, requestSudoVerification } from '../store/sudoStore';

export const getMyProfile = (options = {}) => {
  return apiClient('/users/me', options);
};

export const claimChristmasTheme = () => {
  return apiClient('/users/claim-christmas-theme', { method: 'POST' });
};

export const claimChristmasXpBonus = () => {
  return apiClient('/users/claim-christmas-xp-bonus', { method: 'POST' });
};

export const updateUserProfile = (profileData, options = {}) => {
  return apiClient('/users/me', { ...options, body: profileData, method: 'PUT' });
};

export const updateUserAccount = (accountData) => {
  return apiClient('/users/me/account', { body: accountData, method: 'PUT' });
};

/**
 * Borra todos los datos del usuario (entrenamientos, nutrición, etc.)
 * Requiere la contraseña del usuario para confirmación.
 * @param {string} password - La contraseña actual del usuario.
 */
export const deleteMyData = (password) => {
  return apiClient('/users/me/data', {
    body: { password },
    method: 'DELETE',
  });
};

/**
 * Borra permanentemente la cuenta completa del usuario.
 * Requiere la contraseña del usuario para confirmación.
 * @param {string} password - La contraseña actual del usuario.
 */
export const deleteMyAccount = (password) => {
  return apiClient('/users/me', {
    body: { password },
    method: 'DELETE',
  });
};

// --- INICIO DE LA MODIFICACIÓN ---
/**
 * Exporta los datos del usuario en el formato especificado (JSON o CSV).
 * @param {'json' | 'csv'} format 
 * @returns {Promise<Blob>}
 */
export const exportMyData = async (format = 'json', _sudoRetried = false) => {
  const token = useAppStore.getState().token;
  const headers = {
    'Authorization': `Bearer ${token}`,
  };
  const sudoToken = getValidSudoToken();
  if (sudoToken) {
    headers['X-Sudo-Token'] = sudoToken;
  }

  // Usamos fetch directamente para manejar la respuesta como Blob (archivo)
  const response = await fetch(`${API_BASE_URL}/users/me/export?format=${format}`, {
    method: 'GET',
    credentials: 'include',
    headers,
  });

  if (response.status === 403 && !_sudoRetried) {
    const data = await response.json().catch(() => ({}));
    if (data?.code === 'SUDO_REQUIRED') {
      clearSudoToken();
      await requestSudoVerification(data?.error || 'Confirma tu identidad para exportar tus datos.');
      return exportMyData(format, true);
    }
    throw new Error(data?.error || 'No tienes permiso para exportar estos datos.');
  }

  if (!response.ok) {
    throw new Error('Error al exportar los datos. Inténtalo de nuevo.');
  }

  return response.blob();
};
// --- FIN DE LA MODIFICACIÓN ---
