import { describe, expect, it } from 'vitest';

import {
  MAX_CANDIDATES_PER_CATEGORY,
  rankArticles,
  shortlistArticles,
} from '@/lib/newsletter/select';

function article(id: string, category: 'OFFICIAL' | 'RESEARCH' | 'COMMUNITY', iso: string) {
  return { id, publishedAt: new Date(iso), source: { category } };
}

describe('rankArticles', () => {
  it('accepte une liste vide', () => {
    expect(rankArticles([])).toEqual([]);
  });

  it('prefere une source officielle a une source de recherche', () => {
    const [chosen] = rankArticles([
      article('recherche', 'RESEARCH', '2026-06-03T10:00:00Z'),
      article('officiel', 'OFFICIAL', '2026-06-01T10:00:00Z'),
    ]);
    expect(chosen.id).toBe('officiel');
  });

  it('prefere une source de recherche a une source communautaire', () => {
    const [chosen] = rankArticles([
      article('communaute', 'COMMUNITY', '2026-06-03T10:00:00Z'),
      article('recherche', 'RESEARCH', '2026-06-01T10:00:00Z'),
    ]);
    expect(chosen.id).toBe('recherche');
  });

  it('departage deux sources egales par la fraicheur', () => {
    const [chosen] = rankArticles([
      article('ancien', 'OFFICIAL', '2026-06-01T10:00:00Z'),
      article('recent', 'OFFICIAL', '2026-06-03T10:00:00Z'),
    ]);
    expect(chosen.id).toBe('recent');
  });

  it('ne modifie pas la liste d origine', () => {
    const articles = [
      article('a', 'COMMUNITY', '2026-06-01T10:00:00Z'),
      article('b', 'OFFICIAL', '2026-06-02T10:00:00Z'),
    ];
    rankArticles(articles);
    expect(articles[0].id).toBe('a');
  });
});

describe('shortlistArticles', () => {
  it('plafonne chaque categorie sans en exclure une autre', () => {
    const many = (category: 'OFFICIAL' | 'RESEARCH') =>
      Array.from({ length: MAX_CANDIDATES_PER_CATEGORY + 5 }, (_, index) =>
        article(`${category}-${index}`, category, '2026-06-03T10:00:00Z'),
      );
    const kept = shortlistArticles([...many('RESEARCH'), ...many('OFFICIAL')]);

    for (const category of ['OFFICIAL', 'RESEARCH']) {
      expect(kept.filter(({ source }) => source.category === category)).toHaveLength(
        MAX_CANDIDATES_PER_CATEGORY,
      );
    }
    expect(kept[0].source.category).toBe('OFFICIAL');
  });

  it('garde les plus recents d une categorie', () => {
    const articles = Array.from({ length: MAX_CANDIDATES_PER_CATEGORY + 1 }, (_, index) =>
      article(`a${index}`, 'RESEARCH', new Date(Date.UTC(2026, 5, 1, index)).toISOString()),
    );
    expect(shortlistArticles(articles).map(({ id }) => id)).not.toContain('a0');
  });
});
