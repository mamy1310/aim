import { expect, test } from '@playwright/test';

import messages from '../../messages/fr.json';
import { createSubscriber, createVerifiedUser, prisma, uniqueEmail } from './fixtures';
import { signIn } from './utils';

test('un abonne supprime son compte et se retrouve deconnecte', async ({ page }) => {
  test.skip(!process.env.STRIPE_API_BASE, 'stripe-mock n est pas configure');

  const email = uniqueEmail('suppression');
  await createSubscriber(email);

  await signIn(page, email);
  await page.goto('/account');
  await page.getByTestId('account-tab-data').click();
  await page.getByTestId('account-delete').click();
  await page.getByTestId('delete-continue').click();
  await expect(page.getByTestId('delete-confirm')).toBeDisabled();
  await page.getByTestId('delete-phrase').fill(messages.account.deleteModal.confirmPhrase);
  await page.getByTestId('delete-confirm').click();
  await page.waitForURL((url) => url.pathname === '/');

  expect(await prisma.user.count({ where: { email } })).toBe(0);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

test('seul un administrateur voit le lien vers l administration', async ({ page }) => {
  const adminEmail = uniqueEmail('admin');
  const studentEmail = uniqueEmail('etudiant');
  await createVerifiedUser(adminEmail, 'ADMIN');
  await createVerifiedUser(studentEmail);

  await signIn(page, studentEmail);
  await expect(page.getByTestId('nav-/dashboard')).toBeVisible();
  await expect(page.getByTestId('nav-/admin')).toHaveCount(0);

  await page.context().clearCookies();
  await signIn(page, adminEmail);
  await page.getByTestId('nav-/admin').click();
  await page.waitForURL('**/admin');

  await prisma.user.deleteMany({ where: { email: { in: [adminEmail, studentEmail] } } });
});
