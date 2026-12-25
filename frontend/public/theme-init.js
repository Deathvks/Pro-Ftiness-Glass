(function () {
      try {
        var accentMap = {
          'green': '#22c55e', 'blue': '#3b82f6', 'violet': '#8b5cf6', 'amber': '#f59e0b',
          'rose': '#f43f5e', 'teal': '#14b8a6', 'cyan': '#06b6d4', 'orange': '#f97316',
          'lime': '#84cc16', 'fuchsia': '#d946ef', 'emerald': '#10b981', 'indigo': '#6366f1',
          'purple': '#a855f7', 'pink': '#ec4899', 'red': '#ef4444', 'yellow': '#eab308',
          'sky': '#0ea5e9', 'slate': '#64748b', 'zinc': '#71717a', 'stone': '#78716c',
          'neutral': '#737373', 'mint': '#a8e6cf', 'peach': '#ffd3b6', 'rose-water': '#ffaaa5',
          'lavender': '#c5a3ff', 'baby-blue': '#a2cffe', 'sunset-pink': '#ff9a9e',
          'pistachio': '#c5e1a5', 'mango': '#ffbe76', 'lemonade': '#fdfd96', 'cherry-blossom': '#fccbcf',
          'aurora': '#10b981', 'sunset': '#f43f5e', 'cyberpunk': '#8b5cf6', 'deep-ocean': '#2563eb', 'imperial-gold': '#f59e0b',
          'supernova': '#8b5cf6', 'plasma': '#10b981', 'eternal-flame': '#f97316', 'abyssal-vortex': '#3b82f6', 'cosmic-gold': '#f59e0b'
        };

        var accentGradients = {
          'aurora': {
            gradient: 'linear-gradient(135deg, #10b981 0%, #06b6d4 100%)',
            textGradient: 'linear-gradient(135deg, #34d399 0%, #22d3ee 100%)',
            colors: ['#10b981', '#06b6d4'],
            border: 'rgba(6, 182, 212, 0.32)',
            glow: 'rgba(16, 185, 129, 0.45)'
          },
          'sunset': {
            gradient: 'linear-gradient(135deg, #f43f5e 0%, #fb923c 100%)',
            textGradient: 'linear-gradient(135deg, #fb7185 0%, #fb923c 100%)',
            colors: ['#f43f5e', '#fb923c'],
            border: 'rgba(251, 146, 60, 0.32)',
            glow: 'rgba(244, 63, 94, 0.45)'
          },
          'cyberpunk': {
            gradient: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
            textGradient: 'linear-gradient(135deg, #a78bfa 0%, #f472b6 100%)',
            colors: ['#8b5cf6', '#ec4899'],
            border: 'rgba(236, 72, 153, 0.32)',
            glow: 'rgba(139, 92, 246, 0.45)'
          },
          'deep-ocean': {
            gradient: 'linear-gradient(135deg, #2563eb 0%, #00f5d4 100%)',
            textGradient: 'linear-gradient(135deg, #60a5fa 0%, #2dd4bf 100%)',
            colors: ['#2563eb', '#00f5d4'],
            border: 'rgba(0, 245, 212, 0.32)',
            glow: 'rgba(37, 99, 235, 0.45)'
          },
          'imperial-gold': {
            gradient: 'linear-gradient(135deg, #f59e0b 0%, #fde047 100%)',
            textGradient: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
            colors: ['#f59e0b', '#fde047'],
            border: 'rgba(253, 224, 71, 0.32)',
            glow: 'rgba(245, 158, 11, 0.45)'
          },
          'supernova': {
            gradient: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 35%, #3b82f6 70%, #7c3aed 100%)',
            textGradient: 'linear-gradient(135deg, #a78bfa 0%, #f472b6 35%, #60a5fa 70%, #a78bfa 100%)',
            colors: ['#7c3aed', '#ec4899', '#3b82f6'],
            border: 'rgba(236, 72, 153, 0.35)',
            glow: 'rgba(124, 58, 237, 0.55)',
            isAnimated: true
          },
          'plasma': {
            gradient: 'linear-gradient(135deg, #10b981 0%, #06b6d4 35%, #3b82f6 70%, #10b981 100%)',
            textGradient: 'linear-gradient(135deg, #34d399 0%, #22d3ee 35%, #60a5fa 70%, #34d399 100%)',
            colors: ['#10b981', '#06b6d4', '#3b82f6'],
            border: 'rgba(6, 182, 212, 0.35)',
            glow: 'rgba(16, 185, 129, 0.55)',
            isAnimated: true
          },
          'eternal-flame': {
            gradient: 'linear-gradient(135deg, #ef4444 0%, #f97316 35%, #facc15 70%, #ef4444 100%)',
            textGradient: 'linear-gradient(135deg, #f87171 0%, #fb923c 35%, #fde047 70%, #f87171 100%)',
            colors: ['#ef4444', '#f97316', '#facc15'],
            border: 'rgba(250, 204, 21, 0.35)',
            glow: 'rgba(239, 68, 68, 0.55)',
            isAnimated: true
          },
          'abyssal-vortex': {
            gradient: 'linear-gradient(135deg, #1d4ed8 0%, #6366f1 35%, #14b8a6 70%, #1d4ed8 100%)',
            textGradient: 'linear-gradient(135deg, #60a5fa 0%, #818cf8 35%, #2dd4bf 70%, #60a5fa 100%)',
            colors: ['#1d4ed8', '#6366f1', '#14b8a6'],
            border: 'rgba(99, 102, 241, 0.35)',
            glow: 'rgba(29, 78, 216, 0.55)',
            isAnimated: true
          },
          'cosmic-gold': {
            gradient: 'linear-gradient(135deg, #d97706 0%, #fef08a 35%, #b45309 70%, #d97706 100%)',
            textGradient: 'linear-gradient(135deg, #f59e0b 0%, #fde047 35%, #d97706 70%, #f59e0b 100%)',
            colors: ['#d97706', '#fef08a', '#b45309'],
            border: 'rgba(254, 240, 138, 0.35)',
            glow: 'rgba(217, 119, 6, 0.55)',
            isAnimated: true
          }
        };

        var savedTheme = localStorage.getItem('theme') || 'system';
        if (savedTheme.startsWith('"') && savedTheme.endsWith('"')) savedTheme = savedTheme.slice(1, -1);
        var savedAccentKey = localStorage.getItem('accent') || 'green';
        var savedDarkMode = localStorage.getItem('darkMode');
        if (savedDarkMode && savedDarkMode.startsWith('"') && savedDarkMode.endsWith('"')) savedDarkMode = savedDarkMode.slice(1, -1);
        var systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

        var isDark = systemDark;
        if (savedDarkMode === 'true') isDark = true;
        if (savedDarkMode === 'false') isDark = false;

        if (savedAccentKey.startsWith('"') && savedAccentKey.endsWith('"')) {
          savedAccentKey = savedAccentKey.slice(1, -1);
        }

        var effectiveTheme = savedTheme;
        if (effectiveTheme === 'system') effectiveTheme = isDark ? 'dark' : 'light';

        var hexColor = accentMap[savedAccentKey] || savedAccentKey;
        if (!/^#[0-9A-F]{6}$/i.test(hexColor)) hexColor = '#22c55e';

        if (effectiveTheme === 'ocean' || effectiveTheme === 'ocean-dark') {
          hexColor = '#0ea5e9';
        }

        function hexToRgb(hex) {
          var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
          return result ? {
            r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16)
          } : { r: 34, g: 197, b: 94 };
        }

                        var rgb = hexToRgb(hexColor);
        var root = document.documentElement;
        root.style.setProperty('--app-accent', hexColor);
        root.style.setProperty('--accent-r', rgb.r);
        root.style.setProperty('--accent-g', rgb.g);
        root.style.setProperty('--accent-b', rgb.b);

        var isSpecialTheme = ['galaxy', 'desert', 'desert-dark', 'ocean', 'ocean-dark'].indexOf(effectiveTheme) !== -1;
        if (!isSpecialTheme) {
          root.classList.add('accent-' + savedAccentKey);
          var gradInfo = accentGradients[savedAccentKey];
          if (gradInfo) {
            root.classList.add('has-accent-gradient');
            root.style.setProperty('--accent-gradient', gradInfo.gradient);
            root.style.setProperty('--accent-text-gradient', gradInfo.textGradient || gradInfo.gradient);
            if (gradInfo.border) root.style.setProperty('--accent-border-color', gradInfo.border);
            if (gradInfo.glow) root.style.setProperty('--spinner-glow', gradInfo.glow);
            if (gradInfo.colors && gradInfo.colors.length >= 2) {
              root.style.setProperty('--spinner-border-top', gradInfo.colors[0]);
              root.style.setProperty('--spinner-border-right', gradInfo.colors[1]);
              if (gradInfo.colors.length >= 3) {
                root.style.setProperty('--spinner-border-bottom', gradInfo.colors[2]);
              }
            }
            if (gradInfo.isAnimated) {
              root.classList.add('has-animated-accent');
            }
          }
        }

        var isLightTheme = ['light', 'ocean', 'desert'].indexOf(effectiveTheme) !== -1;
        var luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
        if (isLightTheme) {
          root.style.setProperty('--text-accent', luminance > 0.6 ? '#111827' : hexColor);
        } else {
          root.style.setProperty('--text-accent', luminance < 0.3 ? '#FFFFFF' : hexColor);
        }

        var bgColors = { light: '#f8fafc', dark: '#0f172a', oled: '#000000', galaxy: '#080814', christmas: '#07131e', desert: '#fdf8f5', 'desert-dark': '#2c1e16', ocean: '#f0f9ff', 'ocean-dark': '#082f49' };
        var headerColors = { light: '#f8fafc', dark: '#0f172a', oled: '#000000', galaxy: '#080814', christmas: '#07131e', desert: '#fdf8f5', 'desert-dark': '#2c1e16', ocean: '#f0f9ff', 'ocean-dark': '#082f49' };

        var selectedBgColor = bgColors[effectiveTheme] || bgColors.dark;
        var selectedHeaderColor = headerColors[effectiveTheme] || headerColors.dark;

        root.classList.remove('light-theme', 'dark-theme', 'oled-theme', 'galaxy-theme', 'christmas-theme', 'desert-theme', 'ocean-theme', 'dark');
        if (savedTheme === 'system') {
          root.classList.add(isDark ? 'dark-theme' : 'light-theme');
        } else {
          var baseTheme = effectiveTheme;
          if (baseTheme === 'desert-dark') baseTheme = 'desert';
          if (baseTheme === 'ocean-dark') baseTheme = 'ocean';
          root.classList.add(baseTheme + '-theme');
          if (effectiveTheme === 'desert-dark' || effectiveTheme === 'ocean-dark') {
            root.classList.add('dark');
          }
        }

        var metaColorScheme = document.querySelector('meta[name="color-scheme"]');
        if (metaColorScheme) {
          metaColorScheme.setAttribute('content', savedTheme === 'system' ? 'dark light' : (isLightTheme ? 'light' : 'dark'));
        }

        var metaColor = document.getElementById('dynamic-theme-color');
        if (metaColor) {
          metaColor.setAttribute('content', selectedHeaderColor);
        }

        var metaStatusBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
        if (metaStatusBar) {
          metaStatusBar.setAttribute('content', isLightTheme ? 'default' : 'black-translucent');
        }

        var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

        root.style.setProperty('--bg-color', selectedHeaderColor);
        root.style.setProperty('--bg-primary', selectedBgColor);
        root.style.backgroundColor = selectedBgColor;
        // Auto-rescate y Watchdog del Splash Screen
        function performEmergencyRescue(reason) {
          if (window.__pfg_mounted || window.__pfg_rescuing) return;
          window.__pfg_rescuing = true;
          console.warn('[AutoRescue] Iniciando rescate de splash screen:', reason);

          var rescueAttempts = parseInt(sessionStorage.getItem('pfg_splash_rescue_count') || '0', 10);
          if (rescueAttempts >= 3) {
            var splashSpinner = document.querySelector('.app-splash-spinner');
            var splashContent = document.querySelector('.splash-content');
            if (splashContent) {
              if (splashSpinner) splashSpinner.style.display = 'none';
              var existingCard = document.getElementById('splash-recovery-card');
              if (!existingCard) {
                var card = document.createElement('div');
                card.id = 'splash-recovery-card';
                card.style.cssText = 'margin-top: 2rem; padding: 1.25rem 1.5rem; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 20px; backdrop-filter: blur(16px); text-align: center; max-width: 320px; animation: fadeUp 0.4s ease-out;';
                card.innerHTML = '<p style="margin: 0 0 1rem; font-size: 0.9rem; font-weight: 500; color: #f8fafc; line-height: 1.4;">Se ha detectado una versión actualizada o un retraso en la carga.</p><button id="splash-reload-btn" style="padding: 0.75rem 1.5rem; background: #22c55e; color: #0f172a; border: none; border-radius: 9999px; font-weight: 700; font-size: 0.9rem; cursor: pointer;">Actualizar ahora</button>';
                splashContent.appendChild(card);
                var btn = document.getElementById('splash-reload-btn');
                if (btn) {
                  btn.onclick = function () {
                    btn.disabled = true;
                    btn.innerText = 'Cargando...';
                    sessionStorage.removeItem('pfg_splash_rescue_count');
                    if ('caches' in window) {
                      caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }).catch(function () {});
                    }
                    if ('serviceWorker' in navigator) {
                      navigator.serviceWorker.getRegistrations().then(function (regs) { return Promise.all(regs.map(function (r) { return r.unregister(); })); }).catch(function () {});
                    }
                    setTimeout(function () {
                      window.location.replace(window.location.origin + '/?updated=' + Date.now());
                    }, 200);
                  };
                }
              }
            }
            return;
          }

          sessionStorage.setItem('pfg_splash_rescue_count', String(rescueAttempts + 1));

          var clearCaches = Promise.resolve();
          if ('caches' in window) {
            clearCaches = caches.delete('api-read-cache').catch(function () {});
          }

          var clearSW = Promise.resolve();
          var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
          var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
          // En lugar de desregistrar el Service Worker y provocar deadlocks, actualizamos limpiamente
          if ('serviceWorker' in navigator) {
            clearSW = navigator.serviceWorker.getRegistrations().then(function (regs) {
              return Promise.all(regs.map(function (r) { return r.update().catch(function () {}); }));
            }).catch(function () {});
          }

          try {
            sessionStorage.removeItem('pfg_entry_rescue_ts');
            sessionStorage.removeItem('pfg_last_chunk_autoreload');
            sessionStorage.removeItem('pfg_last_safe_reload_time');
            sessionStorage.removeItem('pfg_reload_count');
          } catch (e) {}

          Promise.all([clearCaches, clearSW]).then(function () {
            var now = Date.now();
            window.location.replace(window.location.origin + window.location.pathname + '?rescue=' + now + (window.location.hash || ''));
          }).catch(function () {
            window.location.reload();
          });
        }

        // 1. Watchdog: si tras 25 segundos React no ha montado, auto-recuperar.
        // En redes lentas NO recargamos mientras el bundle principal siga descargándose: recargar abortaría
        // la descarga a medias (no se guarda en caché) y obligaría a empezar de cero en cada intento.
        var watchdogStartedAt = Date.now();
        function isEntryBundleStillDownloading() {
          try {
            var entryScripts = document.querySelectorAll('script[type="module"][src*="/assets/"]');
            if (!entryScripts.length || !window.performance || !performance.getEntriesByType) return false;
            var finished = performance.getEntriesByType('resource').map(function (e) { return e.name; });
            for (var i = 0; i < entryScripts.length; i++) {
              if (finished.indexOf(entryScripts[i].src) === -1) return true;
            }
          } catch (e) {}
          return false;
        }
        function watchdogTick() {
          if (window.__pfg_mounted) return;
          var stillDownloading = navigator.onLine !== false && isEntryBundleStillDownloading();
          if (stillDownloading && Date.now() - watchdogStartedAt < 75000) {
            setTimeout(watchdogTick, 5000);
            return;
          }
          performEmergencyRescue('Watchdog: react no montado tras ' + Math.round((Date.now() - watchdogStartedAt) / 1000) + 's');
        }
        setTimeout(watchdogTick, 25000);

        // 2. Errores de carga de scripts y tags críticos (excluir iconos, preconnects y modulepreloads)
        window.addEventListener('error', function (ev) {
          if (window.__pfg_mounted) return;
          var t = ev && ev.target;
          var assetUrl = t ? String(t.src || t.href || '') : '';
          var isLocalCriticalTag =
            t &&
            (t.tagName === 'SCRIPT' || (t.tagName === 'LINK' && t.rel === 'stylesheet')) &&
            (assetUrl.indexOf('/assets/') !== -1 || assetUrl.indexOf('/src/') !== -1);
          var msg = (ev && ev.message) ? String(ev.message).toLowerCase() : '';
          var isFatalStartupError =
            msg.indexOf('loading chunk') !== -1 ||
            msg.indexOf('failed to fetch dynamically imported module') !== -1 ||
            msg.indexOf('syntaxerror') !== -1 ||
            msg.indexOf('unexpected token') !== -1;

          if (isLocalCriticalTag || isFatalStartupError) {
            performEmergencyRescue('Error cargando recurso inicial: ' + (msg || assetUrl || 'desconocido'));
          }
        }, true);

        // 3. Promesas rechazadas no controladas antes de montar
        window.addEventListener('unhandledrejection', function (ev) {
          if (window.__pfg_mounted) return;
          var reason = ev && ev.reason;
          var msg = reason ? (reason.message || String(reason)).toLowerCase() : '';
          if (
            msg.indexOf('loading chunk') !== -1 ||
            msg.indexOf('failed to fetch dynamically imported module') !== -1 ||
            msg.indexOf('mime type') !== -1
          ) {
            performEmergencyRescue('Rechazo no manejado antes de montar: ' + msg);
          }
        });

        var splash = document.querySelector('.app-splash-screen');
        if (splash) {
          splash.style.backgroundColor = selectedBgColor;
        }

        // iOS PWA viewport recalculation hack:
        // iOS doesn't compute env(safe-area-inset-top) correctly on first PWA standalone load.
        // A tiny height toggle forces WebKit to recalculate the viewport + safe areas.
        // This replicates the effect of the iOS "back gesture" that the user noticed fixes the issue.
        if (isStandalone) {
          requestAnimationFrame(function () {
            root.style.height = '100.1vh';
            requestAnimationFrame(function () {
              root.style.height = '100vh';
            });
          });
        }

      } catch (e) {
        console.error('Splash init error', e);
      }
    })();
