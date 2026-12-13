/* backend/services/referenceLinkerService.js */

const PUBMED_ESEARCH = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi';
const PUBMED_ESUMMARY = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi';
const CROSSREF_WORKS = 'https://api.crossref.org/works';

const OFFICIAL_ORGS = [
  { pattern: /\b(?:OMS|Organizaci[oó]n Mundial de la Salud|World Health Organization|WHO)\b/i, label: 'Ver guías de la OMS', url: 'https://www.who.int/' },
  { pattern: /\b(?:ISSN|JISSN|International Society of Sports Nutrition)\b/i, label: 'Ver publicaciones JISSN', url: 'https://jissn.biomedcentral.com/' },
  { pattern: /\b(?:ACSM|American College of Sports Medicine)\b/i, label: 'Ver guías ACSM', url: 'https://www.acsm.org/' },
  { pattern: /\b(?:NSCA|National Strength and Conditioning Association)\b/i, label: 'Ver guías NSCA', url: 'https://www.nsca.com/' },
  { pattern: /\b(?:EFSA|European Food Safety Authority)\b/i, label: 'Ver dictámenes EFSA', url: 'https://www.efsa.europa.eu/' },
  { pattern: /\b(?:AHA|American Heart Association)\b/i, label: 'Ver guías AHA', url: 'https://www.heart.org/' },
];

const STOP_WORDS = new Set([
  'about', 'after', 'among', 'analysis', 'between', 'combined', 'during', 'effect',
  'effects', 'exercise', 'exercises', 'from', 'human', 'humans', 'impact', 'into',
  'journal', 'muscle', 'performance', 'resistance', 'review', 'sport', 'sports',
  'strength', 'study', 'systematic', 'training', 'using', 'with', 'without',
  'para', 'sobre', 'entre', 'efecto', 'efectos', 'entrenamiento', 'fuerza', 'estudio',
]);

const citationCache = new Map();
let nextPubMedCallAt = 0;

const normalizeAscii = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const tokenizeWords = (str = '') =>
  normalizeAscii(str)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));

const titleOverlap = (expectedTitle, candidateTitle) => {
  const a = new Set(tokenizeWords(expectedTitle));
  const b = new Set(tokenizeWords(candidateTitle));
  if (!a.size || !b.size) return 0;
  let hits = 0;
  for (const w of a) {
    if (b.has(w)) hits++;
  }
  return hits / Math.min(a.size, b.size);
};

export const encodeMarkdownUrl = (url = '') =>
  String(url)
    .trim()
    .replace(/\s+/g, '%20')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');

async function throttlePubMed() {
  const now = Date.now();
  const waitMs = Math.max(0, nextPubMedCallAt - now);
  nextPubMedCallAt = Math.max(now, nextPubMedCallAt) + 380;
  if (waitMs > 0) {
    await new Promise((r) => setTimeout(r, waitMs));
  }
}

async function fetchJson(url, timeoutMs = 8000, headers = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ProFitnessGlass/1.0 (https://profitnessglass.es; mailto:contacto@profitnessglass.es)',
        ...headers,
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function parseReferenceCitation(rawLine = '') {
  const stripped = String(rawLine)
    .replace(/^[-*•]\s+/, '')
    .replace(/^\d+[.)]\s+/, '')
    .replace(/[*_`]/g, '')
    .trim();

  const yearMatch = stripped.match(/\b(19\d{2}|20[0-2]\d)\b/);
  const year = yearMatch ? Number(yearMatch[1]) : null;

  // Primer apellido antes de la primera coma (ej: "Shaw, G." o "Iglesias-Soler, E.")
  let author = '';
  const commaMatch = stripped.match(/^([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ'\-\s]{1,28}?),/);
  if (commaMatch) {
    const candidate = commaMatch[1].trim();
    if (candidate.split(/\s+/).length <= 2) {
      author = candidate.split(/\s+/).at(-1);
    }
  } else {
    const preYear = stripped.match(/^([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ'\-]{1,25})\s+et\s+al\b/i);
    if (preYear) author = preYear[1].trim();
  }

  // Extraer título tras "(YYYY)." o tras el año hasta el siguiente punto
  let title = '';
  if (yearMatch) {
    const afterYear = stripped.slice(yearMatch.index + yearMatch[0].length).replace(/^[).\s:,-]+/, '');
    const titleDot = afterYear.match(/^([^.?!]{12,240})[.?!]/);
    if (titleDot) {
      title = titleDot[1].trim();
    } else if (afterYear.length >= 12) {
      title = afterYear.split(',')[0].trim();
    }
  }

  return { stripped, author, year, title };
}

function isYearCompatible(expectedYear, candidateYear) {
  if (!expectedYear || !candidateYear) return true;
  return Math.abs(expectedYear - candidateYear) <= 1;
}

function authorMatchesList(expectedAuthor, names = []) {
  if (!expectedAuthor) return true;
  const target = normalizeAscii(expectedAuthor);
  return names.some((n) => normalizeAscii(n).includes(target));
}

async function lookupPubMed({ author, year, title }) {
  const terms = [];
  if (title && tokenizeWords(title).length >= 3) {
    terms.push(title.replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim());
  }
  if (author && year) {
    terms.push(`${author}[Author] AND ${year}[DP]${title ? ` AND ${tokenizeWords(title).slice(0, 4).join(' ')}` : ''}`);
  }
  if (!terms.length) return null;

  for (const term of terms) {
    await throttlePubMed();
    const searchData = await fetchJson(
      `${PUBMED_ESEARCH}?db=pubmed&retmode=json&retmax=3&term=${encodeURIComponent(term)}`
    );
    const ids = searchData?.esearchresult?.idlist;
    if (!Array.isArray(ids) || !ids.length) continue;

    await throttlePubMed();
    const summaryData = await fetchJson(
      `${PUBMED_ESUMMARY}?db=pubmed&retmode=json&id=${encodeURIComponent(ids.join(','))}`
    );
    const result = summaryData?.result;
    if (!result) continue;

    for (const id of ids) {
      const rec = result[id];
      if (!rec?.title) continue;
      const recYear = Number((rec.pubdate || '').match(/\b(19\d{2}|20[0-2]\d)\b/)?.[1] || 0);
      const recAuthors = (rec.authors || []).map((a) => a.name || '');
      if (!isYearCompatible(year, recYear)) continue;
      const hasAuthor = authorMatchesList(author, recAuthors);
      const overlap = title ? titleOverlap(title, rec.title) : 0;
      if ((hasAuthor && (!title || overlap >= 0.45)) || overlap >= 0.72) {
        return {
          label: 'Ver estudio en PubMed',
          url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
        };
      }
    }
  }
  return null;
}

async function lookupCrossref({ author, year, title, stripped }) {
  const bibQuery = title
    ? `${author || ''} ${year || ''} ${title}`.trim()
    : stripped.slice(0, 220);
  if (!bibQuery || bibQuery.length < 8) return null;

  const data = await fetchJson(
    `${CROSSREF_WORKS}?query.bibliographic=${encodeURIComponent(bibQuery)}&rows=3&select=DOI,title,author,published,issued`
  );
  const items = data?.message?.items;
  if (!Array.isArray(items) || !items.length) return null;

  for (const item of items) {
    if (!item?.DOI) continue;
    const itemTitle = Array.isArray(item.title) ? item.title[0] : (item.title || '');
    const itemYear =
      item.issued?.['date-parts']?.[0]?.[0] ||
      item.published?.['date-parts']?.[0]?.[0] ||
      0;
    const itemAuthors = (item.author || []).map((a) => `${a.family || ''} ${a.given || ''}`.trim());

    if (!isYearCompatible(year, Number(itemYear))) continue;
    const hasAuthor = authorMatchesList(author, itemAuthors);
    const overlap = title ? titleOverlap(title, itemTitle) : 0;

    if ((hasAuthor && (!title || overlap >= 0.5)) || overlap >= 0.75) {
      return {
        label: 'Ver estudio (DOI)',
        url: encodeMarkdownUrl(`https://doi.org/${item.DOI}`),
      };
    }
  }
  return null;
}

export async function resolveReferenceLink(rawLine = '') {
  const parsed = parseReferenceCitation(rawLine);
  const cacheKey = normalizeAscii(parsed.stripped);
  if (citationCache.has(cacheKey)) {
    return citationCache.get(cacheKey);
  }

  let resolved = null;
  if (parsed.title || (parsed.author && parsed.year)) {
    resolved = await lookupPubMed(parsed);
    if (!resolved) {
      resolved = await lookupCrossref(parsed);
    }
  }

  if (!resolved) {
    const orgMatch = OFFICIAL_ORGS.find((o) => o.pattern.test(parsed.stripped));
    if (orgMatch && !parsed.title) {
      resolved = { label: orgMatch.label, url: orgMatch.url };
    } else {
      const searchTerms = [parsed.author, parsed.year, parsed.title || parsed.stripped.slice(0, 120)]
        .filter(Boolean)
        .join(' ')
        .trim();
      resolved = {
        label: 'Buscar en PubMed',
        url: encodeMarkdownUrl(`${'https://pubmed.ncbi.nlm.nih.gov/?term='}${encodeURIComponent(searchTerms)}`),
      };
    }
  }

  citationCache.set(cacheKey, resolved);
  return resolved;
}

/**
 * Añade enlaces verificables (PubMed, DOI o búsqueda directa en PubMed) a las citas
 * de la sección "## Referencias y estudios citados" que todavía no tengan enlace Markdown.
 */
export async function linkReferencesInMarkdown(markdown = '') {
  if (!markdown || typeof markdown !== 'string') return markdown;

  const lines = markdown.split('\n');
  let inRefsSection = false;
  let updated = false;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (/^##\s+/.test(trimmed)) {
      inRefsSection = /^##\s+(?:referencias|estudios citados|bibliograf[ií]a|fuentes)/i.test(trimmed);
      continue;
    }
    if (!inRefsSection || !trimmed) continue;

    // Ignorar líneas que ya contienen enlace Markdown http/https
    if (/\]\(https?:\/\//i.test(trimmed)) continue;

    // Procesar elementos de lista o líneas de cita bibliográfica
    const isListItem = /^([-*•]|\d+[.)])\s+/.test(trimmed);
    const looksLikeCitation = /\(\s*(?:19\d{2}|20[0-2]\d)\s*\)/.test(trimmed) || /\b(et al\.|OMS|ACSM|ISSN|JISSN|WHO|NSCA)\b/i.test(trimmed);
    if (!isListItem && !looksLikeCitation) continue;

    const link = await resolveReferenceLink(trimmed);
    if (!link?.url) continue;

    const cleanBody = lines[i].replace(/\s+$/, '');
    const normalizedLine = isListItem ? cleanBody : `- ${cleanBody.trim()}`;
    lines[i] = `${normalizedLine} — [${link.label}](${link.url})`;
    updated = true;
  }

  return updated ? lines.join('\n') : markdown;
}
