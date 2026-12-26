import { prisma } from '@/lib/db';
import type { Prisma } from '@/lib/generated/prisma/client';
import { DAY_MS, startOfUtcDay } from '@/lib/newsletter/day';
import { activeSubscriberWhere, levelReceived } from '@/lib/newsletter/recipients';

export const RECENT_DAYS = 7;

export const issueContent = {
  items: {
    orderBy: { order: 'asc' },
    include: { summary: { include: { article: { include: { source: true } } } } },
  },
} satisfies Prisma.NewsletterIssueInclude;

// Paid content: returns nothing unless the user currently receives the newsletter.
export async function listRecentIssues(userId: string, now = new Date()) {
  const subscriber = await prisma.user.findFirst({
    where: { id: userId, ...activeSubscriberWhere },
    select: { newsletterSubscription: { select: { maxLevel: true } } },
  });
  if (!subscriber) return [];

  const maxLevel = subscriber.newsletterSubscription?.maxLevel ?? null;
  const since = new Date(startOfUtcDay(now).getTime() - (RECENT_DAYS - 1) * DAY_MS);
  // Drafts are loaded too: sending counts their level when it picks the one of the day.
  const issues = await prisma.newsletterIssue.findMany({
    where: { createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
    include: issueContent,
  });

  const days = Map.groupBy(issues, ({ createdAt }) => startOfUtcDay(createdAt).getTime());

  return [...days.values()].flatMap((day) => {
    const level = levelReceived(
      maxLevel,
      day.flatMap(({ items }) => items.map(({ summary }) => summary.level)),
    );
    // An issue loses its item when its article is deleted.
    return day.flatMap(({ id, status, createdAt, intro, items: [item] }) =>
      status === 'SENT' && item && item.summary.level === level
        ? [{ id, createdAt, intro: intro.trim(), summary: item.summary }]
        : [],
    );
  });
}
