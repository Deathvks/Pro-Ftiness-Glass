/* mobile/src/components/modals/GymPassPromoModal.tsx */
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { FontAwesome5 } from '@expo/vector-icons';

import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { getContrastTextColor } from '@/utils/colorUtils';

const PROMO_SEEN_PREFIX = 'has_seen_gym_pass_promo_v1_';
const PROMO_ELIGIBLE_PREFIX = 'pfg_gym_pass_promo_eligible_';

export function GymPassPromoModal({ blocked = false }: { blocked?: boolean }) {
  const router = useRouter();
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const theme = useAppStore((s) => s.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const contrastText = getContrastTextColor(colors.tint);
  const userProfile = useAppStore((s) => s.userProfile);
  const userId = userProfile?.id;
  const hasGymConfigured = Boolean(userProfile?.gym_data);
  const promoTrigger = useAppStore((s: any) => s.gymPassPromoTrigger || 0);
  const markHubHighlightSeen = useAppStore((s: any) => s.markHubHighlightSeen);

  const [eligible, setEligible] = useState(false);
  const [delayReady, setDelayReady] = useState(false);

  useEffect(() => {
    if (!userId) {
      setEligible(false);
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    Promise.all([
      AsyncStorage.getItem(`${PROMO_SEEN_PREFIX}${userId}`),
      AsyncStorage.getItem(`${PROMO_ELIGIBLE_PREFIX}${userId}`),
    ])
      .then(([seen, isElig]) => {
        if (cancelled) return;
        const shouldShow = seen !== 'true' && isElig === 'true';
        setEligible(shouldShow);
        if (shouldShow) {
          setDelayReady(false);
          timer = setTimeout(() => {
            if (!cancelled) setDelayReady(true);
          }, 900);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [userId, promoTrigger]);

  const visible = eligible && delayReady && !blocked;
  if (!visible) return null;

  const markSeen = () => {
    if (!userId) return;
    AsyncStorage.setItem(`${PROMO_SEEN_PREFIX}${userId}`, 'true').catch(() => {});
    AsyncStorage.removeItem(`${PROMO_ELIGIBLE_PREFIX}${userId}`).catch(() => {});
    setEligible(false);
  };

  const handleConfigurePass = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    markSeen();
    if (userId) markHubHighlightSeen?.(userId, 'gymPass');
    router.push({ pathname: '/(tabs)/hub', params: { openGymPass: '1' } } as any);
  };

  const handleAddGym = () => {
    void Haptics.selectionAsync().catch(() => {});
    markSeen();
    router.push('/(tabs)' as any);
  };

  const handleClose = () => {
    markSeen();
  };

  const tileBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';

  return (
    <SwipeableBottomSheet
      visible={visible}
      isDark={isDark}
      onClose={handleClose}
      maxHeight="88%"
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 6,
          paddingBottom: Math.max(20, insets.bottom + 14),
          gap: 14,
        }}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: colors.tint + '22', borderColor: colors.tint + '55' },
              ]}
            >
              <FontAwesome5 name="qrcode" size={26} color={colors.tint} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={[styles.kickerPill, { backgroundColor: colors.tint + '20' }]}>
                <FontAwesome5 name="magic" size={9} color={colors.tint} />
                <Text style={[styles.kickerText, { color: colors.tint }]}>NUEVO EN EXPLORAR</Text>
              </View>
              <Text style={[styles.title, { color: colors.text }]}>
                Tu Pase de Gym en la app
              </Text>
            </View>
          </View>
          <LiquidCloseButton onPress={handleClose} />
        </View>

        <Text style={[styles.body, { color: colors.textSecondary }]}>
          Guarda tu{' '}
          <Text style={{ fontWeight: '800', color: colors.text }}>
            QR o código de barras estático
          </Text>{' '}
          y añade tu gimnasio para entrar al torno en un segundo, incluso sin cobertura.
        </Text>

        <View style={styles.featuresRow}>
          <View style={[styles.featureTile, { backgroundColor: tileBg }]}>
            <FontAwesome5 name="wifi" size={15} color={colors.tint} />
            <Text style={[styles.featureText, { color: colors.text }]}>100% offline</Text>
          </View>
          <View style={[styles.featureTile, { backgroundColor: tileBg }]}>
            <FontAwesome5 name="expand" size={15} color="#0ea5e9" />
            <Text style={[styles.featureText, { color: colors.text }]}>Pantalla blanca</Text>
          </View>
          <View style={[styles.featureTile, { backgroundColor: tileBg }]}>
            <FontAwesome5 name="shield-alt" size={15} color="#10b981" />
            <Text style={[styles.featureText, { color: colors.text }]}>Solo en tu móvil</Text>
          </View>
        </View>

        <Text style={[styles.note, { color: colors.textMuted }]}>
          También puedes añadir tu gimnasio en tu perfil para ver a gente que entrena allí. (No válido para QR dinámicos ni apps que bloquean capturas, como Fitness Park.)
        </Text>

        <View style={{ gap: 10, marginTop: 4 }}>
          <TouchableOpacity
            onPress={handleConfigurePass}
            activeOpacity={0.85}
            style={[styles.primaryBtn, { backgroundColor: colors.tint }]}
          >
            <FontAwesome5 name="qrcode" size={16} color={contrastText} />
            <Text style={[styles.primaryBtnText, { color: contrastText }]}>
              Configurar mi pase QR
            </Text>
            <FontAwesome5 name="arrow-right" size={14} color={contrastText} />
          </TouchableOpacity>

          {!hasGymConfigured && (
            <TouchableOpacity
              onPress={handleAddGym}
              activeOpacity={0.8}
              style={[styles.secondaryBtn, { backgroundColor: tileBg }]}
            >
              <FontAwesome5 name="building" size={15} color={colors.tint} />
              <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                Añadir mi gimnasio al perfil
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={handleClose} activeOpacity={0.7} style={styles.dismissBtn}>
            <Text style={[styles.dismissText, { color: colors.textMuted }]}>
              Ahora no (lo encontrarás en Explorar)
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SwipeableBottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 4,
  },
  kickerText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
  featuresRow: {
    flexDirection: 'row',
    gap: 8,
  },
  featureTile: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  featureText: {
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  note: {
    fontSize: 11,
    lineHeight: 16,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '900',
  },
  secondaryBtn: {
    minHeight: 46,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  dismissBtn: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  dismissText: {
    fontSize: 12,
    fontWeight: '600',
  },
});

export default GymPassPromoModal;
