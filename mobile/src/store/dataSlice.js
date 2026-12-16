/* frontend/src/store/dataSlice.js */
import * as userService from '../services/userService';
import * as routineService from '../services/routineService';
import * as workoutService from '../services/workoutService';
import * as bodyWeightService from '../services/bodyweightService';
import * as bodyMeasurementService from '../services/bodyMeasurementService';
import * as nutritionService from '../services/nutritionService';
import * as favoriteMealService from '../services/favoriteMealService';
import * as templateRoutineService from '../services/templateRoutineService';
import * as creatinaService from '../services/creatinaService';
import * as exerciseService from '../services/exerciseService';
import * as personalRecordService from '../services/personalRecordService';
import { formatDateForQuery } from '../utils/dateUtils';
import { cacheUserModeIdentity } from '../utils/appMode';

const getTodayDateString = () => formatDateForQuery(new Date());
let exerciseCatalogRequest;
let nutritionDateFetchId = 0;

const initialState = {
  routines: [],
  workoutLog: [],
  bodyWeightLog: [],
  bodyMeasurementsLog: [],
  prNotification: null,
  nutritionLog: [],
  waterLog: { quantity_ml: 0 },
  selectedDate: getTodayDateString(),
  nutritionSummary: { nutrition: [], water: [] },
  favoriteMeals: [],
  recentMeals: [],
  templateRoutines: {},
  todaysCreatineLog: [],
  creatineStats: null,
  allExercises: [],
  personalRecords: [], // Estado inicial array vacío
};

export const createDataSlice = (set, get) => ({
  ...initialState,

  showPRNotification: (newPRs) => {
    set({ prNotification: newPRs });
    setTimeout(() => set({ prNotification: null }), 7000);
  },

  // --- NUEVA ACCIÓN: Inyectar PRs localmente (Instantáneo) ---
  addLocalPersonalRecords: (newRecords) => {
      if (!newRecords || newRecords.length === 0) return;
      
      set(state => {
          // Aseguramos que state.personalRecords sea un array
          const currentRecords = Array.isArray(state.personalRecords) ? state.personalRecords : [];
          
          // Combinamos los nuevos con los existentes, evitando duplicados si fuera necesario
          // (Aunque para la UI de "Último Récord", simplemente añadirlo al principio o final basta, 
          //  ya que el Dashboard los ordena por fecha).
          return {
              personalRecords: [...newRecords, ...currentRecords]
          };
      });
  },

  fetchPersonalRecords: async () => {
      try {
          const response = await personalRecordService.getPersonalRecords(1, 'all');
          // BLINDAJE: La respuesta viene paginada { records: [], totalPages: ... }
          // Buscamos response.records, o fallback a array directo si la API cambiara
          const records = response?.records || (Array.isArray(response) ? response : []);
          
          set({ personalRecords: records });
      } catch (error) {
          console.error("Error actualizando récords personales:", error);
          // No sobrescribimos con vacío si falla, para mantener lo que ya tengamos localmente
          if (!get().personalRecords) set({ personalRecords: [] });
      }
  },

  fetchInitialData: async () => {
    if (!get().token) {
      set({ isAuthenticated: false, isLoading: false });
      return;
    }

    set({ isLoading: true });
    try {
      const profileData = await userService.getMyProfile();

      // Actualizar silenciosamente la zona horaria si ha cambiado
      try {
        const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (detectedTz && profileData.timezone !== detectedTz) {
           userService.updateUserProfile({ timezone: detectedTz }).catch(e => console.warn('Background TZ update failed', e));
           profileData.timezone = detectedTz; // update locally for immediate use
        }
      } catch (e) {
        console.warn('Could not detect timezone', e);
      }

      cacheUserModeIdentity(profileData);
      set({ userProfile: profileData, isAuthenticated: true });

      if (get().syncToursForUser) {
        get().syncToursForUser(profileData);
      }

      if (profileData && get().setGamificationData) {
        get().setGamificationData({
          xp: profileData.xp,
          level: profileData.level,
          streak: profileData.streak,
          last_activity_date: profileData.last_activity_date,
          unlocked_badges: profileData.unlocked_badges,
          xpBoost: profileData.xpBoost ?? null,
        });

        const today = getTodayDateString();
        if (get().checkStreak) get().checkStreak(today);

        const hasFirstLoginBadge = profileData.unlocked_badges && profileData.unlocked_badges.includes('first_login');
        if (get().unlockBadge && !hasFirstLoginBadge) {
          get().unlockBadge('first_login');
        }
      }

      if (profileData?.id) {
        await get().checkCookieConsent(profileData.id);
      }

      if (profileData.goal) {
        const today = get().selectedDate;

        const [
          routines,
          workouts,
          bodyweight,
          measurements,
          nutrition,
          favoriteMeals,
          recentMeals,
          todaysCreatine,
          creatineStats,
          prsResponse
        ] = await Promise.all([
          routineService.getRoutines(),
          workoutService.getWorkouts(),
          bodyWeightService.getHistory(),
          bodyMeasurementService.getHistory(),
          nutritionService.getNutritionLogsByDate(today),
          favoriteMealService.getFavoriteMeals(),
          nutritionService.getRecentMeals(),
          creatinaService.getCreatinaLogs({ startDate: today, endDate: today }),
          creatinaService.getCreatinaStats(),
          personalRecordService.getPersonalRecords(1, 'all').catch(() => [])
        ]);
        
        // BLINDAJE: Detectamos estructura paginada { records: [...] }
        const safePRs = prsResponse?.records || (Array.isArray(prsResponse) ? prsResponse : []);

        set({
          routines: routines || [],
          workoutLog: workouts || [],
          bodyWeightLog: bodyweight || [],
          bodyMeasurementsLog: measurements || [],
          nutritionLog: nutrition.nutrition || [],
          waterLog: nutrition.water || { quantity_ml: 0 },
          favoriteMeals,
          recentMeals: recentMeals || [],
          todaysCreatineLog: todaysCreatine.data || [],
          creatineStats: creatineStats.data || null,
          personalRecords: safePRs
        });

        try {
          if (typeof localStorage !== 'undefined' && profileData?.id) {
            localStorage.setItem(
              `pfg_offline_snapshot_${profileData.id}`,
              JSON.stringify({
                userProfile: profileData,
                routines: routines || [],
                workoutLog: (workouts || []).slice(0, 50),
                bodyWeightLog: (bodyweight || []).slice(0, 60),
                personalRecords: safePRs,
              })
            );
          }
        } catch {}

        // Precargar catálogo de ejercicios en segundo plano para miniaturas YouTube y GIFs
        get().getOrFetchAllExercises().catch(() => {});
      }
    } catch (error) {
      console.error("Error de autenticación o carga de datos:", error);
      const status = error?.status || error?.response?.status;
      if (status === 401 || status === 403) {
        get().handleLogout();
      } else {
        // Modo offline o caída temporal de red: mantenemos sesión y restauramos snapshot local si existe
        try {
          const cachedUid = get().userProfile?.id;
          const rawSnap = cachedUid && typeof localStorage !== 'undefined'
            ? localStorage.getItem(`pfg_offline_snapshot_${cachedUid}`)
            : null;
          if (rawSnap) {
            const snap = JSON.parse(rawSnap);
            set({
              userProfile: snap.userProfile || get().userProfile,
              routines: get().routines?.length ? get().routines : (snap.routines || []),
              workoutLog: get().workoutLog?.length ? get().workoutLog : (snap.workoutLog || []),
              bodyWeightLog: get().bodyWeightLog?.length ? get().bodyWeightLog : (snap.bodyWeightLog || []),
              personalRecords: get().personalRecords?.length ? get().personalRecords : (snap.personalRecords || []),
            });
          }
        } catch {}
        get().getOrFetchAllExercises().catch(() => {});
      }
    } finally {
      set({ isLoading: false });
    }
  },

  fetchDataForDate: async (date) => {
    const fetchId = ++nutritionDateFetchId;
    set({ selectedDate: date, isLoading: true });
    try {
      const [nutrition, todaysCreatine, favoriteMeals, recentMeals] = await Promise.all([
        nutritionService.getNutritionLogsByDate(date),
        creatinaService.getCreatinaLogs({ startDate: date, endDate: date }),
        favoriteMealService.getFavoriteMeals(),
        nutritionService.getRecentMeals()
      ]);
      if (fetchId === nutritionDateFetchId && get().selectedDate === date) {
        set({
          nutritionLog: nutrition.nutrition || [],
          waterLog: nutrition.water || { quantity_ml: 0 },
          todaysCreatineLog: todaysCreatine.data || [],
          favoriteMeals: favoriteMeals || [],
          recentMeals: recentMeals || []
        });
      }
    } catch (error) {
      console.error("Error al cargar datos de nutrición:", error);
    } finally {
      if (fetchId === nutritionDateFetchId) set({ isLoading: false });
    }
  },

  fetchNutritionSummary: async (month, year) => {
    try {
      const summaryData = await nutritionService.getNutritionSummary(month, year);
      set({
        nutritionSummary: {
          nutrition: summaryData.nutritionSummary,
          water: summaryData.waterSummary,
        },
      });
    } catch (error) {
      console.error("Error al cargar el resumen de nutrición:", error);
    }
  },

  getOrFetchAllExercises: () => {
    const currentExercises = get().allExercises;
    if (currentExercises && currentExercises.length > 0) {
      return Promise.resolve(currentExercises);
    }

    if (!exerciseCatalogRequest) {
      exerciseCatalogRequest = exerciseService.getExerciseList()
        .then((exercises) => {
          const catalog = exercises || [];
          set({ allExercises: catalog });
          return catalog;
        })
        .catch((error) => {
          console.error("Error crítico en getOrFetchAllExercises:", error);
          return [];
        })
        .finally(() => {
          exerciseCatalogRequest = undefined;
        });
    }
    return exerciseCatalogRequest;
  },

  getOrFetchTemplateRoutines: async () => {
    const currentTemplates = get().templateRoutines;
    if (currentTemplates && Object.keys(currentTemplates).length > 0) {
      return Promise.resolve(currentTemplates);
    }

    try {
      const templates = await templateRoutineService.getTemplateRoutines();
      set({ templateRoutines: templates || {} });
      return templates || {};
    } catch (error) {
      console.error("Error al obtener rutinas plantilla:", error);
      return {};
    }
  },

  // --- RECARGAR RUTINAS SILENCIOSAMENTE ---
  refreshRoutines: async () => {
    try {
      const routines = await routineService.getRoutines();
      set({ routines });
    } catch (error) {
      console.error("Error al actualizar la lista de rutinas:", error);
    }
  },

  // --- RUTINAS ---

  createRoutine: async (routineData) => {
    try {
      const newRoutine = await routineService.createRoutine(routineData);

      if (!newRoutine || !newRoutine.id) throw new Error('Error al crear rutina');

      set(state => ({
        routines: [...state.routines, newRoutine]
      }));

      if (get().addXp) get().addXp(20, 'Rutina creada');
      if (get().checkStreak) get().checkStreak(getTodayDateString());

      return { success: true, routine: newRoutine, message: 'Rutina creada con éxito.' };
    } catch (error) {
      return { success: false, routine: null, message: error.message };
    }
  },

  updateRoutine: async (routineId, routineData) => {
    try {
      const updatedRoutine = await routineService.updateRoutine(routineId, routineData);

      if (!updatedRoutine || !updatedRoutine.id) throw new Error('Error al actualizar rutina');

      set(state => ({
        routines: state.routines.map(r => r.id === routineId ? updatedRoutine : r)
      }));

      return { success: true, routine: updatedRoutine, message: 'Rutina actualizada.' };
    } catch (error) {
      return { success: false, routine: null, message: error.message };
    }
  },

  deleteRoutine: async (routineId) => {
    try {
      await routineService.deleteRoutine(routineId);

      set(state => ({
        routines: state.routines.filter(r => r.id !== routineId)
      }));

      const { activeWorkout, endWorkout } = get();
      if (activeWorkout && activeWorkout.routine_id === routineId) {
        endWorkout(false);
      }

      return { success: true, message: 'Rutina eliminada.' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  },

  deleteAllRoutines: async () => {
    try {
      await routineService.deleteAllRoutines();

      set({ routines: [] });

      const { activeWorkout, endWorkout } = get();
      if (activeWorkout && activeWorkout.routine_id) {
        endWorkout(false);
      }

      return { success: true, message: 'Todas las rutinas han sido eliminadas.' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  },

  // --- FAVORITOS ---

  addFavoriteMeal: async (mealData) => {
    try {
      const newMeal = await favoriteMealService.createFavoriteMeal(mealData);
      set(state => ({
        favoriteMeals: [...state.favoriteMeals, newMeal].sort((a, b) => a.name.localeCompare(b.name))
      }));
      return { success: true, message: 'Comida guardada en favoritos.' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  },

  updateFavoriteMeal: async (mealId, mealData) => {
    try {
      const updatedMeal = await favoriteMealService.updateFavoriteMeal(mealId, mealData);
      set(state => ({
        favoriteMeals: state.favoriteMeals.map(meal =>
          meal.id === mealId ? updatedMeal : meal
        ).sort((a, b) => a.name.localeCompare(b.name))
      }));
      return { success: true, message: 'Comida favorita actualizada.' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  },

  deleteFavoriteMeal: async (mealId) => {
    try {
      await favoriteMealService.deleteFavoriteMeal(mealId);
      set(state => ({
        favoriteMeals: state.favoriteMeals.filter(meal => meal.id !== mealId)
      }));
      return { success: true, message: 'Comida eliminada de favoritos.' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  },

  // --- PESO CORPORAL ---

  logBodyWeight: async (weightData) => {
    try {
      const payload = typeof weightData === 'number' ? { weight: weightData } : weightData;
      await bodyWeightService.logWeight(payload);
      const history = await bodyWeightService.getHistory();
      set({ bodyWeightLog: history });

      if (payload && payload.weight) {
        set(state => ({
          userProfile: { ...state.userProfile, weight: payload.weight }
        }));
      }

      if (get().addXp) get().addXp(10, 'Peso registrado');
      if (get().checkStreak) get().checkStreak(getTodayDateString());

      return { success: true, message: 'Peso registrado con éxito.' };
    } catch (error) {
      console.error("Error al registrar peso corporal:", error);
      return { success: false, message: error.message };
    }
  },

  updateTodayBodyWeight: async (weightData) => {
    try {
      await bodyWeightService.updateTodaysWeight(weightData);
      const history = await bodyWeightService.getHistory();
      set({ bodyWeightLog: history });

      if (weightData.weight) {
        set(state => ({
          userProfile: { ...state.userProfile, weight: weightData.weight }
        }));
      }

      return { success: true, message: 'Peso actualizado con éxito.' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  },

  // --- NUEVAS ACCIONES: MEDIDAS CORPORALES ---

  logBodyMeasurement: async (data) => {
    try {
      const response = await bodyMeasurementService.logMeasurement(data);
      const history = await bodyMeasurementService.getHistory();
      set({ bodyMeasurementsLog: history });

      if (response && response.xpAdded > 0) {
        if (get().addXp) get().addXp(response.xpAdded, 'Medida corporal registrada');
      }

      const message = (response && response.xpAdded > 0)
        ? 'Medida registrada con éxito.'
        : 'Medida registrada. Límite diario de XP por músculo alcanzado.';

      return { success: true, message: message };
    } catch (error) {
      return { success: false, message: error.message };
    }
  },

  updateTodayBodyMeasurement: async (data) => {
    try {
      await bodyMeasurementService.updateTodayMeasurement(data);
      const history = await bodyMeasurementService.getHistory();
      set({ bodyMeasurementsLog: history });

      return { success: true, message: 'Medida actualizada con éxito.' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  },

  deleteBodyMeasurement: async (id) => {
    try {
      await bodyMeasurementService.deleteMeasurement(id);
      set(state => ({
        bodyMeasurementsLog: state.bodyMeasurementsLog.filter(log => log.id !== id)
      }));
      return { success: true, message: 'Medida eliminada.' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  },

  clearDataState: () => {
    set({ ...initialState });
  },
});
