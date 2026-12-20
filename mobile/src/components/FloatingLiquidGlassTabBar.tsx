import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import * as Haptics from 'expo-haptics';
import {
  Bell,
  BookOpen,
  Compass,
  Dumbbell,
  Footprints,
  HeartPulse,
  Home,
  MessageCircle,
  Route,
  Shield,
  UserCog,
  Users,
  Utensils,
} from 'lucide-react-native';

import useAppStore from '@/store/useAppStore';
import { selectFirstAvailableStoryTarget } from '@/store/storySlice';
import { useAppColors } from '@/hooks/useAppColors';
import { getInactiveTabColor, getThemeBaseBackground, getThemeSurfaceMode } from '@/constants/theme';
import { hasUnseenChristmasMission } from '@/utils/christmasTheme';
import { MODE_VISIBLE_TABS, useAppMode } from '@/utils/appMode';

const TAB_ITEMS = {
  index: { label: 'Dashboard', icon: Home },
  social: { label: 'Comunidad', icon: Users },
  nutrition: { label: 'Nutrición', icon: Utensils },
  routines: { label: 'Rutinas', icon: Dumbbell },
  'cardio-dashboard': { label: 'Resumen', icon: HeartPulse },
  'cardio-start': { label: 'Cardio', icon: Footprints },
  'cardio-routes': { label: 'Rutas', icon: Route },
  'trainer-clients': { label: 'Clientes', icon: Users },
  'trainer-chats': { label: 'Asesorías', icon: MessageCircle },
  'trainer-routines': { label: 'Rutinas', icon: Dumbbell },
  'trainer-exercises': { label: 'Ejercicios', icon: BookOpen },
  'admin-panel': { label: 'Admin', icon: UserCog },
  'admin-notifications': { label: 'Alertas', icon: Bell },
  'admin-security': { label: 'Seguridad', icon: Shield },
  hub: { label: 'Menú', icon: Compass },
};

const CAPSULE_HEIGHT = 60;
export const FLOATING_TAB_BAR_HEIGHT = CAPSULE_HEIGHT;
export const getFloatingTabBarBottomOffset = (bottomInset = 0) => Math.max(bottomInset + 12, 20);
const DROP_WIDTH = 48;
const DROP_HEIGHT = 44;
const SLIDE = { duration: 155, easing: Easing.bezier(0.22, 1, 0.36, 1) };
const RETURN_TO_SHAPE = { stiffness: 420, damping: 28, mass: 0.55, overshootClamping: true };

const SURFACES = {
  oled: { alpha: 'c9', border: '#ffffff1f', drop: '#ffffff1a', dropBorder: '#ffffff2e' },
  dark: { alpha: 'bd', border: '#ffffff26', drop: '#ffffff1f', dropBorder: '#ffffff33' },
  light: { alpha: 'd9', border: '#00000014', drop: '#ffffffbf', dropBorder: '#00000014' },
};

function dropLeft(index: number, cell: number) {
  'worklet';
  return (index + 0.5) * cell - DROP_WIDTH / 2;
}

const triggerSelectionHaptic = () => {
  if (useAppStore.getState().hapticsEnabled !== false) {
    void Haptics.selectionAsync().catch(() => {});
  }
};

type TabBarSnapshot = {
  routes: BottomTabBarProps['state']['routes'];
  activeIndex: number;
  cell: number;
  emitter: BottomTabBarProps['emitter'];
  navigateToTab: BottomTabBarProps['navigateToTab'];
  onMoveDrop: (target: number, immediate: boolean) => void;
  setTargetIndex: (index: number) => void;
  getTargetIndex: () => number;
};

// react-native-worklets converts JS Symbols to String(symbol) when crossing the UI->RN bridge,
// so use a plain string key that serializes identically across runtimes.
let nextTabBarInstanceId = 1;
const tabBarSnapshots = new Map<string, TabBarSnapshot>();

const dispatchSnapToActive = (instanceKey: string) => {
  const snap = tabBarSnapshots.get(instanceKey);
  if (!snap || !snap.cell) return;
  scheduleOnUI(snap.onMoveDrop, dropLeft(snap.activeIndex, snap.cell), false);
};

const dispatchDraggedTab = (instanceKey: string, index: number) => {
  const snap = tabBarSnapshots.get(instanceKey);
  if (!snap) return;
  const route = snap.routes[index];
  if (!route) return;
  const event = snap.emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
  if (event.defaultPrevented) {
    snap.setTargetIndex(snap.activeIndex);
    if (snap.cell) scheduleOnUI(snap.onMoveDrop, dropLeft(snap.activeIndex, snap.cell), false);
    return;
  }
  const prevTarget = snap.getTargetIndex();
  snap.setTargetIndex(index);
  if (index !== snap.activeIndex || prevTarget !== index) {
    snap.navigateToTab(route.key);
  }
};

const dispatchTapTab = (instanceKey: string, index: number) => {
  const snap = tabBarSnapshots.get(instanceKey);
  if (!snap) return;
  const route = snap.routes[index];
  if (!route) return;
  const event = snap.emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
  if (event.defaultPrevented) {
    snap.setTargetIndex(snap.activeIndex);
    if (snap.cell) scheduleOnUI(snap.onMoveDrop, dropLeft(snap.activeIndex, snap.cell), false);
    return;
  }
  const prevTarget = snap.getTargetIndex();
  if (index === prevTarget && index === snap.activeIndex) return;
  snap.setTargetIndex(index);
  if (snap.cell) {
    scheduleOnUI(snap.onMoveDrop, dropLeft(index, snap.cell), false);
    setTimeout(triggerSelectionHaptic, 0);
  }
  if (index !== snap.activeIndex || prevTarget !== index) {
    // Navegar al instante (0 ms de espera) para que la pantalla cambie a la vez que la gota
    snap.navigateToTab(route.key);
  }
};

const SocialBadgeDot = memo(function SocialBadgeDot({ color, borderColor }: { color: string; borderColor: string }) {
  const token = useAppStore(state => state.token);
  const userProfile = useAppStore(state => state.userProfile);
  const storyViewerId = useAppStore(state => state.storyViewerId);
  const storiesState = useAppStore(state => state.stories);
  const myStoriesState = useAppStore(state => state.myStories);
  const receivedRequestsCount = useAppStore(state => state.socialRequests?.received?.length || 0);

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

  if (!hasUnseenStories && receivedRequestsCount <= 0) return null;

  return <View style={[styles.badgeDot, { backgroundColor: color, borderColor }]} />;
});

const HubBadgeDot = memo(function HubBadgeDot({
  color,
  borderColor,
  appMode,
}: {
  color: string;
  borderColor: string;
  appMode: string;
}) {
  const unreadChats = useAppStore(state => state.unreadChats);
  const userProfile = useAppStore(state => state.userProfile);
  const unlockedBadges = useAppStore(state => state.gamification?.unlockedBadges || []);
  const christmasMissionSeen = useAppStore(state => Boolean((state as any).christmasMissionSeen));
  const hubHighlights = useAppStore(state => (state as any).hubHighlights);
  const syncHubHighlights = useAppStore(state => (state as any).syncHubHighlights);
  const syncChristmasMissionSeen = useAppStore(state => (state as any).syncChristmasMissionSeen);
  const adminReportsCount = useAppStore(state => (state as any).adminReportsCount || 0);
  const adminSecurityAlertCount = useAppStore(state => (state as any).adminSecurityAlertCount || 0);
  const notifications = useAppStore(state => (state as any).notifications || []);

  useEffect(() => {
    if (userProfile?.id) {
      syncHubHighlights?.(userProfile.id);
      syncChristmasMissionSeen?.(userProfile.id);
    }
  }, [userProfile?.id, syncHubHighlights, syncChristmasMissionSeen]);

  const isTrainerOrAdmin = ['trainer', 'admin'].includes(userProfile?.role);
  const hasAdminAlert =
    appMode !== 'admin' &&
    userProfile?.role === 'admin' &&
    (adminReportsCount > 0 ||
      adminSecurityAlertCount > 0 ||
      notifications.some((n: any) => !n.is_read && n.type === 'security'));
  const hasUnseenHubItem =
    hubHighlights?.userId === userProfile?.id &&
    (hubHighlights.guiasSeen === false ||
      hubHighlights.tutorialsSeen === false ||
      hubHighlights.challengesSeen === false ||
      (!isTrainerOrAdmin && hubHighlights.asesoriaSeen === false));

  const visible =
    Number(unreadChats) > 0 ||
    hasAdminAlert ||
    hasUnseenHubItem ||
    hasUnseenChristmasMission(userProfile, unlockedBadges, christmasMissionSeen);

  if (!visible) return null;

  return <View style={[styles.badgeDot, { backgroundColor: color, borderColor }]} />;
});

const AdminSecurityBadgeDot = memo(function AdminSecurityBadgeDot({
  color,
  borderColor,
}: {
  color: string;
  borderColor: string;
}) {
  const userProfile = useAppStore(state => state.userProfile);
  const adminSecurityAlertCount = useAppStore(state => (state as any).adminSecurityAlertCount || 0);
  const notifications = useAppStore(state => (state as any).notifications || []);
  if (userProfile?.role !== 'admin') return null;
  const visible =
    adminSecurityAlertCount > 0 ||
    notifications.some((n: any) => !n.is_read && n.type === 'security');
  if (!visible) return null;
  return <View style={[styles.badgeDot, { backgroundColor: color, borderColor }]} />;
});

const AdminPanelBadgeDot = memo(function AdminPanelBadgeDot({
  color,
  borderColor,
}: {
  color: string;
  borderColor: string;
}) {
  const userProfile = useAppStore(state => state.userProfile);
  const adminReportsCount = useAppStore(state => (state as any).adminReportsCount || 0);
  if (userProfile?.role !== 'admin' || adminReportsCount <= 0) return null;
  return <View style={[styles.badgeDot, { backgroundColor: color, borderColor }]} />;
});

const TrainerChatsBadgeDot = memo(function TrainerChatsBadgeDot({
  color,
  borderColor,
}: {
  color: string;
  borderColor: string;
}) {
  const unreadChats = useAppStore(state => state.unreadChats);
  if (!(Number(unreadChats) > 0)) return null;
  return <View style={[styles.badgeDot, { backgroundColor: color, borderColor }]} />;
});

const TabItem = memo(function TabItem({
  name,
  index,
  selected,
  inactiveColor,
  tintColor,
  badgeBorderColor,
  appMode,
  cellSV,
  positionSV,
  activeIndexSV,
}: {
  name: keyof typeof TAB_ITEMS;
  index: number;
  selected: boolean;
  inactiveColor: string;
  tintColor: string;
  badgeBorderColor: string;
  appMode: string;
  cellSV: SharedValue<number>;
  positionSV: SharedValue<number>;
  activeIndexSV: SharedValue<number>;
}) {
  const { icon: Icon, label } = TAB_ITEMS[name];

  const activeIconStyle = useAnimatedStyle(() => {
    const cell = cellSV.get();
    if (cell <= 0) {
      const isInit = activeIndexSV.get() === index;
      return { opacity: isInit ? 1 : 0, transform: [{ scale: isInit ? 1.06 : 1 }] };
    }
    const target = dropLeft(index, cell);
    const dist = Math.abs(positionSV.get() - target);
    const progress = Math.max(0, Math.min(1, 1 - dist / (cell * 0.68)));
    return {
      opacity: progress,
      transform: [{ scale: 1 + progress * 0.08 }],
    };
  });

  const inactiveIconStyle = useAnimatedStyle(() => {
    const cell = cellSV.get();
    if (cell <= 0) {
      const isInit = activeIndexSV.get() === index;
      return { opacity: isInit ? 0 : 1, transform: [{ scale: 1 }] };
    }
    const target = dropLeft(index, cell);
    const dist = Math.abs(positionSV.get() - target);
    const progress = Math.max(0, Math.min(1, 1 - dist / (cell * 0.68)));
    return {
      opacity: 1 - progress,
      transform: [{ scale: 1 + progress * 0.08 }],
    };
  });

  return (
    <View
      accessible
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={styles.tabButton}
    >
      <View style={styles.iconContainer}>
        <Animated.View renderToHardwareTextureAndroid style={inactiveIconStyle}>
          <Icon size={23} color={inactiveColor} strokeWidth={1.95} />
        </Animated.View>
        <Animated.View pointerEvents="none" renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, styles.iconOverlay, activeIconStyle]}>
          <Icon size={23} color={tintColor} strokeWidth={2.35} />
        </Animated.View>
        {name === 'social' && <SocialBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
        {name === 'trainer-chats' && <TrainerChatsBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
        {name === 'admin-panel' && <AdminPanelBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
        {name === 'admin-security' && <AdminSecurityBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
        {name === 'hub' && <HubBadgeDot color={tintColor} borderColor={badgeBorderColor} appMode={appMode} />}
      </View>
    </View>
  );
});

export function FloatingLiquidGlassTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useAppColors();
  const activeTheme = useAppStore(state => state.theme);
  const userProfile = useAppStore(state => state.userProfile);
  const surface = getThemeSurfaceMode(activeTheme);
  const theme = SURFACES[surface];
  const baseBg = getThemeBaseBackground(activeTheme);
  const capsuleBackground = baseBg + theme.alpha;
  const inactiveInk = getInactiveTabColor(activeTheme, colors.text);
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const { appMode } = useAppMode(userProfile);
  const activeModeTabs = MODE_VISIBLE_TABS[appMode] || MODE_VISIBLE_TABS.normal;
  const visibleRoutes = useMemo(() => {
    const filtered = state.routes.filter(route => {
      const name = route.name as keyof typeof TAB_ITEMS;
      if (!TAB_ITEMS[name] || !activeModeTabs.includes(name)) return false;
      const hidden = (descriptors?.[route.key]?.options as any)?.hidden === true;
      return !hidden;
    });
    return [...filtered].sort((a, b) => {
      const ia = activeModeTabs.indexOf(a.name);
      const ib = activeModeTabs.indexOf(b.name);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
  }, [activeModeTabs, descriptors, state.routes]);
  const focusedKey = state.routes[state.index]?.key;
  const activeIndex = Math.max(0, visibleRoutes.findIndex(r => r.key === focusedKey));
  const count = visibleRoutes.length;
  const cell = count ? width / count : 0;
  const rtl = I18nManager.isRTL;

  const position = useSharedValue(0);
  const cellSV = useSharedValue(0);
  const activeIndexSV = useSharedValue(activeIndex);
  const destination = useSharedValue<number | null>(null);
  const stretch = useSharedValue(0);
  const dragging = useSharedValue(false);
  const startPosition = useSharedValue(0);
  const dragIndex = useSharedValue(activeIndex);
  const previousCell = useRef(0);
  const routesKey = visibleRoutes.map(r => r.name).join(',');
  const previousRoutesKey = useRef(routesKey);

  const [instanceKey] = useState(() => `tabbar-${nextTabBarInstanceId++}`);
  const targetIndexRef = useRef(activeIndex);
  const previousActiveIndexRef = useRef(activeIndex);

  useEffect(() => {
    return () => {
      tabBarSnapshots.delete(instanceKey);
    };
  }, [instanceKey]);

  const moveDrop = useCallback(
    (target: number, immediate: boolean) => {
      'worklet';
      if (dragging.get() || (!immediate && destination.get() === target)) return;
      const distance = Math.abs(target - position.get());
      destination.set(target);
      if (immediate || reduceMotion) {
        position.set(target);
        stretch.set(0);
        return;
      }
      position.set(withTiming(target, SLIDE));
      stretch.set(
        distance > 8
          ? withSequence(withTiming(1, { duration: 45 }), withDelay(20, withSpring(0, RETURN_TO_SHAPE)))
          : withSpring(0, RETURN_TO_SHAPE)
      );
    },
    [destination, dragging, position, reduceMotion, stretch]
  );

  useLayoutEffect(() => {
    tabBarSnapshots.set(instanceKey, {
      routes: visibleRoutes,
      activeIndex,
      cell,
      emitter,
      navigateToTab,
      onMoveDrop: moveDrop,
      setTargetIndex: (idx: number) => {
        targetIndexRef.current = idx;
      },
      getTargetIndex: () => targetIndexRef.current,
    });
    cellSV.set(cell);
    activeIndexSV.set(activeIndex);
    if (!cell) return;
    const resized = previousCell.current !== cell;
    const modeChanged = previousRoutesKey.current !== routesKey;
    const activeChanged = previousActiveIndexRef.current !== activeIndex;
    previousCell.current = cell;
    previousRoutesKey.current = routesKey;
    previousActiveIndexRef.current = activeIndex;

    // External navigation (deep-link/router push), mode change, or initial layout: sync immediately
    if (resized || modeChanged || activeChanged) {
      targetIndexRef.current = activeIndex;
      scheduleOnUI(moveDrop, dropLeft(activeIndex, cell), resized || modeChanged);
    } else if (activeIndex === targetIndexRef.current) {
      scheduleOnUI(moveDrop, dropLeft(activeIndex, cell), false);
    }
  }, [activeIndex, activeIndexSV, cell, cellSV, emitter, instanceKey, moveDrop, navigateToTab, routesKey, visibleRoutes]);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(cell > 0 && count > 1)
      .activeOffsetX([-14, 14])
      .failOffsetY([-12, 12])
      .onStart(event => {
        'worklet';
        cancelAnimation(position);
        dragging.set(true);
        destination.set(null);
        startPosition.set(position.get() - (rtl ? -event.translationX : event.translationX));
        dragIndex.set(Math.max(0, Math.min(count - 1, Math.round((position.get() - dropLeft(0, cell)) / cell))));
        stretch.set(reduceMotion ? 0 : withTiming(1, { duration: 60 }));
      })
      .onUpdate(event => {
        'worklet';
        const min = dropLeft(0, cell);
        const max = dropLeft(count - 1, cell);
        const delta = rtl ? -event.translationX : event.translationX;
        const x = Math.min(max, Math.max(min, startPosition.get() + delta));
        position.set(x);
        const index = Math.max(0, Math.min(count - 1, Math.round((x - min) / cell)));
        if (index !== dragIndex.get()) {
          dragIndex.set(index);
          scheduleOnRN(triggerSelectionHaptic);
        }
      })
      .onFinalize((_event, released) => {
        'worklet';
        if (!dragging.get()) return;
        dragging.set(false);
        if (!released) {
          scheduleOnRN(dispatchSnapToActive, instanceKey);
          return;
        }
        const index = dragIndex.get();
        moveDrop(dropLeft(index, cell), false);
        scheduleOnRN(dispatchDraggedTab, instanceKey, index);
      });

    const tap = Gesture.Tap()
      .enabled(cell > 0 && count > 0)
      .maxDistance(14)
      .onEnd((event, success) => {
        'worklet';
        if (!success) return;
        const rawX = rtl ? width - event.x : event.x;
        const index = Math.max(0, Math.min(count - 1, Math.floor(rawX / cell)));
        if (cell > 0) {
          moveDrop(dropLeft(index, cell), false);
        }
        scheduleOnRN(dispatchTapTab, instanceKey, index);
      });

    return Gesture.Exclusive(pan, tap);
  }, [cell, count, destination, dragIndex, dragging, instanceKey, moveDrop, position, reduceMotion, rtl, startPosition, stretch, width]);

  const dropStyle = useAnimatedStyle(() => ({
    opacity: dragging.get() || destination.get() !== null ? 1 : 0,
    transform: [
      { translateX: rtl ? -position.get() : position.get() },
      { scaleX: 1 + stretch.get() * 0.16 },
      { scaleY: 1 - stretch.get() * 0.10 },
    ],
  }));

  return (
    <View style={[styles.wrapper, { bottom: getFloatingTabBarBottomOffset(insets.bottom) }]} pointerEvents="box-none">
      <View style={[styles.capsule, { backgroundColor: capsuleBackground, borderColor: theme.border }]}>
        <GestureDetector gesture={gesture}>
          <View style={styles.tabRow} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
            <Animated.View
              pointerEvents="none"
              renderToHardwareTextureAndroid
              style={[styles.drop, { backgroundColor: theme.drop, borderColor: theme.dropBorder }, dropStyle]}
            />
            {visibleRoutes.map((route, index) => {
              const name = route.name as keyof typeof TAB_ITEMS;
              if (!TAB_ITEMS[name]) return null;
              return (
                <TabItem
                  key={route.key}
                  name={name}
                  index={index}
                  selected={activeIndex === index}
                  inactiveColor={inactiveInk}
                  tintColor={colors.tint}
                  badgeBorderColor={baseBg}
                  appMode={appMode}
                  cellSV={cellSV}
                  positionSV={position}
                  activeIndexSV={activeIndexSV}
                />
              );
            })}
          </View>
        </GestureDetector>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 1000 },
  capsule: {
    width: '100%',
    maxWidth: 380,
    height: CAPSULE_HEIGHT,
    borderRadius: CAPSULE_HEIGHT / 2,
    borderWidth: 1,
    paddingHorizontal: 10,
    elevation: 0,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
  },
  tabRow: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  drop: {
    position: 'absolute',
    top: (CAPSULE_HEIGHT - 2 - DROP_HEIGHT) / 2,
    start: 0,
    width: DROP_WIDTH,
    height: DROP_HEIGHT,
    borderRadius: DROP_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 0,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
  },
  tabButton: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  iconContainer: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  iconOverlay: { alignItems: 'center', justifyContent: 'center' },
  badgeDot: {
    position: 'absolute',
    top: -3,
    right: -5,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
  },
});
