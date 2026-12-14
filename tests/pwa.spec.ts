import { expect, test } from '@playwright/test';

test.use({ baseURL: 'http://127.0.0.1:4175' });

test('restores an active session after a fully offline reload', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.getByRole('button', { name: '开始今日训练' }).click();
  await page.getByRole('spinbutton', { name: '杠铃卧推 第 1 组重量', exact: true }).fill('42.5');
  await page.getByRole('button', { name: '完成杠铃卧推第 1 组', exact: true }).click();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('klimo-spotter-v1')!).active?.exercises[0].sets[0].done,
  );

  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole('spinbutton', { name: '杠铃卧推 第 1 组重量', exact: true }),
  ).toHaveValue('42.5');
  await expect(page.getByRole('button', { name: '撤销杠铃卧推第 1 组' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByRole('button', { name: '完成训练', exact: true }).click();
  await page.getByRole('button', { name: '保存训练', exact: true }).click();
  await expect(page.getByRole('heading', { name: '每一组，都算数。' })).toBeVisible();
  await page.getByRole('button', { name: '收好这份进步' }).click();
  await page.reload();
  await expect(page.locator('.recent-workout')).toContainText('425 kg');
});
