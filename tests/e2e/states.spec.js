import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

test('signup loader, dashboard skeleton, empty states and network recovery remain usable', async ({
  page,
}) => {
  let releaseSignup, releaseDashboard;
  const signupGate = new Promise((resolve) => {
    releaseSignup = resolve;
  });
  const dashboardGate = new Promise((resolve) => {
    releaseDashboard = resolve;
  });
  await page.route('**/api/v1/auth/signup', async (route) => {
    await signupGate;
    await route.continue();
  });
  await page.route('**/api/v1/dashboard', async (route) => {
    await dashboardGate;
    await route.continue();
  });
  await page.goto('/signup');
  await page.getByLabel('Organization name').fill('Empty workspace');
  await page
    .getByLabel('Email address')
    .fill(`states-${randomBytes(5).toString('hex')}@example.com`);
  await page.getByLabel('Phone number').fill('+919999999999');
  await page.getByLabel('Password', { exact: false }).first().fill(randomBytes(20).toString('hex'));
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Creating workspace…' })).toBeDisabled();
  releaseSignup();
  await expect(page.getByRole('status', { name: 'Loading content' })).toBeVisible();
  releaseDashboard();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No past events yet' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Your next gathering starts here' }),
  ).toBeVisible();
  await page.unroute('**/api/v1/dashboard');
  await page.route('**/api/v1/dashboard', (route) => route.abort('internetdisconnected'));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Try again', exact: true })).toBeVisible();
  await page.unroute('**/api/v1/dashboard');
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
});
