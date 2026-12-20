/* mobile/src/app/guias.tsx */
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  useWindowDimensions,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Coffee,
  Zap,
  Clock,
  TrendingUp,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Newspaper,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import AnimatedScreen from '@/components/AnimatedScreen';
import GlobalHeader from '@/components/GlobalHeader';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { getContrastTextColor } from '@/utils/colorUtils';
import { getAppleCardSurfaceStyle } from '@/constants/theme';
import {
  CAFFEINE_PRESETS,
  PRACTICAL_GUIDES,
  calculateCaffeineDeloadPlan,
} from '@/data/practicalGuides';

const GUIDE_CATEGORIES = ['Todas', 'Suplementación', 'Fuerza y Descanso'] as const;

const ACCENT_STYLES: Record<string, { color: string; bg: string; border: string }> = {
  amber: { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(245, 158, 11, 0.35)' },
  cyan: { color: '#06b6d4', bg: 'rgba(6, 182, 212, 0.14)', border: 'rgba(6, 182, 212, 0.35)' },
  emerald: { color: '#10b981', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.35)' },
  purple: { color: '#a855f7', bg: 'rgba(168, 85, 247, 0.14)', border: 'rgba(168, 85, 247, 0.35)' },
};

const PHASE_COLORS = {
  amber: { border: 'rgba(245, 158, 11, 0.35)', bg: 'rgba(245, 158, 11, 0.12)', text: '#f59e0b' },
  sky: { border: 'rgba(56, 189, 248, 0.35)', bg: 'rgba(56, 189, 248, 0.12)', text: '#38bdf8' },
  emerald: { border: 'rgba(16, 185, 129, 0.35)', bg: 'rgba(16, 185, 129, 0.12)', text: '#10b981' },
};

const getGuideIcon = (id: string) => {
  switch (id) {
    case 'protocolo-cafeina':
      return Coffee;
    case 'creatina-hidratacion':
      return Zap;
    case 'tiempos-descanso':
      return Clock;
    case 'semana-descarga':
      return TrendingUp;
    default:
      return BookOpen;
  }
};

export default function GuidesScreen() {
  const router = useRouter();
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme) || 'oled';
  const isAuthenticated = useAppStore(state => state.isAuthenticated);
  const userProfile = useAppStore(state => state.userProfile);
  const markHubHighlightSeen = useAppStore(state => (state as any).markHubHighlightSeen);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const { width } = useWindowDimensions();
  const isTablet = width >= 680;

  useEffect(() => {
    if (userProfile?.id) {
      markHubHighlightSeen?.(userProfile.id, 'guias');
    }
  }, [userProfile?.id, markHubHighlightSeen]);

  const [category, setCategory] = useState<(typeof GUIDE_CATEGORIES)[number]>('Todas');
  const [mgInput, setMgInput] = useState('200');
  const [expandedId, setExpandedId] = useState<string | null>('protocolo-cafeina');

  const deloadPlan = useMemo(() => calculateCaffeineDeloadPlan(Number(mgInput) || 200), [mgInput]);

  const filteredGuides = useMemo(() => {
    if (category === 'Todas') return PRACTICAL_GUIDES;
    return PRACTICAL_GUIDES.filter(g => g.category === category);
  }, [category]);

  const openArticle = (slug: string) => {
    router.push({ pathname: '/noticias/[slug]', params: { slug } } as any);
  };

  return (
    <AnimatedScreen
      fixedHeader
      paddingBottom={48}
      keyboardShouldPersistTaps="handled"
      header={
        <GlobalHeader
          title="Guías Científicas"
          showBackButton
          hideRightButtons
          showBackground={false}
          onBackPress={() =>
            router.canGoBack() ? router.back() : router.replace((isAuthenticated ? '/(tabs)/hub' : '/login') as any)
          }
        />
      }
    >
      <View style={styles.container}>
        {/* Intro */}
        <View style={{ gap: 6 }}>
          <View style={styles.kickerBadge}>
            <Sparkles size={12} color="#f59e0b" />
            <Text style={styles.kickerText}>Protocolos Prácticos</Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            Cafeína, Creatina y Rendimiento Real
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Aplica la descarga de cafeína en 7 días (-50% cada 3 días), optimiza descansos entre bloques de fuerza y evita mitos.
          </Text>
        </View>

        {/* Interactive Caffeine Deload Calculator */}
        <View
          style={[
            getAppleCardSurfaceStyle(theme, 22),
            {
              padding: 16,
              borderWidth: 1,
              borderColor: 'rgba(245, 158, 11, 0.32)',
              backgroundColor: colors.card,
              gap: 12,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 14,
                  backgroundColor: 'rgba(245, 158, 11, 0.16)',
                  borderWidth: 1,
                  borderColor: 'rgba(245, 158, 11, 0.35)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Coffee size={20} color="#f59e0b" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, fontWeight: '900', color: '#f59e0b', textTransform: 'uppercase' }}>
                  Calculadora Interactiva · 7 Días
                </Text>
                <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text }}>
                  Protocolo de Cafeína
                </Text>
              </View>
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                borderRadius: 12,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderWidth: 1,
                borderColor: 'rgba(245, 158, 11, 0.35)',
              }}
            >
              <TextInput
                value={mgInput}
                onChangeText={val => setMgInput(val.replace(/[^0-9]/g, '').slice(0, 3))}
                keyboardType="number-pad"
                maxLength={3}
                style={{ fontSize: 14, fontWeight: '900', color: '#f59e0b', minWidth: 34, textAlign: 'right', padding: 0 }}
              />
              <Text style={{ fontSize: 11, fontWeight: '800', color: colors.textMuted, marginLeft: 4 }}>mg</Text>
            </View>
          </View>

          <Text style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 }}>
            Elige tu dosis actual para calcular exactamente cuánto bajar cada 3 días sin sufrir dolores de cabeza ni bajones de fuerza:
          </Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {CAFFEINE_PRESETS.map(preset => {
              const active = deloadPlan.baseMg === preset.mg;
              return (
                <TouchableOpacity
                  key={preset.id}
                  activeOpacity={0.85}
                  onPress={() => {
                    try { Haptics.selectionAsync(); } catch {}
                    setMgInput(String(preset.mg));
                  }}
                  style={{
                    width: isTablet ? '23.8%' : '48.5%',
                    padding: 10,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: active ? '#f59e0b' : colors.border,
                    backgroundColor: active
                      ? 'rgba(245, 158, 11, 0.16)'
                      : isDark
                      ? 'rgba(255,255,255,0.04)'
                      : 'rgba(0,0,0,0.03)',
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#f59e0b' }}>{preset.shortLabel}</Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ flexDirection: isTablet ? 'row' : 'column', gap: 10 }}>
            {deloadPlan.phases.map(phase => {
              const tone = PHASE_COLORS[phase.tone];
              return (
                <View
                  key={phase.id}
                  style={{
                    flex: isTablet ? 1 : undefined,
                    borderRadius: 16,
                    padding: 12,
                    borderWidth: 1,
                    borderColor: tone.border,
                    backgroundColor: tone.bg,
                    gap: 4,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: colors.text }}>{phase.days}</Text>
                    <View style={{ backgroundColor: tone.bg, borderColor: tone.border, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                      <Text style={{ fontSize: 10, fontWeight: '900', color: tone.text, textTransform: 'uppercase' }}>
                        {phase.badge}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 21, fontWeight: '900', color: colors.text }}>{phase.targetMg} mg/día</Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: tone.text }}>{phase.equivalent}</Text>
                  <Text style={{ fontSize: 11.5, color: colors.textSecondary, lineHeight: 16 }}>{phase.tip}</Text>
                </View>
              );
            })}
          </View>

          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => openArticle('ciclado-de-cafeina-protocolo-cientifico-receptores-adenosina')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: colors.tint,
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 14,
            }}
          >
            <BookOpen size={15} color={getContrastTextColor(colors.tint)} />
            <Text style={{ fontSize: 13, fontWeight: '900', color: getContrastTextColor(colors.tint) }}>
              Leer artículo completo de cafeína
            </Text>
            <ArrowRight size={14} color={getContrastTextColor(colors.tint)} />
          </TouchableOpacity>
        </View>

        {/* Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
          {GUIDE_CATEGORIES.map(cat => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                activeOpacity={0.85}
                onPress={() => setCategory(cat)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: active ? colors.tint : colors.card,
                  borderWidth: 1,
                  borderColor: active ? colors.tint : colors.border,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: active ? getContrastTextColor(colors.tint) : colors.text }}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/noticias' as any)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Newspaper size={13} color={colors.tint} />
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>Todos los artículos</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Guide Cards */}
        <View style={{ flexDirection: isTablet ? 'row' : 'column', flexWrap: isTablet ? 'wrap' : 'nowrap', gap: 14 }}>
          {filteredGuides.map(guide => {
            const Icon = getGuideIcon(guide.id);
            const acc = ACCENT_STYLES[guide.accent] || ACCENT_STYLES.amber;
            const isExpanded = expandedId === guide.id;
            const steps = isExpanded ? guide.steps : guide.steps.slice(0, 2);

            return (
              <View
                key={guide.id}
                style={[
                  getAppleCardSurfaceStyle(theme, 22),
                  {
                    width: isTablet ? '48.8%' : '100%',
                    padding: 16,
                    borderWidth: 1,
                    borderColor: acc.border,
                    backgroundColor: colors.card,
                    gap: 10,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 14,
                      backgroundColor: acc.bg,
                      borderWidth: 1,
                      borderColor: acc.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={20} color={acc.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                      <View style={{ backgroundColor: acc.bg, borderColor: acc.border, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                        <Text style={{ fontSize: 10, fontWeight: '900', color: acc.color, textTransform: 'uppercase' }}>
                          {guide.badge}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>
                        {guide.category} · {guide.readTime}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 15.5, fontWeight: '900', color: colors.text, lineHeight: 21 }}>
                      {guide.title}
                    </Text>
                  </View>
                </View>

                <Text style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 }}>
                  {guide.summary}
                </Text>

                <View style={{ gap: 8 }}>
                  {steps.map((s, idx) => (
                    <View
                      key={idx}
                      style={{
                        borderRadius: 14,
                        padding: 10,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>{s.title}</Text>
                      <Text style={{ fontSize: 11.5, color: colors.textSecondary, marginTop: 2, lineHeight: 16 }}>
                        {s.detail}
                      </Text>
                    </View>
                  ))}
                </View>

                {guide.steps.length > 2 && (
                  <TouchableOpacity activeOpacity={0.8} onPress={() => setExpandedId(isExpanded ? null : guide.id)}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: colors.tint }}>
                      {isExpanded ? 'Ver menos pasos' : `Ver los ${guide.steps.length} pasos completos`}
                    </Text>
                  </TouchableOpacity>
                )}

                {isExpanded && (
                  <View style={{ borderRadius: 14, padding: 10, backgroundColor: 'rgba(16, 185, 129, 0.1)', gap: 6 }}>
                    {guide.keyRules.map((rule, rIdx) => (
                      <View key={rIdx} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
                        <CheckCircle2 size={14} color="#10b981" style={{ marginTop: 2 }} />
                        <Text style={{ flex: 1, fontSize: 11.5, color: colors.text, lineHeight: 16 }}>{rule}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => openArticle(guide.articleSlug)}
                    style={{
                      flex: 1,
                      minWidth: 140,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
                    }}
                  >
                    <BookOpen size={14} color={colors.tint} />
                    <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>Artículo</Text>
                  </TouchableOpacity>
                  {Boolean(guide.inAppRoute && guide.inAppLabel) && (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => router.push((isAuthenticated ? guide.inAppRoute : '/register') as any)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        paddingVertical: 10,
                        paddingHorizontal: 14,
                        borderRadius: 12,
                        backgroundColor: colors.tint + '22',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '900', color: colors.tint }}>{guide.inAppLabel}</Text>
                      <ArrowRight size={13} color={colors.tint} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </AnimatedScreen>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, gap: 16 },
  kickerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.32)',
  },
  kickerText: { fontSize: 10.5, fontWeight: '900', color: '#f59e0b', textTransform: 'uppercase' },
  title: { fontSize: 24, fontWeight: '900', letterSpacing: -0.4 },
  subtitle: { fontSize: 13.5, lineHeight: 19 },
});
