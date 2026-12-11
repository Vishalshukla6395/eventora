import { chromium } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { parse } from 'dotenv';
const env = parse(readFileSync('apps/api/.env'));
if (!env.DEMO_PASSWORD || env.SEED_DEMO !== 'true')
  throw new Error('Capture requires the dedicated local demonstration environment.');
mkdirSync('docs/screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://127.0.0.1:5173/login');
await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
await page.screenshot({ path: 'docs/screenshots/login.png', fullPage: true });
await page.getByLabel('Email address').fill('hello@eventora.demo');
await page.getByLabel('Password', { exact: false }).first().fill(env.DEMO_PASSWORD);
await page.getByRole('button', { name: 'Sign in to your workspace' }).click();
await page.getByRole('heading', { name: 'Overview', exact: true }).waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: 'docs/screenshots/dashboard.png', fullPage: true });
await page.getByRole('link', { name: 'Events', exact: true }).click();
await page.getByRole('heading', { name: 'Your events' }).waitFor();
await page.getByRole('heading', { name: 'Design Matters Summit', exact: true }).waitFor();
await page.screenshot({ path: 'docs/screenshots/events.png', fullPage: true });
await page.getByRole('heading', { name: 'Design Matters Summit', exact: true }).click();
await page.getByRole('link', { name: 'Landing page', exact: true }).waitFor();
const eventPath = new URL(page.url()).pathname;
for (const [path, selector, file] of [
  ['landing', 'Save page', 'landing-builder'],
  ['form', 'Save form', 'form-builder'],
  ['tickets', 'Add ticket category', 'tickets'],
  ['participants', 'Export CSV', 'participants'],
]) {
  await page.goto(`http://127.0.0.1:5173${eventPath}/${path}`);
  await page.getByRole('button', { name: selector, exact: true }).waitFor();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `docs/screenshots/${file}.png`, fullPage: true });
}
await page.goto('http://127.0.0.1:5173/event/design-matters-summit-demo');
await page.getByRole('heading', { name: 'Good design starts with a conversation.' }).waitFor();
await page.screenshot({ path: 'docs/screenshots/public-event.png', fullPage: true });
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({ path: 'docs/screenshots/public-mobile.png', fullPage: true });
await page.goto('http://127.0.0.1:5173/app');
await page.getByRole('heading', { name: 'Overview', exact: true }).waitFor();
await page.screenshot({ path: 'docs/screenshots/dashboard-mobile.png', fullPage: true });
await browser.close();
if (errors.length) throw new Error(errors.join('\n'));
console.info('Captured ten demonstration screenshots without browser runtime errors.');
