/* mobile/src/components/nutrition/CaffeineGuideModal.tsx */
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { Coffee, BookOpen, ArrowRight, AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import useAppStore from '@/store/useAppStore';
import { useAppColors } from '@/hooks/useAppColors';
import { SwipeableBottomSheet, getAppleSheetCardStyle } from '@/components/ui/SwipeableBottomSheet';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { getContrastTextColor } from '@/utils/colorUtils';
import { CAFFEINE_PRESETS, calculateCaffeineDeloadPlan } from '@/data/practicalGuides';

interface CaffeineGuideModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenAllGuides: () => void;
  onOpenArticle: (slug: string) => void;
}

const PHASE_COLORS = {
  amber: { border: 'rgba(245, 158, 11, 0.35)', bg: 'rgba(245, 158, 11, 0.12)', text: '#f59e0b' },
  sky: { border: 'rgba(56, 189, 248, 0.35)', bg: 'rgba(56, 189, 248, 0.12)', text: '#38bdf8' },
  emerald: { border: 'rgba(16, 185, 129, 0.35)', bg: 'rgba(16, 185, 129, 0.12)', text: '#10b981' },
};

export const CaffeineGuideModal: React.FC<CaffeineGuideModalProps> = ({
  visible,
  onClose,
  onOpenAllGuides,
  onOpenArticle,
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const theme = useAppStore(state => state.theme) || 'oled';
  const colors = useAppColors();
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const isWide = width >= 640;

  const [mgInput, setMgInput] = useState('200');
  const plan = useMemo(() => calculateCaffeineDeloadPlan(Number(mgInput) || 200), [mgInput]);

  return (
    <SwipeableBottomSheet
      scrollable
      edgeToEdge
      visible={visible}
      onClose={onClose}
      isDark={isDark}
      maxHeight="90%"
      avoidKeyboard
    >
      <View style={styles.sheetInner}>
        {/* Header */}
        <View
          style={[
            styles.header,
            {
              borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.06)',
            },
          ]}
        >
          <View style={styles.headerLeft}>
            <View
              style={[
                styles.headerIconBadge,
                {
                  backgroundColor: 'rgba(245, 158, 11, 0.16)',
                  borderColor: 'rgba(245, 158, 11, 0.35)',
                },
              ]}
            >
              <Coffee size={21} color="#f59e0b" strokeWidth={2.3} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Sparkles size={11} color="#f59e0b" />
                <Text style={{ fontSize: 10, fontWeight: '900', color: '#f59e0b', textTransform: 'uppercase' }}>
                  Guía Científica · 7 Días
                </Text>
              </View>
              <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
                Protocolo de Cafeína
              </Text>
            </View>
          </View>

          <LiquidCloseButton
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            iconColor={colors.textSecondary}
          />
        </View>

        <ScrollView
          style={styles.scrollBody}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 24, 36) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Why it happens */}
          <View style={[styles.card, getAppleSheetCardStyle(isDark, 20, theme)]}>
            <Text style={{ fontSize: 11, fontWeight: '900', color: '#f59e0b', textTransform: 'uppercase', marginBottom: 4 }}>
              ¿Por qué ya no te hace efecto?
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
              Al tomar cafeína cada día, tu cerebro crea más receptores de cansancio para compensar. Cortar a 0 mg de golpe dispara dolor de cabeza y caída de marcas. Baja la dosis a la mitad cada 3 días.
            </Text>
          </View>

          {/* Interactive Calculator */}
          <View
            style={[
              styles.card,
              getAppleSheetCardStyle(isDark, 22, theme),
              { borderColor: 'rgba(245, 158, 11, 0.3)', borderWidth: 1 },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: colors.text }}>
                  Calculadora de descarga
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  Tu consumo habitual diario:
                </Text>
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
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
                  style={{ fontSize: 14, fontWeight: '900', color: '#f59e0b', minWidth: 36, textAlign: 'right', padding: 0 }}
                />
                <Text style={{ fontSize: 11, fontWeight: '800', color: colors.textMuted, marginLeft: 4 }}>mg</Text>
              </View>
            </View>

            {/* Presets Grid (2x2 on phones, 4x1 on wide) */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {CAFFEINE_PRESETS.map(preset => {
                const active = plan.baseMg === preset.mg;
                return (
                  <TouchableOpacity
                    key={preset.id}
                    activeOpacity={0.85}
                    onPress={() => {
                      try { Haptics.selectionAsync(); } catch {}
                      setMgInput(String(preset.mg));
                    }}
                    style={{
                      width: isWide ? '23.8%' : '48.5%',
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

            {/* 3 Phases */}
            <View style={{ gap: 10 }}>
              {plan.phases.map(phase => {
                const tone = PHASE_COLORS[phase.tone];
                return (
                  <View
                    key={phase.id}
                    style={{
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
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.text }}>{phase.targetMg} mg</Text>
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: tone.text }}>{phase.equivalent}</Text>
                    </View>
                    <Text style={{ fontSize: 11.5, color: colors.textSecondary, lineHeight: 16 }}>{phase.tip}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Key reminders */}
          <View style={{ gap: 10 }}>
            <View style={[styles.tipRow, { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.25)' }]}>
              <AlertTriangle size={17} color="#ef4444" style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>Evita cortar a cero de golpe</Text>
                <Text style={{ fontSize: 11.5, color: colors.textSecondary, marginTop: 2 }}>
                  Reducir 50% cada 3 días evita dolor de cabeza y caída de marcas.
                </Text>
              </View>
            </View>
            <View style={[styles.tipRow, { backgroundColor: 'rgba(16, 185, 129, 0.1)', borderColor: 'rgba(16, 185, 129, 0.25)' }]}>
              <CheckCircle2 size={17} color="#10b981" style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>Controla intensidad y descanso</Text>
                <Text style={{ fontSize: 11.5, color: colors.textSecondary, marginTop: 2 }}>
                  Sigue tus cargas reales y descansos entre bloques de fuerza sin depender del pre-entreno.
                </Text>
              </View>
            </View>
          </View>

          {/* Footer CTAs */}
          <View style={{ gap: 10 }}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => {
                onClose();
                onOpenArticle('ciclado-de-cafeina-protocolo-cientifico-receptores-adenosina');
              }}
              style={[styles.primaryBtn, { backgroundColor: colors.tint }]}
            >
              <BookOpen size={16} color={getContrastTextColor(colors.tint)} />
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: getContrastTextColor(colors.tint) }}>
                Leer artículo científico completo
              </Text>
              <ArrowRight size={15} color={getContrastTextColor(colors.tint)} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                onClose();
                onOpenAllGuides();
              }}
              style={[
                styles.secondaryBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                },
              ]}
            >
              <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                Ver todas las guías (Creatina, Descansos, Deload)
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </SwipeableBottomSheet>
  );
};

const styles = StyleSheet.create({
  sheetInner: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  headerIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  scrollBody: { flex: 1 },
  scrollContent: { padding: 16, gap: 14 },
  card: { padding: 14, borderRadius: 20 },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
});
