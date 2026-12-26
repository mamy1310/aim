import { prisma } from '@/lib/db';
import { classifyLevels } from '@/lib/ai/classify';
import { summarizeArticle, type SummarizeOutcome, type Summarizer } from '@/lib/ai/summarize';
import type { Prisma } from '@/lib/generated/prisma/client';
import { startOfUtcDay } from '@/lib/newsletter/day';
import { shortlistArticles } from '@/lib/newsletter/select';
import { env } from '@/lib/env';
import { LEVELS } from '@/lib/levels';

export const CANDIDATE_WINDOW_HOURS = 30;
export const MAX_CANDIDATES_PER_LEVEL = 3;

export type SummarizeJobResult =
  | { status: 'already_done' }
  | { status: 'disabled' }
  | { status: 'no_candidate' }
  | { status: 'cost_limit_reached' }
  | { status: 'retry_later'; reason: string }
  | { status: 'done'; levels: Record<number, 'summarized' | 'failed' | 'no_candidate'> };

type ArticleWithSource = Prisma.NewsletterArticleGetPayload<{ include: { source: true } }>;

type StoredOutcome =
  Exclude<SummarizeOutcome, { status: 'summarized' }> | { status: 'summarized'; summaryId: string };

export async function summarizeAndStore(
  article: ArticleWithSource,
  level: number,
  attemptNumber: number,
  provider?: Summarizer,
): Promise<StoredOutcome> {
  const outcome = await summarizeArticle(
    {
      id: article.id,
      title: article.title,
      sourceName: article.source.name,
      sourceCategory: article.source.category,
      sourceUrl: article.sourceUrl,
      publishedAt: article.publishedAt,
      rawContent: article.rawContent,
    },
    attemptNumber,
    provider,
  );

  if (outcome.status === 'failed' || outcome.status === 'skipped') {
    await prisma.newsletterArticle.update({
      where: { id: article.id },
      data: {
        status: outcome.status === 'failed' ? 'FAILED' : 'SKIPPED',
        skipReason: outcome.reason,
      },
    });
  }
  if (outcome.status !== 'summarized') return outcome;

  const [summary] = await prisma.$transaction([
    prisma.newsletterArticleSummary.create({
      data: {
        articleId: article.id,
        titleLocalized: outcome.payload.titleLocalized,
        summary: outcome.payload.summary,
        example: outcome.payload.example,
        category: outcome.payload.category,
        level,
        model: outcome.model,
      },
    }),
    prisma.newsletterArticle.update({
      where: { id: article.id },
      data: { status: 'SUMMARIZED', skipReason: null },
    }),
  ]);

  return { status: 'summarized', summaryId: summary.id };
}

export async function resummarizeArticle(
  articleId: string,
  provider?: Summarizer,
): Promise<StoredOutcome | { status: 'not_found' }> {
  const article = await prisma.newsletterArticle.findUnique({
    where: { id: articleId, status: { in: ['FAILED', 'SKIPPED'] } },
    include: { source: true },
  });
  if (!article) return { status: 'not_found' };

  const previousAttempts = await prisma.aIGenerationLog.count({
    where: { metadata: { path: ['articleId'], equals: articleId } },
  });
  const attemptNumber = previousAttempts + 1;

  const classified = await classifyLevels([article], attemptNumber, provider);
  if (classified.status !== 'classified') return classified;

  const level = classified.levels.get(article.id);
  if (level === undefined) return { status: 'retryable', reason: 'niveau absent de la reponse' };

  return summarizeAndStore(article, level, attemptNumber, provider);
}

export async function runSummarizeJob(
  attemptNumber: number,
  provider?: Summarizer,
  now = new Date(),
): Promise<SummarizeJobResult> {
  const today = await prisma.newsletterArticleSummary.findMany({
    where: { generatedAt: { gte: startOfUtcDay(now) } },
    select: { level: true },
  });
  const missing = LEVELS.filter((level) => !today.some((summary) => summary.level === level));
  if (missing.length === 0) return { status: 'already_done' };

  if (!env.aiSummarizationEnabled) return { status: 'disabled' };

  const since = new Date(now.getTime() - CANDIDATE_WINDOW_HOURS * 60 * 60 * 1000);
  const candidates = shortlistArticles(
    await prisma.newsletterArticle.findMany({
      where: { status: 'PENDING', createdAt: { gte: since } },
      include: { source: true },
    }),
  );
  if (candidates.length === 0) return { status: 'no_candidate' };

  const classified = await classifyLevels(candidates, attemptNumber, provider);
  if (classified.status === 'retryable') {
    return { status: 'retry_later', reason: classified.reason };
  }
  if (classified.status !== 'classified') return classified;

  const levels: Record<number, 'summarized' | 'failed' | 'no_candidate'> = {};

  for (const level of missing) {
    levels[level] = 'no_candidate';
    const ranked = candidates.filter(({ id }) => classified.levels.get(id) === level);

    for (const article of ranked.slice(0, MAX_CANDIDATES_PER_LEVEL)) {
      const outcome = await summarizeAndStore(article, level, attemptNumber, provider);

      if (outcome.status === 'retryable') return { status: 'retry_later', reason: outcome.reason };
      if (outcome.status === 'disabled' || outcome.status === 'cost_limit_reached') return outcome;
      if (outcome.status === 'skipped') continue;

      levels[level] = outcome.status;
      break;
    }
  }

  return { status: 'done', levels };
}
