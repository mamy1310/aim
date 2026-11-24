import { expect, test, type BrowserContext } from '@playwright/test';

import { PASSWORD, createCourse, createVerifiedUser, prisma, uniqueEmail } from './fixtures';
import { signIn } from './utils';

test.describe('parcours apprenant', () => {
  test('inscription, connexion, cours, quiz et attestation', async ({ page }) => {
    const email = uniqueEmail('apprenant');
    const slug = `cours-e2e-${Date.now()}`;
    const course = await createCourse(slug);

    await page.goto('/register');
    await page.getByTestId('auth-first-name').fill('Lea');
    await page.getByTestId('auth-last-name').fill('Bonnaire');
    await page.getByTestId('auth-email').fill(email);
    await page.getByTestId('auth-password').fill(PASSWORD);
    await page.getByTestId('auth-password-confirm').fill(PASSWORD);
    await page.getByTestId('auth-terms').check();
    await page.getByTestId('auth-submit').click();
    await page.waitForURL('**/dashboard');

    const token = await prisma.verificationToken.findFirstOrThrow({
      where: { identifier: `verify-email:${email}` },
    });
    await page.goto(`/verify-email/${token.token}`);
    await expect(page.getByTestId('verify-email-ok')).toBeVisible();

    await page.goto(`/cours/${slug}`);
    for (const lesson of course.lessons) {
      await page.goto(`/cours/${slug}/lecons/${lesson.id}`);
      await page.getByTestId('lesson-complete').click();
      await expect(page.getByTestId('lesson-completed')).toBeVisible();
    }

    await page.goto(`/cours/${slug}/quiz`);
    // Options are shuffled: the fixture's own answer is the only way to find the right one.
    await page.getByTestId('quiz-option').filter({ hasText: 'La bonne reponse' }).click();
    await page.getByTestId('quiz-submit').click();
    await expect(page.getByTestId('quiz-score')).toContainText('100');

    await page.getByTestId('quiz-badge-link').click();
    await expect(page).toHaveURL(/\/badge\//);
    await expect(page.getByTestId('badge-disclaimer')).toBeVisible();

    await prisma.user.deleteMany({ where: { email } });
    await prisma.course.delete({ where: { slug } });
  });

  test('les routes privees renvoient vers la connexion', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('un compte etudiant n atteint pas l administration', async ({ page }) => {
    const email = uniqueEmail('etudiant');
    await createVerifiedUser(email);

    await signIn(page, email);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/dashboard/);

    await prisma.user.deleteMany({ where: { email } });
  });

  // A soft navigation renders the page without its layout: the page must check the role itself.
  test('une requete RSC rejouee par un etudiant ne livre pas les comptes', async ({
    browser,
    page,
  }) => {
    const adminEmail = uniqueEmail('admin');
    const studentEmail = uniqueEmail('etudiant');
    await createVerifiedUser(adminEmail, 'ADMIN');
    await createVerifiedUser(studentEmail);

    await signIn(page, adminEmail);
    await page.goto('/admin');
    const navigation = page.waitForRequest(
      (request) =>
        request.url().includes('/admin/users') &&
        request.headers()['rsc'] === '1' &&
        !request.headers()['next-router-prefetch'],
    );
    await page.getByTestId('nav-/admin/users').click();
    const request = await navigation;
    const headers = Object.fromEntries(
      Object.entries(request.headers()).filter(
        ([name]) => name === 'rsc' || name.startsWith('next-'),
      ),
    );
    const replay = async (context: BrowserContext) =>
      (await context.request.get(request.url(), { headers, maxRedirects: 0 })).text();

    const student = await browser.newContext();
    await signIn(await student.newPage(), studentEmail);

    expect(await replay(page.context())).toContain(adminEmail);
    expect(await replay(student)).not.toContain(adminEmail);

    await student.close();
    await prisma.user.deleteMany({ where: { email: { in: [adminEmail, studentEmail] } } });
  });
});
