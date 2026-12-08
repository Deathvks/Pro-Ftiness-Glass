import ModalPortal from './ModalPortal';
/* frontend/src/components/ProfileImageModal.jsx */
import React from 'react';
import useModalLock from '../hooks/useModalLock';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';

const ProfileImageModal = ({ imageUrl, username, onClose }) => {

  // --- Bloquear scroll del fondo y swipe entre páginas ---
  useModalLock();

  if (!imageUrl) return null;

  return <ModalPortal>
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md animate-[fade-in_0.3s_ease-out]"
      onClick={onClose} // Cerrar al hacer clic fuera de la imagen
      style={{
        // Aseguramos que todo el modal respete el área segura de navegación inferior (gestos/botones)
        paddingBottom: 'var(--safe-bottom)'
      }}>
      
      {/* Botón de cerrar respetando el notch y cámara */}
      <LiquidGlassCloseButton
        onClick={onClose}
        ariaLabel="Cerrar"
        tone="dark"
        className="absolute z-[110]"
        style={{
          top: 'max(1rem, var(--safe-top))',
          right: 'max(1rem, env(safe-area-inset-right))'
        }}
      />

      {/* --- INICIO DE LA MODIFICACIÓN --- */}
      {/* Contenedor de la imagen: tamaño ajustado y circular */}
      <div
        className="relative w-64 h-64 md:w-80 md:h-80 rounded-full overflow-hidden shadow-2xl border-4 border-white/10" // Tamaño fijo y circular
        onClick={(e) => e.stopPropagation()} // Evitar que el clic en la imagen cierre el modal
      >
        <img
          src={imageUrl}
          alt={`Foto de perfil de ${username}`}
          className="block w-full h-full object-cover" // Asegura que la imagen cubra el círculo
        />
      </div>
      {/* --- FIN DE LA MODIFICACIÓN --- */}
    </div></ModalPortal>;

};

export default ProfileImageModal;