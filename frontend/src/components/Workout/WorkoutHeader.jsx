/* frontend/src/components/Workout/WorkoutHeader.jsx */
import React, { useState, useEffect } from 'react';
import { ChevronLeft, Play, Pause, Square, Calculator, Activity, Timer, Sliders } from 'lucide-react';
import { Button, Glass } from 'glisse';
import LiquidGlassBackButton from '../LiquidGlassBackButton';

const formatTime = (timeInSeconds) => {
  const hours = String(Math.floor(timeInSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((timeInSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(timeInSeconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
};

// --- AÑADIDO: Lógica robusta para formatear URLs de imagen ---
const isCssBackground = (value) => {
  return value && (value.startsWith('linear-gradient') || value.startsWith('var(--'));
};

const getDisplayImageUrl = (path) => {
  if (!path || isCssBackground(path)) return null;
  if (path.startsWith('blob:')) return path;

  let cleanPath = path.replace(/http:\/\/localhost:\d+/g, '');
  if (cleanPath.startsWith('http')) return cleanPath;

  const API_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || '';
  let base = API_URL.endsWith('/') ? API_URL.slice(0, -1) : API_URL;

  if (base.endsWith('/api')) {
    base = base.slice(0, -4);
  }

  if (cleanPath.startsWith('/uploads') || cleanPath.startsWith('/images')) {
    return `${base}${cleanPath}`;
  }
  return cleanPath;
};
// -----------------------------------------------------------

/**
 * Cabecera de la página de Workout.
 * Rediseño épico estilo iOS con Glassmorphism, portada completa y soporte OLED nativo.
 */
const WorkoutHeader = ({
  routineName,
  routineImage,
  timer,
  isWorkoutPaused,
  hasWorkoutStarted,
  onBackClick,
  onTogglePause,
  onFinishClick,
  onShowCalculator,
  onShowHeatmap,
  onOpenSettings,
}) => {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [routineImage]);

  // Usamos la nueva lógica para la imagen final
  const isCssGradient = isCssBackground(routineImage);
  const finalImageUrl = !isCssGradient ? getDisplayImageUrl(routineImage) : null;
  const hasValidImage = finalImageUrl && !imageError;

  return (
    <div className="relative w-full rounded-[32px] overflow-hidden mb-8 border-none ring-1 ring-black/5 dark:ring-white/10 shadow-xl animate-[fade-in_0.5s_ease-out] bg-bg-primary isolate">
      
      {/* --- FONDO DINÁMICO --- */}
      {hasValidImage ? (
        <div className="absolute inset-0 z-0 bg-bg-primary">
          <img
            src={finalImageUrl}
            alt={`Portada de ${routineName}`}
            className="absolute inset-0 w-full h-full object-cover opacity-60"
            onError={() => setImageError(true)}
          />
          {/* Degradado suave para asegurar lectura sin ocultar los bordes de la imagen */}
          <div 
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `linear-gradient(to bottom, 
                rgba(var(--bg-primary-rgb), 0.5) 0%, 
                rgba(var(--bg-primary-rgb), 0.2) 30%, 
                rgba(var(--bg-primary-rgb), 0.2) 60%, 
                rgba(var(--bg-primary-rgb), 0.9) 100%)`
            }}
          />
          {/* Capa de oscurecimiento general ligera */}
          <div className="absolute inset-0 opacity-20 pointer-events-none bg-black" />
        </div>
      ) : isCssGradient ? (
        // Opción B: Es un degradado CSS
        <div
          className="absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
          style={{ background: routineImage }}
        >
          {/* Atenuamos el degradado sin filtros, que podían dejar halos en las esquinas recortadas. */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: 'var(--bg-primary)', opacity: 0.8 }}
          />
        </div>
      ) : (
        // Opción C: No hay imagen
        <div className="absolute inset-0 z-0 bg-black/5 dark:bg-white/5" />
      )}

      {/* Contenido (Texto se adapta al tema con text-text-primary). Añadido w-full para restringir el ancho */}
      <div className="relative z-10 p-6 sm:p-8 flex flex-col items-center text-center text-text-primary w-full">
        
        {/* Botón Volver */}
        <div className="w-full flex items-center justify-between gap-4 mb-6">
          <LiquidGlassBackButton
            onClick={onBackClick}
            ariaLabel="Atrás"
            title="Atrás"
          />

          {onOpenSettings && (
            <Button
              type="button"
              variant="glass"
              size="md"
              onClick={onOpenSettings}
              icon={<Sliders size={15} className="shrink-0" />}
              className="app-lg-pill-btn shrink-0 !rounded-full !px-4 !text-sm !font-bold"
              title="Ajustes de descanso y sonido"
            >
              <span>Ajustes</span>
            </Button>
          )}
        </div>

        {/* Título de la Rutina forzado a saltar línea si es necesario */}
        <h1 className="text-3xl sm:text-4xl font-extrabold mb-3 px-2 w-full break-words whitespace-normal leading-tight tracking-tight">
          {routineName}
        </h1>

        {/* Aviso de Iniciar Cronómetro */}
        {!hasWorkoutStarted && (
          <div className="mb-6 mt-2 flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 ring-1 ring-accent/30 text-accent text-[10px] sm:text-xs font-bold uppercase tracking-widest animate-pulse shadow-sm backdrop-blur-md">
            <Timer size={14} /> Toca Play para Empezar
          </div>
        )}

        {/* Cronómetro Gigante */}
        <div className={`font-mono text-6xl sm:text-7xl md:text-8xl font-black tracking-tighter drop-shadow-sm mb-10 transition-colors duration-500 ${hasWorkoutStarted && !isWorkoutPaused ? 'text-accent' : 'text-text-primary'}`}>
          {formatTime(timer)}
        </div>

        {/* Controles (Píldora flotante Glisse Liquid Glass) */}
        <Glass
          variant="regular"
          className="app-glisse-workout-toolbar flex items-center gap-1 sm:gap-2 p-2 sm:p-2.5 rounded-full text-text-primary"
        >
          
          <button
            type="button"
            onClick={onShowHeatmap}
            className="relative z-10 p-3.5 sm:p-4 rounded-full text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5 transition-all active:scale-95"
            title="Mapa Muscular"
          >
            <Activity size={24} />
          </button>
          
          <button
            type="button"
            onClick={onShowCalculator}
            className="relative z-10 p-3.5 sm:p-4 rounded-full text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5 transition-all active:scale-95"
            title="Calculadora de Discos"
          >
            <Calculator size={24} />
          </button>

          <div className="relative z-10 w-[1px] h-8 bg-black/10 dark:bg-white/10 mx-1 sm:mx-2" />

          {/* Botón Principal (Play/Pause) */}
          <Button
            type="button"
            variant={hasWorkoutStarted && !isWorkoutPaused ? 'glass' : 'filled'}
            onClick={onTogglePause}
            aria-label={isWorkoutPaused ? 'Iniciar o reanudar entrenamiento' : 'Pausar entrenamiento'}
            className={`relative z-10 !p-4 sm:!p-5 !rounded-full flex items-center justify-center ${
              hasWorkoutStarted && !isWorkoutPaused
                ? 'app-lg-pill-btn text-text-primary'
                : 'app-lg-accent-cta shadow-lg shadow-accent/40'
            }`}
          >
            {isWorkoutPaused ? (
              <Play size={28} fill="currentColor" className="ml-1" />
            ) : (
              <Pause size={28} fill="currentColor" />
            )}
          </Button>

          <div className="relative z-10 w-[1px] h-8 bg-black/10 dark:bg-white/10 mx-1 sm:mx-2" />

          <button
            type="button"
            onClick={onFinishClick}
            className="relative z-10 p-3.5 sm:p-4 rounded-full text-red-500/80 hover:text-red-500 hover:bg-red-500/10 transition-all active:scale-95"
            title="Finalizar Entrenamiento"
          >
            <Square size={24} fill="currentColor" />
          </button>
          
        </Glass>
      </div>
    </div>
  );
};

export default WorkoutHeader;
