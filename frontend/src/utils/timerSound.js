/* frontend/src/utils/timerSound.js */
import useAppStore from '../store/useAppStore';
import { triggerHaptic, HapticType } from './haptics';

// Web Audio API Context (Singleton para reusar y desbloquear)
let audioCtx = null;

const getAudioContext = () => {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
};

// Desbloquear AudioContext en el primer toque del usuario
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    window.removeEventListener('click', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
  };
  window.addEventListener('click', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
}

/**
 * Emite un doble pitido suave, deportivo y limpio usando la Web Audio API.
 * Cero dependencias de archivos de audio externos (0 KB de peso, sin latencia).
 */
export const playBoxingBellSound = () => {
  try {
    const isSoundEnabled = useAppStore.getState().restSoundEnabled ?? true;
    if (!isSoundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const ring = (startAt) => {
      [880, 1318.5, 1760].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.22 / (idx + 1), startAt + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.46);
      });
    };

    const now = ctx.currentTime;
    ring(now);
    ring(now + 0.22);
  } catch (e) {
    console.warn('Error al reproducir campana:', e);
  }
};

export const playIntervalCueSound = (kind = 'warn') => {
  try {
    const isSoundEnabled = useAppStore.getState().restSoundEnabled ?? true;
    if (!isSoundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'rest' ? 523.25 : 659.25, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch (e) {
    console.warn('Error al reproducir tono de intervalo:', e);
  }
};

export const playRestTimerCompleteSound = () => {
  try {
    const isSoundEnabled = useAppStore.getState().restSoundEnabled ?? true;
    if (!isSoundEnabled) return;

    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // --- Pulso 1: Tono medio (784 Hz - Sol5) ---
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(784, now);

    // Envolvente de volumen suave para evitar chasquidos (clicks)
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.24, now + 0.02);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.13);

    // --- Pulso 2: Tono alto (1046.5 Hz - Do6) ---
    const t2 = now + 0.15;
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1046.5, t2);

    gain2.gain.setValueAtTime(0.001, t2);
    gain2.gain.exponentialRampToValueAtTime(0.28, t2 + 0.02);
    gain2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.22);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(t2);
    osc2.stop(t2 + 0.23);
  } catch (e) {
    console.warn('Fallo al reproducir sonido de fin de descanso:', e);
  }
};

/**
 * Notificación integral de fin de descanso:
 * 1. Doble pitido suave (Web Audio API)
 * 2. Vibración háptica enérgica en el bolsillo (navigator.vibrate)
 * 3. Notificación de sistema si la pestaña está en segundo plano (Web / PWA)
 */
export const notifyRestTimerComplete = async () => {
  // 1. Sonido
  playRestTimerCompleteSound();

  // 2. Vibración
  triggerHaptic(HapticType.timer);

  // 3. Notificación Web si está en segundo plano
  if (document.visibilityState !== 'hidden' || !('Notification' in window) || Notification.permission !== 'granted') return;

  const title = '¡Descanso terminado! 💪';
  const options = {
    body: 'Toca la siguiente serie. ¡A por todas!',
    icon: '/pwa-192x192.png',
    tag: 'rest-timer-finished',
    renotify: true,
    data: { url: '/workout' },
  };

  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.active) {
      await registration.showNotification(title, options);
    } else {
      const notification = new Notification(title, options);
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    }
  } catch (error) {
    console.warn('No se pudo mostrar el aviso de fin de descanso:', error);
  }
};
