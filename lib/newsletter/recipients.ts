import { prisma } from '@/lib/db';
import type { Prisma } from '@/lib/generated/prisma/client';

export type Recipient = {
  id: string;
  email: string;
  name: string | null;
  maxLevel: number | null;
  confirmToken: string;
};

export function filterRecipientsByLevel<T extends { maxLevel: number | null }>(
  subscribers: T[],
  articleLevel: number,
): T[] {
  return subscribers.filter(
    (subscriber) => subscriber.maxLevel === null || subscriber.maxLevel >= articleLevel,
  );
}

export const ACTIVE_STATUSES = ['active', 'trialing'];

export const activeSubscriberWhere = {
  emailVerified: { not: null },
  newsletterSubscription: { confirmed: true, unsubscribedAt: null },
  stripeSubscriptions: { some: { status: { in: ACTIVE_STATUSES } } },
} satisfies Prisma.UserWhereInput;

export async function canReceiveNewsletter(userId: string): Promise<boolean> {
  return (await prisma.user.count({ where: { id: userId, ...activeSubscriberWhere } })) > 0;
}

export async function listNewsletterRecipients(): Promise<Recipient[]> {
  const users = await prisma.user.findMany({
    where: activeSubscriberWhere,
    select: {
      id: true,
      email: true,
      name: true,
      newsletterSubscription: { select: { maxLevel: true, confirmToken: true } },
    },
  });

  return users.map((user) => ({
    id: user.id,
    email: user.email,
    name: user.name,
    maxLevel: user.newsletterSubscription?.maxLevel ?? null,
    confirmToken: user.newsletterSubscription?.confirmToken ?? '',
  }));
}
