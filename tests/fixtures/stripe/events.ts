import Stripe from 'stripe';

import checkoutCompleted from './checkout.session.completed.json';
import subscriptionCreated from './customer.subscription.created.json';
import subscriptionDeleted from './customer.subscription.deleted.json';
import subscriptionUpdated from './customer.subscription.updated.json';
import paymentFailed from './invoice.payment_failed.json';
import paymentSucceeded from './invoice.payment_succeeded.json';

const FIXTURES = {
  'checkout.session.completed': checkoutCompleted,
  'customer.subscription.created': subscriptionCreated,
  'customer.subscription.updated': subscriptionUpdated,
  'customer.subscription.deleted': subscriptionDeleted,
  'invoice.payment_failed': paymentFailed,
  'invoice.payment_succeeded': paymentSucceeded,
};

export type StripeEventType = keyof typeof FIXTURES;

export function stripeEvent(
  type: StripeEventType,
  object: Record<string, unknown> = {},
  event: { id?: string; created?: number } = {},
): Stripe.Event {
  const fixture = FIXTURES[type];
  return {
    ...fixture,
    ...event,
    data: { object: { ...fixture.data.object, ...object } },
  } as unknown as Stripe.Event;
}

export function signStripeEvent(event: Stripe.Event, secret: string) {
  const payload = JSON.stringify(event);
  const signature = new Stripe('sk_test_fake').webhooks.generateTestHeaderString({
    payload,
    secret,
  });
  return { payload, signature };
}
