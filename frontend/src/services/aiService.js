/* frontend/src/services/aiService.js */
import apiClient from './apiClient';

export const askTrainerAI = async (prompt, context = '') => {
  try {
    const response = await apiClient('/ai/ask', {
      body: { prompt, context },
      queueWhenOffline: false,
      timeout: 45000,
    });
    
    const data = response.data || response;

    // --- INICIO MODIFICACIÓN: Actualizar UI en tiempo real ---
    if (data && data.remaining !== undefined) {
      localStorage.setItem('ai_remaining_uses', data.remaining.toString());
      localStorage.setItem('ai_daily_limit', (data.limit || 5).toString());
      
      // Guardamos la fecha de la última petición usando la zona horaria correcta
      const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
      localStorage.setItem('ai_last_date', todayStr);
      
      // Disparamos un evento global para que el Sidebar y Header se enteren inmediatamente
      window.dispatchEvent(new Event('ai_limit_updated'));
    }
    // --- FIN MODIFICACIÓN ---

    return data;
  } catch (error) {
    console.error('Error en askTrainerAI:', error);
    throw error;
  }
};

export const generateRoutineWithAI = async (params = {}) => {
  try {
    const response = await apiClient('/ai/generate-routine', {
      method: 'POST',
      body: params,
      queueWhenOffline: false,
      timeout: 45000,
    });
    const data = response.data || response;
    if (data && data.remaining !== undefined) {
      localStorage.setItem('ai_remaining_uses', data.remaining.toString());
      localStorage.setItem('ai_daily_limit', (data.limit || 5).toString());
      const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
      localStorage.setItem('ai_last_date', todayStr);
      window.dispatchEvent(new Event('ai_limit_updated'));
    }
    return data;
  } catch (error) {
    console.error('Error en generateRoutineWithAI:', error);
    throw error;
  }
};

export const analyzeRoutineWithAI = async (payload = {}) => {
  try {
    const response = await apiClient('/ai/analyze-routine', {
      method: 'POST',
      body: payload,
      queueWhenOffline: false,
      timeout: 45000,
    });
    const data = response.data || response;
    if (data && data.remaining !== undefined) {
      localStorage.setItem('ai_remaining_uses', data.remaining.toString());
      localStorage.setItem('ai_daily_limit', (data.limit || 5).toString());
      const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
      localStorage.setItem('ai_last_date', todayStr);
      window.dispatchEvent(new Event('ai_limit_updated'));
    }
    return data;
  } catch (error) {
    console.error('Error en analyzeRoutineWithAI:', error);
    throw error;
  }
};

const syncRemainingWeb = (data) => {
  if (data && data.remaining !== undefined) {
    localStorage.setItem('ai_remaining_uses', data.remaining.toString());
    localStorage.setItem('ai_daily_limit', (data.limit || 5).toString());
    const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
    localStorage.setItem('ai_last_date', todayStr);
    window.dispatchEvent(new Event('ai_limit_updated'));
  }
};

export const swapExerciseWithAI = async (payload = {}) => {
  const response = await apiClient('/ai/swap-exercise', {
    method: 'POST',
    body: payload,
    queueWhenOffline: false,
    timeout: 45000,
  });
  const data = response.data || response;
  syncRemainingWeb(data);
  return data;
};

export const parseMealTextWithAI = async (text) => {
  const response = await apiClient('/ai/parse-meal-text', {
    method: 'POST',
    body: { text },
    queueWhenOffline: false,
    timeout: 45000,
  });
  const data = response.data || response;
  syncRemainingWeb(data);
  return data;
};

export const suggestMealWithAI = async (payload = {}) => {
  const response = await apiClient('/ai/suggest-meal', {
    method: 'POST',
    body: payload,
    queueWhenOffline: false,
    timeout: 45000,
  });
  const data = response.data || response;
  syncRemainingWeb(data);
  return data;
};