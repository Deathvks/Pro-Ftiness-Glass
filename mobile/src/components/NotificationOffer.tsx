/* mobile/src/components/NotificationOffer.tsx */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BellRing, Clock, Mail, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import useAppStore from '@/store/useAppStore';
import { getContrastTextColor } from '@/utils/colorUtils';
import { EMAIL_CONSENT_TEXT, EMAIL_CONSENT_VERSION } from '@/config/emailConsent';
import { PUSH_CONSENT_VERSION, PUSH_OPTIONS } from '@/config/settingsSections';
import {
  getNotificationPermissionStatus,
  registerDeviceForPushNotifications,
} from '@/services/nativeNotifications';
import {
  getPushPreferences,
  trackRetentionEvent,
  updatePushPreferences,
} from '@/services/notificationService';
import * as userService from '@/services/userService';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { getThemeSurfaceMode } from '@/constants/theme';

export type NotificationOfferPurpose = 'training' | 'coaching' | 'news';

interface NotificationOfferProps {
  purpose: NotificationOfferPurpose;
  offerPush?: boolean;
  offerEmail?: boolean;
  cooldownDays?: number;
  compact?: boolean;
}

const DEFAULT_COOLDOWN_DAYS = 21;
const TRAINING_HOUR_OPTIONS = [7, 8, 9, 10, 12, 14, 17, 18, 19, 20, 21];

const OFFER_META: Record<
  NotificationOfferPurpose,
  {
    emailField?: 'email_marketing_consent' | 'email_coaching_consent';
    title: string;
    pushTitle: string;
    description: string;
    pushDescription: string;
    emailAction: string;
    pushAction: string;
  }
> = {
  training: {
    emailField: 'email_marketing_consent',
    title: '¿Un recordatorio para tu próximo entreno?',
    pushTitle: 'Recordatorios de entrenamiento',
    description: 'Elige si quieres recibir avisos opcionales para mantener tu constancia.',
    pushDescription: 'Recibe un aviso en este móvil el día que toca entrenar o si llevas días sin actividad.',
    emailAction: 'Activar recordatorios por correo',
    pushAction: 'Activar avisos push',
  },
  coaching: {
    emailField: 'email_coaching_consent',
    title: '¿Te avisamos cuando responda tu entrenador?',
    pushTitle: 'Avisos de asesoría',
    description: 'Entérate al momento de las respuestas y del seguimiento en el chat.',
    pushDescription: 'Recibe una notificación en este dispositivo aunque tengas la app cerrada.',
    emailAction: 'Activar seguimiento por correo',
    pushAction: 'Activar avisos push',
  },
  news: {
    title: '¿Te gustó esta guía científica?',
    pushTitle: 'Nuevas guías y novedades',
    description: 'Activa las notificaciones opcionales para enterarte cuando publiquemos nuevos artículos.',
    pushDescription:
      PUSH_OPTIONS.find((opt) => opt.purpose === 'news')?.description ||
      'Nuevas guías científicas, funciones y ventajas de Pro Fitness Glass.',
    emailAction: 'Activar correo',
    pushAction: 'Activar avisos de guías',
  },
};

export function NotificationOffer({
  purpose,
  offerPush = true,
  offerEmail = true,
  cooldownDays = DEFAULT_COOLDOWN_DAYS,
  compact = false,
}: NotificationOfferProps) {
  const colors = useAppColors();
  const { showToast } = useToast();
  const theme = useAppStore((state) => state.theme) || 'oled';
  const profile = useAppStore((state) => state.userProfile);
  const isDark = getThemeSurfaceMode(theme) !== 'light';

  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [purposePushEnabled, setPurposePushEnabled] = useState<boolean | null>(null);
  const [devicePerm, setDevicePerm] = useState<'granted' | 'denied' | 'undetermined' | null>(null);
  const [activeSheet, setActiveSheet] = useState<'push' | 'email' | null>(null);
  const [preferredHour, setPreferredHour] = useState<number>(() =>
    Number.isInteger(profile?.training_reminder_hour) ? Number(profile.training_reminder_hour) : 18
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const meta = OFFER_META[purpose];
  const userId = profile?.id;
  const dismissKey = userId ? `pfg_notification_offer:${userId}:${purpose}` : null;
  const shownKey = userId ? `pfg_notification_offer_shown:${userId}:${purpose}` : null;
  const cooldownMs = cooldownDays * 24 * 60 * 60 * 1000;

  const emailField = meta.emailField;
  const emailAvailable = Boolean(
    offerEmail &&
      emailField &&
      profile?.is_verified &&
      profile?.email &&
      !String(profile.email).endsWith('@x-auth.local') &&
      !profile[emailField]
  );

  const pushAvailable = Boolean(
    offerPush &&
      devicePerm !== 'denied' &&
      purposePushEnabled !== true
  );

  useEffect(() => {
    if (!userId || !dismissKey) return;
    let active = true;

    const loadState = async () => {
      try {
        const [dismissRaw, shownRaw, perm, prefs] = await Promise.all([
          AsyncStorage.getItem(dismissKey).catch(() => null),
          purpose !== 'coaching' && shownKey ? AsyncStorage.getItem(shownKey).catch(() => null) : Promise.resolve(null),
          offerPush ? getNotificationPermissionStatus().catch(() => null) : Promise.resolve(null),
          offerPush ? getPushPreferences().catch(() => null) : Promise.resolve(null),
        ]);

        if (!active) return;

        const now = Date.now();
        const dismissedTs = Number(dismissRaw || '0');
        const shownTs = Number(shownRaw || '0');
        const inCooldown =
          (dismissedTs > 1000000 && now - dismissedTs < cooldownMs) ||
          (purpose !== 'coaching' && shownTs > 1000000 && now - shownTs < cooldownMs);

        if (inCooldown) {
          setHidden(true);
        }
        if (perm) setDevicePerm(perm);
        if (prefs) setPurposePushEnabled(prefs?.[purpose] === true);
      } finally {
        if (active) setReady(true);
      }
    };

    void loadState();
    return () => {
      active = false;
    };
  }, [userId, dismissKey, shownKey, purpose, offerPush, cooldownMs]);

  useEffect(() => {
    if (!ready || hidden || (!pushAvailable && !emailAvailable)) return;
    if (purpose !== 'coaching' && shownKey) {
      void AsyncStorage.setItem(shownKey, String(Date.now())).catch(() => {});
    }
  }, [ready, hidden, pushAvailable, emailAvailable, purpose, shownKey]);

  const handleDismiss = () => {
    setActiveSheet(null);
    setHidden(true);
    if (dismissKey) {
      void AsyncStorage.setItem(dismissKey, String(Date.now())).catch(() => {});
    }
  };

  const openSheet = (channel: 'push' | 'email') => {
    try {
      void Haptics.selectionAsync();
    } catch {}
    setErrorMsg('');
    setActiveSheet(channel);
  };

  const handleActivatePush = async () => {
    if (saving || !userId) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const pushRes = await registerDeviceForPushNotifications(userId);
      if (!pushRes?.ok) {
        setErrorMsg(pushRes?.message || 'No se concedió el permiso de notificaciones en este dispositivo.');
        return;
      }

      const prefs = await updatePushPreferences(purpose, true, PUSH_CONSENT_VERSION);
      if (prefs?.[purpose] !== true) {
        throw new Error('El servidor no confirmó la preferencia.');
      }

      if (purpose === 'training' && Number.isInteger(preferredHour)) {
        try {
          await userService.updateUserProfile({ training_reminder_hour: preferredHour });
          useAppStore.setState((state: any) => ({
            userProfile: state.userProfile
              ? { ...state.userProfile, training_reminder_hour: preferredHour, push_notifications: true }
              : state.userProfile,
          }));
        } catch {
          // La suscripción push sigue guardada aunque falle actualizar la hora
        }
      } else {
        useAppStore.setState((state: any) => ({
          userProfile: state.userProfile
            ? { ...state.userProfile, push_notifications: true }
            : state.userProfile,
        }));
      }

      setPurposePushEnabled(true);
      setActiveSheet(null);
      setHidden(true);
      if (dismissKey) void AsyncStorage.setItem(dismissKey, String(Date.now())).catch(() => {});
      void trackRetentionEvent({
        channel: `offer_${purpose}_push`,
        action: 'accepted',
        platform: 'native',
      });
      showToast(
        purpose === 'training'
          ? `Avisos de entrenamiento activados (${String(preferredHour).padStart(2, '0')}:00).`
          : purpose === 'coaching'
          ? 'Avisos de asesoría por push activados.'
          : 'Avisos de nuevas guías activados.',
        'success'
      );
    } catch {
      setErrorMsg('No pudimos guardar tus avisos push. Vuelve a intentarlo.');
    } finally {
      setSaving(false);
    }
  };

  const handleActivateEmail = async () => {
    if (saving || !userId || !emailField) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const payload: Record<string, any> = {
        [emailField]: true,
        emailConsentVersion: EMAIL_CONSENT_VERSION,
      };
      if (purpose === 'training' && Number.isInteger(preferredHour)) {
        payload.training_reminder_hour = preferredHour;
      }

      const updated = await userService.updateUserProfile(payload);
      if (updated?.[emailField] !== true) {
        throw new Error('El servidor no confirmó el cambio.');
      }

      useAppStore.setState((state: any) => ({
        userProfile: state.userProfile
          ? {
              ...state.userProfile,
              [emailField]: true,
              ...(purpose === 'training' ? { training_reminder_hour: preferredHour } : {}),
            }
          : state.userProfile,
      }));

      setActiveSheet(null);
      setHidden(true);
      if (dismissKey) void AsyncStorage.setItem(dismissKey, String(Date.now())).catch(() => {});
      void trackRetentionEvent({
        channel: `offer_${purpose}_email`,
        action: 'accepted',
        platform: 'native',
      });
      showToast(
        purpose === 'training'
          ? 'Recordatorios por correo activados.'
          : 'Seguimiento de asesoría por correo activado.',
        'success'
      );
    } catch {
      setErrorMsg('No pudimos guardar la preferencia de correo. Vuelve a intentarlo.');
    } finally {
      setSaving(false);
    }
  };

  if (!userId || !ready || hidden || (!pushAvailable && !emailAvailable)) {
    return null;
  }

  const contrast = getContrastTextColor(colors.tint);
  const Icon = pushAvailable ? BellRing : Mail;
  const emailConsentCopy = emailField ? EMAIL_CONSENT_TEXT[emailField === 'email_marketing_consent' ? 'training' : 'coaching'] : '';

  return (
    <>
      <View
        style={[
          styles.card,
          compact && styles.cardCompact,
          {
            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.82)',
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.row}>
          <View style={[styles.iconWrap, { backgroundColor: colors.tint + '1c' }]}>
            <Icon size={compact ? 15 : 17} color={colors.tint} />
          </View>
          <View style={styles.content}>
            <Text style={[styles.title, compact && styles.titleCompact, { color: colors.text }]}>
              {meta.title}
            </Text>
            <Text style={[styles.desc, { color: colors.textSecondary }]}>
              {purpose === 'training' && pushAvailable && emailAvailable
                ? 'Opcional: elige push, correo o déjalo para luego.'
                : meta.description}
            </Text>
            <View style={styles.actions}>
              {pushAvailable && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openSheet('push')}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <BellRing size={13} color={contrast} />
                  <Text style={[styles.primaryBtnText, { color: contrast }]}>
                    {emailAvailable ? 'Push' : meta.pushAction}
                  </Text>
                </Pressable>
              )}
              {emailAvailable && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openSheet('email')}
                  style={({ pressed }) => [
                    pushAvailable ? styles.secondaryBtn : styles.primaryBtn,
                    pushAvailable
                      ? { borderColor: colors.tint + '55', backgroundColor: colors.tint + '12', opacity: pressed ? 0.78 : 1 }
                      : { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <Mail size={13} color={pushAvailable ? colors.tint : contrast} />
                  <Text style={[styles.secondaryBtnText, { color: pushAvailable ? colors.tint : contrast }]}>
                    Correo
                  </Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={handleDismiss}
                style={({ pressed }) => [styles.dismissBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.dismissText, { color: colors.textSecondary }]}>Ahora no</Text>
              </Pressable>
            </View>
          </View>
          {compact && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ocultar aviso"
              onPress={handleDismiss}
              hitSlop={8}
              style={styles.closeMini}
            >
              <X size={15} color={colors.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Bottom sheet nativo: siempre aparece desde abajo en móvil */}
      <SwipeableBottomSheet
        visible={activeSheet !== null}
        onClose={() => { if (!saving) setActiveSheet(null); }}
        dismissible={!saving}
        scrollable
        maxHeight="85%"
        isDark={isDark}
        backgroundColor={colors.background === 'transparent' ? colors.card : colors.background}
      >
        <View style={styles.sheetHeader}>
          <View style={[styles.sheetIconWrap, { backgroundColor: colors.tint + '1c' }]}>
            {activeSheet === 'email' ? (
              <Mail size={20} color={colors.tint} />
            ) : (
              <BellRing size={20} color={colors.tint} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>
              {activeSheet === 'email' ? 'Avisos opcionales por correo' : meta.pushTitle}
            </Text>
            <Text style={[styles.sheetSubtitle, { color: colors.textSecondary }]}>
              Totalmente opcional. Puedes desactivarlo cuando quieras en Ajustes.
            </Text>
          </View>
          <LiquidCloseButton
            accessibilityLabel="Cerrar"
            disabled={saving}
            onPress={() => setActiveSheet(null)}
            iconColor={colors.text}
            style={styles.sheetClose}
          />
        </View>

        <ScrollView
          contentContainerStyle={styles.sheetBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {purpose === 'training' && (
            <View
              style={[
                styles.hourCard,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.hourLabelRow}>
                <Clock size={14} color={colors.tint} />
                <Text style={[styles.hourLabel, { color: colors.text }]}>
                  ¿A qué hora sueles entrenar?
                </Text>
              </View>
              <View style={styles.hourGrid}>
                {TRAINING_HOUR_OPTIONS.map((hour) => {
                  const selected = preferredHour === hour;
                  return (
                    <Pressable
                      key={hour}
                      disabled={saving}
                      onPress={() => setPreferredHour(hour)}
                      style={[
                        styles.hourChip,
                        {
                          backgroundColor: selected ? colors.tint : 'transparent',
                          borderColor: selected ? colors.tint : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.hourChipText,
                          { color: selected ? contrast : colors.text },
                        ]}
                      >
                        {`${String(hour).padStart(2, '0')}:00`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <Text style={[styles.consentText, { color: colors.textSecondary }]}>
            {activeSheet === 'email'
              ? emailConsentCopy
              : `${meta.pushDescription} Puedes retirarlo cuando quieras desde Ajustes → Notificaciones.`}
          </Text>

          {!!errorMsg && (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {errorMsg}
            </Text>
          )}

          <View style={styles.sheetActions}>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={activeSheet === 'email' ? handleActivateEmail : handleActivatePush}
              style={({ pressed }) => [
                styles.sheetPrimaryBtn,
                { backgroundColor: colors.tint, opacity: saving ? 0.65 : pressed ? 0.88 : 1 },
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color={contrast} />
              ) : (
                <Text style={[styles.sheetPrimaryBtnText, { color: contrast }]}>
                  {activeSheet === 'email' ? meta.emailAction : meta.pushAction}
                </Text>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => setActiveSheet(null)}
              style={({ pressed }) => [
                styles.sheetSecondaryBtn,
                { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.sheetSecondaryBtnText, { color: colors.textSecondary }]}>
                Cancelar
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SwipeableBottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
  },
  cardCompact: {
    borderRadius: 16,
    padding: 11,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '800',
    lineHeight: 18,
  },
  titleCompact: {
    fontSize: 12.5,
    lineHeight: 16,
  },
  desc: {
    fontSize: 12,
    lineHeight: 16.5,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  primaryBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  dismissBtn: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  dismissText: {
    fontSize: 12,
    fontWeight: '700',
  },
  closeMini: {
    padding: 4,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  sheetIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 22,
  },
  sheetSubtitle: {
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  sheetClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    paddingHorizontal: 20,
    paddingBottom: 26,
    gap: 16,
  },
  hourCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  hourLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hourLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  hourGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  hourChip: {
    minWidth: 62,
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  hourChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  consentText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ef4444',
  },
  sheetActions: {
    gap: 10,
    marginTop: 4,
  },
  sheetPrimaryBtn: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  sheetPrimaryBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  sheetSecondaryBtn: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSecondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});

export default NotificationOffer;
