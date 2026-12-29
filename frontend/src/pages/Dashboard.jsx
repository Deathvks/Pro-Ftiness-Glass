/* frontend/src/pages/Dashboard.jsx */
import React, { useState, useMemo, useEffect, useRef, lazy, Suspense } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from 'react-i18next';
import {
  Dumbbell, Target, Clock, Flame, Plus, Play, Edit,
  Droplet, Beef, Zap, CheckCircle, XCircle,
  ArrowUp, ArrowDown, Minus, ChevronRight, Trophy as TrophyLucide, Check, Crown,
  LayoutGrid, IceCream, TriangleAlert, Info, Share2, Loader2, Lock, List, Copy, ListFilter,
  MapPin, Trash2, ShieldCheck, Sparkles, FileSpreadsheet
} from 'lucide-react';
const ConfirmationModal = lazy(() => import('../components/ConfirmationModal'));
import { FaChartBar, FaChartPie, FaTrophy, FaInstagram } from 'react-icons/fa';
import { 
  FaMeteor, 
  FaWeightScale, 
  FaHeartPulse, 
  FaUtensils, 
  FaDumbbell, 
  FaFireFlameCurved, 
  FaBullseye, 
  FaFire, 
  FaClock, 
  FaCircleCheck, 
  FaPlay, 
  FaListCheck 
} from 'react-icons/fa6'; 
import { FaBicycle, FaPersonRunning } from 'react-icons/fa6';

import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';

import GlassCard from '../components/GlassCard';
import TiltStatCard from '../components/TiltStatCard';
import { Button } from 'glisse';
import { LiquidGlassCloseButton } from '../components/LiquidGlassBackButton';
const BodyWeightModal = lazy(() => import('../components/BodyWeightModal'));
const SugarTargetModal = lazy(() => import('../components/SugarTargetModal'));
const GymLocationModal = lazy(() => import('../components/GymLocationModal'));
import { enrichGymWithMedia } from '../utils/gymMedia';
import { isSameDay } from '../utils/helpers';
import { getTrainingWeek, trainingDateFormatter } from '../utils/weeklyTraining';
import { isWorkoutDoneToday } from '../store/workoutSlice';
import useAppStore from '../store/useAppStore';
import { getFirstAvailableStoryTarget } from '../store/storySlice';
import { getLevelProgress } from '../store/gamificationSlice';
import CircularProgress from '../components/CircularProgress';
const CreatinaTracker = lazy(() => import('../components/CreatinaTracker'));
const WaterLogModal = lazy(() => import('../components/WaterLogModal'));
const XPGuideModal = lazy(() => import('../components/XPGuideModal'));
import XpBoostClockPill from '../components/XpBoostClockPill';
const TourGuide = lazy(() => import('../components/TourGuide'));
const ExerciseSearch = lazy(() => import('../components/RoutineEditor/ExerciseSearch'));
import LevelBadge from '../components/LevelBadge';
import * as nutritionService from '../services/nutritionService';
import * as userService from '../services/userService';
import { trackRetentionEvent } from '../services/notificationService';
import apiClient from '../services/apiClient';
import { useToast } from '../hooks/useToast';
import { useLocalNotifications } from '../hooks/useLocalNotifications';
import SEOHead from '../components/SEOHead';

const WeeklyRecapCard = lazy(() => import('../components/WeeklyRecapCard'));
const MonthlyRecapCard = lazy(() => import('../components/MonthlyRecapCard'));
import WrappedMonthPicker from '../components/WrappedMonthPicker';
const PRShareCard = lazy(() => import('../components/PRShareCard'));
import DashboardInsights from '../components/Dashboard/DashboardInsights';
import ActivationSection from '../components/Dashboard/ActivationSection';
import TrainerPlanBanner from '../components/TrainerPlanBanner';
const RewardsModal = lazy(() => import('../components/RewardsModal'));
import { useAppTheme } from '../hooks/useAppTheme';
import { FaGift, FaShareNodes, FaSun, FaUmbrellaBeach, FaBolt, FaChartLine } from 'react-icons/fa6';

let _lastCompletedRoutinesSyncAt = 0;
let _lastChallengesCache = { key: null, ts: 0, data: [] };

const computeTimeUntilSunday = () => {
  const now = new Date();
  const day = now.getDay();
  if (day === 0) return null;

  const target = new Date(now);
  target.setDate(now.getDate() + (7 - day));
  target.setHours(0, 0, 0, 0);

  const diff = target - now;
  if (diff <= 0) return null;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${days}d ${hours}h ${minutes}m`;
};

const _isIOS = () => {
  if (typeof navigator === 'undefined') return false;
  return [
    'iPad Simulator', 'iPhone Simulator', 'iPod Simulator', 'iPad', 'iPhone', 'iPod'
  ].includes(navigator.platform)
    || (navigator.userAgent.includes("Mac") && "ontouchend" in document);
};

const ScaleToFit = ({ children, width = 1080, height = 1920 }) => {
  const containerRef = useRef(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const handleResize = () => {
      if (!containerRef.current) return;
      const parent = containerRef.current.parentElement;
      if (parent) {
        const availableWidth = parent.clientWidth;
        const availableHeight = parent.clientHeight;

        const scaleX = availableWidth / width;
        const scaleY = availableHeight / height;
        const newScale = Math.min(scaleX, scaleY, 1);

        setScale(newScale);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    const t = setTimeout(handleResize, 50);

    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(t);
    };
  }, [width, height]);

  return (
    <div ref={containerRef} className="flex items-center justify-center w-full h-full overflow-hidden">
      <div
        style={{
          width: width,
          height: height,
          transform: `scale(${scale})`,
          transformOrigin: 'center center'
        }}
        className="shrink-0 shadow-2xl rounded-[3rem] overflow-hidden"
      >
        {children}
      </div>
    </div>
  );
};

const getWeightTrendData = (current, previous, goal) => {
  if (!previous && previous !== 0) return null;
  const diff = current - previous;
  const absDiff = Math.abs(diff);

  if (absDiff < 0.1) {
    return { icon: Minus, color: 'text-text-muted', bg: 'bg-black/5 dark:bg-white/5' };
  }

  const isGaining = diff > 0;
  let isPositiveContext = false;
  if (goal === 'gain') isPositiveContext = isGaining;
  else if (goal === 'lose') isPositiveContext = !isGaining;

  let color = 'text-text-secondary';
  let bg = 'bg-black/5 dark:bg-white/5';

  if (goal === 'gain' || goal === 'lose') {
    color = isPositiveContext ? 'text-green-500' : 'text-red-500';
    bg = isPositiveContext ? 'bg-green-500/10' : 'bg-red-500/10';
  }

  return { icon: isGaining ? ArrowUp : ArrowDown, color, bg };
};

const getStreakCountdown = (lastActivityDate, now = new Date()) => {
  if (!lastActivityDate) return null;

  const [year, month, day] = String(lastActivityDate).slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;

  // La racha permite descansar sábado y domingo. El plazo vence al terminar
  // el siguiente día laborable disponible tras el último entrenamiento.
  // Protege hasta 2 días laborables de descanso biológico (48-72h) más fines de semana.
  const targetDate = new Date(year, month - 1, day);
  let addedWeekdays = 0;
  while (addedWeekdays < 3) {
    targetDate.setDate(targetDate.getDate() + 1);
    const dow = targetDate.getDay();
    if (dow !== 0 && dow !== 6) {
      addedWeekdays++;
    }
  }

  const deadline = new Date(targetDate);
  deadline.setHours(23, 59, 59, 999);

  const remaining = deadline.getTime() - now.getTime();
  if (remaining <= 0) return { expired: true };

  const totalMinutes = Math.ceil(remaining / 60000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  return { expired: false, days, hours, minutes };
};

const DashboardSectionHeader = ({ icon: Icon, title }) => (
  <div className="flex items-center gap-2 px-1 mb-2.5">
    <Icon size={12} className="text-accent shrink-0" aria-hidden="true" />
    <span className="text-[11px] font-black uppercase tracking-[0.14em] text-text-secondary">
      {title}
    </span>
  </div>
);

const BentoStatCard = ({ title, value, unit, icon: Icon, onClick, subtext, iconColor = "text-accent", onInfoClick }) => (
  <TiltStatCard
    onClick={onClick}
    className="p-5 min-h-[160px]"
  >
    <div className="flex flex-col justify-between h-full">
      <div className="flex justify-between items-start pfg-stat-pop-lg">
        <div className={`pfg-stat-icon-3d p-3 rounded-[20px] transition-transform duration-300 group-hover:scale-110 ${iconColor} bg-black/5 dark:bg-white/5`}>
          <Icon size={24} />
        </div>
      </div>

      <div className="mt-4 space-y-1 pfg-stat-pop-md">
        <div className="flex items-center gap-1.5">
          <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest">{title}</p>
          {onInfoClick && (
            <button
              onClick={(e) => { e.stopPropagation(); onInfoClick(); }}
              className="text-text-muted hover:text-accent transition-colors"
            >
              <Info size={12} />
            </button>
          )}
        </div>
        <div className="flex items-baseline gap-1 pfg-stat-pop-lg">
          <span className="pfg-stat-value-3d text-3xl font-black text-text-primary tracking-tight">{value}</span>
          {unit && <span className="text-xs font-semibold text-text-muted">{unit}</span>}
        </div>
        {subtext && <p className="text-[10px] font-medium text-text-muted opacity-60">{subtext}</p>}
      </div>
    </div>
  </TiltStatCard>
);

const Dashboard = ({ setView }) => {
  const { addToast } = useToast();
  const { t } = useTranslation(['translation', 'exercise_names']);
  
  const { startThemeTest, isTestingTheme: _isTestingTheme, testTimeLeft: _testTimeLeft } = useAppTheme(); 

  const {
    routines, workoutLog, bodyWeightLog, userProfile, logBodyWeight,
    updateTodayBodyWeight, startWorkout, startSimpleWorkout, nutritionLog,
    waterLog, todaysCreatineLog, fetchDataForDate,
    completedRoutineIdsToday, activeWorkout, gamification, fetchTodaysCompletedRoutines, stopWorkout,
    checkStreak: _checkStreak, addXp: _addXp, addGamificationEvents, personalRecords,
    stories, myStories, socialFriends, openStory, tourCompleted
  } = useAppStore(useShallow(state => ({
    routines: state.routines,
    workoutLog: state.workoutLog,
    bodyWeightLog: state.bodyWeightLog,
    userProfile: state.userProfile,
    logBodyWeight: state.logBodyWeight,
    updateTodayBodyWeight: state.updateTodayBodyWeight,
    startWorkout: state.startWorkout,
    startSimpleWorkout: state.startSimpleWorkout,
    nutritionLog: state.nutritionLog,
    waterLog: state.waterLog,
    todaysCreatineLog: state.todaysCreatineLog,
    fetchDataForDate: state.fetchDataForDate,
    completedRoutineIdsToday: state.completedRoutineIdsToday,
    fetchTodaysCompletedRoutines: state.fetchTodaysCompletedRoutines,
    activeWorkout: state.activeWorkout,
    stopWorkout: state.stopWorkout,
    gamification: state.gamification,
    checkStreak: state.checkStreak,
    addXp: state.addXp,
    addGamificationEvents: state.addGamificationEvents,
    personalRecords: state.personalRecords || [],
    stories: state.stories || [],
    myStories: state.myStories || [],
    socialFriends: state.socialFriends || [],
    openStory: state.openStory,
    tourCompleted: state.tourCompleted
  })));

  const dashboardStoryTarget = useMemo(
    () => getFirstAvailableStoryTarget({ userProfile, stories, myStories, socialFriends }),
    [userProfile, stories, myStories, socialFriends]
  );

  const { cancelLoginReminder } = useLocalNotifications();

  useEffect(() => {
    const now = Date.now();
    if (fetchTodaysCompletedRoutines && now - _lastCompletedRoutinesSyncAt > 45000) {
      _lastCompletedRoutinesSyncAt = now;
      fetchTodaysCompletedRoutines();
    }
  }, [fetchTodaysCompletedRoutines]);

  const challengesCacheKey = `${userProfile?.id || ''}|${workoutLog?.length || 0}|${nutritionLog?.length || 0}`;
  const [microChallenges, setMicroChallenges] = useState(() =>
    _lastChallengesCache.key === challengesCacheKey ? _lastChallengesCache.data : []
  );

  useEffect(() => {
    if (!userProfile?.id) return undefined;
    const now = Date.now();
    if (_lastChallengesCache.key === challengesCacheKey && now - _lastChallengesCache.ts < 45000) {
      setMicroChallenges((prev) => (prev === _lastChallengesCache.data ? prev : _lastChallengesCache.data));
      return undefined;
    }
    let isMounted = true;
    const loadMicroChallenges = async () => {
      try {
        const data = await apiClient('/gamification/challenges');
        if (isMounted && Array.isArray(data)) {
          _lastChallengesCache = { key: challengesCacheKey, ts: Date.now(), data };
          setMicroChallenges(data);
        }
      } catch {
        // Silencioso en portada si aún no hay conexión o sesión lista
      }
    };
    loadMicroChallenges();
    return () => {
      isMounted = false;
    };
  }, [userProfile?.id, challengesCacheKey]);

  const activeMicroChallenge = useMemo(() => {
    const list = Array.isArray(microChallenges) ? microChallenges : [];
    const pending = list.filter((c) => c && !c.completed);
    if (pending.length === 0) return null;

    const priorityIds = [
      'train_2_workouts_week',
      'nutri_3_days_week',
      'daily_workout',
      'daily_5_meals',
      'daily_protein',
      'daily_calories',
      'train_3_workouts_week',
      'daily_water',
      'social_share_workout',
      'nutri_save_favorite'
    ];

    const scoreChallenge = (c) => {
      const hasProgress = (Number(c.progress) || 0) > 0 ? 0 : 100;
      const idx = priorityIds.indexOf(c.id);
      const priorityScore = idx === -1 ? 50 : idx;
      const typeScore = c.type === 'weekly' ? 0 : c.type === 'daily' ? 10 : 20;
      return hasProgress + priorityScore + typeScore;
    };

    return pending.toSorted((a, b) => scoreChallenge(a) - scoreChallenge(b))[0] || null;
  }, [microChallenges]);

  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showXPModal, setShowXPModal] = useState(false);
  const [showSugarModal, setShowSugarModal] = useState(false);
  const [showIosReloadModal, setShowIosReloadModal] = useState(false);
  const [modal, setModal] = useState({ type: null });
  const [showWeeklyRecap, setShowWeeklyRecap] = useState(false);
  const [showMonthlyRecap, setShowMonthlyRecap] = useState(false);
  const [monthlyRecapData, setMonthlyRecapData] = useState(null);
  const [monthlyRecapMonth, setMonthlyRecapMonth] = useState(null);
  const [isMonthlyLoading, setIsMonthlyLoading] = useState(false);
  const [showPRModal, setShowPRModal] = useState(false);
  const [showPRList, setShowPRList] = useState(false);
  const [showExerciseLibrary, setShowExerciseLibrary] = useState(false); // NUEVO
  const [streakCountdown, setStreakCountdown] = useState(() => getStreakCountdown(gamification?.lastActivityDate));
  const [selectedPR, setSelectedPR] = useState(null);
  const [isSharing, setIsSharing] = useState(false);
  const [showGymModal, setShowGymModal] = useState(false);
  const [showDiscardWorkoutModal, setShowDiscardWorkoutModal] = useState(false);
  const hydratedGymRawRef = useRef(null);
  const [currentGym, setCurrentGym] = useState(() => {
    try {
      const userKey = userProfile?.id ? `user_gym_${userProfile.id}` : 'user_gym';
      const saved = localStorage.getItem(userKey) || localStorage.getItem('user_gym');
      if (saved) {
        hydratedGymRawRef.current = saved;
        return enrichGymWithMedia(JSON.parse(saved));
      }
      const freshProfile = useAppStore.getState().userProfile;
      if (freshProfile?.gym_data) {
        const remoteGym = typeof freshProfile.gym_data === 'string' ? JSON.parse(freshProfile.gym_data) : freshProfile.gym_data;
        if (remoteGym) {
          hydratedGymRawRef.current = JSON.stringify(remoteGym);
          return enrichGymWithMedia(remoteGym);
        }
      }
      return null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const userKey = userProfile?.id ? `user_gym_${userProfile.id}` : 'user_gym';
    const loadGym = (e) => {
      if (e?.detail === null) {
        hydratedGymRawRef.current = null;
        setCurrentGym(null);
        return;
      }
      try {
        const saved = localStorage.getItem(userKey) || localStorage.getItem('user_gym');
        if (saved) {
          if (e == null && hydratedGymRawRef.current === saved) return;
          hydratedGymRawRef.current = saved;
          setCurrentGym(enrichGymWithMedia(JSON.parse(saved)));
          return;
        }
        const freshProfile = useAppStore.getState().userProfile;
        if (freshProfile?.gym_data) {
          const remoteGym = typeof freshProfile.gym_data === 'string' ? JSON.parse(freshProfile.gym_data) : freshProfile.gym_data;
          if (remoteGym) {
            const raw = JSON.stringify(remoteGym);
            if (e == null && hydratedGymRawRef.current === raw) return;
            hydratedGymRawRef.current = raw;
            setCurrentGym(enrichGymWithMedia(remoteGym));
            return;
          }
        }
        if (hydratedGymRawRef.current !== null) {
          hydratedGymRawRef.current = null;
          setCurrentGym(null);
        }
      } catch {
        setCurrentGym(null);
      }
    };
    loadGym();
    window.addEventListener('storage', loadGym);
    window.addEventListener('user-gym-updated', loadGym);
    return () => {
      window.removeEventListener('storage', loadGym);
      window.removeEventListener('user-gym-updated', loadGym);
    };
  }, [userProfile?.id]);

  const handleSaveGym = (gymData) => {
    const userKey = userProfile?.id ? `user_gym_${userProfile.id}` : 'user_gym';
    const enriched = enrichGymWithMedia(gymData);
    localStorage.setItem(userKey, JSON.stringify(enriched));
    localStorage.setItem('user_gym', JSON.stringify(enriched));
    setCurrentGym(enriched);
    if (typeof useAppStore.getState().setUserProfile === 'function') {
      const cur = useAppStore.getState().userProfile;
      if (cur) useAppStore.getState().setUserProfile({ ...cur, gym_data: enriched });
    }
    const viewed = useAppStore.getState().socialViewedProfile;
    if (viewed && String(viewed.id) === String(userProfile?.id)) {
      useAppStore.setState({ socialViewedProfile: { ...viewed, gym: enriched } });
    }
    window.dispatchEvent(new CustomEvent('user-gym-updated', { detail: enriched }));
    userService.updateUserProfile({ gym_data: enriched }).catch(err => {
      console.warn('Error al guardar gimnasio en backend:', err);
    });
  };

  const handleRemoveGym = () => {
    const userKey = userProfile?.id ? `user_gym_${userProfile.id}` : 'user_gym';
    localStorage.removeItem(userKey);
    localStorage.removeItem('user_gym');
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('user_gym_') || k === 'user_gym')) {
          localStorage.removeItem(k);
        }
      }
    } catch {}
    setCurrentGym(null);
    useAppStore.setState((s) => ({
      userProfile: s.userProfile ? { ...s.userProfile, gym_data: null } : null,
      socialViewedProfile: s.socialViewedProfile ? { ...s.socialViewedProfile, gym: null, gym_data: null } : null
    }));
    window.dispatchEvent(new CustomEvent('user-gym-updated', { detail: null }));
    userService.updateUserProfile({ gym_data: null }).catch(err => {
      console.warn('Error al eliminar gimnasio en backend:', err);
    });
  };

  const prCardRef = useRef(null);
  const weeklyRecapRef = useRef(null);
  const monthlyRecapRef = useRef(null);
  const streakCheckedRef = useRef(false);

  const [timeUntilSunday, setTimeUntilSunday] = useState(computeTimeUntilSunday);
  const lastActivityDateRef = useRef(gamification?.lastActivityDate);

  useEffect(() => {
    if (lastActivityDateRef.current !== gamification?.lastActivityDate) {
      lastActivityDateRef.current = gamification?.lastActivityDate;
      setStreakCountdown(getStreakCountdown(gamification?.lastActivityDate));
    }
    const interval = setInterval(() => {
      setStreakCountdown(getStreakCountdown(gamification?.lastActivityDate));
    }, 60000);
    return () => clearInterval(interval);
  }, [gamification?.lastActivityDate]);

  const showStreakTimeRemaining = (event) => {
    event.stopPropagation();

    if (weeklyConsistency.shieldActive) {
      addToast(
        `🛡️ Escudo activo (${weeklyConsistency.daysThisWeek}/${weeklyConsistency.targetDays} días). Puedes descansar el resto de la semana y conservar tu racha.`,
        'success'
      );
      return;
    }

    const remainingForShield = Math.max(0, weeklyConsistency.targetDays - weeklyConsistency.daysThisWeek);
    const time = streakCountdown && !streakCountdown.expired
      ? `${streakCountdown.days ? `${streakCountdown.days} d ` : ''}${streakCountdown.hours} h ${streakCountdown.minutes} min`
      : null;

    const streakHeader = `🔥 Meta Semanal: ${weeklyConsistency.daysThisWeek}/${weeklyConsistency.targetDays} días entrenados esta semana (te ${remainingForShield === 1 ? 'falta 1 día' : `faltan ${remainingForShield} días`} para activar el Escudo de Racha).`;

    const bufferMsg = time
      ? ` Plazo hasta próximo entreno: ${time}. Fines de semana y descansos biológicos protegidos.`
      : ' Al alcanzar tu meta se activa la protección hasta el final de la semana.';

    addToast(streakHeader + bufferMsg, 'info');
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeUntilSunday(computeTimeUntilSunday());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!streakCheckedRef.current) {
      streakCheckedRef.current = true;
      cancelLoginReminder();
    }
  }, [cancelLoginReminder]);

  const levelData = useMemo(() => {
    const level = gamification?.level || 1;
    const xp = gamification?.xp || 0;
    const streak = gamification?.streak || 0;
    const { currentXp, nextLevelXp, progressPercent } = getLevelProgress(xp, level);
    return { level, streak, percentage: progressPercent, progress: currentXp, needed: nextLevelXp };
  }, [gamification]);

  const sortedWeightLog = useMemo(() =>
    bodyWeightLog.toSorted((a, b) => new Date(b.log_date) - new Date(a.log_date)),
    [bodyWeightLog]
  );

  const todaysWeightLog = useMemo(() =>
    sortedWeightLog.find(log => isSameDay(log.log_date, new Date())),
    [sortedWeightLog]
  );

  const latestWeight = sortedWeightLog.length > 0 ? parseFloat(sortedWeightLog[0].weight_kg) : (userProfile?.weight || null);

  const weightTrend = useMemo(() => {
    if (sortedWeightLog.length < 2) return null;
    return getWeightTrendData(
      parseFloat(sortedWeightLog[0].weight_kg),
      parseFloat(sortedWeightLog[1].weight_kg),
      userProfile?.goal
    );
  }, [sortedWeightLog, userProfile?.goal]);

  const weekFormatter = useMemo(() => trainingDateFormatter(userProfile?.timezone), [userProfile?.timezone]);
  const todayKey = weekFormatter.format(new Date());
  const { days: weekDays, trainedDays, logs: weeklyLogs } = useMemo(
    () => getTrainingWeek(workoutLog, todayKey, weekFormatter),
    [workoutLog, todayKey, weekFormatter]
  );
  const { weeklySessions, weeklyTimeDisplay, weeklyCalories, weeklyRecapData } = useMemo(() => {
    const seconds = weeklyLogs.reduce((total, log) => total + (Number(log.duration_seconds) || 0), 0);
    const volume = weeklyLogs.reduce((total, log) => total + (Number(log.total_volume) || 0), 0);
    const calories = weeklyLogs.reduce((total, log) => total + (Number(log.calories_burned) || 0), 0);
    return {
      weeklySessions: weeklyLogs.length,
      weeklyCalories: calories,
      weeklyTimeDisplay: seconds < 3600 ? `${Math.round(seconds / 60)} min` : `${(seconds / 3600).toFixed(1)} h`,
      weeklyRecapData: { totalVolume: volume, totalWorkouts: weeklyLogs.length, totalDuration: seconds, totalCalories: calories }
    };
  }, [weeklyLogs]);

  const targetDays = userProfile?.weeklyTrainingTarget ?? 3;
  const weeklyConsistency = { targetDays, daysThisWeek: trainedDays.size, shieldActive: trainedDays.size >= targetDays };

  const hasWeeklyData = weeklySessions > 0;
  const isWeeklyRecapUnlocked = timeUntilSunday === null;
  const canOpenWeeklyRecap = hasWeeklyData && isWeeklyRecapUnlocked;

  const latestPRs = useMemo(() => {
    try {
      if (!Array.isArray(personalRecords) || personalRecords.length === 0) return [];

      const validRecords = personalRecords.filter(r => r && r.date);
      if (validRecords.length === 0) return [];

      const sorted = validRecords.toSorted((a, b) => new Date(b.date) - new Date(a.date));
      const firstDateStr = String(sorted[0]?.date || '');
      const latestDate = firstDateStr.includes('T') ? firstDateStr.split('T')[0] : firstDateStr;

      return sorted.filter(r => {
        const dStr = String(r?.date || '');
        return (dStr.includes('T') ? dStr.split('T')[0] : dStr) === latestDate;
      });
    } catch (e) {
      console.warn('[Dashboard] Error en latestPRs:', e);
      return [];
    }
  }, [personalRecords]);

  const prShareData = useMemo(() => {
    const targetPR = selectedPR || (latestPRs.length === 1 ? latestPRs[0] : null);
    if (!targetPR) return null;

    const previousRecord = personalRecords.find(r =>
      r.exercise_name === targetPR.exercise_name &&
      r.id !== targetPR.id &&
      new Date(r.date) < new Date(targetPR.date)
    );

    return {
      exerciseName: targetPR.exercise_name || targetPR.exerciseName,
      newWeight: targetPR.weight_kg || targetPR.weight,
      oldWeight: previousRecord ? (previousRecord.weight_kg || previousRecord.weight) : 0,
      date: targetPR.date
    };
  }, [selectedPR, latestPRs, personalRecords]);

  const handlePRCardClick = () => {
    if (latestPRs.length === 0) return;
    if (latestPRs.length === 1) {
      setSelectedPR(latestPRs[0]);
      setShowPRModal(true);
    } else {
      setShowPRList(true);
    }
  };

  const targets = useMemo(() => {
    const { gender, age, height, activity_level = 1.2, goal } = userProfile || {};

    // Si faltan datos esenciales, devolvemos metas vacías (0)
    if (!latestWeight || !height || !age || !gender || !goal) {
      return { calories: 0, protein: 0, water: 0, sugar: 0 };
    }

    let bmr = (10 * latestWeight) + (6.25 * height) - (5 * age) + (gender === 'male' ? 5 : -161);
    let cal = Math.round(bmr * activity_level);

    if (goal === 'lose') cal -= 500;
    if (goal === 'gain') cal += 500;

    const protMult = goal === 'gain' ? 2.0 : goal === 'lose' ? 1.8 : 1.6;

    return {
      calories: cal,
      protein: Math.round(latestWeight * protMult),
      water: Math.round(latestWeight * 35),
      sugar: Math.round((cal * 0.10) / 4)
    };
  }, [userProfile, latestWeight]);

  const nutritionTotals = useMemo(() => (nutritionLog || []).reduce((acc, log) => ({
    calories: acc.calories + (log.calories || 0),
    protein: acc.protein + (parseFloat(log.protein_g) || 0),
    sugar: acc.sugar + (parseFloat(log.sugars_g || log.sugar_g) || 0)
  }), { calories: 0, protein: 0, sugar: 0 }), [nutritionLog]);

  const isSugarExceeded = nutritionTotals.sugar >= targets.sugar && targets.sugar > 0;

  const handleSaveWater = async (quantity_ml) => {
    setModal({ type: 'submitting' });
    try {
      const res = await nutritionService.upsertWaterLog({ log_date: new Date().toISOString().split('T')[0], quantity_ml });
      if (res?.gamification?.length && addGamificationEvents) {
        addGamificationEvents(res.gamification);
      }
      addToast(t('Registro actualizado.', { defaultValue: 'Registro actualizado.' }), 'success');
      await fetchDataForDate(new Date().toISOString().split('T')[0]);
    } catch {
      addToast(t('Error al guardar.', { defaultValue: 'Error al guardar.' }), 'error');
    } finally {
      setModal({ type: null });
    }
  };

  const shareImage = async (ref, title) => {
    if (!ref.current || isSharing) return;
    setIsSharing(true);

    try {
      if (ref.current) {
        const innerImgs = ref.current.querySelectorAll('img');
        await Promise.all(
          Array.from(innerImgs).map(async (img) => {
            if (img.complete) return;
            try {
              if ('decode' in img) {
                await img.decode();
              }
            } catch (_) {}
          })
        );
      }

      const { toBlob } = await import('html-to-image');
      const blob = await toBlob(ref.current, {
        pixelRatio: 1,
        backgroundColor: '#000000',
        width: 1080,
        height: 1920,
        skipFonts: true,
        cacheBust: false
      });

      if (!blob) {
        setIsSharing(false);
        return;
      }

      if (Capacitor.isNativePlatform()) {
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
          try {
            const base64data = reader.result.split(',')[1];
            const fileName = `share-${Date.now()}.png`;

            const savedFile = await Filesystem.writeFile({
              path: fileName,
              data: base64data,
              directory: Directory.Cache
            });

            await Share.share({
              title: title || t('Mi Progreso', { defaultValue: 'Mi Progreso' }),
              url: savedFile.uri,
              dialogTitle: t('Compartir', { defaultValue: 'Compartir' })
            });

            addToast(t('¡Compartido con éxito!', { defaultValue: '¡Compartido con éxito!' }), 'success');
          } catch (err) {
            console.error('Error sharing native:', err);
            addToast(t('Error al compartir', { defaultValue: 'Error al compartir' }), 'error');
          } finally {
            setIsSharing(false);
          }
        };
      } else {
        const file = new File([blob], `share-${Date.now()}.png`, { type: 'image/png' });

        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: title || t('Mi Progreso', { defaultValue: 'Mi Progreso' })
            });
            addToast(t('¡Compartido con éxito!', { defaultValue: '¡Compartido con éxito!' }), 'success');
          } catch (error) {
            if (error.name !== 'AbortError') downloadFallback(blob);
          }
        } else {
          downloadFallback(blob);
        }
        setIsSharing(false);
      }
    } catch (error) {
      console.error('Error generating image:', error);
      addToast(t('Error al generar la imagen', { defaultValue: 'Error al generar la imagen' }), 'error');
      setIsSharing(false);
    }
  };

  const downloadFallback = (blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `share-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    addToast(t('Imagen descargada', { defaultValue: 'Imagen descargada' }), 'success');
  };

  const handleSharePR = () => shareImage(prCardRef, t('Nuevo Récord', { defaultValue: 'Nuevo Récord' }));
  const handleShareRecap = () => shareImage(weeklyRecapRef, t('Resumen Semanal', { defaultValue: 'Resumen Semanal' }));
  const handleShareMonthlyRecap = () => shareImage(monthlyRecapRef, t('Wrapped Mensual', { defaultValue: 'Wrapped Mensual' }));

  useEffect(() => {
    if (!showMonthlyRecap) return undefined;
    let active = true;
    setIsMonthlyLoading(true);
    const qs = monthlyRecapMonth ? `?month=${encodeURIComponent(monthlyRecapMonth)}` : '';
    apiClient(`/gamification/monthly-recap${qs}`)
      .then((res) => {
        if (active) setMonthlyRecapData(res);
      })
      .catch(() => {
        if (active) addToast(t('No se pudo cargar el resumen mensual.', { defaultValue: 'No se pudo cargar el resumen mensual.' }), 'error');
      })
      .finally(() => {
        if (active) setIsMonthlyLoading(false);
      });
    return () => { active = false; };
  }, [showMonthlyRecap, monthlyRecapMonth]);

  const isAdmin = userProfile?.role === 'admin';
  const referralCount = userProfile?.referralCount || 0;
  const maxReferrals = 3;
  const _displayReferralCount = isAdmin ? maxReferrals : referralCount;
  const _referralProgress = isAdmin ? 100 : Math.min((referralCount / maxReferrals) * 100, 100);
  const _isCampaignComplete = referralCount >= maxReferrals || isAdmin;
  const [showRewardsModal, setShowRewardsModal] = useState(false);
  const [hideThemeDiscovery, setHideThemeDiscovery] = useState(() => {
    try { return localStorage.getItem('pfg_hide_theme_discovery_v1') === 'true'; } catch { return false; }
  });
  const nextThemeTarget = referralCount < 3
    ? { label: 'Galaxia', req: 3, accent: '#a855f7' }
    : referralCount < 5
    ? { label: 'Desierto', req: 5, accent: '#f59e0b' }
    : referralCount < 7
    ? { label: 'Océano', req: 7, accent: '#0ea5e9' }
    : null;
  const christmasUnlockedDashboard = (() => {
    if (isAdmin || referralCount >= 1) return true;
    const raw = userProfile?.unlocked_badges;
    const arr = Array.isArray(raw) ? raw : [];
    const gamArr = gamification?.unlockedBadges || [];
    return arr.includes('theme_christmas_2026') || gamArr.includes('theme_christmas_2026');
  })();
  const isCapacitor = !!window.Capacitor?.isNativePlatform?.() || window.location.origin.includes('localhost') && !window.location.port;
  const baseUrl = isCapacitor ? (import.meta.env.VITE_WEB_URL || 'https://profitnessglass.es') : window.location.origin;
  const referralLink = `${baseUrl}/register?ref=${userProfile?.referral_code || ''}`;

  const handleCopyReferral = () => {
    navigator.clipboard.writeText(referralLink);
    addToast(t('¡Enlace copiado al portapapeles!', { defaultValue: '¡Enlace copiado al portapapeles!' }), 'success');
  };

  const _handleShareReferral = async () => {
    const shareData = {
      title: t('Únete a Pro Fitness Glass', { defaultValue: 'Únete a Pro Fitness Glass' }),
      text: t('¡Regístrate con mi enlace y transformemos nuestro cuerpo juntos!', { defaultValue: '¡Regístrate con mi enlace y transformemos nuestro cuerpo juntos!' }),
      url: referralLink,
    };

    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          ...shareData,
          dialogTitle: t('Compartir Invitación', { defaultValue: 'Compartir Invitación' })
        });
      } catch { /* ignore */ }
    } else if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch { /* ignore */ }
    } else {
      handleCopyReferral();
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 pt-4 pb-28 md:p-10 md:pb-8 animate-[fade-in_0.22s_ease-out]">
      <SEOHead
        title={t("Dashboard - Pro Fitness Glass", { defaultValue: "Dashboard - Pro Fitness Glass" })}
        description={t("Panel de control de usuario.", { defaultValue: "Panel de control de usuario." })}
        route="dashboard"
        noIndex={true}
      />

      {!tourCompleted && (
        <Suspense fallback={null}>
          <TourGuide />
        </Suspense>
      )}

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-8 items-start">
        <div className="space-y-2">
          <h1 className="hidden md:block text-3xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-text-primary to-text-secondary tracking-tight">
            {t('Dashboard', { defaultValue: 'Dashboard' })}
          </h1>
          <div className="flex items-center gap-2 text-lg text-text-secondary">
            <span>{t('Hola,', { defaultValue: 'Hola,' })}</span>
            <span className="text-accent font-bold px-1">
              {userProfile?.username || t('Atleta', { defaultValue: 'Atleta' })}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <p className="text-xs font-bold text-text-secondary uppercase tracking-widest drop-shadow-md">
              {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <span className="text-text-muted hidden sm:inline">•</span>
            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={() => setShowGymModal(true)}
              className={`app-lg-news-pill px-3 py-1 text-xs font-semibold gap-1.5 ${
                currentGym
                  ? 'ring-1 ring-accent/35'
                  : ''
              }`}
              title={currentGym ? `${currentGym.name}${currentGym.address ? ` - ${currentGym.address}` : ''}` : t('Localizar gimnasio', { defaultValue: 'Localizar gimnasio' })}
            >
              {currentGym?.logo || currentGym?.image ? (
                <span className="relative w-4 h-4 rounded-full overflow-hidden shrink-0 bg-black/5 flex items-center justify-center">
                  <img
                    src={currentGym.logo || currentGym.image}
                    alt=""
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextElementSibling) {
                        e.currentTarget.nextElementSibling.style.display = 'inline-flex';
                      }
                    }}
                  />
                  <span style={{ display: 'none' }} className="w-full h-full items-center justify-center">
                    <MapPin className="w-3 h-3 text-accent" />
                  </span>
                </span>
              ) : (
                <MapPin className="w-3.5 h-3.5 text-accent shrink-0" />
              )}
              <span className="truncate max-w-[190px] sm:max-w-[280px]">
                {currentGym?.name || t('Localizar gimnasio', { defaultValue: 'Localizar gimnasio' })}
              </span>
              {currentGym?.distanceFormatted && (
                <span className="text-[10px] text-accent font-bold bg-accent/15 px-1.5 py-0.5 rounded-full hidden xs:inline">
                  {currentGym.distanceFormatted}
                </span>
              )}
            </Button>
            {dashboardStoryTarget.userId != null && (
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() => openStory?.(dashboardStoryTarget.userId)}
                className={`app-lg-news-pill px-3 py-1 text-xs font-bold gap-1.5 ${
                  dashboardStoryTarget.hasUnseen
                    ? 'ring-1 ring-accent/55'
                    : ''
                }`}
                title={dashboardStoryTarget.hasUnseen ? 'Ver historias nuevas' : 'Ver historias activas'}
              >
                {dashboardStoryTarget.hasUnseen ? (
                  <Sparkles className="w-3.5 h-3.5 text-accent shrink-0 animate-pulse" />
                ) : (
                  <Play className="w-3 h-3 text-accent shrink-0" />
                )}
                <span>{dashboardStoryTarget.hasUnseen ? 'Ver historias' : 'Historias'}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none uppercase tracking-wider ${
                  dashboardStoryTarget.hasUnseen
                    ? 'bg-accent text-accent-contrast'
                    : 'bg-black/10 dark:bg-white/10 text-text-secondary'
                }`}>
                  {dashboardStoryTarget.hasUnseen
                    ? `${dashboardStoryTarget.unseenUsers || 1} ${(dashboardStoryTarget.unseenUsers || 1) === 1 ? 'nueva' : 'nuevas'}`
                    : (dashboardStoryTarget.totalUsers || 1)
                  }
                </span>
              </Button>
            )}
          </div>
        </div>

        <GlassCard
          id="tour-gamification"
          className="glass w-full lg:w-auto p-5 flex items-center gap-6 rounded-[28px] relative overflow-hidden group hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer"
          onClick={() => setShowXPModal(true)}
        >
          <div className="relative flex-shrink-0">
            <LevelBadge level={levelData.level} size="md" />
          </div>

          <div className="flex-1 min-w-0 flex flex-col justify-center gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-text-primary uppercase tracking-wider whitespace-nowrap">
                  {t('Nivel Actual', { defaultValue: 'Nivel Actual' })}
                </span>
                <button onClick={(e) => { e.stopPropagation(); setShowXPModal(true); }} className="text-text-muted hover:text-accent transition-colors">
                  <Info size={12} />
                </button>
              </div>
              <span className="text-[10px] font-bold text-accent bg-accent/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                {levelData.progress} / {levelData.needed} XP
              </span>
              <XpBoostClockPill xpBoost={gamification?.xpBoost} />
            </div>

            <div className="h-2.5 w-full sm:w-48 bg-black/10 dark:bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-accent rounded-full transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(var(--accent-rgb),0.5)]" style={{ width: `${levelData.percentage}%` }} />
            </div>
          </div>

          <div className="flex flex-col items-center justify-center pl-5 sm:pl-6 border-l border-glass-border flex-shrink-0">
            <div className="relative flex items-center justify-center mb-1">
              <div className={`transition-all duration-500 ${levelData.streak > 0 || weeklyConsistency.daysThisWeek > 0 ? 'text-accent drop-shadow-[0_0_10px_rgba(var(--accent-rgb),0.6)]' : 'text-text-muted opacity-30'}`}>
                <FaFireFlameCurved size={24} />
              </div>
              {weeklyConsistency.shieldActive && (
                <span
                  className="absolute -right-2 -bottom-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-sm"
                  title="Escudo de Racha Semanal Activo"
                >
                  <ShieldCheck size={11} strokeWidth={3} />
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-text-primary">
                {`${weeklyConsistency.daysThisWeek}/${weeklyConsistency.targetDays} ${t('SEM', { defaultValue: 'SEM' })}`}
              </span>
              <button
                type="button"
                aria-label={t('Información de la racha', { defaultValue: 'Información de la racha' })}
                onClick={showStreakTimeRemaining}
                className="text-text-muted hover:text-accent transition-colors"
              >
                <Info size={12} />
              </button>
            </div>
            <span className={`text-[9px] font-bold leading-none mt-0.5 ${weeklyConsistency.shieldActive ? 'text-emerald-500' : 'text-text-muted'}`}>
              {weeklyConsistency.shieldActive
                ? t('🛡️ Blindada', { defaultValue: '🛡️ Blindada' })
                : `${levelData.streak} ${levelData.streak === 1 ? t('día', { defaultValue: 'día' }) : t('días', { defaultValue: 'días' })}`}
            </span>
          </div>
        </GlassCard>
      </div>

            {/* BANNER DE ENTRENAMIENTO EN CURSO */}
      {activeWorkout && (
        <div className="mb-8">
          <GlassCard className="glass relative p-5 sm:p-6 rounded-[28px] overflow-hidden border-2 border-accent-border bg-accent-transparent shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-[20px] bg-accent text-accent-contrast flex items-center justify-center shrink-0 shadow-lg shadow-accent/30 animate-pulse">
                  <FaDumbbell size={22} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-accent bg-accent/15 px-2.5 py-0.5 rounded-full">
                      {t('Entrenamiento en curso', { defaultValue: 'Entrenamiento en curso' })}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-text-primary truncate mt-1">
                    {activeWorkout.routineName || activeWorkout.name || t('Entrenamiento Libre', { defaultValue: 'Entrenamiento Libre' })}
                  </h3>
                  <p className="text-xs text-text-secondary truncate mt-0.5">
                    {t('Tienes una sesión activa sin finalizar. Puedes continuarla o descartarla para empezar otra.', { defaultValue: 'Tienes una sesión activa sin finalizar. Puedes continuarla o descartarla para empezar otra.' })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
                <Button
                  type="button"
                  variant="filled"
                  size="md"
                  onClick={() => setView('workout')}
                  className="app-lg-accent-cta flex-1 sm:flex-none justify-center text-sm"
                >
                  <FaPlay size={14} />
                  <span>{t('Continuar entreno', { defaultValue: 'Continuar entreno' })}</span>
                </Button>
                <button
                  type="button"
                  onClick={() => setShowDiscardWorkoutModal(true)}
                  className="px-4 py-2.5 rounded-2xl bg-red-500/10 border border-rose-500/20 text-red-500 font-bold text-sm hover:bg-red-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  title={t('Descartar entrenamiento', { defaultValue: 'Descartar entrenamiento' })}
                >
                  <Trash2 size={16} />
                  <span className="hidden xs:inline">{t('Descartar', { defaultValue: 'Descartar' })}</span>
                </button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      <ActivationSection
        userProfile={userProfile}
        routines={routines}
        workoutLog={workoutLog}
        nutritionLog={nutritionLog}
        activeWorkout={activeWorkout}
        completedRoutineIdsToday={completedRoutineIdsToday}
        startWorkout={startWorkout}
        setView={setView}
      />

      {workoutLog && workoutLog.length > 0 && (
      <div className="mb-8">
      <DashboardSectionHeader icon={FaTrophy} title={t('Resúmenes y récords', { defaultValue: 'Resúmenes y récords' })} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <GlassCard
          onClick={() => canOpenWeeklyRecap && setShowWeeklyRecap(true)}
          className={`glass relative p-5 rounded-[28px] overflow-hidden isolate min-h-[112px] h-full flex items-center group transition-all duration-300 ${canOpenWeeklyRecap ? 'cursor-pointer hover:-translate-y-1 hover:shadow-xl' : 'cursor-default opacity-80'}`}
          style={{ WebkitMaskImage: '-webkit-radial-gradient(white, black)' }}
        >
          <div className="absolute inset-0 rounded-[28px] bg-gradient-to-br from-accent/20 to-blue-600/10 opacity-50 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

          <div className="relative z-10 flex items-center gap-4 w-full">
            <div className={`w-12 h-12 shrink-0 rounded-[20px] flex items-center justify-center text-white shadow-lg transition-transform duration-300 ${canOpenWeeklyRecap ? 'bg-gradient-to-tr from-accent to-blue-600 group-hover:scale-110' : 'bg-gray-500/50'}`}>
              {isWeeklyRecapUnlocked ? <FaChartPie size={20} /> : <Lock size={20} />}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-text-primary leading-tight mb-1">
                {t('Resumen Semanal', { defaultValue: 'Resumen Semanal' })}
              </h3>
              <p className="text-[10px] text-text-secondary leading-tight">
                {!isWeeklyRecapUnlocked
                  ? `${t('Disponible en', { defaultValue: 'Disponible en' })}: ${timeUntilSunday}`
                  : (!hasWeeklyData
                    ? t('Sin actividad reciente', { defaultValue: 'Sin actividad reciente' })
                    : t('Mira tus logros visuales', { defaultValue: 'Mira tus logros visuales' })
                  )
                }
              </p>
            </div>
          </div>
        </GlassCard>

        <GlassCard
          onClick={() => setShowMonthlyRecap(true)}
          className="glass relative p-5 rounded-[28px] overflow-hidden isolate min-h-[112px] h-full flex items-center group transition-all duration-300 cursor-pointer hover:-translate-y-1 hover:shadow-xl"
          style={{ WebkitMaskImage: '-webkit-radial-gradient(white, black)' }}
        >
          <div className="absolute inset-0 rounded-[28px] bg-gradient-to-br from-indigo-500/20 to-emerald-500/10 opacity-60 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

          <div className="relative z-10 flex items-center gap-4 w-full">
            <div className="w-12 h-12 shrink-0 rounded-[20px] flex items-center justify-center text-white shadow-lg bg-gradient-to-tr from-indigo-500 to-emerald-500 group-hover:scale-110 transition-transform duration-300">
              <FaChartBar size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-text-primary leading-tight mb-1">
                {t('Wrapped Mensual', { defaultValue: 'Wrapped Mensual' })}
              </h3>
              <p className="text-[10px] text-text-secondary leading-tight">
                {t('Tu mes en números compartible', { defaultValue: 'Tu mes en números compartible' })}
              </p>
            </div>
          </div>
        </GlassCard>

        <GlassCard
          onClick={handlePRCardClick}
          className={`glass relative p-5 rounded-[28px] overflow-hidden isolate min-h-[112px] h-full flex items-center group transition-all duration-300 sm:col-span-2 lg:col-span-1 ${latestPRs.length > 0 ? 'cursor-pointer hover:-translate-y-1 hover:shadow-xl' : 'opacity-80 cursor-default'}`}
          style={{ WebkitMaskImage: '-webkit-radial-gradient(white, black)' }}
        >
          <div className="absolute inset-0 rounded-[28px] bg-gradient-to-br from-accent/20 to-yellow-600/10 opacity-50 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

          <div className="relative z-10 flex items-center gap-4 w-full">
            <div className={`w-12 h-12 shrink-0 rounded-[20px] flex items-center justify-center text-white shadow-lg transition-transform duration-300 ${latestPRs.length > 0 ? 'bg-gradient-to-tr from-accent to-yellow-600 group-hover:scale-110' : 'bg-gray-500/50'}`}>
              <FaTrophy size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-text-primary leading-tight mb-1">
                {latestPRs.length > 1
                  ? t('¡{{count}} Nuevos Récords!', { count: latestPRs.length, defaultValue: `¡${latestPRs.length} Nuevos Récords!` })
                  : t('Último Récord', { defaultValue: 'Último Récord' })}
              </h3>
              <p className="text-[10px] text-text-secondary leading-tight">
                {latestPRs.length > 1
                  ? t('Pulsa para verlos todos', { defaultValue: 'Pulsa para verlos todos' })
                  : (latestPRs.length === 1
                    ? (latestPRs[0].exercise_name || latestPRs[0].exerciseName)
                    : t('Aún sin récords', { defaultValue: 'Aún sin récords' }))}
              </p>
            </div>
          </div>
        </GlassCard>
      </div>
      </div>
      )}


      <TrainerPlanBanner onOpenRoutines={() => setView('routines', { forceTab: 'myRoutines' })} />

      {(activeMicroChallenge || ((nextThemeTarget || !christmasUnlockedDashboard) && !hideThemeDiscovery)) && (
        <DashboardSectionHeader icon={FaBolt} title={t('Retos y novedades', { defaultValue: 'Retos y novedades' })} />
      )}

      {activeMicroChallenge && (
        <GlassCard className="glass p-4 sm:p-5 rounded-[26px] mb-6 border-none ring-1 ring-accent/25 bg-accent/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-2xl bg-accent/15 text-accent flex items-center justify-center shrink-0 mt-0.5">
                <TrophyLucide size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-accent/15 text-accent">
                    {activeMicroChallenge.type === 'weekly'
                      ? t('Reto Semanal', { defaultValue: 'Reto Semanal' })
                      : activeMicroChallenge.type === 'daily'
                      ? t('Micro-reto de hoy', { defaultValue: 'Micro-reto de hoy' })
                      : t('Reto Activo', { defaultValue: 'Reto Activo' })}
                  </span>
                  <span className="text-[11px] font-extrabold text-accent">
                    +{activeMicroChallenge.xp} XP
                  </span>
                  <span className="text-[11px] font-bold text-text-muted ml-auto sm:ml-0">
                    {activeMicroChallenge.progress}/{activeMicroChallenge.target}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-text-primary leading-snug">
                  {activeMicroChallenge.title}
                </h3>
                <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">
                  {activeMicroChallenge.desc}
                </p>
                <div className="mt-2.5 h-1.5 w-full bg-black/15 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.round(((Number(activeMicroChallenge.progress) || 0) / Math.max(1, Number(activeMicroChallenge.target) || 1)) * 100))}%`
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  const id = activeMicroChallenge.id || '';
                  void trackRetentionEvent({
                    channel: 'hook_micro_challenge',
                    action: 'clicked',
                    platform: Capacitor.isNativePlatform() ? 'capacitor' : 'web',
                    detail: id || activeMicroChallenge.title,
                  });
                  if (id.startsWith('nutri_') || ['daily_5_meals', 'daily_calories', 'daily_protein', 'daily_water'].includes(id)) {
                    setView('nutrition');
                  } else if (id.startsWith('social_')) {
                    setView('social');
                  } else {
                    setView('routines', { forceTab: 'myRoutines' });
                  }
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-accent text-accent-contrast font-extrabold text-xs hover:brightness-110 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <span>
                  {(() => {
                    const id = activeMicroChallenge.id || '';
                    if (id.startsWith('nutri_') || ['daily_5_meals', 'daily_calories', 'daily_protein', 'daily_water'].includes(id)) {
                      return t('Ir a nutrición', { defaultValue: 'Ir a nutrición' });
                    }
                    if (id.startsWith('social_')) {
                      return t('Ir al muro', { defaultValue: 'Ir al muro' });
                    }
                    return t('Ir a entrenar', { defaultValue: 'Ir a entrenar' });
                  })()}
                </span>
                <ChevronRight size={14} />
              </button>
              <button
                type="button"
                onClick={() => setView('challenges')}
                className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-text-primary font-bold text-xs transition-all flex items-center justify-center cursor-pointer"
              >
                {t('Ver retos', { defaultValue: 'Ver retos' })}
              </button>
            </div>
          </div>
        </GlassCard>
      )}

      {(nextThemeTarget || !christmasUnlockedDashboard) && !hideThemeDiscovery && (
        <GlassCard className="glass px-4 pt-3 pb-4 sm:px-5 sm:pt-3.5 sm:pb-5 rounded-[26px] mb-6 border-none ring-1 ring-black/10 dark:ring-white/15">
          <div className="flex flex-col gap-3">
            {/* Fila superior dedicada para la insignia XP y el botón X arriba del resto */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {!christmasUnlockedDashboard && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e11d48]/15 text-[#e11d48] dark:text-[#fda4af] text-[10px] font-black uppercase tracking-wider">
                    Edición Navidad 2026
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent/15 text-accent text-[10px] font-black uppercase tracking-wider">
                  <FaBolt size={9} /> +1.000 XP para ambos
                </span>
              </div>
              <LiquidGlassCloseButton
                size="sm"
                ariaLabel="Ocultar tarjeta de temas"
                title="Ocultar tarjeta de temas"
                className="-mr-1 -mt-0.5"
                onClick={() => {
                  setHideThemeDiscovery(true);
                  try { localStorage.setItem('pfg_hide_theme_discovery_v1', 'true'); } catch { /* ignore */ }
                }}
              />
            </div>

            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-accent/15 text-accent flex items-center justify-center shrink-0 mt-0.5">
                <FaGift size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm sm:text-base font-extrabold text-text-primary leading-snug">
                  {!christmasUnlockedDashboard ? 'Reclama el tema Navidad 2026 antes del 6 de enero' : 'Desbloquea temas compartiendo la app'}
                </p>
                <p className="text-xs text-text-secondary leading-relaxed mt-0.5">
                  {!christmasUnlockedDashboard
                    ? 'Desbloquéalo directamente antes del 6 de enero y quédatelo para siempre (después, invitando a 1 amigo).'
                    : nextThemeTarget
                      ? <>Llevas <strong>{referralCount}</strong> {referralCount === 1 ? 'amigo' : 'amigos'} · Te faltan <strong>{nextThemeTarget.req - referralCount}</strong> para <strong>{nextThemeTarget.label}</strong>.</>
                      : 'Todos los temas desbloqueados.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full lg:max-w-xl">
                <button
                  type="button"
                  onClick={() => setShowRewardsModal(true)}
                  className="relative h-14 sm:h-16 rounded-xl overflow-hidden ring-1 ring-[#e11d48]/40 text-left p-1.5 sm:p-2 flex items-end cursor-pointer"
                  style={{ background: 'radial-gradient(circle at 20% 25%, rgba(16,185,129,0.38), transparent 58%), radial-gradient(circle at 82% 30%, rgba(225,29,72,0.45), transparent 58%), linear-gradient(135deg, #06101a, #0b2434)' }}
                >
                  <span className="text-[10px] font-extrabold text-white flex items-center gap-1 truncate">
                    ❄ Navidad 2026
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRewardsModal(true)}
                  className="relative h-14 sm:h-16 rounded-xl overflow-hidden ring-1 ring-white/15 text-left p-1.5 sm:p-2 flex items-end cursor-pointer"
                  style={{ background: 'radial-gradient(circle at 25% 25%, rgba(168,85,247,0.5), transparent 60%), linear-gradient(135deg, #070314, #1d0b3b)' }}
                >
                  <span className="text-[10px] font-extrabold text-white flex items-center gap-1 truncate">
                    <FaMeteor size={9} className="text-[#c084fc] shrink-0" /> Galaxia · 3
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRewardsModal(true)}
                  className="relative h-14 sm:h-16 rounded-xl overflow-hidden ring-1 ring-white/15 text-left p-1.5 sm:p-2 flex items-end cursor-pointer bg-amber-900"
                >
                  <img src="/assets/themes/desert.jpg" alt="Desierto" className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <span className="relative z-10 text-[10px] font-extrabold text-white flex items-center gap-1 truncate">
                    <FaSun size={9} className="text-[#fcd34d] shrink-0" /> Desierto · 5
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRewardsModal(true)}
                  className="relative h-14 sm:h-16 rounded-xl overflow-hidden ring-1 ring-white/15 text-left p-1.5 sm:p-2 flex items-end cursor-pointer bg-sky-900"
                >
                  <img src="/assets/themes/ocean.webp" alt="Océano" className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <span className="relative z-10 text-[10px] font-extrabold text-white flex items-center gap-1 truncate">
                    <FaUmbrellaBeach size={9} className="text-[#7dd3fc] shrink-0" /> Océano · 7
                  </span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={_handleShareReferral}
                  className="px-4 py-2.5 rounded-xl bg-accent text-accent-contrast font-extrabold text-xs hover:brightness-110 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <FaShareNodes size={12} />
                  <span>Invitar (+1.000 XP)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRewardsModal(true)}
                  className="px-3.5 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-text-primary font-bold text-xs transition-all flex items-center justify-center cursor-pointer"
                >
                  Probar temas
                </button>
              </div>
            </div>
          </div>
        </GlassCard>
      )}

      <div className="mb-10">
        <DashboardSectionHeader icon={FaChartLine} title={t('Análisis y objetivos', { defaultValue: 'Análisis y objetivos' })} />
        <DashboardInsights setView={setView} />
      </div>

      <div id="tour-stats" className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-10">
        <TiltStatCard
          onClick={showStreakTimeRemaining}
          accentColor={weeklyConsistency.shieldActive ? '#10b981' : undefined}
          className="p-3 sm:p-5 min-h-[160px]"
        >
          <div className="flex min-w-0 flex-col h-full">
            <div className="flex items-center justify-between gap-1.5 pfg-stat-pop-lg">
              <div className={`pfg-stat-icon-3d p-2 sm:p-3 shrink-0 rounded-[16px] sm:rounded-[20px] transition-transform duration-300 group-hover:scale-110 ${weeklyConsistency.shieldActive ? 'text-emerald-500 bg-emerald-500/15' : 'text-accent bg-black/5 dark:bg-white/5'}`}>
                {weeklyConsistency.shieldActive ? <ShieldCheck className="size-4 sm:size-5" /> : <FaDumbbell className="size-4 sm:size-5" />}
              </div>
              <div className="flex min-w-0 flex-wrap items-baseline justify-end gap-x-1 text-right">
                <span className="pfg-stat-value-3d text-xl sm:text-3xl font-black text-text-primary tracking-tight whitespace-nowrap">
                  {weeklyConsistency.daysThisWeek}/{weeklyConsistency.targetDays}
                </span>
                <span className="text-xs font-bold text-text-muted">{t('días', { defaultValue: 'días' })}</span>
              </div>
            </div>
            <span className={`pfg-stat-pop-md self-start max-w-full mt-2 px-2 py-1 rounded-full text-[9px] sm:text-[10px] leading-tight font-black uppercase ${
              weeklyConsistency.shieldActive ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-accent/15 text-accent'
            }`}>
              {weeklyConsistency.shieldActive
                ? t('Escudo activo', { defaultValue: 'Escudo activo' })
                : t('Meta semanal', { defaultValue: 'Meta semanal' })}
            </span>

            <div className="mt-auto grid grid-cols-7 gap-0.5 sm:gap-1 pt-3 pfg-stat-pop-md">
              {weekDays.map((day, i) => {
                const dayLetters = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
                const isToday = day === todayKey;
                const hasWorkout = trainedDays.has(day);
                return (
                  <div key={day} className="flex min-w-0 flex-col items-center gap-1.5">
                    <span className={`text-[9px] font-bold ${isToday ? 'text-accent' : 'text-text-muted'}`}>{dayLetters[i]}</span>
                    <div className={`w-full max-w-5 aspect-square rounded-full flex items-center justify-center transition-all ${hasWorkout ? (weeklyConsistency.shieldActive ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/35' : 'bg-accent text-accent-contrast shadow-md shadow-accent/35') : 'border border-glass-border'}`}>
                      {hasWorkout && <Check className="size-2 sm:size-2.5" strokeWidth={4} aria-hidden="true" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </TiltStatCard>

        <BentoStatCard
          title={t('Meta Calórica', { defaultValue: 'Meta Calórica' })}
          value={targets.calories.toLocaleString()}
          unit="kcal"
          icon={FaBullseye}
          subtext={t('Objetivo diario', { defaultValue: 'Objetivo diario' })}
          onInfoClick={() => addToast(t('Tu meta ya incluye tus entrenamientos semanales. ¡No comas de más los días que entrenas!', { defaultValue: 'Tu meta ya incluye tus entrenamientos semanales. ¡No comas de más los días que entrenas!' }), 'info')}
        />
        <BentoStatCard
          title={t('Tiempo Activo', { defaultValue: 'Tiempo Activo' })}
          value={weeklyTimeDisplay}
          icon={FaClock}
          subtext={t('Total semanal', { defaultValue: 'Total semanal' })}
        />
        <BentoStatCard
          title={t('Quemadas', { defaultValue: 'Quemadas' })}
          value={weeklyCalories.toLocaleString()}
          unit="kcal"
          icon={FaFire}
          subtext={t('Total estimado', { defaultValue: 'Total estimado' })}
          onInfoClick={() => addToast(t('Calorías quemadas en entrenamientos. Es un logro visual, no debes sumarlas a tus comidas.', { defaultValue: 'Calorías quemadas en entrenamientos. Es un logro visual, no debes sumarlas a tus comidas.' }), 'info')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <section id="tour-nutrition">
            <TiltStatCard variant="wide" maxTilt={5.5} className="p-5 sm:p-8">
              <div className="flex items-center justify-between gap-2 mb-8 sm:mb-10 pfg-stat-pop-md">
                <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                  <div className="pfg-stat-icon-3d pfg-stat-pop-lg p-2 sm:p-3.5 rounded-[20px] text-accent transition-transform bg-black/5 dark:bg-white/5 shrink-0">
                    <FaUtensils className="w-5 h-5 sm:w-[24px] sm:h-[24px]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="pfg-stat-value-3d text-lg sm:text-2xl font-bold text-text-primary truncate">{t('Nutrición', { defaultValue: 'Nutrición' })}</h2>
                    <p className="text-[10px] sm:text-xs text-text-secondary font-medium mt-0.5 truncate">{t('Resumen del día', { defaultValue: 'Resumen del día' })}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  data-glisse-refraction="off"
                  onClick={() => setView('nutrition')}
                  className="app-lg-news-pill shrink-0 whitespace-nowrap !px-3.5 sm:!px-4 !py-2 text-[11px] sm:text-xs font-bold gap-1 sm:gap-1.5"
                >
                  <span>{t('Ver Diario', { defaultValue: 'Ver Diario' })}</span>
                  <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </Button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6 sm:gap-10 justify-items-center pfg-stat-pop-md">
                <div className="pfg-stat-pop-lg">
                  <button onClick={() => setView('nutrition')} className="group/item flex flex-col items-center gap-4 transition-transform hover:scale-105">
                    <CircularProgress value={nutritionTotals.calories} maxValue={targets.calories} label={t('Calorías', { defaultValue: 'Calorías' })} icon={Flame} color="#fbbf24" size={90} strokeWidth={8} />
                  </button>
                </div>
                <div className="pfg-stat-pop-lg">
                  <button onClick={() => setView('nutrition')} className="group/item flex flex-col items-center gap-4 transition-transform hover:scale-105">
                    <CircularProgress value={parseFloat(nutritionTotals.protein.toFixed(1))} maxValue={targets.protein} label={t('Proteína', { defaultValue: 'Proteína' })} icon={Beef} color="#fb7185" size={90} strokeWidth={8} />
                  </button>
                </div>

                <div className="pfg-stat-pop-lg">
                  <button onClick={() => isSugarExceeded ? setShowSugarModal(true) : setView('nutrition')} className="group/item flex flex-col items-center gap-4 transition-transform hover:scale-105 relative">
                    {isSugarExceeded && (
                      <div className="absolute -top-3 -right-2 z-20 animate-pulse drop-shadow-md">
                        <TriangleAlert size={24} strokeWidth={3} color="#ef4444" />
                      </div>
                    )}
                    <CircularProgress value={parseFloat(nutritionTotals.sugar.toFixed(1))} maxValue={targets.sugar} label={t('Azúcar', { defaultValue: 'Azúcar' })} icon={isSugarExceeded ? TriangleAlert : IceCream} color={isSugarExceeded ? "#ef4444" : "#f472b6"} displayText={`${Math.round(nutritionTotals.sugar)}/${targets.sugar}`} pulse={isSugarExceeded} size={90} strokeWidth={8} />
                  </button>
                </div>

                <div className="pfg-stat-pop-lg">
                  <button onClick={() => setModal({ type: 'water' })} className="group/item flex flex-col items-center gap-4 transition-transform hover:scale-105">
                    <CircularProgress value={waterLog?.quantity_ml || 0} maxValue={targets.water} label={t('Agua', { defaultValue: 'Agua' })} icon={Droplet} color="#38bdf8" size={90} strokeWidth={8} />
                  </button>
                </div>
                <div className="pfg-stat-pop-lg">
                  <button onClick={() => setModal({ type: 'creatine' })} className="group/item flex flex-col items-center gap-4 transition-transform hover:scale-105">
                    <CircularProgress value={todaysCreatineLog.length} maxValue={2} label={t('Creatina', { defaultValue: 'Creatina' })} icon={todaysCreatineLog.length > 0 ? CheckCircle : XCircle} color={todaysCreatineLog.length > 0 ? '#a78bfa' : 'var(--text-muted)'} displayText={todaysCreatineLog.length > 0 ? `${todaysCreatineLog.length}/2` : '0/2'} size={90} strokeWidth={8} />
                  </button>
                </div>
              </div>
            </TiltStatCard>
          </section>

          <section id="tour-quick-cardio">
            <div className="flex items-center gap-3 mb-6 px-1">
              <FaHeartPulse size={22} className="text-accent" />
              <h2 className="text-xl font-bold">{t('Cardio Rápido', { defaultValue: 'Cardio Rápido' })}</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              {[{ name: 'Cinta', key: 'Cinta', icon: FaPersonRunning }, { name: 'Bici', key: 'Bici', icon: FaBicycle }].map(item => (
                <GlassCard key={item.key} className="glass relative p-0 overflow-hidden rounded-[24px] group hover:-translate-y-1 hover:shadow-xl transition-all duration-300 h-36 cursor-pointer">
                  <button onClick={() => { startSimpleWorkout(`Cardio: ${item.name}`); setView('workout'); }} className="w-full h-full flex flex-col items-center justify-center gap-4 transition-all">
                    <div className="p-3.5 rounded-[20px] text-accent group-hover:scale-110 transition-all bg-black/5 dark:bg-white/5">
                      <item.icon size={30} />
                    </div>
                    <span className="text-sm font-bold text-text-secondary group-hover:text-text-primary transition-colors">{t(item.name, { defaultValue: item.name })}</span>
                  </button>
                </GlassCard>
              ))}
              <GlassCard className="glass relative p-0 overflow-hidden rounded-[24px] group hover:-translate-y-1 hover:shadow-xl transition-all duration-300 h-36 cursor-pointer">
                <button onClick={() => { localStorage.setItem('quickCardioOrigin', 'dashboard'); setView('quickCardio'); }} className="w-full h-full flex flex-col items-center justify-center gap-4 transition-all">
                  <div className="p-3.5 rounded-[20px] text-accent group-hover:scale-110 transition-transform bg-accent/10">
                    <LayoutGrid size={30} />
                  </div>
                  <span className="text-sm font-bold text-accent">{t('Explorar', { defaultValue: 'Explorar' })}</span>
                </button>
              </GlassCard>
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-8">
          <section id="tour-routines">
            <div className="flex items-center justify-between mb-6 px-1">
              <div className="flex items-center gap-3">
                <FaDumbbell size={22} className="text-accent" />
                <h2 className="text-xl font-bold">{t('Mis Rutinas', { defaultValue: 'Mis Rutinas' })}</h2>
              </div>
              <Button
                type="button"
                variant="glass"
                size="md"
                data-glisse-refraction="off"
                onClick={() => setView('routines', { forceTab: 'myRoutines' })}
                aria-label={t('Ver rutinas', { defaultValue: 'Ver rutinas' })}
                title={t('Ver rutinas', { defaultValue: 'Ver rutinas' })}
                icon={<ChevronRight size={20} strokeWidth={2.5} />}
                className="app-lg-back-btn shrink-0"
              />
            </div>

            <div className="flex flex-col gap-4">
              {routines.length > 0 ? routines.slice(0, 3).map(routine => {
                const isCompleted = (completedRoutineIdsToday || []).some(id => String(id) === String(routine.id)) ||
                  (workoutLog || []).some(log => String(log?.routine_id) === String(routine.id) && isWorkoutDoneToday(log));
                const isActive = activeWorkout && String(activeWorkout.routineId) === String(routine.id);

                return (
                  <GlassCard
                    key={routine.id}
                    onClick={async () => {
                      if (isActive) { setView('workout'); return; }
                      if (isCompleted) { setView('routines'); return; }
                      await startWorkout(routine);
                      setView('workout');
                    }}
                    className={`glass relative p-5 rounded-[28px] transition-all duration-300 ${isActive ? 'ring-2 ring-accent shadow-accent/20 cursor-pointer' : isCompleted ? 'opacity-80 ring-1 ring-accent/20 cursor-pointer' : 'cursor-pointer group hover:-translate-y-1 hover:shadow-xl'}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 overflow-hidden">
                        <div className={`w-12 h-12 rounded-[20px] flex items-center justify-center shrink-0 transition-colors ${isActive ? 'bg-accent/20' : isCompleted ? 'bg-accent/10 text-accent' : 'bg-black/5 dark:bg-white/5'}`}>
                          {isActive ? <FaClock size={22} className="text-accent" /> : (isCompleted ? <FaCircleCheck size={22} className="text-accent" /> : <FaPlay size={20} className={isActive ? 'text-white' : 'text-accent'} />)}
                        </div>
                        <div className="min-w-0">
                          <h3 className={`font-bold text-base truncate ${isActive ? 'text-accent' : 'text-text-primary'}`}>{routine.name}</h3>
                          <p className={`text-xs truncate font-medium mt-0.5 ${isActive ? 'text-accent/80' : isCompleted ? 'text-accent' : 'text-text-secondary'}`}>
                            {isActive ? t('En curso', { defaultValue: 'En curso' }) : (isCompleted ? t('Completada hoy', { defaultValue: 'Completada hoy' }) : t('Iniciar entrenamiento', { defaultValue: 'Iniciar entrenamiento' }))}
                          </p>
                        </div>
                      </div>
                      {!isActive && !isCompleted && <ChevronRight size={18} className="text-text-muted group-hover:text-accent transition-colors -mr-1" />}
                    </div>
                  </GlassCard>
                );
              }) : (
                <div className="glass p-6 sm:p-8 rounded-[28px] text-center flex flex-col items-center gap-3">
                  <p className="text-sm text-text-muted">{t('Sin rutinas creadas.', { defaultValue: 'Sin rutinas creadas.' })}</p>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 w-full">
                    <button onClick={() => setView('routines', { openCreate: true, actionTs: Date.now() })} className="w-full sm:w-auto text-xs font-bold text-accent bg-accent/10 px-4 py-2.5 rounded-[20px] hover:bg-accent/20 transition-colors cursor-pointer">{t('Crear primera rutina', { defaultValue: 'Crear primera rutina' })}</button>
                    <button onClick={() => setView('routines', { openImport: true, actionTs: Date.now() })} className="w-full sm:w-auto text-xs font-bold text-text-secondary bg-black/5 dark:bg-white/5 px-4 py-2.5 rounded-[20px] hover:text-text-primary transition-colors cursor-pointer">{t('Importar CSV', { defaultValue: 'Importar CSV' })}</button>
                  </div>
                </div>
              )}
            </div>

            {/* BOTON BIBLIOTECA EJERCICIOS */}
            <GlassCard
              onClick={() => setShowExerciseLibrary(true)}
              className="mt-4 w-full flex items-center justify-between p-5 rounded-[28px] transition-all duration-300 cursor-pointer group hover:-translate-y-1 hover:shadow-xl glass"
            >
              <div className="flex items-center gap-4 overflow-hidden">
                <div className="w-12 h-12 rounded-[20px] bg-black/5 dark:bg-white/5 flex items-center justify-center shrink-0 transition-colors">
                  <FaListCheck size={22} className="text-accent" />
                </div>
                <div className="text-left min-w-0">
                  <h3 className="font-bold text-base text-text-primary truncate">Biblioteca de Ejercicios</h3>
                  <p className="text-xs text-text-secondary font-medium mt-0.5 truncate">Explorar y filtrar todos los ejercicios</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-text-muted group-hover:text-accent transition-colors -mr-1" />
            </GlassCard>
          </section>

          <section id="tour-weight">
            <div className="flex items-center justify-between mb-6 px-1">
              <div className="flex items-center gap-3">
                <FaWeightScale size={22} className="text-accent" />
                <h2 className="text-xl font-bold">{t('Peso', { defaultValue: 'Peso' })}</h2>
              </div>
              <Button
                type="button"
                variant="glass"
                size="md"
                data-glisse-refraction="off"
                onClick={() => setShowWeightModal(true)}
                aria-label={todaysWeightLog ? t('Editar peso', { defaultValue: 'Editar peso' }) : t('Registrar peso', { defaultValue: 'Registrar peso' })}
                title={todaysWeightLog ? t('Editar peso', { defaultValue: 'Editar peso' }) : t('Registrar peso', { defaultValue: 'Registrar peso' })}
                icon={todaysWeightLog ? <Edit size={18} strokeWidth={2.3} /> : <Plus size={20} strokeWidth={2.5} />}
                className="app-lg-back-btn shrink-0"
              />
            </div>

            <GlassCard className="glass p-6 rounded-[32px] relative overflow-hidden group hover:-translate-y-1 hover:shadow-xl transition-all duration-300">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <p className="text-xs font-bold text-text-secondary uppercase tracking-widest mb-2">{t('Peso Actual', { defaultValue: 'Peso Actual' })}</p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-black text-text-primary tracking-tighter">{latestWeight ? latestWeight.toFixed(1) : '--'}</span>
                    <span className="text-xl font-bold text-text-muted">kg</span>
                  </div>
                </div>
                {weightTrend && (
                  <div className={`flex flex-col items-end px-3 py-2 rounded-2xl ${weightTrend.bg}`}>
                    <weightTrend.icon size={24} className={weightTrend.color} />
                  </div>
                )}
              </div>

              <div className="space-y-3 relative z-10">
                {sortedWeightLog.length > 0 ? (
                  sortedWeightLog.slice(0, 3).map((log, index) => {
                    const trend = getWeightTrendData(parseFloat(log.weight_kg), parseFloat(sortedWeightLog[index + 1]?.weight_kg), userProfile?.goal);
                    return (
                      <div key={log.id} className="flex items-center justify-between text-xs py-2 px-3 rounded-[20px] bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors">
                        <span className="text-text-secondary font-medium">{new Date(log.log_date).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-text-primary text-sm">{parseFloat(log.weight_kg).toFixed(1)}</span>
                          {trend && <trend.icon size={12} className={trend.color} />}
                        </div>
                      </div>
                    );
                  })
                ) : <div className="text-sm text-text-muted italic text-center py-4">{t('Sin historial.', { defaultValue: 'Sin historial.' })}</div>}
              </div>
            </GlassCard>
          </section>
        </div>
      </div>

      <Suspense fallback={null}>
      {showXPModal && <XPGuideModal targetDays={targetDays} onClose={() => setShowXPModal(false)} />}
      {showSugarModal && <SugarTargetModal isOpen={showSugarModal} onClose={() => setShowSugarModal(false)} currentSugar={nutritionTotals.sugar} maxSugar={targets.sugar} />}
      {showWeightModal && <BodyWeightModal onClose={() => setShowWeightModal(false)} onSave={todaysWeightLog ? updateTodayBodyWeight : logBodyWeight} existingLog={todaysWeightLog} />}
      {modal.type === 'water' && <WaterLogModal initialQuantity={waterLog?.quantity_ml || 0} onSave={handleSaveWater} onClose={() => setModal({ type: null })} isLoading={modal.type === 'submitting'} />}
      {modal.type === 'creatine' && <CreatinaTracker onClose={() => { setModal({ type: null }); fetchDataForDate(new Date().toISOString().split('T')[0]); }} selectedDate={new Date().toISOString().split('T')[0]} />}
      {showGymModal && (
        <GymLocationModal
          isOpen={showGymModal}
          onClose={() => setShowGymModal(false)}
          currentGym={currentGym}
          onSave={handleSaveGym}
          onRemove={handleRemoveGym}
        />
      )}

      <div style={{ position: 'fixed', left: '-20000px', top: '-20000px' }}>
        <div ref={weeklyRecapRef} style={{ width: '1080px', height: '1920px' }}>
          {showWeeklyRecap && <WeeklyRecapCard weeklyData={weeklyRecapData} userProfile={userProfile} />}
        </div>
        <div ref={monthlyRecapRef} style={{ width: '1080px', height: '1920px' }}>
          {showMonthlyRecap && monthlyRecapData && (
            <Suspense fallback={null}>
              <MonthlyRecapCard recap={monthlyRecapData} userProfile={userProfile} />
            </Suspense>
          )}
        </div>
        <div ref={prCardRef} style={{ width: '1080px', height: '1920px' }}>
          {showPRModal && prShareData && <PRShareCard prData={prShareData} userName={userProfile?.username} userImage={userProfile?.profile_image_url || userProfile?.avatar || userProfile?.profile_image || userProfile?.avatar_url} />}
        </div>
      </div>

      {showMonthlyRecap && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center px-4 animate-[fade-in_0.2s_ease-out]"
          style={{ paddingTop: 'var(--safe-top)', paddingBottom: 'var(--safe-bottom)' }}
          onClick={() => setShowMonthlyRecap(false)}
        >
          <div
            className="absolute z-[110]"
            style={{ top: 'max(1rem, var(--safe-top))', right: '1rem' }}
          >
            <LiquidGlassCloseButton
              onClick={() => setShowMonthlyRecap(false)}
              tone="dark"
              size="lg"
            />
          </div>
          <div className="relative w-full max-w-xl h-full py-6 flex flex-col items-center justify-between gap-3" onClick={(e) => e.stopPropagation()}>
            {Array.isArray(monthlyRecapData?.availableMonths) && monthlyRecapData.availableMonths.length > 1 && (
              <div className="px-10">
                <WrappedMonthPicker
                  months={monthlyRecapData.availableMonths}
                  activeKey={monthlyRecapMonth || monthlyRecapData?.monthKey}
                  onSelect={(key) => setMonthlyRecapMonth(key)}
                />
              </div>
            )}

            <div className="flex-1 w-full min-h-0 flex items-center justify-center pointer-events-none">
              {isMonthlyLoading && !monthlyRecapData ? (
                <Loader2 size={36} className="animate-spin text-white" />
              ) : monthlyRecapData ? (
                <ScaleToFit width={1080} height={1920}>
                  <div className="w-[1080px] h-[1920px] rounded-[3rem] overflow-hidden shadow-2xl border border-white/10 pointer-events-auto">
                    <Suspense fallback={null}>
                      <MonthlyRecapCard recap={monthlyRecapData} userProfile={userProfile} />
                    </Suspense>
                  </div>
                </ScaleToFit>
              ) : null}
            </div>

            <div className="shrink-0 mb-2">
              <button
                onClick={handleShareMonthlyRecap}
                disabled={isSharing || !monthlyRecapData || monthlyRecapData.totalWorkouts === 0}
                className="glass bg-white/10 text-white px-7 py-3.5 rounded-full flex items-center gap-3 shadow-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 cursor-pointer"
              >
                {isSharing ? <Loader2 size={20} className="animate-spin" /> : <Share2 size={20} />}
                <span className="font-black text-base tracking-tight">
                  {monthlyRecapData?.totalWorkouts === 0
                    ? t('Sin entrenos este mes', { defaultValue: 'Sin entrenos este mes' })
                    : t('Compartir Wrapped', { defaultValue: 'Compartir Wrapped' })}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showWeeklyRecap && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center px-4 animate-[fade-in_0.2s_ease-out]"
          style={{ paddingTop: 'var(--safe-top)', paddingBottom: 'var(--safe-bottom)' }}
          onClick={() => setShowWeeklyRecap(false)}
        >
          <div
            className="absolute z-[110]"
            style={{ top: 'max(1rem, var(--safe-top))', right: '1rem' }}
          >
            <LiquidGlassCloseButton
              onClick={() => setShowWeeklyRecap(false)}
              tone="dark"
              size="lg"
            />
          </div>
          <div className="relative w-full max-w-xl h-full py-8 flex flex-col items-center justify-between" onClick={(e) => e.stopPropagation()}>
            <div className="flex-1 w-full min-h-0 my-4 flex items-center justify-center pointer-events-none">
              <ScaleToFit width={1080} height={1920}>
                <div className="w-[1080px] h-[1920px] rounded-[3rem] overflow-hidden shadow-2xl border border-white/10 pointer-events-auto">
                  <WeeklyRecapCard weeklyData={weeklyRecapData} userProfile={userProfile} />
                </div>
              </ScaleToFit>
            </div>
            <div className="shrink-0 mb-4">
              <button onClick={handleShareRecap} disabled={isSharing} className="glass bg-white/10 text-white px-8 py-4 rounded-full flex items-center gap-3 shadow-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100">
                {isSharing ? <Loader2 size={24} className="animate-spin" /> : <Share2 size={24} />}
                <span className="font-black text-lg tracking-tight">{t('Compartir Resumen', { defaultValue: 'Compartir Resumen' })}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showPRList && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-[fade-in_0.2s_ease-out]" onClick={() => setShowPRList(false)}>
          <div className="bg-bg-primary ring-1 ring-black/5 dark:ring-white/10 w-full max-w-sm rounded-[32px] shadow-2xl overflow-hidden animate-[slide-up_0.3s_ease-out]" onClick={(e) => e.stopPropagation()}>
            <div className="p-6 sm:p-8 pb-5 border-b border-black/5 dark:border-white/10 flex justify-between items-center bg-black/5 dark:bg-white/5">
              <h3 className="font-extrabold text-text-primary text-xl tracking-tight">{t('Nuevos Récords', { defaultValue: 'Nuevos Récords' })} ({latestPRs.length})</h3>
              <LiquidGlassCloseButton onClick={() => setShowPRList(false)} />
            </div>
            <div className="p-4 sm:p-6 max-h-[60vh] overflow-y-auto custom-scrollbar space-y-2">
              {latestPRs.map(record => (
                <button key={record.id} onClick={() => { setSelectedPR(record); setShowPRList(false); setShowPRModal(true); }} className="w-full flex items-center justify-between p-4 bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 hover:bg-black/10 dark:hover:bg-white/10 rounded-[24px] transition-all active:scale-95 group shadow-sm">
                  <div className="flex flex-col items-start min-w-0 flex-1 pr-4">
                    <span className="font-extrabold text-text-primary text-sm sm:text-base text-left w-full break-words tracking-tight">{t(record.exercise_name || record.exerciseName, { ns: 'exercise_names', defaultValue: record.exercise_name || record.exerciseName })}</span>
                    <span className="text-[11px] sm:text-xs font-bold text-text-secondary uppercase tracking-wider mt-1">{new Date(record.date).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 bg-accent/10 px-4 py-2 rounded-[16px] ring-1 ring-accent/30 shadow-sm">
                    <span className="font-black text-accent text-sm sm:text-base">{record.weight_kg || record.weight} kg</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showPRModal && prShareData && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center px-4 animate-[fade-in_0.2s_ease-out]"
          style={{ paddingTop: 'var(--safe-top)', paddingBottom: 'var(--safe-bottom)' }}
          onClick={() => setShowPRModal(false)}
        >
          <div
            className="absolute z-[110]"
            style={{ top: 'max(1rem, var(--safe-top))', right: '1rem' }}
          >
            <LiquidGlassCloseButton
              onClick={() => setShowPRModal(false)}
              tone="dark"
              size="lg"
            />
          </div>
          <div className="relative w-full max-w-xl h-full py-8 flex flex-col items-center justify-between" onClick={(e) => e.stopPropagation()}>
            <div className="flex-1 w-full min-h-0 my-4 flex items-center justify-center pointer-events-none">
              <ScaleToFit width={1080} height={1920}>
                <div className="w-[1080px] h-[1920px] rounded-[3rem] overflow-hidden shadow-2xl border border-white/10 pointer-events-auto">
                  <PRShareCard prData={prShareData} userName={userProfile?.username} userImage={userProfile?.profile_image_url || userProfile?.avatar || userProfile?.profile_image || userProfile?.avatar_url} />
                </div>
              </ScaleToFit>
            </div>
            <div className="shrink-0 mb-4 flex items-center justify-center gap-2 sm:gap-3 px-2 w-full max-w-sm">
              {latestPRs.length > 1 && (
                <button onClick={() => { setShowPRModal(false); setShowPRList(true); }} className="glass bg-white/5 text-white px-4 md:px-6 py-3 md:py-4 rounded-full flex items-center gap-2 shadow-lg hover:scale-105 active:scale-95 transition-all border border-white/10">
                  <List size={20} className="shrink-0" />
                  <span className="font-bold text-xs sm:text-sm whitespace-nowrap">{t('Ver Lista', { defaultValue: 'Ver Lista' })}</span>
                </button>
              )}
              <button onClick={handleSharePR} disabled={isSharing} className="py-3 px-6 rounded-full bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888] text-white flex items-center gap-2 shadow-xl hover:scale-105 active:scale-95 transition-all disabled:opacity-50">
                {isSharing ? <Loader2 size={20} className="animate-spin shrink-0" /> : <FaInstagram size={20} className="shrink-0" />}
                <span className="font-black text-sm sm:text-base tracking-tight whitespace-nowrap">{t('Compartir en Stories', { defaultValue: 'Compartir en Stories' })}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL REINICIO IOS ANTES DE PROBAR */}
      {showIosReloadModal && (
        <div
          className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
          onClick={() => setShowIosReloadModal(false)}
        >
          <div
            className="bg-bg-primary ring-1 ring-glass-border px-6 pb-[calc(1.5rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] pt-3 sm:p-8 rounded-t-[32px] rounded-b-none sm:rounded-[32px] max-w-sm w-full shadow-2xl animate-[slide-up_0.28s_cubic-bezier(0.32,0.72,0,1)] sm:animate-[scale-in_0.2s_ease-out]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowIosReloadModal(false)}
              aria-label="Cerrar"
              className="w-full py-2 -mt-1 mb-3 flex justify-center sm:hidden cursor-pointer"
            >
              <span className="w-12 h-1.5 rounded-full bg-black/20 dark:bg-white/25 block" />
            </button>
            <div className="flex items-center gap-3 mb-4">
              <TriangleAlert className="text-accent" size={28} />
              <h3 className="text-xl font-black text-text-primary tracking-tight">
                {t('Reinicio necesario', { defaultValue: 'Reinicio necesario' })}
              </h3>
            </div>
            <p className="text-sm font-medium text-text-secondary mb-8">
              {t('En iOS es necesario recargar la página para aplicar los cambios y ver el tema correctamente.', { defaultValue: 'En iOS es necesario recargar la página para aplicar los cambios y ver el tema correctamente.' })}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowIosReloadModal(false)}
                className="flex-1 py-3.5 rounded-[20px] font-bold text-text-primary bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors border border-glass-border"
              >
                {t('Cancelar', { defaultValue: 'Cancelar' })}
              </button>
              <button
                onClick={() => {
                  setShowIosReloadModal(false);
                  startThemeTest('galaxy', 10, true);
                }}
                className="flex-1 py-3.5 rounded-[20px] font-bold text-accent-contrast bg-accent hover:bg-accent/90 transition-transform active:scale-95 shadow-lg shadow-accent/20"
              >
                {t('Recargar', { defaultValue: 'Recargar' })}
              </button>
            </div>
          </div>
        </div>
      )}

            {showDiscardWorkoutModal && (
        <ConfirmationModal
          message={t('¿Seguro que deseas descartar el entrenamiento en curso? Perderás el progreso de la sesión actual.', { defaultValue: '¿Seguro que deseas descartar el entrenamiento en curso? Perderás el progreso de la sesión actual.' })}
          confirmText={t('Descartar', { defaultValue: 'Descartar' })}
          onConfirm={() => {
            stopWorkout();
            setShowDiscardWorkoutModal(false);
            addToast(t('Entrenamiento descartado.', { defaultValue: 'Entrenamiento descartado.' }), 'info');
          }}
          onCancel={() => setShowDiscardWorkoutModal(false)}
        />
      )}

      {showExerciseLibrary && (
        <ExerciseSearch 
          isReadOnly={true} 
          onClose={() => setShowExerciseLibrary(false)} 
        />
      )}

      {showRewardsModal && (
        <RewardsModal
          isOpen={showRewardsModal}
          onClose={() => setShowRewardsModal(false)}
        />
      )}
      </Suspense>
    </div>
  );
};

export default Dashboard;
