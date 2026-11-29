import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Copy, Dumbbell, Pencil, Plus, RefreshCw, Trash2, Users } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { AdminBadge, AdminIconButton, AdminSelect } from '@/components/admin/AdminControls';
import { AdminButton, AdminCard, AdminEditor, AdminInput, AdminLoad, AdminRecords, AdminText, AdminToggle, adminSearch, confirmAdmin, styles, useAdminAction } from '@/components/admin/AdminUI';
import { getThemeBaseBackground, getThemeSurfaceMode } from '@/constants/theme';
import { useAppColors } from '@/hooks/useAppColors';
import { deleteRoutine } from '@/services/routineService';
import { assignTrainerRoutine, duplicateTrainerRoutine, trainerClients, trainerRoutines, type TrainerClient, type TrainerRoutine } from '@/services/trainerService';
import useAppStore from '@/store/useAppStore';
import { getDisplayImageUrl, resolveRoutineCoverPreset } from '@/utils/routineHelpers';

export function TrainerRoutineCover({ imageUrl, size = 48 }: { imageUrl?: string | null; size?: number }) {
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme) || 'oled';
  const isDark = getThemeSurfaceMode(theme) !== 'light';
  const [failed, setFailed] = useState(false);

  const uri = getDisplayImageUrl(imageUrl);
  const preset = resolveRoutineCoverPreset(imageUrl, {
    tint: colors.tint,
    baseBg: getThemeBaseBackground(theme),
    secondaryBg: colors.card,
    isDark,
  });
  const radius = Math.round(size * 0.28);

  if (uri && !failed) {
    return (
      <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.card }}>
        <ExpoImage
          source={{ uri }}
          contentFit="cover"
          transition={120}
          style={{ width: size, height: size }}
          onError={() => setFailed(true)}
        />
      </View>
    );
  }

  if (preset) {
    return (
      <LinearGradient
        colors={preset.colors as [string, string]}
        start={preset.start}
        end={preset.end}
        style={{ width: size, height: size, borderRadius: radius, alignItems: 'center', justifyContent: 'center' }}
      >
        <Dumbbell size={Math.round(size * 0.44)} color="#ffffff" />
      </LinearGradient>
    );
  }

  return (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: colors.tint + '18', alignItems: 'center', justifyContent: 'center' }}>
      <Dumbbell size={Math.round(size * 0.44)} color={colors.tint} />
    </View>
  );
}

export function TrainerRoutines({ focus }: { focus: number }) {
  const router = useRouter();
  const colors = useAppColors();
  const [assigning, setAssigning] = useState<TrainerRoutine>();
  const [duplicating, setDuplicating] = useState<TrainerRoutine>();
  const { busy, run } = useAdminAction();
  const openEditor = (routine?: TrainerRoutine) => router.push({
    pathname: '/routine-editor',
    params: { trainer: '1', ...(routine && { id: String(routine.id) }) },
  });

  return <>
    <AdminLoad query={String(focus)} load={() => Promise.all([trainerRoutines(), trainerClients()])}>{([routines, clients], reload) => <>
      <View style={styles.toggle}>
        <AdminText strong>Mis rutinas para clientes</AdminText>
        <AdminIconButton icon={RefreshCw} label="Actualizar rutinas" onPress={reload} />
      </View>
      <AdminButton icon={Plus} label="Crear rutina" variant="primary" onPress={() => openEditor()} />
      <AdminRecords items={routines} keyFor={routine => String(routine.id)}
        emptyLabel="Todavía no tienes rutinas para clientes." render={routine => (
          <AdminCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <TrainerRoutineCover imageUrl={routine.image_url} size={48} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <AdminText strong numberOfLines={1}>{routine.name}</AdminText>
                {!!routine.description && <AdminText secondary numberOfLines={2}>{routine.description}</AdminText>}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Editar rutina"
                disabled={busy}
                onPress={() => openEditor(routine)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 10,
                  height: 36,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                  opacity: busy ? 0.45 : pressed ? 0.65 : 1,
                })}
              >
                <Pencil size={13} color={colors.textSecondary} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>Editar</Text>
              </Pressable>
              <AdminIconButton icon={Trash2} label="Eliminar rutina" danger disabled={busy} onPress={() =>
                confirmAdmin('Eliminar rutina', 'Los clientes asignados perderán «' + routine.name + '».', () =>
                  void run(() => deleteRoutine(String(routine.id)), 'Rutina eliminada.', reload), 'Eliminar')} />
            </View>
            <View style={styles.actions}>
              <Dumbbell size={15} color={colors.textSecondary} />
              <AdminText secondary>{routine.RoutineExercises?.length ?? 0} ejercicios</AdminText>
              <AdminBadge tone="accent">{routine.AssignedClients?.length ?? 0} clientes</AdminBadge>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <AdminButton icon={Users} label="Asignar" disabled={busy} onPress={() => setAssigning(routine)} />
              </View>
              <View style={{ flex: 1 }}>
                <AdminButton icon={Copy} label="Duplicar" disabled={busy} onPress={() => setDuplicating(routine)} />
              </View>
            </View>
          </AdminCard>
        )} />
      {assigning && <RoutineAssignments key={assigning.id} routine={assigning} clients={clients} onClose={() => setAssigning(undefined)}
        onSave={() => { setAssigning(undefined); reload(); }} />}
      {duplicating && <RoutineDuplicateSheet key={duplicating.id} routine={duplicating} clients={clients} onClose={() => setDuplicating(undefined)}
        onDone={(created, shouldEdit) => {
          setDuplicating(undefined);
          reload();
          if (shouldEdit && created) openEditor(created);
        }} />}
    </>}</AdminLoad>
  </>;
}

function RoutineDuplicateSheet({
  routine,
  clients,
  onClose,
  onDone,
}: {
  routine: TrainerRoutine;
  clients: TrainerClient[];
  onClose: () => void;
  onDone: (created?: TrainerRoutine, shouldEdit?: boolean) => void;
}) {
  const [name, setName] = useState(`${routine.name} (Copia)`);
  const [nameTouched, setNameTouched] = useState(false);
  const [clientId, setClientId] = useState<string>('');
  const [replaceAssignment, setReplaceAssignment] = useState(true);
  const { busy, run } = useAdminAction();

  const activeClients = clients.filter(c => c.isActive);
  const clientOptions = [
    ['', 'Solo plantilla general (sin asignar)'] as const,
    ...activeClients.map(c => [String(c.id), `${c.name} · @${c.username}`] as const),
  ];

  const clientHasSource = Boolean(
    clientId && routine.AssignedClients?.some(person => String(person.id) === clientId)
  );

  const handleClientChange = (nextId: string) => {
    setClientId(nextId);
    if (!nameTouched) {
      if (!nextId) {
        setName(`${routine.name} (Copia)`);
      } else {
        const picked = activeClients.find(c => String(c.id) === nextId);
        const firstName = picked?.name ? picked.name.split(' ')[0] : '';
        setName(firstName ? `${routine.name} (${firstName})` : `${routine.name} (Copia)`);
      }
    }
  };

  const submitDuplicate = (shouldEdit: boolean) =>
    void run(
      async () => {
        const res = await duplicateTrainerRoutine(routine.id, {
          name: name.trim() || undefined,
          clientId: clientId ? Number(clientId) : null,
          replaceAssignment: Boolean(clientHasSource && replaceAssignment),
        });
        return res.routine;
      },
      clientId ? 'Copia personalizada creada.' : 'Rutina duplicada.',
      created => onDone(created, shouldEdit)
    );

  return (
    <AdminEditor title="Duplicar o personalizar" onClose={onClose} busy={busy} showCloseButton>
      <AdminText secondary>
        Crea una copia independiente de «{routine.name}» para reutilizarla o adaptarla a un cliente.
      </AdminText>
      <AdminInput
        label="Nombre de la copia"
        value={name}
        onChangeText={val => {
          setName(val);
          setNameTouched(true);
        }}
        editable={!busy}
      />
      <AdminSelect label="Personalizar para cliente (opcional)" options={clientOptions} value={clientId} onChange={handleClientChange} />
      {clientHasSource && (
        <AdminToggle
          label="Sustituir la plantilla original en este cliente"
          value={replaceAssignment}
          onChange={setReplaceAssignment}
        />
      )}
      <AdminButton
        label={busy ? 'Creando…' : 'Solo duplicar'}
        disabled={busy}
        onPress={() => submitDuplicate(false)}
      />
      <AdminButton
        label={busy ? 'Creando…' : 'Duplicar y editar'}
        variant="primary"
        disabled={busy}
        onPress={() => submitDuplicate(true)}
      />
    </AdminEditor>
  );
}

function RoutineAssignments({ routine, clients, onClose, onSave }: {
  routine: TrainerRoutine; clients: TrainerClient[]; onClose: () => void; onSave: () => void;
}) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(() => new Set(routine.AssignedClients?.map(person => person.id)));
  const { busy, run } = useAdminAction();
  const visible = clients.filter(person => person.isActive && adminSearch(search, person.name, person.username));

  return <AdminEditor title="Asignar clientes" onClose={onClose} busy={busy} showCloseButton>
    <AdminText strong>{routine.name}</AdminText>
    <AdminInput search label="Buscar cliente" value={search} onChangeText={setSearch} />
    <AdminRecords key={search} items={visible} keyFor={person => String(person.id)} emptyLabel="No se encontraron clientes activos."
      render={person => <AdminToggle label={person.name + ' · @' + person.username} value={selected.has(person.id)} onChange={checked => {
        if (busy) return;
        setSelected(previous => {
          const next = new Set(previous);
          if (checked) next.add(person.id);
          else next.delete(person.id);
          return next;
        });
      }} />} />
    <AdminButton label={busy ? 'Guardando…' : 'Guardar asignaciones'} variant="primary" disabled={busy}
      onPress={() => void run(() => assignTrainerRoutine(routine.id, [...selected]), 'Asignaciones guardadas.', onSave)} />
  </AdminEditor>;
}
