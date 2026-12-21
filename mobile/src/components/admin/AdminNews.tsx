import { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import {
  Bot,
  Copy,
  ExternalLink,
  Eye,
  Newspaper,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Terminal,
  Trash2,
  Wand2,
} from 'lucide-react-native';
import NewsMarkdown from '@/components/news/NewsMarkdown';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import apiClient from '@/services/apiClient';
import { adminWrite } from '@/services/adminService';
import { NEWS_SITE_URL, resolveNewsImage } from '@/services/newsService';
import { getSocket } from '@/services/socket';
import { countMarkdownWords, estimateReadingTime, sanitizeNewsContent } from '@/utils/newsSanitizer';
import { AdminBadge, AdminIconButton, AdminSegments } from './AdminControls';
import { NewsAnalytics } from './AdminNewsAnalytics';
import {
  AdminButton,
  AdminCard,
  AdminChoices,
  AdminEditor,
  AdminInput,
  AdminLoad,
  AdminRecords,
  AdminText,
  AdminToggle,
  adminDate,
  adminSearch,
  confirmAdmin,
  styles,
  useAdminAction,
} from './AdminUI';

type Article = {
  id: number;
  title: string;
  slug: string;
  summary: string;
  content: string;
  image_url?: string;
  category?: string;
  tags?: string;
  author_name?: string;
  seo_title?: string;
  seo_description?: string;
  reading_time?: number;
  is_published?: boolean;
  published_at?: string;
  created_at?: string;
  views_count?: number;
  likes_count?: number;
};

type ArticleDraft = Omit<Partial<Article>, 'id' | 'reading_time'> & { reading_time?: number | string };

const DEFAULT_CATEGORIES = ['Entrenamiento', 'Nutrición', 'Suplementación', 'Salud', 'Novedades'] as const;

const loadNews = () => apiClient('/news/admin/list');
const loadAutomation = () => apiClient('/news/admin/automation/status');

const textFields = [
  ['title', 'Título'],
  ['slug', 'Slug'],
  ['summary', 'Resumen (SEO 120–160 caracteres)'],
  ['content', 'Contenido (Markdown)'],
  ['image_url', 'URL de portada'],
  ['tags', 'Etiquetas'],
  ['author_name', 'Autor'],
  ['seo_title', 'Título SEO'],
  ['seo_description', 'Descripción SEO'],
  ['reading_time', 'Tiempo de lectura (minutos)'],
] as const;

type ToolbarAction = {
  id: string;
  label: string;
  apply: (selected: string) => string;
};

const TOOLBAR_ACTIONS: readonly ToolbarAction[] = [
  { id: 'h2', label: 'H2', apply: s => `\n\n## ${s ? s.replace(/^#+\s*/, '').trim() : 'Nuevo Título de Sección'}\n\n` },
  { id: 'h3', label: 'H3', apply: s => `\n\n### ${s ? s.replace(/^#+\s*/, '').trim() : 'Nuevo Subtítulo'}\n\n` },
  {
    id: 'bold',
    label: 'B',
    apply: s => (s ? (s.startsWith('**') && s.endsWith('**') ? s.slice(2, -2) : `**${s}**`) : '**texto en negrita**'),
  },
  {
    id: 'italic',
    label: 'I',
    apply: s => (s ? (s.startsWith('*') && s.endsWith('*') && !s.startsWith('**') ? s.slice(1, -1) : `*${s}*`) : '*cursiva*'),
  },
  { id: 'tip', label: 'Consejo', apply: s => `\n\n> [!TIP]\n> **Consejo Práctico:** ${s.trim() || 'Consejo aplicable.'}\n\n` },
  { id: 'important', label: 'Evidencia', apply: s => `\n\n> [!IMPORTANT]\n> **Evidencia Científica:** ${s.trim() || 'Dato científico.'}\n\n` },
  { id: 'warning', label: 'Atención', apply: s => `\n\n> [!WARNING]\n> **Atención:** ${s.trim() || 'Precaución relevante.'}\n\n` },
  { id: 'quote', label: 'Cita', apply: s => `\n\n> "${s.trim() || 'Cita destacada.'}"\n\n` },
  {
    id: 'ul',
    label: 'Lista',
    apply: s =>
      s
        ? '\n' + s.split('\n').filter(Boolean).map(l => `* ${l.replace(/^[*-\d.]+\s*/, '').trim()}`).join('\n') + '\n'
        : '\n* Primer punto clave\n* Segundo punto clave\n',
  },
  {
    id: 'ol',
    label: '1. Lista',
    apply: s =>
      s
        ? '\n' + s.split('\n').filter(Boolean).map((l, i) => `${i + 1}. ${l.replace(/^[*-\d.]+\s*/, '').trim()}`).join('\n') + '\n'
        : '\n1. Paso uno\n2. Paso dos\n',
  },
  {
    id: 'table',
    label: 'Tabla',
    apply: () => '\n\n| Aspecto | Beneficio | Recomendación |\n| --- | --- | --- |\n| Concéntrica | Fuerza | 1-2 s |\n| Excéntrica | Hipertrofia | 3-4 s |\n\n',
  },
  { id: 'link', label: 'Enlace', apply: s => `[${s.trim() || 'texto del enlace'}](https://profitnessglass.es)` },
];

const readStoredStr = (key: string, fallback: string) => {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
};

export default function AdminNews() {
  const [tab, setTab] = useState(() => readStoredStr('pfg_admin_news_tab', 'articles'));
  useEffect(() => {
    try { localStorage.setItem('pfg_admin_news_tab', tab); } catch {}
  }, [tab]);
  return (
    <>
      <AdminSegments
        options={[['articles', 'Noticias'], ['automation', 'Automatización'], ['analytics', 'Analíticas']]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'articles' && <Publications />}
      {tab === 'automation' && <AutomationSection />}
      {tab === 'analytics' && <NewsAnalytics />}
    </>
  );
}

function Publications() {
  const router = useRouter();
  const [filter, setFilter] = useState(() => readStoredStr('pfg_admin_news_filter', 'all'));
  useEffect(() => {
    try { localStorage.setItem('pfg_admin_news_filter', filter); } catch {}
  }, [filter]);
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<{ article?: Article } | null>(null);
  const { busy, run } = useAdminAction();

  return (
    <AdminLoad<{ news: Article[] }> load={loadNews}>
      {({ news }, reload) => {
        const categories = Array.from(
          new Set([
            ...DEFAULT_CATEGORIES,
            ...news.map(a => (a.category || '').trim()).filter(Boolean),
          ])
        );
        const visible = news.filter(article => {
          const matchStatus = filter === 'all' || (filter === 'published' ? article.is_published : !article.is_published);
          return matchStatus && adminSearch(search, article.title, article.summary, article.category, article.slug);
        });

        return (
          <>
            <AdminCard title="Noticias editoriales">
              <View style={styles.actions}>
                <AdminButton icon={Plus} label="Nuevo artículo" variant="primary" onPress={() => setEditor({})} />
                <AdminIconButton icon={RefreshCw} label="Actualizar noticias" onPress={reload} />
              </View>
              <AdminChoices
                options={[['all', 'Todas'], ['published', 'Publicadas'], ['draft', 'Borradores']]}
                value={filter}
                onChange={setFilter}
              />
              <AdminInput search label="Buscar por título, resumen, categoría o slug" value={search} onChangeText={setSearch} />
              <AdminBadge>{`${visible.length} artículos`}</AdminBadge>
            </AdminCard>

            <AdminRecords
              key={`${filter}-${search}`}
              items={visible}
              keyFor={item => String(item.id)}
              emptyLabel="No hay artículos que coincidan."
              render={article => (
                <AdminCard title={article.title}>
                  <View style={styles.actions}>
                    <AdminBadge tone={article.is_published ? 'positive' : 'warning'}>
                      {article.is_published ? 'Publicado' : 'Borrador'}
                    </AdminBadge>
                    {!!article.category && <AdminBadge tone="accent">{article.category}</AdminBadge>}
                    {!!article.reading_time && <AdminBadge>{`${article.reading_time} min`}</AdminBadge>}
                    <AdminText secondary>{adminDate(article.published_at || article.created_at)}</AdminText>
                  </View>
                  <AdminText secondary>{article.summary}</AdminText>
                  <AdminText secondary>
                    {`${article.views_count ?? 0} vistas · ${article.likes_count ?? 0} me gusta · /noticias/${article.slug}`}
                  </AdminText>
                  <View style={styles.actions}>
                    <AdminButton icon={Pencil} label="Editar" onPress={() => setEditor({ article })} />
                    {!!article.slug && (
                      <AdminButton
                        icon={Eye}
                        label="Leer"
                        onPress={() => router.push({ pathname: '/noticias/[slug]', params: { slug: article.slug } } as never)}
                      />
                    )}
                    <AdminButton
                      icon={Trash2}
                      label="Eliminar"
                      variant="danger"
                      disabled={busy}
                      onPress={() =>
                        confirmAdmin('Eliminar artículo', `Se eliminará «${article.title}».`, () =>
                          void run(() => adminWrite(`/news/admin/${article.id}`, 'DELETE'), 'Artículo eliminado.', reload)
                        )
                      }
                    />
                  </View>
                </AdminCard>
              )}
            />

            {editor && (
              <ArticleEditor
                article={editor.article}
                categories={categories}
                onClose={() => setEditor(null)}
                onSave={() => {
                  setEditor(null);
                  reload();
                }}
              />
            )}
          </>
        );
      }}
    </AdminLoad>
  );
}

function ArticleEditor({
  article,
  categories,
  onClose,
  onSave,
}: {
  article?: Article;
  categories: string[];
  onClose: () => void;
  onSave: () => void;
}) {
  const router = useRouter();
  const colors = useAppColors();
  const { showToast } = useToast();
  const [draft, setDraft] = useState<ArticleDraft>(() => article ?? { category: 'Entrenamiento', is_published: true });
  const [topic, setTopic] = useState('');
  const [customCategory, setCustomCategory] = useState(
    Boolean(article?.category && !categories.includes(article.category))
  );
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const { busy, run } = useAdminAction();

  const words = useMemo(() => countMarkdownWords(draft.content || ''), [draft.content]);
  const estimatedMinutes = useMemo(() => estimateReadingTime(words), [words]);
  const summaryLen = (draft.summary || '').trim().length;
  const seoStatusTone = summaryLen >= 120 && summaryLen <= 160 ? 'positive' : summaryLen > 0 ? 'warning' : 'neutral';

  const valid =
    Boolean(draft.title?.trim()) &&
    Boolean(draft.summary?.trim()) &&
    Boolean(draft.content?.trim()) &&
    (!draft.reading_time || /^\d+$/.test(String(draft.reading_time)));

  function updateContent(next: string) {
    const nextWords = countMarkdownWords(next);
    setDraft(current => ({
      ...current,
      content: next,
      reading_time: current.reading_time ? current.reading_time : estimateReadingTime(nextWords),
    }));
  }

  function applyToolbar(action: ToolbarAction) {
    const content = draft.content || '';
    const before = content.slice(0, selection.start);
    const selected = content.slice(selection.start, selection.end);
    const after = content.slice(selection.end);
    const inserted = action.apply(selected);
    const nextContent = before + inserted + after;
    const cursor = before.length + inserted.length;
    setSelection({ start: cursor, end: cursor });
    updateContent(nextContent);
  }

  function handleLocalSanitize() {
    if (!draft.content?.trim()) {
      showToast('No hay contenido para corregir.', 'error');
      return;
    }
    const cleaned = sanitizeNewsContent(draft.content);
    const cleanedWords = countMarkdownWords(cleaned);
    setDraft(current => ({
      ...current,
      content: cleaned,
      reading_time: estimateReadingTime(cleanedWords),
    }));
    showToast('Formato, saltos y enlaces corregidos al instante.', 'success');
  }

  function handlePolishAI() {
    if (!draft.content?.trim()) {
      showToast('Escribe contenido primero para pulirlo con IA.', 'error');
      return;
    }
    void run(
      async () => {
        try {
          const res = await adminWrite('/news/admin/polish-content', 'POST', {
            content: draft.content,
            title: draft.title || '',
            category: draft.category || 'Entrenamiento',
            summary: draft.summary || '',
          });
          if (res?.article?.content) {
            const clean = sanitizeNewsContent(res.article.content);
            setDraft(current => ({
              ...current,
              ...res.article,
              content: clean,
              reading_time: res.article.reading_time || estimateReadingTime(countMarkdownWords(clean)),
            }));
          } else {
            const clean = sanitizeNewsContent(draft.content || '');
            setDraft(current => ({ ...current, content: clean }));
          }
        } catch {
          const clean = sanitizeNewsContent(draft.content || '');
          setDraft(current => ({ ...current, content: clean }));
        }
      },
      'Contenido pulido y formateado.'
    );
  }

  function save() {
    const sanitizedContent = sanitizeNewsContent(draft.content || '');
    const payload: Record<string, string> = {};
    for (const [key] of textFields) {
      payload[key] = key === 'content' ? sanitizedContent.trim() : String(draft[key] ?? '').trim();
    }
    payload.category = String(draft.category ?? '').trim();

    const data = {
      ...payload,
      reading_time: payload.reading_time ? Number(payload.reading_time) : estimateReadingTime(countMarkdownWords(sanitizedContent)),
      is_published: Boolean(draft.is_published),
    };
    const path = article ? `/news/admin/${article.id}` : '/news/admin';
    void run(() => adminWrite(path, article ? 'PUT' : 'POST', data), 'Artículo guardado.', onSave);
  }

  return (
    <AdminEditor title={article ? 'Editar artículo' : 'Nuevo artículo'} onClose={onClose} busy={busy} showCloseButton>
      {!article && (
        <AdminCard title="Borrador rápido con IA">
          <AdminInput label="Tema o enfoque" value={topic} onChangeText={setTopic} />
          <AdminButton
            icon={Sparkles}
            label="Generar borrador con IA"
            disabled={busy}
            onPress={() =>
              void run(
                () => adminWrite('/news/admin/generate', 'POST', { topic: topic.trim(), category: draft.category || 'Entrenamiento' }),
                'Borrador generado.',
                response =>
                  setDraft(current => ({
                    ...current,
                    ...response.article,
                    content: sanitizeNewsContent(response.article?.content || ''),
                    is_published: current.is_published,
                  }))
              )
            }
          />
        </AdminCard>
      )}

      {!!article?.slug && (
        <View style={styles.actions}>
          <AdminButton
            icon={Newspaper}
            label="Ver en app"
            onPress={() => {
              onClose();
              router.push({ pathname: '/noticias/[slug]', params: { slug: article.slug } } as never);
            }}
          />
          <AdminButton
            icon={ExternalLink}
            label="Abrir en web"
            onPress={() => void Linking.openURL(`${NEWS_SITE_URL}/noticias/${encodeURIComponent(article.slug)}`)}
          />
        </View>
      )}

      <AdminToggle
        label="Publicado al público"
        value={Boolean(draft.is_published)}
        onChange={value => setDraft(current => ({ ...current, is_published: value }))}
      />

      <View style={{ gap: 6 }}>
        <AdminText strong>Categoría</AdminText>
        <View style={styles.actions}>
          {categories.map(cat => {
            const active = !customCategory && draft.category === cat;
            return (
              <Pressable
                key={cat}
                accessibilityRole="button"
                onPress={() => {
                  setCustomCategory(false);
                  setDraft(current => ({ ...current, category: cat }));
                }}
              >
                <AdminBadge tone={active ? 'accent' : 'neutral'}>{cat}</AdminBadge>
              </Pressable>
            );
          })}
          <Pressable accessibilityRole="button" onPress={() => setCustomCategory(prev => !prev)}>
            <AdminBadge tone={customCategory ? 'warning' : 'neutral'}>+ Personalizada</AdminBadge>
          </Pressable>
        </View>
        {customCategory && (
          <AdminInput
            label="Nombre de categoría personalizada"
            value={String(draft.category ?? '')}
            onChangeText={value => setDraft(current => ({ ...current, category: value }))}
          />
        )}
      </View>

      {textFields.map(([key, label]) => (
        <View key={key} style={{ gap: 6 }}>
          {key === 'content' && (
            <>
              <View style={styles.toggle}>
                <AdminText secondary>{`${words} palabras · ~${estimatedMinutes} min lectura`}</AdminText>
                <AdminButton
                  label={`Usar ${estimatedMinutes} min`}
                  onPress={() => setDraft(current => ({ ...current, reading_time: estimatedMinutes }))}
                />
              </View>
              <AdminSegments
                options={[['edit', 'Editor Markdown'], ['preview', 'Vista previa en vivo']]}
                value={viewMode}
                onChange={setViewMode}
              />
              {viewMode === 'edit' && (
                <>
                  <View style={styles.actions}>
                    <AdminButton icon={Wand2} label="Corregir formato (0 ms)" onPress={handleLocalSanitize} />
                    <AdminButton icon={Sparkles} label="Pulir con IA" disabled={busy} onPress={handlePolishAI} />
                  </View>
                  <View style={styles.actions}>
                    {TOOLBAR_ACTIONS.map(action => (
                      <AdminButton key={action.id} label={action.label} onPress={() => applyToolbar(action)} />
                    ))}
                  </View>
                </>
              )}
            </>
          )}

          {key === 'content' && viewMode === 'preview' ? (
            <View style={{ padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card }}>
              {draft.content?.trim() ? (
                <NewsMarkdown
                  content={sanitizeNewsContent(draft.content)}
                  fontSize={15}
                  onOpenLink={url => {
                    if (url.startsWith('/noticias/')) {
                      onClose();
                      router.push({ pathname: '/noticias/[slug]', params: { slug: url.replace('/noticias/', '') } } as never);
                    } else if (url.startsWith('/')) {
                      void Linking.openURL(`${NEWS_SITE_URL}${url}`);
                    } else {
                      void Linking.openURL(url);
                    }
                  }}
                />
              ) : (
                <AdminText secondary>Sin contenido para previsualizar.</AdminText>
              )}
            </View>
          ) : (
            <AdminInput
              label={label}
              value={String(draft[key] ?? '')}
              onChangeText={value => setDraft(current => ({ ...current, [key]: value }))}
              multiline={key === 'content' || key === 'summary' || key === 'seo_description'}
              autoCapitalize={key === 'slug' || key === 'image_url' ? 'none' : 'sentences'}
              keyboardType={key === 'reading_time' ? 'number-pad' : key === 'image_url' ? 'url' : 'default'}
              onSelectionChange={key === 'content' ? event => setSelection(event.nativeEvent.selection) : undefined}
            />
          )}

          {key === 'summary' && (
            <AdminBadge tone={seoStatusTone}>
              {`${summaryLen}/160 caracteres (Recomendado SEO: 120–160)`}
            </AdminBadge>
          )}
        </View>
      ))}

      <View style={styles.actions}>
        <AdminButton label="Cancelar" disabled={busy} onPress={onClose} />
        <AdminButton label={busy ? 'Guardando…' : 'Guardar'} variant="primary" disabled={busy || !valid} onPress={save} />
      </View>
    </AdminEditor>
  );
}

type AutomationLog = { id?: string; time?: string; timestamp?: string; message: string; level?: string };
type AutomationHistoryItem = { id?: number; title?: string; slug?: string; category?: string; created_at?: string; image_url?: string };
type Automation = {
  status: string;
  currentStep?: string;
  isGenerating: boolean;
  nextRunAt?: string;
  lastRunAt?: string;
  scheduledHour: number;
  scheduledMinute: number;
  logs?: AutomationLog[];
  history?: AutomationHistoryItem[];
  lastResult?: {
    success?: boolean;
    articleTitle?: string;
    articleSlug?: string;
    category?: string;
    durationSeconds?: number;
    image_url?: string;
    error?: string;
  };
};

function AutomationSection() {
  const [liveStatus, setLiveStatus] = useState<Automation | null>(null);
  return (
    <AdminLoad<Automation> load={loadAutomation} refreshMs={5000}>
      {(data, reload) => (
        <AutomationPanel
          data={liveStatus ? { ...data, ...liveStatus } : data}
          onSocketStatus={setLiveStatus}
          reload={reload}
        />
      )}
    </AdminLoad>
  );
}

function AutomationPanel({
  data,
  onSocketStatus,
  reload,
}: {
  data: Automation;
  onSocketStatus: (next: Automation | null) => void;
  reload: () => void;
}) {
  const router = useRouter();
  const colors = useAppColors();
  const { showToast } = useToast();
  const [topic, setTopic] = useState('');
  const [time, setTime] = useState<string>();
  const [showConsole, setShowConsole] = useState(false);
  const [socketLogs, setSocketLogs] = useState<AutomationLog[] | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { busy, run } = useAdminAction();

  const logs = useMemo(() => socketLogs ?? (data.logs ?? []), [socketLogs, data.logs]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleStatus = (updated: Partial<Automation>) => {
      onSocketStatus({
        ...data,
        ...updated,
        logs: updated.logs ?? logs,
      });
      if (updated.status === 'completed' || updated.status === 'error') {
        setSocketLogs(null);
        reload();
      }
    };

    const handleLog = (item: AutomationLog) => {
      setSocketLogs(prev => [...(prev ?? data.logs ?? []).slice(-49), item]);
    };

    socket.on('news_automation_status', handleStatus);
    socket.on('news_automation_log', handleLog);
    return () => {
      socket.off('news_automation_status', handleStatus);
      socket.off('news_automation_log', handleLog);
    };
  }, [data, logs, onSocketStatus, reload]);

  const savedTime = [data.scheduledHour, data.scheduledMinute].map(value => String(value).padStart(2, '0')).join(':');
  const timeValue = time ?? savedTime;
  const validTime = /^([01]?\d|2[0-3]):[0-5]\d$/.test(timeValue);
  const disabled = busy || data.isGenerating;

  const countdown = useMemo(() => {
    if (!data.nextRunAt) return '—';
    const diff = Math.max(0, new Date(data.nextRunAt).getTime() - nowMs);
    const h = String(Math.floor(diff / 3_600_000)).padStart(2, '0');
    const m = String(Math.floor((diff % 3_600_000) / 60_000)).padStart(2, '0');
    const s = String(Math.floor((diff % 60_000) / 1000)).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }, [data.nextRunAt, nowMs]);

  function start(label: string, endpoint: string, body?: object) {
    confirmAdmin(label, 'La generación se ejecuta en segundo plano.', () =>
      void run(() => adminWrite(endpoint, 'POST', body), 'Ejecución iniciada.', reload)
    );
  }

  async function copyConsole() {
    const dump = logs
      .map(l => `[${l.level || 'INFO'}] ${adminDate(l.time || l.timestamp)} - ${l.message}`)
      .join('\n');
    await Clipboard.setStringAsync(dump || 'Sin registros');
    showToast('Registros copiados al portapapeles.', 'success');
  }

  const last = data.lastResult;
  const thumb = last?.image_url ? resolveNewsImage(last.image_url) : '';

  return (
    <>
      <AdminCard title="Generación automática (Gemini)">
        <View style={styles.actions}>
          <AdminBadge tone={data.isGenerating ? 'warning' : 'positive'}>
            {data.isGenerating ? 'Generando en vivo' : data.status}
          </AdminBadge>
          <AdminBadge tone="accent">{`Próxima en ${countdown}`}</AdminBadge>
          {!!data.lastRunAt && <AdminText secondary>{`Última: ${adminDate(data.lastRunAt)}`}</AdminText>}
        </View>
        {!!data.currentStep && <AdminText>{data.currentStep}</AdminText>}
        <AdminInput label="Tema manual (opcional)" value={topic} onChangeText={setTopic} />
        <View style={styles.actions}>
          <AdminButton
            icon={Bot}
            label={data.isGenerating ? 'Creando…' : 'Generar ahora'}
            variant="primary"
            disabled={disabled}
            onPress={() => start('Generar artículo automático', '/news/admin/automation/trigger', { topic: topic.trim() || undefined })}
          />
          <AdminButton icon={Terminal} label={`Consola (${logs.length})`} onPress={() => setShowConsole(true)} />
          <AdminButton icon={RefreshCw} label="Actualizar" onPress={reload} />
        </View>
      </AdminCard>

      {!!last && (
        <AdminCard title={last.success === false ? 'Último error de automatización' : 'Última publicación automática'}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            {!!thumb && (
              <Image source={{ uri: thumb }} style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: colors.border }} />
            )}
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.actions}>
                <AdminBadge tone={last.success === false ? 'danger' : 'positive'}>
                  {last.success === false ? 'Fallo' : 'Publicado'}
                </AdminBadge>
                {!!last.category && <AdminBadge tone="accent">{last.category}</AdminBadge>}
                {!!last.durationSeconds && <AdminBadge>{`${last.durationSeconds}s`}</AdminBadge>}
              </View>
              <AdminText strong>{last.articleTitle || last.error || 'Sin detalles'}</AdminText>
              {!!last.articleSlug && <AdminText secondary>{`/noticias/${last.articleSlug}`}</AdminText>}
            </View>
          </View>
          {!!last.articleSlug && (
            <View style={styles.actions}>
              <AdminButton
                icon={Eye}
                label="Leer en app"
                onPress={() => router.push({ pathname: '/noticias/[slug]', params: { slug: last.articleSlug! } } as never)}
              />
              <AdminButton
                icon={ExternalLink}
                label="Abrir web"
                onPress={() => void Linking.openURL(`${NEWS_SITE_URL}/noticias/${encodeURIComponent(last.articleSlug!)}`)}
              />
            </View>
          )}
        </AdminCard>
      )}

      <AdminCard title="Programación diaria">
        <AdminInput label="Hora diaria (HH:MM)" value={timeValue} onChangeText={setTime} autoCapitalize="none" />
        <AdminButton
          label="Guardar hora"
          disabled={!validTime || busy}
          onPress={() => {
            const [hour, minute] = timeValue.split(':').map(Number);
            void run(() => adminWrite('/news/admin/automation/schedule', 'PUT', { hour, minute }), 'Hora actualizada.', reload);
          }}
        />
      </AdminCard>

      {!!data.history?.length && (
        <AdminCard title={`Historial reciente (${data.history.length})`}>
          {data.history.slice(0, 8).map((item, index) => (
            <View key={item.id ?? index} style={styles.toggle}>
              <View style={{ flex: 1 }}>
                <AdminText strong>{item.title || 'Artículo generado'}</AdminText>
                <AdminText secondary>
                  {`${item.category || 'Editorial'} · ${adminDate(item.created_at)}`}
                </AdminText>
              </View>
              {!!item.slug && (
                <AdminButton
                  icon={Eye}
                  label="Abrir"
                  onPress={() => router.push({ pathname: '/noticias/[slug]', params: { slug: item.slug! } } as never)}
                />
              )}
            </View>
          ))}
        </AdminCard>
      )}

      {showConsole && (
        <AdminEditor title="Consola en vivo de Gemini" onClose={() => setShowConsole(false)} showCloseButton>
          <View style={styles.actions}>
            <AdminButton icon={Copy} label="Copiar consola" onPress={() => void copyConsole()} />
            <AdminButton icon={RefreshCw} label="Refrescar" onPress={reload} />
          </View>
          <ScrollView style={{ maxHeight: 360, padding: 12, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
            {logs.length === 0 ? (
              <AdminText secondary>No hay registros recientes.</AdminText>
            ) : (
              logs.map((log, index) => {
                const ts = log.time || log.timestamp;
                return (
                  <View key={log.id || index} style={{ paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
                    <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
                      {`[${log.level || 'INFO'}] ${ts ? adminDate(ts) : ''}`}
                    </Text>
                    <Text style={{ color: colors.text, fontSize: 13 }}>{log.message}</Text>
                  </View>
                );
              })
            )}
          </ScrollView>
          <AdminButton label="Cerrar" onPress={() => setShowConsole(false)} />
        </AdminEditor>
      )}
    </>
  );
}
