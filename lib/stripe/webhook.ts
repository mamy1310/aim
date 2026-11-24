import type Stripe from 'stripe';

import { prisma } from '@/lib/db';
import { generateToken } from '@/lib/auth/tokens';
import { sendDoubleOptInEmail, sendPaymentFailedEmail } from '@/lib/email/subscription-emails';

export type WebhookOutcome = { handled: boolean; reason?: string };

const UNKNOWN_CUSTOMER: WebhookOutcome = { handled: false, reason: 'client inconnu' };

function periodDates(subscription: Stripe.Subscription): { start: Date; end: Date } {
  const item = subscription.items?.data?.[0];
  const start = item?.current_period_start ?? subscription.start_date;
  const end = item?.current_period_end ?? subscription.start_date;

  return { start: new Date(start * 1000), end: new Date(end * 1000) };
}

const idOf = (reference: string | { id: string }): string =>
  typeof reference === 'string' ? reference : reference.id;

async function upsertSubscription(subscription: Stripe.Subscription) {
  const user = await prisma.user.findUnique({
    where: { stripeCustomerId: idOf(subscription.customer) },
  });
  if (!user) return null;

  const { start, end } = periodDates(subscription);
  const data = {
    status: subscription.status,
    stripePriceId: subscription.items.data[0]?.price.id ?? '',
    currentPeriodStart: start,
    currentPeriodEnd: end,
    cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
  };

  await prisma.stripeSubscription.upsert({
    where: { stripeSubscriptionId: subscription.id },
    update: data,
    create: { ...data, userId: user.id, stripeSubscriptionId: subscription.id },
  });

  return user;
}

async function startDoubleOptIn(user: { id: string; email: string }, subscribedAt: Date) {
  const existing = await prisma.newsletterSubscription.findUnique({ where: { userId: user.id } });

  // Older than the unsubscribe: a replay, not a new subscription.
  const restarts = existing?.unsubscribedAt && existing.unsubscribedAt < subscribedAt;
  if (existing && !restarts) return;

  const confirmToken = generateToken();
  await prisma.newsletterSubscription.upsert({
    where: { userId: user.id },
    update: { confirmToken, confirmed: false, confirmedAt: null, unsubscribedAt: null },
    create: { userId: user.id, confirmToken },
  });
  await sendDoubleOptInEmail(user.email, confirmToken);
}

// Stripe replays events, so every handler must be idempotent.
export async function handleStripeEvent(event: Stripe.Event): Promise<WebhookOutcome> {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.client_reference_id ?? session.metadata?.userId;

      if (!userId || !session.customer) return { handled: false, reason: 'session incomplete' };

      await prisma.user.update({
        where: { id: userId },
        data: { stripeCustomerId: idOf(session.customer) },
      });
      return { handled: true };
    }

    case 'customer.subscription.created': {
      const user = await upsertSubscription(event.data.object as Stripe.Subscription);
      if (!user) return UNKNOWN_CUSTOMER;

      await startDoubleOptIn(user, new Date(event.created * 1000));
      return { handled: true };
    }

    case 'customer.subscription.updated': {
      const user = await upsertSubscription(event.data.object as Stripe.Subscription);
      return user ? { handled: true } : UNKNOWN_CUSTOMER;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      await prisma.stripeSubscription.updateMany({
        where: { stripeSubscriptionId: subscription.id },
        data: { status: 'canceled' },
      });
      return { handled: true };
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      const subscriptionId = invoiceSubscriptionId(invoice);
      if (!subscriptionId) return { handled: false, reason: 'facture sans abonnement' };

      const record = await prisma.stripeSubscription.findUnique({
        where: { stripeSubscriptionId: subscriptionId },
        include: { user: { select: { email: true } } },
      });
      if (!record) return { handled: false, reason: 'abonnement inconnu' };

      await prisma.stripeSubscription.update({
        where: { id: record.id },
        data: { status: 'past_due' },
      });

      await sendPaymentFailedEmail(record.user.email);
      return { handled: true };
    }

    case 'invoice.payment_succeeded': {
      const invoice = event.data.object as Stripe.Invoice;
      const subscriptionId = invoiceSubscriptionId(invoice);
      if (!subscriptionId) return { handled: false, reason: 'facture sans abonnement' };

      const line = invoice.lines?.data?.[0];
      if (!line?.period) return { handled: false, reason: 'facture sans periode' };

      await prisma.stripeSubscription.updateMany({
        where: { stripeSubscriptionId: subscriptionId, status: { not: 'canceled' } },
        data: {
          status: 'active',
          currentPeriodStart: new Date(line.period.start * 1000),
          currentPeriodEnd: new Date(line.period.end * 1000),
        },
      });
      return { handled: true };
    }

    default:
      return { handled: false, reason: `evenement ignore : ${event.type}` };
  }
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const parent = invoice.parent as { subscription_details?: { subscription?: string } } | null;
  const fromParent = parent?.subscription_details?.subscription;
  if (fromParent) return fromParent;

  const legacy = (invoice as unknown as { subscription?: string | { id: string } }).subscription;
  return legacy ? idOf(legacy) : null;
}
