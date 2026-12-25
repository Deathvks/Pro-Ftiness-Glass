/* mobile/src/components/ui/LiquidGlassSlidingTabs.tsx */
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { I18nManager, Platform, StyleSheet, Text, View } from 'react-native';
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
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import * as Haptics from 'expo-haptics';

import useAppStore from '@/store/useAppStore';
import { useAppColors } from '@/hooks/useAppColors';
import { getThemeBaseBackground, getThemeSurfaceMode } from '@/constants/theme';

export interface SlidingTabItem<T extends string = string> {
  key: T;
  label: string;
  renderIcon?: (selected: boolean, color: string) => React.ReactNode;
  activeColor?: string;
  inactiveColor?: string;
  disabled?: boolean;
}

interface LiquidGlassSlidingTabsProps<T extends string = string> {
  items: SlidingTabItem<T>[];
  selectedKey: T;
  onSelect: (key: T) => void;
  height?: number;
}

const SURFACES = {
  oled: { alpha: 'a8', border: '#ffffff1f', drop: '#ffffff1f', dropBorder: '#ffffff36' },
  dark: { alpha: '96', border: '#ffffff24', drop: '#ffffff24', dropBorder: '#ffffff3b' },
  light: { alpha: 'c4', border: '#00000014', drop: '#ffffffd9', dropBorder: '#00000016' },
};

const SLIDE = { duration: 155, easing: Easing.bezier(0.22, 1, 0.36, 1) };
const RETURN_TO_SHAPE = { stiffness: 420, damping: 28, mass: 0.55, overshootClamping: true };

const triggerSelectionHaptic = () => {
  if (useAppStore.getState().hapticsEnabled !== false) {
    void Haptics.selectionAsync().catch(() => {});
  }
};

function dropLeftForIndex(index: number, cell: number, pad: number) {
  'worklet';
  return pad + index * cell;
}

export function LiquidGlassSlidingTabs<T extends string = string>({
  items,
  selectedKey,
  onSelect,
  height = 54,
}: LiquidGlassSlidingTabsProps<T>) {
  const colors = useAppColors();
  const activeTheme = useAppStore(state => state.theme) || 'oled';
  const surface = getThemeSurfaceMode(activeTheme);
  const isDark = surface !== 'light';
  const surf = SURFACES[surface];
  const baseBg = getThemeBaseBackground(activeTheme);
  const reduceMotion = useReducedMotion();

  const nativeGlassAvailable = useMemo(() => {
    if (Platform.OS !== 'ios') return false;
    try {
      return isLiquidGlassAvailable();
    } catch {
      return false;
    }
  }, []);

  const [rowWidth, setRowWidth] = useState(0);
  const pad = 4;
  const count = Math.max(1, items.length);
  const innerWidth = Math.max(0, rowWidth - pad * 2);
  const cell = count > 0 ? innerWidth / count : 0;
  const rtl = I18nManager.isRTL;

  const activeIndex = Math.max(0, items.findIndex(item => item.key === selectedKey));

  const position = useSharedValue(pad);
  const destination = useSharedValue<number | null>(null);
  const stretch = useSharedValue(0);
  const dragging = useSharedValue(false);
  const startPosition = useSharedValue(pad);
  const dragIndex = useSharedValue(activeIndex);
  const previousCell = useRef(0);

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
    if (!cell) return;
    const resized = previousCell.current !== cell;
    previousCell.current = cell;
    scheduleOnUI(moveDrop, dropLeftForIndex(activeIndex, cell, pad), resized);
  }, [activeIndex, cell, moveDrop]);

  const handleSelectAtIndex = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      triggerSelectionHaptic();
      onSelect(item.key);
    },
    [items, onSelect]
  );

  const gesture = useMemo(() => {
    const snapTarget = dropLeftForIndex(activeIndex, cell, pad);
    const pan = Gesture.Pan()
      .enabled(cell > 0 && count > 1)
      .activeOffsetX([-10, 10])
      .failOffsetY([-12, 12])
      .onStart(event => {
        'worklet';
        cancelAnimation(position);
        dragging.set(true);
        destination.set(null);
        startPosition.set(position.get() - (rtl ? -event.translationX : event.translationX));
        dragIndex.set(Math.max(0, Math.min(count - 1, Math.round((position.get() - pad) / cell))));
        stretch.set(reduceMotion ? 0 : withTiming(1, { duration: 60 }));
      })
      .onUpdate(event => {
        'worklet';
        const min = pad;
        const max = pad + (count - 1) * cell;
        const delta = rtl ? -event.translationX : event.translationX;
        const x = Math.min(max, Math.max(min, startPosition.get() + delta));
        position.set(x);
        const idx = Math.max(0, Math.min(count - 1, Math.round((x - min) / cell)));
        if (idx !== dragIndex.get()) {
          dragIndex.set(idx);
          scheduleOnRN(triggerSelectionHaptic);
        }
      })
      .onFinalize((_event, released) => {
        'worklet';
        if (!dragging.get()) return;
        dragging.set(false);
        if (!released) {
          moveDrop(snapTarget, false);
          return;
        }
        const idx = dragIndex.get();
        moveDrop(dropLeftForIndex(idx, cell, pad), false);
        scheduleOnRN(handleSelectAtIndex, idx);
      });

    const tap = Gesture.Tap()
      .enabled(cell > 0 && count > 0)
      .maxDistance(14)
      .onEnd(event => {
        'worklet';
        const rawX = (rtl ? rowWidth - event.x : event.x) - pad;
        const idx = Math.max(0, Math.min(count - 1, Math.floor(rawX / cell)));
        if (cell > 0) {
          moveDrop(dropLeftForIndex(idx, cell, pad), false);
        }
        scheduleOnRN(handleSelectAtIndex, idx);
      });

    return Gesture.Exclusive(pan, tap);
  }, [
    activeIndex,
    cell,
    count,
    destination,
    dragIndex,
    dragging,
    handleSelectAtIndex,
    moveDrop,
    pad,
    position,
    reduceMotion,
    rowWidth,
    rtl,
    startPosition,
    stretch,
  ]);

  const dropWidth = Math.max(40, cell);
  const dropHeight = height - pad * 2;

  const dropStyle = useAnimatedStyle(() => ({
    opacity: cell > 0 ? 1 : 0,
    transform: [
      { translateX: rtl ? -position.get() : position.get() },
      { scaleX: 1 + stretch.get() * 0.08 },
      { scaleY: 1 - stretch.get() * 0.06 },
    ],
  }));

  const hasIcons = useMemo(() => items.some(item => typeof item.renderIcon === 'function'), [items]);
  const useNativeIosSegmented = Platform.OS === 'ios' && nativeGlassAvailable && !hasIcons && items.length >= 2;
  const nativeValues = useMemo(() => items.map(item => item.label), [items]);
  const handleNativeChange = useCallback(
    (event: { nativeEvent: { selectedSegmentIndex: number } }) => {
      const idx = event?.nativeEvent?.selectedSegmentIndex;
      const item = items[idx];
      if (!item || item.disabled || idx === activeIndex) return;
      triggerSelectionHaptic();
      onSelect(item.key);
    },
    [activeIndex, items, onSelect]
  );

  if (useNativeIosSegmented) {
    return (
      <View style={styles.nativeSegmentedWrap}>
        <SegmentedControl
          values={nativeValues}
          selectedIndex={activeIndex}
          appearance={isDark ? 'dark' : 'light'}
          onChange={handleNativeChange}
          style={{ width: '100%' }}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.track,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: nativeGlassAvailable ? 'transparent' : `${baseBg}${surf.alpha}`,
          borderColor: nativeGlassAvailable
            ? isDark
              ? 'rgba(255,255,255,0.16)'
              : 'rgba(15,23,42,0.08)'
            : surf.border,
        },
      ]}
    >
      {nativeGlassAvailable && (
        <GlassView
          pointerEvents="none"
          glassEffectStyle="regular"
          colorScheme={isDark ? 'dark' : 'light'}
          style={[StyleSheet.absoluteFill, { borderRadius: height / 2 }]}
        />
      )}

      <GestureDetector gesture={gesture}>
        <View
          style={[styles.row, { paddingHorizontal: pad }]}
          onLayout={e => setRowWidth(e.nativeEvent.layout.width)}
        >
          {cell > 0 && (
            <Animated.View
              pointerEvents="none"
              renderToHardwareTextureAndroid
              style={[
                styles.drop,
                {
                  top: pad - 1,
                  width: dropWidth,
                  height: dropHeight,
                  borderRadius: dropHeight / 2,
                  backgroundColor: nativeGlassAvailable ? 'transparent' : surf.drop,
                  borderColor: nativeGlassAvailable
                    ? isDark
                      ? 'rgba(255,255,255,0.28)'
                      : 'rgba(15,23,42,0.1)'
                    : surf.dropBorder,
                  overflow: 'hidden',
                },
                dropStyle,
              ]}
            >
              {nativeGlassAvailable && (
                <GlassView
                  pointerEvents="none"
                  glassEffectStyle="regular"
                  isInteractive
                  tintColor={`${colors.tint}28`}
                  colorScheme={isDark ? 'dark' : 'light'}
                  style={[StyleSheet.absoluteFill, { borderRadius: dropHeight / 2 }]}
                />
              )}
            </Animated.View>
          )}

          {items.map((item, idx) => {
            const isSelected = idx === activeIndex;
            const ink = isSelected
              ? item.activeColor || colors.tint
              : item.inactiveColor || colors.textSecondary;
            return (
              <View
                key={item.key}
                pointerEvents="none"
                style={[styles.cell, item.disabled && { opacity: 0.45 }]}
              >
                {item.renderIcon ? item.renderIcon(isSelected, ink) : null}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.label,
                    {
                      color: ink,
                      fontWeight: isSelected ? '800' : '600',
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </View>
            );
          })}
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  nativeSegmentedWrap: {
    width: '100%',
    justifyContent: 'center',
  },
  track: {
    width: '100%',
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  drop: {
    position: 'absolute',
    start: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderCurve: 'continuous',
  },
  cell: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 2,
  },
  label: {
    fontSize: 10,
    letterSpacing: -0.1,
  },
});
