/* frontend/src/components/Sidebar.jsx */
import React, { useState, useEffect, Suspense } from 'react';
import { UserIcon } from '@heroicons/react/24/outline';
import { FaBrain, FaBell, FaChevronLeft, FaChevronRight, FaRightFromBracket, FaCirclePlay } from 'react-icons/fa6';
import useAppStore from '../store/useAppStore';
import { getFirstAvailableStoryTarget } from '../store/storySlice';
import { getUserRoleRingConfig } from '../utils/userRoleUtils';
import NetworkIndicatorBadge from './NetworkIndicatorBadge';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import AppModeSwitcherModal from './AppModeSwitcherModal';
import { APP_MODES, getHomeViewForMode, useAppMode } from '../utils/appMode';
import { Sparkles } from 'lucide-react';

const StoryViewer = lazyWithRetry(() => import('./StoryViewer'), 'storyViewer');
import AIInfoModal from './AIInfoModal';

const SidebarItem = ({ label, icon, isActive, onClick, onPreload, onIconClick, badgeCount, isRed, shouldTruncate, className = '', isCollapsed, badge, scaleIcon = true, disableTranslate = false }) => (
  <button
    onMouseEnter={onPreload}
    onTouchStart={onPreload}
    onClick={onClick}
    title={isCollapsed ? label : undefined}
    className={`flex items-center w-full rounded-2xl text-[15px] font-semibold transition-colors duration-200 group text-left overflow-hidden ${
      isCollapsed ? 'justify-center p-3.5' : 'px-4 py-3.5 gap-4'
    } ${className} ${
      isRed
        ? 'text-text-secondary hover:bg-red-500/10 hover:text-red-500'
        : isActive
        ? `liquid-glass-sidebar-active text-text-primary ${disableTranslate ? '' : 'translate-x-1'}`
        : `text-text-secondary hover:bg-black/5 dark:hover:bg-white/5 ${disableTranslate ? '' : 'hover:translate-x-1'}`
    }`}
  >
    <div 
        className={`relative flex items-center justify-center shrink-0 ${
          scaleIcon 
            ? `transition-transform duration-300 ${isActive ? 'scale-110' : 'group-hover:scale-110 active:scale-95'}` 
            : 'active:scale-95'
        }`} 
        style={{ color: isActive ? 'var(--color-accent)' : undefined }}
        onClick={(e) => {
            if (onIconClick) {
                e.stopPropagation();
                onIconClick();
            }
        }}
    >
      {typeof icon === 'function' ? icon(isActive) : icon}
      {badgeCount > 0 && (
        <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 bg-accent rounded-full border-[1.5px] border-bg-primary z-10 pointer-events-none" />
      )}
      {badgeCount === 0 && badge && (
        <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 bg-accent rounded-full border-[1.5px] border-bg-primary z-10 pointer-events-none">
          <span className="absolute inset-0 rounded-full bg-accent animate-ping opacity-75"></span>
        </span>
      )}
    </div>
    <span className={`transition-all duration-300 whitespace-nowrap ${isCollapsed ? 'max-w-0 opacity-0' : 'max-w-[250px] opacity-100'} ${shouldTruncate ? "truncate" : ""}`}>
      {label}
    </span>
  </button>
);

const Sidebar = ({ view, navigate, preloadView, navItems, userProfile, BACKEND_BASE_URL = '', handleLogoutClick, unreadCount = 0 }) => {
  const socialRequests = useAppStore(state => state.socialRequests);
  const myStories = useAppStore(state => state.myStories);
  const stories = useAppStore(state => state.stories);
  const socialFriends = useAppStore(state => state.socialFriends);
  const activeTheme = useAppStore(state => state.theme);
  const openStory = useAppStore(state => state.openStory);
  const isOnline = useAppStore(state => state.isOnline ?? true);
  const syncQueue = useAppStore(state => state.syncQueue || []);
  const isUnstableOrOffline = !isOnline || syncQueue.length > 0;
  
  const [viewingStory, setViewingStory] = useState(false);
  const [imgError, setImgError] = useState(false); 
  const [showAIModal, setShowAIModal] = useState(false);
  const [showModeSwitcher, setShowModeSwitcher] = useState(false);
  const { appMode, allowedModes } = useAppMode(userProfile);

  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem('sidebarCollapsed') === 'true';
  });

  const [aiRemaining, setAiRemaining] = useState(() => localStorage.getItem('ai_remaining_uses') || '5');
  const [aiLimit, setAiLimit] = useState(() => localStorage.getItem('ai_daily_limit') || '5');

  const hasStories = myStories && myStories.length > 0;
  const hasUnseen = hasStories && myStories.some(s => !s.viewed);
  const sidebarStoryTarget = getFirstAvailableStoryTarget({ userProfile, stories, myStories, socialFriends });

  useEffect(() => {
    const updateAILimits = () => {
      setAiRemaining(localStorage.getItem('ai_remaining_uses') || '5');
      setAiLimit(localStorage.getItem('ai_daily_limit') || '5');
    };

    window.addEventListener('storage', updateAILimits);
    window.addEventListener('focus', updateAILimits);
    window.addEventListener('ai_limit_updated', updateAILimits);

    return () => {
      window.removeEventListener('storage', updateAILimits);
      window.removeEventListener('focus', updateAILimits);
      window.removeEventListener('ai_limit_updated', updateAILimits);
    };
  }, []);

  const toggleSidebar = () => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    localStorage.setItem('sidebarCollapsed', newState.toString());
    window.dispatchEvent(new Event('sidebar_toggled'));
  };

  const getProfileIcon = () => {
    const imageUrl = userProfile?.profile_image_url?.startsWith('http')
      ? userProfile.profile_image_url
      : userProfile?.profile_image_url 
        ? `${BACKEND_BASE_URL}${userProfile.profile_image_url}` 
        : null;

    const InnerContent = (imageUrl && !imgError) ? (
      <img 
        key={imageUrl}
        src={imageUrl} 
        alt="Perfil" 
        className="w-full h-full object-cover rounded-full select-none pointer-events-none" 
        referrerPolicy="no-referrer"
        loading="eager"
        onError={() => {
            setImgError(true);
        }}
      />
    ) : (
      <div className="w-full h-full bg-bg-secondary flex items-center justify-center rounded-full">
        <UserIcon className={`text-text-secondary ${hasStories ? 'w-[18px] h-[18px]' : 'w-5 h-5'}`} />
      </div>
    );

    const roleConfig = getUserRoleRingConfig(userProfile, userProfile, activeTheme);

    if (hasStories && hasUnseen) {
      return (
        <div
          className="w-10 h-10 shrink-0 aspect-square relative select-none cursor-pointer"
          title={`${userProfile?.username || 'Perfil'} • ${roleConfig.title} • Historias sin ver`}
        >
          {/* Aro exterior de historia sin ver + separador para convivir con el aro de usuario */}
          <div className="absolute inset-0 rounded-full bg-accent shadow-md shadow-accent/40 animate-pulse-slow pointer-events-none" />
          <div className="absolute inset-[2px] rounded-full bg-bg-primary dark:bg-[#121214] pointer-events-none" />
          <div className={`absolute inset-[3.5px] rounded-full ${roleConfig.borderClass} ${roleConfig.glowClass} pointer-events-none`} />
          <div className="absolute inset-[5.5px] rounded-full bg-bg-primary dark:bg-[#121214] pointer-events-none" />
          <div className="absolute inset-[7px] rounded-full overflow-hidden bg-bg-secondary flex items-center justify-center">
            {InnerContent}
          </div>
          {isUnstableOrOffline && (
            <NetworkIndicatorBadge
              isOffline={!isOnline}
              pendingCount={syncQueue.length}
            />
          )}
        </div>
      );
    }

    return (
      <div 
        className="w-10 h-10 shrink-0 aspect-square relative select-none"
        title={`${userProfile?.username || 'Perfil'} • ${roleConfig.title}`}
      >
        <div className={`absolute inset-0 rounded-full ${roleConfig.borderClass} ${roleConfig.glowClass} pointer-events-none`} />
        <div className="absolute inset-[2px] rounded-full bg-bg-primary dark:bg-[#121214] pointer-events-none" />
        <div className="absolute inset-[4px] rounded-full overflow-hidden bg-bg-secondary flex items-center justify-center">
          {InnerContent}
        </div>
          {isUnstableOrOffline && (
            <NetworkIndicatorBadge
              isOffline={!isOnline}
              pendingCount={syncQueue.length}
            />
          )}
      </div>
    );
  };

  const isAILimitReached = parseInt(aiRemaining, 10) === 0;

  return (
    <>
        <Suspense fallback={null}>
            {viewingStory && userProfile && (
                <StoryViewer userId={userProfile.id} onClose={() => setViewingStory(false)} />
            )}

            {showAIModal && (
                <AIInfoModal onClose={() => setShowAIModal(false)} />
            )}
        </Suspense>

        <AppModeSwitcherModal
          visible={showModeSwitcher}
          onClose={() => setShowModeSwitcher(false)}
          userProfile={userProfile}
          onModeChanged={(nextMode) => navigate(getHomeViewForMode(nextMode, userProfile))}
        />

        <nav className={`hidden md:flex flex-col h-full relative z-40 liquid-glass-sidebar overflow-y-auto overflow-x-hidden transition-all duration-300 ease-in-out ${isCollapsed ? 'w-[88px] px-3 py-6' : 'w-64 lg:w-72 p-6'}`}>
        
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-start px-2'} mb-8 shrink-0`}>
            <button 
                onClick={() => navigate(getHomeViewForMode(appMode, userProfile))} 
                className={`flex items-center gap-3 transition-transform hover:scale-105 shrink-0 outline-none focus:outline-none ${isCollapsed ? 'w-fit' : 'w-full'}`}
                title="Ir al inicio"
            >
                <img src="/logo.webp" alt="Logo" className="h-9 w-9 object-contain drop-shadow-md shrink-0" />
                <h1 className={`text-lg lg:text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-text-primary to-text-secondary tracking-tight whitespace-nowrap transition-all duration-300 overflow-hidden ${isCollapsed ? 'max-w-0 opacity-0 hidden' : 'max-w-[250px] opacity-100'}`}>
                    Pro Fitness Glass
                </h1>
            </button>
        </div>

        <div className="flex flex-col gap-1 shrink-0">
            {navItems.filter(item => item.id !== 'profile').map(item => (
            <SidebarItem
                key={item.id}
                label={item.label}
                icon={item.icon}
                isActive={view === item.id}
                onPreload={() => preloadView && preloadView(item.id)}
                onClick={() => navigate(item.id)}
                badgeCount={item.id === 'social' ? (socialRequests?.received?.length || 0) : 0}
                isCollapsed={isCollapsed}
                badge={item.id === 'social' ? (item.badge || sidebarStoryTarget.hasUnseen) : item.badge}
            />
            ))}
        </div>

        <div className="mt-auto flex flex-col gap-1 shrink-0 pt-6">
            {allowedModes.length > 1 && (
                <button
                    type="button"
                    onClick={() => setShowModeSwitcher(true)}
                    title={isCollapsed ? `Modo: ${APP_MODES[appMode]?.label}` : 'Cambiar modo de vista'}
                    className={`flex items-center w-full rounded-2xl font-bold transition-all duration-300 overflow-hidden mb-2 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border border-glass-border text-text-primary ${
                        isCollapsed ? 'justify-center p-3.5' : 'px-4 py-3 gap-3'
                    }`}
                >
                    <Sparkles className="w-5 h-5 text-accent shrink-0" />
                    {!isCollapsed && (
                        <div className="flex flex-col items-start min-w-0 flex-1">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Modo activo</span>
                            <span className="text-xs font-extrabold truncate">{APP_MODES[appMode]?.label}</span>
                        </div>
                    )}
                </button>
            )}

            <button
                onClick={() => setShowAIModal(true)}
                title={isCollapsed ? `Créditos IA: ${aiRemaining}/${aiLimit}` : undefined}
                className={`flex items-center w-full rounded-2xl font-bold transition-all duration-300 overflow-hidden mb-3 ${
                    isCollapsed ? 'justify-center p-3.5' : 'px-4 py-3.5 gap-4'
                } ${
                    isAILimitReached
                        ? 'bg-bg-secondary text-text-muted border border-glass-border opacity-70 shadow-sm'
                        : 'bg-accent text-accent-contrast shadow-md shadow-accent/30 hover:shadow-accent/50 hover:scale-[1.02] border border-transparent'
                }`}
            >
                <div className="relative flex items-center justify-center shrink-0">
                    <FaBrain className={`w-5 h-5 ${isAILimitReached ? 'text-text-muted' : 'text-accent-contrast drop-shadow-md animate-pulse'}`} />
                </div>
                {!isCollapsed && (
                    <div className="flex flex-col items-start min-w-0">
                        <span className={`text-sm font-black tracking-wide truncate ${isAILimitReached ? '' : 'drop-shadow-md'}`}>
                            ENTRENADOR IA
                        </span>
                        <span className={`text-[10px] font-semibold opacity-90 truncate ${isAILimitReached ? '' : 'drop-shadow-md'}`}>
                            {aiRemaining} de {aiLimit} usos libres
                        </span>
                    </div>
                )}
            </button>



            {sidebarStoryTarget.userId != null && (
                <button
                    type="button"
                    onClick={() => openStory?.(sidebarStoryTarget.userId)}
                    title={isCollapsed ? `Historias (${sidebarStoryTarget.unseenUsers || sidebarStoryTarget.totalUsers || 1})` : undefined}
                    className={`flex items-center w-full rounded-2xl font-bold transition-all duration-300 overflow-hidden mb-1.5 ${
                        isCollapsed ? 'justify-center p-3.5' : 'px-4 py-3 gap-3'
                    } ${
                        sidebarStoryTarget.hasUnseen
                            ? 'bg-gradient-to-r from-accent/20 via-accent/10 to-transparent border border-accent/40 text-text-primary shadow-sm shadow-accent/20 hover:border-accent hover:scale-[1.01]'
                            : 'bg-bg-secondary/70 border border-glass-border text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                >
                    <div className="relative flex items-center justify-center shrink-0">
                        <FaCirclePlay className={`w-5 h-5 ${sidebarStoryTarget.hasUnseen ? 'text-accent' : 'text-text-secondary'}`} />
                        {sidebarStoryTarget.hasUnseen && isCollapsed && (
                            <span className="absolute -top-1.5 -right-1.5 px-1 min-w-[16px] h-4 flex items-center justify-center bg-accent text-accent-contrast rounded-full text-[9px] font-black shadow-sm">
                                {sidebarStoryTarget.unseenUsers || 1}
                            </span>
                        )}
                    </div>
                    {!isCollapsed && (
                        <>
                            <div className="flex flex-col items-start min-w-0 flex-1">
                                <span className="text-sm font-extrabold tracking-tight truncate">
                                    Historias
                                </span>
                                <span className={`text-[10px] font-semibold truncate ${sidebarStoryTarget.hasUnseen ? 'text-accent' : 'text-text-muted'}`}>
                                    {sidebarStoryTarget.hasUnseen
                                        ? `${sidebarStoryTarget.unseenUsers || 1} ${(sidebarStoryTarget.unseenUsers || 1) === 1 ? 'nueva por ver' : 'nuevas por ver'}`
                                        : `${sidebarStoryTarget.totalUsers || 1} ${(sidebarStoryTarget.totalUsers || 1) === 1 ? 'historia activa' : 'historias activas'}`
                                    }
                                </span>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${
                                sidebarStoryTarget.hasUnseen
                                    ? 'bg-accent text-accent-contrast shadow-sm'
                                    : 'bg-black/10 dark:bg-white/10 text-text-secondary'
                            }`}>
                                {sidebarStoryTarget.hasUnseen
                                    ? (sidebarStoryTarget.unseenUsers || 1)
                                    : (sidebarStoryTarget.totalUsers || 1)
                                }
                            </span>
                        </>
                    )}
                </button>
            )}

            <SidebarItem
                label="Notificaciones"
                icon={<FaBell className="w-5 h-5" />}
                isActive={view === 'notifications'}
                onPreload={() => preloadView && preloadView('notifications')}
                onClick={() => navigate('notifications')}
                badgeCount={unreadCount}
                isCollapsed={isCollapsed}
            />

            <SidebarItem
                label={isCollapsed ? "Expandir" : "Contraer"}
                icon={isCollapsed ? <FaChevronRight className="w-4 h-4" /> : <FaChevronLeft className="w-4 h-4" />}
                onClick={toggleSidebar}
                isCollapsed={isCollapsed}
                className="text-text-muted hover:text-text-primary mt-1"
            />

            <div className={`h-px bg-glass-border my-2 transition-all duration-300 ${isCollapsed ? 'mx-4' : 'mx-2'}`} />

            <SidebarItem
                label={userProfile?.username || 'Perfil'}
                icon={getProfileIcon()}
                isActive={view === 'profile'}
                onPreload={() => preloadView && preloadView('profile')}
                onClick={() => navigate('profile')}
                onIconClick={hasStories ? () => setViewingStory(true) : undefined}
                shouldTruncate={true}
                isCollapsed={isCollapsed}
                scaleIcon={false}
                disableTranslate={true}
            />

            <SidebarItem
                label="Cerrar Sesión"
                icon={<FaRightFromBracket className="w-5 h-5" />}
                onClick={handleLogoutClick}
                isRed
                isCollapsed={isCollapsed}
            />
        </div>
        </nav>
    </>
  );
};

export default Sidebar;








