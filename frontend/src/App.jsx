/* frontend/src/App.jsx */
import React, { useState, useMemo, useCallback, useEffect, Suspense, useRef } from 'react';
import { Helmet } from 'react-helmet-async';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { FaHouse, FaUsers, FaUtensils, FaDumbbell, FaCompass, FaPersonRunning, FaRoute, FaHeartPulse, FaChalkboardUser, FaComments, FaBookOpen, FaShieldHalved, FaBell, FaUserGear } from 'react-icons/fa6';
import { getHomeViewForMode, useAppMode } from './utils/appMode';
import { useTranslation } from 'react-i18next';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { NavigationBar } from '@capgo/capacitor-navigation-bar';
import { App as CapApp } from '@capacitor/app';
import { useLocation, useNavigate, Routes, Route, Navigate } from 'react-router-dom'; 
import useAppStore from './store/useAppStore';
import { useShallow } from 'zustand/react/shallow';

import { useAppNavigation } from './hooks/useAppNavigation';
import { useAppTheme } from './hooks/useAppTheme';
import { useWorkoutTimer } from './hooks/useWorkoutTimer';
import { useAppInitialization } from './hooks/useAppInitialization';
import { cancelLocalReminders, localReminderKey, useLocalNotifications } from './hooks/useLocalNotifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { trackRetentionEvent } from './services/notificationService';
import { getPushTarget } from './config/pushRoutes';
import { hasUnseenChristmasMission } from './utils/christmasTheme';
import { readSecurityBadgeState } from './utils/securityBadges';
import './utils/reportTelemetry';
import BiometricLockOverlay from './components/BiometricLockOverlay';
import PwaQuickLockOverlay from './components/PwaQuickLockOverlay';
import SudoModal from './components/SudoModal';

import InitialLoadingSkeleton from './components/InitialLoadingSkeleton';
import NewsLoadingSkeleton from './components/News/NewsLoadingSkeleton';
import LandingLoadingSkeleton from './components/LandingLoadingSkeleton';
import DomainMigrationModal from './components/DomainMigrationModal';
import VersionUpdater from './components/VersionUpdater';
import AndroidDownloadPrompt from './components/AndroidDownloadPrompt';
import IosPwaInstallModal from './components/IosPwaInstallModal';
import SEOHead from './components/SEOHead';
import NotFoundPage from './pages/NotFoundPage';
import { reloadAppWithoutStaleCache } from './utils/appRecovery';
import { lazyWithRetry } from './utils/lazyWithRetry';
import ViewErrorBoundary from './components/ViewErrorBoundary';
import { getExerciseList } from './services/exerciseService';

const TwoFactorPromoModal = lazyWithRetry(() => import('./components/TwoFactorPromoModal'), 'twoFactorPromo');
const StoryViewer = lazyWithRetry(() => import('./components/StoryViewer'), 'storyViewer');
const SecurityDashboard = lazyWithRetry(() => import('./pages/SecurityDashboard'), 'securityDashboard');
const PageTutorialPlayback = lazyWithRetry(() => import('./components/PageTutorialPlayback'), 'pageTutorial');
const OnboardingScreen = lazyWithRetry(() => import('./pages/OnboardingScreen'), 'onboardingScreen');
const LandingPage = lazyWithRetry(() => import('./pages/LandingPage'), 'landingPage');
const AuthScreens = lazyWithRetry(() => import('./components/AuthScreens'), 'authScreens');
const NewsListPage = lazyWithRetry(() => import('./pages/NewsListPage'), 'newsListPage');
const NewsDetailPage = lazyWithRetry(() => import('./pages/NewsDetailPage'), 'newsDetailPage');
const OneRMCalculatorPage = lazyWithRetry(() => import('./pages/OneRMCalculatorPage'), 'oneRMCalculatorPage');
const MacroCalculatorPage = lazyWithRetry(() => import('./pages/MacroCalculatorPage'), 'macroCalculatorPage');
const PublicExercisesPage = lazyWithRetry(() => import('./pages/PublicExercisesPage'), 'publicExercisesPage');
const PublicExerciseDetailPage = lazyWithRetry(() => import('./pages/PublicExerciseDetailPage'), 'publicExerciseDetailPage');
const PublicRoutineDetailPage = lazyWithRetry(() => import('./pages/PublicRoutineDetailPage'), 'publicRoutineDetailPage');
const AboutUsPage = lazyWithRetry(() => import('./pages/AboutUsPage'), 'aboutUsPage');
const TrainersPartnerPage = lazyWithRetry(() => import('./pages/TrainersPartnerPage'), 'trainersPartnerPage');
const NutritionPartnersPage = lazyWithRetry(() => import('./pages/NutritionPartnersPage'), 'nutritionPartnersPage');
const ApparelPartnersPage = lazyWithRetry(() => import('./pages/ApparelPartnersPage'), 'apparelPartnersPage');
const FAQPage = lazyWithRetry(() => import('./pages/FAQPage'), 'faqPage');
const MaintenanceInfoPage = lazyWithRetry(() => import('./pages/MaintenanceInfoPage'), 'maintenanceInfoPage');
const MainAppLayout = lazyWithRetry(() => import('./components/MainAppLayout'), 'mainAppLayout');
const RestTimerModal = lazyWithRetry(() => import('./components/RestTimerModal'), 'restTimerModal');
const DynamicIslandTimer = lazyWithRetry(() => import('./components/DynamicIslandTimer'), 'dynamicIslandTimer');
const APKUpdater = lazyWithRetry(() => import('./components/APKUpdater'), 'apkUpdater');
const PermissionModal = lazyWithRetry(() => import('./components/PermissionModal'), 'permissionModal');
const OfflineDownloadFloatingBar = lazyWithRetry(() => import('./components/OfflineDownloadFloatingBar'), 'offlineDownloadFloatingBar');

const VIEW_CHUNK_LOADERS = {
  landingPage: () => import('./pages/LandingPage'),
  dashboard: () => import('./pages/Dashboard'),
  progress: () => import('./pages/Progress'),
  routines: () => import('./pages/Routines'),
  workout: () => import('./pages/Workout'),
  nutrition: () => import('./pages/Nutrition'),
  settings: () => import('./pages/SettingsScreen'),
  physicalProfileEditor: () => import('./pages/PhysicalProfileEditor'),
  adminPanel: () => import('./pages/AdminPanel'),
  adminNotifications: () => import('./pages/AdminNotifications'),
  privacyPolicy: () => import('./pages/PrivacyPolicy'),
  terms: () => import('./pages/TermsPage'),
  legalNotice: () => import('./pages/LegalNoticePage'),
  profile: () => import('./pages/Profile'),
  twoFactorSetup: () => import('./pages/TwoFactorSetup'),
  notifications: () => import('./pages/NotificationsScreen'),
  social: () => import('./pages/Social'),
  publicProfile: () => import('./pages/PublicProfile'),
  quickCardio: () => import('./pages/QuickCardio'),
  'active-cardio': () => import('./pages/ActiveCardioSession'),
  cardioDashboard: () => import('./pages/CardioWorkspace'),
  cardioRoutes: () => import('./pages/CardioWorkspace'),
  trainerPanel: () => import('./components/TrainerPanel/TrainerPanel'),
  trainerClients: () => import('./components/TrainerPanel/TrainerPanel'),
  trainerChats: () => import('./components/TrainerPanel/TrainerPanel'),
  trainerRoutines: () => import('./components/TrainerPanel/TrainerPanel'),
  trainerExercises: () => import('./pages/AdminExercises'),
  hub: () => import('./pages/Hub'),
  resetPassword: () => import('./pages/ResetPasswordScreen'),
  securityAlert: () => import('./pages/SecurityAlertActionPage'),
  sharedRoutine: () => import('./pages/SharedRoutinePreview'),
  appearance: () => import('./pages/AppearanceScreen'),
  support: () => import('./pages/SupportScreen'),
  socialLinks: () => import('./pages/SocialLinksScreen'),
  challenges: () => import('./pages/ChallengesScreen'),
  asesoria: () => import('./pages/AsesoriaScreen'),
  noticias: () => import('./pages/NewsListPage'),
  noticiaDetalle: () => import('./pages/NewsDetailPage'),
  calculadora1rm: () => import('./pages/OneRMCalculatorPage'),
  calculadoraMacros: () => import('./pages/MacroCalculatorPage'),
  ejercicios: () => import('./pages/PublicExercisesPage'),
  ejercicioDetalle: () => import('./pages/PublicExerciseDetailPage'),
  rutinas: () => import('./pages/PublicRoutineDetailPage'),
  sobreNosotros: () => import('./pages/AboutUsPage'),
  entrenadores: () => import('./pages/TrainersPartnerPage'),
  tiendasNutricion: () => import('./pages/NutritionPartnersPage'),
  tiendasRopa: () => import('./pages/ApparelPartnersPage'),
  faq: () => import('./pages/FAQPage'),
  guias: () => import('./pages/GuidesPage'),
};

const preloadedViews = new Map();
export const preloadViewChunk = (viewId) => {
  if (!viewId) return Promise.resolve(false);
  if (preloadedViews.has(viewId)) return preloadedViews.get(viewId);
  const loader = VIEW_CHUNK_LOADERS[viewId];
  if (!loader) return Promise.resolve(false);

  const preloadPromise = Promise.resolve()
    .then(loader)
    .then(() => true)
    .catch(() => {
      preloadedViews.delete(viewId);
      return false;
    });
  preloadedViews.set(viewId, preloadPromise);

  if (viewId === 'noticias') {
    // Importar el servicio silenciosamente sin disparar peticiones de red prematuras
    import('./services/newsService').catch(() => {});
  }

  return preloadPromise;
};

// Disparo inmediato en tiempo de evaluación del módulo para evitar cascada React -> Router -> Suspense
if (typeof window !== 'undefined' && window.location) {
  const initialPath = window.location.pathname;
  if (initialPath === '/calculadora-1rm') preloadViewChunk('calculadora1rm');
  else if (initialPath === '/calculadora-calorias-macros') preloadViewChunk('calculadoraMacros');
  else if (initialPath === '/ejercicios') preloadViewChunk('ejercicios');
  else if (initialPath.startsWith('/ejercicios/')) preloadViewChunk('ejercicioDetalle');
  else if (initialPath === '/rutinas' || initialPath.startsWith('/rutinas/')) preloadViewChunk('rutinas');
  else if (initialPath === '/sobre-nosotros') preloadViewChunk('sobreNosotros');
  else if (initialPath === '/entrenadores') preloadViewChunk('entrenadores');
  else if (initialPath === '/tiendas-nutricion') preloadViewChunk('tiendasNutricion');
  else if (initialPath === '/tiendas-ropa') preloadViewChunk('tiendasRopa');
  else if (initialPath === '/faq') preloadViewChunk('faq');
  else if (initialPath === '/guias') preloadViewChunk('guias');
  else if (initialPath === '/noticias') preloadViewChunk('noticias');
  else if (initialPath.startsWith('/noticias/')) preloadViewChunk('noticiaDetalle');
  else if (initialPath === '/privacy' || initialPath === '/privacidad' || initialPath === '/politica-de-privacidad' || initialPath === '/politica-privacidad' || initialPath === '/eliminar-cuenta' || initialPath === '/delete-account' || initialPath === '/cookies' || initialPath === '/politica-cookies' || initialPath === '/politica-de-cookies') preloadViewChunk('privacyPolicy');
  else if (initialPath === '/terms' || initialPath === '/terminos' || initialPath === '/terminos-y-condiciones') preloadViewChunk('terms');
  else if (initialPath === '/aviso-legal' || initialPath === '/legal') preloadViewChunk('legalNotice');
  else if (initialPath === '/') {
    // Con sesión iniciada, `/` abre el Dashboard (o la última vista): empezar a descargarlo ya,
    // en paralelo al arranque, en lugar de gastar ancho de banda en la landing pública.
    let hasSession = false;
    try { hasSession = !!localStorage.getItem('pro_fitness_token'); } catch {}
    if (hasSession) {
      preloadViewChunk('dashboard');
      try {
        const lastView = localStorage.getItem('lastView');
        if (lastView && lastView !== 'dashboard' && VIEW_CHUNK_LOADERS[lastView]) preloadViewChunk(lastView);
      } catch {}
    } else {
      preloadViewChunk('landingPage');
    }
  }
  else if (initialPath === '/login' || initialPath === '/register' || initialPath === '/forgot-password' || initialPath === '/reset-password') {
    preloadViewChunk('privacyPolicy');
    preloadViewChunk('terms');
    preloadViewChunk('legalNotice');
  }
}

const Dashboard = lazyWithRetry(VIEW_CHUNK_LOADERS.dashboard, 'dashboard');
const Progress = lazyWithRetry(VIEW_CHUNK_LOADERS.progress, 'progress');
const Routines = lazyWithRetry(VIEW_CHUNK_LOADERS.routines, 'routines');
const Workout = lazyWithRetry(VIEW_CHUNK_LOADERS.workout, 'workout');
const Nutrition = lazyWithRetry(VIEW_CHUNK_LOADERS.nutrition, 'nutrition');
const SettingsScreen = lazyWithRetry(VIEW_CHUNK_LOADERS.settings, 'settings');
const PhysicalProfileEditor = lazyWithRetry(VIEW_CHUNK_LOADERS.physicalProfileEditor, 'physicalProfileEditor');
const AdminPanel = lazyWithRetry(VIEW_CHUNK_LOADERS.adminPanel, 'adminPanel');
const AdminNotifications = lazyWithRetry(VIEW_CHUNK_LOADERS.adminNotifications, 'adminNotifications');
const PrivacyPolicy = lazyWithRetry(VIEW_CHUNK_LOADERS.privacyPolicy, 'privacyPolicy');
const TermsPage = lazyWithRetry(VIEW_CHUNK_LOADERS.terms, 'terms');
const LegalNoticePage = lazyWithRetry(VIEW_CHUNK_LOADERS.legalNotice, 'legalNotice');
const Profile = lazyWithRetry(VIEW_CHUNK_LOADERS.profile, 'profile');
const TwoFactorSetup = lazyWithRetry(VIEW_CHUNK_LOADERS.twoFactorSetup, 'twoFactorSetup');
const NotificationsScreen = lazyWithRetry(VIEW_CHUNK_LOADERS.notifications, 'notifications');
const Social = lazyWithRetry(VIEW_CHUNK_LOADERS.social, 'social');
const PublicProfile = lazyWithRetry(VIEW_CHUNK_LOADERS.publicProfile, 'publicProfile');
const QuickCardio = lazyWithRetry(VIEW_CHUNK_LOADERS.quickCardio, 'quickCardio');
const ActiveCardioSession = lazyWithRetry(VIEW_CHUNK_LOADERS['active-cardio'], 'active-cardio');
const CardioWorkspace = lazyWithRetry(VIEW_CHUNK_LOADERS.cardioDashboard, 'cardioWorkspace');
const TrainerPanel = lazyWithRetry(VIEW_CHUNK_LOADERS.trainerPanel, 'trainerPanel');
const AdminExercisesPage = lazyWithRetry(VIEW_CHUNK_LOADERS.trainerExercises, 'adminExercises');
const Hub = lazyWithRetry(VIEW_CHUNK_LOADERS.hub, 'hub');
const ResetPasswordScreen = lazyWithRetry(VIEW_CHUNK_LOADERS.resetPassword, 'resetPassword');
const SecurityAlertActionPage = lazyWithRetry(VIEW_CHUNK_LOADERS.securityAlert, 'securityAlert');
const SharedRoutinePreview = lazyWithRetry(VIEW_CHUNK_LOADERS.sharedRoutine, 'sharedRoutine');
const AppearanceScreen = lazyWithRetry(VIEW_CHUNK_LOADERS.appearance, 'appearance');
const SupportScreen = lazyWithRetry(VIEW_CHUNK_LOADERS.support, 'support');
const SocialLinksScreen = lazyWithRetry(VIEW_CHUNK_LOADERS.socialLinks, 'socialLinks');
const ChallengesScreen = lazyWithRetry(VIEW_CHUNK_LOADERS.challenges, 'challenges');
const AsesoriaScreen = lazyWithRetry(VIEW_CHUNK_LOADERS.asesoria, 'asesoria');
const GuidesPage = lazyWithRetry(VIEW_CHUNK_LOADERS.guias, 'guias');

const CANONICAL_BASE_URL = 'https://profitnessglass.es';
const DEFAULT_OG_IMAGE = `${CANONICAL_BASE_URL}/og-preview.jpg`;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const BACKEND_BASE_URL = API_BASE_URL.endsWith('/api') ? API_BASE_URL.slice(0, -4) : API_BASE_URL;

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [viewingMyStory, setViewingMyStory] = useState(false);
  const [visitedHub, setVisitedHub] = useState(true);


  const {
    view,
    setView,
    navParams,
    mainContentRef,
    navigate: navigateInternal,
    goBack,
    handleBackFromPolicy,
    handleCancelProfile,
    handleShowPolicy
  } = useAppNavigation(navigate);

  const { theme, setTheme, accent, setAccent, resolvedTheme, themeColor, headerColor } = useAppTheme();
  
  const timer = useWorkoutTimer();
  const { t } = useTranslation('translation');

  const { 
    scheduleEngagementNotifications, 
    scheduleDailyReminders 
  } = useLocalNotifications();

  const {
    isInitialLoad,
    showGlobalPermissionModal,
    setShowGlobalPermissionModal,
    missingPermissionName,
    ...verificationProps
  } = useAppInitialization({ 
      setView, 
      view 
  });

  const {
    isAuthenticated,
    userProfile,
    isLoading,
    initialDataPending,
    handleLogout: performLogout,
    fetchInitialData,
    isResting,
    restTimerMode,
    myStories,
    unreadChats,
    sessionExpired,
    cookieConsent,
    showWelcomeModal,
    show2FAPromo,
    setShow2FAPromo,
    checkWelcomeModal,
    workoutLogCount,
    unlockedBadges,
    adminReportsCount,
    adminSecurityAlertCount,
    notifications,
  } = useAppStore(useShallow(state => ({
    isAuthenticated: state.isAuthenticated,
    userProfile: state.userProfile,
    isLoading: state.isLoading,
    initialDataPending: state.initialDataPending,
    handleLogout: state.handleLogout,
    fetchInitialData: state.fetchInitialData,
    isResting: state.isResting,
    restTimerMode: state.restTimerMode,
    myStories: state.myStories,
    unreadChats: state.unreadChats,
    sessionExpired: state.sessionExpired,
    cookieConsent: state.cookieConsent,
    showWelcomeModal: state.showWelcomeModal,
    show2FAPromo: state.show2FAPromo,
    setShow2FAPromo: state.setShow2FAPromo,
    checkWelcomeModal: state.checkWelcomeModal,
    workoutLogCount: Array.isArray(state.workoutLog) ? state.workoutLog.length : 0,
    unlockedBadges: state.gamification?.unlockedBadges || [],
    adminReportsCount: state.adminReportsCount || 0,
    adminSecurityAlertCount: state.adminSecurityAlertCount || 0,
    notifications: state.notifications || [],
  })));

  const { appMode } = useAppMode(userProfile);

  const computeHasSeenAllHubHighlights = useCallback(() => {
    if (!userProfile?.id) return true;
    const uid = userProfile.id;
    const hubSeen = localStorage.getItem(`visited_hub_${uid}`) === 'true';
    const tutorialsSeen = localStorage.getItem(`tutorials_opened_from_hub_${uid}`) === 'true';
    const challengesSeen = localStorage.getItem(`visited_challenges_v2_${uid}`) === 'true';
    const asesoriaSeen = ['trainer', 'admin'].includes(userProfile?.role) || localStorage.getItem(`visited_asesoria_${uid}`) === 'true';
    const guiasSeen = localStorage.getItem(`visited_guias_${uid}`) === 'true';
    const gymPassSeen = localStorage.getItem(`visited_gym_pass_v1_${uid}`) === 'true';
    const securitySeen = !readSecurityBadgeState(uid).hasUnseen;
    const christmasMissionSeen = !hasUnseenChristmasMission(userProfile, unlockedBadges);
    return hubSeen && tutorialsSeen && challengesSeen && asesoriaSeen && guiasSeen && gymPassSeen && securitySeen && christmasMissionSeen;
  }, [userProfile, unlockedBadges]);

  useEffect(() => {
    if (!userProfile?.id) return;
    const syncHubBadge = () => {
      setVisitedHub(computeHasSeenAllHubHighlights());
    };
    syncHubBadge();
    window.addEventListener('hub-badges-updated', syncHubBadge);
    window.addEventListener('storage', syncHubBadge);
    return () => {
      window.removeEventListener('hub-badges-updated', syncHubBadge);
      window.removeEventListener('storage', syncHubBadge);
    };
  }, [userProfile?.id, computeHasSeenAllHubHighlights]);

  const isInstalledApp = useMemo(() => {
    return Capacitor.isNativePlatform() || window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  }, []);

  useEffect(() => {
    if (!isAuthenticated || sessionExpired) return;

    const checkTokenExistence = () => {
      const token = localStorage.getItem('pro_fitness_token');
      if (!token) {
        useAppStore.getState().handleSessionExpiry();
      }
    };

    window.addEventListener('storage', checkTokenExistence);
    window.addEventListener('focus', checkTokenExistence);
    const intervalId = setInterval(checkTokenExistence, 1000);

    return () => {
      window.removeEventListener('storage', checkTokenExistence);
      window.removeEventListener('focus', checkTokenExistence);
      clearInterval(intervalId);
    };
  }, [isAuthenticated, sessionExpired]);

  // Descarga el catálogo en un momento ocioso para que sus animaciones puedan
  // guardarse mientras hay conexión, sin retrasar la apertura del dashboard.
  useEffect(() => {
    if (!isAuthenticated || sessionExpired) return;

    let cancelled = false;
    let idleId = null;
    let timerId = null;

    const loadExerciseCatalog = () => {
      if (!navigator.onLine || cancelled) return;
      const load = () => {
        if (!cancelled) getExerciseList().catch(() => {});
      };

      if ('requestIdleCallback' in window) {
        idleId = window.requestIdleCallback(load, { timeout: 20000 });
      } else {
        timerId = window.setTimeout(load, 8000);
      }
    };

    loadExerciseCatalog();
    window.addEventListener('online', loadExerciseCatalog);
    return () => {
      cancelled = true;
      window.removeEventListener('online', loadExerciseCatalog);
      if (idleId && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, [isAuthenticated, sessionExpired]);

  const [isCheckingLaunchUrl, setIsCheckingLaunchUrl] = useState(() => {
    return Capacitor.isNativePlatform() && window.location.pathname === '/';
  });

const extractCapacitorDeepLinkPath = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  if (
    rawUrl.includes('access_token=') ||
    rawUrl.includes(':/oauthredirect') ||
    rawUrl.includes('://oauth') ||
    (rawUrl.includes('code=') && rawUrl.includes('state=')) ||
    (rawUrl.includes('error=') && rawUrl.includes('state='))
  ) {
    return null;
  }
  try {
    const url = new URL(rawUrl);
    const proto = url.protocol.replace(/:$/, '').toLowerCase();
    const rawPath =
      proto === 'http' || proto === 'https'
        ? url.pathname || '/'
        : `${url.hostname ? `/${url.hostname}` : ''}${url.pathname && url.pathname !== '/' ? url.pathname : ''}` || '/';
    const cleanPath = rawPath.replace(/\/+$/, '') || '/';
    if (cleanPath === '/' && !url.search) return null;
    return `${cleanPath}${url.search}`;
  } catch {
    return null;
  }
};

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      // 1. Cold start deep link (cuando la app arranca desde cerrada)
      CapApp.getLaunchUrl().then(launchUrl => {
        const target = extractCapacitorDeepLinkPath(launchUrl?.url);
        if (target) {
          navigate(target, { replace: true });
        }
      }).catch(() => {}).finally(() => {
        setIsCheckingLaunchUrl(false);
      });

      // 2. Warm start deep link (cuando la app ya estaba abierta en segundo plano)
      const listener = CapApp.addListener('appUrlOpen', data => {
        const target = extractCapacitorDeepLinkPath(data?.url);
        if (target) {
          navigate(target);
        }
      });
      return () => {
        listener.then(l => l.remove());
      };
    }
  }, [navigate]);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      const applyNativeTheme = async () => {
        try {
          await StatusBar.setOverlaysWebView({ overlay: true });
          
          // En Android, para que el overlay funcione bien, el fondo debe ser transparente
          try {
            await StatusBar.setBackgroundColor({ color: '#00000000' });
          } catch (e) {
            // iOS ignora setBackgroundColor cuando overlay es true y puede lanzar warning/error
          }
          
          const isLight = resolvedTheme === 'light';
          await StatusBar.setStyle({ style: isLight ? Style.Light : Style.Dark });
          await NavigationBar.setColor({ color: themeColor });
          
          // Hack para forzar recálculo del safe-area-inset en Android tras cambiar el tema
          setTimeout(() => {
            document.documentElement.style.paddingBottom = '1px';
            window.dispatchEvent(new Event('resize'));
            setTimeout(() => {
              document.documentElement.style.paddingBottom = '';
            }, 50);
          }, 100);
        } catch (error) {
          console.warn('Error configurando interfaz nativa:', error);
        }
      };
      applyNativeTheme();
    }
  }, [themeColor, headerColor, resolvedTheme]);

  useEffect(() => {
    if (isLoading || !Capacitor.isNativePlatform()) return;
    const userId = isAuthenticated ? userProfile?.id : null;
    const engagement = !!userId && localStorage.getItem(localReminderKey(userId, 'engagement')) === 'true';
    const daily = !!userId && localStorage.getItem(localReminderKey(userId, 'daily')) === 'true';
    void cancelLocalReminders({ engagement: !engagement, daily: !daily });
    if (engagement) void scheduleEngagementNotifications();
    if (daily) void scheduleDailyReminders();
  }, [isAuthenticated, isLoading, userProfile?.id, scheduleEngagementNotifications, scheduleDailyReminders]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
      const target = getPushTarget(notification.data?.url, window.location.origin);
      if (!useAppStore.getState().isAuthenticated) {
        navigate('/login', { state: { from: target?.path ?? '/notifications' } });
        return;
      }
      navigateInternal(target?.view ?? 'notifications', target?.options);
    });
    const localListener = LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
      const extra = notification?.extra || {};
      const channel = extra.retentionChannel || (Number(notification?.id) >= 2000 ? 'local_capacitor_engagement' : 'local_capacitor_daily');
      void trackRetentionEvent({
        channel,
        action: 'opened',
        platform: 'capacitor',
        detail: notification?.title || channel,
      });
      const target = getPushTarget(extra.url || '/hub', window.location.origin);
      if (!useAppStore.getState().isAuthenticated) {
        navigate('/login', { state: { from: target?.path ?? '/hub' } });
        return;
      }
      navigateInternal(target?.view ?? 'hub', target?.options);
    });
    return () => {
      void listener.then(handle => handle.remove()).catch(() => {});
      void localListener.then(handle => handle.remove()).catch(() => {});
    };
  }, [navigate, navigateInternal]);

  useEffect(() => {
    if (isAuthenticated && userProfile && !isLoading) {
      const hasSeenPromo = localStorage.getItem('has_seen_2fa_promo');
      const isAlreadyEnabled = userProfile?.twoFactorEnabled || userProfile?.isTwoFactorEnabled;
      const isOnboardingDone = Boolean(userProfile.goal || userProfile.role === 'trainee');
      const inWorkoutFlow = view === 'workout' || view === 'active-cardio';

      // Aplazamos el aviso 2FA para no interrumpir la sesión inicial del usuario nuevo:
      // solo se muestra cuando ya ha completado al menos 1 entreno o su cuenta tiene >= 24h.
      const createdRaw = userProfile.created_at || userProfile.createdAt;
      const createdMs = createdRaw ? new Date(createdRaw).getTime() : NaN;
      const isAccountMature = Number.isFinite(createdMs) && (Date.now() - createdMs >= 24 * 60 * 60 * 1000);
      const hasEngagedOrReturned = workoutLogCount >= 1 || isAccountMature;

      if (!hasSeenPromo && !isAlreadyEnabled && cookieConsent !== null && isOnboardingDone && !inWorkoutFlow && hasEngagedOrReturned) {
        setShow2FAPromo(true);
      }
    }
  }, [isAuthenticated, userProfile, isLoading, cookieConsent, workoutLogCount, view, setShow2FAPromo]);

  useEffect(() => {
    if (!isAuthenticated || !userProfile || isLoading || cookieConsent === null || show2FAPromo) return;
    if (workoutLogCount < 1 || view === 'workout' || view === 'active-cardio') return;
    const timer = setTimeout(() => {
      window.dispatchEvent(new CustomEvent('pfg-offer-pwa-install'));
    }, 2500);
    return () => clearTimeout(timer);
  }, [isAuthenticated, userProfile, isLoading, cookieConsent, show2FAPromo, workoutLogCount, view]);

  const handleLogoutClick = useCallback(() => setShowLogoutConfirm(true), []);

  const confirmLogout = useCallback(() => {
    performLogout();
    setShowLogoutConfirm(false);
    localStorage.removeItem('temp_onboarding_data');
    navigate('/login');
  }, [performLogout, navigate]);

  const handleClose2FAPromo = () => {
    setShow2FAPromo(false);
    localStorage.setItem('has_seen_2fa_promo', 'true');
  };

  const handleConfigure2FA = () => {
    handleClose2FAPromo();
    navigateInternal('twoFactorSetup');
  };

  const handleHeaderAvatarClick = useCallback(() => {
    if (myStories && myStories.length > 0) {
      setViewingMyStory(true);
    } else {
      navigateInternal('profile');
    }
  }, [myStories, navigateInternal]);

  useEffect(() => {
    if (!userProfile?.id) return;
    if (view === 'hub') {
      localStorage.setItem(`visited_hub_${userProfile.id}`, 'true');
      setVisitedHub(computeHasSeenAllHubHighlights());
    } else if (view === 'guias') {
      localStorage.setItem(`visited_guias_${userProfile.id}`, 'true');
      setVisitedHub(computeHasSeenAllHubHighlights());
    }
  }, [view, userProfile?.id, computeHasSeenAllHubHighlights]);

  const currentTitle = useMemo(() => {
    const titleMap = {
      dashboard: { key: 'Dashboard', default: 'Dashboard' },
      challenges: { key: 'Retos', default: 'Retos' },
      nutrition: { key: 'Nutrición', default: 'Nutrición' },
      progress: { key: 'Tu progreso', default: 'Tu progreso' },
      routines: { key: 'Rutinas', default: 'Rutinas' },
      settings: { key: 'Ajustes', default: 'Ajustes' },
      appearance: { key: 'Apariencia', default: 'Apariencia' },
      support: { key: 'Soporte', default: 'Soporte' },
      socialLinks: { key: 'Nuestras Redes', default: 'Nuestras Redes' },
      workout: { key: 'Entreno', default: 'Entreno' },
      profile: { key: 'Perfil', default: 'Perfil' },
      physicalProfileEditor: { key: 'Editar Perfil Físico', default: 'Editar Perfil Físico' },
      adminPanel: { key: 'Admin', default: 'Admin' },
      adminNotifications: { key: 'Alertas Push', default: 'Alertas Push' },
      securityDashboard: { key: 'Ciberseguridad', default: 'Ciberseguridad' },
      trainerPanel: { key: 'Entrenador', default: 'Entrenador' },
      trainerClients: { key: 'Mis Clientes', default: 'Mis Clientes' },
      trainerChats: { key: 'Asesorías', default: 'Asesorías' },
      trainerRoutines: { key: 'Rutinas Coach', default: 'Rutinas Coach' },
      trainerExercises: { key: 'Ejercicios', default: 'Ejercicios' },
      privacyPolicy: { key: 'Privacidad', default: 'Privacidad' },
      terms: { key: 'Términos', default: 'Términos' },
      twoFactorSetup: { key: 'Seguridad 2FA', default: 'Seguridad 2FA' },
      notifications: { key: 'Notificaciones', default: 'Notificaciones' },
      social: { key: 'Comunidad', default: 'Comunidad' },
      publicProfile: { key: 'Perfil Público', default: 'Perfil Público' },
      quickCardio: { key: 'Cardio Rápido', default: 'Cardio Rápido' },
      cardioDashboard: { key: 'Cardio & Specs', default: 'Cardio & Specs' },
      cardioRoutes: { key: 'Rutas GPS', default: 'Rutas GPS' },
      'active-cardio': { key: 'Sesión Activa', default: 'Sesión Activa' },
      asesoria: { key: 'Asesoría', default: 'Asesoría' },
      noticias: { key: 'Noticias', default: 'Noticias' },
      guias: { key: 'Guías Científicas', default: 'Guías Científicas' },
    };
    const titleInfo = titleMap[view];
    if (titleInfo) return t(titleInfo.key, { defaultValue: titleInfo.default });

    const fallbackKey = view.charAt(0).toUpperCase() + view.slice(1);
    return t(fallbackKey, { defaultValue: fallbackKey });
  }, [view, t]);

  const currentDescription = useMemo(() => {
    const descKeys = {
      dashboard: t('dashboard_desc', { defaultValue: 'Tu resumen diario de actividad, nutrición y progreso.' }),
      nutrition: t('nutrition_desc', { defaultValue: 'Registra tus comidas, agua y suplementos. Sigue tus macros y calorías.' }),
      social: t('social_desc', { defaultValue: 'Conecta con amigos, comparte rutinas y compite en el ranking global.' }),
      publicProfile: t('public_profile_desc', { defaultValue: 'Explora el perfil, estadísticas y rutinas de otros usuarios.' }),
      default: t('default_desc', { defaultValue: 'Registra tus entrenamientos, sigue tu progreso nutricional y alcanza tus objetivos de fitness con Pro Fitness Glass.' }),
    };
    return descKeys[view] || descKeys.default;
  }, [view, t]);

  const fullPageTitle = `${currentTitle} - Pro Fitness Glass`;
  const workoutTimer = view === 'workout' ? timer : 0;

  useEffect(() => {
    if (isAuthenticated && view) preloadViewChunk(view);
  }, [isAuthenticated, view]);

  // Calentar de forma gradual las pantallas necesarias para entrenar sin conexión.
  // Solo se hace en una conexión razonable y cuando el usuario está inactivo.
  useEffect(() => {
    const offlineCoreViews = ['hub', 'routines', 'workout', 'nutrition'];
    if (
      !isAuthenticated || isLoading || isInitialLoad ||
      !['dashboard', 'hub', 'routines', 'workout', 'nutrition'].includes(view) ||
      typeof navigator === 'undefined' || navigator.onLine === false
    ) return;

    const connection = navigator.connection;
    if (
      connection?.saveData ||
      ['slow-2g', '2g', '3g'].includes(connection?.effectiveType) ||
      (typeof connection?.downlink === 'number' && connection.downlink < 1.5)
    ) return;

    let cancelled = false;
    let index = 0;
    let timerId = null;
    let idleId = null;
    let isLoadingChunk = false;
    let pauseUntil = 0;

    const clearScheduledWork = () => {
      if (timerId !== null) clearTimeout(timerId);
      if (idleId !== null && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
      timerId = null;
      idleId = null;
    };

    const scheduleNext = (delay = 0) => {
      clearScheduledWork();
      if (cancelled || document.visibilityState !== 'visible' || navigator.onLine === false) return;

      timerId = setTimeout(() => {
        timerId = null;
        const loadOneChunk = async () => {
          idleId = null;
          if (cancelled || document.visibilityState !== 'visible' || navigator.onLine === false) return;
          const remainingPause = pauseUntil - Date.now();
          if (remainingPause > 0) {
            scheduleNext(remainingPause);
            return;
          }

          const nextView = offlineCoreViews[index];
          if (!nextView) return;
          isLoadingChunk = true;
          const loaded = await preloadViewChunk(nextView);
          isLoadingChunk = false;
          if (loaded) index += 1;
          if (index < offlineCoreViews.length) {
            scheduleNext(loaded ? Math.max(2500, pauseUntil - Date.now()) : 15000);
          }
        };

        if ('requestIdleCallback' in window) {
          idleId = window.requestIdleCallback(loadOneChunk, { timeout: 5000 });
        } else {
          loadOneChunk();
        }
      }, delay);
    };

    const pauseForUserActivity = () => {
      pauseUntil = Date.now() + 8000;
      if (!isLoadingChunk) scheduleNext(8000);
    };
    const handleVisibility = () => scheduleNext(document.visibilityState === 'visible' ? 1000 : 0);
    const handleOnline = () => scheduleNext(3000);

    window.addEventListener('pointerdown', pauseForUserActivity, { passive: true });
    window.addEventListener('keydown', pauseForUserActivity);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    scheduleNext(12000);

    return () => {
      cancelled = true;
      clearScheduledWork();
      window.removeEventListener('pointerdown', pauseForUserActivity);
      window.removeEventListener('keydown', pauseForUserActivity);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isAuthenticated, isInitialLoad, isLoading, view]);

  const currentViewComponent = useMemo(() => {
    switch (view) {
      case 'dashboard': return <Dashboard setView={navigateInternal} />;
      case 'progress': return <Progress darkMode={resolvedTheme !== 'light'} setView={navigateInternal} scrollRef={mainContentRef} />;
      case 'routines': return <Routines setView={navigateInternal} mainContentRef={mainContentRef} navParams={navParams} />;
      case 'workout': return <Workout timer={workoutTimer} setView={navigateInternal} navParams={navParams} />;
      case 'nutrition': return <Nutrition setView={navigateInternal} navParams={navParams} />;
      case 'social':
        return (
          <ViewErrorBoundary viewName="Comunidad" onGoHome={() => navigateInternal(getHomeViewForMode(appMode, userProfile))}>
            <Social setView={navigateInternal} />
          </ViewErrorBoundary>
        );
      case 'publicProfile': return <PublicProfile userId={navParams?.userId} onBack={() => navigateInternal('social')} setView={navigateInternal} />;
      case 'hub': return <Hub setView={navigateInternal} />;
      case 'noticias': return <NewsListPage onBack={() => navigateInternal('hub')} navigate={navigateInternal} />;
      case 'guias': return <GuidesPage embedded={true} setView={navigateInternal} onBack={() => navigateInternal('hub')} />;
      case 'quickCardio': return <QuickCardio embedded={appMode === 'cardio'} onBack={() => navigateInternal(appMode === 'cardio' ? 'cardioDashboard' : 'dashboard')} setView={navigateInternal} />;
      case 'cardioDashboard': return <CardioWorkspace mode="dashboard" setView={navigateInternal} />;
      case 'cardioRoutes': return <CardioWorkspace mode="routes" setView={navigateInternal} />;
      case 'active-cardio': return <ActiveCardioSession activityId={navParams?.activityId} setView={navigateInternal} />;
      case 'settings':
        return (
          <SettingsScreen
            theme={theme}
            setTheme={setTheme}
            accent={accent}
            setAccent={setAccent}
            setView={navigateInternal}
            onLogoutClick={handleLogoutClick}
            returnView={navParams?.returnView}
            returnParams={navParams?.returnParams}
            scrollRef={mainContentRef}
          />
        );
      case 'appearance': return <AppearanceScreen setView={navigateInternal} />;
      case 'support': return <SupportScreen setView={navigateInternal} />;
      case 'socialLinks': return <SocialLinksScreen setView={navigateInternal} />;
      case 'challenges': return <ChallengesScreen setView={navigateInternal} />;
      case 'physicalProfileEditor': return <PhysicalProfileEditor onDone={() => navigateInternal('settings')} />;
      case 'profile': return <Profile onCancel={handleCancelProfile} navigate={navigateInternal} />;
      case 'adminPanel': return userProfile?.role === 'admin' ? <AdminPanel onCancel={() => goBack('hub')} navigate={navigateInternal} scrollRef={mainContentRef} /> : <Dashboard setView={navigateInternal} />;
      case 'adminNotifications': return userProfile?.role === 'admin' ? <div className="w-full max-w-5xl mx-auto px-4 pt-4 pb-28 md:p-8"><AdminNotifications /></div> : <Dashboard setView={navigateInternal} />;
      case 'securityDashboard': return userProfile?.role === 'admin' ? <div className="w-full max-w-5xl mx-auto px-4 pt-4 pb-28 md:p-8"><SecurityDashboard onBack={() => goBack('adminPanel')} hideTitle /></div> : <Dashboard setView={navigateInternal} />;
      case 'trainerPanel': return (userProfile?.role === 'admin' || userProfile?.role === 'trainer') ? <TrainerPanel setView={navigateInternal} /> : <Dashboard setView={navigateInternal} />;
      case 'trainerClients': return (userProfile?.role === 'admin' || userProfile?.role === 'trainer') ? <TrainerPanel setView={navigateInternal} embeddedSection="clients" /> : <Dashboard setView={navigateInternal} />;
      case 'trainerChats': return (userProfile?.role === 'admin' || userProfile?.role === 'trainer') ? <TrainerPanel setView={navigateInternal} embeddedSection="chats" /> : <Dashboard setView={navigateInternal} />;
      case 'trainerRoutines': return (userProfile?.role === 'admin' || userProfile?.role === 'trainer') ? <TrainerPanel setView={navigateInternal} embeddedSection="rutinas" /> : <Dashboard setView={navigateInternal} />;
      case 'trainerExercises': return (userProfile?.role === 'admin' || userProfile?.role === 'trainer') ? <div className="w-full max-w-5xl mx-auto px-4 pt-4 pb-28 md:p-8"><AdminExercisesPage isTrainerMode={appMode === 'trainer'} /></div> : <Dashboard setView={navigateInternal} />;
      case 'privacyPolicy': return <PrivacyPolicy onBack={handleBackFromPolicy} />;
      case 'terms': return <TermsPage onBack={handleBackFromPolicy} />;
      case 'legalNotice': return <LegalNoticePage onBack={handleBackFromPolicy} />;
      case 'twoFactorSetup': return <TwoFactorSetup setView={navigateInternal} />;
      case 'notifications': return <NotificationsScreen setView={navigateInternal} />;
      case 'asesoria': {
        const handleBackFromAsesoria = () => {
          let returnTarget = null;
          if (navParams?.returnView) {
            returnTarget = {
              view: navParams.returnView,
              params: navParams.returnParams || {}
            };
          } else {
            try {
              const saved = sessionStorage.getItem('asesoria_return_context');
              if (saved) {
                returnTarget = JSON.parse(saved);
              }
            } catch (e) {
              console.warn('Error recuperando contexto de retorno de asesoría', e);
            }
          }

          if (returnTarget?.view) {
            try {
              sessionStorage.removeItem('asesoria_return_context');
            } catch (e) {}
            navigateInternal(
              returnTarget.view, 
              returnTarget.params || (returnTarget.reopenCoachExercise ? { reopenCoachExercise: returnTarget.reopenCoachExercise } : {})
            );
          } else {
            navigateInternal('hub');
          }
        };
        return <AsesoriaScreen onBack={handleBackFromAsesoria} onOpenNotificationSettings={() => navigateInternal('settings', { highlight: 'notifications', returnView: 'asesoria' })} />;
      }
      case 'not-found': return <NotFoundPage navigate={navigateInternal} />;
      default: return <Dashboard setView={navigateInternal} />;
    }
  }, [view, navigateInternal, theme, resolvedTheme, workoutTimer, accent, handleLogoutClick, userProfile, handleBackFromPolicy, handleCancelProfile, navParams, appMode]);

  const profileImgSrc = useMemo(() => {
    if (!userProfile?.profile_image_url) return null;
    const rawUrl = userProfile.profile_image_url.startsWith('http')
      ? userProfile.profile_image_url
      : `${BACKEND_BASE_URL}${userProfile.profile_image_url}`;
    
    if (userProfile.updated_at) {
       const separator = rawUrl.includes('?') ? '&' : '?';
       return `${rawUrl}${separator}v=${new Date(userProfile.updated_at).getTime()}`;
    }
    return rawUrl;
  }, [userProfile]);

  const hasStories = useMemo(() => Array.isArray(myStories) && myStories.length > 0, [myStories]);
  const hasUnseen = useMemo(() => hasStories && Array.isArray(myStories) && myStories.some(s => s && !s.viewed), [hasStories, myStories]);

  // Al iniciar en "/" o "/dashboard", si el modo activo por rol/preferencia es especializado (Trainer, Admin, Cardio),
  // enviamos automáticamente a la pantalla principal de ese modo sin bloquear cambios manuales posteriores.
  const initialModeAlignedRef = useRef(false);
  useEffect(() => {
    if (!isAuthenticated || !userProfile || !('role' in userProfile)) return;
    if (initialModeAlignedRef.current) return;
    initialModeAlignedRef.current = true;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    const isGenericLanding = currentPath === '/' || currentPath === '/dashboard' || view === 'dashboard';
    if (isGenericLanding && appMode !== 'normal') {
      const target = getHomeViewForMode(appMode, userProfile);
      if (target !== view) navigateInternal(target);
    }
  }, [isAuthenticated, userProfile, appMode, view, navigateInternal]);

  const hasAdminSecurityAlert = useMemo(() => {
    if (userProfile?.role !== 'admin') return false;
    return adminSecurityAlertCount > 0 || (notifications || []).some(n => !n.is_read && n.type === 'security');
  }, [userProfile?.role, adminSecurityAlertCount, notifications]);

  const navItems = useMemo(() => {
    const hasAdminHubAlert = userProfile?.role === 'admin' && (hasAdminSecurityAlert || adminReportsCount > 0);
    if (appMode === 'trainer' && (userProfile?.role === 'trainer' || userProfile?.role === 'admin')) {
      return [
        { id: 'trainerClients', label: 'Clientes', icon: <FaChalkboardUser className="w-5 h-5" /> },
        { id: 'trainerChats', label: 'Asesorías', badge: unreadChats > 0, icon: <FaComments className="w-5 h-5" /> },
        { id: 'trainerRoutines', label: 'Rutinas', icon: <FaDumbbell className="w-5 h-5" /> },
        { id: 'trainerExercises', label: 'Ejercicios', icon: <FaBookOpen className="w-5 h-5" /> },
        { id: 'hub', label: 'Menú', badge: !visitedHub || unreadChats > 0 || hasAdminHubAlert, icon: <FaCompass className="w-5 h-5" /> },
      ];
    }
    if (appMode === 'admin' && userProfile?.role === 'admin') {
      return [
        { id: 'adminPanel', label: 'Admin', badge: adminReportsCount > 0, icon: <FaUserGear className="w-5 h-5" /> },
        { id: 'adminNotifications', label: 'Alertas', icon: <FaBell className="w-5 h-5" /> },
        { id: 'securityDashboard', label: 'Seguridad', badge: hasAdminSecurityAlert, icon: <FaShieldHalved className="w-5 h-5" /> },
        { id: 'trainerExercises', label: 'Ejercicios', icon: <FaBookOpen className="w-5 h-5" /> },
        { id: 'hub', label: 'Menú', badge: !visitedHub || unreadChats > 0, icon: <FaCompass className="w-5 h-5" /> },
      ];
    }
    if (appMode === 'cardio') {
      return [
        { id: 'cardioDashboard', label: 'Resumen', icon: <FaHeartPulse className="w-5 h-5" /> },
        { id: 'quickCardio', label: 'Cardio', icon: <FaPersonRunning className="w-5 h-5" /> },
        { id: 'cardioRoutes', label: 'Rutas', icon: <FaRoute className="w-5 h-5" /> },
        { id: 'nutrition', label: t('Nutrición', { defaultValue: 'Nutrición' }), icon: <FaUtensils className="w-5 h-5" /> },
        { id: 'hub', label: t('Menú', { defaultValue: 'Menú' }), badge: !visitedHub || unreadChats > 0 || hasAdminHubAlert, icon: <FaCompass className="w-5 h-5" /> },
      ];
    }
    return [
      { id: 'dashboard', label: t('Dashboard', { defaultValue: 'Dashboard' }), icon: <FaHouse className="w-5 h-5" /> },
      { id: 'social', label: t('Comunidad', { defaultValue: 'Comunidad' }), icon: <FaUsers className="w-5 h-5" /> },
      { id: 'nutrition', label: t('Nutrición', { defaultValue: 'Nutrición' }), icon: <FaUtensils className="w-5 h-5" /> },
      { id: 'routines', label: t('Rutinas', { defaultValue: 'Rutinas' }), icon: <FaDumbbell className="w-5 h-5" /> },
      { id: 'hub', label: t('Menú', { defaultValue: 'Menú' }), badge: !visitedHub || unreadChats > 0 || hasAdminHubAlert, icon: <FaCompass className="w-5 h-5" /> },
    ];
  }, [appMode, userProfile?.role, t, visitedHub, unreadChats, adminReportsCount, hasAdminSecurityAlert]);

  // Auto-recuperar perfil si el usuario está autenticado pero userProfile aún no tiene 'role' (ej: viniendo de noticias públicas o tras reload)
  const recoveryAttemptedRef = useRef(false);
  useEffect(() => {
    if (isAuthenticated && (!userProfile || !('role' in userProfile)) && !recoveryAttemptedRef.current) {
      recoveryAttemptedRef.current = true;
      fetchInitialData().catch(() => {});
    }
  }, [isAuthenticated, userProfile, fetchInitialData]);

  const AuthenticatedAppContent = useMemo(() => {
    // Si el perfil no tiene la propiedad 'role', mostramos skeleton mientras se completa la carga
    if (!userProfile || !('role' in userProfile) || (isLoading && !userProfile.goal)) {
      if (isLoading || isInitialLoad || initialDataPending) {
        return <InitialLoadingSkeleton />;
      }
      return (
          <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-bg-primary">
            <div className="w-16 h-16 rounded-2xl bg-accent/15 text-accent flex items-center justify-center mb-4 shadow-lg shadow-accent/20">
              <RefreshCw className="animate-spin-slow" size={32} />
            </div>
            <h2 className="text-xl font-bold text-text-primary mb-2">Conectando con tu cuenta...</h2>
            <p className="text-sm text-text-secondary max-w-sm mb-6">
              No hemos podido cargar los datos de tu perfil. Comprueba tu conexión a internet o reintenta.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  useAppStore.getState().fetchInitialData();
                }}
                className="px-5 py-2.5 rounded-xl bg-accent text-accent-contrast font-bold text-sm shadow-md shadow-accent/20 cursor-pointer hover:scale-105 active:scale-95 transition-all"
              >
                Reintentar
              </button>
              <button
                type="button"
                onClick={() => reloadAppWithoutStaleCache({ path: '/', force: true })}
                className="px-5 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-text-primary font-bold text-sm cursor-pointer hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reparar caché</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  useAppStore.getState().handleLogout();
                }}
                className="px-5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 font-bold text-sm cursor-pointer hover:scale-105 active:scale-95 transition-all"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        );
    }

    if (!userProfile.goal && userProfile.role !== 'trainee') {
      return (
        <Suspense fallback={<InitialLoadingSkeleton />}>
          <OnboardingScreen />
        </Suspense>
      );
    }

    if (view === 'active-cardio') {
      return (
        <Suspense fallback={<InitialLoadingSkeleton />}>
          <ActiveCardioSession activityId={navParams?.activityId} setView={navigateInternal} />
        </Suspense>
      );
    }

    const userProfileWithStory = {
        ...userProfile,
        hasStories: Array.isArray(myStories) && myStories.length > 0
    };

    return (
      <>
        <Suspense fallback={<InitialLoadingSkeleton />}>
          <MainAppLayout
            view={view}
            navigate={navigateInternal}
            onBack={goBack}
            navParams={navParams}
            preloadView={preloadViewChunk}
            mainContentRef={mainContentRef}
            currentTitle={currentTitle}
            currentViewComponent={currentViewComponent}
            navItems={navItems}
            handleLogoutClick={handleLogoutClick}
            showLogoutConfirm={showLogoutConfirm}
            confirmLogout={confirmLogout}
            setShowLogoutConfirm={setShowLogoutConfirm}
            handleShowPolicy={handleShowPolicy}
            fetchInitialData={fetchInitialData}
            {...verificationProps}
            onHeaderAvatarClick={handleHeaderAvatarClick}
            userProfile={userProfileWithStory}
            profileImgSrc={profileImgSrc}
          />
        </Suspense>
        <Suspense fallback={null}>
          <PageTutorialPlayback view={view} navParams={navParams} setView={navigateInternal} />
        </Suspense>
        {isResting && (
          <Suspense fallback={null}>
            {restTimerMode === 'minimized' ? <DynamicIslandTimer /> : <RestTimerModal onNavigate={navigateInternal} />}
          </Suspense>
        )}
        {show2FAPromo && (
          <Suspense fallback={null}>
            <TwoFactorPromoModal
              onClose={handleClose2FAPromo}
              onConfigure={handleConfigure2FA}
            />
          </Suspense>
        )}
        {viewingMyStory && (
          <Suspense fallback={null}>
            <StoryViewer 
              userId={userProfile.id} 
              onClose={() => setViewingMyStory(false)} 
            />
          </Suspense>
        )}

        {showGlobalPermissionModal && (
          <Suspense fallback={null}>
            <PermissionModal 
                isOpen={showGlobalPermissionModal} 
                onClose={() => setShowGlobalPermissionModal(false)} 
                permissionName={missingPermissionName} 
            />
          </Suspense>
        )}
      </>
    );
  }, [
    userProfile, isLoading, isInitialLoad, initialDataPending, view, navParams, navigateInternal,
    performLogout, mainContentRef, currentTitle, currentViewComponent,
    navItems, handleLogoutClick, showLogoutConfirm, confirmLogout, handleShowPolicy,
    fetchInitialData, verificationProps, handleHeaderAvatarClick, myStories,
    isResting, restTimerMode, show2FAPromo, viewingMyStory, hasStories,
    showGlobalPermissionModal, missingPermissionName
  ]);

  const isLandingPage = !isAuthenticated && currentPath === '/';

  const shouldRenderGlobalSEO = useMemo(() => {
    if (isLandingPage) return true;
    if (!isAuthenticated) return false;

    const viewsWithInternalSEO = ['dashboard', 'publicProfile', 'privacyPolicy', 'terms', 'legalNotice'];
    return !viewsWithInternalSEO.includes(view);
  }, [isAuthenticated, view, isLandingPage]);

  const seoConfig = useMemo(() => {
    if (isLandingPage) {
        return {
            title: "Pro Fitness Glass | App de Gym, Rutinas y Macros IA",
            description: "Registra entrenamientos de gimnasio, sobrecarga progresiva, rutinas, 1RM, calorías y macros con IA. 100% gratis y sin anuncios.",
            noIndex: false
        };
    }
    return {
        title: fullPageTitle,
        description: currentDescription,
        noIndex: true
    };
  }, [isLandingPage, fullPageTitle, currentDescription]);

  const isPublicRoute =
    location.pathname.startsWith('/noticias') ||
    location.pathname === '/guias' ||
    location.pathname === '/calculadora-1rm' ||
    location.pathname === '/calculadora-calorias-macros' ||
    location.pathname === '/ejercicios' ||
    location.pathname.startsWith('/ejercicios/') ||
    location.pathname === '/rutinas' ||
    location.pathname.startsWith('/rutinas/') ||
    location.pathname === '/sobre-nosotros' ||
    location.pathname === '/entrenadores' ||
    location.pathname === '/tiendas-nutricion' ||
    location.pathname === '/tiendas-ropa' ||
    location.pathname === '/faq' ||
    location.pathname === '/mantenimiento' ||
    location.pathname === '/migracion' ||
    location.pathname === '/privacy' ||
    location.pathname === '/cookies' ||
    location.pathname === '/politica-cookies' ||
    location.pathname === '/politica-de-cookies' ||
    location.pathname === '/terms' ||
    location.pathname === '/aviso-legal' ||
    location.pathname === '/legal' ||
    location.pathname.startsWith('/share/') ||
    location.pathname === '/reset-password' ||
    location.pathname === '/resetPassword' ||
    location.pathname === '/alerta-seguridad';

  return (
    <>
      <DomainMigrationModal />
      <VersionUpdater />
      {Capacitor.getPlatform() === 'android' && (
        <Suspense fallback={null}>
          <APKUpdater />
        </Suspense>
      )}
      <AndroidDownloadPrompt />
      <IosPwaInstallModal />
      {isAuthenticated && (
        <Suspense fallback={null}>
          <OfflineDownloadFloatingBar navigate={navigateInternal} />
        </Suspense>
      )}
      {isAuthenticated && !isPublicRoute && (
        <BiometricLockOverlay
          isAuthenticated={isAuthenticated}
          userId={userProfile?.id}
          onLogout={() => {
            performLogout();
            navigate('/login', { replace: true });
          }}
        />
      )}
      {isAuthenticated && !isPublicRoute && (
        <PwaQuickLockOverlay
          isAuthenticated={isAuthenticated}
          userId={userProfile?.id}
          onLogout={() => {
            performLogout();
            navigate('/login', { replace: true });
          }}
        />
      )}
      {isAuthenticated && <SudoModal />}

      {((isInitialLoad && !isPublicRoute) || isCheckingLaunchUrl) ? (
        <InitialLoadingSkeleton />
      ) : (
        <>
          {shouldRenderGlobalSEO && (
            <SEOHead 
                title={seoConfig.title} 
                description={seoConfig.description} 
                route={view} 
                noIndex={seoConfig.noIndex} 
            />
          )}

          <Helmet>
            <html lang="es" />
            <meta charSet="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
            <meta name="keywords" content="fitness, gym, entrenamiento, nutrición, rutinas, pesas, calorías, macros, salud, deporte, tracker" />
            <meta property="og:type" content="website" />
            {!location.pathname.startsWith('/noticias/') && !location.pathname.startsWith('/share/') && (
              <meta property="og:image" content={DEFAULT_OG_IMAGE} />
            )}
            <meta property="og:site_name" content="Pro Fitness Glass" />
            <meta property="twitter:card" content="summary_large_image" />
            {!location.pathname.startsWith('/noticias/') && !location.pathname.startsWith('/share/') && (
              <meta property="twitter:image" content={DEFAULT_OG_IMAGE} />
            )}
          </Helmet>

      {sessionExpired && !isPublicRoute && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-[fade-in_0.3s_ease-out]">
          <div className="bg-bg-primary border border-glass-border p-8 max-w-sm w-full rounded-2xl shadow-2xl text-center flex flex-col items-center animate-[scale-in_0.3s_ease-out]">
            <AlertTriangle size={48} className="text-red mb-4 drop-shadow-md" />
            <h2 className="text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-text-primary to-text-secondary mb-2 tracking-tight">
              Sesión Caducada
            </h2>
            <p className="text-text-secondary mb-8 text-[15px] leading-relaxed">
              Tu sesión ha expirado por seguridad o se ha cerrado. Inicia sesión de nuevo para continuar.
            </p>
            <button 
              onClick={() => {
                performLogout();
                navigate('/login', { replace: true });
              }}
              className="w-full bg-accent text-accent-contrast font-bold py-3.5 px-4 rounded-xl hover:opacity-90 active:scale-95 transition-all shadow-md shadow-accent/20"
            >
              Volver a iniciar sesión
            </button>
          </div>
        </div>
      )}

      <Routes>
        {['/privacy', '/privacidad', '/politica-de-privacidad', '/politica-privacidad', '/eliminar-cuenta', '/delete-account', '/cookies', '/politica-cookies', '/politica-de-cookies'].map((path) => (
          <Route key={path} path={path} element={
              <Suspense fallback={<div className="p-10">Cargando política...</div>}>
                  <PrivacyPolicy onBack={() => { if (window.history.length > 1) navigate(-1); else navigate('/'); }} />
              </Suspense>
          } />
        ))}
        {['/terms', '/terminos', '/terminos-y-condiciones'].map((path) => (
          <Route key={path} path={path} element={
              <Suspense fallback={<div className="p-10">Cargando términos...</div>}>
                  <TermsPage />
              </Suspense>
          } />
        ))}
        <Route path="/aviso-legal" element={
            <Suspense fallback={<div className="p-10">Cargando aviso legal...</div>}>
                <LegalNoticePage />
            </Suspense>
        } />
        <Route path="/legal" element={
            <Suspense fallback={<div className="p-10">Cargando aviso legal...</div>}>
                <LegalNoticePage />
            </Suspense>
        } />
        <Route path="/noticias" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <NewsListPage
                  onBack={() => {
                    if (isAuthenticated) {
                      navigateInternal('hub');
                    } else {
                      navigate('/');
                    }
                  }}
                  navigate={navigateInternal}
                />
            </Suspense>
        } />
        <Route path="/noticias/:slug" element={
            <Suspense fallback={<NewsLoadingSkeleton isDetail={true} />}>
                <NewsDetailPage
                  onBack={() => navigate('/noticias')}
                  navigate={navigateInternal}
                />
            </Suspense>
        } />
        <Route path="/guias" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <GuidesPage
                  embedded={false}
                  onBack={() => {
                    if (isAuthenticated) {
                      navigateInternal('hub');
                    } else {
                      navigate('/');
                    }
                  }}
                />
            </Suspense>
        } />
        <Route path="/calculadora-1rm" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <OneRMCalculatorPage
                  onBack={() => {
                    if (isAuthenticated) {
                      navigateInternal('hub');
                    } else {
                      navigate('/');
                    }
                  }}
                />
            </Suspense>
        } />
        <Route path="/calculadora-calorias-macros" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <MacroCalculatorPage
                  onBack={() => {
                    if (isAuthenticated) {
                      navigateInternal('hub');
                    } else {
                      navigate('/');
                    }
                  }}
                />
            </Suspense>
        } />
        <Route path="/ejercicios" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <PublicExercisesPage
                  onBack={() => {
                    if (isAuthenticated) {
                      navigateInternal('hub');
                    } else {
                      navigate('/');
                    }
                  }}
                />
            </Suspense>
        } />
        <Route path="/ejercicios/:slug" element={
            <Suspense fallback={<NewsLoadingSkeleton isDetail={true} />}>
                <PublicExerciseDetailPage />
            </Suspense>
        } />
        <Route path="/rutinas" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <PublicRoutineDetailPage />
            </Suspense>
        } />
        <Route path="/rutinas/:slug" element={
            <Suspense fallback={<NewsLoadingSkeleton isDetail={true} />}>
                <PublicRoutineDetailPage />
            </Suspense>
        } />
        <Route path="/sobre-nosotros" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <AboutUsPage />
            </Suspense>
        } />
        <Route path="/entrenadores" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <TrainersPartnerPage />
            </Suspense>
        } />
        <Route path="/tiendas-nutricion" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <NutritionPartnersPage />
            </Suspense>
        } />
        <Route path="/tiendas-ropa" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <ApparelPartnersPage />
            </Suspense>
        } />
        <Route path="/faq" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <FAQPage />
            </Suspense>
        } />
        <Route path="/mantenimiento" element={
            <Suspense fallback={<NewsLoadingSkeleton />}>
                <MaintenanceInfoPage />
            </Suspense>
        } />
        <Route path="/migracion" element={<Navigate to="/mantenimiento" replace />} />
        <Route path="/reset-password" element={
            <Suspense fallback={<InitialLoadingSkeleton />}>
                 <ResetPasswordScreen showLogin={() => navigate('/login')} />
            </Suspense>
        } />
        <Route path="/resetPassword" element={<Navigate to={`/reset-password${location.search}`} replace />} />
        <Route path="/alerta-seguridad" element={
            <Suspense fallback={<InitialLoadingSkeleton />}>
                 <SecurityAlertActionPage />
            </Suspense>
        } />
        
        <Route path="/share/routine/:id" element={
            <Suspense fallback={<InitialLoadingSkeleton />}>
                <SharedRoutinePreview />
            </Suspense>
        } />

        <Route path="/" element={
            !isAuthenticated ? (
                isInstalledApp ? <Navigate to="/login" replace /> : (
                  <Suspense fallback={<LandingLoadingSkeleton />}>
                    <LandingPage onLogin={() => navigate('/login')} onRegister={() => navigate('/register')} />
                  </Suspense>
                )
            ) : (
                AuthenticatedAppContent
            )
        } />

        <Route path="/login" element={
            !isAuthenticated ? (
                <Suspense fallback={<InitialLoadingSkeleton />}>
                  <AuthScreens authView="login" setAuthView={(v) => navigate(`/${v}`, { state: location.state })} onBack={() => { if (window.history.length > 1) navigate(-1); else navigate('/'); }} />
                </Suspense>
            ) : (
                <Navigate to={location.state?.from || "/dashboard"} replace />
            )
        } />

        <Route path="/register" element={
            !isAuthenticated ? (
                <Suspense fallback={<InitialLoadingSkeleton />}>
                  <AuthScreens authView="register" setAuthView={(v) => navigate(`/${v}`, { state: location.state })} onBack={() => { if (window.history.length > 1) navigate(-1); else navigate('/'); }} />
                </Suspense>
            ) : (
                <Navigate to={location.state?.from || "/dashboard"} replace />
            )
        } />

        <Route path="/forgotPassword" element={
            !isAuthenticated ? (
                <Suspense fallback={<InitialLoadingSkeleton />}>
                  <AuthScreens authView="forgotPassword" setAuthView={(v) => navigate(`/${v}`, { state: location.state })} onBack={() => { if (window.history.length > 1) navigate(-1); else navigate('/'); }} />
                </Suspense>
            ) : (
                <Navigate to={location.state?.from || "/dashboard"} replace />
            )
        } />
         <Route path="/forgot-password" element={<Navigate to="/forgotPassword" replace />} />

        {/* Rutas autenticadas conocidas: si no hay sesión activa, redirigen a /login */}
        {[
          '/dashboard', '/workout', '/routines', '/nutrition', '/progress',
          '/social', '/hub', '/settings', '/profile', '/profile/:userId', '/appearance',
          '/support', '/socialLinks', '/challenges', '/physicalProfileEditor',
          '/adminPanel', '/adminNotifications', '/securityDashboard', '/trainerPanel', '/twoFactorSetup',
          '/notifications', '/asesoria', '/quickCardio', '/active-cardio',
          '/cardioDashboard', '/cardioRoutes', '/trainerClients', '/trainerChats', '/trainerRoutines', '/trainerExercises'
        ].map(p => (
          <Route
            key={p}
            path={p}
            element={isAuthenticated ? AuthenticatedAppContent : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />}
          />
        ))}

        {/* Catch-all: Si está autenticado, lo maneja la app. Si no está autenticado, muestra NotFoundPage con noindex para evitar Soft 404 en Googlebot */}
        <Route path="/*" element={
            isAuthenticated ? (
                AuthenticatedAppContent
            ) : (
                <NotFoundPage navigate={(route) => navigate(`/${route}`)} />
            )
        } />
      </Routes>
        </>
      )}
    </>
  );
}


