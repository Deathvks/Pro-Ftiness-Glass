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
import { useAppMode, MODE_VISIBLE_TABS, type AppModeId } from '@/utils/appMode';

const renderFloatingTabBar = (props: BottomTabBarProps) => <FloatingLiquidGlassTabBar {...props} />;
const TAB_PRELOAD_STEP_MS = 180;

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
          freezeOnBlur: true,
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
  const visibleTabs = MODE_VISIBLE_TABS[appMode] || MODE_VISIBLE_TABS.normal;
  const visibleSet = useMemo(() => new Set(visibleTabs), [visibleTabs]);

  const unlockedBadges = useAppStore(state => state.gamification?.unlockedBadges || []);
  const christmasMissionSeen = useAppStore(state => Boolean((state as any).christmasMissionSeen));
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
  const showAdminSecurityBadge =
    userProfile?.role === 'admin' &&
    (adminSecurityAlertCount > 0 || notifications.some((n: any) => !n.is_read && n.type === 'security'));
  const showAdminPanelBadge = userProfile?.role === 'admin' && adminReportsCount > 0;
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
        <NativeTabs.Trigger.Badge hidden={!showSocialBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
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
        <NativeTabs.Trigger.Badge hidden={!showTrainerChatsBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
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
        <NativeTabs.Trigger.Badge hidden={!showAdminPanelBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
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
        <NativeTabs.Trigger.Badge hidden={!showAdminSecurityBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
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
        <NativeTabs.Trigger.Badge hidden={!showHubBadge} selectedBackgroundColor={colors.tint}>•</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
    ),
  };

  const orderedTriggerNames = ALL_TAB_DEFS.map(t => t.name);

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
      {orderedTriggerNames.map(name => nativeTriggers[name]).filter(Boolean)}
    </NativeTabs>
  );
}
