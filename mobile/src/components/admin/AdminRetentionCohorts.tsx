/* mobile/src/components/admin/AdminRetentionCohorts.tsx */
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { BarChart3, RefreshCw } from 'lucide-react-native';
import apiClient from '@/services/apiClient';
import { useAppColors } from '@/hooks/useAppColors';
import { AdminBadge, AdminIconButton } from './AdminControls';
import { AdminCard } from './AdminUI';

const fmtPct = (cell: any) => {
  if (!cell || cell.pct === null || cell.pct === undefined) return '—';
  return `${cell.pct}%`;
};

const pctColor = (pct: number | null | undefined, fallback: string) => {
  if (pct === null || pct === undefined) return fallback;
  if (pct >= 45) return '#10b981';
  if (pct >= 20) return '#f59e0b';
  return '#ef4444';
};

export function AdminRetentionCohorts() {
  const colors = useAppColors();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient('/admin/retention-cohorts');
      setData(res);
    } catch {
      setError('No se pudieron cargar las cohortes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <AdminCard style={{ gap: 12 }}>
      <View style={s.header}>
        <View style={s.headerLeft}>
          <BarChart3 size={18} color={colors.tint} />
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { color: colors.text }]}>
              Cohortes D1 · D7 · D30 (90 días)
            </Text>
            <Text style={[s.subtitle, { color: colors.textSecondary }]}>
              Retención real por segmento y control anti-fatiga push.
            </Text>
          </View>
        </View>
        <AdminIconButton icon={RefreshCw} label="Recargar cohortes" onPress={load} disabled={loading} />
      </View>

      {data?.fatigueCap && (
        <View style={s.capRow}>
          <AdminBadge tone="positive">
            {`Tope push: máx. ${data.fatigueCap.dailyCap}/24h · ${data.fatigueCap.cappedLast24h} frenadas hoy`}
          </AdminBadge>
        </View>
      )}

      {loading && !data ? (
        <ActivityIndicator color={colors.tint} style={{ paddingVertical: 14 }} />
      ) : error && !data ? (
        <Text style={[s.errorText, { color: '#ef4444' }]}>{error}</Text>
      ) : data ? (
        <>
          <View style={s.kpiGrid}>
            <View style={[s.kpiBox, { borderColor: colors.border }]}>
              <Text style={[s.kpiLabel, { color: colors.textSecondary }]}>ALTAS 90D</Text>
              <Text style={[s.kpiVal, { color: colors.text }]}>{String(data.overall?.total ?? 0)}</Text>
            </View>
            {(['d1', 'd7', 'd30'] as const).map((k) => {
              const cell = data.overall?.[k];
              return (
                <View key={k} style={[s.kpiBox, { borderColor: colors.border }]}>
                  <Text style={[s.kpiLabel, { color: colors.textSecondary }]}>{k.toUpperCase()}</Text>
                  <Text style={[s.kpiVal, { color: pctColor(cell?.pct, colors.textSecondary) }]}>
                    {fmtPct(cell)}
                  </Text>
                  <Text style={[s.kpiSub, { color: colors.textSecondary }]}>
                    {`${cell?.retained ?? 0}/${cell?.eligible ?? 0}`}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={s.segList}>
            {(data.segments || []).map((seg: any) => (
              <View key={seg.id} style={[s.segBox, { borderColor: colors.border }]}>
                <Text style={[s.segTitle, { color: colors.text }]}>{seg.label}</Text>
                {[seg.positive, seg.negative].map((grp: any) => (
                  <View key={grp.label} style={s.segRow}>
                    <Text
                      numberOfLines={1}
                      style={[s.segLabel, { color: colors.textSecondary }]}
                    >
                      {`${grp.label} (${grp.total})`}
                    </Text>
                    <View style={s.segStats}>
                      <Text style={[s.segPct, { color: pctColor(grp.d1?.pct, colors.textSecondary) }]}>
                        {`D1 ${fmtPct(grp.d1)}`}
                      </Text>
                      <Text style={[s.segPct, { color: pctColor(grp.d7?.pct, colors.textSecondary) }]}>
                        {`D7 ${fmtPct(grp.d7)}`}
                      </Text>
                      <Text style={[s.segPct, { color: pctColor(grp.d30?.pct, colors.textSecondary) }]}>
                        {`D30 ${fmtPct(grp.d30)}`}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </>
      ) : null}
    </AdminCard>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '900',
  },
  subtitle: {
    fontSize: 11.5,
    marginTop: 1,
  },
  capRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiBox: {
    flexGrow: 1,
    flexBasis: '22%',
    minWidth: 70,
    borderWidth: 1,
    borderRadius: 14,
    padding: 9,
    gap: 1,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  kpiVal: {
    fontSize: 19,
    fontWeight: '900',
  },
  kpiSub: {
    fontSize: 10,
  },
  segList: {
    gap: 8,
  },
  segBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 5,
  },
  segTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  segRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  segLabel: {
    fontSize: 11.5,
    flex: 1,
    minWidth: 105,
  },
  segStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  segPct: {
    fontSize: 11,
    fontWeight: '800',
  },
});

export default AdminRetentionCohorts;
