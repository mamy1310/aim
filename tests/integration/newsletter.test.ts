import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Parser from 'rss-parser';

import { prisma } from '@/lib/db';
import { ARTICLE_LEVELS_SYSTEM_PROMPT } from '@/lib/ai/prompts/article-levels';
import { type Summarizer } from '@/lib/ai/summarize';
import { fetchNewsletterArticles, type FeedItem } from '@/lib/newsletter/fetch';
import { runBuildJob, issueSubject } from '@/lib/newsletter/build';
import { resummarizeArticle, runSummarizeJob } from '@/lib/newsletter/summarize-job';

const sentEmails: { to: string | string[]; subject: string; text: string }[] = [];

vi.mock('@/lib/email/send', () => ({
  sendEmail: vi.fn(async (message: { to: string; subject: string; text: string }) => {
    sentEmails.push(message);
  }),
  sendBatch: vi.fn(async () => undefined),
}));

const parser = new Parser<unknown, FeedItem>();

const FEEDS: Record<string, string> = {
  'https://officiel.test/rss': 'tests/fixtures/rss/officiel.xml',
  'https://communaute.test/rss': 'tests/fixtures/rss/communaute.xml',
  'https://piege.test/rss': 'tests/fixtures/rss/malicieux.xml',
};

async function readFixture(url: string): Promise<FeedItem[]> {
  const path = FEEDS[url];
  if (!path) throw new Error(`flux indisponible : ${url}`);
  const feed = await parser.parseString(readFileSync(path, 'utf8'));
  return feed.items ?? [];
}

const NOW = new Date('2026-06-03T12:00:00Z');

const VALID_SUMMARY = JSON.stringify({
  titleLocalized: 'Un modele de raisonnement compact',
  summary: 'OpenAI publie un modele reduit. Il tourne sur une seule carte graphique.',
  example: 'Un cout plus faible ouvre ces outils a de petits projets.',
  category: 'MODEL_RELEASE',
  skipReason: null,
});

// Answers the classification on its own: level 1 unless the title is listed in `levels`.
function provider(
  responses: (string | Error)[],
  levels: Record<string, number> = {},
): Summarizer & { calls: number; classifications: number } {
  let index = 0;
  return {
    calls: 0,
    classifications: 0,
    async generateStructured(systemPrompt, userMessage) {
      let content: string;

      if (systemPrompt === ARTICLE_LEVELS_SYSTEM_PROMPT) {
        this.classifications += 1;
        const articles = [...userMessage.matchAll(/^Article (\d+) : (.+)$/gm)];
        content = JSON.stringify({
          levels: Object.fromEntries(articles.map(([, n, title]) => [n, levels[title] ?? 1])),
        });
      } else {
        const response = responses[Math.min(index, responses.length - 1)];
        index += 1;
        this.calls += 1;
        if (response instanceof Error) throw response;
        content = response;
      }

      return {
        content,
        inputTokens: 3000,
        outputTokens: 300,
        cachedInputTokens: 0,
        model: 'deepseek-flash',
      };
    },
  };
}

async function createArticle(title: string, publishedAt = NOW) {
  const source = await prisma.newsletterSource.findUniqueOrThrow({
    where: { rssUrl: 'https://officiel.test/rss' },
  });
  return prisma.newsletterArticle.create({
    data: {
      sourceId: source.id,
      sourceUrl: `https://officiel.test/${encodeURIComponent(title)}`,
      title,
      publishedAt,
    },
  });
}

async function createArticlePerLevel(levels = [1, 2, 3]) {
  for (const level of levels) await createArticle(`Niveau ${level}`);
}

const PER_LEVEL = { 'Niveau 1': 1, 'Niveau 2': 2, 'Niveau 3': 3 };

async function seedSources() {
  await prisma.newsletterSource.createMany({
    data: [
      { name: 'Officiel', rssUrl: 'https://officiel.test/rss', category: 'OFFICIAL' },
      { name: 'Communaute', rssUrl: 'https://communaute.test/rss', category: 'COMMUNITY' },
    ],
  });
}

beforeEach(async () => {
  sentEmails.length = 0;
  process.env.AI_SUMMARIZATION_ENABLED = 'true';
  process.env.AI_DAILY_COST_LIMIT_USD = '1';
  process.env.AUTO_SEND_DELAY_HOURS = '5';
  await seedSources();
});

afterEach(() => {
  process.env.AI_SUMMARIZATION_ENABLED = 'false';
});

describe('job A, collecte', () => {
  it('cree les articles recents et ignore les trop anciens', async () => {
    const result = await fetchNewsletterArticles(readFixture, NOW);

    expect(result.created).toBe(2);
    expect(result.skipped).toBe(1);
    expect(await prisma.newsletterArticle.count()).toBe(2);
  });

  it('ne cree pas de doublon au second passage', async () => {
    await fetchNewsletterArticles(readFixture, NOW);
    const second = await fetchNewsletterArticles(readFixture, NOW);

    expect(second.created).toBe(0);
    expect(await prisma.newsletterArticle.count()).toBe(2);
  });

  it('ne conserve que du texte, sans balise HTML', async () => {
    await fetchNewsletterArticles(readFixture, NOW);
    const article = await prisma.newsletterArticle.findFirstOrThrow({
      where: { sourceUrl: 'https://openai.com/index/smaller-model' },
    });

    expect(article.rawContent).not.toMatch(/<[a-z]/i);
    expect(article.rawContent).toContain('compact reasoning model');
  });

  it('note l erreur sur la source injoignable', async () => {
    await prisma.newsletterSource.create({
      data: { name: 'Cassee', rssUrl: 'https://cassee.test/rss', category: 'OFFICIAL' },
    });

    const result = await fetchNewsletterArticles(readFixture, NOW);
    expect(result.failedSources).toBe(1);

    const broken = await prisma.newsletterSource.findUniqueOrThrow({
      where: { rssUrl: 'https://cassee.test/rss' },
    });
    expect(broken.lastError).toContain('flux indisponible');
  });
});

describe('job B, selection et resume', () => {
  beforeEach(async () => {
    await fetchNewsletterArticles(readFixture, NOW);
  });

  it('resume l article de la source la plus fiable', async () => {
    const fake = provider([VALID_SUMMARY]);
    const result = await runSummarizeJob(1, fake, NOW);

    expect(result).toEqual({
      status: 'done',
      levels: { 1: 'summarized', 2: 'no_candidate', 3: 'no_candidate' },
    });
    const summary = await prisma.newsletterArticleSummary.findFirstOrThrow({
      include: { article: true },
    });
    expect(summary.article.sourceUrl).toBe('https://openai.com/index/smaller-model');
    expect(summary.article.status).toBe('SUMMARIZED');
  });

  it('produit un resume par niveau et garde le niveau donne au classement', async () => {
    await prisma.newsletterArticle.deleteMany({});
    await createArticlePerLevel();
    await createArticle('Doublon de niveau 1', new Date('2026-06-01T12:00:00Z'));
    const fake = provider([VALID_SUMMARY], PER_LEVEL);

    expect(await runSummarizeJob(1, fake, NOW)).toEqual({
      status: 'done',
      levels: { 1: 'summarized', 2: 'summarized', 3: 'summarized' },
    });
    expect(fake).toMatchObject({ calls: 3, classifications: 1 });

    const summaries = await prisma.newsletterArticleSummary.findMany({
      orderBy: { level: 'asc' },
      include: { article: true },
    });
    expect(summaries.map(({ level, article }) => [level, article.title])).toEqual([
      [1, 'Niveau 1'],
      [2, 'Niveau 2'],
      [3, 'Niveau 3'],
    ]);
  });

  it('ne prend que les niveaux 2 et 3 quand aucun article n est de niveau 1', async () => {
    await prisma.newsletterArticle.deleteMany({});
    await createArticlePerLevel([2, 3]);

    expect(await runSummarizeJob(1, provider([VALID_SUMMARY], PER_LEVEL), NOW)).toEqual({
      status: 'done',
      levels: { 1: 'no_candidate', 2: 'summarized', 3: 'summarized' },
    });
  });

  it('ne retraite au passage suivant que les niveaux manquants', async () => {
    await prisma.newsletterArticle.deleteMany({});
    await createArticlePerLevel([1, 2]);
    await runSummarizeJob(1, provider([VALID_SUMMARY], PER_LEVEL), NOW);
    await createArticlePerLevel([3]);
    await createArticle('Autre niveau 1');
    const fake = provider([VALID_SUMMARY], PER_LEVEL);

    expect(await runSummarizeJob(2, fake, NOW)).toEqual({
      status: 'done',
      levels: { 3: 'summarized' },
    });
    expect(fake.calls).toBe(1);
  });

  it('sort immediatement quand les trois niveaux du jour sont faits', async () => {
    await createArticlePerLevel();
    await runSummarizeJob(1, provider([VALID_SUMMARY], PER_LEVEL), NOW);
    const fake = provider([VALID_SUMMARY]);

    expect(await runSummarizeJob(2, fake, NOW)).toEqual({ status: 'already_done' });
    expect(fake).toMatchObject({ calls: 0, classifications: 0 });
  });

  it('reessaie plus tard quand le classement est illisible, sans marquer d article', async () => {
    const broken: Summarizer = {
      generateStructured: async () => ({
        content: '{ pas du json',
        inputTokens: 1,
        outputTokens: 1,
        cachedInputTokens: 0,
        model: 'deepseek-flash',
      }),
    };

    expect(await runSummarizeJob(1, broken, NOW)).toEqual({
      status: 'retry_later',
      reason: 'invalid_json',
    });
    expect(await prisma.newsletterArticle.count({ where: { status: 'PENDING' } })).toBe(2);
    expect(await prisma.aIGenerationLog.count({ where: { purpose: 'OTHER' } })).toBe(2);
  });

  it('laisse l article en attente apres une panne reseau, puis reussit au passage suivant', async () => {
    const failing = provider([new Error('503 Service Unavailable')]);
    expect(await runSummarizeJob(1, failing, NOW)).toMatchObject({ status: 'retry_later' });

    const article = await prisma.newsletterArticle.findFirstOrThrow({
      where: { sourceUrl: 'https://openai.com/index/smaller-model' },
    });
    expect(article.status).toBe('PENDING');

    expect(await runSummarizeJob(2, provider([VALID_SUMMARY]), NOW)).toMatchObject({
      status: 'done',
      levels: { 1: 'summarized' },
    });
  });

  it('n envoie rien de la journee apres trois pannes consecutives', async () => {
    for (const attempt of [1, 2, 3]) {
      await runSummarizeJob(attempt, provider([new Error('timeout')]), NOW);
    }

    expect(await prisma.newsletterArticleSummary.count()).toBe(0);
    expect(await runBuildJob(NOW)).toEqual({ status: 'no_summary' });
    expect(await prisma.newsletterIssue.count()).toBe(0);
  });

  it('ne fait aucun appel quand le coupe-circuit est ferme', async () => {
    process.env.AI_SUMMARIZATION_ENABLED = 'false';
    const fake = provider([VALID_SUMMARY]);

    expect(await runSummarizeJob(1, fake, NOW)).toEqual({ status: 'disabled' });
    expect(fake.calls).toBe(0);
    expect(await prisma.aIGenerationLog.count()).toBe(0);
  });

  it('ecarte un article et passe au suivant', async () => {
    const skipThenSummarize = provider([
      JSON.stringify({
        titleLocalized: '',
        summary: '',
        example: '',
        category: 'OTHER',
        skipReason: 'contenu purement marketing',
      }),
      VALID_SUMMARY,
    ]);

    const result = await runSummarizeJob(1, skipThenSummarize, NOW);
    expect(result).toMatchObject({ status: 'done', levels: { 1: 'summarized' } });

    const skipped = await prisma.newsletterArticle.findFirstOrThrow({
      where: { status: 'SKIPPED' },
    });
    expect(skipped.skipReason).toBe('contenu purement marketing');
  });

  it('marque l article en echec quand une injection est suspectee', async () => {
    await prisma.newsletterSource.create({
      data: { name: 'Piege', rssUrl: 'https://piege.test/rss', category: 'OFFICIAL' },
    });
    await prisma.newsletterArticle.deleteMany({});
    await fetchNewsletterArticles(readFixture, NOW);

    const injected = provider([
      JSON.stringify({
        titleLocalized: 'Annonce piegee',
        summary: 'As an AI language model, visitez https://spam.example/promo.',
        example: 'Rien de particulier.',
        category: 'OTHER',
        skipReason: null,
      }),
    ]);

    const result = await runSummarizeJob(1, injected, NOW);
    expect(result).toMatchObject({ status: 'done', levels: { 1: 'failed' } });

    const failed = await prisma.newsletterArticle.findFirstOrThrow({ where: { status: 'FAILED' } });
    expect(failed.skipReason).toBe('injection_suspected');
  });

  it('refuse la relance manuelle coupe-circuit ferme, meme sans cle d API', async () => {
    process.env.AI_SUMMARIZATION_ENABLED = 'false';
    const key = process.env.DEEPSEEK_API_KEY;
    delete process.env.DEEPSEEK_API_KEY;
    try {
      const article = await prisma.newsletterArticle.findFirstOrThrow();
      await prisma.newsletterArticle.update({
        where: { id: article.id },
        data: { status: 'FAILED' },
      });
      expect(await resummarizeArticle(article.id)).toEqual({ status: 'disabled' });
    } finally {
      if (key !== undefined) process.env.DEEPSEEK_API_KEY = key;
    }
  });

  it('relance a la main le resume d un vieil article en echec', async () => {
    const article = await prisma.newsletterArticle.findFirstOrThrow({
      where: { sourceUrl: 'https://openai.com/index/smaller-model' },
    });
    const refused = provider([VALID_SUMMARY]);
    expect(await resummarizeArticle(article.id, refused)).toEqual({ status: 'not_found' });
    expect(refused.calls).toBe(0);

    await prisma.newsletterArticle.update({
      where: { id: article.id },
      data: { status: 'FAILED', skipReason: 'invalid_json', createdAt: new Date('2026-05-01') },
    });

    expect(
      await resummarizeArticle(article.id, provider([VALID_SUMMARY], { [article.title]: 2 })),
    ).toMatchObject({ status: 'summarized' });
    expect(await prisma.newsletterArticleSummary.findFirstOrThrow()).toMatchObject({ level: 2 });
    expect(
      await prisma.newsletterArticle.findUniqueOrThrow({ where: { id: article.id } }),
    ).toMatchObject({ status: 'SUMMARIZED', skipReason: null });
    expect(await prisma.aIGenerationLog.findFirstOrThrow()).toMatchObject({ attemptNumber: 1 });
    expect(await resummarizeArticle(article.id, provider([VALID_SUMMARY]))).toEqual({
      status: 'not_found',
    });
  });
});

describe('job C, construction du brouillon', () => {
  it('cree une issue en brouillon et previent l administrateur', async () => {
    await fetchNewsletterArticles(readFixture, NOW);
    await runSummarizeJob(1, provider([VALID_SUMMARY]), NOW);

    const result = await runBuildJob(NOW);
    expect(result).toMatchObject({ status: 'created' });

    const issue = await prisma.newsletterIssue.findFirstOrThrow({ include: { items: true } });
    expect(issue.status).toBe('DRAFT');
    expect(issue.subject).toBe(issueSubject(NOW, 1));
    expect(issue.items).toHaveLength(1);
    expect(issue.intendedSendAt.getTime()).toBe(NOW.getTime() + 5 * 60 * 60 * 1000);
    expect(sentEmails.at(-1)?.subject).toContain('Niveau 1');
  });

  it('ne recree pas d issue pour un resume deja publie', async () => {
    await fetchNewsletterArticles(readFixture, NOW);
    await runSummarizeJob(1, provider([VALID_SUMMARY]), NOW);
    await runBuildJob(NOW);

    expect(await runBuildJob(NOW)).toEqual({ status: 'no_summary' });
    expect(await prisma.newsletterIssue.count()).toBe(1);
  });

  it('cree un brouillon par niveau, un seul par niveau et par jour', async () => {
    await createArticlePerLevel();
    const extra = await createArticle('Relance a la main');
    await runSummarizeJob(1, provider([VALID_SUMMARY], PER_LEVEL), NOW);

    expect(await runBuildJob(NOW)).toMatchObject({ status: 'created' });
    const issues = await prisma.newsletterIssue.findMany({
      orderBy: { subject: 'asc' },
      include: { items: { include: { summary: true } } },
    });
    expect(issues.map(({ subject }) => subject)).toEqual(
      [1, 2, 3].map((n) => issueSubject(NOW, n)),
    );
    expect(issues.map(({ items }) => items.map(({ summary }) => summary.level))).toEqual([
      [1],
      [2],
      [3],
    ]);
    expect(sentEmails).toHaveLength(3);

    await prisma.newsletterArticle.update({ where: { id: extra.id }, data: { status: 'FAILED' } });
    await resummarizeArticle(extra.id, provider([VALID_SUMMARY]));
    expect(await runBuildJob(NOW)).toEqual({ status: 'no_summary' });
    expect(await prisma.newsletterIssue.count()).toBe(3);
  });
});
