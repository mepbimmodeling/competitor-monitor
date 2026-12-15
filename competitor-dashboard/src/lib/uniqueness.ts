import type { Article, UniquenessCheck } from "./types";

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "for", "to", "in", "of", "on", "with", "without",
  "how", "what", "is", "are", "vs", "your", "you", "it", "its", "that", "this",
  "why", "when", "from", "into", "as", "by", "guide", "complete", "best", "top",
]);

function tokenize(text: string): Set<string> {
  const matches = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return new Set(matches.filter((w) => w.length > 1 && !STOP_WORDS.has(w)));
}

/**
 * Compare a proposed blog title against every competitor article in the store
 * to ensure we do not suggest exact or near-duplicate topics.
 */
export function checkTitleUniqueness(
  candidateTitle: string,
  articles: Article[],
): UniquenessCheck {
  const candTokens = tokenize(candidateTitle);
  if (candTokens.size === 0 || articles.length === 0) {
    return { status: "unique", max_overlap_pct: 0, shared_terms: [] };
  }

  let bestScore = 0;
  let bestTerms: string[] = [];
  let bestArticle: Article | undefined;

  for (const art of articles) {
    const artTokens = tokenize(art.title);
    if (artTokens.size === 0) continue;

    const shared: string[] = [];
    for (const t of candTokens) {
      if (artTokens.has(t)) shared.push(t);
    }
    if (shared.length === 0) continue;

    const unionSize = new Set([...candTokens, ...artTokens]).size;
    const jaccard = shared.length / unionSize;
    const artCoverage = shared.length / artTokens.size;
    const score = Math.max(jaccard, artCoverage * 0.85);

    if (score > bestScore) {
      bestScore = score;
      bestTerms = shared.sort();
      bestArticle = art;
    }
  }

  const pct = Math.round(bestScore * 100);
  if (bestScore >= 0.45 && bestArticle) {
    return {
      status: "overlap_warning",
      max_overlap_pct: pct,
      shared_terms: bestTerms,
      closest_article: {
        title: bestArticle.title,
        url: bestArticle.url,
        competitor_name: bestArticle.competitor_name,
      },
    };
  }
  if (bestScore >= 0.25 && bestArticle) {
    return {
      status: "distinct_angle",
      max_overlap_pct: pct,
      shared_terms: bestTerms,
      closest_article: {
        title: bestArticle.title,
        url: bestArticle.url,
        competitor_name: bestArticle.competitor_name,
      },
    };
  }
  return {
    status: "unique",
    max_overlap_pct: pct,
    shared_terms: bestTerms,
  };
}
