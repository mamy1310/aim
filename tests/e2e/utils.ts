import type { Page } from '@playwright/test';

import { PASSWORD } from './fixtures';

export async function fillLogin(page: Page, email: string) {
  await page.getByTestId('auth-email').fill(email);
  await page.getByTestId('auth-password').fill(PASSWORD);
  await page.getByTestId('auth-submit').click();
}

export async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await fillLogin(page, email);
  await page.waitForURL(/\/(dashboard|admin)$/);
}
