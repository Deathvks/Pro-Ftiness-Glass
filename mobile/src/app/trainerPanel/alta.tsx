import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { Check, CheckCircle2, Copy, Link, Share2, UserPlus } from 'lucide-react-native';
import { Pressable, Share, Text, View } from 'react-native';
import { AdminBadge, AdminSegments } from '@/components/admin/AdminControls';
import { AdminButton, AdminCard, AdminInput, AdminLoad, AdminRecords, AdminScreen, AdminText, styles, useAdminAction } from '@/components/admin/AdminUI';
import { SocialUserAvatar } from '@/components/social/SocialUserAvatar';
import { TrainerAnamnesis } from '@/components/trainer/TrainerAnamnesis';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import { changeTrainerClient, createTrainerClient, searchTrainerUsers, type TrainerPerson } from '@/services/trainerService';

const SAMPLE_NAMES = ['Carlos', 'María', 'Alejandro', 'Lucía', 'Javier', 'Carmen', 'Daniel', 'Laura'];
const SAMPLE_SURNAMES = ['García', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Ruiz'];

export default function AddTrainerClient() {
  const router = useRouter();
  const colors = useAppColors();
  const { showToast } = useToast();
  const [mode, setMode] = useState<'create' | 'link'>('create');
  const [name, setName] = useState('');
  const [surname1, setSurname1] = useState('');
  const [surname2, setSurname2] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [credentials, setCredentials] = useState<{ client: TrainerPerson; tempPassword: string }>();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [client, setClient] = useState<TrainerPerson>();
  const { busy, run } = useAdminAction();
  const finish = () => (router.canGoBack() ? router.back() : router.replace('/trainerPanel'));

  const fillSampleData = () => {
    setName(SAMPLE_NAMES[Math.floor(Math.random() * SAMPLE_NAMES.length)]);
    setSurname1(SAMPLE_SURNAMES[Math.floor(Math.random() * SAMPLE_SURNAMES.length)]);
    setSurname2(SAMPLE_SURNAMES[Math.floor(Math.random() * SAMPLE_SURNAMES.length)]);
  };

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 280);
    return () => clearTimeout(timer);
  }, [search]);

  const buildShareMessage = (info: { client: TrainerPerson; tempPassword: string }) => {
    const firstName = info.client.name?.split(' ')[0] || info.client.name;
    return [
      `¡Hola ${firstName}! Ya tienes tu cuenta lista en Pro Fitness Glass 💪`,
      '',
      `Usuario: ${info.client.username}`,
      `Contraseña temporal: ${info.tempPassword}`,
      '',
      'Entra e inicia sesión (te pedirá cambiar la contraseña al acceder): https://profitnessglass.com/login',
    ].join('\n');
  };

  const handleCopy = async (field: string, text: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedField(field);
    showToast('Copiado al portapapeles', 'success');
    setTimeout(() => {
      setCopiedField(curr => (curr === field ? null : curr));
    }, 2200);
  };

  const handleShare = async (info: { client: TrainerPerson; tempPassword: string }) => {
    const message = buildShareMessage(info);
    try {
      await Share.share({ message, title: 'Acceso a Pro Fitness Glass' });
    } catch {
      await handleCopy('all', message);
    }
  };

  const screenTitle = client
    ? 'Cuestionario inicial'
    : credentials
    ? 'Credenciales de acceso'
    : 'Añadir nuevo cliente';

  return (
    <AdminScreen title={screenTitle} fallback="/trainerPanel">
      {client ? (
        <TrainerAnamnesis client={client} editing={false} onFinish={finish} />
      ) : credentials ? (
        <>
          <AdminCard>
            <View style={{ alignItems: 'center', gap: 8, paddingVertical: 4 }}>
              <CheckCircle2 size={36} color="#22c55e" />
              <AdminText strong>¡Cliente creado!</AdminText>
              <AdminText secondary>
                Comparte estos datos con {credentials.client.name} para su primer inicio de sesión.
              </AdminText>
            </View>
          </AdminCard>

          <AdminCard title="Datos de acceso">
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.card,
              }}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AdminText secondary>Usuario</AdminText>
                <AdminText strong numberOfLines={1}>
                  {credentials.client.username}
                </AdminText>
              </View>
              <Pressable
                onPress={() => void handleCopy('username', credentials.client.username)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                {copiedField === 'username' ? (
                  <Check size={14} color="#22c55e" />
                ) : (
                  <Copy size={14} color={colors.text} />
                )}
                <Text style={{ fontSize: 12, fontWeight: '700', color: copiedField === 'username' ? '#22c55e' : colors.text }}>
                  {copiedField === 'username' ? 'Copiado' : 'Copiar'}
                </Text>
              </Pressable>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.card,
              }}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AdminText secondary>Contraseña temporal</AdminText>
                <AdminText strong>{credentials.tempPassword}</AdminText>
              </View>
              <Pressable
                onPress={() => void handleCopy('password', credentials.tempPassword)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                {copiedField === 'password' ? (
                  <Check size={14} color="#22c55e" />
                ) : (
                  <Copy size={14} color={colors.text} />
                )}
                <Text style={{ fontSize: 12, fontWeight: '700', color: copiedField === 'password' ? '#22c55e' : colors.text }}>
                  {copiedField === 'password' ? 'Copiado' : 'Copiar'}
                </Text>
              </Pressable>
            </View>

            <View style={{ gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border }}>
              <AdminBadge tone="accent">Mensaje listo para enviar</AdminBadge>
              <AdminText secondary>{buildShareMessage(credentials)}</AdminText>
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <AdminButton
                  icon={copiedField === 'all' ? Check : Copy}
                  label={copiedField === 'all' ? '¡Copiado!' : 'Copiar todo'}
                  onPress={() => void handleCopy('all', buildShareMessage(credentials))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AdminButton
                  icon={Share2}
                  label="Compartir"
                  onPress={() => void handleShare(credentials)}
                />
              </View>
            </View>
          </AdminCard>

          <AdminButton
            label="Continuar al cuestionario inicial"
            variant="primary"
            onPress={() => setClient(credentials.client)}
          />
          <AdminButton label="Ir al panel y completar después" onPress={finish} />
        </>
      ) : (
        <>
          <AdminSegments
            options={[
              ['create', 'Crear cliente'],
              ['link', 'Vincular usuario'],
            ]}
            value={mode}
            onChange={setMode}
          />
          {mode === 'create' ? (
            <AdminCard title="Datos del cliente">
              <View style={styles.toggle}>
                <View style={{ flex: 1 }}>
                  <AdminText secondary>
                    El usuario se generará automáticamente y la contraseña inicial será 123456. Al crearlo podrás copiar sus credenciales.
                  </AdminText>
                </View>
                <AdminButton label="Datos de prueba" disabled={busy} onPress={fillSampleData} />
              </View>
              <AdminInput label="Nombre" value={name} onChangeText={setName} autoCapitalize="words" editable={!busy} />
              <AdminInput
                label="Primer apellido"
                value={surname1}
                onChangeText={setSurname1}
                autoCapitalize="words"
                editable={!busy}
              />
              <AdminInput
                label="Segundo apellido"
                value={surname2}
                onChangeText={setSurname2}
                autoCapitalize="words"
                editable={!busy}
              />
              <AdminButton
                icon={UserPlus}
                label={busy ? 'Creando…' : 'Crear y ver credenciales'}
                variant="primary"
                disabled={busy || !name.trim() || !surname1.trim() || !surname2.trim()}
                onPress={() =>
                  void run(async () => {
                    const result = await createTrainerClient({
                      name: name.trim(),
                      surname1: surname1.trim(),
                      surname2: surname2.trim(),
                    });
                    setCredentials({
                      client: result.client,
                      tempPassword: result.tempPassword || '123456',
                    });
                  }, 'Cliente creado.')
                }
              />
            </AdminCard>
          ) : (
            <>
              <AdminInput
                search
                label="Buscar por nombre o usuario"
                value={search}
                onChangeText={setSearch}
                autoCapitalize="none"
              />
              {search.trim().length > 0 && search.trim().length < 3 ? (
                <AdminText secondary>Escribe al menos tres caracteres.</AdminText>
              ) : (
                query === search.trim() && (
                  <AdminLoad query={query} load={() => searchTrainerUsers(query)}>
                    {people => (
                      <AdminRecords
                        key={query}
                        items={people}
                        keyFor={person => String(person.id)}
                        emptyLabel="No se encontraron usuarios disponibles."
                        render={person => (
                          <AdminCard>
                            <View style={styles.toggle}>
                              <SocialUserAvatar user={person} size={38} />
                              <View style={{ flex: 1 }}>
                                <AdminText strong>{person.name}</AdminText>
                                <AdminText secondary>@{person.username}</AdminText>
                              </View>
                              <AdminButton
                                label="Vincular"
                                icon={Link}
                                disabled={busy}
                                onPress={() =>
                                  void run(async () => {
                                    await changeTrainerClient(person.id, 'link');
                                    setClient(person);
                                  }, 'Usuario vinculado.')
                                }
                              />
                            </View>
                          </AdminCard>
                        )}
                      />
                    )}
                  </AdminLoad>
                )
              )}
            </>
          )}
        </>
      )}
    </AdminScreen>
  );
}
