/* backend/services/newsSyncService.js */
import models from '../models/index.js';

const { News } = models;

const PROD_NEWS_API_BASE = (
  process.env.PROD_NEWS_SYNC_URL || 'https://profitnessglass.es/api/news'
).replace(/\/+$/, '');

let inflightSync = null;
let lastSyncAt = 0;
const MIN_SYNC_INTERVAL_MS = 2 * 60 * 1000;

/**
 * Determina si el backend se está ejecutando contra una base de datos local de desarrollo.
 * Nunca sincroniza sobre producción ni hosts remotos.
 */
export const isLocalDevelopmentDb = () => {
  if (process.env.NODE_ENV === 'production' || process.env.MYSQL_HOST) return false;
  const host = String(News.sequelize?.config?.host || process.env.DB_HOST || 'localhost').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
};

async function fetchJsonWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} en ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAllProductionListSummaries() {
  const summaries = [];
  let page = 1;
  let totalPages = 1;
  let expectedTotal = 0;

  while (page <= totalPages && page <= 30) {
    const data = await fetchJsonWithTimeout(
      `${PROD_NEWS_API_BASE}?page=${page}&limit=30&_t=${Date.now()}`,
      10000
    );
    const items = Array.isArray(data?.news) ? data.news : [];
    summaries.push(...items);
    totalPages = Math.max(1, Number(data?.totalPages || 1));
    expectedTotal = Number(data?.totalAll ?? data?.total ?? expectedTotal);
    if (items.length === 0) break;
    page++;
  }

  return { summaries, expectedTotal };
}

/**
 * Sincroniza las noticias publicadas desde producción (profitnessglass.es) hacia la BD MySQL local.
 * Actualiza artículos nuevos o modificados (título, contenido completo, SEO, portada y métricas)
 * y elimina borradores huérfanos locales si se obtuvo el catálogo completo de producción.
 */
export async function syncNewsFromProduction({ force = false, pruneStale = true } = {}) {
  if (!isLocalDevelopmentDb() || process.env.DISABLE_PROD_NEWS_SYNC === 'true') {
    return { skipped: true, reason: 'not_local_db' };
  }
  if (inflightSync) return inflightSync;
  if (!force && Date.now() - lastSyncAt < MIN_SYNC_INTERVAL_MS) {
    return { skipped: true, reason: 'recent_sync' };
  }

  inflightSync = (async () => {
    const { summaries, expectedTotal } = await fetchAllProductionListSummaries();
    if (!summaries.length) {
      return { synced: 0, updated: 0, deleted: 0, total: 0 };
    }

    const existingRows = await News.findAll({
      attributes: ['id', 'slug', 'title', 'reading_time', 'image_url', 'updatedAt'],
    });
    const localBySlug = new Map(existingRows.map((row) => [row.slug, row]));
    const prodSlugs = new Set(summaries.map((item) => item.slug).filter(Boolean));

    const toFetch = summaries.filter((item) => {
      if (!item?.slug) return false;
      const local = localBySlug.get(item.slug);
      if (!local) return true;
      if (force) return true;
      const remoteUpdated = item.updatedAt ? new Date(item.updatedAt).getTime() : 0;
      const localUpdated = local.updatedAt ? new Date(local.updatedAt).getTime() : 0;
      return (
        local.title !== item.title ||
        Number(local.reading_time || 0) !== Number(item.reading_time || 0) ||
        (local.image_url || '') !== (item.image_url || '') ||
        remoteUpdated > localUpdated + 1000
      );
    });

    let synced = 0;
    let updated = 0;
    const CONCURRENCY = 6;
    let cursor = 0;

    const workers = Array.from({ length: Math.min(CONCURRENCY, Math.max(1, toFetch.length)) }, async () => {
      while (cursor < toFetch.length) {
        const item = toFetch[cursor++];
        try {
          const detail = await fetchJsonWithTimeout(
            `${PROD_NEWS_API_BASE}/article/${encodeURIComponent(item.slug)}`,
            12000
          );
          const remote = detail?.article;
          if (!remote?.slug || !remote?.content) continue;

          const payload = {
            slug: String(remote.slug).slice(0, 191),
            title: String(remote.title || item.title || '').slice(0, 255),
            summary: remote.summary || item.summary || '',
            content: remote.content,
            image_url: remote.image_url || item.image_url || null,
            category: String(remote.category || item.category || 'Entrenamiento').slice(0, 100),
            tags: String(remote.tags || item.tags || '').slice(0, 255),
            author_name: String(remote.author_name || 'Equipo Científico Pro Fitness Glass').slice(0, 100),
            author_avatar: remote.author_avatar || null,
            reading_time: Number(remote.reading_time || item.reading_time || 4),
            views_count: Number(remote.views_count || 0),
            likes_count: Number(remote.likes_count || 0),
            is_published: remote.is_published !== false,
            published_at: remote.published_at || new Date(),
            seo_title: remote.seo_title ? String(remote.seo_title).slice(0, 255) : null,
            seo_description: remote.seo_description || null,
          };

          const existing = await News.findOne({ where: { slug: payload.slug } });
          if (existing) {
            await existing.update(payload);
            updated++;
          } else {
            await News.create(payload);
            synced++;
          }
        } catch (err) {
          console.warn(`[NewsSync] No se pudo sincronizar "${item.slug}": ${err.message}`);
        }
      }
    });

    await Promise.all(workers);

    let deleted = 0;
    if (pruneStale && expectedTotal > 0 && prodSlugs.size >= expectedTotal) {
      const staleSlugs = existingRows
        .map((r) => r.slug)
        .filter((slug) => slug && !prodSlugs.has(slug));
      if (staleSlugs.length > 0) {
        deleted = await News.destroy({ where: { slug: staleSlugs } });
      }
    }

    lastSyncAt = Date.now();
    if (synced > 0 || updated > 0 || deleted > 0) {
      try {
        const { invalidateNewsCache } = await import('../controllers/newsController.js');
        invalidateNewsCache();
      } catch {}
      console.log(
        `[NewsSync] Noticias locales sincronizadas con producción (${prodSlugs.size} total, +${synced} nuevas, ~${updated} actualizadas, -${deleted} obsoletas).`
      );
    }

    return { synced, updated, deleted, total: prodSlugs.size };
  })()
    .catch((err) => {
      console.warn(`[NewsSync] Error sincronizando noticias desde producción: ${err.message}`);
      return { skipped: true, error: err.message };
    })
    .finally(() => {
      inflightSync = null;
    });

  return inflightSync;
}
