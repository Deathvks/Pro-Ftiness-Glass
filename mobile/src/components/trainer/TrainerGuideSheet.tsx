import { useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  Copy,
  Lock,
  MessageSquare,
  Trophy,
  UserPlus,
  Utensils,
} from 'lucide-react-native';
import { AdminBadge, AdminSegments } from '@/components/admin/AdminControls';
import { AdminButton, AdminCard, AdminEditor, AdminText } from '@/components/admin/AdminUI';
import { useAppColors } from '@/hooks/useAppColors';

const GUIDE_SECTIONS = [
  {
    id: 'trainer_mode',
    icon: Compass,
    tint: '#0ea5e9',
    title: '1. Tu nuevo Modo Entrenador y navegación',
    subtitle: 'Todo tu flujo de coach directo en la barra inferior.',
    bullets: [
      'En Modo Entrenador tienes acceso directo en la barra inferior a Clientes (activos y antiguos), Asesorías (chats privados), Rutinas, Ejercicios y Menú.',
      'Desde Menú o tocando tu avatar en Perfil puedes cambiar en cualquier momento entre Modo Entrenador, Vista Normal o Modo Runner / Ciclista sin perder nada.',
      'Si entras al Panel clásico desde Menú en Vista Normal, conservas las pestañas clásicas reunidas en un solo lugar.',
    ],
    tip: 'Cambia a Vista Normal o Modo Cardio desde Menú → Cambiar modo cuando quieras usar la app para tus propios entrenamientos.',
  },
  {
    id: 'clients',
    icon: UserPlus,
    tint: '#3b82f6',
    title: '2. Altas, privacidad entre entrenadores y credenciales',
    subtitle: 'Cada entrenador gestiona solo sus alumnos de forma exclusiva.',
    bullets: [
      'Pulsa "Añadir nuevo cliente" para registrar un alumno con nombre y dos apellidos.',
      'Se genera usuario automático con contraseña inicial 123456 (se le pedirá cambiarla al entrar).',
      'Tras crearlo verás un resumen copiable y compartible para enviarle el acceso al momento.',
      'Si vinculas a un usuario existente ("Vincular usuario"), queda asignado solo a ti y ningún otro entrenador podrá verlo ni vincularlo.',
      'Los alumnos que creas o vinculas manualmente no consumen turnos del reparto automático de consultas de la app.',
      'Usa "Baja" para pasar a un alumno a Antiguos clientes sin borrar su historial.',
    ],
    tip: 'Completa su anamnesis inicial para calcular automáticamente kcal, proteína, agua y días de entreno.',
    actionLabel: 'Añadir nuevo cliente',
    actionKey: 'add_client' as const,
  },
  {
    id: 'adherence',
    icon: AlertTriangle,
    tint: '#f59e0b',
    title: '3. Alertas y filtros de adherencia',
    subtitle: 'Detecta rápido quién necesita seguimiento cuando llevas muchos alumnos.',
    bullets: [
      'El banner superior resume cuántos clientes llevan +7 días sin entrenar, en aviso (3–6d) o sin anamnesis.',
      'Toca cualquier chip de filtro o usa "Alertas primero" para revisar arriba a quienes están perdiendo adherencia.',
      'Cada tarjeta indica su última sesión y sesiones completadas esta semana frente al plan.',
    ],
    tip: 'Pulsa cualquier alerta del resumen superior para filtrar al instante a los clientes afectados.',
    actionLabel: 'Filtrar clientes en alerta',
    actionKey: 'filter_alerts' as const,
  },
  {
    id: 'detail_summary',
    icon: Lock,
    tint: '#22c55e',
    title: '4. Ficha del cliente, días planificados y notas privadas',
    subtitle: 'Organiza su semana con avisos automáticos y apunta tus notas.',
    bullets: [
      'Resumen: revisa metas nutricionales calculadas y marca sus días de entreno (L–D).',
      'Plan visible y notificaciones al alumno: los días marcados se muestran en su Inicio y Rutinas, y en esos días recibirá recordatorio por Push, Correo y Notificaciones.',
      'Notas privadas: guarda observaciones técnicas en un campo con scroll interno. El cliente jamás las ve.',
      'Rutinas asignadas: edítalas o pulsa "Personalizar" para clonarle una versión propia.',
    ],
    tip: 'También tienes "Rellenar datos de prueba" dentro de Peso/Medidas, Nutrición y Entrenos/PRs para probar las gráficas al instante.',
  },
  {
    id: 'body_nutrition',
    icon: Utensils,
    tint: '#f97316',
    title: '5. Peso, medidas y nutrición real',
    subtitle: 'Compara el objetivo calculado frente a los registros reales.',
    bullets: [
      'Peso/Medidas: evolución del peso corporal y perímetros filtrables por zona (cintura, pecho, bíceps, etc.).',
      'Nutrición: consumo real de hoy y media de 7 días vs meta, con diario desplegable de comidas y agua.',
    ],
    tip: 'La media de 7 días promedia únicamente los días que el cliente registró comidas o agua.',
  },
  {
    id: 'prs',
    icon: Trophy,
    tint: '#a855f7',
    title: '6. Marcas personales (PRs) y progresión',
    subtitle: 'Controla el progreso real de cargas y asistencia.',
    bullets: [
      'Entrenos/PRs: consulta mejores marcas oficiales y peso máximo + 1RM estimado por ejercicio.',
      'Elige cualquier ejercicio para ver su gráfica histórica y toca días del calendario para revisar series y repeticiones.',
    ],
    tip: 'Si ves estancamiento en un ejercicio clave, personaliza su rutina desde su ficha.',
  },
  {
    id: 'routines_chat',
    icon: Copy,
    tint: '#0ea5e9',
    title: '7. Rutinas Coach, duplicación y Ejercicios',
    subtitle: 'Reutiliza plantillas maestras sin repetir trabajo.',
    bullets: [
      'En la pestaña directa "Rutinas" (o "Mis rutinas" en la vista clásica) crea plantillas propias y asígnalas a varios clientes a la vez.',
      'Pulsa "Duplicar" para clonar una plantilla o personalizarla para un cliente (con opción de sustituir la original).',
      'Desde la pestaña "Ejercicios" gestionas la librería y añades tus propios ejercicios personalizados.',
    ],
    tip: '"Duplicar y editar" te lleva directo al editor con ejercicios y superseries ya copiados.',
    actionLabel: 'Ir a Rutinas Coach',
    actionKey: 'go_routines' as const,
  },
  {
    id: 'consultations_flow',
    icon: MessageSquare,
    tint: '#6366f1',
    title: '8. Asesorías y cómo llegan los chats privados',
    subtitle: 'Reparto equitativo de nuevos interesados y conversaciones 1-a-1.',
    bullets: [
      'Accede directo desde la pestaña "Asesorías" para gestionar consultas nuevas, alertas por inactividad y chats privados con alumnos.',
      'Reparto automático 1 a 1: cuando un usuario nuevo escribe pidiendo información en Asesoría, el sistema asigna la consulta al entrenador con menos asignaciones activas de la app y después alterna sucesivamente (1, 1, 1…).',
      'Si acabas de incorporarte como entrenador, recibirás los siguientes interesados hasta nivelarte con el resto antes de continuar la rotación normal.',
      'Privacidad 1-a-1: solo tú ves tus consultas y los chats con tus alumnos, sin mezclar hilos antiguos entre entrenadores.',
      'Usa "Añadir a Asesoría" dentro del chat para pasar una consulta a asesorado activo conservando su historial (sin gastar doble turno); si una consulta se cierra por inactividad del usuario, deja de contarte para no perder futuros turnos.',
      'Incidencias, dudas o quejas: si tienes cualquier consulta técnica, incidencia con una asignación o queja, abre directamente el formulario de "Reportar un problema" desde el botón de abajo (o dentro de Soporte).',
    ],
    tip: 'Tus alumnos traídos de forma manual desde Clientes no restan turnos en el reparto automático de consultas nuevas.',
    actionLabel: 'Abrir Reportar un problema',
    actionKey: 'open_bug_report' as const,
  },
];

export function TrainerGuideSheet({
  onClose,
  onNavigateTab,
  onFilterAlerts,
  onOpenAddClient,
  onOpenBugReport,
}: {
  onClose: () => void;
  onNavigateTab: (tab: 'routines') => void;
  onFilterAlerts: () => void;
  onOpenAddClient: () => void;
  onOpenBugReport: () => void;
}) {
  const colors = useAppColors();
  const [mode, setMode] = useState<'tour' | 'manual'>('tour');
  const [stepIdx, setStepIdx] = useState(0);

  const step = GUIDE_SECTIONS[stepIdx];
  const StepIcon = step.icon;

  const triggerAction = (actionKey: 'add_client' | 'filter_alerts' | 'go_routines' | 'open_bug_report') => {
    onClose();
    if (actionKey === 'add_client') onOpenAddClient();
    else if (actionKey === 'filter_alerts') onFilterAlerts();
    else if (actionKey === 'go_routines') onNavigateTab('routines');
    else if (actionKey === 'open_bug_report') onOpenBugReport();
  };

  return (
    <AdminEditor title="Guía del Panel de Entrenador" onClose={onClose} showCloseButton>
      <AdminSegments
        options={[
          ['tour', 'Recorrido guiado'],
          ['manual', 'Manual completo'],
        ]}
        value={mode}
        onChange={setMode}
      />

      {mode === 'tour' ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AdminText secondary>
              Paso {stepIdx + 1} de {GUIDE_SECTIONS.length}
            </AdminText>
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {GUIDE_SECTIONS.map((sec, idx) => (
                <Pressable
                  key={sec.id}
                  onPress={() => setStepIdx(idx)}
                  style={{
                    height: 8,
                    width: idx === stepIdx ? 22 : 8,
                    borderRadius: 4,
                    backgroundColor: idx === stepIdx ? colors.tint : colors.border,
                  }}
                />
              ))}
            </View>
          </View>

          <AdminCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: step.tint + '22',
                }}
              >
                <StepIcon size={20} color={step.tint} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AdminText strong>{step.title}</AdminText>
                <AdminText secondary>{step.subtitle}</AdminText>
              </View>
            </View>

            <View style={{ gap: 8 }}>
              {step.bullets.map((line, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  <CheckCircle2 size={15} color={colors.tint} style={{ marginTop: 2 }} />
                  <View style={{ flex: 1 }}>
                    <AdminText>{line}</AdminText>
                  </View>
                </View>
              ))}
            </View>

            <View style={{ padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border, gap: 4 }}>
              <AdminBadge tone="accent">Consejo práctico</AdminBadge>
              <AdminText secondary>{step.tip}</AdminText>
            </View>

            {step.actionKey && (
              <AdminButton
                icon={Compass}
                label={step.actionLabel}
                onPress={() => triggerAction(step.actionKey)}
              />
            )}
          </AdminCard>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <AdminButton
                label="Anterior"
                disabled={stepIdx === 0}
                onPress={() => setStepIdx(i => Math.max(0, i - 1))}
              />
            </View>
            <View style={{ flex: 1 }}>
              {stepIdx < GUIDE_SECTIONS.length - 1 ? (
                <AdminButton
                  label="Siguiente"
                  variant="primary"
                  onPress={() => setStepIdx(i => Math.min(GUIDE_SECTIONS.length - 1, i + 1))}
                />
              ) : (
                <AdminButton label="¡Entendido!" variant="primary" onPress={onClose} />
              )}
            </View>
          </View>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {GUIDE_SECTIONS.map(sec => {
            const Icon = sec.icon;
            return (
              <AdminCard key={sec.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: sec.tint + '22',
                    }}
                  >
                    <Icon size={17} color={sec.tint} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AdminText strong>{sec.title}</AdminText>
                    <AdminText secondary>{sec.subtitle}</AdminText>
                  </View>
                </View>
                <View style={{ gap: 6 }}>
                  {sec.bullets.map((line, idx) => (
                    <View key={idx} style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
                      <BookOpen size={13} color={colors.textSecondary} style={{ marginTop: 3 }} />
                      <View style={{ flex: 1 }}>
                        <AdminText secondary>{line}</AdminText>
                      </View>
                    </View>
                  ))}
                </View>
                {(() => {
                  const actionKey = sec.actionKey;
                  const actionLabel = sec.actionLabel;
                  if (!actionKey || !actionLabel) return null;
                  return (
                    <AdminButton
                      icon={Compass}
                      label={actionLabel}
                      onPress={() => triggerAction(actionKey)}
                    />
                  );
                })()}
              </AdminCard>
            );
          })}
          <AdminButton label="Cerrar guía" variant="primary" onPress={onClose} />
        </View>
      )}
    </AdminEditor>
  );
}
