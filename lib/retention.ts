import { prisma } from '@/lib/db';

const DAY_MS = 24 * 60 * 60 * 1000;

export const LOG_RETENTION_DAYS = 90;
export const INACTIVE_ACCOUNT_RETENTION_DAYS = 3 * 365;

// Durations stated in the privacy policy (messages/fr.json, legal.privacy): keep both in sync.
// ponytail: inactive accounts go without a warning email; add one a month ahead, with an
// inactivityWarnedAt column, if users ask for it.
export async function purgeExpiredData(now = new Date()) {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const inactiveSince = ago(INACTIVE_ACCOUNT_RETENTION_DAYS);

  const [logs, sessions, tokens, accounts] = await prisma.$transaction([
    prisma.aIGenerationLog.deleteMany({ where: { createdAt: { lt: ago(LOG_RETENTION_DAYS) } } }),
    prisma.session.deleteMany({ where: { expires: { lt: now } } }),
    prisma.verificationToken.deleteMany({ where: { expires: { lt: now } } }),
    prisma.user.deleteMany({
      where: {
        role: 'STUDENT',
        lastLoginAt: { lt: inactiveSince },
        // A subscriber who reads the newsletter without logging in is still active.
        stripeSubscriptions: { none: { currentPeriodEnd: { gte: inactiveSince } } },
      },
    }),
  ]);

  return {
    logs: logs.count,
    sessions: sessions.count,
    tokens: tokens.count,
    accounts: accounts.count,
  };
}
