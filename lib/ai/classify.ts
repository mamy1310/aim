import { z } from 'zod';

import {
  ARTICLE_LEVELS_SYSTEM_PROMPT,
  buildLevelsMessage,
  type LevelPromptInput,
} from '@/lib/ai/prompts/article-levels';
import { generateValidated, type Summarizer } from '@/lib/ai/summarize';
import { MAX_LEVEL } from '@/lib/levels';

const levelsSchema = z.object({
  levels: z.record(z.string(), z.number().int().min(1).max(MAX_LEVEL)),
});

export type LevelsValidation =
  | { ok: true; levels: Record<string, number> }
  | { ok: false; reason: 'invalid_json' | 'schema_invalid'; detail: string };

export function validateLevels(raw: string): LevelsValidation {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'invalid_json', detail: 'la reponse n est pas du JSON' };
  }

  const parsed = levelsSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return { ok: false, reason: 'schema_invalid', detail: parsed.error.issues[0]?.message ?? '' };
  }
  return { ok: true, levels: parsed.data.levels };
}

export type ClassifyOutcome =
  | { status: 'classified'; levels: Map<string, number> }
  | { status: 'retryable'; reason: string }
  | { status: 'disabled' }
  | { status: 'cost_limit_reached' };

// An article missing from the answer has no level, so it is not a candidate for this run.
export async function classifyLevels(
  articles: (LevelPromptInput & { id: string })[],
  attemptNumber: number,
  provider?: Summarizer,
): Promise<ClassifyOutcome> {
  const outcome = await generateValidated(
    {
      purpose: 'OTHER',
      metadata: { step: 'levels', articles: articles.length },
      attemptNumber,
      systemPrompt: ARTICLE_LEVELS_SYSTEM_PROMPT,
      userMessage: buildLevelsMessage(articles),
      temperatures: [0, 0.1],
      validate: validateLevels,
    },
    provider,
  );

  if (outcome.status === 'failed') return { status: 'retryable', reason: outcome.reason };
  if (outcome.status !== 'generated') return outcome;

  const { levels } = outcome.value;
  return {
    status: 'classified',
    levels: new Map(
      articles.flatMap(({ id }, index) => {
        const level = levels[String(index + 1)];
        return level === undefined ? [] : [[id, level] as const];
      }),
    ),
  };
}
