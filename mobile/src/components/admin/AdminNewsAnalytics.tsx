import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Calculator,
  Compass,
  Dumbbell,
  ExternalLink,
  Eye,
  Heart,
  Monitor,
  Newspaper,
  RefreshCw,
  Smartphone,
  Trash2,
  Users,
  Zap,
} from 'lucide-react-native';
import { SocialUserAvatar } from '@/components/social/SocialUserAvatar';
import apiClient from '@/services/apiClient';
import { adminWrite } from '@/services/adminService';
import { NEWS_SITE_URL } from '@/services/newsService';
import { AdminBadge, AdminMeter, AdminSegments, AdminSelect, AdminTiles } from './AdminControls';
import {
  AdminButton,
  AdminCard,
  AdminEditor,
  AdminInput,
  AdminLoad,
  AdminPager,
  AdminRecords,
  AdminText,
  AdminToggle,
  adminDate,
  confirmAdmin,
  styles,
  useAdminAction,
} from './AdminUI';

type Visit = {
  id: number;
  article_title?: string;
  article_slug?: string | null;
  page_path?: string;
  path?: string;
  referrer?: string | null;
  referrer_host?: string | null;
  referrer_type?: string | null;
  device_type?: string | null;
  os?: string | null;
  browser?: string | null;
  screen_resolution?: string | null;
  language?: string | null;
  country?: string | null;
  city?: string | null;
  ip_address?: string | null;
  visitor_id?: string | null;
  user_agent?: string | null;
  user?: {
    id?: number;
    username?: string;
    name?: string;
    role?: string;
    profile_image_url?: string | null;
  } | null;
  is_test?: boolean;
  created_at?: string;
};

type Analytics = {
  stats: {
    totalVisits: number;
    uniqueVisitors: number;
    realVisits: number;
    testVisits: number;
    todayVisits: number;
    pageStats?: {
      calculadora1rm?: number;
      calculadoraMacros?: number;
      ejercicios?: number;
    };
    devices?: {
      mobile?: number;
      desktop?: number;
      tablet?: number;
    };
    topArticles: { title: string; slug?: string; count: number }[];
    topReferrers: { host: string; type?: string; count: number }[];
  };
  visits: Visit[];
  pagination: { totalPages: number; total?: number };
};

const modeOptions = [
  ['all', 'Todas las páginas'],
  ['real', 'Reales (sin pruebas)'],
  ['calculators', 'Calculadoras (1RM y Macros)'],
  ['calculadora-1rm', 'Calculadora 1RM'],
  ['calculadora-macros', 'Calculadora Macros'],
  ['exercises', 'Enciclopedia Ejercicios'],
  ['articles', 'Artículos Noticias'],
  ['catalog', 'Catálogo /noticias'],
  ['test', 'Visitas de Prueba (Tests)'],
] as const;

const sortOptions = [
  ['newest', 'Más recientes'],
  ['oldest', 'Más antiguas'],
  ['article', 'Artículo A–Z'],
  ['source', 'Procedencia A–Z'],
  ['visitor', 'ID de visitante A–Z'],
] as const;

const pageSizeOptions = [
  [10, '10 visitas'],
  [20, '20 visitas'],
  [50, '50 visitas'],
] as const;

const formatReferrerHost = (host?: string | null) => {
  const h = String(host || '').trim();
  const lower = h.toLowerCase();
  if (
    lower.includes('pro-fitness-glass.zeabur.app') ||
    lower.includes('pro-fitness-glass.app') ||
    lower.includes('profitnessglass.com')
  ) {
    return 'Dominio anterior (migrado)';
  }
  return h || 'Acceso directo';
};

function getPageMeta(visit: Visit) {
  const path = visit.page_path || visit.path || '';
  const slug = visit.article_slug || '';
  if (path.includes('calculadora-1rm') || slug === 'calculadora-1rm') {
    return { badge: '1RM', tone: 'accent' as const, url: '/calculadora-1rm', title: visit.article_title || 'Calculadora de 1RM y Porcentajes', isArticle: false };
  }
  if (path.includes('calculadora-calorias-macros') || slug === 'calculadora-calorias-macros') {
    return { badge: 'Macros', tone: 'positive' as const, url: '/calculadora-calorias-macros', title: visit.article_title || 'Calculadora de Calorías y Macros', isArticle: false };
  }
  if (path.startsWith('/ejercicios') || slug.startsWith('ejercicios')) {
    return { badge: 'Ejercicios', tone: 'warning' as const, url: path || '/ejercicios', title: visit.article_title || 'Enciclopedia de Ejercicios', isArticle: false };
  }
  if (path === '/noticias' || path === '/noticias/') {
    return { badge: 'Catálogo', tone: 'blue' as const, url: '/noticias', title: visit.article_title || 'Catálogo /noticias', isArticle: false };
  }
  const articleSlug = slug || (path.startsWith('/noticias/') ? path.replace('/noticias/', '').split(/[?#]/)[0] : '');
  return {
    badge: 'Artículo',
    tone: 'neutral' as const,
    url: path || (articleSlug ? `/noticias/${articleSlug}` : '/noticias'),
    title: visit.article_title || path || 'Artículo',
    isArticle: Boolean(articleSlug),
    slug: articleSlug,
  };
}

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

export function NewsAnalytics() {
  const router = useRouter();
  const [period, setPeriod] = useState(() => readStoredStr('pfg_admin_news_period', '7d'));
  const [mode, setMode] = useState(() => readStoredStr('pfg_admin_news_mode', 'all'));
  const [sort, setSort] = useState(() => readStoredStr('pfg_admin_news_sort', 'newest'));
  const [pageSize, setPageSize] = useState(() => readStoredInt('pfg_admin_news_page_size', 20));
  useEffect(() => {
    try {
      localStorage.setItem('pfg_admin_news_period', period);
      localStorage.setItem('pfg_admin_news_mode', mode);
      localStorage.setItem('pfg_admin_news_sort', sort);
      localStorage.setItem('pfg_admin_news_page_size', String(pageSize));
    } catch {}
  }, [period, mode, sort, pageSize]);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [testSlug, setTestSlug] = useState('');
  const [liveRadar, setLiveRadar] = useState(true);
  const [inspectedVisit, setInspectedVisit] = useState<Visit | null>(null);
  const { busy, run } = useAdminAction();

  const params = new URLSearchParams({
    period,
    mode,
    sort,
    page: String(page),
    pageSize: String(pageSize),
    search: query,
  }).toString();

  return (
    <>
      <AdminCard title="Visitas y radar en vivo">
        <AdminToggle label="Radar en vivo (refresco cada 5 s)" value={liveRadar} onChange={setLiveRadar} />
        <AdminSegments
          options={[
            ['24h', '24h'],
            ['3d', '3 días'],
            ['7d', '7 días'],
            ['14d', '14 días'],
            ['30d', '30 días'],
            ['all', 'Todo'],
          ]}
          value={period}
          onChange={value => {
            setPeriod(value);
            setPage(1);
          }}
        />
        <View style={styles.actions}>
          <View style={{ flexBasis: '46%', flexGrow: 1 }}>
            <AdminSelect
              label="Tipo de visita"
              options={modeOptions}
              value={mode}
              onChange={value => {
                setMode(value);
                setPage(1);
              }}
            />
          </View>
          <View style={{ flexBasis: '46%', flexGrow: 1 }}>
            <AdminSelect
              label="Ordenar por"
              options={sortOptions}
              value={sort}
              onChange={value => {
                setSort(value);
                setPage(1);
              }}
            />
          </View>
        </View>
        <AdminSelect
          label="Por página"
          options={pageSizeOptions}
          value={pageSize}
          onChange={value => {
            setPageSize(value);
            setPage(1);
          }}
        />
        <AdminInput
          search
          label="Buscar título, ruta, IP o visitante"
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => {
            setQuery(search.trim());
            setPage(1);
          }}
        />
        <AdminButton
          label="Buscar"
          onPress={() => {
            setQuery(search.trim());
            setPage(1);
          }}
        />
      </AdminCard>

      <AdminLoad<Analytics>
        query={params}
        refreshMs={liveRadar ? 5000 : undefined}
        load={() => apiClient('/news/admin/analytics?' + params)}
      >
        {({ stats, visits, pagination }, reload) => {
          const devMobile = stats.devices?.mobile || 0;
          const devDesktop = stats.devices?.desktop || 0;
          const devTablet = stats.devices?.tablet || 0;
          const devTotal = devMobile + devDesktop + devTablet;
          const mobilePct = devTotal > 0 ? Math.round((devMobile / devTotal) * 100) : 0;
          const desktopPct = devTotal > 0 ? Math.round((devDesktop / devTotal) * 100) : 0;
          const tabletPct = devTotal > 0 ? Math.max(0, 100 - mobilePct - desktopPct) : 0;
          const topRef = stats.topReferrers?.[0];

          return (
            <>
              <AdminTiles
                tiles={[
                  {
                    label: 'Visitas totales',
                    value: stats.totalVisits,
                    icon: Eye,
                    detail: `${stats.realVisits} reales · ${stats.testVisits} pruebas`,
                  },
                  {
                    label: 'Visitantes únicos',
                    value: stats.uniqueVisitors,
                    icon: Users,
                    color: '#0ea5e9',
                    detail: 'Navegadores con ID anónimo',
                  },
                  {
                    label: 'Visitas hoy',
                    value: stats.todayVisits,
                    icon: Newspaper,
                    color: '#22c55e',
                    detail: topRef ? `Top origen: ${formatReferrerHost(topRef.host)}` : 'Hoy',
                  },
                  {
                    label: 'Dispositivos',
                    value: `${mobilePct}% Móvil`,
                    icon: Smartphone,
                    color: '#a855f7',
                    detail: `${desktopPct}% PC · ${devTotal} sesiones`,
                  },
                ]}
              />

              <AdminTiles
                tiles={[
                  {
                    label: 'Calculadora 1RM',
                    value: stats.pageStats?.calculadora1rm ?? 0,
                    icon: Calculator,
                    color: '#f59e0b',
                    detail: mode === 'calculadora-1rm' ? 'Filtro activo' : 'Toca para filtrar',
                    onPress: () => {
                      setMode(prev => (prev === 'calculadora-1rm' ? 'all' : 'calculadora-1rm'));
                      setPage(1);
                    },
                  },
                  {
                    label: 'Calculadora Macros',
                    value: stats.pageStats?.calculadoraMacros ?? 0,
                    icon: Heart,
                    color: '#10b981',
                    detail: mode === 'calculadora-macros' ? 'Filtro activo' : 'Toca para filtrar',
                    onPress: () => {
                      setMode(prev => (prev === 'calculadora-macros' ? 'all' : 'calculadora-macros'));
                      setPage(1);
                    },
                  },
                  {
                    label: 'Guía de Ejercicios',
                    value: stats.pageStats?.ejercicios ?? 0,
                    icon: Dumbbell,
                    color: '#0ea5e9',
                    detail: mode === 'exercises' ? 'Filtro activo' : 'Toca para filtrar',
                    onPress: () => {
                      setMode(prev => (prev === 'exercises' ? 'all' : 'exercises'));
                      setPage(1);
                    },
                  },
                ]}
              />

              <AdminCard title="Desglose de dispositivos">
                <View style={styles.toggle}>
                  <AdminText secondary>{`Móvil (${devMobile})`}</AdminText>
                  <AdminText strong>{`${mobilePct}%`}</AdminText>
                </View>
                <AdminMeter label="Móvil" value={mobilePct} color="#a855f7" />
                <View style={styles.toggle}>
                  <AdminText secondary>{`Escritorio (${devDesktop})`}</AdminText>
                  <AdminText strong>{`${desktopPct}%`}</AdminText>
                </View>
                <AdminMeter label="Escritorio" value={desktopPct} color="#0ea5e9" />
                {devTablet > 0 && (
                  <>
                    <View style={styles.toggle}>
                      <AdminText secondary>{`Tablet (${devTablet})`}</AdminText>
                      <AdminText strong>{`${tabletPct}%`}</AdminText>
                    </View>
                    <AdminMeter label="Tablet" value={tabletPct} color="#f59e0b" />
                  </>
                )}
              </AdminCard>

              <AdminButton icon={RefreshCw} label="Actualizar visitas" onPress={reload} />

              {!!stats.topArticles.length && (
                <AdminCard title="Páginas más visitadas">
                  {stats.topArticles.slice(0, 5).map((item, index) => (
                    <View key={index} style={styles.toggle}>
                      <View style={{ flex: 1 }}>
                        <AdminText>{item.title}</AdminText>
                      </View>
                      {!!item.slug && (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => router.push({ pathname: '/noticias/[slug]', params: { slug: item.slug! } } as never)}
                        >
                          <AdminBadge tone="accent">{`${item.count} · Ver`}</AdminBadge>
                        </Pressable>
                      )}
                      {!item.slug && <AdminBadge>{item.count}</AdminBadge>}
                    </View>
                  ))}
                </AdminCard>
              )}

              {!!stats.topReferrers.length && (
                <AdminCard title="Principales orígenes">
                  {stats.topReferrers.slice(0, 5).map((item, index) => (
                    <View key={index} style={styles.toggle}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <Compass size={14} color="#f59e0b" />
                        <AdminText>{formatReferrerHost(item.host)}</AdminText>
                      </View>
                      <AdminBadge>{item.count}</AdminBadge>
                    </View>
                  ))}
                </AdminCard>
              )}

              <AdminCard title="Diagnóstico de visitas">
                <AdminInput label="Slug o ruta (opcional)" value={testSlug} onChangeText={setTestSlug} autoCapitalize="none" />
                <View style={styles.actions}>
                  <AdminButton
                    icon={Zap}
                    label="Ping de prueba"
                    disabled={busy}
                    onPress={() => {
                      let target = testSlug.trim() || undefined;
                      if (!target) {
                        if (mode === 'calculadora-1rm') target = '/calculadora-1rm';
                        else if (mode === 'calculadora-macros') target = '/calculadora-calorias-macros';
                        else if (mode === 'exercises') target = '/ejercicios';
                      }
                      void run(
                        () => adminWrite('/news/admin/analytics/test-ping', 'POST', target ? { slug: target } : {}),
                        'Ping de prueba registrado.',
                        reload
                      );
                    }}
                  />
                  <AdminButton
                    icon={Trash2}
                    label="Limpiar pruebas"
                    disabled={busy || !stats.testVisits}
                    onPress={() =>
                      confirmAdmin('Limpiar visitas de prueba', 'Se borrarán los registros de prueba.', () =>
                        void run(() => adminWrite('/news/admin/analytics/test-data', 'DELETE'), 'Visitas de prueba eliminadas.', reload)
                      )
                    }
                  />
                </View>
              </AdminCard>

              <AdminRecords
                key={`${page}-${sort}-${mode}`}
                items={visits}
                keyFor={row => String(row.id)}
                emptyLabel="No hay visitas que coincidan con estos filtros."
                render={row => {
                  const meta = getPageMeta(row);
                  const isLive = row.created_at ? Date.now() - Date.parse(row.created_at) < 120_000 : false;
                  const DevIcon = row.device_type === 'mobile' || row.device_type === 'tablet' ? Smartphone : Monitor;

                  return (
                    <AdminCard>
                      <View style={styles.actions}>
                        {isLive && <AdminBadge tone="positive">En vivo</AdminBadge>}
                        <AdminBadge tone={meta.tone}>{meta.badge}</AdminBadge>
                        {row.is_test && <AdminBadge tone="violet">Prueba</AdminBadge>}
                        <AdminText secondary>{adminDate(row.created_at)}</AdminText>
                      </View>

                      <AdminText strong>{meta.title}</AdminText>
                      <AdminText secondary>{meta.url}</AdminText>

                      {row.user ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <SocialUserAvatar user={row.user} size={28} />
                          <AdminText strong>{row.user.username || row.user.name}</AdminText>
                          {!!row.user.role && <AdminBadge>{row.user.role}</AdminBadge>}
                        </View>
                      ) : (
                        <AdminText secondary>
                          {`Visitante anónimo${row.visitor_id ? ` · ${row.visitor_id.slice(0, 12)}` : ''}`}
                        </AdminText>
                      )}

                      <View style={styles.actions}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <DevIcon size={13} color="#0ea5e9" />
                          <AdminText secondary>{`${row.os || 'SO'} · ${row.browser || 'Navegador'}`}</AdminText>
                        </View>
                        {(row.city || row.country) && (
                          <AdminBadge tone="neutral">{`${row.city ? `${row.city}, ` : ''}${row.country || 'ES'}`}</AdminBadge>
                        )}
                        {!!row.ip_address && <AdminBadge tone="neutral">{row.ip_address}</AdminBadge>}
                      </View>

                      <View style={styles.toggle}>
                        <AdminText secondary>{`Origen: ${formatReferrerHost(row.referrer_host)}`}</AdminText>
                        <AdminButton icon={Eye} label="Ver detalle" onPress={() => setInspectedVisit(row)} />
                      </View>
                    </AdminCard>
                  );
                }}
              />

              <AdminPager page={page} total={pagination.totalPages} onChange={setPage} />
            </>
          );
        }}
      </AdminLoad>

      {!!inspectedVisit && (
        <AdminEditor
          title={`Detalle de visita #${inspectedVisit.id}`}
          onClose={() => setInspectedVisit(null)}
          showCloseButton
        >
          <AdminCard title="Información técnica">
            <View style={{ gap: 6 }}>
              <AdminText>
                <AdminText strong>IP: </AdminText>
                {inspectedVisit.ip_address || 'Desconocida'}
              </AdminText>
              <AdminText>
                <AdminText strong>Ubicación GeoIP: </AdminText>
                {`${inspectedVisit.city ? `${inspectedVisit.city}, ` : ''}${inspectedVisit.country || 'N/A'}`}
              </AdminText>
              <AdminText>
                <AdminText strong>Dispositivo y SO: </AdminText>
                {`${inspectedVisit.device_type || 'N/A'} · ${inspectedVisit.os || 'N/A'}`}
              </AdminText>
              <AdminText>
                <AdminText strong>Navegador: </AdminText>
                {inspectedVisit.browser || 'N/A'}
              </AdminText>
              <AdminText>
                <AdminText strong>Resolución: </AdminText>
                {inspectedVisit.screen_resolution || 'N/A'}
              </AdminText>
              <AdminText>
                <AdminText strong>Idioma: </AdminText>
                {inspectedVisit.language || 'N/A'}
              </AdminText>
              <AdminText>
                <AdminText strong>Procedencia: </AdminText>
                {inspectedVisit.referrer || 'Acceso directo'}
              </AdminText>
              <AdminText>
                <AdminText strong>Ruta solicitada: </AdminText>
                {inspectedVisit.page_path || inspectedVisit.path || 'N/A'}
              </AdminText>
              <AdminText>
                <AdminText strong>ID visitante: </AdminText>
                {inspectedVisit.visitor_id || 'No disponible'}
              </AdminText>
              <AdminText secondary>{`User-Agent: ${inspectedVisit.user_agent || 'N/A'}`}</AdminText>
            </View>
          </AdminCard>

          <View style={styles.actions}>
            {getPageMeta(inspectedVisit).isArticle && getPageMeta(inspectedVisit).slug && (
              <AdminButton
                icon={Newspaper}
                label="Abrir artículo en la app"
                variant="primary"
                onPress={() => {
                  const slug = getPageMeta(inspectedVisit).slug!;
                  setInspectedVisit(null);
                  router.push({ pathname: '/noticias/[slug]', params: { slug } } as never);
                }}
              />
            )}
            <AdminButton
              icon={ExternalLink}
              label="Abrir URL web"
              onPress={() => {
                const url = `${NEWS_SITE_URL}${getPageMeta(inspectedVisit).url}`;
                void Linking.openURL(url);
              }}
            />
            <AdminButton label="Cerrar" onPress={() => setInspectedVisit(null)} />
          </View>
        </AdminEditor>
      )}
    </>
  );
}
