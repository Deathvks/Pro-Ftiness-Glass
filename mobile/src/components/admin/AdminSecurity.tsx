import React, { useCallback, useEffect, useState } from 'react';
import { DeviceEventEmitter, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Activity, Ban, LogIn, RefreshCw, ShieldAlert } from 'lucide-react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import apiClient from '@/services/apiClient';
import { adminWrite } from '@/services/adminService';
import { AdminButton, AdminCard, AdminInput, AdminLoad, AdminPager, AdminRecords, AdminText, adminDate, adminSearch, confirmAdmin, styles, useAdminAction } from './AdminUI';
import { AdminBadge, AdminIconButton, AdminSegments, AdminTiles } from './AdminControls';
import { TourTarget } from '@/components/tutorials/TourTarget';

type ActivityDay = { date: string; success: number; failure: number };
type SecurityStats = { totalLogs: number; successfulLogins: number; failedLogins: number; attacks?: number; blockedIps: number; totalBlockedIps: number; blockedAttempts: number; autoBans: number; chartData: ActivityDay[] };
type SecurityLog = { id: number; eventType: string; ipAddress: string; country?: string; city?: string; details?: string; userAgent?: string; createdAt: string; userId?: number };
type PaginatedLogsResponse = SecurityLog[] | { logs: SecurityLog[]; total?: number; page?: number; totalPages?: number };
type BlockedIP = { id?: number; ipAddress: string; reason?: string; createdAt: string; expiresAt?: string };

const PAGE_SIZE = 20;
const SECURITY_RANGE_KEY = 'admin_security_range_v1';
const SECURITY_TAB_KEY = 'admin_security_tab_v1';

const readStoredRange = (): number => {
  try {
    const val = parseInt(localStorage.getItem(SECURITY_RANGE_KEY) || '30', 10);
    return [1, 3, 7, 14, 30].includes(val) ? val : 30;
  } catch {
    return 30;
  }
};

const readStoredTab = (): 'alerts' | 'success' | 'blocked' => {
  try {
    const val = localStorage.getItem(SECURITY_TAB_KEY);
    return val === 'success' || val === 'blocked' ? val : 'alerts';
  } catch {
    return 'alerts';
  }
};

const loadBlocked = () => apiClient('/admin/security/blacklist');

export default function AdminSecurity() {
  const [range, setRange] = useState<number>(readStoredRange);
  const [tab, setTab] = useState<'alerts' | 'success' | 'blocked'>(readStoredTab);
  const [refreshTick, setRefreshTick] = useState(0);
  const clearAdminSecurityAlerts = useAppStore((state: any) => state.clearAdminSecurityAlerts);

  useFocusEffect(
    useCallback(() => {
      clearAdminSecurityAlerts?.();
    }, [clearAdminSecurityAlerts]),
  );

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('admin-security-updated', () => {
      setRefreshTick(n => n + 1);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    try { localStorage.setItem(SECURITY_RANGE_KEY, String(range)); } catch {}
  }, [range]);

  useEffect(() => {
    try { localStorage.setItem(SECURITY_TAB_KEY, tab); } catch {}
  }, [tab]);

  return <>
    <TourTarget id="#tutorial-security-filters">
      <AdminCard>
        <AdminSegments options={[[1, '24h'], [3, '3 días'], [7, '7 días'], [14, '14 días'], [30, '30 días']]} value={range} onChange={setRange} />
      </AdminCard>
    </TourTarget>
    <AdminLoad<SecurityStats> load={() => apiClient(`/admin/security/stats?range=${range}`)} query={`${range}-${refreshTick}`}>{(stats, reload) => <>
      <TourTarget id="#tutorial-security-tiles">
        <AdminTiles tiles={[
          {
            label: 'Ataques',
            value: stats.attacks ?? stats.failedLogins,
            icon: ShieldAlert,
            color: '#ef4444',
            detail: `${stats.failedLogins} login · ${stats.blockedAttempts} escaneos/bloqueos`,
          },
          { label: 'Éxitos', value: stats.successfulLogins, icon: LogIn, color: '#22c55e', detail: `${stats.totalLogs} eventos totales` },
          { label: 'Auto-Bans', value: stats.autoBans, icon: Activity, color: '#f59e0b' },
          { label: 'IPs bloqueadas', value: stats.blockedIps, icon: Ban, color: '#ef4444', detail: `${stats.totalBlockedIps} en lista` },
        ]} />
      </TourTarget>
      <AdminCard>
        <View style={styles.toggle}>
          <AdminText strong>Actividad de inicio de sesión</AdminText>
          <AdminIconButton icon={RefreshCw} label="Actualizar métricas" onPress={reload} />
        </View>
        <SecurityChart data={stats.chartData} />
      </AdminCard>
      <AdminSegments options={[['alerts', 'Alertas'], ['success', 'Auditoría'], ['blocked', `Lista negra (${stats.totalBlockedIps || 0})`]]} value={tab} onChange={setTab} />
    </>}</AdminLoad>
    <AdminText secondary>
      {tab === 'alerts'
        ? 'Monitorea intentos fallidos de inicio de sesión, honeypot y bloqueos ejecutados.'
        : tab === 'success'
        ? 'Historial de accesos autorizados. Verifica quién y desde dónde ha entrado correctamente.'
        : 'Direcciones IP bloqueadas manual o automáticamente. No pueden acceder a la app.'}
    </AdminText>
    {tab === 'blocked' ? <Blacklist key={`bl-${refreshTick}`} /> : <SecurityEvents key={`${range}-${tab}-${refreshTick}`} range={range} type={tab === 'alerts' ? 'ALERTS' : 'SUCCESS'} />}
  </>;
}

function SecurityChart({ data }: { data: ActivityDay[] }) {
  const colors = useAppColors();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  if (!data.length) return <AdminText secondary>No hay actividad en el periodo.</AdminText>;
  const peak = Math.max(1, ...data.flatMap(row => [row.success, row.failure]));
  const activeIdx = selectedIdx != null && data[selectedIdx] ? selectedIdx : data.length - 1;
  const activeDay = data[activeIdx];
  const label = (date: string) => date.slice(5).split('-').reverse().join('/');
  const barSlot = 296 / data.length;
  const barW = Math.max(3, Math.min(14, barSlot * 0.38));

  return <>
    <Svg width="100%" height={124} viewBox="0 0 320 124" accessibilityLabel="Gráfico de accesos correctos y fallidos por fecha">
      {[14, 60, 106].map(y => <Line key={y} x1={12} x2={308} y1={y} y2={y} stroke={colors.border} strokeDasharray="3,3" />)}
      {data.map((row, idx) => {
        const cx = 12 + idx * barSlot + barSlot / 2;
        const hOk = Math.max(row.success > 0 ? 3 : 0, (row.success / peak) * 92);
        const hFail = Math.max(row.failure > 0 ? 3 : 0, (row.failure / peak) * 92);
        const isSel = idx === activeIdx;
        return (
          <React.Fragment key={row.date}>
            {hOk > 0 && <Rect x={cx - barW - 1} y={106 - hOk} width={barW} height={hOk} rx={2} fill="#10b981" opacity={isSel ? 1 : 0.72} onPress={() => setSelectedIdx(idx)} />}
            {hFail > 0 && <Rect x={cx + 1} y={106 - hFail} width={barW} height={hFail} rx={2} fill="#ef4444" opacity={isSel ? 1 : 0.72} onPress={() => setSelectedIdx(idx)} />}
          </React.Fragment>
        );
      })}
    </Svg>
    <View style={styles.toggle}>
      <AdminText secondary>{label(data[0].date)}</AdminText>
      <AdminText secondary>{`Máx: ${peak} / día`}</AdminText>
      <AdminText secondary>{label(data[data.length - 1].date)}</AdminText>
    </View>
    {!!activeDay && (
      <View style={styles.actions}>
        <AdminBadge tone="accent">{label(activeDay.date)}</AdminBadge>
        <AdminBadge tone="positive">{`Éxitos: ${activeDay.success}`}</AdminBadge>
        <AdminBadge tone="danger">{`Ataques: ${activeDay.failure}`}</AdminBadge>
      </View>
    )}
    {data.length > 1 && (
      <View style={styles.actions}>
        {data.slice(-7).map(day => {
          const idx = data.indexOf(day);
          const selected = idx === activeIdx;
          return (
            <Pressable key={day.date} onPress={() => setSelectedIdx(idx)}>
              <AdminBadge tone={selected ? 'accent' : 'neutral'}>{label(day.date)}</AdminBadge>
            </Pressable>
          );
        })}
      </View>
    )}
  </>;
}

function SecurityEvents({ range, type }: { range: number; type: 'ALERTS' | 'SUCCESS' }) {
  const [page, setPage] = useState(1);
  return <>
    <AdminLoad<PaginatedLogsResponse> query={JSON.stringify([range, page, type])} load={() => apiClient(`/admin/security/logs?page=${page}&limit=${PAGE_SIZE}&range=${range}&type=${type}`)}>{(res, reload) => {
      const logs = Array.isArray(res) ? res : (Array.isArray(res?.logs) ? res.logs : []);
      const totalPages = Array.isArray(res) ? (logs.length >= PAGE_SIZE ? page + 1 : page) : Math.max(1, Number(res?.totalPages) || 1);
      const totalLabel = !Array.isArray(res) && typeof res?.total === 'number' ? ` (${res.total})` : '';
      return <>
        <AdminCard><View style={styles.toggle}>
          <AdminText strong>{`${type === 'ALERTS' ? 'Alertas de seguridad' : 'Accesos autorizados'}${totalLabel}`}</AdminText>
          <AdminIconButton icon={RefreshCw} label="Actualizar eventos" onPress={reload} />
        </View></AdminCard>
        <AdminRecords items={logs.slice(0, PAGE_SIZE)} keyFor={row => String(row.id)} render={row => (
          <AdminCard title={row.eventType ? row.eventType.replace(/_/g, ' ') : 'EVENTO'}>
            <View style={styles.actions}>
              <AdminBadge tone={type === 'ALERTS' ? 'danger' : 'positive'}>{row.ipAddress}</AdminBadge>
              {(row.country || row.city) && (
                <AdminBadge tone="neutral">{`${row.city ? `${row.city}, ` : ''}${row.country || 'Desconocido'}`}</AdminBadge>
              )}
            </View>
            <AdminText secondary>{adminDate(row.createdAt)}{row.userId ? ` · Usuario #${row.userId}` : ''}</AdminText>
            {!!row.details && <AdminText>{row.details}</AdminText>}
            {!!row.userAgent && <AdminText secondary>{row.userAgent}</AdminText>}
          </AdminCard>
        )} />
        <AdminPager page={page} total={totalPages} onChange={setPage} />
      </>;
    }}</AdminLoad>
  </>;
}

function Blacklist() {
  const [ip, setIP] = useState('');
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { busy, run } = useAdminAction();
  const address = ip.trim();
  const validAddress = /^\d{1,3}(\.\d{1,3}){3}$/.test(address)
    ? address.split('.').every(part => Number(part) <= 255)
    : address.includes(':') && /^[\da-f:.]+$/i.test(address);
  return <AdminLoad<BlockedIP[]> load={loadBlocked}>{(rows, reload) => {
    const filtered = rows.filter(row => adminSearch(search, row.ipAddress, row.reason));
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pagedRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
    return <>
      <AdminCard title="Bloquear dirección">
        <AdminInput label="Dirección IP" value={ip} onChangeText={setIP} autoCapitalize="none" />
        <AdminInput label="Motivo" value={reason} onChangeText={setReason} />
        <AdminButton label="Bloquear IP" variant="danger" disabled={busy || !validAddress} onPress={() =>
          confirmAdmin('Bloquear IP', `Se bloqueará el acceso desde ${address}.`, () => void run(() =>
            adminWrite('/admin/security/blacklist', 'POST', { ipAddress: address, reason: reason.trim() }),
            'Dirección bloqueada.', () => { setIP(''); setReason(''); reload(); }), 'Bloquear')} />
      </AdminCard>
      <AdminCard title={`Direcciones bloqueadas (${rows.length})`}>
        <AdminInput label="Buscar IP o motivo" value={search} onChangeText={val => { setPage(1); setSearch(val); }} autoCapitalize="none" />
        <AdminButton label="Actualizar lista" onPress={reload} />
      </AdminCard>
      <AdminRecords key={`${search}-${currentPage}`} items={pagedRows} keyFor={row => String(row.id ?? row.ipAddress)} render={row => {
        const isExpired = Boolean(row.expiresAt && new Date(row.expiresAt) < new Date());
        return (
          <AdminCard>
            <View style={styles.toggle}>
              <AdminText strong>{row.ipAddress}</AdminText>
              {isExpired ? (
                <AdminBadge tone="neutral">Expirado</AdminBadge>
              ) : row.expiresAt ? (
                <AdminBadge tone="warning">Temporal</AdminBadge>
              ) : (
                <AdminBadge tone="danger">Permanente</AdminBadge>
              )}
            </View>
            <AdminText secondary>{adminDate(row.createdAt)} · {row.expiresAt ? `Expira ${adminDate(row.expiresAt)}` : 'Sin caducidad'}</AdminText>
            {!!row.reason && <AdminText>{row.reason}</AdminText>}
            <View style={styles.actions}><AdminButton label="Desbloquear" disabled={busy} onPress={() =>
              confirmAdmin('Desbloquear IP', `Se retirará el bloqueo de ${row.ipAddress}.`, () => void run(() =>
                adminWrite('/admin/security/blacklist/' + encodeURIComponent(row.ipAddress), 'DELETE'), 'Dirección desbloqueada.', reload))} /></View>
          </AdminCard>
        );
      }} />
      <AdminPager page={currentPage} total={totalPages} onChange={setPage} />
    </>;
  }}</AdminLoad>;
}
