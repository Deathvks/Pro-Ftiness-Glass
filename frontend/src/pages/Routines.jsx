import React, { useState, useMemo, useEffect, useLayoutEffect, useRef, lazy, Suspense } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  Plus,
  Edit,
  Trash2,
  Play,
  CheckCircle,
  Link2,
  Search,
  CalendarClock,
  Dumbbell,
  BookCopy,
  Compass,
  Clock,
  Folder,
  FolderOpen,
  Share2,
  Globe,
  Copy,
  Users,
  Lock,
  X,
  Sparkles,
  Flame,
  TrendingUp,
  ArrowRight,
  Activity,
  FileSpreadsheet
} from 'lucide-react';
import { FaBrain, FaDumbbell, FaCompass, FaListCheck, FaHeartPulse } from 'react-icons/fa6';
import GlassCard from '../components/GlassCard';
import ConfirmationModal from '../components/ConfirmationModal';
import ModalPortal from '../components/ModalPortal';
const RoutineEditor = lazy(() => import('./RoutineEditor'));
const WorkoutDataTransferModal = lazy(() => import('../components/WorkoutDataTransferModal'));
import { useToast } from '../hooks/useToast';
import Spinner from '../components/Spinner';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from 'react-i18next';
import TemplateRoutines from './TemplateRoutines';
import PromoBanner from '../components/PromoBanner';
import NotificationOffer from '../components/NotificationOffer';
const ManualExercisesManager = lazy(() => import('../components/ManualExercisesManager'));
import WeeklyMuscleVolumeCard, {
  RoutineVolumeFilterModal,
  useWeeklyVolumeExclusions,
  getRoutineInclusionStats,
  getExerciseVolumeKey,
  isExerciseIncludedInVolume
} from '../components/Routines/WeeklyMuscleVolumeCard';
import TrainerPlanBanner from '../components/TrainerPlanBanner';
const WorkoutSummaryModal = lazy(() => import('../components/WorkoutSummaryModal'));
const preloadRoutineAIGenerator = () => import('../components/RoutineAIGeneratorModal');
const RoutineAIGeneratorModal = lazy(preloadRoutineAIGenerator);
import RoutineTourGuide from '../components/RoutineTourGuide';
import { calculateRoutineEstimatedTime } from '../utils/helpers';
import { isWorkoutDoneToday } from '../store/workoutSlice';
import api from '../services/apiClient';

const GlobalPrivacyModal = ({ onClose }) => {
  const { addToast } = useToast();
  const [visibility, setVisibility] = useState(() => localStorage.getItem('globalWorkoutVisibility') || 'friends');
  const [notifyFriends, setNotifyFriends] = useState(() => localStorage.getItem('globalNotifyFriends') !== 'false');

  const handleSave = () => {
    localStorage.setItem('globalWorkoutVisibility', visibility);
    localStorage.setItem('globalNotifyFriends', notifyFriends.toString());
    addToast('Privacidad del muro actualizada', 'success');
    onClose();
  };

  const getOptionClasses = (optionKey) => {
    const isSelected = visibility === optionKey;
    return `flex items-center gap-4 p-4 rounded-[20px] transition-all duration-300 text-left group cursor-pointer relative overflow-hidden border-none ring-1
      ${isSelected
        ? 'bg-accent/10 ring-accent/50 shadow-md shadow-accent/10 scale-[1.02]'
        : 'bg-black/5 dark:bg-white/5 ring-transparent hover:bg-black/10 dark:hover:bg-white/10'
      }`;
  };

  const getIconContainerClasses = (optionKey) => {
    const isSelected = visibility === optionKey;
    return `transition-colors flex items-center justify-center p-2 rounded-[14px]
      ${isSelected
        ? 'text-accent bg-accent/10'
        : 'text-text-secondary bg-black/5 dark:bg-white/5 group-hover:text-text-primary'
      }`;
  };

  const getTextClasses = (optionKey) => {
    const isSelected = visibility === optionKey;
    return `block font-bold text-base transition-colors ${isSelected ? 'text-accent' : 'text-text-primary'}`;
  };

  return (
    <ModalPortal>
      <div 
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4 pt-[calc(var(--safe-top,env(safe-area-inset-top,0px))+16px)] animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        <GlassCard
          className="w-full max-w-md p-0 mt-auto sm:mt-0 relative z-10 flex flex-col max-h-[calc(100vh-var(--safe-top,env(safe-area-inset-top,0px))-16px)] sm:max-h-[90vh] overflow-hidden animate-[slide-up_0.3s_ease-out] rounded-t-[32px] sm:rounded-[32px] rounded-b-none sm:rounded-b-[32px] shadow-2xl border-none ring-1 ring-black/5 dark:ring-white/10 bg-bg-primary"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drag Handle */}
          <div className="w-12 h-1.5 bg-black/10 dark:bg-white/20 rounded-full mx-auto mt-4 sm:hidden shrink-0" />

          {/* Header */}
          <div className="relative p-6 sm:p-8 pb-4 shrink-0 rounded-t-[32px]">
            <button
              onClick={onClose}
              className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-text-primary transition-colors z-10 hidden sm:block"
            >
              <X size={20} className="sm:w-6 sm:h-6" />
            </button>

            <div className="flex flex-col items-center text-center gap-3 mt-2">
              <div className="w-16 h-16 rounded-[20px] flex items-center justify-center mb-1 ring-2 ring-accent/30 bg-accent/10 text-accent">
                <Globe size={32} strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-text-primary">Privacidad del Muro</h2>
                <p className="text-xs sm:text-sm text-text-secondary mt-2 px-4 leading-relaxed font-medium">
                  ¿Quién puede ver tus entrenamientos al finalizarlos?
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 pt-0 space-y-4 flex-1 overflow-y-auto custom-scrollbar">
            <div className="grid grid-cols-1 gap-3">
              <button onClick={() => setVisibility('private')} className={getOptionClasses('private')}>
                <div className={getIconContainerClasses('private')}><Lock size={20} strokeWidth={2} /></div>
                <div className="flex-1 pr-8">
                  <span className={getTextClasses('private')}>No subir</span>
                  <span className="text-xs text-text-secondary block mt-0.5">Tus entrenamientos no aparecerán en el muro.</span>
                </div>
                {visibility === 'private' && <div className="absolute right-4 top-1/2 -translate-y-1/2 text-accent"><CheckCircle size={20} /></div>}
              </button>

              <button onClick={() => setVisibility('friends')} className={getOptionClasses('friends')}>
                <div className={getIconContainerClasses('friends')}><Users size={20} strokeWidth={2} /></div>
                <div className="flex-1 pr-8">
                  <span className={getTextClasses('friends')}>Solo Amigos</span>
                  <span className="text-xs text-text-secondary block mt-0.5">Solo tus amigos verán tu sesión en la pestaña Amigos (no sale en Global).</span>
                </div>
                {visibility === 'friends' && <div className="absolute right-4 top-1/2 -translate-y-1/2 text-accent"><CheckCircle size={20} /></div>}
              </button>

              <button onClick={() => setVisibility('public')} className={getOptionClasses('public')}>
                <div className={getIconContainerClasses('public')}><Globe size={20} strokeWidth={2} /></div>
                <div className="flex-1 pr-8">
                  <span className={getTextClasses('public')}>Todo el mundo</span>
                  <span className="text-xs text-text-secondary block mt-0.5">Aparece en el Muro Global, en Mi Gimnasio y en Amigos.</span>
                </div>
                {visibility === 'public' && <div className="absolute right-4 top-1/2 -translate-y-1/2 text-accent"><CheckCircle size={20} /></div>}
              </button>
            </div>

            <div className={`transition-all duration-300 overflow-hidden ${visibility !== 'private' ? 'max-h-40 opacity-100 mt-6' : 'max-h-0 opacity-0 mt-0'}`}>
              <div className="p-5 rounded-[24px] bg-black/5 dark:bg-white/5 flex items-center justify-between gap-4">
                <div className="text-left">
                  <span className="block font-bold text-sm text-text-primary">Notificar a mis amigos</span>
                  <span className="text-[10px] sm:text-xs text-text-secondary block mt-1 leading-tight font-medium">Avisarles cuando publiques un entrenamiento.</span>
                </div>
                <button
                  onClick={() => setNotifyFriends(!notifyFriends)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-300 ease-in-out focus:outline-none shadow-inner ${notifyFriends ? 'bg-accent shadow-accent/20' : 'bg-gray-400 dark:bg-gray-600'}`}
                >
                  <span className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-300 ease-in-out ${notifyFriends ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
            </div>
          </div>

          <div className="p-6 shrink-0 border-t border-black/5 dark:border-white/10 bg-bg-primary pb-[calc(2rem+var(--safe-bottom))] sm:pb-6 rounded-b-none sm:rounded-b-[32px]">
            <button
              onClick={handleSave}
              className="w-full py-4 rounded-[20px] font-bold text-sm sm:text-base bg-accent text-accent-contrast hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-accent/20"
            >
              Guardar Cambios
            </button>
          </div>
        </GlassCard>
      </div>
    </ModalPortal>
  );
};

const ShareSettingsModal = ({ routine, onClose, onUpdate }) => {
  const { addToast } = useToast();
  const [visibility, setVisibility] = useState(routine.visibility || 'private');
  const [_isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (routine.visibility) {
      setVisibility(routine.visibility);
    }
  }, [routine.visibility]);

  const isCapacitor = !!window.Capacitor?.isNativePlatform?.() || window.location.origin.includes('localhost') && !window.location.port;
  const baseUrl = isCapacitor ? (import.meta.env.VITE_WEB_URL || 'https://profitnessglass.es') : window.location.origin;
  const shareUrl = `${baseUrl}/share/routine/${routine.id}`;

  const handleVisibilityChange = async (newVisibility) => {
    if (newVisibility === visibility) return;

    setVisibility(newVisibility);
    setIsUpdating(true);
    try {
      const currentExercises = routine.exercises || routine.RoutineExercises || [];
      const payload = {
        ...routine,
        visibility: newVisibility,
        exercises: currentExercises.map(ex => ({ ...ex }))
      };

      await onUpdate(routine.id, payload);
      addToast('Visibilidad actualizada correctamente', 'success');
    } catch (error) {
      console.error(error);
      addToast('Error al actualizar visibilidad', 'error');
      setVisibility(routine.visibility || 'private');
    } finally {
      setIsUpdating(false);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    addToast('Enlace copiado al portapapeles', 'success');
  };

  const getOptionClasses = (optionKey) => {
    const isSelected = visibility === optionKey;
    return `flex items-center gap-4 p-4 rounded-[20px] transition-all duration-300 text-left group cursor-pointer relative overflow-hidden border-none ring-1
      ${isSelected
        ? 'bg-accent/10 ring-accent/50 shadow-md shadow-accent/10 scale-[1.02]'
        : 'bg-black/5 dark:bg-white/5 ring-transparent hover:bg-black/10 dark:hover:bg-white/10'
      }`;
  };

  const getIconContainerClasses = (optionKey) => {
    const isSelected = visibility === optionKey;
    return `transition-colors flex items-center justify-center p-2 rounded-[14px]
      ${isSelected
        ? 'text-accent bg-accent/10'
        : 'text-text-secondary bg-black/5 dark:bg-white/5 group-hover:text-text-primary'
      }`;
  };

  const getTextClasses = (optionKey) => {
    const isSelected = visibility === optionKey;
    return `block font-bold text-base transition-colors ${isSelected ? 'text-accent' : 'text-text-primary'}`;
  };

  return (
    <ModalPortal>
      <div 
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4 pt-[calc(var(--safe-top,env(safe-area-inset-top,0px))+16px)] animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        <GlassCard
          className="w-full max-w-md p-0 mt-auto sm:mt-0 relative z-10 flex flex-col max-h-[calc(100vh-var(--safe-top,env(safe-area-inset-top,0px))-16px)] sm:max-h-[90vh] overflow-hidden animate-[slide-up_0.3s_ease-out] rounded-t-[32px] sm:rounded-[32px] rounded-b-none sm:rounded-b-[32px] shadow-2xl border-none ring-1 ring-black/5 dark:ring-white/10 bg-bg-primary"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drag Handle */}
          <div className="w-12 h-1.5 bg-black/10 dark:bg-white/20 rounded-full mx-auto mt-4 sm:hidden shrink-0" />

          {/* Header */}
          <div className="relative p-6 sm:p-8 pb-4 shrink-0 rounded-t-[32px]">
            <button
              onClick={onClose}
              className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-text-primary transition-colors z-10 hidden sm:block"
            >
              <X size={20} className="sm:w-6 sm:h-6" />
            </button>

            <div className="flex flex-col items-center text-center gap-3 mt-2">
              <div className="w-16 h-16 rounded-[20px] flex items-center justify-center mb-1 ring-2 ring-accent/30 bg-accent/10 text-accent">
                <Share2 size={32} strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-text-primary">Compartir Rutina</h2>
                <p className="text-xs sm:text-sm text-text-secondary mt-2 px-4 leading-relaxed font-medium">
                  Configura la privacidad para <strong className="text-text-primary">{routine.name}</strong>
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 pt-6 space-y-6 flex-1 overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-1 gap-3">
            <button onClick={() => handleVisibilityChange('private')} className={getOptionClasses('private')}>
              <div className={getIconContainerClasses('private')}><Lock size={20} strokeWidth={2} /></div>
              <div>
                <span className={getTextClasses('private')}>Privada</span>
                <span className="text-xs text-text-secondary block mt-0.5">Solo tú puedes ver esta rutina.</span>
              </div>
              {visibility === 'private' && <div className="absolute right-4 text-accent"><CheckCircle size={20} /></div>}
            </button>

            <button onClick={() => handleVisibilityChange('friends')} className={getOptionClasses('friends')}>
              <div className={getIconContainerClasses('friends')}><Users size={20} strokeWidth={2} /></div>
              <div>
                <span className={getTextClasses('friends')}>Solo Amigos</span>
                <span className="text-xs text-text-secondary block mt-0.5">Accesible para tus amigos agregados.</span>
              </div>
              {visibility === 'friends' && <div className="absolute right-4 text-accent"><CheckCircle size={20} /></div>}
            </button>

            <button onClick={() => handleVisibilityChange('public')} className={getOptionClasses('public')}>
              <div className={getIconContainerClasses('public')}><Globe size={20} strokeWidth={2} /></div>
              <div>
                <span className={getTextClasses('public')}>Pública</span>
                <span className="text-xs text-text-secondary block mt-0.5">Cualquiera con el enlace puede verla.</span>
              </div>
              {visibility === 'public' && <div className="absolute right-4 text-accent"><CheckCircle size={20} /></div>}
            </button>
          </div>

          <div className={`transition-all duration-300 overflow-hidden ${visibility !== 'private' ? 'max-h-40 opacity-100' : 'max-h-0 opacity-0'}`}>
            <div className="p-5 rounded-[24px] bg-black/5 dark:bg-white/5 space-y-3 ring-1 ring-black/5 dark:ring-white/10">
              <label className="text-[10px] font-bold text-accent uppercase tracking-widest flex items-center gap-1.5">
                <Link2 size={14} /> Enlace para compartir
              </label>
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-bg-secondary rounded-[16px] px-4 py-3 text-xs text-text-primary font-mono font-medium truncate select-all ring-1 ring-black/5 dark:ring-white/10">
                  {shareUrl}
                </div>
                <button
                  onClick={copyLink}
                  className="p-3 bg-accent text-accent-contrast hover:scale-105 active:scale-95 rounded-[16px] transition-all shadow-lg shadow-accent/20"
                  title="Copiar enlace"
                >
                  <Copy size={20} />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 shrink-0 border-t border-black/5 dark:border-white/10 bg-bg-primary pb-[calc(2rem+var(--safe-bottom))] sm:pb-6 rounded-b-none sm:rounded-b-[32px]">
          <button
            onClick={onClose}
            className="w-full py-4 rounded-[20px] font-bold text-sm sm:text-base bg-black/5 dark:bg-white/5 text-text-primary hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          >
            Cerrar
          </button>
        </div>
      </GlassCard>
      </div>
    </ModalPortal>
  );
};

const Routines = ({ setView, mainContentRef, navParams }) => {
  const { addToast } = useToast();
  const { t } = useTranslation('exercise_names');

  const {
    routines,
    workoutLog,
    fetchInitialData,
    startWorkout,
    deleteRoutine,
    createRoutine,
    updateRoutine,
    activeWorkout,
    completedRoutineIdsToday,
    fetchTodaysCompletedRoutines,
    userProfile, // <-- Añadido para acceder al goal
  } = useAppStore(useShallow((state) => ({
    routines: state.routines,
    workoutLog: state.workoutLog,
    fetchInitialData: state.fetchInitialData,
    startWorkout: state.startWorkout,
    deleteRoutine: state.deleteRoutine,
    createRoutine: state.createRoutine,
    updateRoutine: state.updateRoutine,
    activeWorkout: state.activeWorkout,
    completedRoutineIdsToday: state.completedRoutineIdsToday,
    fetchTodaysCompletedRoutines: state.fetchTodaysCompletedRoutines,
    userProfile: state.userProfile, // <-- Añadido
  })));

  const LS_KEY_EDITING = 'routinesEditingState_v2';

  const [editingRoutine, setEditingRoutine] = useState(() => {
    const savedEditingRoutine = localStorage.getItem(LS_KEY_EDITING);
    if (savedEditingRoutine) {
      try {
        return JSON.parse(savedEditingRoutine);
      } catch (e) {
        console.error('Error al parsear rutina guardada:', e);
        localStorage.removeItem(LS_KEY_EDITING);
        return null;
      }
    }
    return null;
  });

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showDataTransferModal, setShowDataTransferModal] = useState(false);
  const [routineToDelete, setRoutineToDelete] = useState(null);
  const [routineToDuplicate, setRoutineToDuplicate] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [query, setQuery] = useState('');

  const [sharingRoutineId, setSharingRoutineId] = useState(null);
  const sharingRoutine = useMemo(() => {
    if (!sharingRoutineId || !Array.isArray(routines)) return null;
    return routines.find(r => r.id === sharingRoutineId);
  }, [routines, sharingRoutineId]);

  const [selectedFolder, setSelectedFolder] = useState(() => {
    return localStorage.getItem('routinesSelectedFolder') || 'all';
  });

  const [shareData, setShareData] = useState(null);

  const [activeTab, setActiveTab] = useState(() => {
    const forcedTab = localStorage.getItem('routinesForceTab');
    if (forcedTab) {
      localStorage.removeItem('routinesForceTab');
      return forcedTab;
    }
    return localStorage.getItem('routinesActiveTab') || 'myRoutines';
  });

  const { exclusions } = useWeeklyVolumeExclusions();
  const [volumeFilterRoutine, setVolumeFilterRoutine] = useState(null);

  const isAnyWorkoutActive = activeWorkout !== null && activeWorkout !== undefined;

  const isCssBackground = (value) => {
    return value && (value.startsWith('linear-gradient') || value.startsWith('var(--'));
  };

  const getDisplayImageUrl = (path) => {
    if (!path || isCssBackground(path)) return null;
    if (path.startsWith('blob:')) return path;

    let cleanPath = path.replace(/http:\/\/localhost:\d+/g, '');
    if (cleanPath.startsWith('http')) return cleanPath;

    const API_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || '';
    let base = API_URL.endsWith('/') ? API_URL.slice(0, -1) : API_URL;

    if (base.endsWith('/api')) {
      base = base.slice(0, -4);
    }

    if (cleanPath.startsWith('/uploads') || cleanPath.startsWith('/images')) {
      return `${base}${cleanPath}`;
    }
    return cleanPath;
  };

  useEffect(() => {
    fetchTodaysCompletedRoutines();
  }, [fetchTodaysCompletedRoutines]);

  const handledNavActionRef = useRef(null);
  useEffect(() => {
    if (!navParams) return;
    const actionKey = navParams.actionTs || `${!!navParams.openImport}-${!!navParams.openCreate}`;
    if (handledNavActionRef.current === actionKey) return;
    if (navParams.openImport) {
      handledNavActionRef.current = actionKey;
      setActiveTab('myRoutines');
      setShowDataTransferModal(true);
    } else if (navParams.openCreate) {
      handledNavActionRef.current = actionKey;
      setActiveTab('myRoutines');
      setEditingRoutine({
        name: '',
        description: '',
        exercises: [],
        folder: selectedFolder !== 'all' && selectedFolder !== 'uncategorized' ? selectedFolder : ''
      });
    }
  }, [navParams, selectedFolder]);

  useEffect(() => {
    const timer = setTimeout(() => {
      preloadRoutineAIGenerator().catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem('routinesActiveTab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem('routinesSelectedFolder', selectedFolder);
  }, [selectedFolder]);

  useEffect(() => {
    if (editingRoutine) {
      localStorage.setItem(LS_KEY_EDITING, JSON.stringify(editingRoutine));
    } else {
      localStorage.removeItem(LS_KEY_EDITING);
    }
  }, [editingRoutine]);

  useLayoutEffect(() => {
    if (!editingRoutine) return;
    const scrollContainer = mainContentRef?.current;
    if (!scrollContainer) return;

    scrollContainer.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    scrollContainer.scrollTop = 0;
  }, [editingRoutine, mainContentRef]);

  const lastUsedMap = useMemo(() => {
    const map = new Map();
    (workoutLog || []).forEach((log) => {
      if (log && log.routine_id) {
        const d = new Date(log.workout_date);
        const prev = map.get(log.routine_id);
        if (!prev || d > prev) map.set(log.routine_id, d);
      }
    });
    return map;
  }, [workoutLog]);

  const uniqueFolders = useMemo(() => {
    if (!routines || !Array.isArray(routines)) return [];
    const folders = routines
      .map(r => r?.folder)
      .filter(f => f && f.trim() !== '');
    return [...new Set(folders)].sort();
  }, [routines]);

  useEffect(() => {
    if (selectedFolder !== 'all' && selectedFolder !== 'uncategorized') {
      if (routines?.length > 0 && !uniqueFolders.includes(selectedFolder)) {
        setSelectedFolder('all');
      }
    }
  }, [uniqueFolders, selectedFolder, routines]);

  const groupExercises = (exercises) => {
    if (!exercises || exercises.length === 0) return [];
    const groups = [];
    let currentGroup = [];

    const sortedExercises = [...exercises]
      .filter((ex) => ex)
      .sort((a, b) => (a.exercise_order ?? 0) - (b.exercise_order ?? 0));

    for (const ex of sortedExercises) {
      if (currentGroup.length === 0) {
        currentGroup.push(ex);
        continue;
      }

      if (
        ex.superset_group_id !== null &&
        currentGroup[0].superset_group_id !== null &&
        ex.superset_group_id === currentGroup[0].superset_group_id
      ) {
        currentGroup.push(ex);
      } else {
        groups.push(currentGroup);
        currentGroup = [ex];
      }
    }
    if (currentGroup.length > 0) {
      groups.push(currentGroup);
    }
    return groups;
  }

  const handleSave = async () => {
    setIsLoading(true);
    try {
      setEditingRoutine(null);
      await fetchInitialData();
    } catch (error) {
      addToast(error.message || 'Ocurrió un error al refrescar las rutinas.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditClick = (routine) => {
    if (isAnyWorkoutActive && activeWorkout.routineId === routine.id) {
      addToast('No puedes editar la rutina que está en curso. Finaliza o descarta el entrenamiento primero.', 'warning');
    } else {
      const exercises = routine.exercises || routine.RoutineExercises || [];
      const normalizedRoutine = {
        ...routine,
        exercises: exercises.map(ex => ({ ...ex }))
      };
      setEditingRoutine(normalizedRoutine);
    }
  };

  const handleShareClick = (routine) => {
    if (!workoutLog) return;
    const now = Date.now();

    const routineLogs = (workoutLog || [])
      .filter(log => String(log?.routine_id) === String(routine.id))
      .sort((a, b) => new Date(b.workout_date) - new Date(a.workout_date));

    // 1. Buscar primero entrenamiento realizado hoy (o concluido hoy tras medianoche 0:00 / últimas 24h)
    let selectedLog = routineLogs.find(log => {
      if (!log?.workout_date) return false;
      if (isWorkoutDoneToday(log)) return true;
      const start = new Date(log.workout_date);
      const end = new Date(start.getTime() + (log.duration_seconds || 0) * 1000);
      return (now - end.getTime() < 24 * 60 * 60 * 1000 && now >= start.getTime());
    });

    // 2. Si no se entrenó hoy, tomar la sesión más reciente registrada de esta rutina
    if (!selectedLog && routineLogs.length > 0) {
      selectedLog = routineLogs[0];
    }

    if (selectedLog) {
      const rawDetails = selectedLog.details || selectedLog.WorkoutLogDetails || [];
      const normalizedDetails = rawDetails.map((ex) => {
        let rawSets = ex.setsDone || ex.sets_done || ex.sets || ex.Sets || ex.WorkoutLogSets || [];

        if (typeof rawSets === 'string') {
          try { rawSets = JSON.parse(rawSets); }
          catch { rawSets = []; }
        }

        if (!Array.isArray(rawSets)) rawSets = [];

        const normalizedSets = rawSets.map(s => ({
          weight_kg: parseFloat(s.weight_kg || s.weight || 0),
          reps: parseFloat(s.reps || 0),
          is_dropset: !!(s.is_dropset || s.isDropset),
          is_warmup: !!(s.is_warmup || s.isWarmup),
          set_number: parseInt(s.set_number || s.setNumber || 0)
        }));

        const exName = ex.exercise_name || ex.exerciseName || ex.name || "Ejercicio";
        return { exerciseName: exName, setsDone: normalizedSets };
      });

      setShareData({
        routineName: routine.name || selectedLog.routine_name || 'Mi Rutina',
        duration_seconds: selectedLog.duration_seconds || 0,
        calories_burned: selectedLog.calories_burned || 0,
        details: normalizedDetails,
        notes: selectedLog.notes,
        workout_date: selectedLog.workout_date,
        newPRs: selectedLog.newPRs || selectedLog.PersonalRecords || []
      });
    } else {
      addToast("Esta rutina aún no tiene entrenamientos registrados para compartir.", "info");
    }
  };

  const handleDeleteClick = (id) => {
    setRoutineToDelete(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    setIsLoading(true);
    try {
      const result = await deleteRoutine(routineToDelete);
      if (result.success) {
        addToast(result.message, 'success');
        setShowDeleteModal(false);
        setRoutineToDelete(null);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      addToast(error.message || 'Error al eliminar la rutina.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const confirmDeleteAll = async () => {
    setIsLoading(true);
    try {
      await api('/routines/all', { method: 'DELETE' });
      addToast('Todas las rutinas han sido eliminadas.', 'success');
      setShowDeleteAllModal(false);
      await fetchInitialData(); 
    } catch (error) {
      addToast(error.message || 'Error al eliminar las rutinas.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const duplicateRoutine = async (routine) => {
    setIsLoading(true);
    try {
      const copy = {
        name: `${routine.name} (Copia)`,
        description: routine.description,
        folder: routine.folder,
        image_url: routine.image_url || routine.imageUrl,
        imageUrl: routine.imageUrl || routine.image_url,
        exercises: (routine.RoutineExercises || routine.exercises || []).map(
          ({ ...ex }) => ({
            ...ex,
            exercise_order: ex.exercise_order !== undefined ? ex.exercise_order : 0,
          })
        ),
      };

      const result = await createRoutine(copy);
      if (result.success) {
        addToast('Rutina duplicada.', 'success');
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      addToast(error.message || 'No se pudo duplicar la rutina.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartWorkout = async (routine) => {
    const openWorkoutAtTop = () => {
      const scrollContainer = mainContentRef?.current;
      if (scrollContainer) {
        scrollContainer.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        scrollContainer.scrollTop = 0;
      }
      setView('workout');
    };

    if (activeWorkout && activeWorkout.routineId === routine.id) {
      openWorkoutAtTop();
      return;
    }

    // Si la rutina ya fue completada hoy, no permitir volver a entrenarla
    const isAlreadyCompletedToday = (completedRoutineIdsToday || []).some(id => String(id) === String(routine.id)) ||
      (workoutLog || []).some(log => String(log?.routine_id) === String(routine.id) && isWorkoutDoneToday(log));
    if (isAlreadyCompletedToday) {
      addToast('Esta rutina ya ha sido completada hoy.', 'info');
      return;
    }

    if (isAnyWorkoutActive && activeWorkout.routineId !== routine.id) {
      addToast('Ya tienes un entrenamiento en curso. Finalízalo o descártalo para empezar uno nuevo.', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      const result = await startWorkout(routine);
      if (result && result.success === false) {
        addToast(result.message, 'error');
        setIsLoading(false);
        return;
      }

      let attempts = 0;
      const maxAttempts = 10;
      const checkAndNavigate = () => {
        const currentActive = useAppStore.getState().activeWorkout;
        if (currentActive) {
          setIsLoading(false);
          openWorkoutAtTop();
        } else if (attempts < maxAttempts) {
          attempts++;
          setTimeout(checkAndNavigate, 50);
        } else {
          setIsLoading(false);
          console.warn("Timeout esperando activeWorkout, navegando de todas formas...");
          openWorkoutAtTop();
        }
      };

      checkAndNavigate();
    } catch (error) {
      console.error("Error al iniciar entrenamiento:", error);
      addToast("No se pudo iniciar el entrenamiento. Inténtalo de nuevo.", "error");
      setIsLoading(false);
    }
  };

  const filteredSorted = useMemo(() => {
    const q = query.trim().toLowerCase();

    let list = (routines || []).filter((r) => {
      if (!r) return false;
      const matchesQuery = !q ||
        r.name?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q);
      let matchesFolder = true;
      if (selectedFolder === 'uncategorized') {
        matchesFolder = !r.folder || r.folder.trim() === '';
      } else if (selectedFolder !== 'all') {
        matchesFolder = r.folder === selectedFolder;
      }
      return matchesQuery && matchesFolder;
    });

    list.sort((a, b) => {
      const da = a ? lastUsedMap.get(a.id)?.getTime() || 0 : 0;
      const db = b ? lastUsedMap.get(b.id)?.getTime() || 0 : 0;
      return db - da;
    });

    return list;
  }, [routines, query, lastUsedMap, selectedFolder]);

  if (editingRoutine) {
    return (
      <Suspense fallback={<div className="flex justify-center p-8"><Spinner /></div>}>
        <RoutineEditor
          key={editingRoutine.id || 'new'}
          routine={editingRoutine}
          onSave={handleSave}
          onCancel={() => setEditingRoutine(null)}
          initialFolder={selectedFolder !== 'all' && selectedFolder !== 'uncategorized' ? selectedFolder : null}
        />
      </Suspense>
    );
  }

  // --- Nueva función para obtener clases de Píldoras con margen seguro (mx-1.5 y my-2) ---
  const getTabClass = (tabId) => `mx-1.5 my-2 px-5 py-2.5 text-sm font-bold rounded-full transition-all duration-300 whitespace-nowrap outline-none flex items-center gap-2 ${
    activeTab === tabId
        ? 'bg-accent text-accent-contrast scale-105'
        : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 hover:text-text-primary'
  }`;

  const getFolderClass = (folderId) => `mx-1.5 my-2 px-5 py-2.5 text-sm font-bold rounded-[20px] transition-all duration-300 whitespace-nowrap flex items-center gap-2 outline-none flex-shrink-0 ${
    selectedFolder === folderId
        ? 'bg-accent text-accent-contrast scale-105'
        : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 hover:text-text-primary'
  }`;

  const RoutineActionButtons = ({ className = '', id }) => {
    const isMobile = id === 'routines-actions-mobile';

    if (isMobile) {
      return (
        <div className={`flex flex-col gap-2.5 w-full ${className}`} id={id}>
          {/* Fila principal: Crear Rutina (destacado sin partirse) + IA */}
          <div className="flex items-center gap-2.5 w-full">
            <button
              onClick={() => {
                setEditingRoutine({
                  name: '',
                  description: '',
                  exercises: [],
                  folder: selectedFolder !== 'all' && selectedFolder !== 'uncategorized' ? selectedFolder : ''
                });
              }}
              className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-accent text-accent-contrast font-extrabold text-sm shadow-lg shadow-accent/25 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Plus size={18} strokeWidth={2.5} />
              <span>Crear Rutina</span>
            </button>
            <button
              onClick={() => setShowAIGenerator(true)}
              onMouseEnter={() => preloadRoutineAIGenerator().catch(() => {})}
              onTouchStart={() => preloadRoutineAIGenerator().catch(() => {})}
              className="flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl font-extrabold text-sm bg-gradient-to-r from-accent via-purple-500 to-pink-500 text-white shadow-md active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              title="Generar rutina con IA"
            >
              <FaBrain size={16} />
              <span>IA</span>
            </button>
          </div>

          {/* Fila secundaria: Herramientas útiles (Importar CSV, Muro, Papelera) */}
          <div className="flex items-center gap-2 w-full">
            <button
              onClick={() => setShowDataTransferModal(true)}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border font-bold text-xs text-text-primary active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <FileSpreadsheet size={15} className="text-accent shrink-0" />
              <span>Importar CSV</span>
            </button>
            <button
              onClick={() => setShowPrivacyModal(true)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border font-bold text-xs text-text-primary active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Globe size={15} className="shrink-0" />
              <span>Muro</span>
            </button>
            {routines && routines.length > 0 && (
              <button
                onClick={() => setShowDeleteAllModal(true)}
                className="flex items-center justify-center p-2.5 rounded-xl bg-red-500/10 text-red-500 font-bold active:scale-[0.98] transition-all shrink-0"
                title="Borrar todas las rutinas"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      );
    }

    // Desktop
    return (
      <div className={`flex items-center gap-2.5 ${className}`} id={id}>
        {routines && routines.length > 0 && (
          <button
            onClick={() => setShowDeleteAllModal(true)}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-red-500/10 text-red-500 font-bold transition hover:scale-105 hover:bg-red-500/20"
            title="Borrar todas las rutinas"
          >
            <Trash2 size={18} />
          </button>
        )}
        <button
          onClick={() => setShowPrivacyModal(true)}
          className="flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-full bg-black/5 dark:bg-white/5 text-text-primary font-bold transition hover:scale-105 hover:bg-black/10 dark:hover:bg-white/10"
          title="Privacidad del Muro"
        >
          <Globe size={18} />
          <span>Muro</span>
        </button>
        <button
          onClick={() => setShowDataTransferModal(true)}
          className="flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-full bg-black/5 dark:bg-white/5 text-text-primary font-bold transition hover:scale-105 hover:bg-black/10 dark:hover:bg-white/10"
          title="Importar historial desde Hevy o Strong en CSV"
        >
          <FileSpreadsheet size={18} className="text-accent" />
          <span>Importar CSV</span>
        </button>
        <button
          onClick={() => setShowAIGenerator(true)}
          onMouseEnter={() => preloadRoutineAIGenerator().catch(() => {})}
          onTouchStart={() => preloadRoutineAIGenerator().catch(() => {})}
          className="flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-full font-bold transition hover:scale-105 bg-gradient-to-r from-accent via-purple-500 to-pink-500 text-white animate-gradient-x shadow-lg shadow-accent/20 border-none"
          title="Generar rutina con IA"
        >
          <FaBrain size={16} />
          <span>IA</span>
        </button>
        <button
          onClick={() => {
            setEditingRoutine({
              name: '',
              description: '',
              exercises: [],
              folder: selectedFolder !== 'all' && selectedFolder !== 'uncategorized' ? selectedFolder : ''
            });
          }}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-accent text-accent-contrast font-bold transition hover:scale-105 shadow-lg shadow-accent/30 whitespace-nowrap"
        >
          <Plus size={18} />
          <span>Crear Rutina</span>
        </button>
      </div>
    );
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 pt-4 pb-28 md:p-8 md:pb-8 animate-[fade-in_0.5s_ease_out]">
      <RoutineTourGuide />
      <Helmet>
        <title>
          {activeTab === 'myRoutines' ? 'Mis Rutinas' : 'Explorar Plantillas'} - Pro Fitness Glass
        </title>
        <meta
          name="description"
          content={
            activeTab === 'myRoutines'
              ? 'Crea, edita y gestiona tus rutinas de entrenamiento personalizadas.'
              : 'Descubre y copia rutinas de entrenamiento predefinidas.'
          }
        />
      </Helmet>

      <div className="hidden md:flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
        <div className="flex items-center gap-3.5">
          <h1 className="text-3xl md:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-text-primary to-text-secondary tracking-tight">
            Rutinas
          </h1>
        </div>
        {activeTab === 'myRoutines' && <RoutineActionButtons id="routines-actions-desktop" />}
      </div>

      <PromoBanner type="routines" onClick={() => setView('asesoria')} />

      {/* Tabs principales con márgenes de seguridad para las sombras */}
      <div id="routines-tabs" className="flex items-center mb-8 overflow-x-auto py-2 -mx-4 px-2.5 md:mx-0 md:px-0 scrollbar-hide">
        <button
          onClick={() => setActiveTab('myRoutines')}
          className={getTabClass('myRoutines')}
        >
          <FaDumbbell size={16} /> Mis Rutinas
        </button>
        
        {userProfile?.role === 'admin' && (
          <button
            onClick={() => setActiveTab('explore')}
            className={getTabClass('explore')}
          >
            <FaCompass size={16} /> Explorar
          </button>
        )}

        <button
            id="tutorial-routines-manual-exercises-tab"
            onClick={() => setActiveTab('manualExercises')}
            className={getTabClass('manualExercises')}
          >
            <FaListCheck size={16} /> Ejercicios Manuales
          </button>
        <button
          onClick={() => {
            localStorage.setItem('quickCardioOrigin', 'routines');
            setView('quickCardio');
          }}
          className={`mx-1.5 my-2 px-5 py-2.5 text-sm font-bold rounded-full transition-all duration-300 whitespace-nowrap outline-none flex items-center gap-2 bg-black/5 dark:bg-white/5 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 hover:text-text-primary`}
        >
          <FaHeartPulse size={16} /> Cardio Rápido
        </button>
      </div>

      {activeTab === 'myRoutines' && (
        < RoutineActionButtons id="routines-actions-mobile" className="flex md:hidden w-full mb-8" />
      )}

      {activeTab === 'myRoutines' && (
        <>
          {/* Tarjeta destacada de acceso directo a Tu Progreso */}
          <button
            type="button"
            onClick={() => setView('progress')}
            className="w-full flex items-center justify-between p-3.5 sm:p-4.5 rounded-[24px] sm:rounded-[28px] bg-gradient-to-r from-accent/15 via-accent/5 to-transparent hover:from-accent/20 hover:via-accent/10 hover:to-accent/5 ring-1 ring-black/5 dark:ring-white/10 border-none transition-all duration-300 group shadow-sm active:scale-[0.99] mb-6 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
              <div 
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-[16px] sm:rounded-[18px] bg-accent text-accent-contrast flex items-center justify-center shrink-0 shadow-md shadow-accent/25 group-hover:scale-105 transition-transform"
                style={{ color: "var(--btn-accent-text, #000)" }}
              >
                <TrendingUp size={22} strokeWidth={2.5} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <span className="font-black text-sm sm:text-base text-text-primary group-hover:text-accent transition-colors">
                    Ver Tu Progreso
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-accent/20 text-accent">
                    Gráficas & Récords
                  </span>
                </div>
                <p className="text-xs text-text-secondary font-medium leading-relaxed mt-0.5 line-clamp-2 sm:line-clamp-none">
                  Evolución de cargas, Récords Personales (PR), peso corporal y analítica
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-accent/15 group-hover:bg-accent text-accent group-hover:text-accent-contrast font-bold text-xs sm:text-sm shrink-0 ml-2.5 sm:ml-4 transition-all">
              <span className="hidden xs:inline sm:inline">Ver</span>
              <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
          <TrainerPlanBanner compact />
          <WeeklyMuscleVolumeCard routines={routines || []} goal={userProfile?.goal} />
          <div className="mb-8 flex flex-col gap-5">
            <div className="max-w-md relative" id="routines-search">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary z-10 pointer-events-none" size={18} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar rutinas..."
                className="glass w-full pl-11 pr-4 py-3.5 rounded-[20px] bg-black/10 dark:bg-black/30 border border-transparent focus:border-accent/30 focus:outline-none transition-all text-sm font-medium placeholder:text-text-muted text-text-primary"
              />
            </div>

            {/* Subpestañas (Carpetas) con márgenes de seguridad */}
            {routines && routines.length > 0 && (
              <div className="flex items-center overflow-x-auto py-2 scrollbar-hide -mx-4 px-2.5 md:mx-0 md:px-0">
                <button
                  onClick={() => setSelectedFolder('all')}
                  className={getFolderClass('all')}
                >
                  Todas
                </button>

                {uniqueFolders.map(folder => (
                  <button
                    key={folder}
                    onClick={() => setSelectedFolder(folder)}
                    className={getFolderClass(folder)}
                  >
                    {selectedFolder === folder ? <FolderOpen size={16} /> : <Folder size={16} />}
                    {folder}
                  </button>
                ))}

                <button
                  onClick={() => setSelectedFolder('uncategorized')}
                  className={getFolderClass('uncategorized')}
                >
                  Otros
                </button>
              </div>
            )}
          </div>

          {routines && routines.length > 0 && (!workoutLog || workoutLog.length === 0) && (
            <div className="mb-6">
              <NotificationOffer purpose="training" />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
            {filteredSorted && filteredSorted.length > 0 ? (
              filteredSorted.map((routine) => {
                if (!routine) return null;

                const isCompleted = (completedRoutineIdsToday || []).some(id => String(id) === String(routine.id)) ||
                  (workoutLog || []).some(log => String(log?.routine_id) === String(routine.id) && isWorkoutDoneToday(log));
                const isActive = activeWorkout && activeWorkout.routineId === routine.id;
                const isBlockedByOtherWorkout = isAnyWorkoutActive && !isActive;

                const exercisesToGroup = routine.RoutineExercises || routine.exercises || [];
                const exerciseGroups = groupExercises(exercisesToGroup);
                const lastUsed = lastUsedMap.get(routine.id);
                const totalExercises = exercisesToGroup.length;
                const imageSrc = routine.imageUrl || routine.image_url;
                
                // Calculamos el tiempo estimado
                const estimatedTime = calculateRoutineEstimatedTime(exercisesToGroup, userProfile?.goal);

                let visibilityIcon = <Lock size={12} />;
                let visibilityText = 'Privada';

                if (routine.visibility === 'public') {
                  visibilityIcon = <Globe size={12} />;
                  visibilityText = 'Pública';
                } else if (routine.visibility === 'friends') {
                  visibilityIcon = <Users size={12} />;
                  visibilityText = 'Amigos';
                }

                return (
                  <GlassCard 
                    key={routine.id} 
                    className={`glass p-0 overflow-hidden flex flex-col group relative rounded-[28px] hover:-translate-y-1 hover:shadow-xl transition-all duration-300 border-none ring-1 ring-black/5 dark:ring-white/10 ${isActive ? 'ring-2 ring-accent shadow-accent/20' : ''}`}
                  >
                    {imageSrc && (
                      <div className="h-32 sm:h-40 w-full relative shrink-0 overflow-hidden bg-black/5 dark:bg-white/5">
                        {isCssBackground(imageSrc) ? (
                          <div
                            className="w-full h-full transition-transform duration-500 group-hover:scale-105"
                            style={{ background: imageSrc }}
                          />
                        ) : (
                          <img
                            src={getDisplayImageUrl(imageSrc)}
                            alt={routine.name}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-bg-primary/90 to-transparent opacity-80" />
                        {routine.folder && (
                          <div className="absolute top-3 right-3 z-20">
                            <span className="px-3 py-1.5 rounded-[12px] bg-black/40 backdrop-blur-md text-xs font-bold text-white flex items-center gap-1.5 shadow-sm">
                              <Folder size={14} /> {routine.folder}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="p-5 sm:p-6 flex-1 flex flex-col">
                      <div className="flex flex-col gap-1 min-w-0 mb-4">
                        {!imageSrc && routine.folder && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-text-muted mb-1">
                            <Folder size={14} /> {routine.folder}
                          </span>
                        )}
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-xl md:text-2xl font-bold text-text-primary leading-tight break-words max-w-full">
                            {routine.name}
                          </h2>
                          {isActive && (
                            <span className="px-2.5 py-1 rounded-[10px] bg-accent/10 text-accent text-[10px] uppercase font-bold shrink-0">
                              Activo
                            </span>
                          )}
                          <span className="px-2.5 py-1 rounded-[10px] bg-black/5 dark:bg-white/5 text-text-secondary text-[10px] uppercase font-bold shrink-0 flex items-center gap-1">
                            {visibilityIcon} {visibilityText}
                          </span>
                        </div>
                      </div>

                      {routine.description && (
                        <p className="text-sm text-text-secondary line-clamp-2 mb-4 leading-relaxed">
                          {routine.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 mb-5 text-xs font-bold text-text-secondary">
                        {isCompleted && (
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-accent bg-accent/10 px-2.5 py-1 rounded-[8px]">
                              <CheckCircle size={14} /> Completada
                            </span>
                            <button
                              type="button"
                              onClick={() => handleShareClick(routine)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-gradient-to-r from-accent/20 to-purple-500/20 hover:from-accent/30 hover:to-purple-500/30 text-accent font-extrabold text-xs transition-all active:scale-95 shadow-sm"
                              title="Compartir entrenamiento en Stories de Instagram"
                            >
                              <Share2 size={13} />
                              <span>Stories</span>
                            </button>
                          </div>
                        )}
                        <span className="inline-flex items-center gap-1.5 bg-black/5 dark:bg-white/5 px-2 py-1 rounded-[8px]">
                          <Clock size={14} /> ~{estimatedTime} min
                        </span>
                        <span className="inline-flex items-center gap-1.5 bg-black/5 dark:bg-white/5 px-2 py-1 rounded-[8px]">
                          <Dumbbell size={14} /> {totalExercises} ejercicios
                        </span>
                        <span className="inline-flex items-center gap-1.5 bg-black/5 dark:bg-white/5 px-2 py-1 rounded-[8px]">
                          <CalendarClock size={14} /> {lastUsed ? new Date(lastUsed).toLocaleDateString('es-ES') : 'Sin uso'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mb-5">
                        {!routine.is_from_trainer && (
                          <button
                            onClick={() => setSharingRoutineId(routine.id)}
                            className="p-2.5 rounded-[14px] bg-black/5 dark:bg-white/5 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 hover:text-accent transition-colors"
                            title="Privacidad"
                          >
                            <Globe size={18} />
                          </button>
                          )}
                        {(isCompleted || lastUsed) && !routine.is_from_trainer && (
                            <button
                              onClick={() => handleShareClick(routine)}
                              className={`p-2.5 rounded-[14px] transition-all ${
                                isCompleted
                                  ? 'bg-accent/15 text-accent hover:bg-accent hover:text-accent-contrast shadow-sm shadow-accent/20'
                                  : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 hover:text-accent'
                              }`}
                              title={isCompleted ? "Compartir entrenamiento de hoy en Stories" : "Compartir última sesión en Stories"}
                            >
                              <Share2 size={18} />
                            </button>
                          )}
                        {!routine.is_from_trainer && (
                          <button
                            onClick={() => handleEditClick(routine)}
                            className="p-2.5 rounded-[14px] bg-black/5 dark:bg-white/5 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 hover:text-accent transition-colors"
                            title="Editar"
                          >
                            <Edit size={18} />
                          </button>
                          )}
                        <button
                          onClick={() => setRoutineToDuplicate(routine)}
                          className="p-2.5 rounded-[14px] bg-black/5 dark:bg-white/5 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 hover:text-accent transition-colors"
                          title="Duplicar"
                        >
                          <Copy size={18} />
                        </button>

                        {totalExercises > 0 && (() => {
                          const vStats = getRoutineInclusionStats(exclusions, routine);
                          const badgeColor = vStats.status === 'all'
                            ? 'text-accent bg-accent/10 hover:bg-accent/20'
                            : vStats.status === 'partial'
                              ? 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/20'
                              : 'text-text-muted bg-black/5 dark:bg-white/5 hover:text-text-primary';
                          return (
                            <button
                              type="button"
                              onClick={() => setVolumeFilterRoutine(routine)}
                              className={`px-3 py-2 rounded-[14px] text-xs font-extrabold flex items-center gap-1.5 transition-colors ${badgeColor}`}
                              title="Elegir qué ejercicios entran en las series semanales"
                            >
                              <Activity size={15} />
                              <span>
                                {vStats.status === 'all'
                                  ? `Series sem.: Todos (${vStats.total})`
                                  : vStats.status === 'none'
                                    ? 'Series sem.: Ninguno'
                                    : `Series sem.: ${vStats.included}/${vStats.total}`}
                              </span>
                            </button>
                          );
                        })()}

                        <div className="flex-1"></div>

                        {!routine.is_from_trainer && (
                          <button
                            onClick={() => handleDeleteClick(routine.id)}
                            className="p-2.5 rounded-[14px] bg-red-500 text-white hover:bg-red-600 shadow-sm shadow-red-500/20 transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 size={18} />
                          </button>
                          )}
                      </div>

                      {exerciseGroups.length > 0 && (() => {
                        const vStats = getRoutineInclusionStats(exclusions, routine);
                        return (
                          <div className="mb-5 bg-black/5 dark:bg-white/5 rounded-[20px] p-4">
                            <button
                              type="button"
                              onClick={() => setVolumeFilterRoutine(routine)}
                              className="mb-3 flex w-full items-center justify-between gap-2 border-b border-black/5 pb-2.5 text-left transition hover:opacity-85 dark:border-white/10"
                            >
                              <span className="flex items-center gap-1.5 text-[11px] font-bold text-text-secondary">
                                <Activity size={13} className={vStats.included > 0 ? 'text-accent' : 'text-text-muted'} />
                                <span>
                                  Recuento semanal:{' '}
                                  <strong className={vStats.included > 0 ? 'text-text-primary' : 'text-text-muted'}>
                                    {vStats.status === 'all'
                                      ? `Todos (${vStats.total}/${vStats.total})`
                                      : vStats.status === 'none'
                                        ? `Ninguno (0/${vStats.total})`
                                        : `${vStats.included} de ${vStats.total}`}
                                  </strong>
                                </span>
                              </span>
                              <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[10px] font-extrabold text-accent">
                                Elegir
                              </span>
                            </button>
                            <div className="flex flex-col gap-4">
                              {exerciseGroups.map((group, groupIndex) => (
                                <div key={groupIndex}>
                                  {group.length > 1 && (
                                    <div className="mb-2 inline-flex items-center gap-1.5 text-accent text-[10px] uppercase font-bold tracking-wider bg-accent/10 px-2 py-0.5 rounded-[8px]">
                                      <Link2 size={12} /> Superserie
                                    </div>
                                  )}
                                  <ul className={`flex flex-col gap-2.5 ${group.length > 1 ? 'pl-3 border-l-2 border-accent/30' : ''}`}>
                                    {group.map((ex, exIdx) => {
                                      const originalIdx = exercisesToGroup.indexOf(ex);
                                      const fallbackIndex = originalIdx >= 0 ? originalIdx : exIdx;
                                      const exKey = getExerciseVolumeKey(ex, fallbackIndex);
                                      const isIncluded = isExerciseIncludedInVolume(exclusions, routine, ex, fallbackIndex);
                                      return (
                                        <li
                                          key={ex.id || ex.tempId || exKey}
                                          className={`flex items-center justify-between text-sm transition-opacity ${
                                            isIncluded ? '' : 'opacity-45'
                                          }`}
                                        >
                                          <span className={`truncate font-semibold pr-3 ${isIncluded ? 'text-text-primary' : 'text-text-secondary line-through'}`}>
                                            {t(ex.name)}
                                          </span>
                                          <span className="text-text-secondary font-bold text-xs whitespace-nowrap bg-black/5 dark:bg-white/10 px-2 py-1 rounded-[8px]">
                                            {ex.sets}×{ex.reps}
                                          </span>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                      <div className="mt-auto pt-2">
                        <button
                          onClick={() => handleStartWorkout(routine)}
                          disabled={isActive || isLoading || isBlockedByOtherWorkout || isCompleted}
                          className={`w-full inline-flex items-center justify-center gap-2 py-4 rounded-[20px] font-bold text-sm sm:text-base transition-all
                          ${isActive || isBlockedByOtherWorkout
                              ? 'bg-black/5 dark:bg-white/5 text-text-muted cursor-not-allowed'
                              : isCompleted
                                ? 'bg-black/5 dark:bg-white/5 text-accent border border-accent/20 cursor-not-allowed opacity-90 select-none'
                                : 'bg-accent text-accent-contrast hover:scale-[1.02] active:scale-95 shadow-lg shadow-accent/20 cursor-pointer'
                            }
                        `}
                        >
                          {isLoading && !isActive && !isBlockedByOtherWorkout ? (
                            <Spinner size="small" />
                          ) : isActive ? (
                            <>
                              <Clock size={20} />
                              Continuar Entrenamiento
                            </>
                          ) : isBlockedByOtherWorkout ? (
                            <>
                              <Lock size={20} />
                              Entrenamiento en Curso
                            </>
                          ) : isCompleted ? (
                            <>
                              <CheckCircle size={20} className="text-accent" />
                              Completado hoy
                            </>
                          ) : (
                            <>
                              <Play size={20} fill="currentColor" />
                              Empezar Entrenamiento
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </GlassCard>
                );
              })
            ) : (
              <div className="lg:col-span-3 md:col-span-2">
                <GlassCard className="glass text-center p-10 sm:p-14 border-none ring-1 ring-black/5 dark:ring-white/10 rounded-[32px]">
                  <div className="w-20 h-20 mx-auto bg-black/5 dark:bg-white/5 rounded-[24px] flex items-center justify-center mb-6 text-text-muted">
                    <Folder size={32} />
                  </div>
                  <p className="text-text-secondary font-medium">
                    {routines && routines.length > 0
                      ? `No hay rutinas en la carpeta "${selectedFolder === 'uncategorized' ? 'Otros' : selectedFolder}".`
                      : 'Aún no tienes ninguna rutina.'
                    }
                  </p>
                  {(!routines || routines.length === 0) ? (
                    <>
                      <p className="text-text-secondary text-sm mt-2 max-w-md mx-auto">
                        Crea una desde cero, deja que la IA te monte una en segundos o importa tus entrenamientos de Hevy/Strong en CSV.
                      </p>
                      <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-3 w-full">
                        <button
                          type="button"
                          onClick={() => setEditingRoutine({ name: '', description: '', exercises: [], folder: '' })}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-accent text-accent-contrast font-extrabold text-sm shadow-lg shadow-accent/25 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
                        >
                          <Plus size={17} strokeWidth={2.5} />
                          <span>Crear Rutina</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAIGenerator(true)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-accent via-purple-500 to-pink-500 text-white font-extrabold text-sm shadow-md hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
                        >
                          <FaBrain size={15} />
                          <span>Generar con IA</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowDataTransferModal(true)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-primary font-bold text-sm transition-all cursor-pointer"
                        >
                          <FileSpreadsheet size={16} className="text-accent" />
                          <span>Importar CSV (Hevy / Strong)</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="text-text-primary font-bold mt-2">
                      ¡Haz clic en <span className="text-accent">“Crear Rutina”</span> para empezar!
                    </p>
                  )}
                </GlassCard>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'explore' && <TemplateRoutines setView={setView} />}

      {activeTab === 'manualExercises' && (
        <Suspense fallback={<div className="flex justify-center p-8"><Spinner /></div>}>
          <ManualExercisesManager />
        </Suspense>
      )}
      {volumeFilterRoutine && (
        <RoutineVolumeFilterModal
          routine={volumeFilterRoutine}
          onClose={() => setVolumeFilterRoutine(null)}
        />
      )}

      {showPrivacyModal && (
        <GlobalPrivacyModal onClose={() => setShowPrivacyModal(false)} />
      )}

      {sharingRoutine && (
        <ShareSettingsModal
          routine={sharingRoutine}
          onClose={() => setSharingRoutineId(null)}
          onUpdate={updateRoutine}
        />
      )}

      {showDeleteModal && (
        <ConfirmationModal
          isOpen={showDeleteModal}
          onCancel={() => setShowDeleteModal(false)}
          message="¿Estás seguro de que quieres borrar esta rutina?"
          onConfirm={confirmDelete}
          isLoading={isLoading}
          confirmText="Eliminar"
          isDestructive={true}
        />
      )}

      {showDeleteAllModal && (
        <ConfirmationModal
          isOpen={showDeleteAllModal}
          onCancel={() => setShowDeleteAllModal(false)}
          message="¿Estás COMPLETAMENTE SEGURO de que quieres borrar TODAS tus rutinas? Esta acción eliminará todo tu progreso asociado a ellas y es irreversible."
          onConfirm={confirmDeleteAll}
          isLoading={isLoading}
          confirmText="Borrar Todas"
          isDestructive={true}
        />
      )}

      {shareData && (
        <Suspense fallback={null}>
          <WorkoutSummaryModal
            workoutData={shareData}
            onClose={() => setShareData(null)}
            isShareMode={true}
          />
        </Suspense>
      )}

      {showAIGenerator && (
        <Suspense fallback={null}>
          <RoutineAIGeneratorModal
            isOpen={showAIGenerator}
            onClose={() => setShowAIGenerator(false)}
            onGenerate={(generatedRoutine) => setEditingRoutine(generatedRoutine)}
          />
        </Suspense>
      )}

      {showDataTransferModal && (
        <Suspense fallback={null}>
          <WorkoutDataTransferModal
            isOpen={showDataTransferModal}
            onClose={() => setShowDataTransferModal(false)}
          />
        </Suspense>
      )}

      {routineToDuplicate && (
        <ConfirmationModal
          title="Duplicar rutina"
          message={`¿Quieres copiar "${routineToDuplicate.name}" en Mis Rutinas?`}
          confirmText="Copiar rutina"
          cancelText="Cancelar"
          confirmVariant="accent"
          isLoading={isLoading}
          onConfirm={async () => {
            const target = routineToDuplicate;
            await duplicateRoutine(target);
            setRoutineToDuplicate(null);
          }}
          onCancel={() => !isLoading && setRoutineToDuplicate(null)}
        />
      )}

      {isLoading && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/60 backdrop-blur-sm">
          <Spinner />
        </div>
      )}
    </div>
  );
};

export default Routines;






