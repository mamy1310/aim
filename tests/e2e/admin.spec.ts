import { expect, test } from '@playwright/test';

import {
  E2E_FEED_URL,
  createDraftIssue,
  createSubscriber,
  createVerifiedUser,
  prisma,
  uniqueEmail,
} from './fixtures';
import { signIn } from './utils';

test('un administrateur edite un brouillon puis declenche l envoi', async ({ page }) => {
  const adminEmail = uniqueEmail('admin');
  const subscriberEmail = uniqueEmail('lecteur');
  await createVerifiedUser(adminEmail, 'ADMIN');
  await createSubscriber(subscriberEmail);
  const issue = await createDraftIssue();

  await signIn(page, adminEmail);
  await page.goto(`/admin/newsletter/issues/${issue.id}/edit`);

  await page.getByTestId('issue-intro').fill('Bonjour a toutes et a tous.');
  await page.getByTestId('issue-save').click();
  await expect(page.getByTestId('issue-success')).not.toBeEmpty();

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByTestId('issue-send').click();
  await expect(page.getByTestId('issue-sent')).toBeVisible();

  const sent = await prisma.newsletterIssue.findUniqueOrThrow({ where: { id: issue.id } });
  expect(sent.status).toBe('SENT');
  expect(sent.intro).toBe('Bonjour a toutes et a tous.');
  expect(sent.autoSent).toBe(false);
  expect(sent.recipientCount).toBeGreaterThanOrEqual(1);

  await page.goto('/admin/newsletter/issues');
  await expect(page.getByTestId(`issue-${issue.id}`)).toBeVisible();

  await prisma.newsletterIssue.delete({ where: { id: issue.id } });
  // Cascades to the article and its summary, which would count as the summary of the day.
  await prisma.newsletterSource.delete({ where: { rssUrl: E2E_FEED_URL } });
  await prisma.user.deleteMany({ where: { email: { in: [adminEmail, subscriberEmail] } } });
});
