import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';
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
  Activity,
  Bell,
  BookOpen,
  Dumbbell,
  Flame,
  Home,
  LayoutGrid,
  Map as MapIcon,
  MessageCircle,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react-native';

import useAppStore from '@/store/useAppStore';
import { selectFirstAvailableStoryTarget } from '@/store/storySlice';
import { useAppColors } from '@/hooks/useAppColors';
import { getInactiveTabColor, getThemeBaseBackground, getThemeSurfaceMode } from '@/constants/theme';
import { hasUnseenChristmasMission } from '@/utils/christmasTheme';

const TAB_ITEMS = {
  index: { label: 'Dashboard', icon: Home },
  social: { label: 'Comunidad', icon: Users },
  nutrition: { label: 'Nutrición', icon: Flame },
  routines: { label: 'Rutinas', icon: Zap },
  'cardio-dashboard': { label: 'Resumen', icon: Activity },
  'cardio-start': { label: 'Cardio', icon: Navigation },
  'cardio-routes': { label: 'Rutas', icon: MapIcon },
  'trainer-clients': { label: 'Clientes', icon: Users },
  'trainer-chats': { label: 'Asesorías', icon: MessageCircle },
  'trainer-routines': { label: 'Rutinas', icon: Dumbbell },
  'trainer-exercises': { label: 'Ejercicios', icon: BookOpen },
  'admin-panel': { label: 'Admin', icon: ShieldCheck },
  'admin-notifications': { label: 'Alertas', icon: Bell },
  'admin-security': { label: 'Seguridad', icon: ShieldAlert },
  hub: { label: 'Menú', icon: LayoutGrid },
};

const CAPSULE_HEIGHT = 60;
export const FLOATING_TAB_BAR_HEIGHT = CAPSULE_HEIGHT;
export const getFloatingTabBarBottomOffset = (bottomInset = 0) => Math.max(bottomInset + 12, 20);
const DROP_WIDTH = 48;
const DROP_HEIGHT = 44;
const SLIDE = { duration: 135, easing: Easing.out(Easing.cubic) };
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

const HubBadgeDot = memo(function HubBadgeDot({ color, borderColor }: { color: string; borderColor: string }) {
  const unreadChats = useAppStore(state => state.unreadChats);
  const userProfile = useAppStore(state => state.userProfile);
  const unlockedBadges = useAppStore(state => state.gamification?.unlockedBadges || []);
  const christmasMissionSeen = useAppStore(state => Boolean((state as any).christmasMissionSeen));
  const adminReportsCount = useAppStore(state => (state as any).adminReportsCount || 0);
  const adminSecurityAlertCount = useAppStore(state => (state as any).adminSecurityAlertCount || 0);
  const notifications = useAppStore(state => (state as any).notifications || []);
  const hasAdminAlert =
    userProfile?.role === 'admin' &&
    (adminReportsCount > 0 ||
      adminSecurityAlertCount > 0 ||
      notifications.some((n: any) => !n.is_read && n.type === 'security'));

  const visible =
    Number(unreadChats) > 0 ||
    hasAdminAlert ||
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

const AdminNotificationsBadgeDot = memo(function AdminNotificationsBadgeDot({
  color,
  borderColor,
}: {
  color: string;
  borderColor: string;
}) {
  const unreadCount = useAppStore(state => state.unreadCount || 0);
  if (!(unreadCount > 0)) return null;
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
  cellSV,
  positionSV,
  activeIndexSV,
  onPress,
}: {
  name: keyof typeof TAB_ITEMS;
  index: number;
  selected: boolean;
  inactiveColor: string;
  tintColor: string;
  badgeBorderColor: string;
  cellSV: SharedValue<number>;
  positionSV: SharedValue<number>;
  activeIndexSV: SharedValue<number>;
  onPress: (index: number) => void;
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
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => onPress(index)}
      style={styles.tabButton}
    >
      <View style={styles.iconContainer}>
        <Animated.View style={inactiveIconStyle}>
          <Icon size={23} color={inactiveColor} strokeWidth={1.95} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.iconOverlay, activeIconStyle]}>
          <Icon size={23} color={tintColor} strokeWidth={2.35} />
        </Animated.View>
        {name === 'social' && <SocialBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
        {name === 'trainer-chats' && <TrainerChatsBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
        {name === 'admin-panel' && <AdminPanelBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
        {name === 'admin-notifications' && <AdminNotificationsBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
        {name === 'admin-security' && <AdminSecurityBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
        {name === 'hub' && <HubBadgeDot color={tintColor} borderColor={badgeBorderColor} />}
      </View>
    </Pressable>
  );
});

export function FloatingLiquidGlassTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useAppColors();
  const activeTheme = useAppStore(state => state.theme);
  const surface = getThemeSurfaceMode(activeTheme);
  const theme = SURFACES[surface];
  const baseBg = getThemeBaseBackground(activeTheme);
  const capsuleBackground = baseBg + theme.alpha;
  const inactiveInk = getInactiveTabColor(activeTheme, colors.text);
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const activeIndex = Math.max(0, state.index);
  const count = state.routes.length;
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
  const routesKey = state.routes.map(r => r.name).join(',');
  const previousRoutesKey = useRef(routesKey);

  const latestRef = useRef({
    routes: state.routes,
    activeIndex,
    cell,
    emitter,
    navigateToTab,
    reduceMotion,
  });

  const targetIndexRef = useRef(activeIndex);
  const navFrameRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (navFrameRef.current !== null) {
        cancelAnimationFrame(navFrameRef.current);
        navFrameRef.current = null;
      }
    };
  }, []);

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
    latestRef.current = {
      routes: state.routes,
      activeIndex,
      cell,
      emitter,
      navigateToTab,
      reduceMotion,
    };
    cellSV.set(cell);
    activeIndexSV.set(activeIndex);
    if (!cell) return;
    const resized = previousCell.current !== cell;
    const modeChanged = previousRoutesKey.current !== routesKey;
    previousCell.current = cell;
    previousRoutesKey.current = routesKey;

    // External navigation (deep-link/router push), mode change, or initial layout: sync without fighting in-flight tap
    if (resized || modeChanged || (navFrameRef.current === null && activeIndex !== targetIndexRef.current)) {
      targetIndexRef.current = activeIndex;
      scheduleOnUI(moveDrop, dropLeft(activeIndex, cell), resized || modeChanged);
    } else if (activeIndex === targetIndexRef.current && navFrameRef.current === null) {
      scheduleOnUI(moveDrop, dropLeft(activeIndex, cell), false);
    }
  }, [activeIndex, activeIndexSV, cell, cellSV, emitter, moveDrop, navigateToTab, reduceMotion, routesKey, state.routes]);

  const selectDraggedTab = useCallback(
    (index: number) => {
      const route = state.routes[index];
      if (!route) return;
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (event.defaultPrevented) {
        if (cell) scheduleOnUI(moveDrop, dropLeft(activeIndex, cell), false);
        return;
      }
      if (index !== activeIndex) {
        navigateToTab(route.key);
      }
    },
    [activeIndex, cell, emitter, moveDrop, navigateToTab, state.routes]
  );

  const selectTab = useCallback(
    (index: number) => {
      const { routes, activeIndex: currentActive, cell: currentCell, emitter: currentEmitter, navigateToTab: go, reduceMotion: reduced } = latestRef.current;
      const route = routes[index];
      if (!route) return;
      const event = currentEmitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (event.defaultPrevented) return;

      if (index === targetIndexRef.current && index === currentActive) return;

      targetIndexRef.current = index;
      if (navFrameRef.current !== null) {
        cancelAnimationFrame(navFrameRef.current);
        navFrameRef.current = null;
      }

      if (currentCell) {
        scheduleOnUI(moveDrop, dropLeft(index, currentCell), false);
        setTimeout(triggerSelectionHaptic, 0);
      }

      if (index === currentActive) return;

      if (reduced) {
        go(route.key);
        return;
      }

      // Lanza la gota en el hilo UI en este frame y cambia de pantalla en el siguiente (~8-16ms) sin retardo artificial.
      const routeKey = route.key;
      navFrameRef.current = requestAnimationFrame(() => {
        navFrameRef.current = null;
        go(routeKey);
      });
    },
    [moveDrop]
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(cell > 0 && count > 1)
        .activeOffsetX([-12, 12])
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
          const index = released ? dragIndex.get() : activeIndex;
          moveDrop(dropLeft(index, cell), false);
          if (released && index !== activeIndex) {
            scheduleOnRN(selectDraggedTab, index);
          }
        }),
    [activeIndex, cell, count, destination, dragIndex, dragging, moveDrop, position, reduceMotion, rtl, selectDraggedTab, startPosition, stretch]
  );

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
      <GestureDetector gesture={pan}>
        <View style={[styles.capsule, { backgroundColor: capsuleBackground, borderColor: theme.border }]}>
          <View style={styles.tabRow} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
            <Animated.View
              pointerEvents="none"
              style={[styles.drop, { backgroundColor: theme.drop, borderColor: theme.dropBorder }, dropStyle]}
            />
            {state.routes.map((route, index) => {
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
                  cellSV={cellSV}
                  positionSV={position}
                  activeIndexSV={activeIndexSV}
                  onPress={selectTab}
                />
              );
            })}
          </View>
        </View>
      </GestureDetector>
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
