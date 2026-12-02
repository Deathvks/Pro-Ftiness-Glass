import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Modal,
  View,
  Pressable,
  Animated,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  Dimensions,
  StyleProp,
  ViewStyle,
  useAnimatedValue,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
  type GestureStateChangeEvent,
  type GestureUpdateEvent,
  type PanGestureHandlerEventPayload,
} from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Colors, getThemeBaseBackground } from '@/constants/theme';
import useAppStore from '@/store/useAppStore';
import {
  ModalThemeBackground,
  getThemedModalBorderColor,
  getThemedModalCardColor,
  getThemedModalSurfaceColor,
} from '@/components/ui/ModalThemeBackground';
import { ToastContainer } from '@/components/ui/ToastContainer';

const HEADER_DRAG_HEIGHT = 180;

interface SwipeableSheetModalProps {
  visible: boolean;
  onClose: () => void;
  backdropColor: string;
  dismissOnBackdrop?: boolean;
  dismissible?: boolean;
  avoidKeyboard?: boolean;
  statusBarTranslucent?: boolean;
  navigationBarTranslucent?: boolean;
  dragAreaHeight?: number;
  sheetStyle: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export function SwipeableSheetModal({
  visible,
  onClose,
  backdropColor,
  dismissOnBackdrop = true,
  dismissible = true,
  avoidKeyboard = false,
  statusBarTranslucent = true,
  navigationBarTranslucent = true,
  dragAreaHeight,
  sheetStyle,
  children,
}: SwipeableSheetModalProps) {
  const screenHeight = Dimensions.get('screen').height;
  const translateY = useAnimatedValue(screenHeight);
  const backdropOpacity = useAnimatedValue(0);
  const touchStartY = useRef(0);
  const draggingRef = useRef(false);
  const closingRef = useRef(false);
  const visibleRef = useRef(visible);
  const openCycleRef = useRef(0);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      closingRef.current = false;
      draggingRef.current = false;
      translateY.stopAnimation();
      backdropOpacity.stopAnimation();
      return;
    }

    openCycleRef.current += 1;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    closingRef.current = false;
    draggingRef.current = false;
    translateY.setValue(screenHeight * 0.65);
    backdropOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 26,
        stiffness: 260,
        mass: 0.85,
      }),
    ]).start();

    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      translateY.stopAnimation();
      backdropOpacity.stopAnimation();
    };
  }, [visible, translateY, backdropOpacity, screenHeight]);

  const snapBack = useCallback(() => {
    if (closingRef.current || !visibleRef.current) return;
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 24,
        stiffness: 260,
        mass: 0.8,
      }),
    ]).start();
  }, [translateY, backdropOpacity]);

  const dismissAnimated = useCallback(() => {
    if (!dismissible || closingRef.current || !visibleRef.current) return;
    closingRef.current = true;
    draggingRef.current = false;
    const cycle = openCycleRef.current;
    let closeSent = false;

    const finalizeClose = () => {
      if (closeSent || openCycleRef.current !== cycle) return;
      closeSent = true;
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      onCloseRef.current();
    };

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    // Seguro por si una interrupción nativa/RN cancela el callback de Animated antes de llamar a onClose
    closeTimerRef.current = setTimeout(finalizeClose, 260);

    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: screenHeight,
        duration: 190,
        useNativeDriver: true,
      }),
    ]).start(() => {
      finalizeClose();
    });
  }, [dismissible, translateY, backdropOpacity, screenHeight]);

  const onDragBegin = useCallback(({ absoluteY }: GestureStateChangeEvent<PanGestureHandlerEventPayload>) => {
    if (closingRef.current || !visibleRef.current) return;
    // Native translation can reset when the pan activates. Keep the original touch position.
    touchStartY.current = absoluteY;
    draggingRef.current = true;
  }, []);

  const onDragUpdate = useCallback(({ absoluteY }: GestureUpdateEvent<PanGestureHandlerEventPayload>) => {
    if (closingRef.current || !visibleRef.current) return;
    draggingRef.current = true;
    const distance = Math.max(0, absoluteY - touchStartY.current);
    translateY.setValue(distance);
    backdropOpacity.setValue(Math.max(0.2, 1 - distance / (screenHeight * 0.55)));
  }, [translateY, backdropOpacity, screenHeight]);

  const onDragEnd = useCallback((
    { absoluteY, velocityY }: GestureStateChangeEvent<PanGestureHandlerEventPayload>,
    success: boolean,
  ) => {
    draggingRef.current = false;
    if (closingRef.current || !visibleRef.current) return;
    const distance = absoluteY - touchStartY.current;
    if (success && (distance > 38 || (distance > 12 && velocityY > 240))) {
      dismissAnimated();
      return;
    }
    snapBack();
  }, [dismissAnimated, snapBack]);

  const onDragFinalize = useCallback(() => {
    if (draggingRef.current && !closingRef.current && visibleRef.current) {
      draggingRef.current = false;
      snapBack();
    }
  }, [snapBack]);

  const dragGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(dismissible && visible)
      .runOnJS(true)
      .maxPointers(1)
      .activeOffsetY(8)
      .failOffsetY(-18)
      .failOffsetX([-24, 24])
      .shouldCancelWhenOutside(false);

    // eslint-disable-next-line react-hooks/refs -- Gesture Handler invokes these callbacks after touch events.
    pan.onBegin(onDragBegin).onUpdate(onDragUpdate).onEnd(onDragEnd).onFinalize(onDragFinalize);

    // Restrict where the drag can start so scrollable content can handle its own gestures.
    if (dragAreaHeight !== undefined) pan.hitSlop({ top: 0, height: dragAreaHeight });
    return pan;
  }, [dismissible, visible, dragAreaHeight, onDragBegin, onDragUpdate, onDragEnd, onDragFinalize]);

  const overlay = (
    <View style={styles.overlay}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: backdropOpacity, backgroundColor: backdropColor }]}
      >
        {dismissible && dismissOnBackdrop && <Pressable style={StyleSheet.absoluteFill} onPress={dismissAnimated} />}
      </Animated.View>
      <GestureDetector gesture={dragGesture} touchAction="pan-x">
        <Animated.View style={[sheetStyle, { transform: [{ translateY }] }]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
  const content = avoidKeyboard ? (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.keyboardContainer}
    >
      {overlay}
    </KeyboardAvoidingView>
  ) : overlay;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent={statusBarTranslucent}
      navigationBarTranslucent={navigationBarTranslucent}
      onRequestClose={dismissAnimated}
    >
      {visible ? (
        <GestureHandlerRootView style={styles.rootFlex}>
          <SafeAreaProvider>
            {content}
            <ToastContainer passive />
          </SafeAreaProvider>
        </GestureHandlerRootView>
      ) : null}
    </Modal>
  );
}

export function getAppleSheetSurfaceStyle(isDark: boolean, radius = 28, theme?: string): ViewStyle {
  const activeTheme = theme || useAppStore.getState().theme || (isDark ? 'oled' : 'light');
  return {
    backgroundColor: getThemedModalSurfaceColor(activeTheme),
    borderTopLeftRadius: radius,
    borderTopRightRadius: radius,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderColor: getThemedModalBorderColor(activeTheme),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: isDark ? 0.5 : 0.16,
    shadowRadius: 24,
  };
}

export function getAppleSheetCardStyle(isDark: boolean, radius = 16, theme?: string): ViewStyle {
  const activeTheme = theme || useAppStore.getState().theme || (isDark ? 'oled' : 'light');
  return {
    backgroundColor: getThemedModalCardColor(activeTheme),
    borderRadius: radius,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: getThemedModalBorderColor(activeTheme),
  };
}

interface SwipeableBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  isDark?: boolean;
  backgroundColor?: string;
  maxHeight?: number | `${number}%`;
  height?: number | `${number}%`;
  showGrabber?: boolean;
  avoidKeyboard?: boolean;
  dismissible?: boolean;
  scrollable?: boolean;
  edgeToEdge?: boolean;
  sheetStyle?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

function SheetSafeBody({
  edgeToEdge,
  hasExplicitHeight,
  contentContainerStyle,
  children,
}: {
  edgeToEdge: boolean;
  hasExplicitHeight: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  // Se mide dentro del SafeAreaProvider propio del Modal para no heredar la altura de la TabBar
  const modalInsets = useSafeAreaInsets();
  return (
    <View
      style={[
        {
          flexShrink: 1,
          minHeight: 0,
          paddingBottom: edgeToEdge ? 0 : Math.max(modalInsets.bottom, 16),
        },
        hasExplicitHeight ? { flex: 1 } : undefined,
        contentContainerStyle,
      ]}
    >
      {children}
    </View>
  );
}

export function SwipeableBottomSheet({
  visible,
  onClose,
  isDark = true,
  backgroundColor,
  maxHeight = '90%',
  height,
  showGrabber = true,
  avoidKeyboard = false,
  dismissible = true,
  scrollable = false,
  edgeToEdge = false,
  sheetStyle,
  contentContainerStyle,
  children,
}: SwipeableBottomSheetProps) {
  const theme = useAppStore(state => state.theme) || (isDark ? 'oled' : 'light');
  const resolvedBg = getThemeBaseBackground(theme);
  const resolvedBorder = getThemedModalBorderColor(theme);

  return (
    <SwipeableSheetModal
      visible={visible}
      onClose={onClose}
      backdropColor="rgba(0, 0, 0, 0.68)"
      statusBarTranslucent
      navigationBarTranslucent
      avoidKeyboard={avoidKeyboard}
      dismissible={dismissible}
      dragAreaHeight={scrollable ? HEADER_DRAG_HEIGHT : undefined}
      sheetStyle={[
        styles.sheet,
        {
          backgroundColor: resolvedBg,
          maxHeight,
          height,
          borderWidth: 1,
          borderBottomWidth: 0,
          borderColor: resolvedBorder,
        },
        sheetStyle,
        { backgroundColor: resolvedBg },
      ]}
    >
      <ModalThemeBackground theme={theme} />
      {showGrabber && (
        <View pointerEvents="none" style={styles.grabberArea}>
          <View
            style={[
              styles.grabberPill,
              {
                backgroundColor: isDark
                  ? 'rgba(235, 235, 245, 0.38)'
                  : 'rgba(60, 60, 67, 0.32)',
              },
            ]}
          />
        </View>
      )}
      <SheetSafeBody
        edgeToEdge={edgeToEdge}
        hasExplicitHeight={Boolean(height)}
        contentContainerStyle={contentContainerStyle}
      >
        {children}
      </SheetSafeBody>
    </SwipeableSheetModal>
  );
}

const styles = StyleSheet.create({
  rootFlex: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  grabberArea: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    paddingBottom: 10,
    minHeight: 34,
  },
  grabberPill: {
    width: 44,
    height: 5,
    borderRadius: 2.5,
  },
});
