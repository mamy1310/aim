import { expect, test } from '@playwright/test';

import messages from '../../messages/fr.json';
import { createVerifiedUser, prisma, uniqueEmail } from './fixtures';
import { fillLogin, signIn } from './utils';

const PUBLIC_PAGES = [
  '/',
  '/cours',
  '/cours/comprendre-l-ia-generative',
  '/newsletter',
  '/mentions-legales',
  '/cgv',
  '/confidentialite',
  '/cookies',
  '/login',
  '/register',
  '/forgot-password',
];

const PRIVATE_PAGES = ['/dashboard', '/account', '/account/billing'];

const ADMIN_PAGES = [
  '/admin',
  '/admin/courses',
  '/admin/newsletter/issues',
  '/admin/newsletter/articles',
  '/admin/newsletter/sources',
  '/admin/users',
  '/admin/logs',
  '/admin/account',
];

const UNTRANSLATED = new RegExp(`\\b(${Object.keys(messages).join('|')})\\.[a-z]\\w+|\\bTODO\\b`);

test('chaque page s affiche traduite, sans erreur ni violation de la CSP', async ({ page }) => {
  const adminEmail = uniqueEmail('admin');
  const studentEmail = uniqueEmail('etudiant');
  await createVerifiedUser(adminEmail, 'ADMIN');
  await createVerifiedUser(studentEmail);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) {
      problems.push(`${page.url()} ${message.text()}`);
    }
  });

  async function check(path: string) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    expect(new URL(page.url()).pathname).toBe(path);
    expect(await page.locator('body').innerText(), path).not.toMatch(UNTRANSLATED);
  }

  for (const path of PUBLIC_PAGES) await check(path);
  await signIn(page, studentEmail);
  for (const path of PRIVATE_PAGES) await check(path);
  await page.context().clearCookies();
  await signIn(page, adminEmail);
  for (const path of ADMIN_PAGES) await check(path);

  expect(problems).toEqual([]);
  await prisma.user.deleteMany({ where: { email: { in: [adminEmail, studentEmail] } } });
});

test('les en-tetes de securite accompagnent chaque page', async ({ request }) => {
  const headers = (await request.get('/')).headers();

  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['content-security-policy']).toMatch(/script-src 'self' 'nonce-[^']+'/);
  expect(headers['content-security-policy']).not.toContain('unsafe-eval');
});

test('une page inconnue repond 404 en francais', async ({ page }) => {
  for (const path of ['/page-inconnue', '/badge/jeton-inconnu', '/cours/cours-inconnu']) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page.getByTestId('not-found-home')).toBeVisible();
  }
});

test('la connexion ramene a la page demandee, jamais vers un autre site', async ({ page }) => {
  const email = uniqueEmail('suite');
  await createVerifiedUser(email);

  await page.goto('/account/billing');
  await expect(page).toHaveURL(/\/login\?suite=/);
  await fillLogin(page, email);
  await page.waitForURL('**/account/billing');

  await page.context().clearCookies();
  await page.goto('/login?suite=//pirate.test');
  await fillLogin(page, email);
  await page.waitForURL('**/dashboard');

  await prisma.user.deleteMany({ where: { email } });
});

test('chaque visite prolonge la session', async ({ page }) => {
  const email = uniqueEmail('session');
  const user = await createVerifiedUser(email);
  await signIn(page, email);

  const inTenDays = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  await prisma.session.updateMany({ where: { userId: user.id }, data: { expires: inTenDays } });
  await page.context().addCookies(
    (await page.context().cookies()).map((cookie) => ({
      ...cookie,
      expires: Math.floor(inTenDays.getTime() / 1000),
    })),
  );
  await page.goto('/dashboard');

  const session = await prisma.session.findFirstOrThrow({ where: { userId: user.id } });
  expect(session.expires.getTime()).toBeGreaterThan(inTenDays.getTime());
  const cookie = (await page.context().cookies()).find(
    ({ value }) => value === session.sessionToken,
  );
  expect(cookie?.expires).toBeGreaterThan(inTenDays.getTime() / 1000);
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });

  await prisma.user.deleteMany({ where: { email } });
});

test('le menu reste accessible sur un petit ecran', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  await expect(page.getByTestId('nav-/cours')).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
