import { expect, test } from '@playwright/test';

test('record sets, resume after refresh, manage rest, and save real history', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '今天，也为自己练一场.' })).toBeVisible();
  await expect(page.locator('body')).not.toHaveJSProperty('scrollWidth', 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('button', { name: '开始今日训练' }).click();
  await page.getByRole('spinbutton', { name: '杠铃卧推 第 1 组重量', exact: true }).fill('42.5');
  await page.getByRole('spinbutton', { name: '杠铃卧推 第 1 组次数', exact: true }).fill('8');
  await page.getByRole('button', { name: '完成杠铃卧推第 1 组', exact: true }).click();
  await expect(page.getByRole('button', { name: '撤销杠铃卧推第 1 组' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  if (testInfo.project.name === 'mobile') await page.locator('.mobile-rest').click();
  await page
    .getByRole('button', { name: '暂停计时', exact: true })
    .filter({ visible: true })
    .click();
  await expect(
    page.getByRole('button', { name: '继续计时', exact: true }).filter({ visible: true }),
  ).toBeVisible();
  if (testInfo.project.name === 'mobile')
    await page.getByRole('button', { name: '关闭弹窗' }).click();
  await page.reload();
  await expect(
    page.getByRole('spinbutton', { name: '杠铃卧推 第 1 组重量', exact: true }),
  ).toHaveValue('42.5');
  await expect(
    page.getByRole('spinbutton', { name: '杠铃卧推 第 1 组重量', exact: true }),
  ).toBeDisabled();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('klimo-spotter-v1')!).rest.endAt),
  ).toBeNull();
  await page.getByRole('button', { name: '添加动作', exact: true }).first().click();
  await page.getByRole('textbox', { name: '搜索动作' }).fill('不存在的动作');
  await expect(page.getByText('没有找到？在下方添加自己的动作。')).toBeVisible();
  await page.getByLabel('或者，添加自定义动作').fill('壶铃摆动');
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await expect(page.getByRole('heading', { name: '壶铃摆动', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '完成训练', exact: true }).click();
  await page.getByRole('button', { name: '保存训练', exact: true }).click();
  await expect(page.getByRole('heading', { name: '每一组，都算数。' })).toBeVisible();
  await expect(page.locator('.summary-stats')).toContainText('340');
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem('klimo-spotter-v1')!));
  expect(data.active).toBeNull();
  expect(data.history).toHaveLength(1);
  expect(data.history[0].exercises).toHaveLength(1);
  expect(data.history[0].exercises[0].sets).toHaveLength(1);
  await page.getByRole('button', { name: '收好这份进步' }).click();
  await page.reload();
  await expect(page.locator('.recent-workout')).toContainText('340 kg');
  expect(errors).toEqual([]);
});

test('validates input and lets users cancel destructive actions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '开始今日训练' }).click();
  const weight = page.getByRole('spinbutton', { name: '杠铃卧推 第 1 组重量', exact: true });
  await weight.fill('-5');
  await page.getByRole('button', { name: '完成杠铃卧推第 1 组', exact: true }).click();
  await expect(page.getByRole('button', { name: '完成训练', exact: true })).toBeDisabled();
  await expect(page.getByRole('status')).toContainText('请填写有效重量');
  await weight.fill('0');
  await page.getByRole('button', { name: '完成杠铃卧推第 1 组', exact: true }).click();
  await expect(page.getByRole('button', { name: '完成训练', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: '放弃本次训练' }).click();
  await page.getByRole('button', { name: '继续训练', exact: true }).click();
  await expect(weight).toHaveValue('0');
  await page.getByRole('button', { name: '移除杠铃卧推', exact: true }).click();
  await page.getByRole('button', { name: '保留动作', exact: true }).click();
  await expect(weight).toBeVisible();
});

test('exports records and rejects invalid backup files without overwriting current data', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '打开偏好设置' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出备份', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/^klimo-backup-/);
  await page.getByLabel('导入 Klimo 备份').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":1,"history":["invalid"]}'),
  });
  await expect(page.getByRole('status')).toContainText('无法导入');
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('klimo-spotter-v1')!).history),
  ).toHaveLength(0);
});
