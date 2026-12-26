import { describe, expect, it } from 'vitest';

import { buildSystemPrompt } from '@/lib/ai/prompts/newsletter-summary';
import { findBannedPhrases, validateSummary } from '@/lib/ai/validate';

describe('buildSystemPrompt', () => {
  it('ne montre que des reponses conformes au format et au style attendus', () => {
    const examples = buildSystemPrompt().match(/^\{.*\}$/gm) ?? [];

    expect(examples).toHaveLength(2);
    for (const example of examples) {
      expect(validateSummary(example, '')).toMatchObject({ ok: true, skipReason: null });
      expect(findBannedPhrases(example)).toEqual([]);
    }
  });
});
