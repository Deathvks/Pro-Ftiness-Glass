import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Image, Animated, Platform, TouchableOpacity, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { GlassView } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import useAppStore from '@/store/useAppStore';
import { useAppColors } from '@/hooks/useAppColors';
import { hasUnseenChristmasMission } from '@/utils/christmasTheme';
import { getThemeBaseBackground, getAppleCardSurfaceStyle, shouldUseContentGlass, usesFrontendCardSurface } from '@/constants/theme';
import { getContrastTextColor } from '@/utils/colorUtils';
import GlobalHeader from '@/components/GlobalHeader';
import { AndroidHeaderBlurTarget } from '@/components/AndroidHeaderBlur';
import ThemeBackground from '@/components/ThemeBackground';
import { GlassButton } from '@/components/ui/GlassButton';
import { TourTarget } from '@/components/tutorials/TourTarget';
import { useRegisterTourScroll } from '@/components/tutorials/tourRegistry';
import { TutorialsCenterModal } from '@/components/tutorials/TutorialsCenterModal';
import { AppRatingModal } from '@/components/modals/AppRatingModal';
import { AppTutorial, TUTORIAL_COMPLETION_ACTIONS } from '@/data/tutorials';
import { 
  BarChart2, 
  BookOpen,
  MessageCircle, 
  Trophy, 
  Paintbrush, 
  Share2, 
  Newspaper,
  Coffee,
  Info, 
  Settings, 
  Users, 
  ShieldCheck,
  ChevronRight,
  Star,
  Sparkles,
} from 'lucide-react-native';
import { FontAwesome5 } from '@expo/vector-icons';
const FaQrcodeIcon = ({ size, color }: { size: number; color: string }) => (
  <FontAwesome5 name="qrcode" size={size} color={color} />
);
import { AppModeSwitcherSheet } from '@/components/AppModeSwitcherSheet';
import { GymPassModal } from '@/components/modals/GymPassModal';
import { loadGymPasses } from '@/utils/gymPassStorage';
import { APP_MODES, getModeForTabRoute, isModeAllowedForUser, useAppMode } from '@/utils/appMode';

const HubButton = ({
  icon: Icon,
  title,
  description,
  onPress,
  badge = false,
  isComingSoon = false,
  colors,
  rightContent,
  isLast = false,
  iosBadgeColor,
}: any) => {
  const theme = useAppStore(state => state.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);

  if (Platform.OS === 'ios') {
    const badgeTint = iosBadgeColor || colors.tint;
    return (
      <View>
        <TouchableOpacity
          activeOpacity={0.65}
          disabled={isComingSoon}
          onPress={() => {
            if (isComingSoon || !onPress) return;
            try {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            } catch {}
            onPress();
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 13,
            minHeight: 64,
            opacity: isComingSoon ? 0.55 : 1,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 14, marginRight: 8 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                borderCurve: 'continuous',
                backgroundColor: badgeTint,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon size={19} color="#FFFFFF" strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text
                  style={{
                    fontSize: 17,
                    fontWeight: '600',
                    letterSpacing: -0.35,
                    color: colors.text,
                  }}
                >
                  {title}
                </Text>
                {Boolean(isComingSoon) ? (
                  <View
                    style={{
                      backgroundColor: colors.tint + '20',
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: 8,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '700', color: colors.tint, textTransform: 'uppercase' }}>
                      Pronto
                    </Text>
                  </View>
                ) : null}
                {Boolean(badge) && !isComingSoon ? (
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.tint }} />
                ) : null}
              </View>
              {Boolean(description) ? (
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 13,
                    fontWeight: '400',
                    letterSpacing: -0.1,
                    color: colors.textSecondary,
                    marginTop: 1,
                  }}
                >
                  {description}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 8, flexShrink: 0 }}>
            {rightContent}
            <ChevronRight size={17} color={colors.textSecondary} style={{ opacity: 0.4 }} strokeWidth={2.2} />
          </View>
        </TouchableOpacity>
        {!isLast && (
          <View
            style={{
              height: StyleSheet.hairlineWidth,
              marginLeft: 64,
              backgroundColor: isDark ? 'rgba(84, 84, 88, 0.45)' : 'rgba(60, 60, 67, 0.16)',
            }}
          />
        )}
      </View>
    );
  }

  return (
    <GlassButton
      theme={theme}
      color={usesFrontendCardSurface(theme) ? colors.card + 'ff' : undefined}
      noShadow={true}
      onPress={isComingSoon ? undefined : onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
        minHeight: 74,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: 12,
        opacity: isComingSoon ? 0.6 : 1,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0, gap: 14 }}>
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            backgroundColor: colors.tint + '1A',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon size={22} color={colors.tint} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <Text numberOfLines={1} style={{ fontSize: 16.5, fontWeight: 'bold', color: colors.text, flexShrink: 1 }}>{title}</Text>
            {Boolean(isComingSoon) ? (
              <View style={{ backgroundColor: colors.tint + '20', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: colors.tint, textTransform: 'uppercase' }}>Pronto</Text>
              </View>
            ) : null}
            {Boolean(badge) && !isComingSoon ? (
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.tint }} />
            ) : null}
          </View>
          {Boolean(description) ? (
            <Text numberOfLines={2} style={{ fontSize: 13, fontWeight: '500', color: colors.textSecondary, marginTop: 2, lineHeight: 17 }}>{description}</Text>
          ) : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 10, flexShrink: 0 }}>
        {rightContent}
        <ChevronRight size={18} color={colors.textSecondary} style={{ opacity: 0.6 }} />
      </View>
    </GlassButton>
  );
};

export default function Hub() {
  const theme = useAppStore(state => state.theme);
  const themePreference = useAppStore(state => state.themePreference);
  const colors = useAppColors();
  const userProfile = useAppStore(state => state.userProfile);
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ openGymPass?: string }>();
  const isIOS = Platform.OS === 'ios';
  const isDark = !['light', 'ocean', 'desert'].includes(theme || 'oled');

  const getThemeLabel = (t: string) => {
    switch (t) {
      case 'galaxy': return 'Galaxia';
      case 'desert': return 'Desierto';
      case 'desert-dark': return 'Desierto';
      case 'ocean': return 'Océano';
      case 'ocean-dark': return 'Océano';
      case 'oled': return 'OLED';
      case 'dark': return 'Oscuro';
      case 'light': return 'Claro';
      case 'system': return 'Sistema';
      default: return 'Tema';
    }
  };
  
  const isAdmin = userProfile?.role === 'admin';
  const isTrainer = userProfile?.role === 'trainer' || isAdmin;
  const isClient = !isTrainer;

  const unreadChats = useAppStore(state => state.unreadChats);
  const fetchUnreadChats = useAppStore(state => state.fetchUnreadChats);
  const adminReportsCount = useAppStore((state: any) => state.adminReportsCount || 0);
  const adminSecurityAlertCount = useAppStore((state: any) => state.adminSecurityAlertCount || 0);
  const notifications = useAppStore((state: any) => state.notifications || []);
  const hasAdminAlert =
    isAdmin &&
    (adminReportsCount > 0 ||
      adminSecurityAlertCount > 0 ||
      notifications.some((n: any) => !n.is_read && n.type === 'security'));
  const unlockedBadges = useAppStore(state => state.gamification?.unlockedBadges || []);
  const christmasMissionSeen = useAppStore(state => Boolean((state as any).christmasMissionSeen));
  const syncChristmasMissionSeen = useAppStore(state => (state as any).syncChristmasMissionSeen);
  const hubHighlights = useAppStore(state => (state as any).hubHighlights);
  const syncHubHighlights = useAppStore(state => (state as any).syncHubHighlights);
  const markHubHighlightSeen = useAppStore(state => (state as any).markHubHighlightSeen);
  const showTutorialsCenter = useAppStore((state: any) => state.showTutorialsCenter);
  const setShowTutorialsCenter = useAppStore((state: any) => state.setShowTutorialsCenter);
  const startPageTutorial = useAppStore((state: any) => state.startPageTutorial);
  const highlightsReady = Boolean(userProfile?.id && hubHighlights?.userId === userProfile.id);
  const visitedAsesoria = highlightsReady ? Boolean(hubHighlights.asesoriaSeen) : true;
  const visitedChallenges = highlightsReady ? Boolean(hubHighlights.challengesSeen) : true;
  const hasOpenedTutorials = highlightsReady ? Boolean(hubHighlights.tutorialsSeen) : true;
  const visitedGuias = highlightsReady ? Boolean(hubHighlights.guiasSeen) : true;
  const visitedGymPass = highlightsReady ? Boolean(hubHighlights.gymPassSeen) : true;
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [showModeSwitcher, setShowModeSwitcher] = useState(false);
  const [showGymPass, setShowGymPass] = useState(false);
  const [gymPassCount, setGymPassCount] = useState(0);
  const [visitedSecurityBiometric, setVisitedSecurityBiometric] = useState(true);
  const { appMode, allowedModes, setAppMode } = useAppMode(userProfile);

  const syncSecurityBiometricBadge = useCallback(async () => {
    if (!userProfile?.id) {
      setVisitedSecurityBiometric(true);
      return;
    }
    try {
      const seen = await AsyncStorage.getItem(`visited_security_biometric_v1_${userProfile.id}`);
      setVisitedSecurityBiometric(seen === 'true');
    } catch {
      setVisitedSecurityBiometric(true);
    }
  }, [userProfile?.id]);

  useEffect(() => {
    void loadGymPasses(userProfile?.id).then(items => setGymPassCount(items.length));
  }, [userProfile?.id]);

  useEffect(() => {
    if (routeParams?.openGymPass === '1') {
      if (userProfile?.id) {
        markHubHighlightSeen?.(userProfile.id, 'gymPass');
      }
      setShowGymPass(true);
      router.setParams({ openGymPass: undefined } as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeParams?.openGymPass]);

  const showChallengesBadge =
    !visitedChallenges ||
    hasUnseenChristmasMission(userProfile, unlockedBadges, christmasMissionSeen);

  useEffect(() => {
    if (userProfile?.id) {
      syncHubHighlights?.(userProfile.id);
      syncChristmasMissionSeen?.(userProfile.id);
      void syncSecurityBiometricBadge();
      fetchUnreadChats?.();
    }
  }, [userProfile?.id, fetchUnreadChats, syncChristmasMissionSeen, syncHubHighlights, syncSecurityBiometricBadge]);

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => {
        if (userProfile?.id) {
          syncHubHighlights?.(userProfile.id);
          syncChristmasMissionSeen?.(userProfile.id);
          void syncSecurityBiometricBadge();
        }
      }, 300);
      try {
        if (typeof localStorage !== 'undefined' && localStorage.getItem('open_tutorials_on_hub') === 'true') {
          localStorage.removeItem('open_tutorials_on_hub');
          setShowTutorialsCenter(true);
        }
      } catch {}
      return () => clearTimeout(timer);
    }, [setShowTutorialsCenter, userProfile?.id, syncChristmasMissionSeen, syncHubHighlights, syncSecurityBiometricBadge]),
  );

  const handleOpenTutorials = () => {
    if (userProfile?.id) {
      markHubHighlightSeen?.(userProfile.id, 'tutorials');
    }
    setShowTutorialsCenter(true);
  };

  const handleStartTutorial = (tutorial: AppTutorial) => {
    const store: any = useAppStore.getState();
    const completionAction = TUTORIAL_COMPLETION_ACTIONS[tutorial.id];
    if (completionAction && store[completionAction]) store[completionAction]();
    let modeChanged = false;
    if (Array.isArray(tutorial.modeViews) && tutorial.modeViews.length > 0) {
      if (!tutorial.modeViews.includes(appMode as any)) {
        const targetMode = tutorial.modeViews.find(m => isModeAllowedForUser(m, userProfile));
        if (targetMode) {
          setAppMode(targetMode);
          modeChanged = true;
        }
      }
    } else {
      const inferredMode = getModeForTabRoute(tutorial.route, appMode, userProfile);
      if (inferredMode) {
        setAppMode(inferredMode);
        modeChanged = true;
      }
    }
    setShowTutorialsCenter(false);
    startPageTutorial(tutorial, true);
    const navigate = () => {
      if (tutorial.id === 'routines') {
        router.push({ pathname: '/(tabs)/routines', params: { tab: 'myRoutines' } } as any);
      } else {
        router.push(tutorial.route as any);
      }
    };
    if (modeChanged) {
      setTimeout(navigate, 90);
    } else {
      navigate();
    }
  };

  const scrollY = React.useRef(new Animated.Value(0)).current;
  const scrollOffsetRef = useRef(0);
  const scrollViewRef = useRef<any>(null);
  const androidBlurTarget = React.useRef<React.ComponentRef<typeof View>>(null);
  const insets = useSafeAreaInsets();
  const useGlass = shouldUseContentGlass(theme);

  useRegisterTourScroll('/(tabs)/hub', scrollViewRef, useCallback(() => scrollOffsetRef.current, []));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background === 'transparent' ? getThemeBaseBackground(theme) : colors.background }}>
      <AndroidHeaderBlurTarget target={androidBlurTarget}>
        <ThemeBackground />
        <Animated.ScrollView
          ref={scrollViewRef}
          contentContainerStyle={{ padding: 16, paddingTop: insets.top + 72, paddingBottom: 150 }}
          showsVerticalScrollIndicator={false}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
            useNativeDriver: true,
            listener: (e: any) => {
              scrollOffsetRef.current = e?.nativeEvent?.contentOffset?.y || 0;
            },
          })}
          scrollEventThrottle={16}
        >

          {/* Banner Hero */}
          <View
            style={{
              width: '100%',
              height: isIOS ? 184 : 192,
              borderRadius: isIOS ? 20 : 24,
              borderCurve: 'continuous',
              overflow: 'hidden',
              marginBottom: isIOS ? 20 : 24,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: isIOS ? 4 : 8 },
              shadowOpacity: isIOS ? 0.14 : 0.2,
              shadowRadius: isIOS ? 12 : 16,
              elevation: 5,
            }}
          >
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
              <Image
                source={{ uri: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80' }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.85)']}
                style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '100%' }}
              />
              <View style={{ padding: 20 }}>
                <Text
                  style={{
                    fontSize: isIOS ? 26 : 28,
                    fontWeight: isIOS ? '700' : '900',
                    letterSpacing: isIOS ? -0.5 : 0,
                    color: '#fff',
                    marginBottom: 4,
                  }}
                >
                  Explorar
                </Text>
                <Text style={{ fontSize: 14, fontWeight: '500', color: 'rgba(255,255,255,0.9)', lineHeight: 20 }}>
                  Tu centro de control. Descubre retos, ajusta tu perfil y analiza todo tu progreso en un solo lugar.
                </Text>
              </View>
            </View>
          </View>

          {/* Lista de Accesos Directos (Inset Grouped en iOS 26-27, Tarjetas en Android/Web) */}
          <View
            style={
              isIOS
                ? [
                    getAppleCardSurfaceStyle(theme, 20),
                    { overflow: 'hidden' },
                  ]
                : undefined
            }
          >
            {isIOS && useGlass && (
              <GlassView
                glassEffectStyle="regular"
                colorScheme={isDark ? 'dark' : 'light'}
                style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
              />
            )}

            {allowedModes.length > 1 && (
              <HubButton
                icon={Sparkles}
                title={`Modo: ${APP_MODES[appMode]?.label || 'Vista Normal'}`}
                description="Cambia al instante entre modos disponibles"
                colors={colors}
                iosBadgeColor={colors.tint}
                onPress={() => setShowModeSwitcher(true)}
              />
            )}

            <TourTarget id="#hub-tutorials">
              <HubButton
                icon={BookOpen}
                title="Tutoriales"
                description="Guías visuales de cada sección"
                colors={colors}
                iosBadgeColor={colors.tint}
                badge={!hasOpenedTutorials}
                rightContent={
                  !hasOpenedTutorials ? (
                    <View style={{ backgroundColor: colors.tint, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 }}>
                      <Text style={{ fontSize: 10, fontWeight: '900', color: getContrastTextColor(colors.tint), textTransform: 'uppercase' }}>
                        Nuevo
                      </Text>
                    </View>
                  ) : null
                }
                onPress={handleOpenTutorials}
              />
            </TourTarget>

            <TourTarget id="#hub-progress">
              <HubButton
                icon={BarChart2}
                title="Tu Progreso"
                description="Estadísticas, RM y volumen"
                colors={colors}
                iosBadgeColor={colors.tint}
                onPress={() => router.push('/progress' as any)}
              />
            </TourTarget>

            <HubButton
              icon={FaQrcodeIcon}
              title="Pase de Gym"
              description={gymPassCount > 0 ? `${gymPassCount} ${gymPassCount === 1 ? 'pase guardado' : 'pases guardados'} offline` : 'Guarda tu QR o código de barras'}
              colors={colors}
              iosBadgeColor="#30D158"
              badge={!visitedGymPass}
              rightContent={
                !visitedGymPass ? (
                  <View style={{ backgroundColor: colors.tint, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 }}>
                    <Text style={{ fontSize: 10, fontWeight: '900', color: getContrastTextColor(colors.tint), textTransform: 'uppercase' }}>
                      Nuevo
                    </Text>
                  </View>
                ) : null
              }
              onPress={() => {
                if (userProfile?.id) {
                  markHubHighlightSeen?.(userProfile.id, 'gymPass');
                }
                setShowGymPass(true);
              }}
            />

            {isClient && (
              <HubButton
                icon={MessageCircle}
                title="Asesoría"
                description="Habla con tu entrenador"
                colors={colors}
                iosBadgeColor="#0A84FF"
                badge={Boolean(!visitedAsesoria || (Number(unreadChats) > 0))}
                onPress={() => {
                  if (userProfile?.id) {
                    markHubHighlightSeen?.(userProfile.id, 'asesoria');
                  }
                  router.push('/asesoria' as any);
                }}
              />
            )}

            <TourTarget id="#hub-challenges">
              <HubButton
                icon={Trophy}
                title="Retos y Misiones"
                description="Gana +1.000 XP para ambos y recompensas"
                colors={colors}
                iosBadgeColor="#FF9F0A"
                badge={showChallengesBadge}
                onPress={() => {
                  if (userProfile?.id) {
                    markHubHighlightSeen?.(userProfile.id, 'challenges');
                  }
                  router.push('/challenges' as any);
                }}
              />
            </TourTarget>

            <TourTarget id="#hub-appearance">
              <HubButton
                icon={Paintbrush}
                title="Apariencia"
                description="4 temas exclusivos, acentos y colores"
                colors={colors}
                iosBadgeColor="#BF5AF2"
                onPress={() => router.push('/appearance')}
                rightContent={
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: isIOS
                        ? (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)')
                        : colors.tint + '16',
                      borderWidth: isIOS ? 0 : 1,
                      borderColor: colors.tint + '35',
                      maxWidth: 118,
                    }}
                  >
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: colors.tint,
                        borderWidth: 1.5,
                        borderColor: 'rgba(255, 255, 255, 0.45)',
                        flexShrink: 0,
                      }}
                    />
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: isIOS ? colors.textSecondary : colors.tint,
                        letterSpacing: -0.2,
                        flexShrink: 1,
                      }}
                    >
                      {getThemeLabel(themePreference || theme)}
                    </Text>
                  </View>
                }
              />
            </TourTarget>

            <HubButton
              icon={Share2}
              title="Nuestras Redes"
              description="Instagram, TikTok y YouTube"
              colors={colors}
              iosBadgeColor="#FF2D55"
              onPress={() => router.push('/social-networks' as any)}
            />

            <HubButton
              icon={Coffee}
              title="Guías Científicas"
              description="Protocolo cafeína (-50%), creatina y descansos"
              colors={colors}
              iosBadgeColor="#f59e0b"
              badge={!visitedGuias}
              onPress={() => {
                if (userProfile?.id) {
                  markHubHighlightSeen?.(userProfile.id, 'guias');
                }
                router.push('/guias' as any);
              }}
            />

            <HubButton
              icon={Newspaper}
              title="Noticias y Artículos"
              description="Ciencia, nutrición y novedades"
              colors={colors}
              iosBadgeColor="#0A84FF"
              onPress={() => router.push('/noticias')}
            />

            <HubButton
              icon={Info}
              title="Soporte"
              description="Ayuda, descargas y app info"
              colors={colors}
              iosBadgeColor="#30D158"
              onPress={() => router.push('/support' as any)}
            />

            {(() => {
              const showAdminButton = isAdmin && appMode !== 'admin';
              return (
                <>
                  <TourTarget id="#hub-settings">
                    <HubButton
                      icon={Settings}
                      title="Ajustes"
                      description="Cuenta, privacidad y notificaciones"
                      colors={colors}
                      iosBadgeColor="#8E8E93"
                      badge={!visitedSecurityBiometric}
                      rightContent={
                        !visitedSecurityBiometric ? (
                          <View style={{ backgroundColor: colors.tint + '22', borderWidth: 1, borderColor: colors.tint + '4D', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 }}>
                            <Text style={{ fontSize: 10, fontWeight: '900', color: colors.tint, textTransform: 'uppercase' }}>
                              Nuevo
                            </Text>
                          </View>
                        ) : null
                      }
                      isLast={!isTrainer && !showAdminButton}
                      onPress={() => router.push('/settings' as any)}
                    />
                  </TourTarget>

                  {isTrainer && (
                    <HubButton
                      icon={Users}
                      title="Panel de Entrenador"
                      description="Gestión de clientes y cuestionarios"
                      colors={colors}
                      iosBadgeColor="#5E5CE6"
                      badge={Number(unreadChats) > 0}
                      isLast={!showAdminButton}
                      onPress={() => router.push('/trainerPanel')}
                    />
                  )}

                  {showAdminButton && (
                    <HubButton
                      icon={ShieldCheck}
                      title="Panel Admin"
                      description="Gestión de usuarios y sistema"
                      colors={colors}
                      iosBadgeColor="#FF453A"
                      badge={hasAdminAlert}
                      isLast={true}
                      onPress={() => router.push('/admin')}
                    />
                  )}
                </>
              );
            })()}

          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              setShowRatingModal(true);
            }}
            style={[
              getAppleCardSurfaceStyle(theme, 22),
              {
                marginTop: 16,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: 'rgba(245, 158, 11, 0.32)',
              },
            ]}
          >
            <LinearGradient
              colors={
                theme === 'oled' || ['neon', 'midnight', 'sunset', 'cyberpunk', 'bloodmoon', 'aurora', 'abyss'].includes(theme)
                  ? ['rgba(245, 158, 11, 0.22)', 'rgba(249, 115, 22, 0.10)', 'rgba(234, 179, 8, 0.08)']
                  : ['rgba(245, 158, 11, 0.16)', 'rgba(251, 146, 60, 0.08)', 'rgba(254, 243, 199, 0.35)']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 18,
                paddingVertical: 15,
                gap: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: 'rgba(245, 158, 11, 0.22)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Star size={20} color="#f59e0b" fill="#f59e0b" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                    ¿Qué nota nos pones?
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                    Valora la app y comparte tu opinión con nosotros
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color="#f59e0b" />
            </LinearGradient>
          </TouchableOpacity>

        </Animated.ScrollView>
      </AndroidHeaderBlurTarget>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100 }} pointerEvents="box-none">
        <GlobalHeader title="Menú" scrollY={scrollY} androidBlurTarget={androidBlurTarget} />
      </View>
      <TutorialsCenterModal
        visible={Boolean(showTutorialsCenter)}
        userRole={userProfile?.role}
        currentMode={appMode}
        onClose={() => setShowTutorialsCenter(false)}
        onStart={handleStartTutorial}
      />
      <AppRatingModal
        visible={showRatingModal}
        onClose={() => setShowRatingModal(false)}
      />
      <AppModeSwitcherSheet
        visible={showModeSwitcher}
        onClose={() => setShowModeSwitcher(false)}
      />
      <GymPassModal
        visible={showGymPass}
        onClose={() => setShowGymPass(false)}
        userId={userProfile?.id}
        onPassesChange={count => setGymPassCount(count)}
      />
    </View>
  );
}
