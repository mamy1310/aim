export type SelectableArticle = {
  id: string;
  publishedAt: Date;
  source: { category: 'OFFICIAL' | 'RESEARCH' | 'COMMUNITY' };
};

const CATEGORY_SCORE: Record<SelectableArticle['source']['category'], number> = {
  OFFICIAL: 3,
  RESEARCH: 2,
  COMMUNITY: 1,
};

// Bounds the classification call: arXiv alone publishes hundreds of articles a day.
export const MAX_CANDIDATES_PER_CATEGORY = 15;

export function rankArticles<T extends SelectableArticle>(articles: T[]): T[] {
  return [...articles].sort((a, b) => {
    const byCategory = CATEGORY_SCORE[b.source.category] - CATEGORY_SCORE[a.source.category];
    if (byCategory !== 0) return byCategory;
    return b.publishedAt.getTime() - a.publishedAt.getTime();
  });
}

// Capped per category, so that official sources never push research out, or the reverse.
export function shortlistArticles<T extends SelectableArticle>(articles: T[]): T[] {
  const kept = { OFFICIAL: 0, RESEARCH: 0, COMMUNITY: 0 };

  return rankArticles(articles).filter(({ source }) => {
    kept[source.category] += 1;
    return kept[source.category] <= MAX_CANDIDATES_PER_CATEGORY;
  });
}
