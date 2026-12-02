import React, { useState } from 'react';
import ModalPortal from '../ModalPortal';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Compass,
  Copy,
  Dumbbell,
  Lock,
  MessageSquare,
  Trophy,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';

const GUIDE_SECTIONS = [
  {
    id: 'trainer_mode',
    icon: Compass,
    color: 'text-accent bg-accent/15',
    title: '1. Tu nuevo Modo Entrenador y navegación',
    subtitle: 'Todo tu flujo de coach directo en la barra principal.',
    bullets: [
      'En Modo Entrenador tienes acceso directo desde la barra de navegación a Clientes (activos y antiguos), Asesorías (chats privados), Rutinas Coach, Ejercicios y Menú.',
      'Desde la barra o desde Menú / Perfil puedes cambiar cuando quieras a Vista Normal o Modo Runner / Ciclista sin perder ni un solo dato ni funcionalidad.',
      'Si abres el Panel de Entrenador clásico desde Menú en Vista Normal, sigues teniendo todas las herramientas reunidas por pestañas.',
    ],
    tip: 'Toca tu avatar o entra en Menú → Cambiar modo si alguna vez quieres entrenar tú mismo en Vista Normal o Modo Cardio.',
  },
  {
    id: 'clients',
    icon: UserPlus,
    color: 'text-accent bg-accent/15',
    title: '2. Altas, privacidad entre entrenadores y credenciales',
    subtitle: 'Cada entrenador gestiona solo sus alumnos de forma exclusiva.',
    bullets: [
      'Pulsa "Añadir Nuevo Cliente" para crear una cuenta nueva con nombre y dos apellidos.',
      'El usuario se genera automáticamente con la contraseña inicial 123456 (se le pedirá cambiarla al entrar).',
      'Al crearlo verás un resumen copiable (usuario, contraseña y mensaje de invitación completo) o compartible directamente.',
      'Si vinculas a un usuario existente de la app ("Vincular Existente"), queda asignado solo a ti: ningún otro entrenador podrá verlo ni vincularlo.',
      'Los clientes que creas o vinculas manualmente son exclusivos tuyos y no restan turnos al reparto de consultas nuevas.',
      'Si deja de entrenar contigo, usa "Baja" para pasarlo a Antiguos Clientes conservando sus datos.',
    ],
    tip: 'Completa o edita su cuestionario inicial (Anamnesis) para calcular al instante sus calorías, proteína, agua y días de entreno.',
    actionLabel: 'Añadir cliente',
    actionKey: 'add_client',
  },
  {
    id: 'adherence',
    icon: AlertTriangle,
    color: 'text-amber-500 bg-amber-500/15',
    title: '3. Alertas y filtros de adherencia',
    subtitle: 'Detecta rápido quién ha dejado de entrenar cuando gestionas muchos alumnos.',
    bullets: [
      'En la barra superior verás alertas automáticas: clientes con +7 días sin entrenar, entre 3 y 6 días o con cuestionario pendiente.',
      'Usa las píldoras de filtro ("Con alertas", "+7d sin entrenar", "3-6d", "Al día", "Entrenó hoy") para priorizar revisiones.',
      'Ordena la lista por "Alertas primero", "Más recientes" o "Nombre" según lo que necesites revisar.',
      'Cada tarjeta muestra su último entrenamiento, sesiones completadas en los últimos 7 días frente a su plan semanal y su estado.',
    ],
    tip: 'Toca directamente cualquier chip del banner de alertas para filtrar al instante a los alumnos que necesitan seguimiento.',
    actionLabel: 'Filtrar clientes en alerta',
    actionKey: 'filter_alerts',
  },
  {
    id: 'detail_summary',
    icon: Lock,
    color: 'text-emerald-500 bg-emerald-500/15',
    title: '4. Ficha del cliente, días planificados y notas privadas',
    subtitle: 'Organiza su semana con avisos automáticos y apunta tus notas.',
    bullets: [
      'Resumen: consulta sus objetivos calculados (kcal, proteína, agua, azúcar) y marca sus días de entreno (L–D).',
      'Plan visible y notificaciones al alumno: los días que marques se muestran en su Inicio y Rutinas, y en esos días recibirá recordatorio automático por Push, Correo y Notificaciones de la app.',
      'Notas privadas del entrenador: escribe apuntes técnicos, lesiones o ajustes pendientes en un campo con scroll interno. El alumno nunca puede ver estas notas.',
      'Rutinas asignadas: edítalas o pulsa "Personalizar" para crearle una copia exclusiva.',
    ],
    tip: 'Además, en Peso y Medidas, Nutrición y Entrenos/PRs tienes el botón "Datos de prueba" para probar las gráficas con un toque.',
  },
  {
    id: 'body_nutrition',
    icon: Utensils,
    color: 'text-orange-500 bg-orange-500/15',
    title: '5. Evolución física y nutrición real',
    subtitle: 'Compara el plan con lo que el cliente registra cada día.',
    bullets: [
      'Pestaña "Peso y Medidas": gráfica interactiva de peso corporal, deltas total/reciente y perímetros por zona (cintura, pecho, bíceps, muslos, etc.).',
      'Pestaña "Nutrición": compara el consumo de hoy y la media real de los últimos 7 días frente a sus metas de kcal, proteína, agua y azúcar.',
      'Despliega cualquier día del diario de comidas para ver desayuno, almuerzo, cena y snacks con sus gramos y macros.',
    ],
    tip: 'La media de 7 días solo promedia los días con registro para darte una referencia realista de adherencia nutricional.',
  },
  {
    id: 'prs',
    icon: Trophy,
    color: 'text-purple-500 bg-purple-500/15',
    title: '6. Marcas personales (PRs) y progresión',
    subtitle: 'Verifica si tus clientes están aplicando sobrecarga progresiva.',
    bullets: [
      'Pestaña "Entrenos y PRs": consulta sus récords oficiales (PR) y el máximo peso / 1RM estimado por ejercicio.',
      'Toca cualquier tarjeta de ejercicio o usa el selector para ver su gráfica histórica de peso máximo vs 1RM estimado.',
      'Debajo dispones del calendario completo de sesiones: pulsa cualquier día entrenado para ver series, pesos y repeticiones.',
    ],
    tip: 'Si un alumno lleva varias sesiones estancado en el mismo peso, puedes personalizarle su rutina al momento.',
  },
  {
    id: 'routines_chat',
    icon: Copy,
    color: 'text-sky-500 bg-sky-500/15',
    title: '7. Rutinas Coach, duplicación y Ejercicios',
    subtitle: 'Escala tu trabajo con tus propias plantillas independientes.',
    bullets: [
      'Desde la sección directa "Rutinas" (o la pestaña "Mis Rutinas" en la vista clásica) crea plantillas maestras privadas y asígnalas a uno o varios clientes a la vez.',
      'Usa "Duplicar" para clonar una plantilla general o crear una versión personalizada para un alumno concreto (y sustituir la plantilla base).',
      'Desde "Ejercicios" gestionas la librería y ejercicios personalizados disponibles al diseñar tus rutinas.',
    ],
    tip: 'Al elegir "Duplicar y editar" en una plantilla para un cliente, pasarás directo al editor con todos sus ejercicios y superseries ya copiados.',
    actionLabel: 'Ir a Rutinas Coach',
    actionKey: 'go_routines',
  },
  {
    id: 'consultations_flow',
    icon: MessageSquare,
    color: 'text-indigo-500 bg-indigo-500/15',
    title: '8. Asesorías y cómo llegan los chats privados',
    subtitle: 'Reparto equitativo de nuevos interesados y conversaciones 1-a-1.',
    bullets: [
      'Entra directo desde el icono "Asesorías" del navbar para gestionar tus consultas activas, avisos por inactividad y chats privados con alumnos.',
      'Reparto automático 1 a 1: cuando un usuario nuevo escribe por primera vez en Asesoría pidiendo información, el sistema asigna la consulta al entrenador con menos asignaciones activas de la app (rotación 1, 1, 1… una vez igualados).',
      'Incorporaciones nuevas equilibradas: si acabas de entrar como entrenador, irás recibiendo los siguientes interesados hasta alcanzar el mismo volumen que tus compañeros y luego alternáis por turno.',
      'Privacidad total del chat: desde el primer mensaje, la conversación es 1-a-1 entre el usuario y tú; ningún otro entrenador puede verla ni interferir, y al pasar un alumno contigo empieza su hilo limpio sin mezclar chats previos.',
      'De consulta a asesorado (o cierre automático): pulsa "Añadir a Asesoría" dentro del chat para convertir esa consulta en cliente activo (sin gastar doble turno y conservando el historial). Si el usuario no responde y se cierra por inactividad, esa consulta deja de contarte en el reparto.',
      'Incidencias, dudas o quejas: ante cualquier incidencia con una asignación, consulta técnica o queja, abre directamente el formulario de "Reportar un problema" desde el botón de abajo (o desde Soporte).',
    ],
    tip: 'Los clientes que traes y registras manualmente desde tu vista de Clientes nunca te penalizan en la rueda automática de consultas nuevas.',
    actionLabel: 'Abrir Reportar un problema',
    actionKey: 'open_bug_report',
  },
];

export default function TrainerGuideModal({
  isOpen,
  onClose,
  onNavigateTab,
  onFilterAlerts,
  onOpenAddClient,
  onOpenBugReport,
}) {
  const [viewMode, setViewMode] = useState('tour'); // 'tour' | 'manual'
  const [stepIdx, setStepIdx] = useState(0);

  if (!isOpen) return null;

  const currentStep = GUIDE_SECTIONS[stepIdx];
  const CurrentIcon = currentStep.icon;

  const triggerAction = (actionKey) => {
    onClose();
    if (actionKey === 'add_client') onOpenAddClient?.();
    else if (actionKey === 'filter_alerts') onFilterAlerts?.();
    else if (actionKey === 'go_routines') onNavigateTab?.('rutinas');
    else if (actionKey === 'open_bug_report') onOpenBugReport?.();
  };

  return (
    <ModalPortal>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center pt-[calc(var(--safe-top,env(safe-area-inset-top,0px))+16px)] px-0 sm:px-5 pb-0 sm:pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom,0px))+14px)] bg-black/65 backdrop-blur-sm animate-fade-in"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-bg-primary border border-b-0 sm:border-b border-glass-border rounded-t-[32px] rounded-b-none sm:rounded-[32px] w-full max-w-2xl max-h-full sm:max-h-[88dvh] flex flex-col shadow-2xl overflow-hidden animate-[slide-up_0.3s_ease-out] sm:animate-none"
        >
          {/* Handle móvil */}
          <div className="w-12 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3 shrink-0 sm:hidden" />

          {/* Header */}
          <div className="px-5 py-4 border-b border-glass-border flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
                <Compass size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-black text-text-primary truncate">
                  Guía del Panel de Entrenador
                </h2>
                <p className="text-xs text-text-secondary truncate">
                  Todo lo que puedes hacer y cómo sacarle partido
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar guía"
              className="p-2 rounded-full text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Mode switch */}
          <div className="px-5 pt-3">
            <div className="flex gap-1.5 p-1 rounded-2xl bg-bg-secondary border border-glass-border">
              <button
                type="button"
                onClick={() => setViewMode('tour')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  viewMode === 'tour'
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Compass size={15} />
                <span>Recorrido guiado</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('manual')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  viewMode === 'manual'
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <BookOpen size={15} />
                <span>Manual completo</span>
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {viewMode === 'tour' ? (
              <div className="space-y-4">
                {/* Step pills */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text-secondary">
                    Paso {stepIdx + 1} de {GUIDE_SECTIONS.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {GUIDE_SECTIONS.map((s, i) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStepIdx(i)}
                        aria-label={`Ir al paso ${i + 1}`}
                        className={`h-2 rounded-full transition-all ${
                          i === stepIdx ? 'w-6 bg-accent' : 'w-2 bg-black/15 dark:bg-white/20'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="bg-bg-secondary border border-glass-border rounded-3xl p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${currentStep.color}`}>
                      <CurrentIcon size={20} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-lg font-black text-text-primary leading-snug">{currentStep.title}</h3>
                      <p className="text-xs sm:text-sm text-text-secondary mt-0.5">{currentStep.subtitle}</p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {currentStep.bullets.map((line, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-text-primary">
                        <CheckCircle2 size={16} className="text-accent shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{line}</span>
                      </div>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-accent/10 border border-accent/20 text-xs text-text-primary leading-relaxed">
                    <strong className="text-accent">Consejo: </strong>
                    {currentStep.tip}
                  </div>

                  {currentStep.actionKey && (
                    <button
                      type="button"
                      onClick={() => triggerAction(currentStep.actionKey)}
                      className="w-full py-2.5 px-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-glass-border text-xs sm:text-sm font-bold text-accent hover:border-accent/40 transition-colors"
                    >
                      {currentStep.actionLabel}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {GUIDE_SECTIONS.map((sec) => {
                  const Icon = sec.icon;
                  return (
                    <div key={sec.id} className="bg-bg-secondary border border-glass-border rounded-2xl p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${sec.color}`}>
                          <Icon size={17} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-black text-text-primary">{sec.title}</h3>
                          <p className="text-xs text-text-secondary">{sec.subtitle}</p>
                        </div>
                      </div>
                      <ul className="space-y-1.5 pl-1">
                        {sec.bullets.map((line, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-xs text-text-secondary leading-relaxed">
                            <span className="text-accent font-black">•</span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                      {sec.actionKey && (
                        <button
                          type="button"
                          onClick={() => triggerAction(sec.actionKey)}
                          className="w-full py-2 px-3.5 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border text-xs font-bold text-accent hover:border-accent/40 transition-colors"
                        >
                          {sec.actionLabel}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 pt-3.5 pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom,0px))+14px)] sm:pb-3.5 border-t border-glass-border flex items-center justify-between gap-3 bg-bg-secondary/40">
            {viewMode === 'tour' ? (
              <>
                <button
                  type="button"
                  disabled={stepIdx === 0}
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-bg-secondary border border-glass-border text-xs sm:text-sm font-bold text-text-primary disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                  <span>Anterior</span>
                </button>
                {stepIdx < GUIDE_SECTIONS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.min(GUIDE_SECTIONS.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-accent text-accent-contrast text-xs sm:text-sm font-bold shadow-sm"
                  >
                    <span>Siguiente</span>
                    <ChevronRight size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-accent text-accent-contrast text-xs sm:text-sm font-bold shadow-sm"
                  >
                    <span>¡Entendido!</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-accent text-accent-contrast text-sm font-bold"
              >
                Cerrar guía
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
