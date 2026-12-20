/* mobile/src/utils/fuzzySearch.ts */

const STOP_WORDS = new Set([
  'de',
  'del',
  'la',
  'el',
  'los',
  'las',
  'con',
  'sin',
  'en',
  'y',
  'o',
  'al',
  'a',
  'para',
  'por',
]);

/**
 * Normaliza texto eliminando tildes, signos y espacios repetidos para búsqueda flexible.
 */
export const normalizeSearchText = (value: unknown = ''): string =>
  String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Distancia Damerau-Levenshtein acotada (admite sustituciones, inserciones,
 * borrados y transposiciones adyacentes como "pèhcuga" -> "pechuga").
 */
export const boundedEditDistance = (a: string, b: string, maxDist = 2): number => {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (la === 0) return lb <= maxDist ? lb : maxDist + 1;
  if (lb === 0) return la <= maxDist ? la : maxDist + 1;

  const dp: number[][] = Array.from({ length: la + 1 }, () => new Array<number>(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }

  return dp[la][lb];
};

const getAllowedEdits = (len: number): number => {
  if (len >= 7) return 2;
  if (len >= 4) return 1;
  return 0;
};

/**
 * Puntúa cuánto encaja `candidateText` con `rawQuery`.
 * Devuelve `0` si no hay coincidencia o un número positivo (mayor = más relevante).
 */
export const scoreSmartMatch = (candidateText: unknown, rawQuery: unknown): number => {
  const query = normalizeSearchText(rawQuery);
  if (!query) return 1;

  const text = normalizeSearchText(candidateText);
  if (!text) return 0;

  if (text === query) return 1000;
  if (text.startsWith(query)) return 900 - Math.min(80, text.length - query.length);
  if (text.includes(query)) return 760 - Math.min(80, text.indexOf(query));

  const rawTokens = query.split(' ').filter(Boolean);
  const meaningfulTokens = rawTokens.filter((tok) => !STOP_WORDS.has(tok));
  const queryTokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;
  const textTokens = text.split(' ').filter(Boolean);

  let totalScore = 0;
  for (const qTok of queryTokens) {
    let bestTokenScore = 0;
    const maxDist = getAllowedEdits(qTok.length);

    for (const tTok of textTokens) {
      if (tTok === qTok) {
        bestTokenScore = Math.max(bestTokenScore, 140);
        break;
      }
      if (tTok.startsWith(qTok)) {
        bestTokenScore = Math.max(bestTokenScore, 115);
        continue;
      }
      if (qTok.length >= 3 && tTok.includes(qTok)) {
        bestTokenScore = Math.max(bestTokenScore, 95);
        continue;
      }
      if (maxDist > 0) {
        const dist = boundedEditDistance(qTok, tTok, maxDist);
        if (dist <= maxDist) {
          bestTokenScore = Math.max(bestTokenScore, 80 - dist * 20);
          continue;
        }
        if (tTok.length > qTok.length + 1) {
          const prefixDist = boundedEditDistance(qTok, tTok.slice(0, qTok.length + 1), maxDist);
          if (prefixDist <= maxDist) {
            bestTokenScore = Math.max(bestTokenScore, 68 - prefixDist * 18);
          }
        }
      }
    }

    if (bestTokenScore === 0) {
      return 0;
    }
    totalScore += bestTokenScore;
  }

  return totalScore + Math.max(0, 20 - Math.max(0, textTokens.length - queryTokens.length) * 3);
};

/**
 * Filtra y ordena una lista por relevancia ignorando tildes, orden de palabras y pequeños errores de escritura.
 */
export const filterAndSortSmart = <T>(
  items: T[],
  query: string,
  getText: (item: T) => string
): T[] => {
  if (!Array.isArray(items) || items.length === 0) return [];
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return items;

  const scored: { item: T; score: number }[] = [];
  for (const item of items) {
    const score = scoreSmartMatch(getText(item), normalizedQuery);
    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
};
