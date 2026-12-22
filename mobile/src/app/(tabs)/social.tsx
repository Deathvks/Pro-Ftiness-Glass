import React, { useCallback, useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import {
  Activity,
  Users,
  Shield,
  UserPlus,
  Search,
  Trophy,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GlassView } from 'expo-glass-effect';

import useAppStore from '@/store/useAppStore';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import {
  getAppleCardSurfaceStyle,
  getThemeBaseBackground,
  getUnselectedControlColors,
  shouldUseContentGlass,
} from '@/constants/theme';
import GlobalHeader from '@/components/GlobalHeader';
import { AndroidHeaderBlurTarget } from '@/components/AndroidHeaderBlur';
import ThemeBackground from '@/components/ThemeBackground';
import { PrivacyModal } from '@/components/modals/PrivacyModal';
import { getContrastTextColor } from '@/utils/routineHelpers';
import { TourTarget } from '@/components/tutorials/TourTarget';
import { useRegisterTourScroll } from '@/components/tutorials/tourRegistry';

// Subcomponents
import { PrivacyBanner } from '@/components/social/PrivacyBanner';
import { StoryBubble } from '@/components/social/StoryBubble';
import {
  StoryComposerModal,
  type StoryComposerStep,
  type StoryUploadFile,
} from '@/components/social/StoryModals';
import { Feed } from '@/components/social/Feed';
import { Leaderboard } from '@/components/social/Leaderboard';
import { FriendsTab } from '@/components/social/FriendsTab';
import { SquadsTab } from '@/components/social/SquadsTab';
import { RequestsTab } from '@/components/social/RequestsTab';
import { SearchTab } from '@/components/social/SearchTab';

type TabKey = 'feed' | 'leaderboard' | 'friends' | 'squads' | 'requests' | 'search';

export default function SocialScreen() {
  const router = useRouter();
  const theme = useAppStore(state => state.theme) || 'oled';
  const colors = useAppColors();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const androidBlurTarget = useRef<React.ComponentRef<typeof View>>(null);
  const tabsScrollRef = useRef<any>(null);
  const mainScrollRef = useRef<any>(null);
  const mainScrollOffsetRef = useRef(0);
  useRegisterTourScroll('/(tabs)/social', mainScrollRef, useCallback(() => mainScrollOffsetRef.current, []));
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const unselectedTab = getUnselectedControlColors(theme);

  const [activeTab, setActiveTab] = useState<TabKey>('feed');
  const activeTutorialId = useAppStore((state: any) => state.activeTutorial?.tutorial?.id);

  useEffect(() => {
    if (activeTutorialId === 'social' && activeTab !== 'feed') {
      setActiveTab('feed');
    }
  }, [activeTutorialId, activeTab]);

  // Zustand Store
  const userProfile = useAppStore(state => state.userProfile);
  const socialFriends = useAppStore(state => state.socialFriends) || [];
  const socialRequests = useAppStore(state => state.socialRequests) || { received: [], sent: [] };
  const stories = useAppStore(state => state.stories) || [];
  const myStories = useAppStore(state => state.myStories) || [];

  const fetchFriends = useAppStore(state => state.fetchFriends);
  const fetchFriendRequests = useAppStore(state => state.fetchFriendRequests);
  const fetchLeaderboard = useAppStore(state => state.fetchLeaderboard);
  const fetchStories = useAppStore(state => state.fetchStories);
  const uploadStory = useAppStore(state => state.uploadStory);

  // Modals state
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [storyComposer, setStoryComposer] = useState<{ visible: boolean; step: StoryComposerStep; session: number }>({
    visible: false, step: 'terms', session: 0,
  });
  const [isUploadingStory, setIsUploadingStory] = useState(false);
  const openStory = useAppStore(state => state.openStory);
  const closeStoryComposer = useCallback(() => setStoryComposer(current => ({ ...current, visible: false })), []);

  // Initial data loading & subscriptions
  useEffect(() => {
    fetchFriends();
    fetchFriendRequests();
    fetchLeaderboard();
  }, []);

  useFocusEffect(
    useCallback(() => {
      // Esperar a que termine el deslizamiento de la gota (~280 ms) antes de refrescar
      // historias y solicitudes para no provocar re-renders en mitad de la animación.
      const timer = setTimeout(() => {
        void fetchFriendRequests?.();
        void fetchStories?.();
      }, 300);
      return () => clearTimeout(timer);
    }, [fetchFriendRequests, fetchStories])
  );

  const visibleStories = stories;
  const receivedRequestsCount = socialRequests?.received?.length || 0;
  const unseenOthersCount = visibleStories.filter((su: any) =>
    su && (su.hasUnseen !== undefined ? su.hasUnseen : su.items?.some((it: any) => !it.viewed))
  ).length;
  const firstUnseenOtherId =
    visibleStories.find((su: any) =>
      su && (su.hasUnseen !== undefined ? su.hasUnseen : su.items?.some((it: any) => !it.viewed))
    )?.userId ?? null;

  // Handle Stories actions
  const initiateStoryUpload = async () => {
    let step: StoryComposerStep = 'upload';
    try {
      if (await AsyncStorage.getItem('story_terms_accepted') !== 'true') step = 'terms';
    } catch {}
    setStoryComposer(current => ({ visible: true, step, session: current.session + 1 }));
  };

  const handleAcceptTerms = async () => {
    try {
      await AsyncStorage.setItem('story_terms_accepted', 'true');
    } catch {}
    setStoryComposer(current => current.visible ? { ...current, step: 'upload' } : current);
  };

  const handleMyStoryClick = () => {
    if (!openStory(userProfile?.id)) initiateStoryUpload();
  };

  const handleUploadStory = async (fileData: StoryUploadFile, privacy: string, isHDR: boolean) => {
    setIsUploadingStory(true);
    try {
      const result = await uploadStory(fileData, privacy, isHDR);
      if (!result?.success) throw new Error(result?.error || 'No se pudo subir la historia.');
      closeStoryComposer();
      showToast('Historia publicada.', 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo subir la historia.';
      return /inapropiado|nsfw|rechazada/i.test(message)
        ? 'La revisión automática detectó contenido no permitido. Elige otro archivo.'
        : message;
    } finally {
      setIsUploadingStory(false);
    }
  };

  const navigateToProfile = (userId: any) => {
    if (userId == null) return;
    router.push({ pathname: '/public-profile/[id]', params: { id: String(userId) } });
  };

  interface TabItem {
    id: TabKey;
    label: string;
    icon: any;
    badge?: number;
  }

  const TABS: TabItem[] = [
    { id: 'feed', label: 'Muro', icon: Activity },
    { id: 'leaderboard', label: 'Ranking', icon: Trophy },
    { id: 'friends', label: 'Amigos', icon: Users },
    { id: 'squads', label: 'Grupos', icon: Shield },
    {
      id: 'requests',
      label: 'Solicitudes',
      icon: UserPlus,
      badge: socialRequests?.received?.length || 0,
    },
    { id: 'search', label: 'Buscar', icon: Search },
  ];

  const handleTabChange = (tabId: TabKey) => {
    setActiveTab(tabId);
    const index = TABS.findIndex(t => t.id === tabId);
    if (index >= 0 && tabsScrollRef.current) {
      tabsScrollRef.current.scrollTo({
        x: Math.max(0, index * 88 - 20),
        animated: true,
      });
    }
  };

  const handleSwitchToSearch = () => {
    handleTabChange('search');
    setTimeout(() => {
      mainScrollRef.current?.scrollTo?.({ y: 240, animated: true });
    }, 150);
  };

  const handleFocusSearch = () => {
    mainScrollRef.current?.scrollTo?.({ y: 260, animated: true });
  };

  const bgColor =
    colors.background === 'transparent'
      ? getThemeBaseBackground(theme)
      : colors.background;

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      <AndroidHeaderBlurTarget target={androidBlurTarget}>
        <ThemeBackground />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <Animated.ScrollView
            ref={mainScrollRef}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              {
                useNativeDriver: false,
                listener: (e: any) => {
                  mainScrollOffsetRef.current = e?.nativeEvent?.contentOffset?.y || 0;
                },
              }
            )}
            scrollEventThrottle={16}
            contentContainerStyle={{
              paddingTop: insets.top + 70,
              paddingBottom: insets.bottom + 100,
            }}
          >
            {/* Page Subtitle Header */}
            <View style={styles.header}>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Conecta y compite con otros atletas
              </Text>
            </View>

            {/* Privacy Banner */}
            <TourTarget id="#social-privacy-banner">
              <View style={{ paddingHorizontal: 16 }}>
                <PrivacyBanner
                  privacy={userProfile?.is_public_profile ? 'public' : 'private'}
                  onNavigate={() => setShowPrivacyModal(true)}
                />
              </View>
            </TourTarget>

            {/* Clear Actionable Indicator: why Comunidad is marked in the navbar */}
            {(receivedRequestsCount > 0 || unseenOthersCount > 0) && (
              <View style={styles.pendingBannerOuter}>
                <View
                  style={[
                    styles.pendingBannerCard,
                    getAppleCardSurfaceStyle(theme, 20),
                    {
                      borderColor: colors.tint + '45',
                      borderWidth: 1,
                    },
                  ]}
                >
                  {shouldUseContentGlass(theme) && (
                    <GlassView
                      glassEffectStyle="regular"
                      colorScheme={isDark ? 'dark' : 'light'}
                      style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
                    />
                  )}
                  <View style={styles.pendingBannerHeader}>
                    <View style={[styles.pendingDot, { backgroundColor: colors.tint }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pendingTitle, { color: colors.text }]}>
                        Pendiente en Comunidad
                      </Text>
                      <Text style={[styles.pendingSubtitle, { color: colors.textSecondary }]}>
                        Completa esto para quitar el aviso de la barra:
                      </Text>
                    </View>
                  </View>

                  <View style={styles.pendingActionsList}>
                    {receivedRequestsCount > 0 && (
                      <View
                        style={[
                          styles.pendingRow,
                          { backgroundColor: unselectedTab.backgroundColor },
                        ]}
                      >
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text style={[styles.pendingRowTitle, { color: colors.text }]}>
                            {receivedRequestsCount}{' '}
                            {receivedRequestsCount === 1
                              ? 'solicitud de amistad pendiente'
                              : 'solicitudes de amistad pendientes'}
                          </Text>
                          <Text style={[styles.pendingRowHint, { color: colors.textSecondary }]}>
                            Acéptala o recházala en Solicitudes.
                          </Text>
                        </View>
                        {activeTab !== 'requests' ? (
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => handleTabChange('requests')}
                            style={[styles.pendingActionBtn, { backgroundColor: colors.tint }]}
                          >
                            <Text
                              style={[
                                styles.pendingActionText,
                                { color: getContrastTextColor(colors.tint) },
                              ]}
                            >
                              Ver solicitudes
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <View
                            style={[
                              styles.pendingHintPill,
                              { backgroundColor: colors.tint + '1F', borderColor: colors.tint + '45' },
                            ]}
                          >
                            <Text style={[styles.pendingHintPillText, { color: colors.tint }]}>
                              Responde abajo
                            </Text>
                          </View>
                        )}
                      </View>
                    )}

                    {unseenOthersCount > 0 && firstUnseenOtherId != null && (
                      <View
                        style={[
                          styles.pendingRow,
                          { backgroundColor: unselectedTab.backgroundColor },
                        ]}
                      >
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text style={[styles.pendingRowTitle, { color: colors.text }]}>
                            {unseenOthersCount}{' '}
                            {unseenOthersCount === 1
                              ? 'historia nueva sin ver'
                              : 'historias nuevas sin ver'}
                          </Text>
                          <Text style={[styles.pendingRowHint, { color: colors.textSecondary }]}>
                            Ábrela para marcarla como vista.
                          </Text>
                        </View>
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => openStory(firstUnseenOtherId)}
                          style={[styles.pendingActionBtn, { backgroundColor: colors.tint }]}
                        >
                          <Text
                            style={[
                              styles.pendingActionText,
                              { color: getContrastTextColor(colors.tint) },
                            ]}
                          >
                            Ver historias
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            )}

            {/* Stories Horizontal Bar */}
            <TourTarget id="#social-stories">
            {(() => {
              const unseenUsers = unseenOthersCount;
              const firstTargetId =
                firstUnseenOtherId ??
                (myStories.length > 0 ? userProfile?.id : visibleStories[0]?.userId);

              return (
                <View
                  style={[
                    styles.storiesSection,
                    {
                      marginHorizontal: 14,
                      borderRadius: 20,
                      paddingTop: 10,
                      paddingBottom: 6,
                      borderWidth: 1,
                      borderColor: unseenUsers > 0 ? colors.tint + '55' : (theme === 'light' || theme === 'ocean' || theme === 'desert' ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'),
                      backgroundColor: unseenUsers > 0 ? colors.tint + '12' : 'transparent',
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: unseenUsers > 0 ? colors.tint : colors.textSecondary }} />
                      <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', color: colors.text }}>
                        Historias
                      </Text>
                    </View>
                    {unseenUsers > 0 && firstTargetId != null && (
                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => openStory(firstTargetId)}
                        style={{
                          backgroundColor: colors.tint,
                          paddingHorizontal: 9,
                          paddingVertical: 3,
                          borderRadius: 999,
                        }}
                      >
                        <Text style={{ fontSize: 10, fontWeight: '900', color: getContrastTextColor(colors.tint), textTransform: 'uppercase', letterSpacing: 0.4 }}>
                          {unseenUsers} {unseenUsers === 1 ? 'nueva • Ver' : 'nuevas • Ver'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={[styles.storiesContainer, { paddingHorizontal: 12 }]}
                  >
                    {/* My Story Bubble */}
                    <StoryBubble
                      user={{
                        ...userProfile,
                        username: userProfile?.username || 'Yo',
                      }}
                      isMe={true}
                      hasStories={myStories.length > 0}
                      hasUnseen={myStories.length > 0}
                      onClick={handleMyStoryClick}
                      onAdd={initiateStoryUpload}
                    />

                    {/* Other Users' Stories */}
                    {visibleStories.map((storyUser: any) => {
                      const rawUser = storyUser.user || {};
                      const username = storyUser.username || rawUser.username || 'Usuario';
                      const avatar =
                        storyUser.profile_image_url ||
                        rawUser.profile_image_url ||
                        storyUser.avatar ||
                        rawUser.avatar;
                      const hasUnseen =
                        storyUser.hasUnseen !== undefined
                          ? storyUser.hasUnseen
                          : storyUser.items?.some((item: any) => !item.viewed);

                      return (
                        <StoryBubble
                          key={storyUser.userId}
                          user={{
                            ...rawUser,
                            id: storyUser.userId,
                            username,
                            avatar,
                            profile_image_url: avatar,
                            role: storyUser.role ?? rawUser.role,
                            trainer_id: storyUser.trainer_id ?? rawUser.trainer_id,
                          }}
                          isMe={false}
                          hasStories={true}
                          hasUnseen={hasUnseen}
                          onClick={() => openStory(storyUser.userId)}
                        />
                      );
                    })}
                  </ScrollView>
                </View>
              );
            })()}
            </TourTarget>

            {/* Horizontal Navigation Tabs */}
            <TourTarget id="#social-tabs">
            <View style={styles.tabsSection}>
              <ScrollView
                ref={tabsScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tabsContainer}
              >
                {TABS.map(tab => {
                  const isActive = activeTab === tab.id;
                  const Icon = tab.icon;

                  return (
                    <TouchableOpacity
                      key={tab.id}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isActive }}
                      activeOpacity={0.75}
                      onPress={() => handleTabChange(tab.id)}
                      style={[
                        styles.tabPill,
                        isActive
                          ? { backgroundColor: colors.tint + '18', borderColor: colors.tint + '48' }
                          : unselectedTab,
                      ]}
                    >
                      <Icon
                        size={16}
                        color={isActive ? colors.tint : colors.textSecondary}
                        style={{ marginRight: 6 }}
                      />

                      <Text
                        style={[
                          styles.tabText,
                          {
                            color: isActive ? colors.tint : colors.textSecondary,
                            fontWeight: isActive ? (Platform.OS === 'ios' ? '700' : '800') : '600',
                          },
                        ]}
                      >
                        {tab.label}
                      </Text>

                      {tab.badge && tab.badge > 0 ? (
                        <View style={styles.tabBadge}>
                          <Text style={styles.tabBadgeText}>{tab.badge}</Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
            </TourTarget>

            {/* Tab Content */}
            {activeTab === 'feed' && <Feed onNavigateProfile={navigateToProfile} visibleStories={visibleStories} myStories={myStories} />}
            {activeTab === 'leaderboard' && (
              <Leaderboard onNavigateProfile={navigateToProfile} />
            )}
            {activeTab === 'friends' && (
              <FriendsTab
                onSwitchToSearch={handleSwitchToSearch}
                onNavigateProfile={navigateToProfile}
              />
            )}
            {activeTab === 'squads' && (
              <SquadsTab onNavigateProfile={navigateToProfile} />
            )}
            {activeTab === 'requests' && (
              <RequestsTab onNavigateProfile={navigateToProfile} />
            )}
            {activeTab === 'search' && (
              <SearchTab
                onNavigateProfile={navigateToProfile}
                onFocusInput={handleFocusSearch}
              />
            )}
          </Animated.ScrollView>
        </KeyboardAvoidingView>
      </AndroidHeaderBlurTarget>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100 }} pointerEvents="box-none">
        <GlobalHeader title="Comunidad" scrollY={scrollY} androidBlurTarget={androidBlurTarget} />
      </View>

      {/* MODALS */}
      <PrivacyModal
        visible={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
      />

      <StoryComposerModal
        {...storyComposer}
        busy={isUploadingStory}
        onClose={closeStoryComposer}
        onAccept={handleAcceptTerms}
        onUpload={handleUploadStory}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  mainTitle: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 4,
    fontWeight: '500',
  },
  storiesSection: {
    marginBottom: 16,
  },
  storiesContainer: {
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  tabsSection: {
    marginBottom: 16,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tabText: {
    fontSize: 13,
  },
  tabBadge: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    marginLeft: 6,
  },
  tabBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
  },
  pendingBannerOuter: {
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  pendingBannerCard: {
    borderRadius: 20,
    padding: 14,
    overflow: 'hidden',
  },
  pendingBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  pendingDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  pendingTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  pendingSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  pendingActionsList: {
    gap: 8,
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pendingRowTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  pendingRowHint: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  pendingActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  pendingActionText: {
    fontSize: 12,
    fontWeight: '800',
  },
  pendingHintPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  pendingHintPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
});
