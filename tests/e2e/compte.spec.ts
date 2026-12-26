import { expect, test } from '@playwright/test';

import messages from '../../messages/fr.json';
import {
  createCourse,
  createSubscriber,
  createVerifiedUser,
  prisma,
  uniqueEmail,
} from './fixtures';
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

test('la connexion mene chaque role a son espace', async ({ page }) => {
  const adminEmail = uniqueEmail('admin');
  const studentEmail = uniqueEmail('etudiant');
  await createVerifiedUser(adminEmail, 'ADMIN');
  await createVerifiedUser(studentEmail);

  await signIn(page, studentEmail);
  await expect(page.getByTestId('nav-/dashboard')).toBeVisible();
  await expect(page.getByTestId('nav-/admin')).toHaveCount(0);

  await page.context().clearCookies();
  await signIn(page, adminEmail);
  await page.waitForURL('**/admin');
  await expect(page.getByTestId('nav-/admin/users')).toBeVisible();
  await expect(page.getByTestId('nav-/dashboard')).toHaveCount(0);

  await prisma.user.deleteMany({ where: { email: { in: [adminEmail, studentEmail] } } });
});

test('un administrateur n a pas d espace apprenant', async ({ page }) => {
  const email = uniqueEmail('admin');
  const slug = `cours-admin-${Date.now()}`;
  const user = await createVerifiedUser(email, 'ADMIN');
  const course = await createCourse(slug);
  const lesson = course.lessons[0];
  const quizId = course.quiz!.id;

  await signIn(page, email);
  for (const path of ['/dashboard', '/account', '/account/billing', `/cours/${slug}/quiz`]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin$/);
  }

  await page.goto(`/cours/${slug}/lecons/${lesson.id}`);
  await expect(page.getByTestId('lesson-complete')).toHaveCount(0);
  await page.goto('/newsletter');
  await expect(page.getByTestId('newsletter-subscribe')).toHaveCount(0);

  for (const path of [
    `/api/lessons/${lesson.id}/complete`,
    `/api/quizzes/${quizId}/submit`,
    '/api/stripe/checkout',
  ]) {
    expect((await page.request.post(path)).status(), path).toBe(403);
  }
  expect(await prisma.enrollment.count({ where: { userId: user.id } })).toBe(0);

  await prisma.course.delete({ where: { slug } });
  await prisma.user.deleteMany({ where: { email } });
});

test('un administrateur gere son compte depuis le back office', async ({ page }) => {
  const email = uniqueEmail('admin');
  const user = await createVerifiedUser(email, 'ADMIN');

  await signIn(page, email);
  await page.getByTestId('nav-/admin/account').click();
  await page.waitForURL('**/admin/account');
  await expect(page.getByTestId('account-billing')).toHaveCount(0);

  await page.getByTestId('profile-name').fill('Ada Martin');
  await page.getByTestId('profile-save').click();
  await expect(page.getByTestId('session-name')).toContainText('Ada');
  expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
    name: 'Ada Martin',
    role: 'ADMIN',
  });

  await page.getByTestId('logout').click();
  await page.waitForURL('**/login');
  await page.goto('/admin/account');
  await expect(page).toHaveURL(/\/login/);

  await prisma.user.deleteMany({ where: { email } });
});
