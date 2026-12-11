import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

// Vite binds IPv4; keep localhost on that same listener if another app uses IPv6.
test.use({ launchOptions: { args: ['--host-resolver-rules=MAP localhost 127.0.0.1'] } });

test('localhost supports signup and session refresh through the Vite proxy', async ({ page }) => {
  await page.goto('http://localhost:5174/signup');
  await page.getByLabel('Organization name', { exact: false }).fill('Local Collective');
  await page
    .getByLabel('Email address', { exact: false })
    .fill(`local-${randomBytes(5).toString('hex')}@example.com`);
  await page.getByLabel('Phone number', { exact: false }).fill('+919999999999');
  await page
    .getByLabel('Password', { exact: false })
    .first()
    .fill(randomBytes(18).toString('base64url'));
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  expect(new URL(page.url()).hostname).toBe('localhost');
  const other = await page.context().newPage();
  for (let index = 0; index < 3; index += 1) {
    await Promise.all([page.reload(), other.goto('http://localhost:5174/app')]);
    await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
    await expect(other.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  }
  await other.close();
});
