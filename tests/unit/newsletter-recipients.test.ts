import { describe, expect, it } from 'vitest';

import { filterRecipientsByLevel, levelReceived } from '@/lib/newsletter/recipients';

const subscribers = [
  { email: 'simple@example.com', maxLevel: null },
  { email: 'niveau1@example.com', maxLevel: 1 },
  { email: 'niveau2@example.com', maxLevel: 2 },
  { email: 'niveau3@example.com', maxLevel: 3 },
];

const emails = (level: number, available: number[]) =>
  filterRecipientsByLevel(subscribers, level, available).map((s) => s.email);

describe('levelReceived', () => {
  it.each([
    { available: [1, 2, 3], received: { simple: 1, 1: 1, 2: 2, 3: 3 } },
    { available: [2, 3], received: { simple: 2, 1: 2, 2: 2, 3: 3 } },
    { available: [1, 3], received: { simple: 1, 1: 1, 2: 1, 3: 3 } },
    { available: [1, 2], received: { simple: 1, 1: 1, 2: 2, 3: 2 } },
    { available: [3], received: { simple: 3, 1: 3, 2: 3, 3: 3 } },
    { available: [1], received: { simple: 1, 1: 1, 2: 1, 3: 1 } },
  ])('avec les niveaux $available du jour', ({ available, received }) => {
    expect(levelReceived(null, available)).toBe(received.simple);
    for (const wanted of [1, 2, 3] as const) {
      expect(levelReceived(wanted, available)).toBe(received[wanted]);
    }
  });
});

describe('filterRecipientsByLevel', () => {
  it('envoie a chacun l article de son niveau', () => {
    expect(emails(1, [1, 2, 3])).toEqual(['simple@example.com', 'niveau1@example.com']);
    expect(emails(2, [1, 2, 3])).toEqual(['niveau2@example.com']);
    expect(emails(3, [1, 2, 3])).toEqual(['niveau3@example.com']);
  });

  it('donne le niveau 2 aux abonnes de niveau 1 quand le niveau 1 manque', () => {
    expect(emails(2, [2, 3])).toEqual([
      'simple@example.com',
      'niveau1@example.com',
      'niveau2@example.com',
    ]);
  });

  it.each([[[1, 2, 3]], [[1, 2]], [[1, 3]], [[2, 3]], [[1]], [[2]], [[3]]])(
    'envoie exactement un article a chaque abonne avec les niveaux %j',
    (available) => {
      const sent = available.flatMap((level) => emails(level, available));
      expect(sent.sort()).toEqual(subscribers.map((s) => s.email).sort());
    },
  );

  it('accepte une liste vide', () => {
    expect(filterRecipientsByLevel([], 1, [1])).toEqual([]);
  });
});
