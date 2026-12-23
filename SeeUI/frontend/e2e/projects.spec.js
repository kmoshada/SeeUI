import { expect, test } from '@playwright/test';

test('persists projects on the server across reloads and shares them', async ({ page }) => {
  const projectName = `E2E checkout ${Date.now()}`;
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();

  await page.getByRole('button', { name: 'Add Button', exact: true }).click();
  await page.getByRole('button', { name: /^projects$/i }).click();
  await page.getByLabel('Project name').fill(projectName);
  await page.getByRole('button', { name: 'Save project' }).click();
  await expect(page.getByText(/saved .*project server/i)).toBeVisible();

  await page.getByRole('button', { name: /close projects/i }).click();
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();

  await expect(page.getByText('0 widgets')).toBeVisible();
  await page.getByRole('button', { name: /^projects$/i }).click();
  await expect(page.getByRole('button', { name: `Load ${projectName}` })).toBeVisible();

  await page.getByRole('button', { name: `Share ${projectName}` }).click();
  const link = page.getByRole('link', { name: /open share link/i });
  await expect(link).toBeVisible();
  const shareUrl = await link.getAttribute('href');
  expect(shareUrl).toContain('?project=');

  await page.goto(shareUrl);
  await expect(page.getByText('1 widget')).toBeVisible();
});

test('loads a starter template from the backend', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^templates$/i }).click();
  await expect(page.getByRole('button', { name: /use login screen template/i })).toBeVisible();
  await page.getByRole('button', { name: /use login screen template/i }).click();
  await expect(page.getByText('Welcome back')).toBeVisible();
  await expect(page.getByText(/widgets?$/).first()).toBeVisible();
});
