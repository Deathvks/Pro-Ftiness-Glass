import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, CheckCheck, CircleCheck, CircleX, Clock, ExternalLink, Inbox, Mail, RefreshCw, Search, Send, Trash2 } from 'lucide-react-native';
import apiClient from '@/services/apiClient';
import { adminWrite, getAllUsers, getCronJobs, getPushLogs, sendCustomPush, testCronJob } from '@/services/adminService';
import { PUSH_OPTIONS } from '@/config/settingsSections';
import useAppStore from '@/store/useAppStore';
import { AdminButton, AdminCard, AdminChoices, AdminEditor, AdminInput, AdminLoad, AdminMetrics, AdminPager, AdminRecords, AdminText, adminDate, adminSearch, confirmAdmin, styles, useAdminAction } from './AdminUI';
import { AdminBadge, AdminIconButton, AdminSegments, AdminSelect, AdminTiles } from './AdminControls';

const ranges = [[1, '24 horas'], [3, '3 días'], [7, '7 días'], [14, '14 días'], [30, '30 días']] as const;
const routePresets = [
  ['', 'Ninguno (No redirigir)'],
  ['/', 'Hub Principal (Inicio)'],
  ['/routines', 'Panel de Entrenamiento'],
  ['/progress', 'Gráficas de Progreso'],
  ['/social', 'Comunidad y Amigos'],
  ['/nutrition', 'Nutrición'],
  ['/profile', 'Perfil de Usuario'],
  ['/challenges', 'Retos'],
  ['/notifications', 'Centro de Notificaciones'],
] as const;
type DeliveryLog = { id: number; status: string; title?: string; body?: string; subject?: string; type?: string; sent_at?: string; created_at?: string; recipient_email?: string; user_id?: number; User?: { username?: string; email?: string }; error_message?: string };
type LogPage = { logs: DeliveryLog[]; total?: number; totalSuccess?: number; totalError?: number; totalPages: number };
type EmailStats = { total: number; success: number; failed: number; successRate: number };
type CronJob = { id: number; name: string; description: string; schedule: string; frequency: string; status: string; pushTitle?: string; lastRunAt?: string | null; lastRunStatus?: string | null };
type Recipient = { id: number; username: string; email: string };

const readStoredStr = (key: string, fallback: string) => {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
};

const readStoredInt = (key: string, fallback: number) => {
  try {
    const val = parseInt(localStorage.getItem(key) || String(fallback), 10);
    return Number.isFinite(val) && val > 0 ? val : fallback;
  } catch {
    return fallback;
  }
};

function DeliveryHistory({ email = false, initialTitle = '' }: { email?: boolean; initialTitle?: string }) {
  const storagePrefix = email ? 'admin_email_' : 'admin_notif_';
  const [page, setPage] = useState(1);
  const [range, setRange] = useState<number>(() => readStoredInt(`${storagePrefix}range`, 30));
  const [status, setStatus] = useState(() => readStoredStr(`${storagePrefix}status`, 'all'));
  const [typeFilter, setTypeFilter] = useState(() => readStoredStr(`${storagePrefix}type`, 'all'));
  const [title, setTitle] = useState(initialTitle);
  const [submittedTitle, setSubmittedTitle] = useState(initialTitle);
  const [searchQuery, setSearchQuery] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [selectedLog, setSelectedLog] = useState<DeliveryLog | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(`${storagePrefix}range`, String(range));
      localStorage.setItem(`${storagePrefix}status`, status);
      localStorage.setItem(`${storagePrefix}type`, typeFilter);
    } catch {}
  }, [storagePrefix, range, status, typeFilter]);

  async function load(): Promise<{ logs: LogPage; stats?: EmailStats }> {
    if (!email) return { logs: await getPushLogs(page, status, submittedTitle, range, submittedSearch, typeFilter) };
    const [logs, stats] = await Promise.all([
      apiClient(`/admin/email-logs?page=${page}&limit=20&status=${status}&range=${range}`),
      apiClient(`/admin/email-stats?range=${range}`),
    ]);
    return { logs, stats };
  }

  return <>
    <AdminCard title={email ? 'Historial de correos' : 'Historial de push'}>
      <AdminSelect label="Estado" options={[
        ['all', 'Todos los estados'],
        email ? ['sent', 'Enviados'] : ['success', 'Correctos'],
        email ? ['failed', 'Fallidos'] : ['error', 'Fallidos'],
      ]} value={status} onChange={value => { setStatus(value); setPage(1); }} />
      {!email && (
        <AdminSegments
          options={[['all', 'Todos'], ['fcm', 'Android FCM'], ['webpush', 'Web Push']]}
          value={typeFilter}
          onChange={value => { setTypeFilter(value); setPage(1); }}
        />
      )}
      <AdminSegments options={ranges} value={range} onChange={value => { setRange(value); setPage(1); }} />
      {!email && <>
        <AdminInput
          search
          label="Buscar título, @usuario o error"
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={() => { setSubmittedSearch(searchQuery.trim()); setPage(1); }}
        />
        <View style={styles.actions}>
          <AdminButton label="Buscar" variant="primary" onPress={() => { setSubmittedSearch(searchQuery.trim()); setPage(1); }} />
          {(submittedSearch || submittedTitle) ? (
            <AdminButton label="Limpiar filtro" onPress={() => { setSearchQuery(''); setSubmittedSearch(''); setTitle(''); setSubmittedTitle(''); setPage(1); }} />
          ) : null}
        </View>
      </>}
    </AdminCard>
    <AdminLoad load={load} query={JSON.stringify([page, range, status, typeFilter, submittedTitle, submittedSearch])} refreshMs={email ? undefined : 10000}>{({ logs, stats }, reload) => <>
      {!!stats && <AdminTiles tiles={[
        { label: 'Total de correos', value: stats.total, icon: Mail },
        { label: 'Enviados', value: stats.success, icon: CircleCheck, color: '#22c55e', detail: `${stats.successRate}% de éxito` },
        { label: 'Fallidos', value: stats.failed, icon: CircleX, color: '#ef4444' },
      ]} />}
      {!email && (typeof logs.totalSuccess === 'number' || typeof logs.totalError === 'number') && (
        <AdminTiles tiles={[
          { label: 'Total envíos', value: (logs.totalSuccess ?? 0) + (logs.totalError ?? 0), icon: Bell },
          { label: 'Éxitos', value: logs.totalSuccess ?? 0, icon: CircleCheck, color: '#22c55e' },
          { label: 'Errores', value: logs.totalError ?? 0, icon: CircleX, color: '#ef4444' },
        ]} />
      )}
      <View style={styles.toggle}>
        <AdminText strong>{typeof logs.total === 'number' ? `Entregas (${logs.total})` : 'Entregas'}</AdminText>
        <AdminIconButton icon={RefreshCw} label="Actualizar historial" onPress={reload} />
      </View>
      <AdminRecords key={page} items={logs.logs} pageSize={20} keyFor={log => String(log.id)} render={log => (
        <Pressable onPress={() => setSelectedLog(log)}>
          <AdminCard title={log.subject || log.title || 'Entrega'}>
            <View style={styles.actions}>
              <AdminBadge tone={['success', 'sent'].includes(log.status) ? 'positive' : 'danger'}>{['success', 'sent'].includes(log.status) ? 'Enviado' : 'Fallido'}</AdminBadge>
              {!!log.type && <AdminBadge tone="neutral">{String(log.type).toUpperCase()}</AdminBadge>}
              <AdminText secondary>{adminDate(log.sent_at || log.created_at)}</AdminText>
            </View>
            <AdminText secondary>{log.recipient_email || (log.User?.username ? `@${log.User.username}` : null) || (log.user_id != null ? `Usuario #${log.user_id}` : '—')}</AdminText>
            {!!log.body && <AdminText numberOfLines={2}>{log.body}</AdminText>}
            {!!log.error_message && <AdminText numberOfLines={2}>{log.error_message}</AdminText>}
          </AdminCard>
        </Pressable>
      )} />
      <AdminPager page={page} total={logs.totalPages} onChange={setPage} />
    </>}</AdminLoad>

    {!!selectedLog && (
      <AdminEditor title={selectedLog.subject || selectedLog.title || 'Detalle del log'} onClose={() => setSelectedLog(null)} showCloseButton>
        <View style={styles.actions}>
          <AdminBadge tone={['success', 'sent'].includes(selectedLog.status) ? 'positive' : 'danger'}>
            {['success', 'sent'].includes(selectedLog.status) ? 'Enviado' : 'Fallido'}
          </AdminBadge>
          {!!selectedLog.type && <AdminBadge tone="accent">{String(selectedLog.type).toUpperCase()}</AdminBadge>}
        </View>
        <AdminText secondary>{adminDate(selectedLog.sent_at || selectedLog.created_at)}</AdminText>
        <AdminText strong>
          {selectedLog.recipient_email || (selectedLog.User?.username ? `@${selectedLog.User.username}${selectedLog.User.email ? ` · ${selectedLog.User.email}` : ''}` : `Usuario #${selectedLog.user_id ?? '—'}`)}
        </AdminText>
        {!!selectedLog.body && <AdminText>{selectedLog.body}</AdminText>}
        {!!selectedLog.error_message && (
          <AdminCard title="Error completo">
            <AdminText>{selectedLog.error_message}</AdminText>
          </AdminCard>
        )}
        <View style={styles.actions}>
          {!email && !!selectedLog.title && (
            <AdminButton label="Filtrar este título" onPress={() => {
              setTitle(selectedLog.title || '');
              setSubmittedTitle(selectedLog.title || '');
              setPage(1);
              setSelectedLog(null);
            }} />
          )}
          <AdminButton label="Cerrar" variant="primary" onPress={() => setSelectedLog(null)} />
        </View>
      </AdminEditor>
    )}
  </>;
}

export function AdminEmails() {
  return <DeliveryHistory email />;
}

export function AdminNotifications() {
  const [tab, setTab] = useState(() => readStoredStr('adminNotificationsTab', 'history'));
  const [historyFilterTitle, setHistoryFilterTitle] = useState('');
  const unreadCount = useAppStore(state => state.unreadCount || 0);
  const notifications = useAppStore((state: any) => state.notifications || []);
  const fetchNotifications = useAppStore((state: any) => state.fetchNotifications);
  const markNotificationAsRead = useAppStore((state: any) => state.markNotificationAsRead);
  const markAllNotificationsAsRead = useAppStore((state: any) => state.markAllNotificationsAsRead);
  const removeNotification = useAppStore((state: any) => state.removeNotification);

  useEffect(() => {
    try { localStorage.setItem('adminNotificationsTab', tab); } catch {}
    if (tab === 'inbox') void fetchNotifications?.(1);
  }, [tab, fetchNotifications]);

  return <>
    {unreadCount > 0 && tab !== 'inbox' && (
      <AdminCard title={`Tienes ${unreadCount} alerta${unreadCount === 1 ? '' : 's'} sin leer`}>
        <View style={styles.actions}>
          <AdminButton icon={Inbox} label="Ver bandeja" variant="primary" onPress={() => setTab('inbox')} />
          <AdminButton icon={CheckCheck} label="Marcar leídas" onPress={() => void markAllNotificationsAsRead?.()} />
        </View>
      </AdminCard>
    )}
    <AdminSegments
      options={[
        ['inbox', unreadCount > 0 ? `Bandeja (${unreadCount})` : 'Bandeja'],
        ['history', 'Logs Push'],
        ['send', 'Enviar nueva'],
        ['cron', 'Programadas'],
      ]}
      value={tab}
      onChange={setTab}
    />
    {tab === 'inbox' && (
      <AdminInbox
        notifications={notifications}
        unreadCount={unreadCount}
        onRefresh={() => void fetchNotifications?.(1)}
        onMarkRead={(id) => void markNotificationAsRead?.(id)}
        onMarkAllRead={() => void markAllNotificationsAsRead?.()}
        onDelete={(id) => void removeNotification?.(id)}
      />
    )}
    {tab === 'history' && <DeliveryHistory key={`push-hist-${historyFilterTitle}`} initialTitle={historyFilterTitle} />}
    {tab === 'send' && <AdminLoad<Recipient[]> load={getAllUsers}>{users => <PushForm users={users} />}</AdminLoad>}
    {tab === 'cron' && <ScheduledNotifications onInspectHistory={pushTitle => { setHistoryFilterTitle(pushTitle); setTab('history'); }} />}
  </>;
}

function AdminInbox({
  notifications,
  unreadCount,
  onRefresh,
  onMarkRead,
  onMarkAllRead,
  onDelete,
}: {
  notifications: any[];
  unreadCount: number;
  onRefresh: () => void;
  onMarkRead: (id: number) => void;
  onMarkAllRead: () => void;
  onDelete: (id: number) => void;
}) {
  const [filter, setFilter] = useState<'unread' | 'all'>('unread');
  const [selectedNotice, setSelectedNotice] = useState<any | null>(null);
  const items = filter === 'unread' ? notifications.filter(n => !n.is_read) : notifications;

  return <>
    <AdminCard>
      <View style={styles.toggle}>
        <AdminText strong>{`Bandeja de alertas (${unreadCount} sin leer)`}</AdminText>
        <AdminIconButton icon={RefreshCw} label="Actualizar bandeja" onPress={onRefresh} />
      </View>
      <AdminSegments options={[['unread', `Sin leer (${unreadCount})`], ['all', `Todas (${notifications.length})`]]} value={filter} onChange={setFilter} />
      {unreadCount > 0 && (
        <AdminButton icon={CheckCheck} label="Marcar todas como leídas" variant="primary" onPress={onMarkAllRead} />
      )}
    </AdminCard>
    {items.length === 0 ? (
      <AdminCard title={filter === 'unread' ? 'No tienes alertas sin leer' : 'Bandeja vacía'}>
        <AdminText secondary>{filter === 'unread' ? 'Todo revisado por ahora.' : 'Aquí aparecerán avisos de seguridad y alertas del sistema.'}</AdminText>
      </AdminCard>
    ) : (
      <AdminRecords items={items} keyFor={item => String(item.id)} render={item => (
        <Pressable onPress={() => { if (!item.is_read) onMarkRead(item.id); setSelectedNotice(item); }}>
          <AdminCard title={item.title || 'Notificación'}>
            <View style={styles.actions}>
              {!item.is_read && <AdminBadge tone="accent">Sin leer</AdminBadge>}
              <AdminBadge tone="neutral">{item.type || 'info'}</AdminBadge>
              <AdminText secondary>{adminDate(item.created_at)}</AdminText>
            </View>
            <AdminText numberOfLines={3}>{item.message}</AdminText>
            <View style={styles.actions}>
              {!item.is_read && <AdminButton icon={CircleCheck} label="Marcar leída" onPress={() => onMarkRead(item.id)} />}
              <AdminButton icon={Trash2} label="Eliminar" variant="danger" onPress={() => onDelete(item.id)} />
            </View>
          </AdminCard>
        </Pressable>
      )} />
    )}
    {!!selectedNotice && (
      <AdminEditor title={selectedNotice.title || 'Detalle'} onClose={() => setSelectedNotice(null)} showCloseButton>
        <AdminBadge tone="accent">{selectedNotice.type || 'info'}</AdminBadge>
        <AdminText secondary>{adminDate(selectedNotice.created_at)}</AdminText>
        <AdminText>{selectedNotice.message}</AdminText>
        {!!selectedNotice.data?.ipAddress && <AdminText secondary>{`IP: ${selectedNotice.data.ipAddress}`}</AdminText>}
        {!!selectedNotice.data?.reason && <AdminText secondary>{`Motivo: ${selectedNotice.data.reason}`}</AdminText>}
        <AdminButton label="Cerrar" variant="primary" onPress={() => setSelectedNotice(null)} />
      </AdminEditor>
    )}
  </>;
}

function PushForm({ users }: { users: Recipient[] }) {
  const [audience, setAudience] = useState('user');
  const [query, setQuery] = useState('');
  const [recipient, setRecipient] = useState<Recipient>();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [url, setUrl] = useState('');
  const { busy, run } = useAdminAction();

  function send() {
    const target = audience === 'all' ? 'ALL' : recipient?.id;
    if (target == null || !title.trim() || !message.trim()) return;
    confirmAdmin('Publicar aviso', target === 'ALL' ? 'Se publicará para todos los usuarios.' : `Se publicará para ${recipient?.username}.`,
      () => void run(() => sendCustomPush({ title: title.trim(), message: message.trim(), url: url.trim() || undefined, target_user_id: target }),
        result => result.message, () => { setTitle(''); setMessage(''); setUrl(''); }), 'Publicar');
  }

  return <AdminCard title="Enviar aviso">
    <AdminChoices options={[[ 'user', 'Un usuario'], ['all', 'Todos los usuarios']]} value={audience} onChange={setAudience} />
    {audience === 'user' && <>
      <AdminInput search label="Buscar destinatario" value={query} onChangeText={value => { setQuery(value); setRecipient(undefined); }} autoCapitalize="none" />
      {recipient ? <AdminText strong>{recipient.username} · {recipient.email}</AdminText> :
        query.trim() ? users.filter(user => adminSearch(query, user.username, user.email, user.id)).slice(0, 8).map(user => (
          <AdminButton key={user.id} label={`${user.username} · ${user.email}`} onPress={() => { setRecipient(user); setQuery(user.username); }} />
        )) : null}
    </>}
    <AdminInput label="Título" value={title} onChangeText={setTitle} />
    <AdminInput label="Mensaje" value={message} onChangeText={setMessage} multiline />
    <AdminSelect
      label="Destino rápido en la app"
      options={routePresets}
      value={routePresets.some(([preset]) => preset === url) ? url : ''}
      onChange={setUrl}
    />
    <AdminInput label="Enlace personalizado (opcional)" placeholder="/routines o https://..." value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" />
    <AdminButton icon={Send} label={busy ? 'Publicando…' : 'Publicar aviso'} variant="primary" disabled={busy || !title.trim() || !message.trim() || (audience === 'user' && !recipient)} onPress={send} />
  </AdminCard>;
}

function ScheduledNotifications({ onInspectHistory }: { onInspectHistory: (pushTitle: string) => void }) {
  const { busy, run } = useAdminAction();
  return <AdminLoad<CronJob[]> load={getCronJobs}>{(jobs, reload) => <>
    <AdminCard><AdminButton label="Actualizar tareas" onPress={reload} /></AdminCard>
    <AdminRecords items={jobs} keyFor={job => String(job.id)} render={job => (
      <AdminCard title={job.name}>
        <View style={styles.actions}>
          <AdminBadge tone="accent">{job.schedule}</AdminBadge>
          <AdminBadge>{job.frequency}</AdminBadge>
          {job.lastRunAt ? (
            <AdminBadge tone={job.lastRunStatus === 'success' ? 'positive' : 'danger'}>
              {job.lastRunStatus === 'success' ? 'Último: Éxito' : 'Último: Error'}
            </AdminBadge>
          ) : (
            <AdminBadge tone="neutral">Sin envíos</AdminBadge>
          )}
        </View>
        <AdminText>{job.description}</AdminText>
        <AdminText secondary>
          {job.lastRunAt ? `Último envío: ${adminDate(job.lastRunAt)}` : 'Último envío: Nunca o no registrado'}
        </AdminText>
        <View style={styles.actions}>
          <AdminButton icon={Clock} label="Probar tarea" disabled={busy} onPress={() => confirmAdmin('Probar tarea', `Se ejecutará la prueba de «${job.name}».`, () => void run(() => testCronJob(job.id), 'Prueba ejecutada.', reload))} />
          {!!job.pushTitle && (
            <AdminButton icon={Search} label="Ver historial" onPress={() => onInspectHistory(job.pushTitle!)} />
          )}
        </View>
      </AdminCard>
    )} />
  </>}</AdminLoad>;
}

const environmentChecks = [['mx', 'MX'], ['spf', 'SPF'], ['dkim', 'DKIM'], ['dmarc', 'DMARC'], ['smtp', 'SMTP'], ['frontendUrl', 'URL de la app'], ['webPush', 'VAPID'], ['androidPush', 'Firebase Admin']] as const;
const reviewChecks: readonly { id: string; title: string; description: string; url?: string }[] = [
  { id: 'inboxes', title: 'Recepción y autenticación del correo', description: 'Comprueba los tres buzones. En las cabeceras del correo recibido revisa el remitente, Reply-To y los resultados de SPF, DKIM y DMARC.' },
  { id: 'registration', title: 'Registro y verificación', description: 'Abre /register en una ventana privada. Crea una cuenta con una dirección real tuya, deja las opciones de correo sin marcar y verifica el código recibido.' },
  { id: 'recovery', title: 'Recuperación de contraseña', description: 'Usa Olvidé mi contraseña con tu cuenta de prueba. Confirma que el enlace recibido abre la app y permite cambiar la contraseña.' },
  { id: 'twoFactor', title: 'Código de inicio de sesión en dos pasos', description: 'En tu cuenta de prueba, activa el segundo factor por correo. Inicia sesión y comprueba que el código recibido permite entrar.' },
  { id: 'emailOptOut', title: 'Baja y bloqueo por correo', description: 'Repite la prueba de baja para entrenamiento, actividad y asesoría. Comprueba que se bloquea la categoría retirada y que las demás conservan su estado.' },
  { id: 'browser', title: 'Push web en un navegador real', description: 'Comprueba la recepción de servicio, prueba las categorías opcionales activadas y repite tras retirarlas. Apaga el push del dispositivo y vuelve a comprobar su estado.' },
  { id: 'android', title: 'Push y recordatorios locales en un Android real', description: 'Repite la prueba en la app instalada. Comprueba en segundo plano que los recordatorios locales se programan al activarlos y se cancelan al apagarlos.' },
  { id: 'donDominio', title: 'Acuerdo de tratamiento de DonDominio', description: 'Archiva la constancia del plan Mini contratado y la copia de las condiciones aplicables con el Anexo I.', url: 'https://www.dondominio.com/es/legal/7/condiciones-particulares-del-servicio-de-alojamiento-compartido/' },
  { id: 'firebase', title: 'Condiciones y transferencias del servicio push', description: 'Identifica el proyecto Firebase de producción, las condiciones aplicables y las garantías de transferencia. Documenta también los proveedores de push web que utilices.', url: 'https://firebase.google.com/terms/data-processing-terms' },
  { id: 'activityBasis', title: 'Avisos de actividad activados por defecto', description: 'Archiva la decisión sobre el interés legítimo. Justifica el uso y la frecuencia del correo frente a los avisos dentro de la app y valora el impacto en usuarios menores.' },
  { id: 'emailRetention', title: 'Conservación de los registros de correo', description: 'Documenta el plazo necesario para diagnosticar entregas y cómo se aplica el borrado de los registros de correo.' },
] as const;
const emailCategories = [['training', 'Entrenamiento'], ['activity', 'Actividad'], ['coaching', 'Asesoría']] as const;

type EmailConsent = { email: string; verified: boolean; training: boolean; activity: boolean; coaching: boolean };
type PushTest = { inAppSaved?: boolean; pushStatus?: string };
type PushDevice = { id: number; type: 'android' | 'web'; updatedAt: string };
type PushPrefCheck = { deviceCount: number; hasSelected: boolean; preferences: Record<string, boolean> | null };
type Review = Record<string, { reviewedAt: string } | null>;
const loadConsent = () => apiClient('/admin/email-unsubscribe-test');
const loadReview = () => apiClient('/admin/notification-tests/review');
const loadDevices = () => apiClient('/admin/notification-tests/devices');

export function AdminNotificationTests() {
  const router = useRouter();
  const [environment, setEnvironment] = useState<Record<string, boolean | null>>();
  const [mailboxes, setMailboxes] = useState<{ email: string; accepted: boolean }[]>();
  const [subscriptionId, setSubscriptionId] = useState(0);
  const [purpose, setPurpose] = useState('service');
  const [deviceCheck, setDeviceCheck] = useState<PushPrefCheck>();
  const [result, setResult] = useState<PushTest>();
  const { busy, run } = useAdminAction();

  return <>
    <AdminCard title="Configuración de correo y push">
      <AdminButton label="Comprobar configuración" disabled={busy} onPress={() => void run(() => apiClient('/admin/notification-tests/status'), undefined, setEnvironment)} />
      {!!environment && <AdminMetrics entries={environmentChecks.map(([key, label]) =>
        [label, environment[key] == null ? 'Indeterminado' : environment[key] ? 'Correcto' : 'Revisar'] as const)} />}
      <AdminButton label="Probar buzones del dominio" disabled={busy} onPress={() => confirmAdmin('Probar buzones', 'Se enviará un correo de prueba a los buzones configurados.', () => void run(() => adminWrite('/admin/email-mailbox-test', 'POST', {}), undefined, response => setMailboxes(response.results)))} />
      {mailboxes?.map(entry => <AdminText key={entry.email}>{entry.email} · {entry.accepted ? 'Aceptado por SMTP' : 'Revisar'}</AdminText>)}
    </AdminCard>
    <AdminLoad<EmailConsent> load={loadConsent}>{(consent, reload) => (
      <AdminCard title="Prueba de baja de correos">
        <AdminText secondary>{consent.email} · {consent.verified ? 'Verificado' : 'Sin verificar'}</AdminText>
        <View style={styles.actions}>
          <AdminBadge tone={consent.training ? 'positive' : 'neutral'}>
            {`Entrenamiento: ${consent.training ? 'Activo' : 'Inactivo'}`}
          </AdminBadge>
          <AdminBadge tone={consent.activity ? 'positive' : 'neutral'}>
            {`Actividad: ${consent.activity ? 'Activa' : 'Inactiva'}`}
          </AdminBadge>
          <AdminBadge tone={consent.coaching ? 'positive' : 'neutral'}>
            {`Asesoría: ${consent.coaching ? 'Activa' : 'Inactiva'}`}
          </AdminBadge>
        </View>
        {emailCategories.map(([category, label]) => (
          <View key={category} style={styles.toggle}>
            <AdminText>{label}</AdminText>
            <AdminButton label={consent[category] ? 'Enviar prueba' : 'Verificar bloqueo'} disabled={busy || !consent.verified}
              onPress={() => void run(() => adminWrite('/admin/email-unsubscribe-test', 'POST', { category, checkOnly: !consent[category] }),
                response => response.skipped ? 'El envío está bloqueado para esta categoría.' : response.checkedOnly ? 'La categoría permite el envío.' : 'Correo de prueba enviado. Abre el enlace de baja y actualiza el estado.', reload)} />
          </View>
        ))}
        <View style={styles.actions}>
          <AdminButton label="Actualizar estado" onPress={reload} />
          <AdminButton label="Ir a Ajustes de notificaciones" onPress={() => router.push({ pathname: '/settings', params: { section: 'notifications' } } as never)} />
        </View>
      </AdminCard>
    )}</AdminLoad>
    <AdminLoad<PushDevice[]> load={loadDevices}>{(devices, reload) => {
      const selectedDeviceId = devices.some(device => device.id === subscriptionId)
        ? subscriptionId
        : (devices[0]?.id ?? 0);
      return (
        <AdminCard title="Probar entrega a un dispositivo">
          {!devices.length && <AdminText secondary>Tu cuenta no tiene dispositivos registrados para push.</AdminText>}
          {!!devices.length && (
            <AdminSelect
              label="Dispositivo"
              options={devices.map(device =>
                [device.id, `${device.type === 'android' ? 'Android' : 'Navegador'} #${device.id} · ${adminDate(device.updatedAt)}`] as const)}
              value={selectedDeviceId}
              onChange={value => { setSubscriptionId(value); setResult(undefined); setDeviceCheck(undefined); }}
            />
          )}
          <AdminSelect label="Categoría" options={[[ 'service', 'Servicio'], ...PUSH_OPTIONS.map(option => [option.purpose, option.title] as const)]} value={purpose} onChange={val => { setPurpose(val); setResult(undefined); }} />
          <View style={styles.actions}>
            <AdminButton
              label="Comprobar dispositivo"
              disabled={busy}
              onPress={() =>
                void run(
                  async () => {
                    const [prefs, freshDevices] = await Promise.all([
                      apiClient('/notifications/push-preferences').catch(() => null),
                      loadDevices().catch(() => devices),
                    ]);
                    const list = Array.isArray(freshDevices) ? freshDevices : devices;
                    return {
                      deviceCount: list.length,
                      hasSelected: list.some(d => d.id === selectedDeviceId),
                      preferences: prefs,
                    } satisfies PushPrefCheck;
                  },
                  undefined,
                  check => setDeviceCheck(check)
                )
              }
            />
            <AdminButton label="Enviar push de prueba" variant="primary" disabled={busy || !selectedDeviceId} onPress={() => void run(() =>
              adminWrite('/admin/notification-tests/push', 'POST', { subscriptionId: selectedDeviceId, purpose }), undefined, setResult)} />
          </View>
          {!!deviceCheck && (
            <View style={{ gap: 4 }}>
              <AdminText secondary>
                {deviceCheck.deviceCount > 0 && deviceCheck.hasSelected
                  ? `Dispositivo vinculado (${deviceCheck.deviceCount} activos en tu cuenta).`
                  : 'Este dispositivo no tiene suscripción push activa.'}
              </AdminText>
              {purpose !== 'service' && deviceCheck.preferences && (
                <AdminText secondary>
                  {`Permiso de la categoría: ${deviceCheck.preferences[purpose] ? 'Activo' : 'Inactivo'}.`}
                </AdminText>
              )}
            </View>
          )}
          {!!result && <AdminMetrics entries={[[ 'Aviso en la app', result.inAppSaved ? 'Guardado' : 'No guardado'], ['Estado del push', result.pushStatus]]} />}
          <View style={styles.actions}>
            <AdminButton label="Actualizar dispositivos" onPress={reload} />
            <AdminButton label="Ir a Ajustes de notificaciones" onPress={() => router.push({ pathname: '/settings', params: { section: 'notifications' } } as never)} />
          </View>
        </AdminCard>
      );
    }}</AdminLoad>
    <AdminLoad<Review> load={loadReview}>{(review, reload) => (
      <AdminCard title="Comprobaciones manuales">
        {reviewChecks.map(({ id, title, description, url }) => (
          <View key={id} style={{ gap: 8, paddingVertical: 6 }}>
            <View style={styles.toggle}>
              <View style={{ flex: 1, gap: 4 }}>
                <AdminText strong>{title}</AdminText>
                <AdminText secondary>{description}</AdminText>
                {!!review[id] && <AdminText secondary>{`Revisado: ${adminDate(review[id]?.reviewedAt)}`}</AdminText>}
              </View>
              <AdminButton label={review[id] ? 'Desmarcar' : 'Marcar'} disabled={busy} onPress={() => void run(() =>
                adminWrite('/admin/notification-tests/review', 'PUT', { check: id, reviewed: !review[id] }), 'Revisión guardada.', reload)} />
            </View>
            {!!url && (
              <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(url)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}>
                <ExternalLink size={14} color="#3b82f6" />
                <AdminText secondary>Abrir documento de referencia</AdminText>
              </Pressable>
            )}
          </View>
        ))}
      </AdminCard>
    )}</AdminLoad>
  </>;
}
