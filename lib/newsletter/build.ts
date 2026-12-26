import { prisma } from '@/lib/db';
import { sendDraftEmail } from '@/lib/email/admin-emails';
import { getEmailTranslations } from '@/lib/i18n/emails';
import { formatLongDay } from '@/lib/i18n/format';
import { env } from '@/lib/env';
import { DAY_MS, startOfUtcDay } from '@/lib/newsletter/day';

export type BuildJobResult = { status: 'no_summary' } | { status: 'created'; issueIds: string[] };

export function issueSubject(date: Date, level: number): string {
  const levels = getEmailTranslations('levels');
  return `AIm - ${formatLongDay(date)} - ${levels(String(level) as '1' | '2' | '3')}`;
}

export async function runBuildJob(now = new Date()): Promise<BuildJobResult> {
  const [summaries, todayItems] = await Promise.all([
    prisma.newsletterArticleSummary.findMany({
      where: { generatedAt: { gte: new Date(now.getTime() - DAY_MS) }, items: { none: {} } },
      orderBy: [{ level: 'asc' }, { generatedAt: 'desc' }],
      select: { id: true, titleLocalized: true, level: true },
    }),
    prisma.newsletterIssueItem.findMany({
      where: { issue: { createdAt: { gte: startOfUtcDay(now) } } },
      select: { summary: { select: { level: true } } },
    }),
  ]);

  // One draft per level and per day, even when the job runs twice.
  const builtLevels = new Set(todayItems.map(({ summary }) => summary.level));
  const issueIds: string[] = [];

  for (const summary of summaries) {
    if (builtLevels.has(summary.level)) continue;
    builtLevels.add(summary.level);

    const issue = await prisma.newsletterIssue.create({
      data: {
        subject: issueSubject(now, summary.level),
        intendedSendAt: new Date(now.getTime() + env.autoSendDelayHours * 60 * 60 * 1000),
        items: { create: { summaryId: summary.id, order: 1 } },
      },
      select: { id: true, subject: true, intendedSendAt: true },
    });

    await sendDraftEmail(issue, summary.titleLocalized);
    issueIds.push(issue.id);
  }

  return issueIds.length > 0 ? { status: 'created', issueIds } : { status: 'no_summary' };
}
