/* backend/controllers/newsController.js */
import { sanitizeNewsContent } from '../utils/newsSanitizer.js';
import { Op } from 'sequelize';
import models from '../models/index.js';
import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import { coverForPublication, editorialCoverPath, getUsedNewsCoverIdentities, isEditorialCover, renderEditorialCover, selectNewsCover, serializeCoverWrite } from '../services/newsCoverService.js';
import { scheduleNewsPrerender, serveDynamicNewsHtml } from '../services/newsPrerenderService.js';
import { computeReadingTime, SEO_LONGFORM_RULES } from '../services/newsAutomationService.js';
import { linkReferencesInMarkdown } from '../services/referenceLinkerService.js';

import { UAParser } from 'ua-parser-js';
import jwt from 'jsonwebtoken';

const { News, NewsVisitLog, User } = models;

const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

/**
 * Obtener listado público de noticias con paginación, filtros y búsqueda
 */
// Caché en memoria en el servidor para respuestas instantáneas (<1ms)
const articleSlugCache = new Map();
const ARTICLE_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutos

const publicListCache = new Map();
const PUBLIC_LIST_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutos

export const invalidateNewsCache = () => {
  articleSlugCache.clear();
  publicListCache.clear();
};

export { serveDynamicNewsHtml };

export async function getEditorialCover(req, res, next) {
  try {
    const article = await News.findOne({
      where: { slug: req.params.slug, is_published: true },
      attributes: ['slug', 'title', 'category'],
      raw: true,
    });
    if (!article) return res.sendStatus(404);
    const image = await renderEditorialCover(article);
    res.set('Cache-Control', 'public, max-age=300');
    return res.type('jpeg').send(image);
  } catch (error) {
    return next(error);
  }
}

const escapeHtmlMeta = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export async function getNewsOpenGraphHtml(req, res, next) {
  try {
    const slug = String(req.params.slug || '').trim();
    if (!slug) return res.sendStatus(404);

    const article = await News.findOne({
      where: { slug, is_published: true },
      attributes: ['slug', 'title', 'seo_title', 'summary', 'seo_description', 'image_url', 'category', 'published_at', 'updatedAt'],
      raw: true,
    });
    if (!article) return res.sendStatus(404);

    const baseUrl = (process.env.FRONTEND_URL || 'https://profitnessglass.es').replace(/\/+$/, '');
    const pageUrl = `${baseUrl}/noticias/${encodeURIComponent(article.slug)}`;
    const fallbackCover = `${baseUrl}/api/news/cover/${encodeURIComponent(article.slug)}`;
    const rawImg = article.image_url?.trim();
    let imageUrl = fallbackCover;
    if (
      rawImg &&
      !/(?:^|\/)entrenamiento\.png(?:[?#]|$)|photo-(?:1550572017-edd951aa8f72|1510519138197-06b8628cbf4f)/i.test(rawImg)
    ) {
      if (rawImg.startsWith('http://') || rawImg.startsWith('https://')) {
        imageUrl = rawImg;
      } else {
        imageUrl = `${baseUrl}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`;
      }
    }

    const title = escapeHtmlMeta(`${article.seo_title || article.title} | Pro Fitness Glass`);
    const desc = escapeHtmlMeta(article.seo_description || article.summary || 'Guía de entrenamiento y nutrición en Pro Fitness Glass.');
    const safeUrl = escapeHtmlMeta(pageUrl);
    const safeImg = escapeHtmlMeta(imageUrl);
    const safeAlt = escapeHtmlMeta(article.title || 'Pro Fitness Glass');

    res.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    return res.type('html').send(`<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <meta name="description" content="${desc}" />
  <link rel="canonical" href="${safeUrl}" />
  <link rel="alternate" hreflang="es" href="${safeUrl}" />
  <link rel="alternate" hreflang="x-default" href="${safeUrl}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Pro Fitness Glass" />
  <meta property="og:locale" content="es_ES" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${desc}" />
  <meta property="og:url" content="${safeUrl}" />
  <meta property="og:image" content="${safeImg}" />
  <meta property="og:image:secure_url" content="${safeImg}" />
  <meta property="og:image:alt" content="${safeAlt}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${desc}" />
  <meta name="twitter:image" content="${safeImg}" />
  <meta name="twitter:image:alt" content="${safeAlt}" />
  <meta http-equiv="refresh" content="0;url=${safeUrl}" />
</head>
<body>
  <p><a href="${safeUrl}">${safeAlt}</a></p>
</body>
</html>`);
  } catch (error) {
    return next(error);
  }
}

export const getPublicNews = async (req, res) => {
  try {
    const forceSync = req.query.sync === '1' || req.query.sync === 'true';
    if (forceSync) {
      const { syncNewsFromProduction, isLocalDevelopmentDb } = await import('../services/newsSyncService.js');
      if (isLocalDevelopmentDb()) {
        await syncNewsFromProduction({ force: true });
      }
    }

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(30, Math.max(1, parseInt(req.query.limit) || 12));
    const offset = (page - 1) * limit;
    const { category, search } = req.query;

    const cacheKey = `${page}_${limit}_${category || 'all'}_${search || 'all'}`;
    if (!forceSync && publicListCache.has(cacheKey)) {
      const cached = publicListCache.get(cacheKey);
      if (Date.now() - cached.timestamp < PUBLIC_LIST_CACHE_TTL_MS) {
        res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
        return res.json(cached.payload);
      }
    }

    const where = { is_published: true };

    if (category && category !== 'Todas') {
      where.category = category;
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      where[Op.or] = [
        { title: { [Op.like]: term } },
        { summary: { [Op.like]: term } },
        { tags: { [Op.like]: term } }
      ];
    }

    // Ejecución optimizada en paralelo
    const [{ count, rows }, allPublished, popularRows] = await Promise.all([
      News.findAndCountAll({
        where,
        order: [['published_at', 'DESC']],
        limit,
        offset,
        attributes: [
          'id', 'slug', 'title', 'summary', 'seo_title', 'seo_description', 'image_url', 'category',
          'tags', 'author_name', 'author_avatar', 'reading_time',
          'views_count', 'likes_count', 'published_at', 'updatedAt'
        ]
      }),
      News.findAll({
        where: { is_published: true },
        attributes: ['category']
      }),
      News.findAll({
        where: { is_published: true },
        order: [
          ['views_count', 'DESC'],
          ['likes_count', 'DESC'],
          ['published_at', 'DESC']
        ],
        limit: 4,
        attributes: [
          'id', 'slug', 'title', 'summary', 'image_url', 'category',
          'tags', 'author_name', 'reading_time', 'views_count',
          'likes_count', 'published_at'
        ]
      })
    ]);

    const categoryCounts = allPublished.reduce((acc, curr) => {
      const cat = (curr.category || '').trim();
      if (cat) {
        acc[cat] = (acc[cat] || 0) + 1;
      }
      return acc;
    }, {});

    const DEFAULT_CATEGORIES = ['Entrenamiento', 'Nutrición', 'Suplementación', 'Salud', 'Novedades'];
    const dbCategories = Object.keys(categoryCounts);
    const extraCategories = dbCategories.filter(c => !DEFAULT_CATEGORIES.includes(c)).sort();
    const categories = ['Todas', ...DEFAULT_CATEGORIES, ...extraCategories];

    const payload = {
      news: rows,
      total: count,
      totalAll: allPublished.length,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      categories,
      categoryCounts,
      popularNews: popularRows || []
    };

    publicListCache.set(cacheKey, { payload, timestamp: Date.now() });
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return res.json(payload);
  } catch (error) {
    console.error('Error al obtener noticias:', error);
    return res.status(500).json({ error: 'Error al cargar las noticias.' });
  }
};

/**
 * Obtener una noticia completa por su slug
 */
export const getNewsBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const isAdmin = req.user?.role === 'admin';

    // 1. Respuesta instantánea desde caché si está vigente (0ms de latencia)
    if (!isAdmin && articleSlugCache.has(slug)) {
      const cached = articleSlugCache.get(slug);
      if (Date.now() - cached.timestamp < ARTICLE_CACHE_TTL_MS) {
        res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
        return res.json(cached.payload);
      }
    }

    const where = { slug };
    if (!isAdmin) {
      where.is_published = true;
    }

    const article = await News.findOne({ where });

    if (!article) {
      return res.status(404).json({ error: 'Noticia no encontrada.' });
    }

    // 2. Ejecutar consultas de artículos relacionados y siguiente/anterior en PARALELO
    const [relatedNews, nextArticle, prevArticle] = await Promise.all([
      News.findAll({
        where: {
          is_published: true,
          id: { [Op.ne]: article.id },
          category: article.category
        },
        order: [['published_at', 'DESC']],
        limit: 3,
        attributes: ['id', 'slug', 'title', 'summary', 'image_url', 'category', 'reading_time', 'views_count', 'likes_count', 'published_at']
      }),
      News.findOne({
        where: { is_published: true, id: { [Op.gt]: article.id } },
        order: [['id', 'ASC']],
        attributes: ['id', 'slug', 'title', 'category', 'image_url']
      }),
      News.findOne({
        where: { is_published: true, id: { [Op.lt]: article.id } },
        order: [['id', 'DESC']],
        attributes: ['id', 'slug', 'title', 'category', 'image_url']
      })
    ]);

    if (article?.content) {
      article.content = sanitizeNewsContent(article.content);
    }

    const payload = {
      article,
      relatedNews,
      nextArticle,
      prevArticle
    };

    if (!isAdmin) {
      articleSlugCache.set(slug, { payload, timestamp: Date.now() });
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    } else {
      res.setHeader('Cache-Control', 'private, no-store');
    }

    return res.json(payload);
  } catch (error) {
    console.error('Error al obtener noticia por slug:', error);
    return res.status(500).json({ error: 'Error al cargar la noticia.' });
  }
};

/**
 * Registrar una lectura única real en un artículo
 */
// Caché en memoria para geolocalización de IPs (evita saturar ip-api y responde en 0ms)
const ipGeoCache = new Map();

const BOT_UA_REGEX = /(meta-webindexer|facebookexternalhit|googlebot|bingbot|duckduckbot|yandexbot|baiduspider|slurp|crawler|spider|headlesschrome|lighthouse|ahrefsbot|semrushbot|mj12bot|dotbot|bytespider|gptbot|claudebot|perplexitybot)/i;

const isMigratedDomainHost = (host = '') => {
  const lower = String(host || '').toLowerCase();
  return (
    lower.includes('pro-fitness-glass.zeabur.app') ||
    lower.includes('pro-fitness-glass.app') ||
    lower.includes('profitnessglass.com')
  );
};

/**
 * Motor de Rastreo y Sniffing de Visitas para Noticias
 * Captura: IP, país, ciudad, referrer (página previa), navegador, SO, resolución, dispositivo y usuario.
 */
export const recordNewsTelemetry = async (req, customData = {}) => {
  try {
    // 0. Ignorar crawlers/bots conocidos (salvo pings de prueba del admin)
    const incomingUA = req.headers['user-agent'] || customData.user_agent || '';
    if (!customData.is_test && incomingUA && BOT_UA_REGEX.test(incomingUA)) {
      return { success: true, skippedBot: true };
    }

    // 1. IP del visitante (robusta con Cloudflare / proxies)
    let ip =
      req.headers['cf-connecting-ip'] ||
      req.headers['x-real-ip'] ||
      (req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0].trim() : req.socket?.remoteAddress) ||
      '';

    if (ip.startsWith('::ffff:')) {
      ip = ip.replace('::ffff:', '');
    }

    // 2. Extraer usuario autenticado si existe token (sin bloquear si es anónimo)
    let userId = null;
    try {
      const authHeader = req.headers['authorization'];
      const token = req.cookies?.token || (authHeader && authHeader.split(' ')[1]);
      if (token && process.env.JWT_SECRET) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded?.userId || decoded?.id) userId = decoded.userId || decoded.id;
      }
    } catch {}

    // 3. User-Agent y Sniffing de Dispositivo
    const userAgent = req.headers['user-agent'] || customData.user_agent || '';
    const parser = new UAParser(userAgent);
    const parsedUA = parser.getResult();

    const browserName = parsedUA.browser.name || 'Desconocido';
    const browserVersion = parsedUA.browser.version ? parsedUA.browser.version.split('.')[0] : '';
    const browser = browserVersion ? `${browserName} ${browserVersion}` : browserName;

    const osName = parsedUA.os.name || 'Desconocido';
    const osVersion = parsedUA.os.version || '';
    const os = osVersion ? `${osName} ${osVersion}` : osName;

    let deviceType = customData.device_type || parsedUA.device.type || 'desktop';
    if (!['mobile', 'tablet', 'desktop'].includes(deviceType)) {
      deviceType = 'desktop';
    }

    // 4. Referrer (Página previa / De dónde vienen)
    // Si el cliente envió `referrer` explícitamente (incluso vacío ""), NO hacer fallback
    // a `req.headers['referer']`, porque en un fetch() esa cabecera es la propia página actual
    // y convierte todas las visitas directas en falsas visitas internas.
    const hasClientReferrer = Object.prototype.hasOwnProperty.call(customData, 'referrer');
    const rawReferrer = hasClientReferrer
      ? (customData.referrer || '')
      : (req.headers['referer'] || req.headers['referrer'] || '');
    let referrerHost = 'Directo / Marcadores';
    let referrerType = 'direct';

    if (rawReferrer) {
      try {
        const parsedUrl = new URL(rawReferrer);
        const hostname = parsedUrl.hostname.toLowerCase();
        referrerHost = hostname.replace(/^www\./, '');

        if (hostname.includes('google.')) {
          referrerType = 'search';
          referrerHost = 'Google';
        } else if (hostname.includes('bing.')) {
          referrerType = 'search';
          referrerHost = 'Bing';
        } else if (hostname.includes('duckduckgo.')) {
          referrerType = 'search';
          referrerHost = 'DuckDuckGo';
        } else if (hostname.includes('yahoo.')) {
          referrerType = 'search';
          referrerHost = 'Yahoo';
        } else if (hostname.includes('chatgpt.') || hostname.includes('openai.')) {
          referrerType = 'external';
          referrerHost = 'ChatGPT';
        } else if (hostname.includes('instagram.')) {
          referrerType = 'social';
          referrerHost = 'Instagram';
        } else if (hostname.includes('facebook.') || hostname.includes('fb.com')) {
          referrerType = 'social';
          referrerHost = 'Facebook';
        } else if (hostname.includes('twitter.') || hostname.includes('t.co') || hostname.includes('x.com')) {
          referrerType = 'social';
          referrerHost = 'X / Twitter';
        } else if (hostname.includes('tiktok.')) {
          referrerType = 'social';
          referrerHost = 'TikTok';
        } else if (hostname.includes('reddit.')) {
          referrerType = 'social';
          referrerHost = 'Reddit';
        } else if (hostname.includes('whatsapp.')) {
          referrerType = 'messaging';
          referrerHost = 'WhatsApp';
        } else if (hostname.includes('t.me') || hostname.includes('telegram.')) {
          referrerType = 'messaging';
          referrerHost = 'Telegram';
        } else if (hostname.includes('localhost') && parsedUrl.protocol === 'https:') {
          referrerType = 'internal';
          referrerHost = 'App Android';
        } else if (
          hostname.includes('localhost') ||
          hostname.includes('profitnessglass') ||
          isMigratedDomainHost(hostname) ||
          hostname === req.hostname
        ) {
          referrerType = 'internal';
          referrerHost = isMigratedDomainHost(hostname)
            ? 'Dominio anterior (migrado)'
            : (customData.previous_route || 'Navegación Interna');
        } else {
          referrerType = 'external';
        }
      } catch {
        referrerHost = rawReferrer.substring(0, 50);
        referrerType = 'external';
      }
    } else if (customData.previous_route && customData.previous_route !== '/') {
      referrerType = 'internal';
      referrerHost = customData.previous_route;
    }

    // Si hay UTM explícito (ej. utm_source=chatgpt.com) y no hubo referrer externo real, priorizarlo
    if (customData.utm_source && (referrerType === 'direct' || referrerType === 'internal')) {
      const utm = String(customData.utm_source).toLowerCase().trim();
      if (utm.includes('chatgpt') || utm.includes('openai')) {
        referrerType = 'external';
        referrerHost = 'ChatGPT';
      } else if (utm.includes('google')) {
        referrerType = 'search';
        referrerHost = 'Google';
      } else if (utm.includes('instagram')) {
        referrerType = 'social';
        referrerHost = 'Instagram';
      } else if (utm.includes('youtube')) {
        referrerType = 'social';
        referrerHost = 'YouTube';
      } else if (utm.includes('tiktok')) {
        referrerType = 'social';
        referrerHost = 'TikTok';
      } else if (utm.includes('whatsapp')) {
        referrerType = 'messaging';
        referrerHost = 'WhatsApp';
      } else if (utm.includes('telegram')) {
        referrerType = 'messaging';
        referrerHost = 'Telegram';
      } else {
        referrerType = 'external';
        referrerHost = String(customData.utm_source).substring(0, 80);
      }
    }

    // 5. Geolocalización (País y Ciudad)
    let country = req.headers['cf-ipcountry'] || null;
    let city = null;

    if (!country || country === 'XX') {
      if (ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.') || ip === '') {
        country = 'ES';
        city = 'Local / Pruebas';
      } else if (ipGeoCache.has(ip)) {
        const cachedGeo = ipGeoCache.get(ip);
        country = cachedGeo.country;
        city = cachedGeo.city;
      } else {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 1500);
          const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,countryCode,city`, {
            signal: controller.signal
          });
          clearTimeout(timeout);
          if (res.ok) {
            const data = await res.json();
            if (data.status === 'success') {
              country = data.countryCode || 'ES';
              city = data.city || null;
              ipGeoCache.set(ip, { country, city });
            }
          }
        } catch {}
      }
    }
    if (!country) country = 'ES';

    // 6. Vinculación con Noticia o Herramienta Pública (calculadoras / ejercicios)
    const slug = customData.slug || customData.article_slug || req.params?.slug || null;
    let newsId = null;
    let articleTitle = customData.article_title || null;

    if (slug) {
      const article = await News.findOne({
        where: { slug }
      });
      if (article) {
        newsId = article.id;
        articleTitle = article.title;
        if (!customData.is_test) {
          await article.increment('views_count', { by: 1 });
          await article.reload();
          const cached = articleSlugCache.get(slug);
          if (cached && cached.payload?.article) {
            cached.payload.article.views_count = article.views_count;
          }
        }
      }
    }

    // 7. Crear el registro en news_visit_logs
    const visitorId = customData.visitor_id || `vis_${Math.random().toString(36).substring(2, 12)}`;
    let pagePath = customData.page_path || (slug ? (slug.startsWith('/') ? slug : `/noticias/${slug}`) : '/noticias');

    // Asignar título descriptivo por defecto si es una herramienta y no viene informado
    if (!articleTitle) {
      if (pagePath.includes('calculadora-1rm') || slug === 'calculadora-1rm') {
        articleTitle = 'Calculadora de 1RM y Porcentajes';
      } else if (pagePath.includes('calculadora-calorias-macros') || slug === 'calculadora-calorias-macros') {
        articleTitle = 'Calculadora de Calorías y Macronutrientes';
      } else if (pagePath.includes('ejercicios') || slug === 'ejercicios') {
        articleTitle = 'Enciclopedia de Ejercicios y Rutinas';
      }
    }

    let log = null;
    if (NewsVisitLog) {
      log = await NewsVisitLog.create({
        news_id: newsId,
        article_slug: slug,
        article_title: articleTitle,
        page_path: pagePath,
        visitor_id: visitorId,
        user_id: userId,
        session_id: customData.session_id || null,
        referrer: rawReferrer ? rawReferrer.substring(0, 500) : null,
        referrer_host: referrerHost.substring(0, 150),
        referrer_type: referrerType,
        ip_address: ip ? ip.substring(0, 64) : null,
        country: country ? country.substring(0, 10) : 'ES',
        city: city ? city.substring(0, 100) : null,
        device_type: deviceType,
        browser: browser ? browser.substring(0, 80) : null,
        os: os ? os.substring(0, 80) : null,
        screen_resolution: customData.screen_resolution ? String(customData.screen_resolution).substring(0, 30) : null,
        language: customData.language ? String(customData.language).substring(0, 20) : (req.headers['accept-language']?.split(',')[0]?.substring(0, 20) || 'es-ES'),
        utm_source: customData.utm_source ? String(customData.utm_source).substring(0, 100) : null,
        utm_medium: customData.utm_medium ? String(customData.utm_medium).substring(0, 100) : null,
        utm_campaign: customData.utm_campaign ? String(customData.utm_campaign).substring(0, 100) : null,
        duration_seconds: parseInt(customData.duration_seconds, 10) || 0,
        is_test: !!customData.is_test,
        user_agent: userAgent
      });
    }

    return {
      success: true,
      log,
      views_count: newsId ? (await News.findByPk(newsId))?.views_count : undefined
    };
  } catch (err) {
    console.error('Error en recordNewsTelemetry:', err);
    return { success: false, error: err.message };
  }
};

/**
 * Endpoint para registrar lectura y sniffing en un artículo
 */
export const trackNewsView = async (req, res) => {
  try {
    const { slug } = req.params;
    const result = await recordNewsTelemetry(req, { slug, ...(req.body || {}) });

    return res.json({
      success: true,
      views_count: result.views_count
    });
  } catch (error) {
    console.error('Error al registrar lectura de noticia:', error);
    return res.status(500).json({ error: 'Error al registrar lectura.' });
  }
};

/**
 * Endpoint genérico de telemetría / tracking (p. ej. catálogo de noticias o vista general)
 */
export const trackVisitor = async (req, res) => {
  try {
    const result = await recordNewsTelemetry(req, req.body || {});
    return res.json({
      success: result.success,
      logId: result.log?.id
    });
  } catch (err) {
    return res.status(500).json({ error: 'Error al registrar telemetría.' });
  }
};

/**
 * Registrar o retirar valoración "Me ha servido" / Like en un artículo
 */
export const toggleLikeNews = async (req, res) => {
  try {
    const { slug } = req.params;
    const { action = 'like' } = req.body; // 'like' | 'unlike'

    const article = await News.findOne({
      where: { slug, is_published: true }
    });

    if (!article) {
      return res.status(404).json({ error: 'Artículo no encontrado.' });
    }

    if (action === 'unlike') {
      if (article.likes_count > 0) {
        await article.decrement('likes_count', { by: 1 });
      }
    } else {
      await article.increment('likes_count', { by: 1 });
    }

    await article.reload();
    articleSlugCache.delete(slug);

    return res.json({
      success: true,
      likes_count: article.likes_count,
      views_count: article.views_count
    });
  } catch (error) {
    console.error('Error al actualizar valoración del artículo:', error);
    return res.status(500).json({ error: 'Error al actualizar valoración del artículo.' });
  }
};

/**
 * Generar un artículo completo con IA (Gemini) para el administrador
 */
export const generateAINews = async (req, res) => {
  try {
    const { topic, category = 'Entrenamiento' } = req.body;

    if (!topic || !topic.trim()) {
      return res.status(400).json({ error: 'Debes proporcionar un tema o título base para generar el artículo.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'GEMINI_API_KEY no configurada en el servidor.' });
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const targetModel = 'gemini-3.6-flash';
    const fallbackModel = 'gemini-3.5-flash-lite';

    const getAiModel = (m) => genAI.getGenerativeModel({
      model: m,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            title: { type: SchemaType.STRING },
            slug: { type: SchemaType.STRING },
            summary: { type: SchemaType.STRING },
            category: { type: SchemaType.STRING },
            tags: { type: SchemaType.STRING },
            reading_time: { type: SchemaType.INTEGER },
            content: { type: SchemaType.STRING },
            seo_title: { type: SchemaType.STRING },
            seo_description: { type: SchemaType.STRING }
          },
          required: ['title', 'slug', 'summary', 'category', 'content']
        }
      }
    });

    const prompt = `Eres un redactor experto en entrenamiento, hipertrofia y nutrición deportiva de Pro Fitness Glass.
Tu máxima prioridad es resolver la intención de búsqueda real del lector con un artículo de fondo honesto, práctico y bien fundamentado científicamente para posicionar en Google.

Genera un artículo completo optimizado para SEO y E-E-A-T sobre el siguiente tema: "${topic}".
Categoría sugerida: ${category}.

${SEO_LONGFORM_RULES}`;

    let result;
    try {
      const model = getAiModel(targetModel);
      result = await model.generateContent(prompt);
    } catch (modelErr) {
      console.warn(`[News Controller] ${targetModel} ocupado o no disponible (${modelErr.message}). Fallback a ${fallbackModel}...`);
      const fallback = getAiModel(fallbackModel);
      result = await fallback.generateContent(prompt);
    }

    const responseText = result.response.text();
    let parsed;
    try {
      parsed = JSON.parse(responseText);
    if (parsed.content) {
      parsed.content = await linkReferencesInMarkdown(sanitizeNewsContent(parsed.content));
      parsed.reading_time = computeReadingTime(parsed.content, parsed.reading_time);
    }
    } catch (parseError) {
      console.error('Error parsing AI response JSON:', responseText);
      return res.status(500).json({ error: 'La IA no devolvió un JSON válido. Inténtalo de nuevo.' });
    }

    // Asegurar slug válido
    parsed.slug = slugify(parsed.slug || parsed.title);

    const used = await getUsedNewsCoverIdentities(News);
    parsed.image_url = await selectNewsCover({ category: parsed.category, title: parsed.title, tags: parsed.tags, slug: parsed.slug, used });

    return res.json({ article: parsed });
  } catch (error) {
    console.error('Error al generar noticia con IA:', error);
    return res.status(500).json({ error: error.message || 'Error al generar el artículo con IA.' });
  }
};

/**
 * Corregir, pulir y adaptar un artículo con IA según las normas editoriales y SEO de Pro Fitness Glass
 */
export const polishNewsContent = async (req, res) => {
  try {
    const { content, title = '', category = 'Entrenamiento', summary = '' } = req.body || {};

    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Debes proporcionar el contenido del artículo para poder corregirlo.' });
    }

    // 1. Sanitización base inmediata (desescapar \n, auto-vincular herramientas, corregir etiquetas)
    let sanitizedBase = sanitizeNewsContent(content);

    // 2. Si no hay clave de Gemini configurada, devolvemos la versión sanitizada directamente
    if (!process.env.GEMINI_API_KEY) {
      return res.json({
        success: true,
        article: {
          title: title || 'Artículo Optimizado',
          summary: summary,
          content: sanitizedBase,
          reading_time: Math.max(1, Math.ceil(sanitizedBase.split(/\s+/).length / 180))
        },
        notice: 'Contenido corregido con el motor editorial local (sin conexión Gemini).'
      });
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const targetModel = 'gemini-3.6-flash';
    const fallbackModel = 'gemini-3.5-flash-lite';

    const getAiModel = (m) => genAI.getGenerativeModel({
      model: m,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            title: { type: SchemaType.STRING },
            summary: { type: SchemaType.STRING },
            content: { type: SchemaType.STRING },
            tags: { type: SchemaType.STRING },
            reading_time: { type: SchemaType.INTEGER }
          },
          required: ['title', 'summary', 'content']
        }
      }
    });

    const prompt = `Eres el editor jefe y especialista en SEO deportivo y E-E-A-T de Pro Fitness Glass.
Tu objetivo es REVISAR, AMPLIAR Y PERFECCIONAR el siguiente borrador de artículo para que cumpla con nuestro estándar de artículos de fondo posicionables en Google (intención de búsqueda real, fuentes científicas citadas, FAQ y tono humano cercano).

DATOS DEL BORRADOR ACTUAL:
- TÍTULO ACTUAL: "${title || '(Sin título)'}"
- CATEGORÍA: "${category}"
- RESUMEN ACTUAL: "${summary || '(Sin resumen)'}"
- CONTENIDO A MEJORAR:
"""
${sanitizedBase}
"""

REGLA DE FORMATO:
- Prohibido devolver secuencias de escape literales como "\\n". Usa saltos de línea reales de Markdown.

${SEO_LONGFORM_RULES}`;

    let result;
    try {
      const model = getAiModel(targetModel);
      result = await model.generateContent(prompt);
    } catch (modelErr) {
      console.warn(`[News Controller - Polish] ${targetModel} ocupado (${modelErr.message}). Fallback a ${fallbackModel}...`);
      const fallback = getAiModel(fallbackModel);
      result = await fallback.generateContent(prompt);
    }

    const responseText = result.response.text();
    let parsed;
    try {
      parsed = JSON.parse(responseText);
    } catch (parseErr) {
      console.error('Error parseando JSON de Gemini en polishNewsContent:', responseText);
      return res.json({
        success: true,
        article: {
          title: title,
          summary: summary,
          content: sanitizedBase,
          reading_time: Math.max(1, Math.ceil(sanitizedBase.split(/\s+/).length / 180))
        },
        notice: 'Formato y saltos de línea corregidos con sanitizador.'
      });
    }

    if (parsed.content) {
      parsed.content = await linkReferencesInMarkdown(sanitizeNewsContent(parsed.content));
      parsed.reading_time = computeReadingTime(parsed.content, parsed.reading_time);
    }

    return res.json({
      success: true,
      article: parsed
    });
  } catch (error) {
    console.error('Error en polishNewsContent:', error);
    try {
      const fallbackClean = sanitizeNewsContent(req.body?.content || '');
      return res.json({
        success: true,
        article: {
          title: req.body?.title || '',
          summary: req.body?.summary || '',
          content: fallbackClean,
          reading_time: Math.max(1, Math.ceil(fallbackClean.split(/\s+/).length / 180))
        },
        notice: 'Formato corregido localmente por sanitizador editorial.'
      });
    } catch {
      return res.status(500).json({ error: error.message || 'Error al pulir el artículo con IA.' });
    }
  }
};

/**
 * Crear noticia (Admin)
 */
export const createNews = async (req, res) => {
  try {
    const {
      title,
      slug: userSlug,
      summary,
      content,
      image_url,
      category,
      tags,
      reading_time,
      is_published,
      author_name,
      seo_title,
      seo_description
    } = req.body;

    if (!title || !content || !summary) {
      return res.status(400).json({ error: 'Título, resumen y contenido son obligatorios.' });
    }

    const sanitizedContent = sanitizeNewsContent(content);
    const calculatedReadingTime = reading_time || Math.max(2, Math.ceil(sanitizedContent.split(/\s+/).length / 200));

    const newArticle = await serializeCoverWrite(async () => {
      const baseSlug = slugify(userSlug || title) || `articulo-${Date.now()}`;
      let finalSlug = baseSlug;
      let counter = 1;
      while (await News.findOne({ where: { slug: finalSlug } })) {
        finalSlug = `${baseSlug}-${counter++}`;
      }
      const used = await getUsedNewsCoverIdentities(News);
      const cover = await coverForPublication({ requested: image_url, category, title, tags, slug: finalSlug, used });
      return News.create({
        title,
        slug: finalSlug,
        summary,
        content: sanitizedContent,
        image_url: cover,
        category: category || 'Entrenamiento',
        tags: tags || '',
        reading_time: calculatedReadingTime,
        is_published: is_published !== false,
        published_at: new Date(),
        author_name: author_name || req.user?.username || 'Equipo Pro Fitness Glass',
        author_avatar: req.user?.profile_image_url || null,
        seo_title: seo_title || title,
        seo_description: seo_description || summary
      });
    });
    invalidateNewsCache();
    scheduleNewsPrerender('createNews');

    // Notificar a motores de búsqueda (IndexNow / Bing / Yandex)
    if (newArticle.is_published) {
      import('../services/newsAutomationService.js')
        .then(({ newsAutomationService }) => {
          newsAutomationService.notifySearchEngines(newArticle.slug);
        })
        .catch(() => {});
    }

    return res.status(201).json({ message: 'Noticia creada con éxito.', article: newArticle });
  } catch (error) {
    console.error('Error al crear noticia:', error);
    return res.status(500).json({ error: 'Error al crear la noticia.' });
  }
};

/**
 * Actualizar noticia (Admin)
 */
export const updateNews = async (req, res) => {
  try {
    const { id } = req.params;
    const article = await News.findByPk(id);

    if (!article) {
      return res.status(404).json({ error: 'Noticia no encontrada.' });
    }

    const {
      title,
      slug: newSlug,
      summary,
      content,
      image_url,
      category,
      tags,
      reading_time,
      is_published,
      author_name,
      seo_title,
      seo_description
    } = req.body;

    const sanitizedContent = content !== undefined ? sanitizeNewsContent(content) : undefined;
    const computedReadingTime =
      reading_time !== undefined && reading_time !== null && reading_time !== ''
        ? reading_time
        : sanitizedContent !== undefined
          ? computeReadingTime(sanitizedContent, article.reading_time)
          : article.reading_time;
    await serializeCoverWrite(async () => {
      await article.reload();
      const baseSlug = (newSlug && slugify(newSlug)) || article.slug;
      let finalSlug = baseSlug;
      let counter = 1;
      while (finalSlug !== article.slug && await News.findOne({ where: { slug: finalSlug } })) {
        finalSlug = `${baseSlug}-${counter++}`;
      }
      let cover = article.image_url;
      if (isEditorialCover(image_url ?? cover, article.slug)) {
        cover = editorialCoverPath(finalSlug);
      } else if (image_url != null && image_url !== cover) {
        const used = await getUsedNewsCoverIdentities(News, { id: { [Op.ne]: id } });
        cover = await coverForPublication({ requested: image_url, category: category ?? article.category, title: title ?? article.title, tags: tags ?? article.tags, slug: finalSlug, used });
      }
      await article.update({
        title: title ?? article.title,
        slug: finalSlug,
        summary: summary ?? article.summary,
        content: sanitizedContent !== undefined ? sanitizedContent : article.content,
        image_url: cover,
        category: category ?? article.category,
        tags: tags ?? article.tags,
        reading_time: computedReadingTime,
        is_published: is_published !== undefined ? is_published : article.is_published,
        author_name: author_name ?? article.author_name,
        seo_title: seo_title ?? article.seo_title,
        seo_description: seo_description ?? article.seo_description
      });
    });
    invalidateNewsCache();
    scheduleNewsPrerender('updateNews');

    return res.json({ message: 'Noticia actualizada con éxito.', article });
  } catch (error) {
    console.error('Error al actualizar noticia:', error);
    return res.status(500).json({ error: 'Error al actualizar la noticia.' });
  }
};

/**
 * Eliminar noticia (Admin)
 */
export const deleteNews = async (req, res) => {
  try {
    const { id } = req.params;
    const article = await News.findByPk(id);

    if (!article) {
      return res.status(404).json({ error: 'Noticia no encontrada.' });
    }

    invalidateNewsCache();
    await article.destroy();
    scheduleNewsPrerender('deleteNews');
    return res.json({ message: 'Noticia eliminada correctamente.' });
  } catch (error) {
    console.error('Error al eliminar noticia:', error);
    return res.status(500).json({ error: 'Error al eliminar la noticia.' });
  }
};

/**
 * Obtener todos los slugs publicados para Sitemap XML
 */
export const getSitemapNews = async () => {
  try {
    return await News.findAll({
      where: { is_published: true },
      attributes: ['slug', 'updatedAt', 'published_at'],
      order: [['published_at', 'DESC']]
    });
  } catch (error) {
    console.error('Error en sitemap news:', error);
    return [];
  }
};

/**
 * Semillero inicial de artículos científicos de alta calidad si la tabla está vacía
 */
/**
 * Obtener artículos para el Feed RSS 2.0 dinámico
 */
export const getRSSNews = async () => {
  try {
    return await News.findAll({
      where: { is_published: true },
      attributes: ['title', 'slug', 'summary', 'category', 'image_url', 'published_at', 'updatedAt'],
      order: [['published_at', 'DESC']],
      limit: 50
    });
  } catch (error) {
    console.error('Error en RSS news:', error);
    return [];
  }
};

export const seedInitialNewsIfEmpty = async () => {
  try {
    const count = await News.count();
    if (count > 0) return;

    console.log('🌱 Inicializando artículos científicos de lanzamiento en noticias...');

    const initialArticles = [
      {
        title: 'Creatina Monohidrato: Guía Científica Definitiva de Dosis, Beneficios y Mitos',
        slug: 'guia-cientifica-creatina-monohidrato-dosis-beneficios-mitos',
        category: 'Suplementación',
        reading_time: 5,
        summary: 'Descubre qué dice la ciencia sobre la creatina: dosis óptima diaria, si es necesaria la fase de carga, cuándo tomarla y el desmentido de los mitos más comunes.',
        image_url: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&w=1200&q=80',
        tags: 'creatina, suplementacion, masa muscular, fuerza, ciencia',
        author_name: 'Equipo Científico Pro Fitness',
        seo_title: 'Creatina Monohidrato: Dosis, Beneficios y Mitos | Pro Fitness Glass',
        seo_description: 'Guía científica completa sobre la creatina monohidrato: cómo tomarla, dosis recomendada, mitos sobre el daño renal y retención de agua.',
        content: `## El suplemento con mayor evidencia del mundo

La **creatina monohidrato** es el suplemento ergogénico con mayor respaldo científico en la historia de la nutrición deportiva. Avalada por la *International Society of Sports Nutrition (ISSN)*, su eficacia y perfil de seguridad han sido demostrados en cientos de ensayos clínicos.

### ¿Cómo funciona la creatina en tu cuerpo?
El cuerpo almacena la creatina en forma de **fosfocreatina** en el tejido muscular esquelético. Durante esfuerzos de alta intensidad (como una serie pesada de sentadilla o un sprint), la fosfocreatina dona un grupo fosfato al ADP para regenerar rápidamente **ATP** (la molécula energética universal). 

Tener los depósitos de fosfocreatina saturados te permite:
- Realizar **1 a 2 repeticiones extra** con cargas máximas.
- Recuperarte más rápido entre series de alta demanda.
- Estimular una mayor síntesis proteica gracias a una mayor hidratación intracelular.

---

### ¿Fase de carga: sí o no?
Existen dos protocolos validados por la evidencia:

1. **Protocolo constante (Recomendado):** Consumir entre **3 g y 5 g al día** (o 0.07 g por kg de peso corporal) todos los días de forma continuada. Los depósitos se saturan por completo en 3-4 semanas sin molestias gastrointestinales.
2. **Protocolo con carga rápida:** Consumir 20 g al día divididos en 4 tomas durante 5-7 días, seguido de 3-5 g diarios de mantenimiento. Satura los depósitos en solo una semana, pero puede provocar pesadez estomacal en personas sensibles.

> [!TIP]
> La creatina funciona por **acumulación**, no por efecto agudo. Lo más importante no es el momento exacto en que la tomes, sino tomarla **todos los días**, incluso los días de descanso.

---

### Mitos desmentidos por la ciencia

* **¿Daña los riñones?:** En personas con función renal sana, decenas de estudios a largo plazo (hasta 5 años de consumo ininterrumpido) han demostrado una seguridad absoluta. El ligero aumento de creatinina en sangre es un subproducto normal e inocuo de la degradación muscular de la creatina, no un indicador de daño.
* **¿Causa caída del cabello?:** Este mito nació de un único estudio de 2009 en jugadores de rugby donde aumentó la DHT pero dentro de rangos normales. Ningún otro estudio posterior ha logrado replicar este efecto ni ha demostrado alopecia inducida por creatina.
* **¿Retiene líquidos bajo la piel?:** Falso. La creatina retiene agua **intracelular** (dentro del miocito), lo que da a los músculos un aspecto más lleno, tenso y anabólico, nunca "blando".

---

### Puntos clave para llevarte
1. La **creatina monohidrato** (sello Creapure o monohidrato estándar 200 mesh) es la forma más económica y efectiva.
2. Toma **3 a 5 gramos diarios** a cualquier hora con agua o tu batido post-entreno.
3. No es necesario realizar descansos cíclicos.`
      },
      {
        title: 'Sobrecarga Progresiva: El Único Principio que Realmente Construye Músculo',
        slug: 'sobrecarga-progresiva-principio-hipertrofia-muscular',
        category: 'Entrenamiento',
        reading_time: 6,
        summary: 'Aprende a programar la sobrecarga progresiva más allá de simplemente subir kilos a la barra. Estrategias prácticas de series, técnica, densidad y RIR.',
        image_url: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80',
        tags: 'sobrecarga progresiva, hipertrofia, entrenamiento, fuerza, rir',
        author_name: 'Coach Pro Fitness',
        seo_title: 'Sobrecarga Progresiva: Cómo Ganar Masa Muscular Real',
        seo_description: 'Domina el principio de la sobrecarga progresiva en el gimnasio: cómo aplicar peso, repeticiones y tempo para estimular el crecimiento muscular.',
        content: `## La regla de oro del estímulo muscular

Si tu entrenamiento no desafía a tus fibras musculares con una tensión mecánica creciente a lo largo del tiempo, tu cuerpo no tendrá ningún motivo biológico para invertir energía en sintetizar nuevo tejido muscular.

La **sobrecarga progresiva** no significa batir un récord personal en cada sesión; significa imponer un estrés gradualmente mayor a medida que tu cuerpo se adapta.

---

### Las 5 formas reales de progresar

Muchos atletas se estancan porque creen que sobrecargar es únicamente poner más discos a la barra. En realidad, existen 5 variables clave:

1. **Aumento de carga externa:** Mover 80 kg a 8 repeticiones hoy cuando el mes pasado movías 75 kg a las mismas 8 repeticiones con idéntica técnica.
2. **Aumento de repeticiones con la misma carga:** Si haces press de banca con 70 kg por 8 reps, alcanzar 10 o 12 reps con el mismo peso representa un aumento directo del volumen de trabajo.
3. **Mejora en la calidad técnica y control:** Realizar la fase excéntrica en 3 segundos con pausa controlada en el punto de estiramiento máximo genera mucha mayor tensión mecánica que realizar repeticiones con rebote.
4. **Mayor rango de movimiento (ROM):** Bajar 2 centímetros más en sentadilla profunda con el mismo peso incrementa el trabajo mecánico realizado.
5. **Densidad del entrenamiento:** Completar el mismo volumen de series efectivas reduciendo los descansos de 3 minutos a 2 minutos manteniendo las cargas.

---

### El papel del RIR (Repeticiones en Reserva)

Para que una serie cuente como estímulo hipertrófico efectivo, debe acercarse al fallo muscular real:
* **RIR 1-3:** La zona óptima de estímulo/fatiga para la mayoría de series efectivas.
* **RIR 0 (Fallo muscular):** Excelente para la última serie de ejercicios en máquina o aislamiento, pero debe dosificarse en ejercicios multiarticulares pesados para no disparar la fatiga del sistema nervioso central.

> [!IMPORTANT]
> Registrar rigurosamente cada serie, carga y repeticiones en tu aplicación es el 50% del éxito. Sin datos históricos, estás adivinando en lugar de progresar.`
      },
      {
        title: 'Déficit Calórico Inteligente: Cómo Perder Grasa sin Perder Músculo',
        slug: 'deficit-calorico-inteligente-perder-grasa-preservar-musculo',
        category: 'Nutrición',
        reading_time: 5,
        summary: 'Estrategia paso a paso para definir tu físico: cálculo del déficit óptimo, cantidad de proteína necesaria y cómo evitar que tu metabolismo se ralentice.',
        image_url: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80',
        tags: 'deficit calorico, perdida de grasa, definicion, macros, proteina',
        author_name: 'Nutricionista Deportivo Pro Fitness',
        seo_title: 'Déficit Calórico: Perder Grasa y Mantener Músculo | Guía',
        seo_description: 'Aprende a estructurar un déficit calórico moderado para perder grasa manteniendo tu fuerza y masa muscular. Consejos de macros y timing.',
        content: `## Perder grasa no tiene por qué significar pasar hambre

El único requisito termodinámico ineludible para oxidar grasa corporal es mantener un **balance energético negativo** (ingerir menos calorías de las que tu organismo gasta). Sin embargo, un déficit mal planteado puede destruir tu masa muscular, tu energía en el gimnasio y tu perfil hormonal.

---

### El cálculo del déficit perfecto: Ni muy lento, ni muy agresivo

* **Déficit moderado óptimo:** Un recorte de entre el **15% y el 20%** sobre tus calorías de mantenimiento diario (habitualmente entre 300 y 500 kcal).
* **Ritmo seguro de pérdida de peso:** Entre el **0.5% y el 1% de tu peso corporal por semana**. Si pesas 80 kg, perder entre 400 g y 800 g semanales garantiza que el 85-90% de lo perdido sea tejido adiposo y no masa magra.

---

### Los 3 pilares para blindar tu músculo en definición

1. **Proteína elevada (1.8 a 2.4 g/kg):** Cuando la disponibilidad energética es baja, el cuerpo recurre a la gluconeogénesis con mayor facilidad. Una ingesta alta de aminoácidos protege tu masa muscular y maximiza la saciedad.
2. **Mantener la intensidad del entrenamiento:** No cometas el error de cambiar a "series de 20 repeticiones con poco peso para definir". Las series pesadas de 6 a 12 repeticiones son la señal principal que le dice al cuerpo: *"Necesito este músculo para sobrevivir, no lo consumas"*.
3. **NEAT y pasos diarios:** Caminar entre 8.000 y 12.000 pasos al día permite quemar calorías adicionales sin generar fatiga que interfiera con tus sesiones de fuerza en el gimnasio.`
      }
    ];

    await News.bulkCreate(initialArticles);
    console.log('✅ Artículos iniciales de noticias sembrados con éxito.');
  } catch (error) {
    console.warn('Advertencia al sembrar noticias iniciales:', error.message);
  }
};

/**
 * Endpoints para Administrador: Listado completo y fresco sin límite de 30 ni caché HTTP
 */
export const getAdminNewsList = async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const { rows, count } = await News.findAndCountAll({
      order: [['published_at', 'DESC'], ['id', 'DESC']],
      limit: 200,
      attributes: [
        'id', 'slug', 'title', 'summary', 'image_url', 'category',
        'tags', 'author_name', 'author_avatar', 'reading_time',
        'views_count', 'likes_count', 'is_published', 'published_at', 'createdAt', 'updatedAt'
      ]
    });

    return res.json({
      news: rows,
      total: count
    });
  } catch (error) {
    console.error('Error al obtener lista de noticias admin:', error);
    return res.status(500).json({ error: 'Error al consultar noticias' });
  }
};

/**
 * Endpoints para Automatización de Noticias con Gemini
 */
export const getAutomationStatus = async (req, res) => {
  try {
    const { newsAutomationService } = await import('../services/newsAutomationService.js');
    await newsAutomationService.ensureHydrated();
    return res.json(newsAutomationService.getStatus());
  } catch (error) {
    console.error('Error al obtener estado de automatización:', error);
    return res.status(500).json({ error: 'Error al consultar la automatización.' });
  }
};

export const triggerAutomationNow = async (req, res) => {
  try {
    const { newsAutomationService } = await import('../services/newsAutomationService.js');
    const { topic } = req.body || {};

    // Iniciar en segundo plano para devolver respuesta instantánea y emitir progreso vía WebSockets
    newsAutomationService.executeDailyNewsGeneration({ isManual: true, forcedTopic: topic }).catch((err) => {
      console.error('[NewsAutomation] Error en disparo manual:', err);
    });

    return res.json({
      message: 'Generación con Gemini iniciada con éxito.',
      status: 'generating'
    });
  } catch (error) {
    console.error('Error al disparar automatización:', error);
    return res.status(500).json({ error: 'Error al iniciar la generación.' });
  }
};

export const updateAutomationConfig = async (req, res) => {
  try {
    const { newsAutomationService } = await import('../services/newsAutomationService.js');
    const { hour, minute = 0 } = req.body ?? {};
    const hourValue = Number(hour);
    const minuteValue = Number(minute);
    if (hour == null || hour === '' || !Number.isInteger(hourValue) || hourValue < 0 || hourValue > 23 ||
        !Number.isInteger(minuteValue) || minuteValue < 0 || minuteValue > 59) {
      return res.status(400).json({ error: 'Debes proporcionar una hora entre 0 y 23 y minutos entre 0 y 59.' });
    }
    const updated = newsAutomationService.updateSchedule(hourValue, minuteValue);
    return res.json({
      message: 'Horario de automatización actualizado.',
      data: updated
    });
  } catch (error) {
    console.error('Error al actualizar horario de automatización:', error);
    return res.status(500).json({ error: 'Error al configurar el horario.' });
  }
};


export const optimizeExistingArticles = async (req, res) => {
  try {
    const { newsAutomationService } = await import('../services/newsAutomationService.js');
    const { articleId = null, forceAll = false } = req.body || {};

    newsAutomationService.optimizeExistingArticlesWithAI({ articleId, forceAll }).catch((err) => {
      console.error('[NewsAutomation] Error en optimizeExistingArticlesWithAI:', err);
    });

    return res.json({
      message: 'Adaptación de noticias existentes iniciada con éxito en segundo plano.',
      status: 'generating'
    });
  } catch (error) {
    console.error('Error al iniciar adaptación de noticias existentes:', error);
    return res.status(500).json({ error: 'Error al iniciar la adaptación de noticias.' });
  }
};

export const fixDuplicateCovers = async (req, res) => {
  try {
    const { newsAutomationService } = await import('../services/newsAutomationService.js');
    const result = await newsAutomationService.ensureUniqueCovers();
    return res.json(result);
  } catch (error) {
    console.error('Error al desduplicar portadas:', error);
    return res.status(500).json({ error: 'Error al corregir portadas duplicadas.' });
  }
};

/**
 * Analítica & Sniffing del Panel Administrador de Noticias
 */
export const getNewsAnalytics = async (req, res) => {
  try {
    const {
      period = 'all',
      mode = 'all',
      page: pageParam = '1',
      pageSize: pageSizeParam = '10',
      sort = 'newest',
      search = ''
    } = req.query;

    const pageSizeOptions = [10, 20, 50];
    const requestedPage = Math.max(1, parseInt(pageParam, 10) || 1);
    const pageSizeValue = parseInt(pageSizeParam, 10) || 10;
    const pageSize = pageSizeOptions.includes(pageSizeValue) ? pageSizeValue : 10;
    const safeSearch = String(search).trim().slice(0, 100);
    const searchPattern = `%${safeSearch}%`;

    const sortOrders = {
      newest: [['created_at', 'DESC'], ['id', 'DESC']],
      oldest: [['created_at', 'ASC'], ['id', 'ASC']],
      article: [['article_title', 'ASC'], ['created_at', 'DESC']],
      source: [['referrer_host', 'ASC'], ['created_at', 'DESC']],
      visitor: [['visitor_id', 'ASC'], ['created_at', 'DESC']],
    };
    const order = sortOrders[sort] || sortOrders.newest;

    let timeWhere = {};
    const now = new Date();
    const HOUR_MS = 60 * 60 * 1000;
    const DAY_MS = 24 * HOUR_MS;
    if (period === '24h') {
      timeWhere.created_at = { [Op.gte]: new Date(now.getTime() - DAY_MS) };
    } else if (period === 'today') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      timeWhere.created_at = { [Op.gte]: startOfDay };
    } else if (period === '3d') {
      timeWhere.created_at = { [Op.gte]: new Date(now.getTime() - 3 * DAY_MS) };
    } else if (period === '7d') {
      timeWhere.created_at = { [Op.gte]: new Date(now.getTime() - 7 * DAY_MS) };
    } else if (period === '14d') {
      timeWhere.created_at = { [Op.gte]: new Date(now.getTime() - 14 * DAY_MS) };
    } else if (period === '30d') {
      timeWhere.created_at = { [Op.gte]: new Date(now.getTime() - 30 * DAY_MS) };
    }

    const TOOL_SLUGS = ['calculadora-1rm', 'calculadora-calorias-macros', 'ejercicios'];
    const BOT_SQL_PATTERNS = [
      '%meta-webindexer%',
      '%facebookexternalhit%',
      '%googlebot%',
      '%bingbot%',
      '%duckduckbot%',
      '%yandexbot%',
      '%baiduspider%',
      '%crawler%',
      '%spider%',
      '%headlesschrome%',
      '%lighthouse%'
    ];
    const botOrClause = {
      [Op.or]: BOT_SQL_PATTERNS.map((pattern) => ({ user_agent: { [Op.like]: pattern } }))
    };
    const notBotClause = {
      [Op.or]: [
        { user_agent: null },
        {
          [Op.and]: BOT_SQL_PATTERNS.map((pattern) => ({ user_agent: { [Op.notLike]: pattern } }))
        }
      ]
    };

    let modeWhere = {};
    if (mode === 'real') {
      modeWhere.is_test = false;
    } else if (mode === 'humans') {
      modeWhere = {
        is_test: false,
        ...notBotClause
      };
    } else if (mode === 'test') {
      modeWhere.is_test = true;
    } else if (mode === 'articles') {
      modeWhere[Op.and] = [
        { article_slug: { [Op.ne]: null } },
        { article_slug: { [Op.notIn]: TOOL_SLUGS } },
        { page_path: { [Op.notLike]: '%calculadora%' } },
        { page_path: { [Op.notLike]: '%ejercicio%' } }
      ];
    } else if (mode === 'catalog') {
      modeWhere[Op.and] = [
        { article_slug: null },
        { page_path: { [Op.like]: '%noticias%' } }
      ];
    } else if (mode === 'calculators' || mode === 'calculadora') {
      modeWhere[Op.or] = [
        { page_path: { [Op.like]: '%calculadora%' } },
        { article_slug: ['calculadora-1rm', 'calculadora-calorias-macros'] }
      ];
    } else if (mode === 'calculadora-1rm') {
      modeWhere[Op.or] = [
        { page_path: { [Op.like]: '%calculadora-1rm%' } },
        { article_slug: 'calculadora-1rm' }
      ];
    } else if (mode === 'calculadora-macros' || mode === 'calculadora-calorias-macros') {
      modeWhere[Op.or] = [
        { page_path: { [Op.like]: '%calculadora-calorias-macros%' } },
        { article_slug: 'calculadora-calorias-macros' }
      ];
    } else if (mode === 'exercises' || mode === 'ejercicios') {
      modeWhere[Op.or] = [
        { page_path: { [Op.like]: '%ejercicio%' } },
        { article_slug: 'ejercicios' }
      ];
    } else if (mode === 'tools') {
      modeWhere[Op.or] = [
        { page_path: { [Op.like]: '%calculadora%' } },
        { page_path: { [Op.like]: '%ejercicio%' } },
        { article_slug: TOOL_SLUGS }
      ];
    }

    const where = { ...timeWhere, ...modeWhere };
    const visitWhere = safeSearch
      ? {
          [Op.and]: [
            where,
            {
              [Op.or]: [
                ...['article_title', 'article_slug', 'page_path', 'visitor_id', 'ip_address', 'city', 'country', 'referrer_host', 'browser', 'os'].map(field => ({
                  [field]: { [Op.like]: searchPattern }
                })),
                { '$user.name$': { [Op.like]: searchPattern } },
                { '$user.username$': { [Op.like]: searchPattern } },
                { '$user.email$': { [Op.like]: searchPattern } },
              ]
            }
          ]
        }
      : where;
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [
      totalVisits,
      uniqueVisitorsResult,
      todayVisits,
      realVisits,
      testVisits,
      botVisits,
      calc1rmVisits,
      calcMacrosVisits,
      exercisesVisits,
      registeredVisits,
      catalogVisits,
      articlesVisits,
      visitResult,
      deviceCounts,
      channelCounts,
      countryCounts,
      referrerCounts,
      articleCounts
    ] = await Promise.all([
      NewsVisitLog.count({ where }),
      NewsVisitLog.count({
        where,
        distinct: true,
        col: 'visitor_id'
      }),
      NewsVisitLog.count({
        where: {
          created_at: { [Op.gte]: startOfToday },
          ...modeWhere
        }
      }),
      NewsVisitLog.count({ where: { is_test: false, ...timeWhere } }),
      NewsVisitLog.count({ where: { is_test: true, ...timeWhere } }),
      NewsVisitLog.count({
        where: {
          [Op.and]: [where, botOrClause]
        }
      }),
      NewsVisitLog.count({
        where: {
          ...timeWhere,
          ...(mode === 'real' ? { is_test: false } : mode === 'test' ? { is_test: true } : mode === 'humans' ? { is_test: false, ...notBotClause } : {}),
          [Op.or]: [
            { page_path: { [Op.like]: '%calculadora-1rm%' } },
            { article_slug: 'calculadora-1rm' }
          ]
        }
      }),
      NewsVisitLog.count({
        where: {
          ...timeWhere,
          ...(mode === 'real' ? { is_test: false } : mode === 'test' ? { is_test: true } : mode === 'humans' ? { is_test: false, ...notBotClause } : {}),
          [Op.or]: [
            { page_path: { [Op.like]: '%calculadora-calorias-macros%' } },
            { article_slug: 'calculadora-calorias-macros' }
          ]
        }
      }),
      NewsVisitLog.count({
        where: {
          ...timeWhere,
          ...(mode === 'real' ? { is_test: false } : mode === 'test' ? { is_test: true } : mode === 'humans' ? { is_test: false, ...notBotClause } : {}),
          [Op.or]: [
            { page_path: { [Op.like]: '%ejercicio%' } },
            { article_slug: 'ejercicios' }
          ]
        }
      }),
      NewsVisitLog.count({
        where: {
          ...where,
          user_id: { [Op.ne]: null }
        }
      }),
      NewsVisitLog.count({
        where: {
          ...where,
          [Op.and]: [
            { article_slug: null },
            { page_path: { [Op.like]: '%noticias%' } }
          ]
        }
      }),
      NewsVisitLog.count({
        where: {
          ...where,
          [Op.and]: [
            { article_slug: { [Op.ne]: null } },
            { article_slug: { [Op.notIn]: TOOL_SLUGS } },
            { page_path: { [Op.notLike]: '%calculadora%' } },
            { page_path: { [Op.notLike]: '%ejercicio%' } }
          ]
        }
      }),
      NewsVisitLog.findAndCountAll({
        where: visitWhere,
        order,
        limit: pageSize,
        offset: (requestedPage - 1) * pageSize,
        distinct: true,
        col: 'id',
        subQuery: false,
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['id', 'name', 'username', 'email', 'profile_image_url']
          }
        ]
      }),
      NewsVisitLog.findAll({
        where,
        attributes: [
          'device_type',
          [models.sequelize.fn('COUNT', models.sequelize.col('id')), 'count']
        ],
        group: ['device_type']
      }),
      NewsVisitLog.findAll({
        where,
        attributes: [
          'referrer_type',
          'referrer_host',
          [models.sequelize.fn('COUNT', models.sequelize.col('id')), 'count']
        ],
        group: ['referrer_type', 'referrer_host'],
        order: [[models.sequelize.literal('count'), 'DESC']]
      }),
      NewsVisitLog.findAll({
        where,
        attributes: [
          'country',
          [models.sequelize.fn('COUNT', models.sequelize.col('id')), 'count']
        ],
        group: ['country'],
        order: [[models.sequelize.literal('count'), 'DESC']],
        limit: 8
      }),
      NewsVisitLog.findAll({
        where,
        attributes: [
          'referrer_host',
          'referrer_type',
          [models.sequelize.fn('COUNT', models.sequelize.col('id')), 'count']
        ],
        group: ['referrer_host', 'referrer_type'],
        order: [[models.sequelize.literal('count'), 'DESC']],
        limit: 10
      }),
      NewsVisitLog.findAll({
        where: {
          ...where,
          [Op.or]: [
            { article_slug: { [Op.ne]: null } },
            { page_path: { [Op.ne]: null } }
          ]
        },
        attributes: [
          'article_slug',
          'article_title',
          'page_path',
          [models.sequelize.fn('COUNT', models.sequelize.col('id')), 'count']
        ],
        group: ['article_slug', 'article_title', 'page_path'],
        order: [[models.sequelize.literal('count'), 'DESC']],
        limit: 12
      })
    ]);

    const visitTotal = Number(visitResult.count) || 0;
    const totalPages = Math.ceil(visitTotal / pageSize);

    const devices = { mobile: 0, desktop: 0, tablet: 0 };
    deviceCounts.forEach(d => {
      const type = d.getDataValue('device_type') || 'desktop';
      const c = parseInt(d.getDataValue('count'), 10) || 0;
      if (devices[type] !== undefined) {
        devices[type] = c;
      } else {
        devices.desktop += c;
      }
    });

    // Reclasificar filas históricas del dominio anterior (Zeabur) como 'internal'
    const channelTotals = new Map();
    channelCounts.forEach(ch => {
      const host = ch.getDataValue('referrer_host') || '';
      const rawType = ch.getDataValue('referrer_type') || 'direct';
      const effectiveType = isMigratedDomainHost(host) ? 'internal' : rawType;
      const c = parseInt(ch.getDataValue('count'), 10) || 0;
      channelTotals.set(effectiveType, (channelTotals.get(effectiveType) || 0) + c);
    });
    const channels = Array.from(channelTotals.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count);

    const countries = countryCounts.map(ct => ({
      country: ct.getDataValue('country') || 'XX',
      count: parseInt(ct.getDataValue('count'), 10) || 0
    }));

    const safeRegistered = Number(registeredVisits) || 0;
    const safeAnonymous = Math.max(0, (Number(totalVisits) || 0) - safeRegistered);

    const matchesToolMode = (target) => {
      if (['all', 'real', 'humans', 'test', 'tools'].includes(mode)) return true;
      if (mode === 'calculators' || mode === 'calculadora') {
        return target === 'calculadora-1rm' || target === 'calculadora-macros';
      }
      if (mode === 'calculadora-macros' || mode === 'calculadora-calorias-macros') {
        return target === 'calculadora-macros';
      }
      return mode === target;
    };

    const contentCalc1rm = matchesToolMode('calculadora-1rm') ? (Number(calc1rmVisits) || 0) : 0;
    const contentCalcMacros = matchesToolMode('calculadora-macros') ? (Number(calcMacrosVisits) || 0) : 0;
    const contentExercises = matchesToolMode('exercises') ? (Number(exercisesVisits) || 0) : 0;
    const contentArticles = Number(articlesVisits) || 0;
    const contentCatalog = Number(catalogVisits) || 0;
    const contentSum = contentArticles + contentCatalog + contentCalc1rm + contentCalcMacros + contentExercises;
    const contentOther = Math.max(0, (Number(totalVisits) || 0) - contentSum);

    return res.json({
      success: true,
      stats: {
        totalVisits,
        uniqueVisitors: uniqueVisitorsResult,
        todayVisits,
        realVisits,
        testVisits,
        botVisits: Number(botVisits) || 0,
        pageStats: {
          calculadora1rm: calc1rmVisits,
          calculadoraMacros: calcMacrosVisits,
          ejercicios: exercisesVisits
        },
        devices,
        channels,
        countries,
        audience: {
          registered: safeRegistered,
          anonymous: safeAnonymous
        },
        contentTypes: [
          { key: 'articles', count: contentArticles },
          { key: 'catalog', count: contentCatalog },
          { key: 'calculadora-1rm', count: contentCalc1rm },
          { key: 'calculadora-macros', count: contentCalcMacros },
          { key: 'exercises', count: contentExercises },
          { key: 'other', count: contentOther }
        ].filter(item => item.count > 0),
        topReferrers: referrerCounts.map(r => {
          const host = r.getDataValue('referrer_host');
          const rawType = r.getDataValue('referrer_type');
          return {
            host,
            type: isMigratedDomainHost(host) ? 'internal' : rawType,
            count: parseInt(r.getDataValue('count'), 10) || 0
          };
        }),
        topArticles: articleCounts.map(a => ({
          slug: a.getDataValue('article_slug'),
          path: a.getDataValue('page_path'),
          title: a.getDataValue('article_title') || a.getDataValue('page_path') || a.getDataValue('article_slug'),
          count: parseInt(a.getDataValue('count'), 10) || 0
        }))
      },
      visits: visitResult.rows,
      pagination: {
        page: requestedPage,
        pageSize,
        total: visitTotal,
        totalPages,
        sort
      }
    });
  } catch (err) {
    console.error('Error al obtener analítica de noticias:', err);
    return res.status(500).json({ error: 'Error al consultar métricas del tracker.' });
  }
};

/**
 * Generar ping de diagnóstico en vivo para probar el tracker
 */
export const sendTestVisitPing = async (req, res) => {
  try {
    let { slug: articleSlug = null, page_path = null, article_title = null } = req.body || {};

    if (page_path) {
      if (page_path.includes('calculadora-1rm')) {
        articleSlug = articleSlug || 'calculadora-1rm';
        article_title = article_title || 'Calculadora de 1RM y Fuerza';
      } else if (page_path.includes('calculadora-calorias-macros')) {
        articleSlug = articleSlug || 'calculadora-calorias-macros';
        article_title = article_title || 'Calculadora de Calorías y Macros';
      } else if (page_path.includes('ejercicios')) {
        articleSlug = articleSlug || 'ejercicios';
        article_title = article_title || 'Enciclopedia de Ejercicios y Rutinas';
      }
    } else if (articleSlug) {
      if (articleSlug === 'calculadora-1rm') {
        page_path = '/calculadora-1rm';
        article_title = article_title || 'Calculadora de 1RM y Fuerza';
      } else if (articleSlug === 'calculadora-calorias-macros') {
        page_path = '/calculadora-calorias-macros';
        article_title = article_title || 'Calculadora de Calorías y Macros';
      } else if (articleSlug === 'ejercicios') {
        page_path = '/ejercicios';
        article_title = article_title || 'Enciclopedia de Ejercicios y Rutinas';
      } else {
        const article = await News.findOne({ where: { slug: articleSlug } });
        if (article) {
          article_title = article.title;
          page_path = `/noticias/${articleSlug}`;
        }
      }
    } else {
      const anyArticle = await News.findOne({
        where: { is_published: true },
        order: [['published_at', 'DESC']]
      });
      if (anyArticle) {
        articleSlug = anyArticle.slug;
        article_title = anyArticle.title;
        page_path = `/noticias/${articleSlug}`;
      } else {
        page_path = '/noticias';
      }
    }

    const finalPath = page_path || (articleSlug ? `/noticias/${articleSlug}` : '/noticias');

    const result = await recordNewsTelemetry(req, {
      slug: articleSlug,
      article_title: article_title,
      page_path: finalPath,
      referrer: req.headers['referer'] || 'https://www.google.com/search?q=pro+fitness+glass',
      is_test: true,
      visitor_id: `test_vis_${Math.random().toString(36).substring(2, 9)}`,
      screen_resolution: '1920x1080',
      device_type: 'desktop'
    });

    return res.json({
      success: true,
      message: 'Ping de prueba registrado correctamente.',
      log: result.log
    });
  } catch (err) {
    console.error('Error en sendTestVisitPing:', err);
    return res.status(500).json({ error: 'Error al generar ping de prueba.' });
  }
};

/**
 * Limpiar todas las visitas de prueba de diagnóstico
 */
export const clearTestVisits = async (req, res) => {
  try {
    const deleted = await NewsVisitLog.destroy({
      where: { is_test: true }
    });
    return res.json({
      success: true,
      deletedCount: deleted,
      message: `Se han eliminado ${deleted} visitas de prueba.`
    });
  } catch (err) {
    console.error('Error en clearTestVisits:', err);
    return res.status(500).json({ error: 'Error al limpiar visitas de prueba.' });
  }
};
