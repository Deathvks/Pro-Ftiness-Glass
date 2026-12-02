import React, { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { NativeTabs } from 'expo-router/native-tabs';
import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { selectFirstAvailableStoryTarget } from '@/store/storySlice';
import { getInactiveTabColor, getThemeSurfaceMode } from '@/constants/theme';
import { FloatingLiquidGlassTabBar } from '@/components/FloatingLiquidGlassTabBar';
import { hasUnseenChristmasMission } from '@/utils/christmasTheme';
import { useAppMode, type AppModeId } from '@/utils/appMode';

const renderFloatingTabBar = (props: BottomTabBarProps) => <FloatingLiquidGlassTabBar {...props} />;
const TAB_PRELOAD_STEP_MS = 180;

const MODE_VISIBLE_TABS: Record<AppModeId, readonly string[]> = {
  normal: ['index', 'social', 'nutrition', 'routines', 'hub'],
  cardio: ['cardio-dashboard', 'cardio-start', 'cardio-routes', 'nutrition', 'hub'],
  trainer: ['trainer-clients', 'trainer-chats', 'trainer-routines', 'trainer-exercises', 'hub'],
  admin: ['admin-panel', 'admin-notifications', 'admin-security', 'trainer-exercises', 'hub'],
};

const ALL_TAB_DEFS: { name: string; title: string }[] = [
  { name: 'index', title: 'Dashboard' },
  { name: 'social', title: 'Comunidad' },
  { name: 'nutrition', title: 'Nutrición' },
  { name: 'routines', title: 'Rutinas' },
  { name: 'cardio-dashboard', title: 'Resumen' },
  { name: 'cardio-start', title: 'Cardio' },
  { name: 'cardio-routes', title: 'Rutas' },
  { name: 'trainer-clients', title: 'Clientes' },
  { name: 'trainer-chats', title: 'Asesorías' },
  { name: 'trainer-routines', title: 'Rutinas' },
  { name: 'trainer-exercises', title: 'Ejercicios' },
  { name: 'admin-panel', title: 'Admin' },
  { name: 'admin-notifications', title: 'Alertas' },
  { name: 'admin-security', title: 'Seguridad' },
  { name: 'hub', title: 'Menú' },
];

export default function AppTabs() {
  const userProfile = useAppStore(state => state.userProfile);
  const userId = userProfile?.id;
  const syncChristmasMissionSeen = useAppStore(state => (state as any).syncChristmasMissionSeen);
  const { appMode } = useAppMode(userProfile);
  const visibleTabs = MODE_VISIBLE_TABS[appMode] || MODE_VISIBLE_TABS.normal;
  const [preloadState, setPreloadState] = useState<{ mode: AppModeId; count: number }>({
    mode: appMode,
    count: 0,
  });
  const preloadedTabsCount = preloadState.mode === appMode ? preloadState.count : 0;

  useEffect(() => {
    if (userId) {
      syncChristmasMissionSeen?.(userId);
    }
  }, [userId, syncChristmasMissionSeen]);

  // Pre-monta en segundo plano las pestañas secundarias del modo activo tras estabilizar la pantalla inicial
  // para que al tocar un icono en Android la vista aparezca al instante sin montaje en frío.
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;

    let cancelled = false;
    let stepTimer: ReturnType<typeof setTimeout> | null = null;
    let frameId: number | null = null;
    const secondaryCount = Math.max(0, visibleTabs.length - 1);

    const scheduleNext = (nextCount: number, delayMs = TAB_PRELOAD_STEP_MS) => {
      if (cancelled || nextCount > secondaryCount) return;
      stepTimer = setTimeout(() => {
        if (cancelled) return;
        setPreloadState({ mode: appMode, count: nextCount });
        scheduleNext(nextCount + 1);
      }, delayMs);
    };

    frameId = requestAnimationFrame(() => {
      scheduleNext(1, 320);
    });

    return () => {
      cancelled = true;
      if (frameId !== null) cancelAnimationFrame(frameId);
      if (stepTimer) clearTimeout(stepTimer);
    };
  }, [appMode, visibleTabs.length]);

  if (Platform.OS === 'android') {
    const visibleSet = new Set(visibleTabs);
    const secondaryTabs = visibleTabs.slice(1);
    const isTabLazy = (name: string) => {
      if (!visibleSet.has(name)) return true;
      if (name === visibleTabs[0]) return false;
      const idx = secondaryTabs.indexOf(name);
      return idx === -1 || idx >= preloadedTabsCount;
    };

    return (
      <Tabs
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
        {ALL_TAB_DEFS.map(tab => {
          const isVisible = visibleSet.has(tab.name);
          return (
            <Tabs.Screen
              key={tab.name}
              name={tab.name}
              options={{
                title: tab.title,
                href: isVisible ? undefined : null,
                lazy: isTabLazy(tab.name),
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
  const visibleSet = useMemo(
    () => new Set(MODE_VISIBLE_TABS[appMode] || MODE_VISIBLE_TABS.normal),
    [appMode]
  );

  const unlockedBadges = useAppStore(state => state.gamification?.unlockedBadges || []);
  const christmasMissionSeen = useAppStore(state => Boolean((state as any).christmasMissionSeen));
  const unreadChats = useAppStore(state => state.unreadChats);
  const unreadCount = useAppStore(state => state.unreadCount || 0);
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
  const showAdminSecurityBadge =
    userProfile?.role === 'admin' &&
    (adminSecurityAlertCount > 0 || notifications.some((n: any) => !n.is_read && n.type === 'security'));
  const showAdminPanelBadge = userProfile?.role === 'admin' && adminReportsCount > 0;
  const showAdminNotifBadge = unreadCount > 0;
  const showHubBadge =
    Number(unreadChats) > 0 ||
    (appMode !== 'admin' && (showAdminSecurityBadge || showAdminPanelBadge)) ||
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

  return (
    <NativeTabs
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
      <NativeTabs.Trigger name="index" hidden={!visibleSet.has('index')}>
        <NativeTabs.Trigger.Label>Dashboard</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house" }} md="home" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="social" hidden={!visibleSet.has('social')}>
        <NativeTabs.Trigger.Label>Comunidad</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "person.2", selected: "person.2" }} md="group" />
        <NativeTabs.Trigger.Badge hidden={!showSocialBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="cardio-dashboard" hidden={!visibleSet.has('cardio-dashboard')}>
        <NativeTabs.Trigger.Label>Resumen</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "figure.run", selected: "figure.run" }} md="directions_run" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="cardio-start" hidden={!visibleSet.has('cardio-start')}>
        <NativeTabs.Trigger.Label>Cardio</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "location.north.fill", selected: "location.north.fill" }} md="navigation" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="cardio-routes" hidden={!visibleSet.has('cardio-routes')}>
        <NativeTabs.Trigger.Label>Rutas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "map", selected: "map" }} md="map" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="nutrition" hidden={!visibleSet.has('nutrition')}>
        <NativeTabs.Trigger.Label>Nutrición</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "flame", selected: "flame" }} md="local_fire_department" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="routines" hidden={!visibleSet.has('routines')}>
        <NativeTabs.Trigger.Label>Rutinas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "bolt", selected: "bolt" }} md="flash_on" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="trainer-clients" hidden={!visibleSet.has('trainer-clients')}>
        <NativeTabs.Trigger.Label>Clientes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "person.3", selected: "person.3" }} md="groups" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="trainer-chats" hidden={!visibleSet.has('trainer-chats')}>
        <NativeTabs.Trigger.Label>Asesorías</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "bubble.left.and.bubble.right", selected: "bubble.left.and.bubble.right" }} md="chat" />
        <NativeTabs.Trigger.Badge hidden={!showTrainerChatsBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="trainer-routines" hidden={!visibleSet.has('trainer-routines')}>
        <NativeTabs.Trigger.Label>Rutinas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "dumbbell", selected: "dumbbell" }} md="fitness_center" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="admin-panel" hidden={!visibleSet.has('admin-panel')}>
        <NativeTabs.Trigger.Label>Admin</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "shield.lefthalf.filled", selected: "shield.lefthalf.filled" }} md="admin_panel_settings" />
        <NativeTabs.Trigger.Badge hidden={!showAdminPanelBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="admin-notifications" hidden={!visibleSet.has('admin-notifications')}>
        <NativeTabs.Trigger.Label>Alertas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "bell", selected: "bell" }} md="notifications" />
        <NativeTabs.Trigger.Badge hidden={!showAdminNotifBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="admin-security" hidden={!visibleSet.has('admin-security')}>
        <NativeTabs.Trigger.Label>Seguridad</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "lock.shield", selected: "lock.shield" }} md="security" />
        <NativeTabs.Trigger.Badge hidden={!showAdminSecurityBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="trainer-exercises" hidden={!visibleSet.has('trainer-exercises')}>
        <NativeTabs.Trigger.Label>Ejercicios</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "book", selected: "book" }} md="menu_book" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="hub" hidden={!visibleSet.has('hub')}>
        <NativeTabs.Trigger.Label>Menú</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "square.grid.2x2", selected: "square.grid.2x2" }} md="grid_view" />
        <NativeTabs.Trigger.Badge hidden={!showHubBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
