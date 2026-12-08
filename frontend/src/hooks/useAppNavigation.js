/* frontend/src/hooks/useAppNavigation.js */
import { useState, useCallback, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { getPushView } from '../config/pushRoutes';

const PATH_TO_VIEW = {
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/progress': 'progress',
  '/routines': 'routines',
  '/workout': 'workout',
  '/nutrition': 'nutrition',
  '/social': 'social',
  '/hub': 'hub',
  '/quickCardio': 'quickCardio',
  '/active-cardio': 'active-cardio',
  '/settings': 'settings',
  '/appearance': 'appearance',
  '/support': 'support',
  '/socialLinks': 'socialLinks',
  '/challenges': 'challenges',
  '/physicalProfileEditor': 'physicalProfileEditor',
  '/profile': 'profile',
  '/adminPanel': 'adminPanel',
  '/adminNotifications': 'adminNotifications',
  '/securityDashboard': 'securityDashboard',
  '/trainerPanel': 'trainerPanel',
  '/trainerClients': 'trainerClients',
  '/trainerChats': 'trainerChats',
  '/trainerRoutines': 'trainerRoutines',
  '/trainerExercises': 'trainerExercises',
  '/cardioDashboard': 'cardioDashboard',
  '/cardioRoutes': 'cardioRoutes',
  '/twoFactorSetup': 'twoFactorSetup',
  '/notifications': 'notifications',
  '/asesoria': 'asesoria',
  '/guias': 'guias',
  '/privacy': 'privacyPolicy',
  '/cookies': 'privacyPolicy',
  '/politica-cookies': 'privacyPolicy',
  '/politica-de-cookies': 'privacyPolicy',
  '/terms': 'terms',
  '/aviso-legal': 'legalNotice',
  '/legal': 'legalNotice',
};

const VALID_PATHS = new Set([
  '/login', '/register', '/forgot-password', '/forgotPassword', '/reset-password', '/resetPassword',
  '/calculadora-1rm', '/calculadora-calorias-macros', '/ejercicios', '/sobre-nosotros', '/faq',
  '/noticias',
  ...Object.keys(PATH_TO_VIEW),
]);

function resolveViewFromPath(path) {
  if (!path) return null;
  if (path.match(/^\/profile\/(\d+)$/)) return 'publicProfile';
  if (path.startsWith('/noticias')) return 'noticias';
  if (path.startsWith('/ejercicios')) return 'ejercicios';
  if (path.startsWith('/rutinas')) return 'rutinas';
  const pushView = getPushView(path);
  if (pushView) return pushView;
  return PATH_TO_VIEW[path] || null;
}

export const useAppNavigation = (navigateRouter) => {
  const { pathname } = useLocation();

  // 1. Inicialización de estado
  const [view, setView] = useState(() => {
    // PRIORIDAD 0: Recuperar sesión activa de cardio si existe en localStorage
    const savedSession = localStorage.getItem('active_cardio_session');
    if (savedSession) {
      try {
        const parsed = JSON.parse(savedSession);
        if (parsed && parsed.status !== 'finished') {
          return 'active-cardio';
        }
      } catch (e) {
        console.error('Error parseando sesión guardada', e);
      }
    }

    const path = window.location.pathname;

    if (
      !VALID_PATHS.has(path) &&
      !path.match(/^\/profile\/\d+$/) &&
      !path.startsWith('/share/routine/') &&
      !path.startsWith('/noticias') &&
      !path.startsWith('/ejercicios') &&
      !path.startsWith('/rutinas')
    ) {
      return 'not-found';
    }

    if (path !== '/') {
      const resolved = resolveViewFromPath(path);
      if (resolved) return resolved;
    }

    try {
      const pendingTarget = sessionStorage.getItem('pfg_pending_target_view');
      if (pendingTarget) {
        sessionStorage.removeItem('pfg_pending_target_view');
        return pendingTarget;
      }
    } catch (_) {}

    const savedView = localStorage.getItem('lastView');
    return savedView || 'dashboard';
  });

  // 2. Estado para parámetros
  const [navParams, setNavParams] = useState(() => {
    const savedSession = localStorage.getItem('active_cardio_session');
    if (savedSession) {
      try {
        const parsed = JSON.parse(savedSession);
        if (parsed && parsed.activityId) {
          return { activityId: parsed.activityId };
        }
      } catch { /* ignore */ }
    }

    const path = window.location.pathname;
    const profileMatch = path.match(/^\/profile\/(\d+)$/);
    if (profileMatch) {
      return { userId: profileMatch[1] };
    }

    return window.history.state?.usr?.params ?? window.history.state?.params ?? {};
  });

  const [previousView, setPreviousView] = useState(null);
  const viewStackRef = useRef([]);
  const mainContentRef = useRef(null);
  const isNavigatingRef = useRef(false);

  // Reiniciar historial interno al cambiar explícitamente de modo (Admin <-> Normal <-> Trainer <-> Cardio)
  // para evitar que pulsar atrás devuelva al modo anterior inadvertidamente.
  useEffect(() => {
    const handleModeReset = () => {
      viewStackRef.current = [];
      setPreviousView(null);
    };
    window.addEventListener('pfg_app_mode_changed', handleModeReset);
    return () => window.removeEventListener('pfg_app_mode_changed', handleModeReset);
  }, []);

  // --- SEGURIDAD ANTI-REDIRECCIÓN ---
  useEffect(() => {
    if (isNavigatingRef.current) {
      isNavigatingRef.current = false;
      return;
    }
    const path = window.location.pathname;
    const profileMatch = path.match(/^\/profile\/(\d+)$/);

    const savedSession = localStorage.getItem('active_cardio_session');
    if (savedSession && view !== 'active-cardio') {
      try {
        const parsed = JSON.parse(savedSession);
        if (parsed.status !== 'finished') {
          setView('active-cardio');
          setNavParams({ activityId: parsed.activityId });
          return;
        }
      } catch { /* ignore */ }
    }

    if (profileMatch) {
      if (view !== 'publicProfile' || navParams.userId !== profileMatch[1]) {
        setView('publicProfile');
        setNavParams({ userId: profileMatch[1] });
      }
      return;
    }

    if (path === '/settings') {
      if (view !== 'settings') setView('settings');
      const searchHighlight = new URLSearchParams(window.location.search).get('highlight');
      if (searchHighlight) {
        setNavParams((prev) => ({ ...prev, highlight: searchHighlight }));
      }
      return;
    }

    if (path === '/') return;

    const resolved = resolveViewFromPath(path);
    if (resolved && resolved !== view) {
      setView(resolved);
    }
  }, [view, navParams.userId]);

  useEffect(() => {
    const target = getPushView(pathname);
    if (target) setView(target);
  }, [pathname]);

  // Función de navegación principal
  const navigate = useCallback((viewName, options = {}) => {
    isNavigatingRef.current = true;
    const {
      fromModeSwitch = false,
      replace = false,
      skipStackPush = false,
      ...cleanOptions
    } = options;

    if (cleanOptions.forceTab) {
      localStorage.setItem('routinesForceTab', cleanOptions.forceTab);
    }

    setNavParams(cleanOptions);

    let newPath = '/';
    switch (viewName) {
      case 'dashboard': newPath = '/dashboard'; break;
      case 'publicProfile': {
        const targetId = cleanOptions.userId || navParams.userId;
        if (targetId) newPath = `/profile/${targetId}`;
        break;
      }
      case 'active-cardio': {
        newPath = '/active-cardio';
        break;
      }
      case 'privacyPolicy': {
        newPath = '/privacy';
        break;
      }
      case 'legalNotice': {
        newPath = '/aviso-legal';
        break;
      }
      default: newPath = `/${viewName}`; break;
    }

    const sectionView = ['settings', 'adminPanel', 'progress'].includes(viewName);
    if (viewName === 'settings' && cleanOptions.highlight) newPath += `?highlight=${encodeURIComponent(cleanOptions.highlight)}`;
    if ((viewName === 'adminPanel' || viewName === 'progress') && cleanOptions.section) newPath += `?section=${encodeURIComponent(cleanOptions.section)}`;
    if (viewName === 'notifications' && cleanOptions.notice) newPath += `?notice=${encodeURIComponent(cleanOptions.notice)}`;
    if (viewName === 'social' && cleanOptions.tab) {
      const params = new URLSearchParams({ tab: cleanOptions.tab });
      if (cleanOptions.highlight) params.set('highlight', cleanOptions.highlight);
      newPath += `?${params}`;
    }
    const currentPath = window.location.pathname + (sectionView || viewName === 'notifications' || cleanOptions.tab ? window.location.search : '');

    const needsNavigation =
      view !== viewName ||
      (viewName === 'publicProfile' && cleanOptions.userId !== navParams.userId) ||
      currentPath !== newPath;

    if (fromModeSwitch) {
      viewStackRef.current = [];
      setPreviousView(null);
    } else if (!skipStackPush && view && view !== viewName) {
      const lastEntry = viewStackRef.current[viewStackRef.current.length - 1];
      if (!lastEntry || lastEntry.view !== view) {
        viewStackRef.current = [...viewStackRef.current.slice(-24), { view, params: navParams }];
      }
    }

    if (needsNavigation) {
      if (!fromModeSwitch && !skipStackPush) {
        setPreviousView(view);
      }
      setView(viewName);

      if (currentPath !== newPath) {
        const routerOpts = {
          state: { view: viewName, params: cleanOptions },
          ...(replace || fromModeSwitch ? { replace: true } : {}),
        };
        if (navigateRouter && typeof navigateRouter === 'function') {
          navigateRouter(newPath, routerOpts);
        } else if (replace || fromModeSwitch) {
          window.history.replaceState({ view: viewName, params: cleanOptions }, '', newPath);
        } else {
          window.history.pushState({ view: viewName, params: cleanOptions }, '', newPath);
        }
      }
    }
  }, [view, navParams, navigateRouter]);

  const goBack = useCallback((fallbackView = 'dashboard') => {
    if (navParams?.returnView && navParams.returnView !== view) {
      navigate(navParams.returnView, { ...(navParams.returnParams || {}), skipStackPush: true });
      return;
    }

    const stack = viewStackRef.current;
    while (stack.length > 0) {
      const prev = stack.pop();
      if (prev && prev.view && prev.view !== view) {
        setPreviousView(stack[stack.length - 1]?.view ?? null);
        navigate(prev.view, { ...(prev.params || {}), skipStackPush: true });
        return;
      }
    }

    const target = fallbackView && fallbackView !== view ? fallbackView : 'dashboard';
    setPreviousView(null);
    navigate(target, { skipStackPush: true });
  }, [navParams, navigate, view]);

  const handleBackFromPolicy = useCallback(() => {
    goBack('dashboard');
  }, [goBack]);

  const handleCancelProfile = useCallback(() => {
    goBack('dashboard');
  }, [goBack]);

  const handleShowPolicy = useCallback((target = 'privacy') => {
    if (typeof window !== 'undefined' && target === 'cookies') {
      window.location.hash = 'cookies';
    }
    navigate('privacyPolicy');
  }, [navigate]);

  useEffect(() => {
    if (view !== 'privacyPolicy' && view !== 'publicProfile' && view !== 'active-cardio') {
      localStorage.setItem('lastView', view);
    }
  }, [view]);

  // Manejo de botones Atrás/Adelante del navegador
  useEffect(() => {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
    const handlePopState = (event) => {
      const path = window.location.pathname;
      const profileMatch = path.match(/^\/profile\/(\d+)$/);

      const params = event.state?.usr?.params ?? event.state?.params;
      if (params || ['/settings', '/adminPanel', '/progress'].includes(path)) {
        setNavParams(params ?? {});
      }

      if (profileMatch) {
        setView('publicProfile');
        setNavParams((prev) => ({ ...prev, userId: profileMatch[1] }));
      } else if (path === '/settings') {
        setView('settings');
        const searchHighlight = new URLSearchParams(window.location.search).get('highlight');
        if (searchHighlight) {
          setNavParams((prev) => ({ ...prev, highlight: searchHighlight }));
        }
      } else {
        const resolved = resolveViewFromPath(path);
        setView(resolved || 'dashboard');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return {
    view,
    setView,
    navParams,
    previousView,
    mainContentRef,
    navigate,
    goBack,
    handleBackFromPolicy,
    handleCancelProfile,
    handleShowPolicy
  };
};
