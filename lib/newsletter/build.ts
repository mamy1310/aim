import { prisma } from '@/lib/db';
import { sendDraftEmail } from '@/lib/email/admin-emails';
import { formatLongDay } from '@/lib/i18n/format';
import { env } from '@/lib/env';

export type BuildJobResult = { status: 'no_summary' } | { status: 'created'; issueId: string };

export function issueSubject(date: Date): string {
  return `AIm - ${formatLongDay(date)}`;
}

export async function runBuildJob(now = new Date()): Promise<BuildJobResult> {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const summary = await prisma.newsletterArticleSummary.findFirst({
    where: { generatedAt: { gte: since }, items: { none: {} } },
    orderBy: { generatedAt: 'desc' },
    select: { id: true, titleLocalized: true },
  });

  if (!summary) return { status: 'no_summary' };

  const issue = await prisma.newsletterIssue.create({
    data: {
      subject: issueSubject(now),
      intendedSendAt: new Date(now.getTime() + env.autoSendDelayHours * 60 * 60 * 1000),
      items: { create: { summaryId: summary.id, order: 1 } },
    },
    select: { id: true, subject: true, intendedSendAt: true },
  });

  await sendDraftEmail(issue, summary.titleLocalized);

  return { status: 'created', issueId: issue.id };
}
