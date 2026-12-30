import { beforeEach, describe, expect, it, vi } from 'vitest';
import Stripe from 'stripe';

import { prisma } from '@/lib/db';
import { handleStripeEvent } from '@/lib/stripe/webhook';
import { unsubscribe } from '@/lib/newsletter/subscription';
import { canReceiveNewsletter } from '@/lib/newsletter/recipients';
import { getNewsletterState } from '@/lib/newsletter/state';

import { signStripeEvent, stripeEvent } from '../fixtures/stripe/events';

const sentEmails: { to: string | string[]; subject: string; text: string }[] = [];

vi.mock('@/lib/email/send', () => ({
  sendEmail: vi.fn(async (message: { to: string; subject: string; text: string }) => {
    sentEmails.push(message);
  }),
  sendBatch: vi.fn(async () => undefined),
}));

const CUSTOMER = 'cus_test_1';
const SUBSCRIPTION = 'sub_test_1';
const PERIOD_END = 1_782_600_000;

async function seedUser(withCustomer = true) {
  return prisma.user.create({
    data: {
      email: 'abonnee@example.com',
      name: 'Lea',
      emailVerified: new Date(),
      stripeCustomerId: withCustomer ? CUSTOMER : null,
    },
  });
}

beforeEach(() => {
  sentEmails.length = 0;
});

describe('signature du webhook', () => {
  it('accepte une charge utile signee localement et refuse une signature invalide', () => {
    const stripe = new Stripe('sk_test_fake');
    const secret = 'whsec_test_fake_secret';
    const event = stripeEvent('invoice.payment_failed');

    const { payload, signature } = signStripeEvent(event, secret);
    expect(stripe.webhooks.constructEvent(payload, signature, secret).id).toBe(event.id);

    expect(() => stripe.webhooks.constructEvent(payload, 't=1,v1=faux', secret)).toThrow();
  });
});

describe('cycle de vie de l abonnement', () => {
  it('lie le client Stripe au compte a la fin du checkout', async () => {
    const user = await seedUser(false);

    const outcome = await handleStripeEvent(
      stripeEvent('checkout.session.completed', { client_reference_id: user.id }),
    );

    expect(outcome.handled).toBe(true);
    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.stripeCustomerId).toBe(CUSTOMER);
  });

  it('cree l abonnement, lance les envois et souhaite la bienvenue', async () => {
    const user = await seedUser();

    await handleStripeEvent(stripeEvent('customer.subscription.created'));

    const subscription = await prisma.stripeSubscription.findUniqueOrThrow({
      where: { stripeSubscriptionId: SUBSCRIPTION },
    });
    expect(subscription.status).toBe('active');
    expect(subscription.currentPeriodEnd.getTime()).toBe(PERIOD_END * 1000);

    const newsletter = await prisma.newsletterSubscription.findUniqueOrThrow({
      where: { userId: user.id },
    });
    expect(newsletter.confirmToken).toHaveLength(32);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe(user.email);
    expect(sentEmails[0].text).toContain('L221-28');
    expect(await canReceiveNewsletter(user.id)).toBe(true);
  });

  it('attend le paiement avant de souhaiter la bienvenue', async () => {
    const user = await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created', { status: 'incomplete' }));
    expect(sentEmails).toHaveLength(0);
    expect(await getNewsletterState(user.id)).toBe('paymentIssue');

    await handleStripeEvent(stripeEvent('invoice.payment_failed'));
    await handleStripeEvent(stripeEvent('invoice.payment_succeeded'));
    sentEmails.length = 0;
    await handleStripeEvent(stripeEvent('customer.subscription.updated'));
    await handleStripeEvent(stripeEvent('customer.subscription.updated'));
    expect(sentEmails).toHaveLength(1);
    expect(await getNewsletterState(user.id)).toBe('receiving');
  });

  it('garde le statut a jour quand la creation arrive apres la mise a jour', async () => {
    const user = await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.updated'));
    await handleStripeEvent(stripeEvent('customer.subscription.created', { status: 'incomplete' }));

    expect(await getNewsletterState(user.id)).toBe('receiving');
    expect(sentEmails).toHaveLength(1);
  });

  it('n envoie qu une bienvenue quand deux evenements arrivent en meme temps', async () => {
    await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created', { status: 'incomplete' }));

    await Promise.all([
      handleStripeEvent(stripeEvent('customer.subscription.updated')),
      handleStripeEvent(stripeEvent('customer.subscription.updated')),
    ]);
    expect(sentEmails).toHaveLength(1);
  });

  it('reste identique quand Stripe rejoue le meme evenement', async () => {
    await seedUser();
    const event = stripeEvent('customer.subscription.created');

    await handleStripeEvent(event);
    await handleStripeEvent(event);

    expect(await prisma.stripeSubscription.count()).toBe(1);
    expect(await prisma.newsletterSubscription.count()).toBe(1);
    expect(sentEmails).toHaveLength(1);
  });

  it('met a jour le statut et la periode', async () => {
    await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created'));
    await handleStripeEvent(
      stripeEvent('customer.subscription.updated', {
        status: 'past_due',
        cancel_at_period_end: true,
      }),
    );

    const subscription = await prisma.stripeSubscription.findUniqueOrThrow({
      where: { stripeSubscriptionId: SUBSCRIPTION },
    });
    expect(subscription.status).toBe('past_due');
    expect(subscription.cancelAtPeriodEnd).toBe(true);
  });

  it('annule l abonnement supprime', async () => {
    await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created'));
    await handleStripeEvent(stripeEvent('customer.subscription.deleted'));

    const subscription = await prisma.stripeSubscription.findUniqueOrThrow({
      where: { stripeSubscriptionId: SUBSCRIPTION },
    });
    expect(subscription.status).toBe('canceled');
  });

  it('passe en impaye et previent l utilisateur', async () => {
    const user = await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created'));
    sentEmails.length = 0;

    await handleStripeEvent(stripeEvent('invoice.payment_failed'));

    const subscription = await prisma.stripeSubscription.findUniqueOrThrow({
      where: { stripeSubscriptionId: SUBSCRIPTION },
    });
    expect(subscription.status).toBe('past_due');
    expect(sentEmails[0].to).toBe(user.email);
  });

  it('prolonge la periode couverte apres un paiement reussi', async () => {
    await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created'));

    await handleStripeEvent(stripeEvent('invoice.payment_succeeded'));

    const subscription = await prisma.stripeSubscription.findUniqueOrThrow({
      where: { stripeSubscriptionId: SUBSCRIPTION },
    });
    expect(subscription.currentPeriodStart.getTime()).toBe(PERIOD_END * 1000);
    expect(subscription.currentPeriodEnd.getTime()).toBeGreaterThan(PERIOD_END * 1000);
    expect(subscription.status).toBe('active');
  });

  it('ne reactive pas un abonnement termine quand une derniere facture est reglee', async () => {
    await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created'));
    await handleStripeEvent(stripeEvent('customer.subscription.deleted'));
    await handleStripeEvent(stripeEvent('invoice.payment_succeeded'));

    const subscription = await prisma.stripeSubscription.findUniqueOrThrow({
      where: { stripeSubscriptionId: SUBSCRIPTION },
    });
    expect(subscription.status).toBe('canceled');
  });

  it('ignore un evenement dont le client est inconnu', async () => {
    const outcome = await handleStripeEvent(stripeEvent('customer.subscription.created'));
    expect(outcome.handled).toBe(false);
    expect(await prisma.stripeSubscription.count()).toBe(0);
  });
});

describe('desabonnement', () => {
  it('arrete les envois sans toucher a l abonnement Stripe', async () => {
    const user = await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created'));
    const token = (
      await prisma.newsletterSubscription.findUniqueOrThrow({ where: { userId: user.id } })
    ).confirmToken;

    expect(await unsubscribe(token)).toBe(true);
    expect(await canReceiveNewsletter(user.id)).toBe(false);

    const subscription = await prisma.stripeSubscription.findUniqueOrThrow({
      where: { stripeSubscriptionId: SUBSCRIPTION },
    });
    expect(subscription.status).toBe('active');
  });

  it('relance les envois quand un desabonne se reabonne', async () => {
    const user = await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created'));
    const before = await prisma.newsletterSubscription.findUniqueOrThrow({
      where: { userId: user.id },
    });
    await unsubscribe(before.confirmToken);
    sentEmails.length = 0;

    await handleStripeEvent(stripeEvent('customer.subscription.created', { id: 'sub_test_2' }));

    expect(sentEmails).toHaveLength(1);
    expect(await canReceiveNewsletter(user.id)).toBe(true);
  });

  it('souhaite la bienvenue a chaque nouvel abonnement paye', async () => {
    await seedUser();
    await handleStripeEvent(stripeEvent('customer.subscription.created'));
    await handleStripeEvent(stripeEvent('customer.subscription.deleted'));
    await handleStripeEvent(stripeEvent('customer.subscription.created', { id: 'sub_test_2' }));

    expect(sentEmails).toHaveLength(2);
  });

  it('ne reabonne pas apres un rejeu ou un renouvellement', async () => {
    const user = await seedUser();
    const event = stripeEvent('customer.subscription.created');
    await handleStripeEvent(event);
    const { confirmToken } = await prisma.newsletterSubscription.findUniqueOrThrow({
      where: { userId: user.id },
    });
    await unsubscribe(confirmToken);
    sentEmails.length = 0;

    await handleStripeEvent(event);
    await handleStripeEvent(stripeEvent('customer.subscription.updated'));

    expect(await getNewsletterState(user.id)).toBe('unsubscribed');
    expect(sentEmails).toHaveLength(0);
  });

  it('decrit chaque etape de l abonnement', async () => {
    const user = await seedUser();
    expect(await getNewsletterState(user.id)).toBe('none');

    await handleStripeEvent(stripeEvent('customer.subscription.created'));
    expect(await getNewsletterState(user.id)).toBe('receiving');

    const { confirmToken } = await prisma.newsletterSubscription.findUniqueOrThrow({
      where: { userId: user.id },
    });

    await handleStripeEvent(stripeEvent('invoice.payment_failed'));
    expect(await getNewsletterState(user.id)).toBe('paymentIssue');

    await handleStripeEvent(stripeEvent('invoice.payment_succeeded'));
    expect(await getNewsletterState(user.id)).toBe('receiving');

    await unsubscribe(confirmToken);
    expect(await getNewsletterState(user.id)).toBe('unsubscribed');

    await handleStripeEvent(stripeEvent('customer.subscription.deleted'));
    expect(await getNewsletterState(user.id)).toBe('none');
  });

  it('refuse un jeton inconnu', async () => {
    expect(await unsubscribe('jeton-inconnu')).toBe(false);
  });
});
