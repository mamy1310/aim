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
import type { Prisma } from '@/lib/generated/prisma/client';
import type { AIPurpose } from '@/lib/generated/prisma/enums';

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
  { purpose, attemptNumber }: Pick<GenerationRequest<Validation>, 'purpose' | 'attemptNumber'>,
  metadata: Prisma.InputJsonObject,
  generation: Omit<GenerationResult, 'content'>,
  errorMessage?: string,
) {
  await prisma.aIGenerationLog.create({
    data: {
      purpose,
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

type Validation = { ok: true } | { ok: false; reason: string; detail: string };

type GenerationRequest<V extends Validation> = {
  purpose: AIPurpose;
  metadata: Prisma.InputJsonObject;
  attemptNumber: number;
  systemPrompt: string;
  userMessage: string;
  // The second one is used once, when the first answer is malformed.
  temperatures: [number, number];
  validate: (raw: string) => V;
};

export type GenerationOutcome<V extends Validation> =
  | { status: 'generated'; value: Extract<V, { ok: true }>; model: string }
  | { status: 'failed'; reason: string }
  | { status: 'retryable'; reason: string }
  | { status: 'disabled' }
  | { status: 'cost_limit_reached' };

export async function generateValidated<V extends Validation>(
  request: GenerationRequest<V>,
  provider?: Summarizer,
): Promise<GenerationOutcome<V>> {
  if (!env.aiSummarizationEnabled) return { status: 'disabled' };

  const spentUsd = await dailyCostUsd();
  if (spentUsd >= env.aiDailyCostLimitUsd) {
    await sendCostLimitEmail(spentUsd, env.aiDailyCostLimitUsd);
    return { status: 'cost_limit_reached' };
  }

  // Built after the kill switch: the provider requires an API key.
  const summarizer = provider ?? new DeepSeekProvider();
  const { metadata, systemPrompt, userMessage, temperatures } = request;
  let lastReason = '';

  for (const temperature of temperatures) {
    let generation: GenerationResult;

    try {
      generation = await summarizer.generateStructured(systemPrompt, userMessage, { temperature });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'erreur reseau';
      const httpStatus = error instanceof APIError ? error.status : undefined;
      await logAttempt(
        request,
        { ...metadata, httpStatus },
        { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, model: env.deepseekModel },
        reason,
      );
      return { status: 'retryable', reason };
    }

    const validation: Validation = request.validate(generation.content);

    if (validation.ok) {
      await logAttempt(request, metadata, generation);
      return {
        status: 'generated',
        value: validation as Extract<V, { ok: true }>,
        model: generation.model,
      };
    }

    lastReason = validation.reason;
    await logAttempt(request, metadata, generation, `${lastReason}: ${validation.detail}`);
    if (lastReason !== 'invalid_json' && lastReason !== 'schema_invalid') break;
  }

  return { status: 'failed', reason: lastReason };
}

export async function summarizeArticle(
  article: SummaryPromptInput & { id: string },
  attemptNumber: number,
  provider?: Summarizer,
): Promise<SummarizeOutcome> {
  const outcome = await generateValidated(
    {
      purpose: 'NEWSLETTER_SUMMARY',
      metadata: { articleId: article.id },
      attemptNumber,
      systemPrompt: buildSystemPrompt(),
      userMessage: buildUserMessage(article),
      temperatures: [0.3, 0.1],
      validate: (raw) => validateSummary(raw, article.sourceUrl),
    },
    provider,
  );

  if (outcome.status !== 'generated') return outcome;
  if (outcome.value.skipReason !== null) {
    return { status: 'skipped', reason: outcome.value.skipReason };
  }
  return { status: 'summarized', payload: outcome.value.payload, model: outcome.model };
}
