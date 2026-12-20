import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { NativeTabs } from 'expo-router/native-tabs';
import { Tabs, useRouter, useSegments } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { selectFirstAvailableStoryTarget } from '@/store/storySlice';
import { getInactiveTabColor, getThemeSurfaceMode } from '@/constants/theme';
import { FloatingLiquidGlassTabBar } from '@/components/FloatingLiquidGlassTabBar';
import { hasUnseenChristmasMission } from '@/utils/christmasTheme';
import {
  getInitialTabNameForMode,
  getTabRouteForName,
  MODE_VISIBLE_TABS,
  useAppMode,
} from '@/utils/appMode';

const renderFloatingTabBar = (props: BottomTabBarProps) => <FloatingLiquidGlassTabBar {...props} />;

const ALL_TAB_DEFS: { name: string; title: string }[] = [
  { name: 'index', title: 'Dashboard' },
  { name: 'social', title: 'Comunidad' },
  { name: 'cardio-dashboard', title: 'Resumen' },
  { name: 'cardio-start', title: 'Cardio' },
  { name: 'cardio-routes', title: 'Rutas' },
  { name: 'nutrition', title: 'Nutrición' },
  { name: 'routines', title: 'Rutinas' },
  { name: 'trainer-clients', title: 'Clientes' },
  { name: 'trainer-chats', title: 'Asesorías' },
  { name: 'trainer-routines', title: 'Rutinas' },
  { name: 'admin-panel', title: 'Admin' },
  { name: 'admin-notifications', title: 'Alertas' },
  { name: 'admin-security', title: 'Seguridad' },
  { name: 'trainer-exercises', title: 'Ejercicios' },
  { name: 'hub', title: 'Menú' },
];

export default function AppTabs() {
  const router = useRouter();
  const segments = useSegments();
  const userProfile = useAppStore(state => state.userProfile);
  const userId = userProfile?.id;
  const syncChristmasMissionSeen = useAppStore(state => (state as any).syncChristmasMissionSeen);
  const { appMode, pendingModeTarget, clearPendingModeTarget } = useAppMode(userProfile);
  const visibleTabs = MODE_VISIBLE_TABS[appMode] || MODE_VISIBLE_TABS.normal;
  const visibleSet = useMemo(() => new Set(visibleTabs), [visibleTabs]);
  const lastRedirectKeyRef = useRef<string | null>(null);
  const [prewarmedModes, setPrewarmedModes] = useState<Record<string, boolean>>({});
  const isAndroidPrewarmed = Boolean(prewarmedModes[appMode]);

  // En Android, pre-montar en segundo plano las pestañas visibles del modo activo tras el primer renderizado
  // para que al tocar un icono la vista ya esté montada y cambie en el mismo frame que la gota.
  useEffect(() => {
    if (Platform.OS !== 'android' || isAndroidPrewarmed) return undefined;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        if (!cancelled) {
          setPrewarmedModes(prev => (prev[appMode] ? prev : { ...prev, [appMode]: true }));
        }
      }, 220);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (timer !== null) clearTimeout(timer);
    };
  }, [appMode, isAndroidPrewarmed]);

  useEffect(() => {
    if (userId) {
      syncChristmasMissionSeen?.(userId);
    }
  }, [userId, syncChristmasMissionSeen]);

  // Si arrancamos en frío o cambia el modo mientras hay una pestaña de otro modo (o compartida) enfocada,
  // sincronizar al instante a la pestaña destino tras montar el navegador del modo activo.
  useEffect(() => {
    if (segments[0] !== '(tabs)') return undefined;
    const currentTab = (segments[1] as string | undefined) || 'index';
    const targetFromSwitch =
      pendingModeTarget && pendingModeTarget.mode === appMode && visibleSet.has(pendingModeTarget.tab)
        ? pendingModeTarget.tab
        : null;
    const fallbackTab = !visibleSet.has(currentTab)
      ? getInitialTabNameForMode(appMode, userProfile)
      : null;
    const desiredTab = targetFromSwitch || fallbackTab;

    if (!desiredTab || currentTab === desiredTab) {
      lastRedirectKeyRef.current = null;
      if (targetFromSwitch && currentTab === targetFromSwitch) {
        clearPendingModeTarget(appMode);
      }
      return undefined;
    }

    const redirectKey = `${appMode}:${currentTab}->${desiredTab}`;
    if (lastRedirectKeyRef.current === redirectKey) return undefined;

    let cancelled = false;
    const frameId = requestAnimationFrame(() => {
      if (cancelled) return;
      lastRedirectKeyRef.current = redirectKey;
      router.replace(getTabRouteForName(desiredTab) as any);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
    };
  }, [appMode, clearPendingModeTarget, pendingModeTarget, router, segments, userProfile, visibleSet]);

  const orderedAndroidTabs = useMemo(() => {
    const byName = new Map(ALL_TAB_DEFS.map(tab => [tab.name, tab]));
    const visible = visibleTabs
      .map(name => byName.get(name))
      .filter((tab): tab is { name: string; title: string } => Boolean(tab));
    const hidden = ALL_TAB_DEFS.filter(tab => !visibleSet.has(tab.name));
    return [...visible, ...hidden];
  }, [visibleSet, visibleTabs]);

  if (Platform.OS === 'android') {
    return (
      <Tabs
        key={appMode}
        tabBar={renderFloatingTabBar}
        detachInactiveScreens={false}
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false,
          lazy: true,
          freezeOnBlur: false,
          animation: 'none',
          sceneStyle: {
            backgroundColor: 'transparent',
          },
          tabBarStyle: {
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: 'transparent',
            elevation: 0,
            shadowColor: 'transparent',
            shadowOpacity: 0,
            shadowRadius: 0,
            shadowOffset: { width: 0, height: 0 },
            borderTopWidth: 0,
          },
        }}
      >
        {orderedAndroidTabs.map(tab => {
          const isVisible = visibleSet.has(tab.name);
          return (
            <Tabs.Screen
              key={tab.name}
              name={tab.name}
              options={{
                title: tab.title,
                href: isVisible ? undefined : null,
                lazy: !isVisible || (!isAndroidPrewarmed && tab.name !== visibleTabs[0]),
              }}
            />
          );
        })}
      </Tabs>
    );
  }

  return <NativeAppTabs />;
}

function NativeAppTabs() {
  const colors = useAppColors();
  const activeTheme = useAppStore(state => state.theme);
  const userProfile = useAppStore(state => state.userProfile);
  const { appMode } = useAppMode(userProfile);
  const visibleTabs = MODE_VISIBLE_TABS[appMode] || MODE_VISIBLE_TABS.normal;
  const visibleSet = useMemo(() => new Set(visibleTabs), [visibleTabs]);

  const unlockedBadges = useAppStore(state => state.gamification?.unlockedBadges || []);
  const christmasMissionSeen = useAppStore(state => Boolean((state as any).christmasMissionSeen));
  const hubHighlights = useAppStore(state => (state as any).hubHighlights);
  const syncHubHighlights = useAppStore(state => (state as any).syncHubHighlights);
  const syncChristmasMissionSeen = useAppStore(state => (state as any).syncChristmasMissionSeen);
  const unreadChats = useAppStore(state => state.unreadChats);
  const adminReportsCount = useAppStore(state => (state as any).adminReportsCount || 0);
  const adminSecurityAlertCount = useAppStore(state => (state as any).adminSecurityAlertCount || 0);
  const notifications = useAppStore(state => (state as any).notifications || []);
  const token = useAppStore(state => state.token);
  const storyViewerId = useAppStore(state => state.storyViewerId);
  const storiesState = useAppStore(state => state.stories);
  const myStoriesState = useAppStore(state => state.myStories);
  const socialRequests = useAppStore(state => state.socialRequests);
  const hasUnseenStories = useMemo(
    () =>
      selectFirstAvailableStoryTarget({
        token,
        userProfile,
        storyViewerId,
        stories: storiesState,
        myStories: myStoriesState,
      }).hasUnseen,
    [token, userProfile, storyViewerId, storiesState, myStoriesState]
  );
  useEffect(() => {
    if (userProfile?.id) {
      syncHubHighlights?.(userProfile.id);
      syncChristmasMissionSeen?.(userProfile.id);
    }
  }, [userProfile?.id, syncHubHighlights, syncChristmasMissionSeen]);

  const isTrainerOrAdmin = ['trainer', 'admin'].includes(userProfile?.role);
  const hasUnseenHubItem =
    hubHighlights?.userId === userProfile?.id &&
    (hubHighlights.guiasSeen === false ||
      hubHighlights.tutorialsSeen === false ||
      hubHighlights.challengesSeen === false ||
      (!isTrainerOrAdmin && hubHighlights.asesoriaSeen === false));
  const showAdminSecurityBadge =
    userProfile?.role === 'admin' &&
    (adminSecurityAlertCount > 0 || notifications.some((n: any) => !n.is_read && n.type === 'security'));
  const showAdminPanelBadge = userProfile?.role === 'admin' && adminReportsCount > 0;
  const showHubBadge =
    Number(unreadChats) > 0 ||
    (appMode !== 'admin' && (showAdminSecurityBadge || showAdminPanelBadge)) ||
    hasUnseenHubItem ||
    hasUnseenChristmasMission(userProfile, unlockedBadges, christmasMissionSeen);
  const showSocialBadge =
    Boolean(hasUnseenStories) || (socialRequests?.received?.length || 0) > 0;
  const showTrainerChatsBadge = Number(unreadChats) > 0;
  const surfaceMode = getThemeSurfaceMode(activeTheme);
  const isDark = surfaceMode !== 'light';
  const inactiveInk = getInactiveTabColor(activeTheme, colors.text);

  // Blur effect y color de interfaz adaptados a cada tema en iOS
  const blurEffect = surfaceMode === 'oled'
    ? 'none'
    : (isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight');

  const nativeTriggers: Record<string, React.ReactNode> = {
    index: (
      <NativeTabs.Trigger key="index" name="index" hidden={!visibleSet.has('index')}>
        <NativeTabs.Trigger.Label>Dashboard</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house" }} md="home" />
      </NativeTabs.Trigger>
    ),
    social: (
      <NativeTabs.Trigger key="social" name="social" hidden={!visibleSet.has('social')}>
        <NativeTabs.Trigger.Label>Comunidad</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "person.2", selected: "person.2" }} md="group" />
        <NativeTabs.Trigger.Badge hidden={!showSocialBadge} selectedBackgroundColor={colors.tint}>
          {showSocialBadge ? '•' : undefined}
        </NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
    ),
    'cardio-dashboard': (
      <NativeTabs.Trigger key="cardio-dashboard" name="cardio-dashboard" hidden={!visibleSet.has('cardio-dashboard')}>
        <NativeTabs.Trigger.Label>Resumen</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "heart.text.square", selected: "heart.text.square" }} md="monitor_heart" />
      </NativeTabs.Trigger>
    ),
    'cardio-start': (
      <NativeTabs.Trigger key="cardio-start" name="cardio-start" hidden={!visibleSet.has('cardio-start')}>
        <NativeTabs.Trigger.Label>Cardio</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "figure.run", selected: "figure.run" }} md="directions_run" />
      </NativeTabs.Trigger>
    ),
    'cardio-routes': (
      <NativeTabs.Trigger key="cardio-routes" name="cardio-routes" hidden={!visibleSet.has('cardio-routes')}>
        <NativeTabs.Trigger.Label>Rutas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "map", selected: "map" }} md="route" />
      </NativeTabs.Trigger>
    ),
    nutrition: (
      <NativeTabs.Trigger key="nutrition" name="nutrition" hidden={!visibleSet.has('nutrition')}>
        <NativeTabs.Trigger.Label>Nutrición</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "fork.knife", selected: "fork.knife" }} md="restaurant" />
      </NativeTabs.Trigger>
    ),
    routines: (
      <NativeTabs.Trigger key="routines" name="routines" hidden={!visibleSet.has('routines')}>
        <NativeTabs.Trigger.Label>Rutinas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "dumbbell", selected: "dumbbell" }} md="fitness_center" />
      </NativeTabs.Trigger>
    ),
    'trainer-clients': (
      <NativeTabs.Trigger key="trainer-clients" name="trainer-clients" hidden={!visibleSet.has('trainer-clients')}>
        <NativeTabs.Trigger.Label>Clientes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "person.3", selected: "person.3" }} md="groups" />
      </NativeTabs.Trigger>
    ),
    'trainer-chats': (
      <NativeTabs.Trigger key="trainer-chats" name="trainer-chats" hidden={!visibleSet.has('trainer-chats')}>
        <NativeTabs.Trigger.Label>Asesorías</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "bubble.left.and.bubble.right", selected: "bubble.left.and.bubble.right" }} md="chat" />
        <NativeTabs.Trigger.Badge hidden={!showTrainerChatsBadge} selectedBackgroundColor={colors.tint}>
          {showTrainerChatsBadge ? '•' : undefined}
        </NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
    ),
    'trainer-routines': (
      <NativeTabs.Trigger key="trainer-routines" name="trainer-routines" hidden={!visibleSet.has('trainer-routines')}>
        <NativeTabs.Trigger.Label>Rutinas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "dumbbell", selected: "dumbbell" }} md="fitness_center" />
      </NativeTabs.Trigger>
    ),
    'admin-panel': (
      <NativeTabs.Trigger key="admin-panel" name="admin-panel" hidden={!visibleSet.has('admin-panel')}>
        <NativeTabs.Trigger.Label>Admin</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "person.badge.key", selected: "person.badge.key" }} md="admin_panel_settings" />
        <NativeTabs.Trigger.Badge hidden={!showAdminPanelBadge} selectedBackgroundColor={colors.tint}>
          {showAdminPanelBadge ? '•' : undefined}
        </NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
    ),
    'admin-notifications': (
      <NativeTabs.Trigger key="admin-notifications" name="admin-notifications" hidden={!visibleSet.has('admin-notifications')}>
        <NativeTabs.Trigger.Label>Alertas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "bell", selected: "bell" }} md="notifications" />
      </NativeTabs.Trigger>
    ),
    'admin-security': (
      <NativeTabs.Trigger key="admin-security" name="admin-security" hidden={!visibleSet.has('admin-security')}>
        <NativeTabs.Trigger.Label>Seguridad</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "lock.shield", selected: "lock.shield" }} md="security" />
        <NativeTabs.Trigger.Badge hidden={!showAdminSecurityBadge} selectedBackgroundColor={colors.tint}>
          {showAdminSecurityBadge ? '•' : undefined}
        </NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
    ),
    'trainer-exercises': (
      <NativeTabs.Trigger key="trainer-exercises" name="trainer-exercises" hidden={!visibleSet.has('trainer-exercises')}>
        <NativeTabs.Trigger.Label>Ejercicios</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "book", selected: "book" }} md="menu_book" />
      </NativeTabs.Trigger>
    ),
    hub: (
      <NativeTabs.Trigger key="hub" name="hub" hidden={!visibleSet.has('hub')}>
        <NativeTabs.Trigger.Label>Menú</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "safari", selected: "safari" }} md="explore" />
        <NativeTabs.Trigger.Badge hidden={!showHubBadge} selectedBackgroundColor={colors.tint}>
          {showHubBadge ? '•' : undefined}
        </NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
    ),
  };

  return (
    <NativeTabs
      key={appMode}
      sidebarAdaptable={false}
      tintColor={colors.tint}
      indicatorColor="transparent"
      disableIndicator={true}
      rippleColor="transparent"
      backgroundColor={colors.tabBar}
      blurEffect={blurEffect}
      disableTransparentOnScrollEdge={true}
      shadowColor="transparent"
      iconColor={{
        default: inactiveInk,
        selected: colors.tint,
      }}
      labelStyle={{
        default: { color: inactiveInk },
        selected: { color: colors.tint },
      }}
    >
      {visibleTabs.map(name => nativeTriggers[name]).filter(Boolean)}
    </NativeTabs>
  );
}
