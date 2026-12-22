/* frontend/src/services/aiService.js */
import apiClient from './apiClient';
import useAppStore from '../store/useAppStore';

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
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('ai_remaining_uses', data.remaining.toString());
        localStorage.setItem('ai_daily_limit', (data.limit || 5).toString());
        const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
        localStorage.setItem('ai_last_date', todayStr);
      }
      
      // Disparamos un evento global para que el Sidebar y Header se enteren inmediatamente
      useAppStore.setState(state => ({
        gamification: {
          ...state.gamification,
          ai_queries_remaining: data.remaining,
          ai_queries_limit: data.limit || 5
        }
      }));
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
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('ai_remaining_uses', data.remaining.toString());
        localStorage.setItem('ai_daily_limit', (data.limit || 5).toString());
        const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
        localStorage.setItem('ai_last_date', todayStr);
      }
      useAppStore.setState((state) => ({
        gamification: {
          ...state.gamification,
          ai_queries_remaining: data.remaining,
          ai_queries_limit: data.limit || 5,
        },
      }));
    }
    return data;
  } catch (error) {
    console.error('Error en generateRoutineWithAI:', error);
    throw error;
  }
};

const syncRemainingMobile = (data) => {
  if (data && data.remaining !== undefined) {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('ai_remaining_uses', data.remaining.toString());
      localStorage.setItem('ai_daily_limit', (data.limit || 5).toString());
      const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
      localStorage.setItem('ai_last_date', todayStr);
    }
    useAppStore.setState((state) => ({
      gamification: {
        ...state.gamification,
        ai_queries_remaining: data.remaining,
        ai_queries_limit: data.limit || 5,
      },
    }));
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
  syncRemainingMobile(data);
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
  syncRemainingMobile(data);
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
  syncRemainingMobile(data);
  return data;
};