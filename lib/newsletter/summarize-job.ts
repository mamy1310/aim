import { prisma } from '@/lib/db';
import { summarizeArticle, type SummarizeOutcome, type Summarizer } from '@/lib/ai/summarize';
import type { Prisma } from '@/lib/generated/prisma/client';
import { selectArticleOfTheDay } from '@/lib/newsletter/select';
import { env } from '@/lib/env';
import { MAX_LEVEL } from '@/lib/levels';

export const CANDIDATE_WINDOW_HOURS = 30;
export const MAX_CANDIDATES_PER_RUN = 3;

export type SummarizeJobResult =
  | { status: 'already_done' }
  | { status: 'disabled' }
  | { status: 'no_candidate' }
  | { status: 'cost_limit_reached' }
  | { status: 'retry_later'; reason: string }
  | { status: 'failed'; reason: string }
  | { status: 'summarized'; summaryId: string };

type ArticleWithSource = Prisma.NewsletterArticleGetPayload<{ include: { source: true } }>;

type StoredOutcome =
  Exclude<SummarizeOutcome, { status: 'summarized' }> | { status: 'summarized'; summaryId: string };

export async function summarizeAndStore(
  article: ArticleWithSource,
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
      maxLevel: MAX_LEVEL,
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
        whyItMatters: outcome.payload.whyItMatters,
        category: outcome.payload.category,
        level: outcome.payload.level,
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
  return summarizeAndStore(article, previousAttempts + 1, provider);
}

function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export async function runSummarizeJob(
  attemptNumber: number,
  provider?: Summarizer,
  now = new Date(),
): Promise<SummarizeJobResult> {
  const existing = await prisma.newsletterArticleSummary.findFirst({
    where: { generatedAt: { gte: startOfUtcDay(now) } },
    select: { id: true },
  });
  if (existing) return { status: 'already_done' };

  if (!env.aiSummarizationEnabled) return { status: 'disabled' };

  const since = new Date(now.getTime() - CANDIDATE_WINDOW_HOURS * 60 * 60 * 1000);
  const candidates = await prisma.newsletterArticle.findMany({
    where: { status: 'PENDING', createdAt: { gte: since } },
    include: { source: true },
  });

  const remaining = [...candidates];

  for (let attempt = 0; attempt < MAX_CANDIDATES_PER_RUN; attempt += 1) {
    const article = selectArticleOfTheDay(remaining);
    if (!article) return { status: 'no_candidate' };

    const outcome = await summarizeAndStore(article, attemptNumber, provider);

    if (outcome.status === 'retryable') return { status: 'retry_later', reason: outcome.reason };
    if (outcome.status !== 'skipped') return outcome;

    remaining.splice(
      remaining.findIndex((candidate) => candidate.id === article.id),
      1,
    );
  }

  return { status: 'no_candidate' };
}
