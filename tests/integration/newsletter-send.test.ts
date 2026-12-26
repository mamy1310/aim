import { beforeEach, describe, expect, it, vi } from 'vitest';

import { prisma } from '@/lib/db';
import { listRecentIssues } from '@/lib/newsletter/issues';
import { runAutoSendJob, sendIssue } from '@/lib/newsletter/send';

const batches: { to: string | string[]; subject: string; text: string; html: string }[][] = [];

vi.mock('@/lib/email/send', () => ({
  sendEmail: vi.fn(async () => undefined),
  sendBatch: vi.fn(
    async (messages: { to: string; subject: string; text: string; html: string }[]) => {
      batches.push(messages);
    },
  ),
}));

const NOW = new Date('2026-06-03T16:00:00Z');

async function seedSubscriber(
  email: string,
  maxLevel: number | null,
  options: {
    confirmed?: boolean;
    unsubscribed?: boolean;
    status?: string;
    verified?: boolean;
  } = {},
) {
  const { confirmed = true, unsubscribed = false, status = 'active', verified = true } = options;

  return prisma.user.create({
    data: {
      email,
      emailVerified: verified ? new Date() : null,
      stripeCustomerId: `cus_${email}`,
      newsletterSubscription: {
        create: {
          confirmed,
          confirmToken: `token-${email}`.padEnd(32, '0').slice(0, 32),
          confirmedAt: confirmed ? new Date() : null,
          unsubscribedAt: unsubscribed ? new Date() : null,
          maxLevel,
        },
      },
      stripeSubscriptions: {
        create: {
          stripeSubscriptionId: `sub_${email}`,
          stripePriceId: 'price_test',
          status,
          currentPeriodStart: new Date('2026-06-01T00:00:00Z'),
          currentPeriodEnd: new Date('2026-07-01T00:00:00Z'),
        },
      },
    },
  });
}

async function seedIssue(level: number, intendedSendAt = NOW, key = String(level)) {
  const source = await prisma.newsletterSource.create({
    data: { name: 'Officiel', rssUrl: `https://officiel.test/${key}`, category: 'OFFICIAL' },
  });

  const article = await prisma.newsletterArticle.create({
    data: {
      sourceId: source.id,
      sourceUrl: `https://officiel.test/article-${key}`,
      title: 'Titre original',
      publishedAt: NOW,
      status: 'SUMMARIZED',
    },
  });

  const summary = await prisma.newsletterArticleSummary.create({
    data: {
      articleId: article.id,
      titleLocalized: 'Un modele compact arrive',
      summary: 'Un resume court et factuel.',
      example: 'Ce que cela change pour un debutant.',
      category: 'MODEL_RELEASE',
      level,
      model: 'deepseek-v4-flash',
    },
  });

  return prisma.newsletterIssue.create({
    data: {
      subject: 'AIm - mercredi 3 juin',
      intro: 'Bonjour.',
      intendedSendAt,
      items: { create: { summaryId: summary.id, order: 1 } },
    },
  });
}

beforeEach(() => {
  batches.length = 0;
});

describe('envoi d une edition', () => {
  it('n envoie qu aux abonnes eligibles et marque l edition envoyee', async () => {
    await seedSubscriber('tout@example.com', null);
    await seedSubscriber('niveau1@example.com', 1);
    await seedSubscriber('nonconfirme@example.com', null, { confirmed: false });
    await seedSubscriber('desabonne@example.com', null, { unsubscribed: true });
    await seedSubscriber('impaye@example.com', null, { status: 'canceled' });
    await seedSubscriber('nonverifie@example.com', null, { verified: false });

    const issue = await seedIssue(2);
    const result = await sendIssue(issue.id, { autoSent: false }, NOW);

    expect(result).toEqual({ ok: true, recipientCount: 2 });
    expect(batches[0].map((message) => message.to).sort()).toEqual([
      'niveau1@example.com',
      'tout@example.com',
    ]);

    const updated = await prisma.newsletterIssue.findUniqueOrThrow({ where: { id: issue.id } });
    expect(updated.status).toBe('SENT');
    expect(updated.autoSent).toBe(false);
    expect(updated.recipientCount).toBe(2);
  });

  it('inclut le lien de desabonnement et la mention IA', async () => {
    await seedSubscriber('tout@example.com', null);
    const issue = await seedIssue(1);
    await sendIssue(issue.id, { autoSent: false }, NOW);

    const message = batches[0][0];
    expect(message.text).toContain('/api/newsletter/unsubscribe/');
    expect(message.text).toContain('assisté par IA');
    expect(message.text).toContain('https://officiel.test/article-1');
    expect(message.text).toContain('/mentions-legales');
    expect(message.text).toContain('Contenu assisté par IA, validé manuellement');
    expect(message.text.indexOf('Résumé assisté par IA')).toBeLessThan(
      message.text.indexOf('Un resume court et factuel.'),
    );
    expect(message.text).not.toMatch(/[—]/);
  });

  it('signale un envoi automatique non relu', async () => {
    await seedSubscriber('tout@example.com', null);
    const issue = await seedIssue(1);
    await sendIssue(issue.id, { autoSent: true }, NOW);

    const { text } = batches[0][0];
    expect(text).toContain('envoyé automatiquement sans relecture humaine');
    expect(text).not.toContain('validé manuellement');
  });

  it('marque l edition envoyee meme sans destinataire', async () => {
    await seedSubscriber('niveau1@example.com', 1);
    await seedIssue(1);
    const issue = await seedIssue(3);

    expect(await sendIssue(issue.id, { autoSent: false }, NOW)).toEqual({
      ok: true,
      recipientCount: 0,
    });
    expect(batches).toHaveLength(0);

    const updated = await prisma.newsletterIssue.findUniqueOrThrow({ where: { id: issue.id } });
    expect(updated.status).toBe('SENT');
    expect(updated.recipientCount).toBe(0);
  });

  it('envoie un seul article a chaque abonne, celui de son niveau', async () => {
    await seedSubscriber('simple@example.com', null);
    for (const level of [1, 2, 3]) await seedSubscriber(`niveau${level}@example.com`, level);
    for (const level of [1, 2, 3]) await seedIssue(level);

    await runAutoSendJob(NOW);

    const sent = batches.flat().map(({ to, text }) => [to, /article-(\d)/.exec(text)?.[1]]);
    expect(Object.fromEntries(sent)).toEqual({
      'simple@example.com': '1',
      'niveau1@example.com': '1',
      'niveau2@example.com': '2',
      'niveau3@example.com': '3',
    });
    expect(sent).toHaveLength(4);
  });

  it('donne le niveau 2 aux abonnes de niveau 1 quand le niveau 1 manque', async () => {
    await seedSubscriber('niveau1@example.com', 1);
    const [level2, level3] = [await seedIssue(2), await seedIssue(3)];

    expect(await sendIssue(level3.id, { autoSent: false }, NOW)).toMatchObject({
      recipientCount: 0,
    });
    expect(await sendIssue(level2.id, { autoSent: false }, NOW)).toMatchObject({
      recipientCount: 1,
    });
  });

  it('ignore les editions des autres jours pour choisir le niveau', async () => {
    await seedSubscriber('niveau1@example.com', 1);
    const yesterday = await seedIssue(1);
    await prisma.newsletterIssue.update({
      where: { id: yesterday.id },
      data: { createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000) },
    });
    const issue = await seedIssue(2);

    expect(await sendIssue(issue.id, { autoSent: false }, NOW)).toMatchObject({
      recipientCount: 1,
    });
  });

  it('refuse un second envoi', async () => {
    await seedSubscriber('tout@example.com', null);
    const issue = await seedIssue(1);
    await sendIssue(issue.id, { autoSent: false }, NOW);

    expect(await sendIssue(issue.id, { autoSent: false }, NOW)).toEqual({
      ok: false,
      error: 'already_sent',
    });
    expect(batches).toHaveLength(1);
  });
});

describe('job D, envoi automatique', () => {
  it('envoie les brouillons arrives a echeance', async () => {
    await seedSubscriber('tout@example.com', null);
    const issue = await seedIssue(1, new Date('2026-06-03T15:00:00Z'));

    const result = await runAutoSendJob(NOW);
    expect(result.sent).toEqual([issue.id]);

    const updated = await prisma.newsletterIssue.findUniqueOrThrow({ where: { id: issue.id } });
    expect(updated.autoSent).toBe(true);
  });

  it('laisse les brouillons non echus tranquilles', async () => {
    await seedSubscriber('tout@example.com', null);
    await seedIssue(1, new Date('2026-06-03T20:00:00Z'));

    expect(await runAutoSendJob(NOW)).toEqual({ sent: [] });
    expect(batches).toHaveLength(0);
  });

  it('ne renvoie pas une edition deja validee manuellement', async () => {
    await seedSubscriber('tout@example.com', null);
    const issue = await seedIssue(1, new Date('2026-06-03T15:00:00Z'));
    await sendIssue(issue.id, { autoSent: false }, NOW);

    expect(await runAutoSendJob(NOW)).toEqual({ sent: [] });
    expect(batches).toHaveLength(1);
  });
});

describe('editions des 7 derniers jours', () => {
  const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

  async function seedSentIssue(level: number, days: number, status: 'SENT' | 'DRAFT' = 'SENT') {
    const issue = await seedIssue(level, NOW, `${level}-${days}`);
    await prisma.newsletterIssue.update({
      where: { id: issue.id },
      data: { status, createdAt: daysAgo(days) },
    });
    return issue.id;
  }

  const received = async (userId: string) =>
    (await listRecentIssues(userId, NOW)).map(({ id }) => id);

  it('liste les editions du niveau de l abonne, de la plus recente a la plus ancienne', async () => {
    const user = await seedSubscriber('niveau2@example.com', 2);
    await seedSentIssue(1, 0);
    const today = await seedSentIssue(2, 0);
    const oldest = await seedSentIssue(2, 6);
    await seedSentIssue(2, 7);

    expect(await received(user.id)).toEqual([today, oldest]);
  });

  it('retient le niveau de repli des jours sans article du niveau', async () => {
    const user = await seedSubscriber('niveau1@example.com', 1);
    const fallback = await seedSentIssue(2, 1);
    await seedSentIssue(3, 1);

    expect(await received(user.id)).toEqual([fallback]);
  });

  it('compte un brouillon dans les niveaux du jour sans jamais l afficher', async () => {
    const user = await seedSubscriber('niveau2@example.com', 2);
    await seedSentIssue(1, 0);
    await seedSentIssue(2, 0, 'DRAFT');

    expect(await received(user.id)).toEqual([]);
  });

  it('ignore une edition envoyee dont l article a ete supprime', async () => {
    const user = await seedSubscriber('tout@example.com', null);
    await seedSentIssue(1, 0);
    await prisma.newsletterArticle.deleteMany();

    expect(await received(user.id)).toEqual([]);
  });

  it('ne montre rien a qui ne recoit pas la newsletter', async () => {
    const unpaid = await seedSubscriber('impaye@example.com', null, { status: 'canceled' });
    const left = await seedSubscriber('desabonne@example.com', null, { unsubscribed: true });
    await seedSentIssue(1, 0);

    expect(await received(unpaid.id)).toEqual([]);
    expect(await received(left.id)).toEqual([]);
  });
});
