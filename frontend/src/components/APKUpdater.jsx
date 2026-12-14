import ModalPortal from './ModalPortal';
/* frontend/src/components/APKUpdater.jsx */
import React, { useEffect, useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Button } from 'glisse';
import { APP_VERSION } from '../config/version';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';

// URL de producción donde se aloja el version.json
const REMOTE_BASE_URL = 'https://profitnessglass.es';

const APKUpdater = () => {
  const [updateAvailable, setUpdateAvailable] = useState(null);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;

    const checkVersion = async () => {
      try {
        // CORRECCIÓN: Usamos URL absoluta, si no fetch busca en localhost (el móvil)
        const response = await fetch(`${REMOTE_BASE_URL}/version.json?t=${new Date().getTime()}`);

        if (!response.ok) return;

        const data = await response.json();

        if (isNewerVersion(APP_VERSION, data.version)) {
          setUpdateAvailable(data);
        }
      } catch (error) {
        console.error("Error comprobando actualizaciones:", error);
      }
    };

    checkVersion();
  }, []);

  const isNewerVersion = (current, remote) => {
    const cParts = current.split('.').map(Number);
    const rParts = remote.split('.').map(Number);

    for (let i = 0; i < 3; i++) {
      if (rParts[i] > cParts[i]) return true;
      if (rParts[i] < cParts[i]) return false;
    }
    return false;
  };

  const handleUpdate = () => {
    if (updateAvailable?.downloadUrl) {
      try {
        localStorage.setItem('lastView', 'dashboard');
        localStorage.removeItem('pfg_cached_initial_state_v1');
        localStorage.removeItem('pfg_cache_version');
        localStorage.removeItem('pfg_social_feed_cache');
        localStorage.removeItem('pfg_crash_loop_count');
        sessionStorage.clear();
      } catch {}
      window.open(updateAvailable.downloadUrl, '_system');
    }
  };

  if (!updateAvailable) return null;

  return <ModalPortal>
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-[fade-in_0.3s] !pt-[calc(1rem+var(--safe-top))] !pb-[calc(1rem+var(--safe-bottom))]">
            <div className="bg-bg-primary border border-glass-border w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden animate-[slide-in-up_0.3s]">
                <div className="bg-gradient-to-r from-accent to-accent-secondary p-4 text-white flex justify-between items-start">
                    <div>
                        <h3 className="font-bold text-lg flex items-center gap-2">
                            <Sparkles size={18} /> Nueva Versión {updateAvailable.version}
                        </h3>
                        <p className="text-white/80 text-xs mt-1">¡Actualización disponible!</p>
                    </div>
                    <LiquidGlassCloseButton onClick={() => setUpdateAvailable(null)} size="sm" tone="dark" ariaLabel="Cerrar" />
                </div>

                <div className="p-5">
                    <p className="text-text-secondary text-sm mb-4">
                        {updateAvailable.notes || "Mejoras y correcciones disponibles."}
                    </p>

                    <Button
                      type="button"
                      variant="filled"
                      size="lg"
                      onClick={handleUpdate}
                      className="app-lg-accent-cta w-full py-3 justify-center text-sm sm:text-base"
                    >
                      <Download size={20} />
                      <span>Actualizar Ahora</span>
                    </Button>
                    <p className="text-center text-[10px] text-text-muted mt-3">
                        Se descargará el APK. Pulsa "Abrir" al finalizar.
                    </p>
                </div>
            </div>
        </div></ModalPortal>;

};

export default APKUpdater;