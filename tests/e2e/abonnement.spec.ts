import { expect, test } from '@playwright/test';

import { signStripeEvent, stripeEvent } from '../fixtures/stripe/events';
import { createVerifiedUser, prisma, uniqueEmail } from './fixtures';
import { signIn } from './utils';

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? 'whsec_dev_fake_secret';

test.describe('parcours abonnement', () => {
  test('le webhook signe cree l abonnement et le double opt-in', async ({ page, request }) => {
    const email = uniqueEmail('abonne');
    const user = await createVerifiedUser(email);
    const customerId = `cus_e2e_${user.id}`;
    await prisma.user.update({ where: { id: user.id }, data: { stripeCustomerId: customerId } });

    await signIn(page, email);
    await page.goto('/newsletter');
    await expect(page.getByTestId('newsletter-subscribe')).toBeVisible();

    await page.route('https://checkout.stripe.com/**', (route) =>
      route.fulfill({ body: 'Stripe' }),
    );
    await page.getByTestId('newsletter-subscribe').click();
    await expect(page.locator('input:invalid')).toHaveCount(1);
    await expect(page).toHaveURL(/\/newsletter$/);

    await page.getByTestId('checkout-terms').check();
    await page.getByTestId('newsletter-subscribe').click();
    await page.waitForURL('https://checkout.stripe.com/**');

    const now = Math.floor(Date.now() / 1000);
    const { payload, signature } = signStripeEvent(
      stripeEvent('customer.subscription.created', {
        id: `sub_e2e_${user.id}`,
        customer: customerId,
        items: {
          data: [
            {
              price: { id: 'price_e2e' },
              current_period_start: now,
              current_period_end: now + 2_600_000,
            },
          ],
        },
      }),
      WEBHOOK_SECRET,
    );

    const response = await request.post('/api/stripe/webhook', {
      headers: { 'stripe-signature': signature, 'content-type': 'application/json' },
      data: payload,
    });
    expect(response.ok()).toBeTruthy();

    const subscription = await prisma.newsletterSubscription.findUniqueOrThrow({
      where: { userId: user.id },
    });
    expect(subscription.confirmed).toBe(false);

    await page.goto('/account/billing');
    await expect(page.getByTestId('subscription-status-active')).toBeVisible();
    await expect(page.getByTestId('newsletter-state-waitingConfirmation')).toBeVisible();
    await expect(page.getByTestId('billing-subscribe')).toHaveCount(0);

    expect((await page.request.post('/api/stripe/checkout')).status()).toBe(409);

    await page.goto(`/api/newsletter/confirm/${subscription.confirmToken}`);
    await expect(page).toHaveURL(/confirmation=ok/);
    await expect(page.getByTestId('newsletter-state-receiving')).toBeVisible();

    await page.goto('/');
    await expect(page.getByTestId('newsletter-state-receiving')).toBeVisible();
    await expect(page.getByTestId('landing-subscribe')).toHaveCount(0);

    await page.goto('/dashboard');
    await expect(page.getByTestId('newsletter-state-receiving')).toBeVisible();
    await expect(page.getByTestId('nav-dot')).toBeVisible();
    await expect(page.getByTestId('recent-issues')).toBeVisible();

    await page.goto('/account');
    await page.getByTestId('account-billing').click();
    await expect(page.getByTestId('newsletter-state-receiving')).toBeVisible();

    await prisma.user.deleteMany({ where: { email } });
  });

  test('la session de paiement est creee et le client Stripe rattache au compte', async ({
    page,
  }) => {
    test.skip(!process.env.STRIPE_API_BASE, 'stripe-mock n est pas configure');

    const email = uniqueEmail('checkout');
    const user = await createVerifiedUser(email);

    await signIn(page, email);
    expect((await page.request.post('/api/stripe/checkout')).status()).toBe(400);

    const response = await page.request.post('/api/stripe/checkout', { data: { waiver: true } });
    expect(response.ok()).toBeTruthy();
    expect((await response.json()).url).toContain('http');

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.stripeCustomerId).toMatch(/^cus_/);

    await prisma.user.deleteMany({ where: { email } });
  });

  test('le checkout exige une adresse confirmee', async ({ page }) => {
    const email = uniqueEmail('nonverifie');
    const user = await createVerifiedUser(email);
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: null } });

    await signIn(page, email);
    const response = await page.request.post('/api/stripe/checkout');
    expect(response.status()).toBe(403);

    await prisma.user.deleteMany({ where: { email } });
  });

  test('une signature invalide est rejetee', async ({ request }) => {
    const response = await request.post('/api/stripe/webhook', {
      headers: { 'stripe-signature': 't=1,v1=faux', 'content-type': 'application/json' },
      data: JSON.stringify({ id: 'evt_faux', type: 'ping', data: { object: {} } }),
    });
    expect(response.status()).toBe(400);
  });
});
