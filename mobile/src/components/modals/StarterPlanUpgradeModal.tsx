/* mobile/src/components/modals/StarterPlanUpgradeModal.tsx */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, Dumbbell, MessageCircle, PlayCircle, Sparkles, Timer } from 'lucide-react-native';

import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import { GlassButton, LiquidCloseButton } from '@/components/ui/GlassButton';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { ackStarterUpgrade, getStarterUpgradeStatus } from '@/services/routineService';
import { getContrastTextColor } from '@/utils/colorUtils';

interface StarterUpgradeInfo {
  pending: boolean;
  goal?: string;
  routineCount?: number;
  routineNames?: string[];
}

const GOAL_LABELS: Record<string, string> = {
  gain: 'ganar masa muscular',
  lose: 'perder grasa',
  recomp: 'recomposición corporal',
  maintain: 'mantenerte en forma y salud',
};

export function StarterPlanUpgradeModal({ blocked = false }: { blocked?: boolean }) {
  const router = useRouter();
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const theme = useAppStore((s) => s.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const userId = useAppStore((s) => s.userProfile?.id);
  const [status, setStatus] = useState<StarterUpgradeInfo | null>(null);
  const [busy, setBusy] = useState(false);

  const visible = Boolean(status?.pending) && !blocked;

  useEffect(() => {
    if (!userId) {
      setStatus(null);
      return;
    }
    let cancelled = false;
    getStarterUpgradeStatus()
      .then((res: StarterUpgradeInfo) => {
        if (!cancelled && res?.pending) {
          setStatus(res);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!visible) return null;

  const handleAction = async (next: 'close' | 'routines' | 'ai' | 'asesoria') => {
    if (busy) return;
    setBusy(true);
    try {
      await ackStarterUpgrade().catch(() => {});
      await (useAppStore.getState() as any).refreshRoutines?.().catch?.(() => {});
    } finally {
      setStatus(null);
      setBusy(false);
    }

    if (next === 'routines') router.push('/(tabs)/routines' as any);
    if (next === 'ai') router.push('/(tabs)/routines?openAI=1' as any);
    if (next === 'asesoria') router.push('/asesoria' as any);
  };

  const goalText = (status?.goal && GOAL_LABELS[status.goal]) || 'tu objetivo';

  return (
    <SwipeableBottomSheet
      visible={visible}
      isDark={isDark}
      onClose={() => void handleAction('close')}
      maxHeight="88%"
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 4,
          paddingBottom: Math.max(20, insets.bottom + 14),
          gap: 14,
        }}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={[styles.iconBox, { backgroundColor: colors.tint + '22' }]}>
              <Dumbbell size={22} color={colors.tint} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.kickerRow}>
                <CheckCircle2 size={12} color={colors.tint} />
                <Text style={[styles.kicker, { color: colors.tint }]}>PLAN INICIAL MEJORADO</Text>
              </View>
              <Text style={[styles.title, { color: colors.text }]}>Actualizamos tus 3 rutinas</Text>
            </View>
          </View>
          <LiquidCloseButton onPress={() => void handleAction('close')} />
        </View>

        <Text style={[styles.body, { color: colors.textSecondary }]}>
          Hemos revisado a conciencia tu plan inicial para{' '}
          <Text style={{ color: colors.text, fontWeight: '800' }}>{goalText}</Text> y lo hemos
          sustituido por una programación más equilibrada, segura e inteligente.
        </Text>

        {/* Puntos clave */}
        <View style={{ gap: 10 }}>
          <View style={[styles.featureCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <PlayCircle size={18} color={colors.tint} style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.featureTitle, { color: colors.text }]}>Vídeos e imágenes en cada ejercicio</Text>
              <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>
                Todos los ejercicios están vinculados al catálogo con demostración visual y notas de técnica.
              </Text>
            </View>
          </View>

          <View style={[styles.featureCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Timer size={18} color="#0ea5e9" style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.featureTitle, { color: colors.text }]}>Descansos y selección inteligente</Text>
              <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>
                Series, repeticiones y descansos reales según cada ejercicio, sin movimientos avanzados innecesarios.
              </Text>
            </View>
          </View>
        </View>

        {Array.isArray(status?.routineNames) && status.routineNames.length > 0 && (
          <View style={[styles.namesBox, { backgroundColor: colors.tint + '14', borderColor: colors.tint + '33' }]}>
            <Text style={[styles.namesTitle, { color: colors.tint }]}>TUS RUTINAS ACTUALIZADAS</Text>
            {status.routineNames.map((name) => (
              <Text key={name} numberOfLines={1} style={[styles.nameItem, { color: colors.text }]}>
                • {name}
              </Text>
            ))}
          </View>
        )}

        {/* Opciones IA y Entrenador */}
        <View style={{ gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void handleAction('ai')}
            style={({ pressed }) => [
              styles.actionCard,
              { backgroundColor: 'rgba(139,92,246,0.12)', borderColor: 'rgba(139,92,246,0.28)', opacity: pressed ? 0.78 : 1 },
            ]}
          >
            <View style={[styles.smallIcon, { backgroundColor: 'rgba(139,92,246,0.22)' }]}>
              <Sparkles size={16} color="#8b5cf6" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.featureTitle, { color: colors.text }]}>¿Quieres algo aún más tuyo? Créala con IA</Text>
              <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>
                Genera una rutina según tu equipo, días y nivel.
              </Text>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void handleAction('asesoria')}
            style={({ pressed }) => [
              styles.actionCard,
              { backgroundColor: 'rgba(16,185,129,0.12)', borderColor: 'rgba(16,185,129,0.28)', opacity: pressed ? 0.78 : 1 },
            ]}
          >
            <View style={[styles.smallIcon, { backgroundColor: 'rgba(16,185,129,0.22)' }]}>
              <MessageCircle size={16} color="#10b981" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.featureTitle, { color: colors.text }]}>¿Tienes dudas o no sabes continuar?</Text>
              <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>
                Habla directamente con el entrenador personal.
              </Text>
            </View>
          </Pressable>
        </View>

        <GlassButton
          theme={theme}
          color={colors.tint}
          disabled={busy}
          onPress={() => void handleAction('routines')}
          style={{ marginTop: 4, borderRadius: 16, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: getContrastTextColor(colors.tint), fontSize: 15, fontWeight: '900' }}>
            {busy ? 'Actualizando…' : 'Aceptar y ver mis rutinas'}
          </Text>
        </GlassButton>
      </ScrollView>
    </SwipeableBottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headerLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, flex: 1, minWidth: 0 },
  iconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kicker: { fontSize: 10, fontWeight: '900', letterSpacing: 0.7 },
  title: { fontSize: 19, fontWeight: '900', marginTop: 2 },
  body: { fontSize: 13.5, lineHeight: 20 },
  featureCard: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 16, borderWidth: 1 },
  actionCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, borderWidth: 1 },
  smallIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 12.5, fontWeight: '800' },
  featureDesc: { fontSize: 11.5, lineHeight: 16, marginTop: 2 },
  namesBox: { padding: 12, borderRadius: 14, borderWidth: 1, gap: 3 },
  namesTitle: { fontSize: 10, fontWeight: '900', letterSpacing: 0.7, marginBottom: 2 },
  nameItem: { fontSize: 12.5, fontWeight: '700' },
});

export default StarterPlanUpgradeModal;
