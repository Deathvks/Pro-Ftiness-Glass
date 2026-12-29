/* frontend/src/pages/Nutrition.jsx */
import React, { useState, useMemo, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { ChevronLeft, ChevronRight, Plus, Droplet, Flame, Beef, Wheat, Salad, Edit, Trash2, Zap, Scale, Image as ImageIcon, IceCream, AlertTriangle, Check, CheckCircle2, Target, PieChart, LayoutGrid, Copy, Coffee, ArrowRight } from 'lucide-react';
import { FaUtensils, FaLightbulb } from 'react-icons/fa6';
import { LiquidGlassCloseButton } from '../components/LiquidGlassBackButton';
import { Button } from 'glisse';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
import { useNavigate } from 'react-router-dom';
import {
    PieChart as RechartsPieChart,
    Pie,
    Cell,
    Tooltip as RechartsTooltip,
    ResponsiveContainer
} from 'recharts';
import GlassCard from '../components/GlassCard';
import StatCard from '../components/StatCard';
import Spinner from '../components/Spinner';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
const loadWaterLogModal = () => import('../components/WaterLogModal');
const loadNutritionLogModal = () => import('../components/NutritionLogModal');
const loadCreatinaTracker = () => import('../components/CreatinaTracker');
const loadCaffeineProtocolModal = () => import('../components/CaffeineProtocolModal');
const loadSugarTargetModal = () => import('../components/SugarTargetModal');
const loadSmartNutritionCoachModal = () => import('../components/nutrition/SmartNutritionCoachModal');
const WaterLogModal = React.lazy(loadWaterLogModal);
const NutritionLogModal = React.lazy(loadNutritionLogModal);
import ConfirmationModal from '../components/ConfirmationModal';
const CreatinaTracker = React.lazy(loadCreatinaTracker);
const CaffeineProtocolModal = React.lazy(loadCaffeineProtocolModal);
const SugarTargetModal = React.lazy(loadSugarTargetModal);
const NutritionTourGuide = React.lazy(() => import('../components/NutritionTourGuide'));
const SmartNutritionCoachModal = React.lazy(loadSmartNutritionCoachModal);
import { generateSmartNutritionCoachPlan } from '../utils/smartNutritionCoach';
import { useToast } from '../hooks/useToast';
import { Capacitor } from '@capacitor/core';
import * as nutritionService from '../services/nutritionService';
import { trackRetentionEvent } from '../services/notificationService';
import PromoBanner from '../components/PromoBanner';
import QuickHabitsBar from '../components/nutrition/QuickHabitsBar';
const MealTextAIModal = React.lazy(() => import('../components/nutrition/MealTextAIModal'));
import CustomSelect from '../components/CustomSelect';
import DatePicker from '../components/DatePicker';

const MEAL_TYPE_LABELS = {
    breakfast: 'Desayuno',
    lunch: 'Almuerzo',
    dinner: 'Cena',
    snack: 'Snacks'
};

const getPreviousDateStr = (dateStr) => {
    const parsed = new Date(`${dateStr}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return null;
    parsed.setDate(parsed.getDate() - 1);
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const DateNavigator = ({ selectedDate, onDateChange }) => {
    const today = new Date();
    const date = new Date(selectedDate);

    const changeDay = (amount) => {
        const newDate = new Date(date);
        newDate.setDate(newDate.getDate() + amount);
        onDateChange(newDate.toISOString().split('T')[0]);
    };

    const isToday = today.toISOString().split('T')[0] === selectedDate;

    const dateString = date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    const formattedDate = dateString.charAt(0).toUpperCase() + dateString.slice(1);

    return (
        <div id="date-navigator" className="flex items-center justify-between mb-8 mt-6 sm:mt-0">
            <button onClick={() => changeDay(-1)} className="p-2 rounded-full hover:bg-glass-bg transition-colors">
                <ChevronLeft />
            </button>
            <div className="text-center">
                <p className="text-xl sm:text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-text-primary to-text-secondary tracking-tight">
                    {formattedDate}
                </p>
                {isToday && <span className="text-[10px] font-black text-accent uppercase tracking-widest mt-1 block">HOY</span>}
            </div>
            <button onClick={() => changeDay(1)} disabled={isToday} className="p-2 rounded-full hover:bg-glass-bg transition-colors disabled:opacity-50">
                <ChevronRight />
            </button>
        </div>
    );
};

const getImageUrl = (url, updatedAt) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    if (url.startsWith('blob:')) return url;

    const apiBase = import.meta.env.VITE_API_BASE_URL || '';
    const rootUrl = apiBase.replace(/\/api\/?$/, '');
    const fullUrl = `${rootUrl}${url.startsWith('/') ? '' : '/'}${url}`;

    if (updatedAt) {
        const separator = fullUrl.includes('?') ? '&' : '?';
        return `${fullUrl}${separator}v=${updatedAt}`;
    }

    return fullUrl;
};

const MealImage = ({ src, alt, className, onClick }) => {
    const [hasError, setHasError] = useState(false);
    const [imgSrc, setImgSrc] = useState(src);

    useEffect(() => {
        setImgSrc(src);
        setHasError(false);
    }, [src]);

    if (!imgSrc || hasError) {
        return (
            <div
                className={`flex-shrink-0 bg-bg-secondary ring-1 ring-black/5 dark:ring-white/10 border-none overflow-hidden flex items-center justify-center rounded-[16px] ${className}`}
                onClick={onClick}>
                <ImageIcon size={20} className="text-text-muted opacity-50" />
            </div>
        );
    }

    return (
        <div className={`flex-shrink-0 bg-bg-secondary ring-1 ring-black/5 dark:ring-white/10 border-none overflow-hidden rounded-[16px] shadow-sm ${className}`} onClick={onClick}>
            <img
                src={imgSrc}
                alt={alt}
                className="w-full h-full object-cover"
                onError={() => setHasError(true)}
            />
        </div>
    );
};

const Nutrition = ({ setView, navParams }) => {
    const navigate = useNavigate();
    const { addToast } = useToast();
    const {
        userProfile,
        nutritionLog,
        waterLog,
        todaysCreatineLog,
        selectedDate,
        fetchDataForDate,
        isLoading,
        bodyWeightLog,
        favoriteMeals,
        recentMeals,
        addFavoriteMeal,
        deleteFavoriteMeal,
        fetchNotifications,
        fetchInitialData,
    } = useAppStore(useShallow(state => ({
        userProfile: state.userProfile,
        nutritionLog: state.nutritionLog,
        waterLog: state.waterLog,
        todaysCreatineLog: state.todaysCreatineLog,
        selectedDate: state.selectedDate,
        fetchDataForDate: state.fetchDataForDate,
        isLoading: state.isLoading,
        bodyWeightLog: state.bodyWeightLog,
        favoriteMeals: state.favoriteMeals || [],
        recentMeals: state.recentMeals || [],
        addFavoriteMeal: state.addFavoriteMeal,
        deleteFavoriteMeal: state.deleteFavoriteMeal,
        fetchNotifications: state.fetchNotifications,
        fetchInitialData: state.fetchInitialData,
    })));

    const [modal, setModal] = useState({ type: null, data: null });
    const [viewLog, setViewLog] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [logToDelete, setLogToDelete] = useState(null);
    const [mealGroupToDelete, setMealGroupToDelete] = useState(null);
    const [mealCopy, setMealCopy] = useState(null);
    const [showMealTextAI, setShowMealTextAI] = useState(false);
    const [mealTextAIMode, setMealTextAIMode] = useState('parse');
    const [mealCopySourceLogs, setMealCopySourceLogs] = useState([]);
    const [isLoadingMealCopySource, setIsLoadingMealCopySource] = useState(false);
    const [isCopyingMeal, setIsCopyingMeal] = useState(false);
    const [yesterdayLogs, setYesterdayLogs] = useState([]);
    const [isRepeatingYesterday, setIsRepeatingYesterday] = useState(false);
    const [showCreatinaTracker, setShowCreatinaTracker] = useState(false);
    const [showCaffeineGuide, setShowCaffeineGuide] = useState(false);
    const [showNutritionCoachModal, setShowNutritionCoachModal] = useState(false);

    useEffect(() => {
        if (!mealCopy) return undefined;
        let cancelled = false;

        // El log diario ya contiene la respuesta más reciente para la fecha abierta.
        // Usarlo aquí evita que una consulta paralela deje la comida recién añadida
        // fuera del selector de copia.
        if (mealCopy.sourceDate === selectedDate) {
            setMealCopySourceLogs(nutritionLog.filter(log => log.meal_type === mealCopy.sourceMealType));
            setIsLoadingMealCopySource(false);
            return undefined;
        }

        setIsLoadingMealCopySource(true);
        setMealCopySourceLogs([]);

        nutritionService.getNutritionLogsByDate(mealCopy.sourceDate)
            .then(data => {
                if (cancelled) return;
                const sourceLogs = Array.isArray(data?.nutrition) ? data.nutrition : [];
                setMealCopySourceLogs(sourceLogs.filter(log => log.meal_type === mealCopy.sourceMealType));
            })
            .catch(error => {
                if (!cancelled) addToast(error.message || 'No se pudo cargar esa comida.', 'error');
            })
            .finally(() => {
                if (!cancelled) setIsLoadingMealCopySource(false);
            });

        return () => { cancelled = true; };
    }, [mealCopy?.sourceDate, mealCopy?.sourceMealType, selectedDate, nutritionLog, addToast]);

    const previousDateStr = useMemo(() => getPreviousDateStr(selectedDate), [selectedDate]);

    useEffect(() => {
        if (!previousDateStr) {
            setYesterdayLogs([]);
            return undefined;
        }
        let cancelled = false;
        nutritionService.getNutritionLogsByDate(previousDateStr)
            .then((data) => {
                if (cancelled) return;
                setYesterdayLogs(Array.isArray(data?.nutrition) ? data.nutrition : []);
            })
            .catch(() => {
                if (!cancelled) setYesterdayLogs([]);
            });
        return () => { cancelled = true; };
    }, [previousDateStr]);

    const yesterdaySummary = useMemo(() => {
        const byMeal = { breakfast: [], lunch: [], dinner: [], snack: [] };
        let calories = 0;
        let protein = 0;
        yesterdayLogs.forEach((log) => {
            if (byMeal[log.meal_type]) byMeal[log.meal_type].push(log);
            calories += Number(log.calories) || 0;
            protein += Number(log.protein_g) || 0;
        });
        return { byMeal, calories, protein };
    }, [yesterdayLogs]);
 
    // --- Restaurar modal de Smart Nutrition Coach si volvemos de Asesoría ---
    useEffect(() => {
        let shouldReopen = navParams?.reopenNutritionCoach;
        if (!shouldReopen) {
            try {
                const saved = sessionStorage.getItem('asesoria_return_context');
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (parsed.view === 'nutrition' && parsed.reopenNutritionCoach) {
                        shouldReopen = true;
                    }
                }
            } catch (e) {}
        }
        if (shouldReopen) {
            setShowNutritionCoachModal(true);
            try {
                sessionStorage.removeItem('asesoria_return_context');
            } catch (e) {}
        }
    }, [navParams]);

    const [hoveredMacro, setHoveredMacro] = useState(null);

    const [summaryView, setSummaryView] = useState(() => {
        return localStorage.getItem('nutritionSummaryView') || 'grid';
    });

    useEffect(() => {
        localStorage.setItem('nutritionSummaryView', summaryView);
    }, [summaryView]);

    useEffect(() => {
        const handleResize = () => setHoveredMacro(null);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Precargar en segundo plano todos los modales lazy de Nutrición para apertura instantánea
    useEffect(() => {
        const preloadAll = () => {
            void loadNutritionLogModal();
            void loadWaterLogModal();
            void loadCreatinaTracker();
            void loadSugarTargetModal();
            void loadCaffeineProtocolModal();
            void loadSmartNutritionCoachModal();
        };
        const timer = window.setTimeout(preloadAll, 250);
        return () => window.clearTimeout(timer);
    }, []);

    const processGamificationEvents = (events) => {
        if (!events || !Array.isArray(events)) return;
        events.forEach(event => {
            if (event.type === 'xp' && event.amount > 0) {
                addToast(`+${event.amount} XP: ${event.reason}`, 'success');
            } else if (event.type === 'badge') {
                addToast(`¡Insignia Desbloqueada! ${event.badge.name}`, 'success');
            } else if (event.type === 'info') {
                addToast(event.message, 'info');
            }
        });
    };

    const imageMap = useMemo(() => {
        const map = {};
        const mergeItems = (items) => {
            if (!items) return;
            items.forEach(item => {
                const name = item.description || item.name;
                if (!name) return;
                const key = name.toLowerCase().trim();
                const img = item.image_url || item.image || item.img;
                if (img) {
                    const ts = item.updated_at ? new Date(item.updated_at).getTime() : 0;
                    if (!map[key] || ts >= map[key].timestamp) {
                        map[key] = { url: img, timestamp: ts };
                    }
                }
            });
        };
        mergeItems(favoriteMeals);
        mergeItems(recentMeals);
        mergeItems(nutritionLog);
        return map;
    }, [nutritionLog, favoriteMeals, recentMeals]);

    const latestWeight = useMemo(() => {
        if (!bodyWeightLog || bodyWeightLog.length === 0) return userProfile?.weight || null;
        const sortedLog = bodyWeightLog.toSorted((a, b) => new Date(b.log_date) - new Date(a.log_date));
        return parseFloat(sortedLog[0].weight_kg);
    }, [bodyWeightLog, userProfile]);

    const calorieTarget = useMemo(() => {
        if (!userProfile || !userProfile.goal || !latestWeight) return 2000;
        const { gender, age, height, activity_level = 1.2, goal } = userProfile;

        let bmr = (10 * latestWeight) + (6.25 * height) - (5 * age) + (gender === 'male' ? 5 : -161);

        let target = bmr * activity_level;
        if (goal === 'lose') target -= 500;
        if (goal === 'gain') target += 500;
        return Math.round(target);
    }, [userProfile, latestWeight]);

    const proteinTarget = useMemo(() => {
        if (!latestWeight || !userProfile?.goal) return 0;
        const multiplier = userProfile.goal === 'gain' ? 2.0 : userProfile.goal === 'lose' ? 1.8 : 1.6;
        return Math.round(latestWeight * multiplier);
    }, [latestWeight, userProfile]);

    const fatsTarget = useMemo(() => {
        return Math.round((calorieTarget * 0.25) / 9);
    }, [calorieTarget]);

    const carbsTarget = useMemo(() => {
        const remainingCals = calorieTarget - (proteinTarget * 4) - (fatsTarget * 9);
        return Math.round(Math.max(0, remainingCals) / 4);
    }, [calorieTarget, proteinTarget, fatsTarget]);

    const sugarTarget = useMemo(() => {
        return Math.round((calorieTarget * 0.10) / 4);
    }, [calorieTarget]);

    const waterTarget = useMemo(() => {
        if (!latestWeight) return 2500;
        return Math.round(latestWeight * 35);
    }, [latestWeight]);

    const creatineTarget = useMemo(() => {
        if (!latestWeight) return "3-5";
        const target = latestWeight * 0.05;
        return Math.max(3, parseFloat(target.toFixed(1)));
    }, [latestWeight]);

    const handleSaveWater = async (quantity_ml) => {
        setIsSubmitting(true);
        try {
            const res = await nutritionService.upsertWaterLog({ log_date: selectedDate, quantity_ml });
            addToast('Registro de agua actualizado.', 'success');

            if (res && res.gamification) {
                processGamificationEvents(res.gamification);
            }

            await fetchDataForDate(selectedDate, { force: true });

            if (fetchNotifications) fetchNotifications();
            if (fetchInitialData) fetchInitialData();

            setModal({ type: null, data: null });
        } catch (error) {
            addToast(error.message || 'Error al guardar el agua.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const foodSaveLockRef = React.useRef(false);
    const repeatYesterdayLockRef = React.useRef(false);
    const copyMealLockRef = React.useRef(false);

    useEffect(() => {
        const handleSynced = () => {
            fetchDataForDate(selectedDate, { force: true });
        };
        window.addEventListener('pfg-nutrition-synced', handleSynced);
        return () => window.removeEventListener('pfg-nutrition-synced', handleSynced);
    }, [selectedDate, fetchDataForDate]);

    const handleSaveFood = async (formDataOrArray) => {
        if (foodSaveLockRef.current) return;
        foodSaveLockRef.current = true;
        setIsSubmitting(true);
        try {
            const isArray = Array.isArray(formDataOrArray);

            const processFavorites = async (food) => {
                const shouldBeFavorite = food.isFavorite || food.saveAsFavorite;

                if (shouldBeFavorite) {
                    try {
                        const alreadyExists = favoriteMeals.some(
                            f => f.name.toLowerCase().trim() === food.description.toLowerCase().trim()
                        );

                        if (!alreadyExists) {
                            await addFavoriteMeal({
                                name: food.description,
                                calories: food.calories,
                                protein_g: food.protein_g,
                                carbs_g: food.carbs_g,
                                fats_g: food.fats_g,
                                weight_g: food.weight_g,
                                image_url: food.image_url,
                                micronutrients: food.micronutrients
                            });
                        }
                    } catch (err) {
                        console.error("Error guardando favorito en background:", err);
                    }
                }
                else if (food.wasInitiallyFavorite && !shouldBeFavorite) {
                    const favToDelete = favoriteMeals.find(
                        f => f.name.toLowerCase().trim() === food.description.toLowerCase().trim()
                    );
                    if (favToDelete) {
                        try {
                            await deleteFavoriteMeal(favToDelete.id);
                        } catch (err) {
                            console.error("Error eliminando favorito en background:", err);
                        }
                    }
                }
            };

            const foodsToProcess = isArray ? formDataOrArray : [formDataOrArray];
            foodsToProcess.forEach(food => processFavorites(food));

            if (modal.data?.id) {
                const formData = isArray ? formDataOrArray[0] : formDataOrArray;
                if (!formData) {
                    throw new Error("No se proporcionaron datos para la actualización.");
                }

                const {
                    favorite_meal_id,
                    favorite_id,
                    is_favorite,
                    wasInitiallyFavorite,
                    id,
                    created_at,
                    updated_at,
                    user_id,
                    log_date,
                    isFavorite,
                    saveAsFavorite,
                    tempId,
                    ...safeFormData
                } = formData;

                const res = await nutritionService.updateFoodLog(modal.data.id, safeFormData);

                if (res && res.gamification) {
                    processGamificationEvents(res.gamification);
                }

                addToast('Comida actualizada.', 'success');
            } else {
                const foodsToAdd = isArray ? formDataOrArray : [formDataOrArray];
                const payloads = foodsToAdd.map(({
                    id: _oldId,
                    created_at: _oldCreatedAt,
                    updated_at: _oldUpdatedAt,
                    user_id: _oldUserId,
                    log_date: _oldLogDate,
                    ...food
                }) => ({
                    ...food,
                    log_date: selectedDate,
                    meal_type: modal.data.mealType,
                }));

                if (payloads.length > 1) {
                    const bulkRes = await nutritionService.addFoodLogsBulk(payloads);
                    if (Array.isArray(bulkRes?.gamification) && bulkRes.gamification.length > 0) {
                        processGamificationEvents(bulkRes.gamification);
                    }
                    const addedCount = Number.isFinite(bulkRes?.createdCount) ? bulkRes.createdCount : payloads.length;
                    addToast(
                        addedCount === 1 ? 'Comida añadida.' : `${addedCount} comidas añadidas.`,
                        addedCount > 0 ? 'success' : 'info'
                    );
                } else {
                    const res = await nutritionService.addFoodLog(payloads[0]);
                    if (res && res.gamification) {
                        processGamificationEvents(res.gamification);
                    }
                    addToast('Comida añadida.', 'success');
                }
            }

            await fetchDataForDate(selectedDate, { force: true });

            if (fetchNotifications) fetchNotifications();
            if (fetchInitialData) fetchInitialData();

            setModal({ type: null, data: null });
        } catch (error) {
            console.error(error);
            if (error?.isQueued) {
                addToast('Conexión inestable. Comida guardada localmente; se sincronizará al recuperar conexión.', 'info');
                setModal({ type: null, data: null });
            } else {
                addToast(error.message || 'Error al guardar la(s) comida(s).', 'error');
            }
        } finally {
            foodSaveLockRef.current = false;
            setIsSubmitting(false);
        }
    };

    const handleDeleteFood = async () => {
        if (!logToDelete) return;
        setIsSubmitting(true);
        try {
            await nutritionService.deleteFoodLog(logToDelete.id);
            addToast('Comida eliminada.', 'success');
            await fetchDataForDate(selectedDate, { force: true });

            if (fetchNotifications) fetchNotifications();
            if (fetchInitialData) fetchInitialData();

            setLogToDelete(null);
        } catch (error) {
            addToast(error.message || 'Error al eliminar la comida.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteMealGroup = async () => {
        if (!mealGroupToDelete) return;
        setIsSubmitting(true);
        try {
            const logsToDelete = nutritionLog.filter(log => log.meal_type === mealGroupToDelete);
            const promises = logsToDelete.map(log => nutritionService.deleteFoodLog(log.id));
            await Promise.all(promises);

            const mealName = { breakfast: 'Desayuno', lunch: 'Almuerzo', dinner: 'Cena', snack: 'Snacks' }[mealGroupToDelete];
            addToast(`Se vació el registro de ${mealName}.`, 'success');

            await fetchDataForDate(selectedDate, { force: true });

            if (fetchNotifications) fetchNotifications();
            if (fetchInitialData) fetchInitialData();

            setMealGroupToDelete(null);
        } catch (error) {
            console.error(error);
            addToast('Error al eliminar las comidas.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const openMealCopy = (destinationMealType) => {
        setMealCopy({
            destinationMealType,
            // Empezar por el día que el usuario está viendo permite copiar
            // alimentos entre franjas del mismo registro diario.
            sourceDate: selectedDate,
            sourceMealType: destinationMealType
        });
    };

    const cloneFoodLogsToSelectedDate = async (logsToCopy, overrideMealType = null) => {
        const payloads = logsToCopy.map((log) => ({
            description: log.description,
            calories: log.calories,
            protein_g: log.protein_g,
            carbs_g: log.carbs_g,
            fats_g: log.fats_g,
            sugars_g: log.sugars_g ?? log.sugar_g,
            weight_g: log.weight_g,
            image_url: log.image_url,
            micronutrients: log.micronutrients,
            calories_per_100g: log.calories_per_100g,
            protein_per_100g: log.protein_per_100g,
            carbs_per_100g: log.carbs_per_100g,
            fat_per_100g: log.fat_per_100g,
            sugars_per_100g: log.sugars_per_100g,
            log_date: selectedDate,
            meal_type: overrideMealType || log.meal_type
        }));

        const response = await nutritionService.addFoodLogsBulk(payloads);
        if (Array.isArray(response?.gamification) && response.gamification.length > 0) {
            processGamificationEvents(response.gamification);
        }
        const copiedCount = Number.isFinite(response?.createdCount)
            ? response.createdCount
            : (Array.isArray(response?.nutrition) ? response.nutrition.length : 0);
        if (copiedCount > 0 || (Array.isArray(response?.nutrition) && response.nutrition.length > 0)) {
            await fetchDataForDate(selectedDate, { force: true });
        }
        return copiedCount;
    };

    const handleCopyMeal = async () => {
        if (!mealCopy || mealCopySourceLogs.length === 0 || isCopyingMeal || copyMealLockRef.current) return;
        copyMealLockRef.current = true;
        setIsCopyingMeal(true);

        try {
            const copiedCount = await cloneFoodLogsToSelectedDate(mealCopySourceLogs, mealCopy.destinationMealType);

            if (copiedCount > 0) {
                const destinationName = { breakfast: 'desayuno', lunch: 'almuerzo', dinner: 'cena', snack: 'snack' }[mealCopy.destinationMealType];
                addToast(copiedCount === mealCopySourceLogs.length
                    ? `Se copiaron ${copiedCount} alimentos al ${destinationName}.`
                    : `Se copiaron ${copiedCount} de ${mealCopySourceLogs.length} alimentos al ${destinationName}.`,
                copiedCount === mealCopySourceLogs.length ? 'success' : 'warning');
                setMealCopy(null);
            } else {
                addToast('No se pudieron copiar los alimentos.', 'error');
            }
        } catch (error) {
            if (error?.isQueued) {
                addToast('Conexión inestable. Copia guardada localmente; se sincronizará al recuperar conexión.', 'info');
                setMealCopy(null);
            } else {
                addToast(error.message || 'No se pudieron copiar los alimentos.', 'error');
            }
        } finally {
            copyMealLockRef.current = false;
            setIsCopyingMeal(false);
        }
    };

    const handleQuickRepeatYesterday = async (mealType = null) => {
        const sourceLogs = mealType ? (yesterdaySummary.byMeal[mealType] || []) : yesterdayLogs;
        if (sourceLogs.length === 0 || isRepeatingYesterday || isCopyingMeal || repeatYesterdayLockRef.current) return;
        repeatYesterdayLockRef.current = true;
        setIsRepeatingYesterday(true);
        try {
            const copiedCount = await cloneFoodLogsToSelectedDate(sourceLogs, mealType);
            if (copiedCount > 0) {
                const label = mealType
                    ? (MEAL_TYPE_LABELS[mealType]?.toLowerCase() || mealType)
                    : 'el día completo';
                addToast(`Listo: ${copiedCount} alimentos copiados de ayer a ${label}.`, 'success');
                void trackRetentionEvent({
                    channel: 'hook_repeat_yesterday',
                    action: 'completed',
                    platform: Capacitor.isNativePlatform() ? 'capacitor' : 'web',
                    detail: `${mealType || 'full_day'}:${copiedCount}`,
                });
            } else {
                addToast('No se pudieron copiar los alimentos de ayer.', 'error');
            }
        } catch (error) {
            if (error?.isQueued) {
                addToast('Conexión inestable. Repetición de ayer guardada localmente; se sincronizará al recuperar conexión.', 'info');
            } else {
                addToast(error.message || 'Error al repetir la comida de ayer.', 'error');
            }
        } finally {
            repeatYesterdayLockRef.current = false;
            setIsRepeatingYesterday(false);
        }
    };

    const totals = useMemo(() => {
        const result = { calories: 0, protein: 0, carbs: 0, fats: 0, sugar: 0 };
        (nutritionLog || []).forEach(log => {
            result.calories += log.calories || 0;
            result.protein += parseFloat(log.protein_g) || 0;
            result.carbs += parseFloat(log.carbs_g) || 0;
            result.fats += parseFloat(log.fats_g) || 0;
            result.sugar += parseFloat(log.sugars_g || log.sugar_g) || 0;
        });
        return result;
    }, [nutritionLog]);

    const meals = useMemo(() => {
        const mealData = { breakfast: [], lunch: [], dinner: [], snack: [] };
        (nutritionLog || []).forEach(log => {
            if (mealData[log.meal_type]) {
                mealData[log.meal_type].push(log);
            }
        });
        return mealData;
    }, [nutritionLog]);

    const mealTotals = useMemo(() => {
        const totals = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
        (nutritionLog || []).forEach(log => {
            if (totals[log.meal_type] !== undefined) {
                totals[log.meal_type] += log.calories || 0;
            }
        });
        return totals;
    }, [nutritionLog]);

    const nutritionPlan = useMemo(() => {
        if (!nutritionLog || nutritionLog.length === 0) return null;
        return generateSmartNutritionCoachPlan({
            userProfile,
            totals,
            targets: {
                calorieTarget,
                proteinTarget,
                carbsTarget,
                fatsTarget,
                sugarTarget,
                waterTarget,
                creatineTarget
            },
            waterLog,
            todaysCreatineLog,
            meals,
            nutritionLog,
            selectedDate,
            latestWeight
        });
    }, [
        userProfile,
        totals,
        calorieTarget,
        proteinTarget,
        carbsTarget,
        fatsTarget,
        sugarTarget,
        waterTarget,
        creatineTarget,
        waterLog,
        todaysCreatineLog,
        meals,
        nutritionLog,
        selectedDate,
        latestWeight
    ]);

    const getLogImage = (log) => {
        if (!log) return null;
        if (log.image_url) {
            return getImageUrl(log.image_url, log.updated_at);
        }
        const normalizedName = log.description?.toLowerCase().trim();
        const bestImage = imageMap[normalizedName];
        if (bestImage) {
            return getImageUrl(bestImage.url, bestImage.timestamp);
        }
        return null;
    };

    const isSugarHigh = totals.sugar >= sugarTarget;

    const pCals = totals.protein * 4;
    const fCals = totals.fats * 9;
    const sugarCals = totals.sugar * 4;
    const remainingCarbCals = Math.max(0, (totals.carbs * 4) - sugarCals);

    const totalMacroCals = pCals + fCals + sugarCals + remainingCarbCals;

    const pPct = totalMacroCals > 0 ? (pCals / totalMacroCals) * 100 : 0;
    const remainingCPct = totalMacroCals > 0 ? (remainingCarbCals / totalMacroCals) * 100 : 0;
    const sugarPct = totalMacroCals > 0 ? (sugarCals / totalMacroCals) * 100 : 0;
    const fPct = totalMacroCals > 0 ? (fCals / totalMacroCals) * 100 : 0;
    const totalCarbsPct = remainingCPct + sugarPct;

    const calorieGoalPct = calorieTarget > 0 ? Math.round((totals.calories / calorieTarget) * 100) : 0;

    const macroChartData = useMemo(() => {
        const items = [
            {
                key: 'protein',
                name: 'Proteínas',
                value: Math.round(pCals),
                grams: totals.protein,
                target: proteinTarget,
                pct: pPct,
                color: '#ef4444',
                hint: '4 kcal por gramo. Clave para mantener y construir masa muscular.'
            },
            {
                key: 'carbs',
                name: 'Carbos (sin azúcar)',
                shortName: 'Carbos',
                value: Math.round(remainingCarbCals),
                grams: totals.carbs,
                target: carbsTarget,
                pct: totalCarbsPct,
                slicePct: remainingCPct,
                color: '#3b82f6',
                hint: '4 kcal por gramo. Porción de carbohidratos descontando el azúcar (ya mostrado aparte).'
            },
            {
                key: 'sugar',
                name: 'Azúcar',
                value: Math.round(sugarCals),
                grams: totals.sugar,
                target: sugarTarget,
                pct: sugarPct,
                color: '#ec4899',
                hint: '4 kcal por gramo. Pulsa la tarjeta de Azúcar para ajustar tu límite diario.'
            },
            {
                key: 'fats',
                name: 'Grasas',
                value: Math.round(fCals),
                grams: totals.fats,
                target: fatsTarget,
                pct: fPct,
                color: '#22c55e',
                hint: '9 kcal por gramo. Esenciales para energía y equilibrio hormonal.'
            }
        ];
        return items.filter((item) => item.value > 0);
    }, [pCals, remainingCarbCals, sugarCals, fCals, totals.protein, totals.carbs, totals.sugar, totals.fats, proteinTarget, carbsTarget, sugarTarget, fatsTarget, pPct, totalCarbsPct, remainingCPct, sugarPct, fPct]);

    const emptyMacroRingData = useMemo(() => ([{ key: 'empty', name: 'Sin registros', value: 1 }]), []);

    const renderMacroTooltip = ({ active, payload }) => {
        if (!active || !payload || !payload.length) return null;
        const item = payload[0]?.payload;
        if (!item || item.key === 'empty') return null;
        const sliceShare = typeof item.slicePct === 'number' ? Math.round(item.slicePct) : Math.round(item.pct || 0);
        return (
            <div className="w-[220px] whitespace-normal break-words bg-white dark:bg-[#141418] p-3 rounded-2xl border border-black/15 dark:border-white/15 shadow-2xl text-left">
                <div className="flex items-center gap-2 text-xs font-black text-text-primary leading-tight">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span>{item.name}</span>
                </div>
                <p className="text-[11px] font-bold text-text-secondary mt-1 tabular-nums">
                    {item.grams.toFixed(1)} / {item.target} g · {item.value.toLocaleString('es-ES')} kcal ({sliceShare}%)
                </p>
                {item.hint && (
                    <p className="text-[10px] text-text-tertiary mt-1 leading-snug">{item.hint}</p>
                )}
            </div>
        );
    };

    const renderChartCenterText = () => {
        switch (hoveredMacro) {
            case 'protein':
                return (
                    <>
                        <span className="text-[10px] sm:text-[11px] font-black text-red-500 uppercase tracking-wider">Proteínas</span>
                        <span className="text-xl sm:text-2xl font-black text-text-primary tabular-nums leading-tight mt-0.5">
                            {totals.protein.toFixed(0)}<span className="text-sm font-bold text-text-muted">/{proteinTarget}g</span>
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-semibold text-text-muted tabular-nums mt-0.5">
                            {Math.round(pPct)}% · {Math.round(pCals)} kcal
                        </span>
                    </>
                );
            case 'carbs':
                return (
                    <>
                        <span className="text-[10px] sm:text-[11px] font-black text-blue-500 uppercase tracking-wider">Carbos</span>
                        <span className="text-xl sm:text-2xl font-black text-text-primary tabular-nums leading-tight mt-0.5">
                            {totals.carbs.toFixed(0)}<span className="text-sm font-bold text-text-muted">/{carbsTarget}g</span>
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-semibold text-text-muted tabular-nums mt-0.5">
                            {Math.round(totalCarbsPct)}% · {Math.round(remainingCarbCals + sugarCals)} kcal
                        </span>
                    </>
                );
            case 'sugar':
                return (
                    <>
                        <span className="text-[10px] sm:text-[11px] font-black text-pink-500 uppercase tracking-wider">Azúcar</span>
                        <span className="text-xl sm:text-2xl font-black text-text-primary tabular-nums leading-tight mt-0.5">
                            {totals.sugar.toFixed(0)}<span className="text-sm font-bold text-text-muted">/{sugarTarget}g</span>
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-semibold text-text-muted tabular-nums mt-0.5">
                            {Math.round(sugarPct)}% · {Math.round(sugarCals)} kcal
                        </span>
                    </>
                );
            case 'fats':
                return (
                    <>
                        <span className="text-[10px] sm:text-[11px] font-black text-green-500 uppercase tracking-wider">Grasas</span>
                        <span className="text-xl sm:text-2xl font-black text-text-primary tabular-nums leading-tight mt-0.5">
                            {totals.fats.toFixed(0)}<span className="text-sm font-bold text-text-muted">/{fatsTarget}g</span>
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-semibold text-text-muted tabular-nums mt-0.5">
                            {Math.round(fPct)}% · {Math.round(fCals)} kcal
                        </span>
                    </>
                );
            default:
                return (
                    <>
                        <span className="text-2xl sm:text-3xl font-black text-text-primary tabular-nums leading-none">
                            {Math.round(totals.calories).toLocaleString('es-ES')}
                        </span>
                        <span className="text-[11px] sm:text-xs font-semibold text-text-muted tabular-nums mt-1">
                            / {calorieTarget.toLocaleString('es-ES')} kcal
                        </span>
                        <span className="text-[10px] font-bold text-accent tabular-nums mt-0.5">
                            {calorieGoalPct}% del objetivo
                        </span>
                    </>
                );
        }
    };

    return (
        <div className="w-full max-w-7xl mx-auto px-4 pt-4 pb-28 sm:p-6 sm:pb-8 lg:p-10 lg:pb-10 animate-[fade-in_0.5s_ease-out]">

            <React.Suspense fallback={null}>
                <NutritionTourGuide />
            </React.Suspense>

            <Helmet>
                <title>Registro de Nutrición - Pro Fitness Glass</title>
                <meta name="description" content="Registra tus comidas (desayuno, almuerzo, cena, snacks), agua y suplementos. Controla tus calorías y macronutrientes diarios." />
            </Helmet>

            <div className="hidden md:flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                <h1 id="nutrition-header" className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-text-primary to-text-secondary tracking-tight">Nutrición</h1>
            </div>

            <PromoBanner type="nutrition" onClick={() => setView('asesoria')} />

            <DateNavigator selectedDate={selectedDate} onDateChange={fetchDataForDate} />

            {isLoading && !isSubmitting && (!nutritionLog || nutritionLog.length === 0) ? (
                <div className="flex justify-center items-center py-20"><Spinner size={40} /></div>
            ) : (
                <>
                    {/* Botón Inteligente de Objetivo Nutricional (Solo si hay comida registrada ese día) */}
                    {Boolean(nutritionLog && nutritionLog.length > 0 && nutritionPlan) && (
                        <div className="mb-6 animate-[fade-in_0.3s_ease-out]">
                            <button
                                type="button"
                                onClick={() => setShowNutritionCoachModal(true)}
                                className={`w-full p-4 sm:p-5 rounded-[28px] flex items-center justify-between gap-4 transition-all active:scale-[0.99] shadow-lg group cursor-pointer text-left ring-1 ring-black/5 dark:ring-white/10 border-none ${
                                    nutritionPlan.isWarning
                                        ? 'bg-amber-500/10 hover:bg-amber-500/15 text-text-primary'
                                        : nutritionPlan.isOptimal
                                        ? 'bg-emerald-500/10 hover:bg-emerald-500/15 text-text-primary'
                                        : 'bg-accent/10 hover:bg-accent/15 text-text-primary'
                                }`}
                            >
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className={`p-3 rounded-[18px] shrink-0 ${
                                        nutritionPlan.isWarning
                                            ? 'bg-amber-500/20 text-amber-400 animate-pulse'
                                            : nutritionPlan.isOptimal
                                            ? 'bg-emerald-500/20 text-emerald-400'
                                            : 'bg-accent/20 text-accent'
                                    }`}>
                                        {nutritionPlan.isWarning ? (
                                            <AlertTriangle size={22} strokeWidth={2.5} />
                                        ) : nutritionPlan.isOptimal ? (
                                            <CheckCircle2 size={22} strokeWidth={2.5} />
                                        ) : (
                                            <Target size={22} strokeWidth={2.5} />
                                        )}
                                    </div>

                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border-none ${
                                                nutritionPlan.isWarning
                                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                                    : nutritionPlan.isOptimal
                                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                                    : 'bg-accent/15 text-accent'
                                            }`}>
                                                {nutritionPlan.isWarning 
                                                    ? `Aviso Nutricional (${nutritionPlan.warningsCount} ${nutritionPlan.warningsCount === 1 ? 'alerta' : 'alertas'}) !` 
                                                    : nutritionPlan.isOptimal 
                                                    ? '¡Día Nutricional en Racha! ✓' 
                                                    : 'Objetivo Nutricional'}
                                            </span>
                                            <span className="text-[10px] font-bold text-text-muted">
                                                Meta: {nutritionPlan.userGoal.label}
                                            </span>
                                        </div>

                                        <p className="text-xs sm:text-sm font-black text-text-primary mt-1 truncate">
                                            {nutritionPlan.isWarning
                                                ? `Ajustes recomendados para hoy: Revisa proteína, calorías o hidratación.`
                                                : nutritionPlan.isOptimal
                                                ? `¡Tus macros y calorías están perfectamente ajustados a tu meta!`
                                                : `Pautas recomendadas para completar tus objetivos de nutrición hoy.`}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0 text-xs sm:text-sm font-extrabold text-accent group-hover:translate-x-1 transition-transform">
                                    <span className="hidden sm:inline">Pautas & Recomendaciones</span>
                                    <ChevronRight size={18} />
                                </div>
                            </button>
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mb-6">
                        <GlassCard className="glass lg:col-span-3 p-6 rounded-[32px] shadow-xl ring-1 ring-black/5 dark:ring-white/10 border-none">
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h2 className="text-xl font-bold text-text-primary">Resumen del Día</h2>
                                    {Boolean(nutritionLog && nutritionLog.length > 0 && nutritionPlan) && (
                                        <Button
                                            type="button"
                                            variant="glass"
                                            size="sm"
                                            onClick={() => setShowNutritionCoachModal(true)}
                                            className={`app-lg-news-pill px-3 py-1 text-xs font-black gap-1.5 ${
                                                nutritionPlan.isWarning
                                                    ? 'text-amber-600 dark:text-amber-400 animate-pulse'
                                                    : nutritionPlan.isOptimal
                                                    ? 'text-emerald-600 dark:text-emerald-400'
                                                    : 'text-accent'
                                            }`}
                                            title="Toca para ver el diagnóstico nutricional y pautas"
                                        >
                                            {nutritionPlan.isWarning ? (
                                                <AlertTriangle size={13} strokeWidth={2.5} className="shrink-0" />
                                            ) : nutritionPlan.isOptimal ? (
                                                <CheckCircle2 size={13} strokeWidth={2.5} className="shrink-0" />
                                            ) : (
                                                <Target size={13} strokeWidth={2.5} className="shrink-0" />
                                            )}
                                            <span>
                                                {nutritionPlan.isWarning ? 'Aviso !' : nutritionPlan.isOptimal ? 'Óptimo ✓' : 'Info Objetivo'}
                                            </span>
                                        </Button>
                                    )}
                                </div>
                                <div className="shrink-0">
                                    <GlassSegmentedTabs
                                      preset="mini"
                                        id="nutrition-summary-view-tabs"
                                        size="sm"
                                        ariaLabel="Vista de resumen nutricional"
                                        value={summaryView}
                                        onChange={setSummaryView}
                                        items={[
                                            { value: 'grid', label: '', icon: LayoutGrid },
                                            { value: 'chart', label: '', icon: PieChart },
                                        ]}
                                    />
                                </div>
                            </div>

                            {summaryView === 'grid' ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-[fade-in_0.3s_ease-out]">
                                    <div id="calories-ring" className="h-full">
                                        <StatCard
                                            icon={<Flame size={24} style={{ color: '#f97316' }} />}
                                            title="Calorías"
                                            value={totals.calories.toLocaleString('es-ES')}
                                            unit={`/ ${calorieTarget.toLocaleString('es-ES')} kcal`}
                                            className="h-full"
                                        />
                                    </div>
                                    <div id="macro-stats" className="h-full">
                                        <StatCard
                                            icon={<Beef size={24} style={{ color: '#ef4444' }} />}
                                            title="Proteínas"
                                            value={totals.protein.toFixed(1)}
                                            unit={`/ ${proteinTarget} g`}
                                            className="h-full"
                                        />
                                    </div>
                                    <StatCard
                                        icon={<Wheat size={24} style={{ color: '#3b82f6' }} />}
                                        title="Carbos"
                                        value={totals.carbs.toFixed(1)}
                                        unit={`/ ${carbsTarget} g`}
                                    />
                                    <StatCard
                                        icon={<Salad size={24} style={{ color: '#22c55e' }} />}
                                        title="Grasas"
                                        value={totals.fats.toFixed(1)}
                                        unit={`/ ${fatsTarget} g`}
                                    />

                                    <div
                                        className="cursor-pointer transition-transform hover:-translate-y-1 hover:shadow-xl rounded-[28px]"
                                        onClick={() => setModal({ type: 'sugar' })}
                                    >
                                        <StatCard
                                            icon={isSugarHigh ? <AlertTriangle size={24} color="#ffffff" className="animate-pulse" /> : <IceCream size={24} style={{ color: '#ec4899' }} />}
                                            title="Azúcar"
                                            value={totals.sugar.toFixed(1)}
                                            unit={`/ ${sugarTarget} g`}
                                            type={isSugarHigh ? 'danger' : 'default'}
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-2 animate-[fade-in_0.3s_ease-out]" onClick={() => setHoveredMacro(null)}>
                                    <div
                                        className="relative w-52 h-52 sm:w-60 sm:h-60 mb-6"
                                        onMouseLeave={() => setHoveredMacro(null)}
                                    >
                                        {/* Etiqueta central estrictamente debajo del tooltip (z-0 < z-20) */}
                                        <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center px-6">
                                            {renderChartCenterText()}
                                        </div>

                                        <div className="relative z-20 w-full h-full">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <RechartsPieChart>
                                                    {totalMacroCals > 0 && macroChartData.length > 0 ? (
                                                        <Pie
                                                            data={macroChartData}
                                                            dataKey="value"
                                                            nameKey="name"
                                                            cx="50%"
                                                            cy="50%"
                                                            innerRadius="64%"
                                                            outerRadius="90%"
                                                            paddingAngle={macroChartData.length > 1 ? 3 : 0}
                                                            cornerRadius={6}
                                                            stroke="none"
                                                            onMouseEnter={(entry) => {
                                                                const key = entry?.payload?.key || entry?.key;
                                                                if (key) setHoveredMacro(key);
                                                            }}
                                                            onMouseLeave={() => setHoveredMacro(null)}
                                                            onClick={(entry) => {
                                                                const key = entry?.payload?.key || entry?.key;
                                                                if (key) setHoveredMacro((prev) => (prev === key ? null : key));
                                                            }}
                                                            className="cursor-pointer outline-none"
                                                        >
                                                            {macroChartData.map((entry) => (
                                                                <Cell
                                                                    key={entry.key}
                                                                    fill={entry.color}
                                                                    fillOpacity={hoveredMacro && hoveredMacro !== entry.key ? 0.32 : 1}
                                                                />
                                                            ))}
                                                        </Pie>
                                                    ) : (
                                                        <Pie
                                                            data={emptyMacroRingData}
                                                            dataKey="value"
                                                            cx="50%"
                                                            cy="50%"
                                                            innerRadius="64%"
                                                            outerRadius="90%"
                                                            stroke="none"
                                                            isAnimationActive={false}
                                                        >
                                                            <Cell fill="rgba(148,163,184,0.22)" />
                                                        </Pie>
                                                    )}
                                                    {totalMacroCals > 0 && macroChartData.length > 0 && (
                                                        <RechartsTooltip
                                                            content={renderMacroTooltip}
                                                            wrapperStyle={{ zIndex: 60, pointerEvents: 'none', outline: 'none' }}
                                                            allowEscapeViewBox={{ x: true, y: true }}
                                                            offset={18}
                                                        />
                                                    )}
                                                </RechartsPieChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 w-full">
                                        <div
                                            className={`flex flex-col items-center justify-center p-3 rounded-[24px] cursor-pointer transition-all ${hoveredMacro === 'protein' ? 'bg-bg-primary shadow-md scale-105 border border-red-500/50' : hoveredMacro ? 'opacity-65 bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none' : 'bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none'}`}
                                            onMouseEnter={() => setHoveredMacro('protein')}
                                            onMouseLeave={() => setHoveredMacro(null)}
                                            onClick={(e) => { e.stopPropagation(); setHoveredMacro((prev) => (prev === 'protein' ? null : 'protein')); }}
                                        >
                                            <div className="flex items-center gap-1.5 mb-1">
                                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: '#ef4444', boxShadow: '0 0 8px rgba(239,68,68,0.5)' }}></div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Proteínas</span>
                                            </div>
                                            <span className="text-lg font-bold text-text-primary tabular-nums">{totals.protein.toFixed(1)}g</span>
                                            <span className="text-[10px] text-text-muted font-medium tabular-nums">{Math.round(pPct)}% • / {proteinTarget}g</span>
                                        </div>

                                        <div
                                            className={`flex flex-col items-center justify-center p-3 rounded-[24px] cursor-pointer transition-all ${hoveredMacro === 'carbs' ? 'bg-bg-primary shadow-md scale-105 border border-blue-500/50' : hoveredMacro ? 'opacity-65 bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none' : 'bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none'}`}
                                            onMouseEnter={() => setHoveredMacro('carbs')}
                                            onMouseLeave={() => setHoveredMacro(null)}
                                            onClick={(e) => { e.stopPropagation(); setHoveredMacro((prev) => (prev === 'carbs' ? null : 'carbs')); }}
                                        >
                                            <div className="flex items-center gap-1.5 mb-1">
                                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: '#3b82f6', boxShadow: '0 0 8px rgba(59,130,246,0.5)' }}></div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Carbos</span>
                                            </div>
                                            <span className="text-lg font-bold text-text-primary tabular-nums">{totals.carbs.toFixed(1)}g</span>
                                            <span className="text-[10px] text-text-muted font-medium tabular-nums">{Math.round(totalCarbsPct)}% • / {carbsTarget}g</span>
                                        </div>

                                        <div
                                            className={`flex flex-col items-center justify-center p-3 rounded-[24px] cursor-pointer transition-all ${hoveredMacro === 'fats' ? 'bg-bg-primary shadow-md scale-105 border border-green-500/50' : hoveredMacro ? 'opacity-65 bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none' : 'bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none'}`}
                                            onMouseEnter={() => setHoveredMacro('fats')}
                                            onMouseLeave={() => setHoveredMacro(null)}
                                            onClick={(e) => { e.stopPropagation(); setHoveredMacro((prev) => (prev === 'fats' ? null : 'fats')); }}
                                        >
                                            <div className="flex items-center gap-1.5 mb-1">
                                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: '#22c55e', boxShadow: '0 0 8px rgba(34,197,94,0.5)' }}></div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">Grasas</span>
                                            </div>
                                            <span className="text-lg font-bold text-text-primary tabular-nums">{totals.fats.toFixed(1)}g</span>
                                            <span className="text-[10px] text-text-muted font-medium tabular-nums">{Math.round(fPct)}% • / {fatsTarget}g</span>
                                        </div>

                                        <div
                                            onClick={(e) => { e.stopPropagation(); setModal({ type: 'sugar' }); }}
                                            onMouseEnter={() => setHoveredMacro('sugar')}
                                            onMouseLeave={() => setHoveredMacro(null)}
                                            className={`flex flex-col items-center justify-center p-3 rounded-[24px] cursor-pointer transition-all border ${hoveredMacro === 'sugar' ? 'scale-105 border-pink-500/50 bg-bg-primary shadow-md' : hoveredMacro ? 'opacity-65 hover:scale-105 border-black/5 dark:border-white/10' : 'hover:scale-105 border-black/5 dark:border-white/10'} ${isSugarHigh ? 'shadow-[0_0_15px_rgba(239,68,68,0.4)]' : 'bg-glass-bg'}`}
                                            style={isSugarHigh ? { backgroundColor: '#ef4444', borderColor: '#ef4444' } : {}}
                                        >
                                            <div className="flex items-center gap-1.5 mb-1">
                                                {isSugarHigh ? (
                                                    <AlertTriangle size={14} color="#ffffff" className="animate-pulse" />
                                                ) : (
                                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: '#ec4899' }}></div>
                                                )}
                                                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: isSugarHigh ? '#ffffff' : 'var(--text-secondary)' }}>Azúcar</span>
                                            </div>
                                            <span className="text-lg font-bold tabular-nums" style={{ color: isSugarHigh ? '#ffffff' : 'var(--text-primary)' }}>{totals.sugar.toFixed(1)}g</span>
                                            <span className="text-[10px] font-medium tabular-nums" style={{ color: isSugarHigh ? 'rgba(255,255,255,0.8)' : 'var(--text-muted)' }}>{Math.round(sugarPct)}% • / {sugarTarget}g</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </GlassCard>

                        <div className="lg:col-span-2 space-y-4">
                            <GlassCard
                                id="water-tracker"
                                className="glass p-5 flex flex-col relative overflow-hidden group cursor-pointer hover:-translate-y-1 hover:shadow-xl transition-all duration-300 rounded-[28px] ring-1 ring-black/5 dark:ring-white/10 border-none"
                                onClick={() => setModal({ type: 'water', data: null })}
                            >
                                <div className="flex justify-between items-center mb-4 pb-2 border-b border-black/5 dark:border-white/10 relative z-10">
                                    <div className="flex items-baseline gap-2">
                                        <h2 className="text-lg font-bold text-text-primary">Agua</h2>
                                        <span className="text-sm font-semibold text-text-muted">
                                            ({waterLog?.quantity_ml || 0} / {waterTarget} ml)
                                        </span>
                                    </div>
                                    <div className="p-1.5 rounded-[12px] bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none text-blue-400 group-hover:bg-blue-500 group-hover:text-white group-hover:border-blue-500 transition-colors">
                                        <Edit size={18} />
                                    </div>
                                </div>

                                <div className="flex flex-col items-center justify-center py-2 relative z-10 gap-3">
                                    <div className="relative">
                                        <Droplet size={48} className="text-blue-500 drop-shadow-lg" />
                                    </div>

                                    <div className="flex flex-col items-center">
                                        <span className="text-3xl font-black text-text-primary tracking-tight">
                                            {waterLog?.quantity_ml || 0}
                                            <span className="text-sm font-medium text-text-muted ml-1">ml</span>
                                        </span>
                                    </div>

                                    <div className="w-full h-2.5 bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)] transition-all duration-500"
                                            style={{ width: `${Math.min(100, ((waterLog?.quantity_ml || 0) / waterTarget) * 100)}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="absolute -bottom-8 -right-8 text-blue-500/10 dark:text-blue-500/5 rotate-12 pointer-events-none transition-transform group-hover:scale-110 duration-700">
                                    <Droplet size={140} />
                                </div>
                            </GlassCard>

                            <GlassCard
                                className="glass p-5 flex flex-col relative overflow-hidden group cursor-pointer hover:-translate-y-1 hover:shadow-xl transition-all duration-300 rounded-[28px] ring-1 ring-black/5 dark:ring-white/10 border-none"
                                onClick={() => setShowCreatinaTracker(true)}
                            >
                                <div className="flex justify-between items-center mb-4 pb-2 border-b border-black/5 dark:border-white/10 relative z-10">
                                    <div className="flex items-baseline gap-2">
                                        <h2 className="text-lg font-bold text-text-primary">Creatina</h2>
                                        <span className="text-sm font-semibold text-text-muted">
                                            (~{creatineTarget}g/día)
                                        </span>
                                    </div>
                                    <div className="p-1.5 rounded-[12px] bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none text-purple-400 group-hover:bg-purple-500 group-hover:text-white group-hover:border-purple-500 transition-colors">
                                        <Plus size={18} />
                                    </div>
                                </div>

                                <div className="flex flex-col items-center justify-center py-2 relative z-10 gap-3">
                                    <div className={`relative transition-all duration-500 ${todaysCreatineLog?.length> 0 ? 'scale-110' : 'scale-100'}`}>
                                        <div className={`p-4 rounded-[20px] transition-all duration-500 border ${todaysCreatineLog?.length> 0 ? 'bg-purple-500 text-white border-purple-500 shadow-[0_0_30px_rgba(168,85,247,0.5)]' : 'bg-glass-bg border-black/5 dark:border-white/10 text-text-muted'}`}>
                                            {todaysCreatineLog?.length > 0 ? (
                                                <Check size={40} strokeWidth={4} />
                                            ) : (
                                                <Zap size={40} strokeWidth={1.5} />
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-col items-center">
                                        <div className="flex items-baseline gap-1">
                                            <span className={`text-4xl font-black tracking-tighter ${todaysCreatineLog?.length > 0 ? 'text-text-primary' : 'text-text-muted'}`}>
                                                {todaysCreatineLog?.length || 0}
                                            </span>
                                            <span className="text-sm font-bold text-text-secondary uppercase tracking-wider">Tomas</span>
                                        </div>
                                        <span className={`text-xs font-medium mt-1 ${todaysCreatineLog?.length > 0 ? 'text-purple-500 dark:text-purple-400' : 'text-text-muted/70'}`}>
                                            {todaysCreatineLog?.length > 0 ? '¡Registrado!' : 'Toca para registrar'}
                                        </span>
                                    </div>
                                </div>

                                <div className={`absolute -bottom-6 -right-6 rotate-12 pointer-events-none transition-all duration-700 ${todaysCreatineLog?.length> 0 ? 'text-purple-500/20 scale-125' : 'text-text-muted/5'}`}>
                                    <Zap size={140} />
                                </div>
                            </GlassCard>

                            {/* Guía Científica: Protocolo de Cafeína (7 días) */}
                            <GlassCard
                                id="caffeine-protocol-card"
                                className="glass p-4 sm:p-5 flex items-center justify-between gap-3 relative overflow-hidden group cursor-pointer hover:-translate-y-0.5 hover:shadow-lg transition-all duration-300 rounded-[24px] ring-1 ring-amber-500/25 border-none"
                                onClick={() => setShowCaffeineGuide(true)}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-11 h-11 rounded-[16px] bg-amber-500/15 text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
                                        <Coffee size={20} />
                                    </div>
                                    <div className="min-w-0">
                                        <span className="inline-block text-[10px] font-black uppercase tracking-wider text-amber-400">
                                            Guía Científica · 7 días
                                        </span>
                                        <h3 className="text-sm sm:text-base font-extrabold text-text-primary truncate">
                                            Protocolo de Cafeína
                                        </h3>
                                        <p className="text-xs text-text-secondary truncate">
                                            Descarga -50% cada 3 días y calculadora
                                        </p>
                                    </div>
                                </div>
                                <div className="p-2 rounded-[12px] bg-amber-500/15 text-amber-400 group-hover:bg-amber-500 group-hover:text-black transition-colors shrink-0">
                                    <ArrowRight size={16} />
                                </div>
                            </GlassCard>
                        </div>
                    </div>

                    {(!nutritionLog || nutritionLog.length === 0) && yesterdayLogs.length > 0 && (
                        <GlassCard className="glass mb-6 p-4 sm:p-5 rounded-[26px] ring-1 ring-accent/25 bg-accent/5 border-none">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                                <div className="flex items-start gap-3 min-w-0">
                                    <div className="p-2.5 rounded-[16px] bg-accent/15 text-accent shrink-0 mt-0.5">
                                        <Copy size={18} />
                                    </div>
                                    <div className="min-w-0">
                                        <span className="inline-block text-[10px] font-black uppercase tracking-wider text-accent mb-0.5">
                                            Registro rápido en 1 toque
                                        </span>
                                        <h3 className="text-sm sm:text-base font-extrabold text-text-primary leading-snug">
                                            Repite tus {yesterdayLogs.length} comidas del día anterior
                                        </h3>
                                        <p className="text-xs text-text-secondary mt-0.5">
                                            {Math.round(yesterdaySummary.calories).toLocaleString('es-ES')} kcal · {Math.round(yesterdaySummary.protein)}g de proteína listos para clonar en segundos.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleQuickRepeatYesterday(null)}
                                    disabled={isRepeatingYesterday || isCopyingMeal}
                                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-accent text-accent-contrast font-extrabold text-xs hover:brightness-110 transition-all flex items-center justify-center gap-2 shrink-0 disabled:opacity-50 cursor-pointer shadow-sm"
                                >
                                    {isRepeatingYesterday ? <Spinner size={14} /> : <Copy size={14} />}
                                    <span>Repetir día de ayer</span>
                                </button>
                            </div>
                        </GlassCard>
                    )}

                    <div className="px-1">
                        <span className="text-[11px] font-black uppercase tracking-wider text-text-secondary">
                            Registro rápido
                        </span>
                    </div>

                    {/* Tarjeta destacada del Asistente de Comidas IA */}
                    <GlassCard className="!p-4 sm:!p-5 !rounded-[24px] border border-accent/25 bg-bg-secondary/80 mt-2.5 mb-5">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                            <div className="flex items-start gap-3.5 min-w-0">
                                <div className="w-11 h-11 rounded-2xl bg-accent/15 border border-accent/30 text-accent flex items-center justify-center shrink-0">
                                    <FaUtensils size={18} />
                                </div>
                                <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-sm sm:text-base font-black text-text-primary leading-tight">
                                            Asistente de comidas IA
                                        </h3>
                                        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-accent/12 text-accent border border-accent/25 whitespace-nowrap">
                                            Comparte 5 usos/día
                                        </span>
                                    </div>
                                    <p className="text-xs text-text-secondary leading-relaxed">
                                        Escribe tu plato en una frase para estimar calorías y macros al instante, o pide 3 ideas ajustadas a lo que te falta hoy.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-stretch sm:items-center gap-2.5 shrink-0">
                                <Button
                                    type="button"
                                    variant="filled"
                                    tint="var(--color-accent)"
                                    size="sm"
                                    data-glisse-refraction="off"
                                    onClick={() => {
                                        setMealTextAIMode('parse');
                                        setShowMealTextAI(true);
                                    }}
                                    icon={<FaUtensils size={13} />}
                                    className="w-full lg:w-auto !rounded-2xl !px-4 !py-2.5 !text-xs !font-black !text-accent-contrast whitespace-nowrap shadow-sm"
                                >
                                    Describir comida
                                </Button>
                                <Button
                                    type="button"
                                    variant="glass"
                                    size="sm"
                                    data-glisse-refraction="off"
                                    onClick={() => {
                                        setMealTextAIMode('suggest');
                                        setShowMealTextAI(true);
                                    }}
                                    icon={<FaLightbulb size={13} className="text-accent" />}
                                    className="w-full lg:w-auto !rounded-2xl !px-4 !py-2.5 !text-xs !font-extrabold !text-text-primary border border-glass-border whitespace-nowrap"
                                >
                                    ¿Qué como hoy?
                                </Button>
                            </div>
                        </div>
                    </GlassCard>

                    <QuickHabitsBar
                        userId={userProfile?.id}
                        nutritionLog={nutritionLog}
                        favoriteMeals={favoriteMeals}
                        recentMeals={recentMeals}
                        targetCalories={calorieTarget}
                        targetProtein={proteinTarget}
                        currentCalories={totals.calories}
                        currentProtein={totals.protein}
                        onQuickAdd={async (payload, mealType) => {
                            try {
                                const res = await nutritionService.addFoodLog({
                                    ...payload,
                                    log_date: selectedDate,
                                    meal_type: mealType,
                                });
                                if (res && res.gamification) {
                                    processGamificationEvents(res.gamification);
                                }
                                addToast(
                                    `${payload.description} añadido a ${MEAL_TYPE_LABELS[mealType] || 'comida'}.`,
                                    'success'
                                );
                                await fetchDataForDate(selectedDate, { force: true });
                                if (fetchNotifications) fetchNotifications();
                            } catch (err) {
                                if (err?.isQueued) {
                                    addToast('Comida guardada localmente; se sincronizará al recuperar conexión.', 'info');
                                } else {
                                    addToast(err?.message || 'No se pudo añadir la comida.', 'error');
                                }
                            }
                        }}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                        {Object.entries(meals).map(([mealType, logs]) => (
                            <GlassCard key={mealType} className="glass p-5 sm:p-6 flex flex-col rounded-[28px] hover:shadow-xl transition-all duration-300 group ring-1 ring-black/5 dark:ring-white/10 border-none">
                                <div className="flex justify-between items-center mb-5 pb-3 border-b border-black/5 dark:border-white/10">
                                    <div className="flex items-baseline gap-2">
                                        <h2 className="text-xl font-bold capitalize text-text-primary">
                                            {{ breakfast: 'Desayuno', lunch: 'Almuerzo', dinner: 'Cena', snack: 'Snacks' }[mealType]}
                                        </h2>
                                        {mealTotals[mealType] > 0 && (
                                            <span className="text-sm font-semibold text-text-muted">
                                                ({mealTotals[mealType].toLocaleString('es-ES')} kcal)
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => openMealCopy(mealType)}
                                            className="p-1.5 rounded-[12px] text-text-secondary hover:text-accent hover:bg-accent/10 transition-colors"
                                            title={`Copiar alimentos de ${MEAL_TYPE_LABELS[mealType]?.toLowerCase()}`}
                                            aria-label={`Copiar alimentos de ${MEAL_TYPE_LABELS[mealType]?.toLowerCase()}`}
                                        >
                                            <Copy size={18} />
                                        </button>
                                        {logs.length > 1 && (
                                            <button
                                                onClick={() => setMealGroupToDelete(mealType)}
                                                className="p-1.5 rounded-[12px] text-red-500 hover:bg-red-500/10 transition-colors"
                                                title="Eliminar todos los alimentos de esta comida"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        )}
                                        <button
                                            id={mealType === 'breakfast' ? 'add-food-btn' : undefined}
                                            onClick={() => setModal({ type: 'food', data: { mealType } })}
                                            className="p-1.5 rounded-[12px] bg-accent/10 text-accent border border-accent/10 hover:bg-accent/20 transition-colors"
                                            title="Añadir comida"
                                        >
                                            <Plus size={20} />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3">
                                    {logs.length > 0 ? logs.map(log => {
                                        const displayImage = getLogImage(log);
                                        const protein = Math.round(log.protein_g || 0);
                                        const carbs = Math.round(log.carbs_g || 0);
                                        const fats = Math.round(log.fats_g || 0);
                                        const sugars = Math.round(log.sugars_g || log.sugar_g || 0);

                                        return (
                                            <div
                                                key={log.id}
                                                onClick={() => setViewLog(log)}
                                                className="bg-bg-secondary hover:bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none transition-colors duration-200 rounded-[20px] p-3 sm:p-4 flex items-center gap-3 cursor-pointer group/item"
                                            >
                                                <MealImage
                                                    src={displayImage}
                                                    alt={log.description}
                                                    className="w-14 h-14 shrink-0"
                                                />

                                                <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                                                    <div className="flex justify-between items-start">
                                                        <p className="font-semibold text-sm text-text-primary line-clamp-2 leading-tight pr-2">
                                                            {log.description}
                                                        </p>
                                                        <p className="font-bold text-xs text-accent shrink-0 mt-0.5">
                                                            {Math.round(log.calories)} <span className="font-normal text-text-muted">kcal</span>
                                                        </p>
                                                    </div>

                                                    <div className="flex flex-wrap items-end justify-between gap-y-1 text-[10px] sm:text-xs">
                                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">

                                                            <div className="flex items-center gap-1 font-bold">
                                                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#ef4444' }}></div>
                                                                <span style={{ color: '#ef4444' }}>{protein}p</span>
                                                            </div>

                                                            <div className="flex items-center gap-1 font-bold">
                                                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#3b82f6' }}></div>
                                                                <span style={{ color: '#3b82f6' }}>{carbs}c</span>
                                                            </div>

                                                            <div className="flex items-center gap-1 font-bold">
                                                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#22c55e' }}></div>
                                                                <span style={{ color: '#22c55e' }}>{fats}g</span>
                                                            </div>

                                                            <div className="flex items-center gap-1 font-bold">
                                                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#ec4899' }}></div>
                                                                <span style={{ color: '#ec4899' }}>{sugars}a</span>
                                                            </div>

                                                        </div>

                                                        {log.weight_g && (
                                                            <span className="text-text-muted font-medium ml-2">{Math.round(log.weight_g)}g</span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex flex-col items-center gap-1 pl-2 border-l border-black/5 dark:border-white/10 opacity-100 sm:opacity-0 sm:group-hover/item:opacity-100 transition-opacity">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); setModal({ type: 'food', data: { ...log, mealType } }); }}
                                                        className="p-1.5 rounded-[10px] hover:bg-glass-bg text-text-secondary hover:text-accent transition-colors"
                                                        title="Editar"
                                                    >
                                                        <Edit size={16} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); setLogToDelete(log); }}
                                                        className="p-1.5 rounded-[10px] hover:bg-glass-bg text-text-secondary hover:text-red-400 transition-colors"
                                                        title="Eliminar"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    }) : (
                                        <div className="flex flex-col items-center justify-center py-8 px-4 text-text-muted/50 rounded-[20px] bg-glass-bg border border-dashed border-black/10 dark:border-white/10">
                                            <p className="text-xs font-medium">Sin registros</p>
                                            <div className="mt-2.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 w-full sm:w-auto">
                                                {yesterdaySummary.byMeal[mealType]?.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleQuickRepeatYesterday(mealType)}
                                                        disabled={isRepeatingYesterday || isCopyingMeal}
                                                        className="w-full sm:w-auto text-xs font-bold text-text-primary bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 px-4 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                                                    >
                                                        {isRepeatingYesterday ? <Spinner size={13} /> : <Copy size={13} className="text-accent" />}
                                                        <span>Repetir ayer ({yesterdaySummary.byMeal[mealType].length})</span>
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => setModal({ type: 'food', data: { mealType } })}
                                                    className="w-full sm:w-auto text-xs font-bold text-accent bg-accent/10 px-4 py-2 rounded-xl hover:bg-accent/20 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                                                >
                                                    <Plus size={14} /> Añadir Comida
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </GlassCard>
                        ))}
                    </div>
                </>
            )}

            {viewLog && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 !pt-[calc(1rem+var(--safe-top,env(safe-area-inset-top,0px)))] !pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] bg-black/60 backdrop-blur-md animate-[fade-in_0.2s_ease-out]">
                    <div className="absolute inset-0" onClick={() => setViewLog(null)} />
                    <GlassCard className="glass w-full max-w-md p-0 overflow-hidden relative z-10 animate-[slide-up_0.3s_ease-out] flex flex-col max-h-[calc(100dvh_-_var(--safe-top,env(safe-area-inset-top,0px))_-_var(--safe-bottom,env(safe-area-inset-bottom,0px))_-_2rem)] sm:max-h-[90vh] rounded-[32px] shadow-2xl ring-1 ring-black/5 dark:ring-white/10 border-none bg-bg-primary">

                        <div className="relative h-64 bg-bg-secondary flex items-center justify-center shrink-0 border-b border-black/5 dark:border-white/10">
                            {getLogImage(viewLog) && (
                                <div className="absolute inset-0 opacity-30 blur-xl"
                                    style={{ backgroundImage: `url('${getLogImage(viewLog)}')`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
                            )}
                            
                            {getLogImage(viewLog) ? (
                                <img
                                    src={getLogImage(viewLog)}
                                    alt={viewLog.description}
                                    className="w-full h-full object-contain p-4 relative z-10"
                                    onError={(e) => {
                                        e.target.style.display = 'none';
                                    }}
                                />
                            ) : (
                                <Salad size={64} className="text-text-muted opacity-20 relative z-10" />
                            )}

                            <LiquidGlassCloseButton
                                onClick={() => setViewLog(null)}
                                className="absolute top-5 right-5 z-20"
                            />
                            <div className="absolute bottom-0 left-0 right-0 p-5 bg-gradient-to-t from-bg-primary to-transparent z-20">
                                <h3 className="text-2xl font-bold text-text-primary leading-tight break-words drop-shadow-md">
                                    {viewLog.description}
                                </h3>
                            </div>
                        </div>

                        <div className="p-6 overflow-y-auto flex-1 min-h-0 custom-scrollbar bg-bg-primary">
                            <div className="flex items-center justify-between mb-6 pb-4 border-b border-black/5 dark:border-white/10">
                                <div className="flex flex-col">
                                    <span className="text-sm font-semibold text-text-secondary uppercase tracking-widest">Calorías</span>
                                    <span className="text-4xl font-black text-accent">{viewLog.calories} <span className="text-lg font-medium text-text-muted">kcal</span></span>
                                </div>
                                {viewLog.weight_g && (
                                    <div className="flex flex-col items-end">
                                        <span className="text-sm font-semibold text-text-secondary uppercase tracking-widest flex items-center gap-1"><Scale size={14} /> Peso</span>
                                        <span className="text-2xl font-bold text-text-primary">{viewLog.weight_g}g</span>
                                    </div>
                                )}
                            </div>

                            <h4 className="font-semibold text-text-primary mb-4">Macronutrientes</h4>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="bg-bg-secondary ring-1 ring-black/5 dark:ring-white/10 border-none p-3 rounded-[20px] flex flex-col items-center min-w-0">
                                    <div className="p-2 rounded-[14px] bg-red-500/10 mb-2 shrink-0">
                                        <Beef size={18} style={{ color: '#ef4444' }} />
                                    </div>
                                    <span className="text-xl font-bold truncate w-full text-center" style={{ color: '#ef4444' }}>{Number(viewLog.protein_g || 0).toFixed(1).replace(/\.0$/, '')}g</span>
                                    <span className="text-[10px] text-text-secondary uppercase tracking-wider font-medium truncate w-full text-center">Proteína</span>
                                </div>
                                <div className="bg-bg-secondary ring-1 ring-black/5 dark:ring-white/10 border-none p-3 rounded-[20px] flex flex-col items-center min-w-0">
                                    <div className="p-2 rounded-[14px] bg-blue-500/10 mb-2 shrink-0">
                                        <Wheat size={18} style={{ color: '#3b82f6' }} />
                                    </div>
                                    <span className="text-xl font-bold truncate w-full text-center" style={{ color: '#3b82f6' }}>{Number(viewLog.carbs_g || 0).toFixed(1).replace(/\.0$/, '')}g</span>
                                    <span className="text-[10px] text-text-secondary uppercase tracking-wider font-medium truncate w-full text-center">Carbos</span>
                                </div>
                                <div className="bg-bg-secondary ring-1 ring-black/5 dark:ring-white/10 border-none p-3 rounded-[20px] flex flex-col items-center min-w-0">
                                    <div className="p-2 rounded-[14px] bg-green-500/10 mb-2 shrink-0">
                                        <Salad size={18} style={{ color: '#22c55e' }} />
                                    </div>
                                    <span className="text-xl font-bold truncate w-full text-center" style={{ color: '#22c55e' }}>{Number(viewLog.fats_g || 0).toFixed(1).replace(/\.0$/, '')}g</span>
                                    <span className="text-[10px] text-text-secondary uppercase tracking-wider font-medium truncate w-full text-center">Grasas</span>
                                </div>
                                <div className="bg-bg-secondary ring-1 ring-black/5 dark:ring-white/10 border-none p-3 rounded-[20px] flex flex-col items-center min-w-0">
                                    <div className="p-2 rounded-[14px] bg-pink-500/10 mb-2 shrink-0">
                                        <IceCream size={18} style={{ color: '#ec4899' }} />
                                    </div>
                                    <span className="text-xl font-bold truncate w-full text-center" style={{ color: '#ec4899' }}>{Number(viewLog.sugars_g || viewLog.sugar_g || 0).toFixed(1).replace(/\.0$/, '')}g</span>
                                    <span className="text-[10px] text-text-secondary uppercase tracking-wider font-medium truncate w-full text-center">Azúcar</span>
                                </div>
                            </div>
                        </div>

                        <div className="p-5 border-t border-black/5 dark:border-white/10 shrink-0 bg-bg-primary">
                            <button
                                onClick={() => setViewLog(null)}
                                className="w-full py-4 rounded-[20px] bg-bg-secondary hover:bg-glass-bg ring-1 ring-black/5 dark:ring-white/10 border-none font-bold text-text-primary transition-colors shadow-sm"
                            >
                                Cerrar
                            </button>
                        </div>
                    </GlassCard>
                </div>
            )}

            {modal.type === 'water' && (
                <React.Suspense fallback={null}>
                    <WaterLogModal
                        initialQuantity={waterLog?.quantity_ml || 0}
                        onClose={() => setModal({ type: null, data: null })}
                        onSave={handleSaveWater}
                        isLoading={isSubmitting}
                    />
                </React.Suspense>
            )}

            {modal.type === 'food' && (
                <React.Suspense fallback={null}>
                    <NutritionLogModal
                        onClose={() => setModal({ type: null, data: null })}
                        onSave={handleSaveFood}
                        mealType={modal.data?.mealType}
                        logToEdit={modal.data?.id ? modal.data : null}
                        isLoading={isSubmitting}
                    />
                </React.Suspense>
            )}

            {showMealTextAI && (
                <React.Suspense fallback={null}>
                    <MealTextAIModal
                        isOpen={showMealTextAI}
                        onClose={() => setShowMealTextAI(false)}
                        initialMode={mealTextAIMode}
                        defaultMealType={(() => {
                            const h = new Date().getHours();
                            if (h < 11) return 'breakfast';
                            if (h < 16) return 'lunch';
                            if (h < 20) return 'snack';
                            return 'dinner';
                        })()}
                        remainingMacros={{
                            calories: Math.max(0, (calorieTarget || 0) - (totals?.calories || 0)),
                            protein_g: Math.max(0, (proteinTarget || 0) - (totals?.protein || 0)),
                            carbs_g: Math.max(0, (carbsTarget || 0) - (totals?.carbs || 0)),
                            fats_g: Math.max(0, (fatsTarget || 0) - (totals?.fats || 0)),
                        }}
                        onAddFoods={async (items, mealType) => {
                            let added = 0;
                            for (const item of items) {
                                try {
                                    await nutritionService.addFoodLog({
                                        ...item,
                                        log_date: selectedDate,
                                        meal_type: mealType,
                                        client_request_id: (crypto?.randomUUID?.() || `ai_${Date.now()}_${Math.random()}`),
                                    });
                                    added++;
                                } catch (err) {
                                    console.error('Error añadiendo comida IA:', err);
                                }
                            }
                            if (added > 0) {
                                addToast(
                                    `${added} ${added === 1 ? 'alimento añadido' : 'alimentos añadidos'} a ${MEAL_TYPE_LABELS[mealType] || 'comida'}.`,
                                    'success'
                                );
                                await fetchDataForDate(selectedDate, { force: true });
                                if (fetchNotifications) fetchNotifications();
                            } else {
                                addToast('No se pudieron guardar los alimentos.', 'error');
                            }
                        }}
                    />
                </React.Suspense>
            )}

            {mealCopy && (
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-[fade-in_0.2s_ease-out]"
                    onClick={() => !isCopyingMeal && setMealCopy(null)}
                >
                    <GlassCard
                        className="glass relative z-10 w-full max-w-md rounded-[28px] p-5 sm:p-6 bg-bg-primary border-none ring-1 ring-black/5 dark:ring-white/10 shadow-2xl"
                        onClick={event => event.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4 mb-5">
                            <div>
                                <h3 className="text-lg sm:text-xl font-extrabold text-text-primary">Copiar comida</h3>
                                <p className="text-sm text-text-secondary mt-1">
                                    Añade los alimentos a {MEAL_TYPE_LABELS[mealCopy.destinationMealType]?.toLowerCase()} del {selectedDate}.
                                </p>
                            </div>
                            <LiquidGlassCloseButton
                                onClick={() => setMealCopy(null)}
                                disabled={isCopyingMeal}
                                ariaLabel="Cerrar"
                                className="disabled:opacity-50"
                            />
                        </div>

                        <div className="space-y-4">
                            <label className="block">
                                <span className="block text-xs font-bold text-text-secondary mb-2">Copiar desde la fecha</span>
                                <DatePicker
                                    value={mealCopy.sourceDate}
                                    maxDate={selectedDate}
                                    onChange={sourceDate => setMealCopy(current => ({ ...current, sourceDate }))}
                                />
                            </label>

                            <label className="block">
                                <span className="block text-xs font-bold text-text-secondary mb-2">Tipo de comida que quieres copiar</span>
                                <CustomSelect
                                    value={mealCopy.sourceMealType}
                                    onChange={sourceMealType => setMealCopy(current => ({ ...current, sourceMealType }))}
                                    options={Object.entries(MEAL_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
                                    placeholder="Selecciona el tipo de comida"
                                    className="w-full"
                                    triggerClassName="w-full rounded-[16px] px-4 py-3 text-text-primary text-left outline-none transition flex items-center justify-between gap-2 border border-black/5 dark:border-white/10 bg-bg-secondary hover:bg-bg-secondary/80"
                                />
                            </label>

                            <div className="rounded-[16px] bg-black/5 dark:bg-white/5 p-3 min-h-14">
                                {isLoadingMealCopySource ? (
                                    <div className="flex justify-center py-2"><Spinner size={22} /></div>
                                ) : mealCopySourceLogs.length > 0 ? (
                                    <div>
                                        <p className="text-xs font-bold text-text-primary mb-2">
                                            {mealCopySourceLogs.length} alimentos de {MEAL_TYPE_LABELS[mealCopy.sourceMealType]?.toLowerCase()}
                                        </p>
                                        <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                                            {mealCopySourceLogs.map(log => (
                                                <div key={log.id} className="flex items-center gap-3 rounded-xl bg-bg-secondary/60 p-2">
                                                    <MealImage
                                                        src={getLogImage(log)}
                                                        alt={log.description}
                                                        className="h-12 w-12 rounded-xl"
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="truncate text-xs font-semibold text-text-primary">{log.description}</p>
                                                        <p className="mt-0.5 text-[10px] text-text-secondary">{Math.round(log.calories || 0)} kcal</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-xs text-text-muted text-center py-2">No hay alimentos de ese tipo en esa fecha.</p>
                                )}
                            </div>
                        </div>

                        <div className="flex gap-3 mt-5">
                            <button
                                type="button"
                                onClick={() => setMealCopy(null)}
                                disabled={isCopyingMeal}
                                className="flex-1 py-3 rounded-[16px] bg-black/5 dark:bg-white/5 text-text-secondary font-bold disabled:opacity-50"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleCopyMeal}
                                disabled={isCopyingMeal || isLoadingMealCopySource || mealCopySourceLogs.length === 0 || (mealCopy.sourceDate === selectedDate && mealCopy.sourceMealType === mealCopy.destinationMealType)}
                                className="flex-1 py-3 rounded-[16px] bg-accent text-accent-contrast font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isCopyingMeal ? <Spinner size={18} /> : <Copy size={16} />}
                                Copiar {mealCopySourceLogs.length || ''}
                            </button>
                        </div>
                    </GlassCard>
                </div>
            )}

            {modal.type === 'sugar' && (
                <React.Suspense fallback={null}>
                    <SugarTargetModal
                        isOpen={true}
                        onClose={() => setModal({ type: null, data: null })}
                        currentSugar={totals.sugar}
                        maxSugar={sugarTarget}
                    />
                </React.Suspense>
            )}

            {logToDelete && (
                <ConfirmationModal
                    message={`¿Seguro que quieres eliminar "${logToDelete.description}"?`}
                    onConfirm={handleDeleteFood}
                    onCancel={() => setLogToDelete(null)}
                    isLoading={isSubmitting}
                    confirmText="Eliminar"
                />
            )}

            {mealGroupToDelete && (
                <ConfirmationModal
                    message={`¿Estás seguro de que quieres eliminar TODOS los alimentos de ${{ breakfast: 'Desayuno', lunch: 'Almuerzo', dinner: 'Cena', snack: 'Snacks' }[mealGroupToDelete]
                        }?`}
                    onConfirm={handleDeleteMealGroup}
                    onCancel={() => setMealGroupToDelete(null)}
                    isLoading={isSubmitting}
                    confirmText="Eliminar Todo"
                />
            )}

            {showCreatinaTracker && (
                <React.Suspense fallback={null}>
                    <CreatinaTracker
                        onClose={() => setShowCreatinaTracker(false)}
                        selectedDate={selectedDate}
                    />
                </React.Suspense>
            )}

            {showCaffeineGuide && (
                <React.Suspense fallback={null}>
                    <CaffeineProtocolModal
                        onClose={() => setShowCaffeineGuide(false)}
                        onOpenGuides={() => (setView ? setView('guias') : navigate('/guias'))}
                        onOpenArticle={(slug) => navigate(`/noticias/${slug}`)}
                    />
                </React.Suspense>
            )}

            {showNutritionCoachModal && (
                <React.Suspense fallback={null}>
                    <SmartNutritionCoachModal
                        userProfile={userProfile}
                        totals={totals}
                        targets={{
                            calorieTarget,
                            proteinTarget,
                            carbsTarget,
                            fatsTarget,
                            sugarTarget,
                            waterTarget,
                            creatineTarget
                        }}
                        waterLog={waterLog}
                        todaysCreatineLog={todaysCreatineLog}
                        meals={meals}
                        nutritionLog={nutritionLog}
                        selectedDate={selectedDate}
                        latestWeight={latestWeight}
                        onClose={() => setShowNutritionCoachModal(false)}
                        onNavigateAsesoria={() => {
                            setShowNutritionCoachModal(false);
                            try {
                                sessionStorage.setItem('asesoria_return_context', JSON.stringify({
                                    view: 'nutrition',
                                    reopenNutritionCoach: true
                                }));
                            } catch (e) {}
                            if (setView) {
                                setView('asesoria', {
                                    returnView: 'nutrition',
                                    returnParams: { reopenNutritionCoach: true }
                                });
                            }
                        }}
                        onApplyStrategy={(strategy) => {
                            addToast(`Pauta aplicada: ${strategy.title}`, 'success');
                        }}
                    />
                </React.Suspense>
            )}

        </div>
    );
};

export default Nutrition;
