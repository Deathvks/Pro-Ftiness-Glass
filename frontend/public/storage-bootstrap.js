/* frontend/public/storage-bootstrap.js */
(() => {
  const versionMeta = document.querySelector('meta[name="pfg-app-version"]');
  const appVersion = versionMeta ? versionMeta.getAttribute('content') : '';
  if (!appVersion) return;

  const clearCommunityStorage = () => {
    localStorage.removeItem('pfg_social_feed_cache');
    localStorage.removeItem('pfg_social_feed_scope');
    localStorage.removeItem('viewed_stories_cache');
    localStorage.removeItem('user_gym');
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.startsWith('user_gym_')) localStorage.removeItem(key);
    }
  };

  try {
    const params = new URLSearchParams(window.location.search);
    if (['reset', 'repair', 'clear', 'clean'].some((key) => params.has(key))) {
      localStorage.clear();
      sessionStorage.clear();
      if ('caches' in window) caches.delete('api-read-cache').catch(() => {});
      const cleanUrl = window.location.origin + window.location.pathname.replace(/\/$/, '') + '/login';
      window.location.replace(cleanUrl);
      return;
    }

    const versionKey = 'pfg_app_version';
    const previousVersion = localStorage.getItem(versionKey);
    if (previousVersion !== appVersion) {
      localStorage.removeItem('pfg_auto_reloaded_version');
      localStorage.removeItem('pfg_crash_loop_count');
      localStorage.removeItem('profitness_insights_expanded');
      try {
        const rawCache = localStorage.getItem('pfg_cached_initial_state_v1');
        if (rawCache) {
          const parsed = JSON.parse(rawCache);
          if (!(parsed?.userProfile && typeof parsed.userProfile === 'object' && parsed.userProfile.id)) {
            localStorage.removeItem('pfg_cached_initial_state_v1');
          }
        }
      } catch {
        localStorage.removeItem('pfg_cached_initial_state_v1');
      }
      clearCommunityStorage();
      localStorage.removeItem('pfg_pending_target_view');
      localStorage.setItem('lastView', 'dashboard');
      if ('caches' in window) {
        const preserved = new Set(['exercise-offline-cache', 'remote-exercise-images-cache', 'vite-hashed-assets']);
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((key) => !preserved.has(key) && !key.startsWith('workbox-precache'))
                .map((key) => caches.delete(key))
            )
          )
          .catch(() => {});
      }
      sessionStorage.clear();
      localStorage.setItem(versionKey, appVersion);
      localStorage.setItem('pfg_cache_version', appVersion);
    } else {
      const crashCount = parseInt(localStorage.getItem('pfg_crash_loop_count') || '0', 10);
      if (crashCount >= 1) {
        localStorage.removeItem('pfg_cached_initial_state_v1');
        localStorage.removeItem('pfg_cache_version');
        clearCommunityStorage();
        localStorage.setItem('lastView', 'dashboard');
        sessionStorage.clear();
        if (crashCount >= 3) localStorage.clear();
      }
    }
  } catch (error) {
    console.warn('[AppBootstrap] No se pudo sanear el estado local:', error);
  }
})();
