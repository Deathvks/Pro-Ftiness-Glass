/* frontend/src/components/TurnstileWidget.jsx */
import React, { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';

const SCRIPT_ID = 'cf-turnstile-api-script';
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let loadPromise = null;

export const getTurnstileSiteKey = () =>
  String(import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();

export const isTurnstileEnabled = () => {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return false;
  return Boolean(getTurnstileSiteKey());
};

const ensureTurnstileScript = () => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.turnstile && typeof window.turnstile.render === 'function') {
    return Promise.resolve(window.turnstile);
  }
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile), { once: true });
      existing.addEventListener('error', (err) => {
        loadPromise = null;
        reject(err);
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.turnstile);
    script.onerror = (err) => {
      loadPromise = null;
      reject(err);
    };
    document.head.appendChild(script);
  });

  return loadPromise;
};

const detectTheme = () => {
  if (typeof document === 'undefined') return 'dark';
  const cls = document.documentElement.classList;
  if (cls.contains('light-theme')) return 'light';
  return 'dark';
};

/**
 * Widget explícito de Cloudflare Turnstile para formularios web/PWA.
 * - No se renderiza en apps nativas (Capacitor) ni si falta VITE_TURNSTILE_SITE_KEY.
 * - Resetea el token automáticamente cada vez que cambia `resetKey` (tokens de un solo uso).
 */
export default function TurnstileWidget({
  action,
  onVerify,
  onExpire,
  onError,
  resetKey = 0,
  size = 'flexible',
  className = '',
}) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onVerifyRef = useRef(onVerify);
  const onExpireRef = useRef(onExpire);
  const onErrorRef = useRef(onError);

  onVerifyRef.current = onVerify;
  onExpireRef.current = onExpire;
  onErrorRef.current = onError;

  const enabled = isTurnstileEnabled();
  const sitekey = getTurnstileSiteKey();

  useEffect(() => {
    if (!enabled || !sitekey || !containerRef.current) return undefined;
    let cancelled = false;

    ensureTurnstileScript()
      .then((turnstile) => {
        if (cancelled || !turnstile || !containerRef.current) return;
        if (widgetIdRef.current !== null) {
          try {
            turnstile.remove(widgetIdRef.current);
          } catch {}
          widgetIdRef.current = null;
        }
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey,
          action,
          theme: detectTheme(),
          size,
          callback: (token) => onVerifyRef.current?.(token),
          'expired-callback': () => {
            onVerifyRef.current?.('');
            onExpireRef.current?.();
          },
          'error-callback': () => {
            onVerifyRef.current?.('');
            onErrorRef.current?.();
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          onVerifyRef.current?.('');
          onErrorRef.current?.();
        }
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
    };
  }, [enabled, sitekey, action, size]);

  useEffect(() => {
    if (resetKey === 0) return;
    if (widgetIdRef.current !== null && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {}
    }
  }, [resetKey]);

  if (!enabled) return null;

  return (
    <div className={`flex justify-center w-full min-h-[65px] ${className}`}>
      <div ref={containerRef} className="w-full flex justify-center" />
    </div>
  );
}
