import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: /seeui/i })).toBeVisible();
});

test('adds widgets and generates accessible React code', async ({ page }) => {
  await page.getByRole('button', { name: 'Add Button', exact: true }).click();
  await page.getByRole('button', { name: 'Add Label', exact: true }).click();
  await expect(page.getByText('2 widgets')).toBeVisible();

  await page.locator('.target-pill', { hasText: 'React' }).click();
  await page.getByRole('button', { name: /generate react/i }).click();
  await expect(page.getByRole('tab', { name: 'App.jsx' })).toBeVisible();
  await expect(page.locator('.code-block')).toContainText('<button');
  await expect(page.locator('.code-block')).toContainText('Generated screen');
});
