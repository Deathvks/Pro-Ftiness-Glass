import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_COVERS_DIR = path.resolve(__dirname, '../public/images/news-covers');
const CLOUDINARY_COVER_FOLDER = 'pro-fitness/news-covers';
let cloudinaryReady = false;

function ensureCloudinaryConfigured() {
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return false;
  }
  if (!cloudinaryReady) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET
    });
    cloudinaryReady = true;
  }
  return true;
}

// Catálogo ampliado de imágenes curadas en alta resolución por categoría y temática
const CATEGORY_IMAGE_POOLS = {
  'Entrenamiento': [
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1574680096145-d05b474e2155?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1599058917212-d750089bc07e?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1549719386-74dfcbf7dbed?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1593079831268-3381b0db4a77?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1704223523449-ca3925f89dcc?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1674834727149-00812f907676?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1788003759210-ba0f61bc74ac?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1576678927484-cc907957088c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1646492169621-d8da8016354a?auto=format&fit=crop&w=1200&q=80'
  ],
  'Nutrición': [
    'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1505576399279-565b52d4ac71?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1494390248081-4e521a5940db?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1490818387583-1baba5e638af?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1693996045300-521e9d08cabc?auto=format&fit=crop&w=1200&q=80'
  ],
  'Suplementación': [
    'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1579722820308-d74e571900a9?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1577401239170-897942555fb3?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=1200&q=80'
  ],
  'Salud': [
    'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1447452001602-7090c7ab2db3?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1775199603078-e1d964929e10?auto=format&fit=crop&w=1200&q=80'
  ],
  'Novedades': [
    'https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1576243345690-4e4b79b63288?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=1200&q=80'
  ],
  'Descanso y Sueño': [
    'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1520206183501-b80df61043c2?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1519052537078-e6302a4968d4?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1455642305367-68834a1da7ab?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1758512867312-70bd41431cd6?auto=format&fit=crop&w=1200&q=80'
  ],
  'Biohacking': [
    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1775199603078-e1d964929e10?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=1200&q=80'
  ],
  'Biomecánica': [
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1574680096145-d05b474e2155?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1704223523449-ca3925f89dcc?auto=format&fit=crop&w=1200&q=80'
  ],
  'Longevidad': [
    'https://images.unsplash.com/photo-1447452001602-7090c7ab2db3?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=1200&q=80'
  ],
  'Psicología Deportiva': [
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1499209974431-9dddcece7f88?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80'
  ],
  'Cardio y Resistencia': [
    'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1486218119243-13883505764c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1502680390469-be75c86b636f?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1200&q=80'
  ]
};

const RELATED_CATEGORIES = {
  'Entrenamiento': ['Biomecánica', 'Cardio y Resistencia', 'Novedades', 'Salud'],
  'Biomecánica': ['Entrenamiento', 'Salud', 'Biohacking'],
  'Biohacking': ['Salud', 'Longevidad', 'Descanso y Sueño', 'Suplementación'],
  'Nutrición': ['Suplementación', 'Salud', 'Longevidad', 'Biohacking'],
  'Suplementación': ['Nutrición', 'Biohacking', 'Salud'],
  'Salud': ['Longevidad', 'Nutrición', 'Descanso y Sueño', 'Biohacking'],
  'Salud Digestiva': ['Nutrición', 'Salud', 'Suplementación'],
  'Descanso y Sueño': ['Salud', 'Biohacking', 'Longevidad', 'Psicología Deportiva'],
  'Longevidad': ['Salud', 'Biohacking', 'Nutrición', 'Descanso y Sueño'],
  'Psicología Deportiva': ['Descanso y Sueño', 'Entrenamiento', 'Salud'],
  'Cardio y Resistencia': ['Entrenamiento', 'Salud', 'Biomecánica'],
  'Novedades': ['Entrenamiento', 'Biohacking', 'Salud', 'Nutrición']
};

const DEFAULT_POOL = [
  'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&w=1200&q=80'
];

const SITE_URL = 'https://profitnessglass.es';
const UNSPLASH_HOST = 'images.unsplash.com';
const RETIRED_PHOTOS = new Set([
  'photo-1550572017-edd951aa8f72',
  'photo-1510519138197-06b8628cbf4f',
  'photo-1511295742362-92c96b124e52',
]);

function coverUrl(image) {
  if (typeof image !== 'string' || !image.trim()) return null;
  try {
    const url = new URL(image.trim(), SITE_URL);
    return ['http:', 'https:'].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function unsplashId(url) {
  return url?.hostname === UNSPLASH_HOST && /^\/photo-\d+-[a-f\d]+$/i.test(url.pathname)
    ? url.pathname.slice(1)
    : null;
}

function sourceHashId(sourceUrl) {
  return 'src-' + createHash('sha1').update(String(sourceUrl)).digest('hex').slice(0, 14);
}

export const editorialCoverPath = slug => '/api/news/cover/' + encodeURIComponent(slug);

export function coverIdentity(image) {
  const url = coverUrl(image);
  if (!url) return null;
  const photo = unsplashId(url);
  if (photo) return 'unsplash:' + photo;
  if (url.hostname.endsWith('.cloudinary.com') || url.hostname === 'res.cloudinary.com') {
    const coverMatch = url.pathname.match(/\/(src-[a-f\d]+)(?:\.[a-z0-9]+)?$/i);
    if (coverMatch) return 'coverhash:' + coverMatch[1].toLowerCase();
    return 'cloudinary:' + url.pathname.replace(/\/v\d+\//, '/');
  }
  const localMatch = url.pathname.match(/\/images\/news-covers\/(src-[a-f\d]+)(?:\.[a-z0-9]+)?$/i);
  if (localMatch) return 'coverhash:' + localMatch[1].toLowerCase();
  return url.host + url.pathname + url.search;
}

export function isEditorialCover(image, slug) {
  const url = coverUrl(image);
  return url?.origin === SITE_URL && (slug ? url.pathname === editorialCoverPath(slug) : url.pathname.startsWith('/api/news/cover/'));
}

export function isMissingCover(image) {
  const url = coverUrl(image);
  return !url || url.pathname === '/entrenamiento.png' || RETIRED_PHOTOS.has(unsplashId(url));
}

export function createCoverInspector(fetchImage = fetch) {
  const checks = new Map();
  return function inspect(image) {
    if (isMissingCover(image)) return Promise.resolve('broken');
    const url = coverUrl(image);
    const photo = unsplashId(url);
    if (!photo) return Promise.resolve('unchecked');

    if (!checks.has(photo)) {
      const source = new URL('/' + photo, 'https://' + UNSPLASH_HOST);
      source.search = '?auto=format&fit=crop&w=1200&q=80';
      checks.set(photo, (async () => {
        try {
          const response = await fetchImage(source, {
            headers: { Range: 'bytes=0-1023' },
            redirect: 'error',
            signal: AbortSignal.timeout(4000),
          });
          await response.body?.cancel();
          if (response.ok) return /^image\//i.test(response.headers.get('content-type') || '') ? 'ok' : 'broken';
          return [404, 410].includes(response.status) ? 'broken' : 'unchecked';
        } catch {
          return 'unchecked';
        }
      })());
    }
    return checks.get(photo);
  };
}

const getUsageCount = (used, identity) => {
  if (!used || !identity) return 0;
  if (used instanceof Map) return used.get(identity) || 0;
  return used.has(identity) ? 1 : 0;
};

const addUsageCount = (used, image) => {
  const identity = coverIdentity(image);
  if (!used || !identity) return;
  if (used instanceof Map) {
    used.set(identity, (used.get(identity) || 0) + 1);
  } else if (typeof used.add === 'function') {
    used.add(identity);
  }
};

const resolvePoolKey = (category) => {
  const topic = String(category ?? '').trim().toLowerCase();
  return Object.keys(CATEGORY_IMAGE_POOLS).find(name => name.toLowerCase() === topic) || null;
};

const getAllCuratedImages = () => Array.from(
  new Map(
    [...Object.values(CATEGORY_IMAGE_POOLS).flat(), ...DEFAULT_POOL]
      .map(image => [coverIdentity(image), image])
  ).values()
);

async function pickFirstUsable(candidates, used, inspect, allowReuse = false) {
  const deduped = Array.from(
    new Map(candidates.map(img => [coverIdentity(img), img])).values()
  );
  const pool = allowReuse
    ? (() => {
        const minCount = deduped.reduce((min, img) => Math.min(min, getUsageCount(used, coverIdentity(img))), Infinity);
        return deduped.filter(img => getUsageCount(used, coverIdentity(img)) === minCount);
      })()
    : deduped.filter(img => getUsageCount(used, coverIdentity(img)) === 0);

  while (pool.length) {
    const batch = [];
    while (batch.length < 3 && pool.length) {
      const index = Math.floor(Math.random() * pool.length);
      batch.push(pool.splice(index, 1)[0]);
    }
    const status = await Promise.all(batch.map(inspect));
    const usable = batch[status.indexOf('ok')];
    if (usable) return usable;
  }
  return null;
}

const CATEGORY_SEARCH_QUERIES = {
  'Entrenamiento': ['weightlifting gym workout', 'strength training barbell', 'athlete gym dumbbells'],
  'Nutrición': ['healthy food meal nutrition', 'fresh salad protein bowl', 'healthy fruit vegetable kitchen'],
  'Suplementación': ['protein shake fitness bottle', 'vitamins nutrition capsules', 'workout drink fitness'],
  'Salud': ['wellness healthy lifestyle fitness', 'yoga meditation wellness nature', 'healthy athlete outdoors'],
  'Salud Digestiva': ['healthy yogurt fruit gut food', 'fresh vegetables nutrition bowl', 'herbal tea healthy food'],
  'Novedades': ['fitness sport athlete stadium', 'gym training equipment modern', 'sports science runner'],
  'Descanso y Sueño': ['peaceful sleep bedroom morning', 'calm meditation rest relax', 'evening herbal tea relax'],
  'Biohacking': ['sauna cold plunge recovery', 'science laboratory microscope', 'smartwatch fitness tracker runner'],
  'Biomecánica': ['powerlifting squat barbell form', 'gymnastics athlete strength', 'kettlebell training gym'],
  'Longevidad': ['outdoor hiking fitness nature', 'running trail morning sun', 'healthy lifestyle active'],
  'Psicología Deportiva': ['athlete focus gym training', 'sprinter focus track starting blocks', 'boxer gym concentration'],
  'Cardio y Resistencia': ['running marathon track athlete', 'cycling road athlete outdoor', 'swimming pool lap athlete'],
};

const TOPIC_KEYWORD_MAP = [
  [/alcohol|cerveza|vino|copa|etanol|bebida/i, 'wine glass cocktail bar dark'],
  [/mente|psicolog|atencion|mental|enfoque|concentr|estres|ansiedad|motivaci/i, 'athlete focus gym workout'],
  [/creatina|cafeina|pre[- ]?entreno|suplement|magnesio|omega|vitamina|proteina/i, 'fitness shaker nutrition glass'],
  [/sueno|dormir|descanso|insomnio|circadian|melatonina/i, 'bedroom sleeping calm morning'],
  [/sauna|frio|hielo|termogen|biohack|glucosa/i, 'sauna spa wellness recovery'],
  [/microbiota|intestin|digesti|fibra|probiot/i, 'healthy fermented food bowl'],
  [/cardio|zona\s*2|correr|maraton|aerob|resistencia|hiit/i, 'running athlete outdoor track'],
  [/hipertrofia|fuerza|musculo|sentadilla|banca|peso\s*muerto|barra|mancuerna|entreno/i, 'weightlifting gym dumbbells workout'],
];

const EXCLUDED_STOCK_HOSTS = /(shutterstock|istockphoto|gettyimages|alamy|123rf|dreamstime|depositphotos|vecteezy)/i;
const EXCLUDED_WIKIMEDIA_NAMES = /(army|soldier|war|combat|military|infantry|troops|museum|diagram|logo|flag|icon|screenshot|chart|map|portrait_of_|bust_of_)/i;

function buildDynamicQueries({ category, title = '', tags = '' }) {
  const combined = `${title} ${tags}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const queries = [];
  for (const [pattern, query] of TOPIC_KEYWORD_MAP) {
    if (pattern.test(combined)) queries.push(query);
  }
  const poolKey = resolvePoolKey(category);
  const categoryQueries = CATEGORY_SEARCH_QUERIES[poolKey] || CATEGORY_SEARCH_QUERIES['Entrenamiento'];
  for (const q of categoryQueries) {
    if (!queries.includes(q)) queries.push(q);
  }
  return queries.slice(0, 4);
}

function isCandidateUnused(candidateUrl, used) {
  const rawIdentity = coverIdentity(candidateUrl);
  if (rawIdentity && getUsageCount(used, rawIdentity) > 0) return false;
  const hashId = 'coverhash:' + sourceHashId(candidateUrl);
  if (getUsageCount(used, hashId) > 0) return false;
  return true;
}

async function searchOpenverseCandidates(query, sourceFilter = '') {
  const params = new URLSearchParams({
    q: query,
    page_size: '20',
    license_type: 'commercial',
    aspect_ratio: 'wide',
    category: 'photograph',
  });
  if (sourceFilter) params.set('source', sourceFilter);
  try {
    const res = await fetch(`https://api.openverse.org/v1/images/?${params}`, {
      headers: { 'User-Agent': 'ProFitnessGlassBot/1.0 (https://profitnessglass.es)' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || [])
      .filter(item => item?.url && !EXCLUDED_STOCK_HOSTS.test(item.url) && (!item.width || item.width >= 800) && (!item.height || !item.width || item.width >= item.height))
      .map(item => item.url);
  } catch {
    return [];
  }
}

async function searchWikimediaCandidates(query) {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: query,
    gsrlimit: '15',
    prop: 'imageinfo',
    iiprop: 'url|mime|dimensions',
    format: 'json',
  });
  try {
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
      headers: { 'User-Agent': 'ProFitnessGlassBot/1.0 (https://profitnessglass.es)' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Object.values(data?.query?.pages || {})
      .map(page => ({ title: page.title || '', info: page.imageinfo?.[0] }))
      .filter(({ title, info }) =>
        info?.url &&
        /^image\/(jpeg|webp|png)$/i.test(info.mime || '') &&
        info.width >= 1000 &&
        info.height >= 550 &&
        info.width >= info.height * 1.1 &&
        !EXCLUDED_WIKIMEDIA_NAMES.test(title)
      )
      .map(({ info }) => info.url);
  } catch {
    return [];
  }
}

async function searchOptionalApiCandidates(query) {
  const urls = [];
  if (process.env.UNSPLASH_ACCESS_KEY) {
    try {
      const res = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&orientation=landscape&per_page=15`, {
        headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` },
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const d = await res.json();
        for (const r of d.results || []) {
          if (r.urls?.raw) {
            const u = new URL(r.urls.raw);
            urls.push(`${u.origin}${u.pathname}?auto=format&fit=crop&w=1200&q=80`);
          }
        }
      }
    } catch {}
  }
  if (process.env.PEXELS_API_KEY) {
    try {
      const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=landscape&per_page=15`, {
        headers: { Authorization: process.env.PEXELS_API_KEY },
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const d = await res.json();
        for (const p of d.photos || []) {
          if (p.src?.large2x || p.src?.landscape) urls.push(p.src.landscape || p.src.large2x);
        }
      }
    } catch {}
  }
  return urls;
}

async function persistCoverBuffer(buffer, hashId) {
  if (ensureCloudinaryConfigured()) {
    try {
      const uploaded = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: CLOUDINARY_COVER_FOLDER,
            public_id: hashId,
            resource_type: 'image',
            overwrite: true,
          },
          (error, result) => (error ? reject(error) : resolve(result))
        );
        stream.end(buffer);
      });
      if (uploaded?.secure_url) return uploaded.secure_url;
    } catch (err) {
      console.warn('[NewsCover] Error subiendo portada a Cloudinary, usando copia local:', err.message);
    }
  }
  await fs.promises.mkdir(LOCAL_COVERS_DIR, { recursive: true });
  const filename = `${hashId}.jpg`;
  await fs.promises.writeFile(path.join(LOCAL_COVERS_DIR, filename), buffer);
  return `/images/news-covers/${filename}`;
}

async function selectDynamicNewsCover({ category, title, tags, used }) {
  const queries = buildDynamicQueries({ category, title, tags });
  const seenCandidates = new Set();
  const candidates = [];

  for (const query of queries) {
    const batch = await Promise.all([
      searchOptionalApiCandidates(query),
      searchOpenverseCandidates(query, 'stocksnap'),
      searchOpenverseCandidates(query),
      searchWikimediaCandidates(query),
    ]);
    for (const candidateUrl of batch.flat()) {
      if (!candidateUrl || seenCandidates.has(candidateUrl)) continue;
      seenCandidates.add(candidateUrl);
      if (isCandidateUnused(candidateUrl, used)) {
        candidates.push(candidateUrl);
      }
    }
    if (candidates.length >= 6) break;
  }

  for (const candidateUrl of candidates) {
    // Si ya viene de API oficial de Unsplash/Pexels en HTTPS con CORP compatible, úsala directa
    const parsed = coverUrl(candidateUrl);
    if (unsplashId(parsed)) {
      return candidateUrl;
    }
    try {
      const res = await fetch(candidateUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; ProFitnessGlassBot/1.0; +https://profitnessglass.es)',
          Accept: 'image/*',
        },
        signal: AbortSignal.timeout(7000),
      });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !/^image\//i.test(ct)) continue;
      const rawBuffer = Buffer.from(await res.arrayBuffer());
      if (rawBuffer.length < 12 * 1024 || rawBuffer.length > 14 * 1024 * 1024) continue;

      const optimized = await sharp(rawBuffer)
        .rotate()
        .resize(1200, 675, { fit: 'cover', position: 'attention' })
        .jpeg({ quality: 85, mozjpeg: true })
        .toBuffer();

      const persistedUrl = await persistCoverBuffer(optimized, sourceHashId(candidateUrl));
      if (persistedUrl) return persistedUrl;
    } catch {
      continue;
    }
  }
  return null;
}

export async function selectNewsCover({ category, title, tags, slug, used, inspect = createCoverInspector() }) {
  const poolKey = resolvePoolKey(category);
  const primaryPool = poolKey ? CATEGORY_IMAGE_POOLS[poolKey] : DEFAULT_POOL;

  // 1. Fotos curadas sin usar dentro de la categoría exacta
  const fromPrimary = await pickFirstUsable(primaryPool, used, inspect, false);
  if (fromPrimary) return fromPrimary;

  // 2. Búsqueda dinámica temática sin repetición (Openverse/Wikimedia/Pexels/Unsplash -> sharp 1200x675 -> Cloudinary)
  const fromDynamic = await selectDynamicNewsCover({ category, title, tags, used });
  if (fromDynamic) return fromDynamic;

  // 3. Fotos curadas sin usar en categorías afines y luego en el resto del catálogo curado
  const relatedKeys = poolKey ? (RELATED_CATEGORIES[poolKey] || []) : [];
  const relatedPool = relatedKeys.flatMap(key => CATEGORY_IMAGE_POOLS[key] || []);
  const fromRelated = await pickFirstUsable([...relatedPool, ...DEFAULT_POOL], used, inspect, false);
  if (fromRelated) return fromRelated;

  const fromCatalog = await pickFirstUsable(getAllCuratedImages(), used, inspect, false);
  if (fromCatalog) return fromCatalog;

  // 4. Nunca reutilizar una portada ya asignada: portada editorial única por artículo
  return slug ? editorialCoverPath(slug) : null;
}

export async function getUsedNewsCoverIdentities(News, where) {
  const images = await News.findAll({ attributes: ['image_url'], where, raw: true });
  const counts = new Map();
  for (const article of images) {
    const identity = coverIdentity(article.image_url);
    if (identity && !isEditorialCover(article.image_url)) {
      counts.set(identity, (counts.get(identity) || 0) + 1);
    }
  }
  return counts;
}

export async function coverForPublication({ requested, category, title, tags, slug, used }) {
  if (isEditorialCover(requested, slug)) return editorialCoverPath(slug);
  const inspect = createCoverInspector();
  const identity = coverIdentity(requested);
  if (identity && !used?.has?.(identity) && !isEditorialCover(requested)) {
    const status = await inspect(requested);
    if (status === 'ok' || (status === 'unchecked' && !unsplashId(coverUrl(requested)))) return requested.trim();
  }
  return selectNewsCover({ category, title, tags, slug, used, inspect });
}

export async function planNewsCoverRepairs(articles, inspect = createCoverInspector()) {
  const used = new Map();
  for (const article of articles) {
    if (!isEditorialCover(article.image_url)) {
      addUsageCount(used, article.image_url);
    }
  }
  const seen = new Set();
  const repairs = [];

  // Probe in small batches to avoid opening a connection for every article at once.
  for (let offset = 0; offset < articles.length; offset += 6) {
    const batch = articles.slice(offset, offset + 6);
    const status = await Promise.all(batch.map(article => inspect(article.image_url)));
    for (const [index, article] of batch.entries()) {
      const identity = coverIdentity(article.image_url);
      const editorialFallback = isEditorialCover(article.image_url);
      const isDuplicate = Boolean(identity && seen.has(identity));

      if (identity && status[index] !== 'broken' && !editorialFallback && !isDuplicate) {
        seen.add(identity);
        continue;
      }

      const newImage = await selectNewsCover({
        category: article.category,
        title: article.title,
        tags: article.tags,
        slug: article.slug,
        used,
        inspect,
      });
      if (!newImage || newImage === article.image_url) {
        if (identity) seen.add(identity);
        continue;
      }

      addUsageCount(used, newImage);
      const nextIdentity = coverIdentity(newImage);
      if (nextIdentity) seen.add(nextIdentity);
      repairs.push({ article, newImage });
    }
  }
  return repairs;
}

let coverWrite = Promise.resolve();

export function serializeCoverWrite(work) {
  const next = coverWrite.then(work);
  coverWrite = next.catch(() => {});
  return next;
}

const escapeXml = value => String(value).replace(/[<>&"']/g, character =>
  ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character]);

function wrapCoverTitle(title) {
  const lines = [];
  let line = '';
  const words = String(title).trim().split(/\s+/).flatMap(word => word.match(/.{1,24}/gu) ?? []);
  for (const word of words) {
    if (line && line.length + word.length > 27) {
      lines.push(line);
      line = '';
    }
    line = line ? line + ' ' + word : word;
  }
  if (line) lines.push(line);
  if (lines.length > 4) return [...lines.slice(0, 3), lines[3].slice(0, 26) + '…'];
  return lines;
}

export function renderEditorialCover({ slug, title, category }) {
  const seed = createHash('sha256').update(slug).digest();
  const hue = seed[0] * 360 / 256;
  const circles = [0, 1, 2].map(index =>
    '<circle cx="' + (820 + seed[index + 1]) + '" cy="' + (150 + seed[index + 4]) +
    '" r="' + (155 + index * 105) + '" fill="none" stroke="hsl(' + hue + ', 68%, 72%)" stroke-opacity=".22" stroke-width="3"/>');
  const titleLines = wrapCoverTitle(title).map((line, index) =>
    '<tspan x="86" y="' + (265 + index * 72) + '">' + escapeXml(line) + '</tspan>');
  const artwork = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">',
    '<defs><linearGradient id="background" x2="1" y2="1"><stop stop-color="#111827"/><stop offset="1" stop-color="hsl(' + hue + ', 57%, 25%)"/></linearGradient></defs>',
    '<rect width="1200" height="675" fill="url(#background)"/>',
    ...circles,
    '<g font-family="sans-serif" font-weight="700">',
    '<text x="86" y="130" font-size="28" fill="#e2e8f0">' + escapeXml(String(category).slice(0, 45)) + '</text>',
    '<text font-size="60" fill="#ffffff">' + titleLines.join('') + '</text>',
    '<text x="86" y="600" font-size="23" fill="#e2e8f0">PRO FITNESS GLASS</text>',
    '</g></svg>',
  ].join('');
  return sharp(Buffer.from(artwork)).jpeg({ quality: 86 }).toBuffer();
}
