import { useState } from 'react';
import { Image, Linking, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Activity, Clock, Cpu, Database, FileCheck, FileWarning, HardDrive, Radio, RefreshCw, Star, Users, X, Zap } from 'lucide-react-native';
import apiClient, { BACKEND_BASE_URL } from '@/services/apiClient';
import { adminWrite } from '@/services/adminService';
import useAppStore from '@/store/useAppStore';
import { AdminButton, AdminCard, AdminInput, AdminLoad, AdminMetrics, AdminRecords, AdminText, adminDate, adminSearch, confirmAdmin, styles, useAdminAction } from './AdminUI';
import { AdminBadge, AdminIconButton, AdminMeter, AdminSegments, AdminTiles } from './AdminControls';

const loadReports = () => apiClient('/admin/reports');
const loadRatings = () => apiClient('/admin/ratings');
const loadUploads = () => apiClient('/admin/upload-logs');
const loadServer = () => apiClient('/admin/server-resources');

type Report = { id: number; subject: string; description: string; category?: string; username: string; email?: string; created_at: string; deviceInfo?: string | Record<string, unknown>; images?: string[] };
type Rating = { id: number; User?: { username?: string; name?: string }; rating: number; comment?: string; createdAt: string };
type Upload = { id: number; file_name: string; file_type?: string; status: string; createdAt: string; uploader_id?: number; cloudinary_url?: string; error_message?: string };

const NODE_HEAP_LIMIT_MB = 512;
const reportCategories: Record<string, string> = {
  bug: 'Error / Bug',
  ui: 'Interfaz / Diseño',
  account: 'Cuenta',
  content: 'Datos / Rutinas',
  feature: 'Sugerencia / Mejora',
  suggestion: 'Sugerencia',
  performance: 'Rendimiento',
  other: 'Otro',
};
const mediaUri = (path: string) => /^https?:\/\//i.test(path) ? path : BACKEND_BASE_URL + (path.startsWith('/') ? path : '/' + path);
const protectedReportSource = (rawPath: string, token?: string | null) => {
  const filename = String(rawPath || '').split('/').pop()?.split('?')[0] || '';
  return {
    uri: `${BACKEND_BASE_URL}/api/admin/reports/image/${encodeURIComponent(filename)}`,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  };
};

export function AdminReports() {
  const { busy, run } = useAdminAction();
  const insets = useSafeAreaInsets();
  const token = useAppStore((state: { token?: string | null }) => state.token);
  const [previewSource, setPreviewSource] = useState<{ uri: string; headers?: Record<string, string> } | null>(null);

  return <AdminLoad<Report[]> load={loadReports}>{(reports, reload) => <>
    <AdminCard><View style={styles.toggle}>
      <AdminBadge tone="danger" style={{ alignSelf: 'center' }}>{reports.length} reportes pendientes</AdminBadge>
      <AdminIconButton icon={RefreshCw} label="Actualizar reportes" onPress={reload} />
    </View></AdminCard>
    <AdminRecords items={reports} keyFor={report => String(report.id)} render={report => (
      <AdminCard title={report.subject}>
        <View style={styles.actions}>
          <AdminBadge tone="accent">{reportCategories[report.category ?? ''] ?? report.category ?? 'Reporte'}</AdminBadge>
          <AdminText secondary>{adminDate(report.created_at)}</AdminText>
        </View>
        <AdminText secondary>{report.username}</AdminText>
        {!!report.email && <AdminText secondary>{report.email}</AdminText>}
        <AdminText>{report.description}</AdminText>
        {!!report.deviceInfo && <AdminText secondary>{typeof report.deviceInfo === 'string' ? report.deviceInfo : Object.values(report.deviceInfo).filter(value => typeof value === 'string').join(' · ')}</AdminText>}
        {!!report.images?.length && <View style={styles.actions}>{report.images.map((path, index) => {
          const source = protectedReportSource(path, token);
          return (
            <View key={index} style={{ gap: 6 }}>
              <Pressable onPress={() => setPreviewSource(source)}>
                <Image source={source} accessibilityLabel={`Captura ${index + 1}`} style={{ width: 100, height: 100, borderRadius: 12 }} resizeMode="cover" />
              </Pressable>
              <AdminButton label="Ver captura" onPress={() => setPreviewSource(source)} />
            </View>
          );
        })}</View>}
        <AdminButton label="Resolver" variant="primary" disabled={busy} onPress={() => confirmAdmin('Resolver reporte', 'El reporte se retirará de la lista de pendientes.', () => void run(() => adminWrite(`/admin/reports/${report.id}`, 'DELETE'), 'Reporte resuelto.', reload), 'Resolver')} />
      </AdminCard>
    )} />
    <Modal visible={!!previewSource} transparent animationType="fade" onRequestClose={() => setPreviewSource(null)}>
      <Pressable
        onPress={() => setPreviewSource(null)}
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}
      >
        <Pressable
          onPress={() => setPreviewSource(null)}
          style={{ position: 'absolute', top: insets.top + 14, right: 16, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}
        >
          <X color="#fff" size={22} />
        </Pressable>
        {!!previewSource && (
          <Image
            source={previewSource}
            style={{ width: '100%', height: '82%' }}
            resizeMode="contain"
          />
        )}
      </Pressable>
    </Modal>
  </>}</AdminLoad>;
}

export function AdminRatings() {
  const [score, setScore] = useState<number>(0);
  return <AdminLoad<Rating[]> load={loadRatings}>{(ratings, reload) => <>
    <AdminTiles tiles={[
      { label: 'Valoraciones', value: ratings.length, icon: Users },
      { label: 'Puntuación media', value: ratings.length ? (ratings.reduce((sum, row) => sum + Number(row.rating), 0) / ratings.length).toFixed(1) + ' / 5' : '—', icon: Star, color: '#f59e0b' },
    ]} />
    <AdminCard>
      <View style={styles.toggle}><AdminText strong>Opiniones de la app</AdminText><AdminIconButton icon={RefreshCw} label="Actualizar valoraciones" onPress={reload} /></View>
      <AdminSegments options={[[0, 'Todas'], ...[5, 4, 3, 2, 1].map(value => [value, `${value} ★`] as const)]} value={score} onChange={setScore} />
    </AdminCard>
    <AdminRecords key={score} items={ratings.filter(row => !score || Number(row.rating) === score)} keyFor={row => String(row.id)} render={row => (
      <AdminCard title={row.User?.username || row.User?.name || 'Usuario'}>
        <AdminBadge tone="warning">{'★'.repeat(Math.max(0, Math.min(5, Number(row.rating) || 0)))} · {row.rating} / 5</AdminBadge>
        {!!row.comment && <AdminText>{row.comment}</AdminText>}
        <AdminText secondary>{adminDate(row.createdAt)}</AdminText>
      </AdminCard>
    )} />
  </>}</AdminLoad>;
}

export function AdminUploads() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const { run } = useAdminAction();
  return <AdminLoad<Upload[]> load={loadUploads}>{(uploads, reload) => <>
    <AdminTiles tiles={[
      { label: 'Subidas correctas', value: uploads.filter(row => row.status === 'success').length, icon: FileCheck, color: '#22c55e' },
      { label: 'Errores', value: uploads.filter(row => row.status === 'error').length, icon: FileWarning, color: '#ef4444' },
    ]} />
    <AdminCard>
      <View style={styles.toggle}><AdminText strong>Historial de subidas</AdminText><AdminIconButton icon={RefreshCw} label="Actualizar subidas" onPress={reload} /></View>
      <AdminInput search label="Buscar archivo" value={search} onChangeText={setSearch} />
      <AdminSegments options={[[ 'all', 'Todas'], ['success', 'Correctas'], ['error', 'Errores']]} value={status} onChange={setStatus} />
    </AdminCard>
    <AdminRecords key={status + search} items={uploads.filter(row => (status === 'all' || row.status === status) && adminSearch(search, row.file_name, row.file_type, row.uploader_id))} keyFor={row => String(row.id)} render={row => (
      <AdminCard title={row.file_name || 'Archivo'}>
        <View style={styles.actions}><AdminBadge tone={row.status === 'success' ? 'positive' : 'danger'}>{row.status === 'success' ? 'Correcta' : 'Error'}</AdminBadge><AdminText secondary>{row.file_type || 'Sin tipo'} · {adminDate(row.createdAt)}</AdminText></View>
        {row.uploader_id != null && <AdminText secondary>Usuario #{row.uploader_id}</AdminText>}
        {!!row.error_message && <AdminText>{row.error_message}</AdminText>}
        {!!row.cloudinary_url && <AdminButton label="Abrir archivo" onPress={() => void run(() => Linking.openURL(mediaUri(row.cloudinary_url!)))} />}
      </AdminCard>
    )} />
  </>}</AdminLoad>;
}

type ServerData = {
  timestamp: number;
  server: {
    hostname: string; platform: string; release: string; uptimeSeconds: number; loadAvg: number[];
    cpu: { model: string; cores: number; usagePercent: number };
    ram: { totalMB: number; usedMB: number; usagePercent: number };
    swap: { totalMB: number; usedMB: number; usagePercent: number };
    disk: { totalGB: string; usedGB: string; usagePercent: number };
  };
  process: { pid: number; uptimeSeconds: number; nodeVersion: string; heapUsedMB: number; heapTotalMB: number; rssMB: number; gcAvailable: boolean };
  database: { dialect: string; status: string; latencyMs: number; name: string };
};
const duration = (seconds: number) => `${Math.floor(seconds / 86400)} d ${Math.floor(seconds / 3600) % 24} h ${Math.floor(seconds / 60) % 60} min`;

export function AdminServer() {
  const { busy, run } = useAdminAction();
  const [auto, setAuto] = useState(false);
  return <AdminLoad<ServerData> load={loadServer} refreshMs={auto ? 5000 : undefined}>{({ server, process, database, timestamp }, reload) => <>
    <AdminCard title="Recursos del servidor">
      <AdminBadge tone="positive">{server.hostname}</AdminBadge>
      <AdminText secondary>{server.platform} {server.release} · {adminDate(new Date(timestamp).toISOString())}</AdminText>
      <View style={styles.actions}>
        <AdminButton icon={Radio} label={auto ? 'Auto (5 s) activo' : 'Auto (5 s)'} variant={auto ? 'primary' : 'plain'} onPress={() => setAuto(value => !value)} />
        <AdminButton icon={RefreshCw} label="Refrescar" onPress={reload} />
      </View>
    </AdminCard>
    <AdminTiles tiles={[
      { label: 'Tiempo activo del servidor', value: duration(server.uptimeSeconds), icon: Clock },
      { label: 'Tiempo activo de la app', value: duration(process.uptimeSeconds), icon: Zap, detail: `Node.js · PID ${process.pid}`, color: '#f59e0b' },
      { label: 'Latencia MySQL', value: database.latencyMs >= 0 ? `${database.latencyMs} ms` : '—', icon: Database, color: '#22c55e' },
      { label: 'Carga del sistema (1 min)', value: server.loadAvg[0] ?? '—', icon: Activity, color: '#0ea5e9' },
    ]} />
    <ResourceCard icon={Cpu} title="Procesador (CPU)" percent={server.cpu.usagePercent} detail={`${server.cpu.model} · ${server.cpu.cores} núcleos`} />
    <ResourceCard icon={Activity} title="Memoria RAM del servidor" percent={server.ram.usagePercent} detail={`${server.ram.usedMB} / ${server.ram.totalMB} MB`}>
      <AdminText secondary>Swap · {server.swap.usedMB} / {server.swap.totalMB} MB</AdminText>
    </ResourceCard>
    <AdminCard title="Proceso Node.js">
      {(() => {
        const heapUsed = process.heapUsedMB || 0;
        const heapFree = Math.max(0, NODE_HEAP_LIMIT_MB - heapUsed);
        const heapPct = Math.min(100, Math.round((heapUsed / NODE_HEAP_LIMIT_MB) * 100));
        return <>
          <AdminMetrics entries={[['Versión', process.nodeVersion], ['PID', process.pid], ['Memoria RSS', `${process.rssMB} MB`], ['Heap usado', `${heapUsed} / ${NODE_HEAP_LIMIT_MB} MB (${heapFree} MB libres · V8 ${process.heapTotalMB} MB)`], ['Tiempo activo', duration(process.uptimeSeconds)]]} />
          <AdminMeter label="Heap de Node.js utilizado" value={heapPct} color={heapPct >= 85 ? '#f59e0b' : undefined} />
        </>;
      })()}
      <AdminButton label="Liberar memoria" disabled={busy || !process.gcAvailable} onPress={() => confirmAdmin('Liberar memoria', 'Se ejecutará el recolector de memoria del servidor.', () => void run(() => adminWrite('/admin/free-memory', 'POST'), 'Memoria procesada.', reload))} />
    </AdminCard>
    <ResourceCard icon={HardDrive} title="Almacenamiento" percent={server.disk.usagePercent} detail={`${server.disk.usedGB} / ${server.disk.totalGB} GB`} />
    <AdminCard title="Base de datos">
      <AdminMetrics entries={[[ 'Base de datos', database.name], ['Motor', database.dialect], ['Estado', database.status], ['Latencia', database.latencyMs == null ? '—' : `${database.latencyMs} ms`]]} />
    </AdminCard>
  </>}</AdminLoad>;
}

function ResourceCard({ icon: Icon, title, percent, detail, children }: { icon: typeof Cpu; title: string; percent: number; detail: string; children?: React.ReactNode }) {
  return <AdminCard>
    <View style={styles.toggle}><View style={styles.actions}><Icon size={18} color="#0ea5e9" /><AdminText strong>{title}</AdminText></View><AdminBadge tone={percent >= 85 ? 'warning' : 'accent'}>{percent}%</AdminBadge></View>
    <AdminMeter label={title} value={percent} color={percent >= 85 ? '#f59e0b' : undefined} />
    <AdminText secondary>{detail}</AdminText>
    {children}
  </AdminCard>;
}
