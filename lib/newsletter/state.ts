import type { SessionUser } from '@/lib/auth/guards';
import { prisma } from '@/lib/db';
import type { Prisma } from '@/lib/generated/prisma/client';
import { ACTIVE_STATUSES, canReceiveNewsletter } from '@/lib/newsletter/recipients';

export type NewsletterState =
  'none' | 'paymentIssue' | 'waitingConfirmation' | 'unsubscribed' | 'receiving';

export type CtaState = 'anonymous' | 'unverified' | NewsletterState;

export const ongoingSubscriptionWhere = {
  status: { notIn: ['canceled', 'incomplete_expired'] },
} satisfies Prisma.StripeSubscriptionWhereInput;

export async function getNewsletterState(userId: string): Promise<NewsletterState> {
  if (await canReceiveNewsletter(userId)) return 'receiving';

  const [subscriptions, newsletter] = await Promise.all([
    prisma.stripeSubscription.findMany({
      where: { userId, ...ongoingSubscriptionWhere },
      select: { status: true },
    }),
    prisma.newsletterSubscription.findUnique({
      where: { userId },
      select: { unsubscribedAt: true },
    }),
  ]);

  if (subscriptions.length === 0) return 'none';
  if (!subscriptions.some(({ status }) => ACTIVE_STATUSES.includes(status))) return 'paymentIssue';
  return newsletter?.unsubscribedAt ? 'unsubscribed' : 'waitingConfirmation';
}

export async function getCtaState(user: SessionUser | null): Promise<CtaState> {
  if (!user) return 'anonymous';
  return user.emailVerified ? getNewsletterState(user.id) : 'unverified';
}
