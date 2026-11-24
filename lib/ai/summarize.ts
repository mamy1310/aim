import { APIError } from 'openai';

import { prisma } from '@/lib/db';
import { estimateCost } from '@/lib/ai/cost';
import { DeepSeekProvider, type GenerationResult } from '@/lib/ai/provider';
import {
  buildSystemPrompt,
  buildUserMessage,
  type SummaryPromptInput,
} from '@/lib/ai/prompts/newsletter-summary';
import { validateSummary, type SummaryPayload } from '@/lib/ai/validate';
import { sendCostLimitEmail } from '@/lib/email/admin-emails';
import { env } from '@/lib/env';
import { MAX_LEVEL } from '@/lib/levels';

export type SummarizeOutcome =
  | { status: 'summarized'; payload: SummaryPayload; model: string }
  | { status: 'skipped'; reason: string }
  | { status: 'failed'; reason: string }
  | { status: 'retryable'; reason: string }
  | { status: 'disabled' }
  | { status: 'cost_limit_reached' };

export type Summarizer = Pick<DeepSeekProvider, 'generateStructured'>;

export async function dailyCostUsd(now = new Date()): Promise<number> {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const aggregate = await prisma.aIGenerationLog.aggregate({
    _sum: { costUsd: true },
    where: { createdAt: { gte: since } },
  });

  return Number(aggregate._sum.costUsd ?? 0);
}

async function logAttempt(
  metadata: { articleId: string; httpStatus?: number },
  attemptNumber: number,
  generation: Omit<GenerationResult, 'content'>,
  errorMessage?: string,
) {
  await prisma.aIGenerationLog.create({
    data: {
      purpose: 'NEWSLETTER_SUMMARY',
      model: generation.model,
      attemptNumber,
      inputTokens: generation.inputTokens,
      outputTokens: generation.outputTokens,
      cachedInputTokens: generation.cachedInputTokens,
      costUsd: estimateCost(
        generation.inputTokens,
        generation.outputTokens,
        generation.cachedInputTokens,
        generation.model,
      ),
      success: errorMessage === undefined,
      errorMessage,
      metadata,
    },
  });
}

export async function summarizeArticle(
  article: SummaryPromptInput & { id: string },
  attemptNumber: number,
  provider?: Summarizer,
): Promise<SummarizeOutcome> {
  if (!env.aiSummarizationEnabled) return { status: 'disabled' };

  const spentUsd = await dailyCostUsd();
  if (spentUsd >= env.aiDailyCostLimitUsd) {
    await sendCostLimitEmail(spentUsd, env.aiDailyCostLimitUsd);
    return { status: 'cost_limit_reached' };
  }

  // Built after the kill switch: the provider requires an API key.
  const summarizer = provider ?? new DeepSeekProvider();
  const systemPrompt = buildSystemPrompt(MAX_LEVEL);
  const userMessage = buildUserMessage(article);

  const temperatures = [0.3, 0.1];
  let lastFailure = '';

  for (const [index, temperature] of temperatures.entries()) {
    let generation: GenerationResult;

    try {
      generation = await summarizer.generateStructured(systemPrompt, userMessage, { temperature });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'erreur reseau';
      const httpStatus = error instanceof APIError ? error.status : undefined;
      await logAttempt(
        { articleId: article.id, httpStatus },
        attemptNumber,
        { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, model: env.deepseekModel },
        reason,
      );
      return { status: 'retryable', reason };
    }

    const validation = validateSummary(generation.content, article.sourceUrl);

    if (validation.ok) {
      await logAttempt({ articleId: article.id }, attemptNumber, generation);

      if (validation.skipReason !== null) {
        return { status: 'skipped', reason: validation.skipReason };
      }
      return { status: 'summarized', payload: validation.payload, model: generation.model };
    }

    lastFailure = `${validation.reason}: ${validation.detail}`;
    await logAttempt({ articleId: article.id }, attemptNumber, generation, lastFailure);

    const worthRetrying =
      validation.reason === 'invalid_json' || validation.reason === 'schema_invalid';
    if (!worthRetrying || index === temperatures.length - 1) {
      return { status: 'failed', reason: validation.reason };
    }
  }

  return { status: 'failed', reason: lastFailure };
}
