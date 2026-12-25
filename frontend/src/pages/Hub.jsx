/* frontend/src/pages/Hub.jsx */
import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  FaChartLine,
  FaGear,
  FaTrophy,
  FaChevronRight,
  FaPalette,
  FaHeadset,
  FaShareNodes,
  FaChalkboardUser,
  FaComments,
  FaShieldHalved,
  FaNewspaper,
  FaBookOpen,
  FaHeart,
  FaSliders,
  FaMugHot,
  FaQrcode
} from 'react-icons/fa6';
import AppRatingModal from '../components/AppRatingModal';
import GymPassModal from '../components/GymPassModal';
import { loadGymPasses } from '../utils/gymPassStorage';
import GlassCard from '../components/GlassCard';
import useAppStore from '../store/useAppStore';
import HubTourGuide from '../components/HubTourGuide';
import apiClient from '../services/apiClient';
import TutorialsCenter from '../components/TutorialsCenter';
import { preloadViewChunk } from '../App';
import { TUTORIAL_COMPLETION_ACTIONS } from '../data/tutorials';
import { hasUnseenChristmasMission } from '../utils/christmasTheme';
import AppModeSwitcherModal from '../components/AppModeSwitcherModal';
import { APP_MODES, getHomeViewForMode, isModeAllowedForUser, useAppMode } from '../utils/appMode';
import { readSecurityBadgeState } from '../utils/securityBadges';
const CoachingPromoModal = lazy(() => import('../components/CoachingPromoModal'));

const HubButton = ({ id, icon: Icon, title, description, onClick, onPreload, isComingSoon, badge, badgeLabel, highlight = false }) => (
  <button 
    id={id}
    onClick={onClick}
    onMouseEnter={onPreload}
    onTouchStart={onPreload}
    disabled={isComingSoon}
    style={{ touchAction: 'manipulation' }}
    className={`w-full flex items-center justify-between p-4 glass rounded-2xl transition-all duration-300 touch-manipulation select-none ${highlight ? 'border-accent ring-2 ring-accent/60 shadow-lg shadow-accent/20' : ''} ${isComingSoon ? 'opacity-60 cursor-not-allowed' : 'active:scale-95 hover:bg-glass-border/30'}`}
  >
    <div className="flex items-center gap-4">
      <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${highlight ? 'bg-accent text-accent-contrast shadow-md shadow-accent/30' : 'bg-accent/10 text-accent'}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="text-left">
        <h3 className="text-[17px] font-bold text-text-primary flex items-center gap-2">
          {title}
          {isComingSoon && (
            <span className="text-[10px] font-bold uppercase tracking-wider bg-accent/20 text-accent px-2 py-0.5 rounded-full">
              Pronto
            </span>
          )}
          {highlight && !isComingSoon ? (
            <span className="rounded-full bg-accent px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-accent-contrast shadow-sm">Pulsa aquí</span>
          ) : badgeLabel && !isComingSoon ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 border border-accent/30 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-accent">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
              {badgeLabel}
            </span>
          ) : badge && !isComingSoon && (
            <span className="inline-block w-2.5 h-2.5 shrink-0 bg-accent rounded-full animate-pulse shadow-[0_0_8px_rgba(0,0,0,0.5)] dark:shadow-[0_0_8px_rgba(255,255,255,0.3)] mt-0.5 relative">
              <span className="absolute inset-0 rounded-full bg-accent animate-ping opacity-75"></span>
            </span>
          )}
        </h3>
        {description && (
          <p className="text-[13px] font-medium text-text-secondary mt-0.5">
            {description}
          </p>
        )}
      </div>
    </div>
    <FaChevronRight className="w-4 h-4 text-text-muted shrink-0" />
  </button>
);

export default function Hub({ setView }) {
  const userProfile = useAppStore(state => state.userProfile);
  const unlockedBadges = useAppStore(state => state.gamification?.unlockedBadges || []);
  const unreadChats = useAppStore(state => state.unreadChats);
  const adminReportsCount = useAppStore(state => state.adminReportsCount || 0);
  const adminSecurityAlertCount = useAppStore(state => state.adminSecurityAlertCount || 0);
  const notifications = useAppStore(state => state.notifications || []);
  const hasAdminSecurityAlert =
    userProfile?.role === 'admin' &&
    (adminSecurityAlertCount > 0 || notifications.some(n => !n.is_read && n.type === 'security'));
  const [visitedChallenges, setVisitedChallenges] = React.useState(true);
  const [visitedAsesoria, setVisitedAsesoria] = React.useState(true);
  const [visitedGuias, setVisitedGuias] = React.useState(true);
  const [showChristmasMissionDot, setShowChristmasMissionDot] = useState(false);
  const [showCoachingPromo, setShowCoachingPromo] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [showTutorials, setShowTutorials] = useState(false);
  const [hasOpenedTutorials, setHasOpenedTutorials] = useState(false);
  const [showModeSwitcher, setShowModeSwitcher] = useState(false);
  const [showGymPass, setShowGymPass] = useState(false);
  const [gymPassCount, setGymPassCount] = useState(0);
  const [visitedGymPass, setVisitedGymPass] = useState(true);
  const [hasUnseenSecurity, setHasUnseenSecurity] = useState(false);
  const { appMode, allowedModes, setAppMode } = useAppMode(userProfile);

  useEffect(() => {
    setGymPassCount(loadGymPasses(userProfile?.id).length);
    if (userProfile?.id) {
      setVisitedGymPass(localStorage.getItem(`visited_gym_pass_v1_${userProfile.id}`) === 'true');
    }
  }, [userProfile?.id]);

  const handleOpenGymPass = () => {
    if (userProfile?.id) {
      localStorage.setItem(`visited_gym_pass_v1_${userProfile.id}`, 'true');
    }
    setVisitedGymPass(true);
    window.dispatchEvent(new Event('hub-badges-updated'));
    setShowGymPass(true);
  };

  useEffect(() => {
    if (sessionStorage.getItem('open_gym_pass_on_hub') === '1') {
      sessionStorage.removeItem('open_gym_pass_on_hub');
      handleOpenGymPass();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!userProfile?.id) return;
    setHasOpenedTutorials(localStorage.getItem(`tutorials_opened_from_hub_${userProfile.id}`) === 'true');
  }, [userProfile?.id]);

  const handleOpenTutorials = () => {
    if (userProfile?.id) {
      localStorage.setItem(`tutorials_opened_from_hub_${userProfile.id}`, 'true');
    }
    setHasOpenedTutorials(true);
    setShowTutorials(true);
    window.dispatchEvent(new Event('hub-badges-updated'));
  };

  useEffect(() => {
    if (sessionStorage.getItem('open_tutorials_on_hub') === 'true') {
      sessionStorage.removeItem('open_tutorials_on_hub');
      setShowTutorials(true);
    }
  }, []);

  const startTutorial = (tutorial) => {
    const store = useAppStore.getState();
    const completionAction = TUTORIAL_COMPLETION_ACTIONS[tutorial.id];
    if (completionAction && store[completionAction]) store[completionAction]();
    if (tutorial.id === 'routines') {
      localStorage.setItem('routinesForceTab', 'myRoutines');
      localStorage.setItem('routinesSelectedFolder', 'all');
    }
    if (Array.isArray(tutorial.modeViews) && tutorial.modeViews.length > 0 && !tutorial.modeViews.includes(appMode)) {
      const targetMode = tutorial.modeViews.find((m) => isModeAllowedForUser(m, userProfile));
      if (targetMode) setAppMode(targetMode);
    }
    setShowTutorials(false);
    setView(tutorial.view, { tutorialId: tutorial.id, returnToHub: true });
  };

  React.useEffect(() => {
    if (userProfile?.id) {
      const syncBadges = () => {
        setVisitedChallenges(localStorage.getItem(`visited_challenges_v2_${userProfile.id}`) === 'true');
        setVisitedAsesoria(localStorage.getItem(`visited_asesoria_${userProfile.id}`) === 'true');
        setVisitedGuias(localStorage.getItem(`visited_guias_${userProfile.id}`) === 'true');
        setShowChristmasMissionDot(hasUnseenChristmasMission(userProfile, unlockedBadges));
        setHasUnseenSecurity(readSecurityBadgeState(userProfile.id).hasUnseen);
      };
      syncBadges();
      window.addEventListener('hub-badges-updated', syncBadges);

      if (!['trainer', 'admin'].includes(userProfile?.role)) {
        const hasSeen = localStorage.getItem(`coaching_promo_seen_v2_${userProfile.id}`);
        if (!hasSeen) {
          setShowCoachingPromo(true);
        }
      }

      if (userProfile?.role === 'admin') {
        preloadViewChunk('adminPanel');
      }

      return () => window.removeEventListener('hub-badges-updated', syncBadges);
    }
  }, [userProfile, userProfile?.id, userProfile?.role, unlockedBadges]);

  const handleCloseCoachingPromo = () => {
    setShowCoachingPromo(false);
    if (userProfile?.id) {
      localStorage.setItem(`coaching_promo_seen_v2_${userProfile.id}`, 'true');
    }
  };

  return (
    <div className="w-full h-full pb-[calc(var(--safe-bottom)+90px)] animate-fade-in custom-scrollbar">
      <Helmet>
        <title>Menú - Pro Fitness Glass</title>
      </Helmet>
      
      <div className="px-4 py-6 max-w-4xl mx-auto space-y-6">
        
        {/* Banner Hero */}
        <div className="relative w-full h-40 sm:h-48 rounded-3xl overflow-hidden shadow-xl mb-8 group select-none">
          <img 
            src="https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80" 
            alt="Explorar" 
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 pointer-events-none z-0"
            draggable="false"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent pointer-events-none z-10"></div>
          
          <div className="absolute bottom-0 left-0 p-5 w-full pointer-events-none z-20">
            <h1 className="text-3xl font-extrabold text-white drop-shadow-md">
              Explorar
            </h1>
            <p className="text-sm font-medium text-white/90 mt-1 max-w-sm drop-shadow-sm">
              Tu centro de control. Descubre retos, ajusta tu perfil y analiza todo tu progreso en un solo lugar.
            </p>
          </div>
        </div>

        {/* Grid de Accesos Directos */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

          {allowedModes.length > 1 && (
            <HubButton
              id="hub-app-mode"
              icon={FaSliders}
              title={`Modo: ${APP_MODES[appMode]?.label || 'Vista Normal'}`}
              description="Cambia de vista al instante según tu enfoque"
              onClick={() => setShowModeSwitcher(true)}
            />
          )}

          <HubButton
            id="hub-tutorials"
            icon={FaBookOpen}
            title="Tutoriales"
            description="Guías visuales de cada sección"
            onClick={handleOpenTutorials}
            badge={!hasOpenedTutorials}
            highlight={!hasOpenedTutorials}
          />
          
          <HubButton 
            id="hub-progress"
            onPreload={() => preloadViewChunk('progress')}
            icon={FaChartLine}
            title="Tu Progreso"
            description="Estadísticas, RM y volumen"
            onClick={() => setView('progress')}
          />

          <HubButton
            id="hub-gym-pass"
            icon={FaQrcode}
            title="Pase de Gym"
            description={gymPassCount > 0 ? `${gymPassCount} ${gymPassCount === 1 ? 'pase guardado' : 'pases guardados'} offline` : 'Guarda tu QR o código de barras'}
            onClick={handleOpenGymPass}
            badge={!visitedGymPass}
            highlight={!visitedGymPass}
          />
          
          {!['trainer', 'admin'].includes(userProfile?.role) && (
              <HubButton 
                id="hub-asesoria"
                onPreload={() => preloadViewChunk('asesoria')}
                icon={FaComments}
                title="Asesoría"
                description="Habla con tu entrenador"
                onClick={() => {
                  localStorage.setItem(`visited_asesoria_${userProfile?.id}`, 'true');
                  setVisitedAsesoria(true);
                  window.dispatchEvent(new Event('hub-badges-updated'));
                  setView('asesoria');
                }}
                badge={!visitedAsesoria || unreadChats > 0}
                highlight={!visitedAsesoria || unreadChats > 0}
              />
          )}

          <HubButton 
            id="hub-challenges"
            onPreload={() => preloadViewChunk('challenges')}
            icon={FaTrophy}
            title="Retos y Misiones"
            description="Gana +1.000 XP para ambos y recompensas"
            onClick={() => {
              if (userProfile?.id) {
                localStorage.setItem(`visited_challenges_v2_${userProfile.id}`, 'true');
              }
              setVisitedChallenges(true);
              window.dispatchEvent(new Event('hub-badges-updated'));
              setView('challenges');
            }}
            badge={!visitedChallenges || showChristmasMissionDot}
          />

          <HubButton 
            id="hub-appearance"
            onPreload={() => preloadViewChunk('appearance')}
            icon={FaPalette}
            title="Apariencia"
            description="4 temas exclusivos, acentos y colores"
            onClick={() => setView('appearance')}
          />

          <HubButton 
            icon={FaShareNodes}
            onPreload={() => preloadViewChunk('socialLinks')}
            title="Nuestras Redes"
            description="Instagram, TikTok y YouTube"
            onClick={() => setView('socialLinks')}
          />

          <HubButton
            id="hub-guides"
            onPreload={() => preloadViewChunk('guias')}
            icon={FaMugHot}
            title="Guías Científicas"
            description="Protocolo cafeína (-50%), creatina y descansos"
            onClick={() => {
              if (userProfile?.id) {
                localStorage.setItem(`visited_guias_${userProfile.id}`, 'true');
              }
              setVisitedGuias(true);
              window.dispatchEvent(new Event('hub-badges-updated'));
              setView('guias');
            }}
            badge={!visitedGuias}
          />

          <HubButton 
            id="hub-news"
            onPreload={() => preloadViewChunk('noticias')}
            icon={FaNewspaper}
            title="Noticias y Artículos"
            description="Ciencia, nutrición y novedades"
            onClick={() => setView('noticias')}
          />
          <HubButton 
            icon={FaHeadset}
            onPreload={() => preloadViewChunk('support')}
            title="Soporte"
            description="Ayuda, descargas y app info"
            onClick={() => setView('support')}
          />

          <HubButton 
            id="hub-settings"
            onPreload={() => preloadViewChunk('settings')}
            icon={FaGear}
            title="Ajustes"
            description="Cuenta, privacidad y notificaciones"
            onClick={() => setView('settings')}
            badge={hasUnseenSecurity}
            badgeLabel={hasUnseenSecurity ? 'Nuevo' : undefined}
          />

          {(userProfile?.role === 'admin' || userProfile?.role === 'trainer') && (
            <HubButton 
              id="hub-trainer-panel"
              onPreload={() => preloadViewChunk('trainerPanel')}
              icon={FaChalkboardUser}
              title="Panel de Entrenador"
              description="Gestión de clientes y cuestionarios"
              onClick={() => setView('trainerPanel')}
              badge={unreadChats > 0}
            />
          )}

          {userProfile?.role === 'admin' && appMode !== 'admin' && (
            <HubButton 
              id="hub-admin-panel"
              onPreload={() => preloadViewChunk('adminPanel')}
              icon={FaShieldHalved}
              title="Panel Admin"
              description="Gestión de usuarios y sistema"
              onClick={() => setView('adminPanel')}
              badge={hasAdminSecurityAlert || adminReportsCount > 0}
            />
          )}

        </div>

        <button 
          onClick={() => setShowRating(true)}
          className="w-full mt-6 bg-gradient-to-r from-accent to-purple-500 text-accent-contrast p-5 rounded-[24px] flex items-center justify-between transition-all active:scale-95 shadow-[0_8px_30px_var(--color-accent-transparent)] group relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity"></div>
          <div className="flex flex-col text-left relative z-10">
            <span className="font-black text-lg md:text-xl">¿Qué nota nos pones?</span>
            <span className="text-sm font-medium opacity-90 mt-1">Danos feedback. Prometemos leerlo mientras descansamos entre series.</span>
          </div>
          <div className="bg-black/10 p-3 rounded-full group-hover:scale-110 transition-transform relative z-10 shrink-0">
            <FaHeart className="w-6 h-6 sm:w-8 sm:h-8" />
          </div>
        </button>

        {showRating && (
          <AppRatingModal 
            visible={showRating} 
            onClose={() => setShowRating(false)} 
            bottomSheet={true}
          />
        )}
        
        {showCoachingPromo && (
          <Suspense fallback={null}>
            <CoachingPromoModal onClose={handleCloseCoachingPromo} />
          </Suspense>
        )}
        {showTutorials && (
          <TutorialsCenter
            userRole={userProfile?.role}
            currentMode={appMode}
            onClose={() => setShowTutorials(false)}
            onStart={startTutorial}
          />
        )}
        <HubTourGuide />
        <AppModeSwitcherModal
          visible={showModeSwitcher}
          onClose={() => setShowModeSwitcher(false)}
          userProfile={userProfile}
          onModeChanged={(nextMode) => setView(getHomeViewForMode(nextMode, userProfile), { fromModeSwitch: true })}
        />
        <GymPassModal
          isOpen={showGymPass}
          onClose={() => setShowGymPass(false)}
          userId={userProfile?.id}
          onPassesChange={(count) => setGymPassCount(count)}
        />
      </div>
    </div>
  );
}
