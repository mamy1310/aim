import { cache } from 'react';

import { prisma } from '@/lib/db';
import type { Prisma } from '@/lib/generated/prisma/client';

export type Recipient = {
  id: string;
  email: string;
  name: string | null;
  maxLevel: number | null;
  confirmToken: string;
};

// `maxLevel` holds the level the subscriber reads; null means the simplest article of the day.
// A missing level falls back to the closest one, the lower of the two when they are as close.
export function levelReceived(maxLevel: number | null, availableLevels: number[]): number {
  const wanted = maxLevel ?? 1;
  const [closest] = [...availableLevels].sort(
    (a, b) => Math.abs(a - wanted) - Math.abs(b - wanted) || a - b,
  );
  return closest;
}

export function filterRecipientsByLevel<T extends { maxLevel: number | null }>(
  subscribers: T[],
  articleLevel: number,
  availableLevels: number[],
): T[] {
  return subscribers.filter(
    ({ maxLevel }) => levelReceived(maxLevel, availableLevels) === articleLevel,
  );
}

export const ACTIVE_STATUSES = ['active', 'trialing'];

export const activeSubscriberWhere = {
  emailVerified: { not: null },
  newsletterSubscription: { confirmed: true, unsubscribedAt: null },
  stripeSubscriptions: { some: { status: { in: ACTIVE_STATUSES } } },
} satisfies Prisma.UserWhereInput;

// Cached per request: the layout and the page both ask for it.
export const canReceiveNewsletter = cache(
  async (userId: string): Promise<boolean> =>
    (await prisma.user.count({ where: { id: userId, ...activeSubscriberWhere } })) > 0,
);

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
