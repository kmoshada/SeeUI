import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: /seeui/i })).toBeVisible();
});

test('multi-selects, aligns, groups and ungroups layers', async ({ page }) => {
  await page.getByRole('button', { name: 'Add Button', exact: true }).click();
  await page.getByRole('button', { name: 'Add Label', exact: true }).click();
  await page.getByRole('tab', { name: /layers/i }).click();

  await page.getByRole('button', { name: 'Select Button layer' }).click();
  await page
    .getByRole('button', { name: 'Select Label layer' })
    .click({ modifiers: ['Shift'] });

  await expect(page.getByRole('heading', { name: 'Multi-selection' })).toBeVisible();
  await expect(page.getByText('2 selected')).toBeVisible();

  await page.getByRole('button', { name: 'Align left' }).click();
  await page.getByRole('button', { name: 'Group selection' }).click();
  await expect(page.getByText('2 layers')).toBeVisible();

  await page.getByRole('button', { name: 'Ungroup' }).click();
  await expect(page.getByText('2 layers')).toHaveCount(0);
});

test('supports undo/redo, copy/paste, preview and canvas resizing', async ({ page }) => {
  await page.getByRole('button', { name: 'Add Button', exact: true }).click();
  await expect(page.getByText('1 widget')).toBeVisible();

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('0 widgets')).toBeVisible();
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(page.getByText('1 widget')).toBeVisible();

  await page.locator('.canvas-item').click();
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  await expect(page.getByText('2 widgets')).toBeVisible();

  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByRole('button', { name: 'Exit preview' })).toBeVisible();
  await page.getByRole('button', { name: 'Exit preview' }).click();

  await page.getByLabel('Canvas width').fill('1280');
  await page.getByLabel('Canvas height').fill('720');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('1280 × 720')).toBeVisible();
});

test('selects widgets with a canvas marquee and deletes the selection', async ({ page }) => {
  await page.getByRole('button', { name: 'Add Button', exact: true }).click();
  await page.getByRole('button', { name: 'Add Label', exact: true }).click();

  const stage = page.locator('.canvas-stage');
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 30, box.y + 460, { steps: 8 });
  await page.mouse.up();

  await expect(page.getByRole('heading', { name: 'Multi-selection' })).toBeVisible();
  await expect(page.getByText('2 selected')).toBeVisible();

  await page.keyboard.press('Delete');
  await expect(page.getByText('0 widgets')).toBeVisible();
});
