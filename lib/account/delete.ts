import Stripe from 'stripe';

import { prisma } from '@/lib/db';
import { ongoingSubscriptionWhere } from '@/lib/newsletter/state';
import { stripe } from '@/lib/stripe/client';

async function cancelSubscription(stripeSubscriptionId: string): Promise<void> {
  try {
    await stripe().subscriptions.cancel(stripeSubscriptionId);
  } catch (error) {
    const alreadyGone =
      error instanceof Stripe.errors.StripeError && error.code === 'resource_missing';
    if (!alreadyGone) throw error;
  }
}

export async function deleteAccount(userId: string): Promise<void> {
  const subscriptions = await prisma.stripeSubscription.findMany({
    where: { userId, ...ongoingSubscriptionWhere },
    select: { stripeSubscriptionId: true },
  });

  for (const { stripeSubscriptionId } of subscriptions) {
    await cancelSubscription(stripeSubscriptionId);
  }
  await prisma.user.delete({ where: { id: userId } });
}
