/* frontend/src/utils/newsSchema.js */
export const NEWS_BASE_URL = 'https://profitnessglass.es';

/**
 * Convierte un texto de encabezado en un identificador válido y consistente para anclas #id.
 */
export function slugifyHeading(str = '') {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

/**
 * Calcula palabras reales y minutos de lectura estimados (200 ppm) a partir del contenido Markdown.
 */
export function estimateReadingStats(content = '', declaredMinutes = null) {
  const plain = String(content || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*|`_-]/g, ' ')
    .trim();
  const wordCount = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = wordCount > 0
    ? Math.max(1, Math.round(wordCount / 200))
    : Math.max(1, Number(declaredMinutes) || 5);
  return { wordCount, readingMinutes };
}

/**
 * Extrae preguntas y respuestas reales de la sección "## Preguntas frecuentes" (H3 + párrafos).
 */
export function extractFaqPairs(markdown = '') {
  if (!markdown || typeof markdown !== 'string') return [];
  const normalized = markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const faqs = [];
  let inFaqSection = false;
  let currentQuestion = null;
  let currentAnswerLines = [];

  const flushFaq = () => {
    if (currentQuestion && currentAnswerLines.length > 0) {
      const answer = currentAnswerLines
        .join(' ')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[*_`]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (answer.length >= 20) {
        faqs.push({ question: currentQuestion, answer });
      }
    }
    currentQuestion = null;
    currentAnswerLines = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (/^##\s+/.test(trimmed)) {
      if (inFaqSection) {
        flushFaq();
        break;
      }
      const title = trimmed.replace(/^##\s*/, '').toLowerCase();
      if (title.includes('preguntas frecuentes') || title.includes('dudas habituales') || title.includes('faq')) {
        inFaqSection = true;
      }
      continue;
    }

    if (!inFaqSection) continue;

    if (/^###\s+/.test(trimmed)) {
      flushFaq();
      currentQuestion = trimmed.replace(/^###\s*/, '').replace(/[*_`]/g, '').trim();
      continue;
    }

    if (currentQuestion && trimmed && !trimmed.startsWith('---')) {
      const cleanLine = trimmed.replace(/^[-*]\s+/, '').replace(/^>\s*/, '');
      if (cleanLine) currentAnswerLines.push(cleanLine);
    }
  }
  flushFaq();
  return faqs;
}

/**
 * Construye el Schema.org FAQPage cuando el artículo contiene al menos 2 preguntas frecuentes.
 */
export function buildNewsFaqSchema(article = {}) {
  const faqs = extractFaqPairs(article.content || '');
  if (faqs.length < 2) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    'mainEntity': faqs.map((item) => ({
      '@type': 'Question',
      'name': item.question,
      'acceptedAnswer': {
        '@type': 'Answer',
        'text': item.answer,
      },
    })),
  };
}

/**
 * Determina si el autor corresponde a una firma institucional/editorial
 * en lugar de una persona física individual.
 */
export function isOrganizationAuthor(authorName = '') {
  const normalized = String(authorName || '').trim().toLowerCase();
  if (!normalized) return true;
  return (
    normalized.includes('pro fitness') ||
    normalized.includes('equipo') ||
    normalized.includes('editorial') ||
    normalized.includes('redacci') ||
    normalized.includes('nutricionista')
  );
}

/**
 * Construye el Schema.org Article idéntico para prerenderizado estático y cliente Helmet.
 */
export function buildNewsArticleSchema({
  article = {},
  canonicalUrl,
  description,
  image,
  publishedDate,
  modifiedDate,
}) {
  const authorName = String(article.author_name || 'Equipo Editorial Pro Fitness Glass').trim();
  const safeDesc = description ?? (article.seo_description || article.summary || '');
  const pubIso = publishedDate
    ? new Date(publishedDate).toISOString()
    : article.published_at || article.createdAt
      ? new Date(article.published_at || article.createdAt).toISOString()
      : new Date().toISOString();
  const modIso = modifiedDate
    ? new Date(modifiedDate).toISOString()
    : article.updatedAt
      ? new Date(article.updatedAt).toISOString()
      : pubIso;

  const { wordCount, readingMinutes } = estimateReadingStats(article.content || '', article.reading_time);
  const isOrg = isOrganizationAuthor(authorName);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    'mainEntityOfPage': {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    'headline': article.title || '',
    'description': safeDesc,
    'image': image ? [image] : [`${NEWS_BASE_URL}/og-preview.jpg`],
    'datePublished': pubIso,
    'dateModified': modIso,
    'inLanguage': 'es-ES',
    'isAccessibleForFree': true,
    'timeRequired': `PT${readingMinutes}M`,
    'author': {
      '@type': isOrg ? 'Organization' : 'Person',
      'name': authorName,
      'url': isOrg ? `${NEWS_BASE_URL}/sobre-nosotros` : NEWS_BASE_URL,
    },
    'publisher': {
      '@type': 'Organization',
      'name': 'Pro Fitness Glass',
      'url': NEWS_BASE_URL,
      'logo': {
        '@type': 'ImageObject',
        'url': `${NEWS_BASE_URL}/logo.webp`,
      },
    },
    'articleSection': article.category || 'Fitness',
    'keywords': article.tags || 'fitness, nutricion, entrenamiento',
  };

  if (wordCount > 0) {
    schema.wordCount = wordCount;
  }

  return schema;
}

/**
 * Construye el Schema.org BreadcrumbList del artículo.
 */
export function buildNewsBreadcrumbSchema({ article = {}, canonicalUrl }) {
  const category = article.category || 'Artículo';
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': [
      {
        '@type': 'ListItem',
        'position': 1,
        'name': 'Inicio',
        'item': NEWS_BASE_URL,
      },
      {
        '@type': 'ListItem',
        'position': 2,
        'name': 'Noticias',
        'item': `${NEWS_BASE_URL}/noticias`,
      },
      {
        '@type': 'ListItem',
        'position': 3,
        'name': category,
        'item': `${NEWS_BASE_URL}/noticias?category=${encodeURIComponent(category)}`,
      },
      {
        '@type': 'ListItem',
        'position': 4,
        'name': article.title || 'Artículo',
        'item': canonicalUrl,
      },
    ],
  };
}

/**
 * Construye el Schema.org CollectionPage para el índice /noticias.
 */
export function buildNewsCollectionSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    'name': 'Noticias y Artículos de Fitness, Nutrición y Entrenamiento',
    'description': 'Guías científicas, artículos y novedades sobre hipertrofia, dietética deportiva y fitness en Pro Fitness Glass.',
    'url': `${NEWS_BASE_URL}/noticias`,
    'inLanguage': 'es-ES',
    'publisher': {
      '@type': 'Organization',
      'name': 'Pro Fitness Glass',
      'logo': {
        '@type': 'ImageObject',
        'url': `${NEWS_BASE_URL}/logo.webp`,
      },
    },
  };
}
