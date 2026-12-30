import { prisma } from '@/lib/db';
import { escapeHtml } from '@/lib/email/layout';

import {
  signStripeEvent,
  stripeEvent,
  type StripeEventType,
} from '../tests/fixtures/stripe/events';
import { MOCKS_URL, SITE_URL, STRIPE_MOCK_URL, STRIPE_WEBHOOK_SECRET } from './config';
import { button, json, notFound, page, redirect, type MockRequest, type Route } from './http';

const THIRTY_DAYS_S = 30 * 24 * 60 * 60;

type Checkout = {
  customer: string;
  userId: string;
  successUrl: string;
  cancelUrl: string;
};

const checkouts = new Map<string, Checkout>();
const portals = new Map<string, { customer: string; returnUrl: string }>();

// Like Stripe, each payment creates a new subscription: the portal acts on the latest one.
async function latestSubscriptionId(customer: string): Promise<string> {
  const { stripeSubscriptionId } = await prisma.stripeSubscription.findFirstOrThrow({
    where: { user: { stripeCustomerId: customer } },
    orderBy: { createdAt: 'desc' },
  });
  return stripeSubscriptionId;
}

function subscription(id: string, customer: string, overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    id,
    customer,
    status: 'active',
    cancel_at_period_end: false,
    start_date: now,
    items: {
      data: [
        {
          price: { id: process.env.STRIPE_PRICE_ID },
          current_period_start: now,
          current_period_end: now + THIRTY_DAYS_S,
        },
      ],
    },
    ...overrides,
  };
}

function invoice(subscriptionId: string, customer: string) {
  const now = Math.floor(Date.now() / 1000);
  return {
    customer,
    parent: { subscription_details: { subscription: subscriptionId } },
    lines: { data: [{ period: { start: now, end: now + THIRTY_DAYS_S } }] },
  };
}

async function emit(type: StripeEventType, object: Record<string, unknown>) {
  const now = Date.now();
  const event = stripeEvent(type, object, {
    id: `evt_mock_${type}_${now}`,
    created: Math.floor(now / 1000),
  });
  const { payload, signature } = signStripeEvent(event, STRIPE_WEBHOOK_SECRET);

  const response = await fetch(`${SITE_URL}/api/stripe/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': signature },
    body: payload,
  });
  console.info(`[stripe] ${type} -> ${response.status} ${await response.text()}`);
  if (!response.ok) throw new Error(`Webhook ${type} refusé : ${response.status}`);
}

async function forward({ path, headers, body }: MockRequest, method: Route['method'] = 'POST') {
  const response = await fetch(`${STRIPE_MOCK_URL}${path}`, {
    method,
    headers: {
      authorization: String(headers.authorization),
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: body || undefined,
  });
  return { status: response.status, object: (await response.json()) as { id: string } };
}

const PORTAL_ACTIONS: Record<
  string,
  { label: string; run: (id: string, customer: string) => Promise<unknown> }
> = {
  cancel: {
    label: "Résilier à l'échéance",
    run: (id, customer) =>
      emit(
        'customer.subscription.updated',
        subscription(id, customer, { cancel_at_period_end: true }),
      ),
  },
  resume: {
    label: "Reprendre l'abonnement",
    run: (id, customer) => emit('customer.subscription.updated', subscription(id, customer)),
  },
  end: {
    label: "Arriver à la fin de l'abonnement",
    run: (id, customer) =>
      emit('customer.subscription.deleted', subscription(id, customer, { status: 'canceled' })),
  },
  fail: {
    label: 'Faire échouer le prélèvement',
    run: (id, customer) => emit('invoice.payment_failed', invoice(id, customer)),
  },
  pay: {
    label: 'Réussir le prélèvement',
    run: (id, customer) => emit('invoice.payment_succeeded', invoice(id, customer)),
  },
};

export const stripeRoutes: Route[] = [
  {
    method: 'POST',
    pattern: /^\/v1\/checkout\/sessions$/,
    async handle(request) {
      const { status, object } = await forward(request);
      if (status !== 200) return json(object, status);

      const form = new URLSearchParams(request.body);
      checkouts.set(object.id, {
        customer: form.get('customer') ?? '',
        userId: form.get('client_reference_id') ?? '',
        successUrl: form.get('success_url') ?? SITE_URL,
        cancelUrl: form.get('cancel_url') ?? SITE_URL,
      });
      return json({ ...object, url: `${MOCKS_URL}/checkout/${object.id}` });
    },
  },
  {
    method: 'POST',
    pattern: /^\/v1\/billing_portal\/sessions$/,
    async handle(request) {
      const { status, object } = await forward(request);
      if (status !== 200) return json(object, status);

      const form = new URLSearchParams(request.body);
      portals.set(object.id, {
        customer: form.get('customer') ?? '',
        returnUrl: form.get('return_url') ?? SITE_URL,
      });
      return json({ ...object, url: `${MOCKS_URL}/portal/${object.id}` });
    },
  },
  {
    method: 'POST',
    pattern: /^\/v1\//,
    async handle(request) {
      const { status, object } = await forward(request);
      return json(object, status);
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/v1\/subscriptions\/([^/]+)$/,
    async handle(request) {
      const { status, object } = await forward(request, 'DELETE');
      if (status === 200) {
        await emit('customer.subscription.deleted', { id: request.params[0], status: 'canceled' });
      }
      return json(object, status);
    },
  },
  {
    method: 'GET',
    pattern: /^\/checkout\/([^/]+)$/,
    handle({ params: [id] }) {
      const checkout = checkouts.get(id);
      if (!checkout) return notFound();

      return page(
        'Paiement Stripe (simulé)',
        `<p><strong>Newsletter AIm</strong> : 2,99 € TTC par mois</p>
        <form method="post" action="/checkout/${escapeHtml(id)}/pay">
          <button>Payer 2,99 €</button>
        </form>
        <p><a href="${escapeHtml(checkout.cancelUrl)}">Annuler et revenir au site</a></p>`,
      );
    },
  },
  {
    method: 'POST',
    pattern: /^\/checkout\/([^/]+)\/pay$/,
    async handle({ params: [id] }) {
      const checkout = checkouts.get(id);
      if (!checkout) return notFound();

      const { customer, userId, successUrl } = checkout;
      const subscriptionId = `sub_mock_${id}`;
      await emit('checkout.session.completed', {
        id,
        customer,
        client_reference_id: userId,
        metadata: { userId },
        subscription: subscriptionId,
      });
      await emit('customer.subscription.created', subscription(subscriptionId, customer));
      await emit('invoice.payment_succeeded', invoice(subscriptionId, customer));
      return redirect(successUrl);
    },
  },
  {
    method: 'GET',
    pattern: /^\/portal\/([^/]+)$/,
    handle({ params: [id] }) {
      const portal = portals.get(id);
      if (!portal) return notFound();

      const actions = Object.entries(PORTAL_ACTIONS).map(([key, { label }]) =>
        button(`/portal/${id}/${key}`, label),
      );
      return page(
        'Portail client Stripe (simulé)',
        `${actions.join('')}<p><a href="${escapeHtml(portal.returnUrl)}">Revenir au site</a></p>`,
      );
    },
  },
  {
    method: 'POST',
    pattern: /^\/portal\/([^/]+)\/([a-z]+)$/,
    async handle({ params: [id, key] }) {
      const portal = portals.get(id);
      const action = PORTAL_ACTIONS[key];
      if (!portal || !action) return notFound();

      await action.run(await latestSubscriptionId(portal.customer), portal.customer);
      return redirect(portal.returnUrl);
    },
  },
];
