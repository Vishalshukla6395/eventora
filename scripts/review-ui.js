import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { parse } from 'dotenv';
import mongoose from 'mongoose';
import { EventModel } from '../apps/api/src/modules/events/event.model.js';
import { RegistrationModel } from '../apps/api/src/modules/registrations/registration.model.js';

const config = parse(readFileSync('apps/api/.env'));
const base = new URL(config.WEB_URL).origin;
if (
  config.SEED_DEMO !== 'true' ||
  !new URL(config.MONGODB_URI).pathname.endsWith('_demo') ||
  !['localhost', '127.0.0.1'].includes(new URL(base).hostname)
)
  throw new Error('UI review requires the local dedicated demo workspace.');
await mongoose.connect(config.MONGODB_URI);
const event = await EventModel.findOne({ slug: 'design-matters-summit-demo' }).lean();
const registration =
  event && (await RegistrationModel.findOne({ eventId: event._id }).select('+qrToken').lean());
await mongoose.disconnect();
if (!event) throw new Error('Run the demo seed first.');
const path = `/app/events/${event._id}`,
  output = '.local/ui-review';
mkdirSync(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: 'reduce',
});
const page = await context.newPage(),
  errors = [],
  results = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('dialog', (dialog) => dialog.accept());
async function review(name, url, ready) {
  if (url) await page.goto(base + url);
  await ready();
  await page.waitForLoadState('networkidle');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const overflows = [];
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const dimensions = await page.evaluate(() => ({
      width: innerWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    if (dimensions.scroll > dimensions.width) {
      overflows.push(dimensions);
      await page.screenshot({ path: `${output}/${name}-${width}-overflow.png`, fullPage: true });
    }
    if (width === 390 || width === 1440)
      await page.screenshot({
        path: `${output}/${name}-${width}.png`,
        fullPage: true,
        animations: 'disabled',
      });
  }
  const violations = axe.violations.map((value) => ({
    id: value.id,
    impact: value.impact,
    nodes: value.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
  }));
  results.push({ screen: name, violations, overflows });
  console.info(
    name,
    JSON.stringify({ violations: violations.map((value) => value.id), overflows }),
  );
}
const heading = (text) => () => page.getByRole('heading', { name: text, exact: true }).waitFor();
const button = (text) => () => page.getByRole('button', { name: text, exact: true }).waitFor();
try {
  await review('login', '/login', heading('Welcome back'));
  await review('signup', '/signup', heading('Create your workspace'));
  await review('admin-login', '/admin/login', heading('Sign in to the console'));
  await page.goto(base + '/login');
  await page.getByLabel('Email address').fill('hello@eventora.demo');
  await page.getByLabel('Password', { exact: false }).first().fill(config.DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Sign in to your workspace' }).click();
  await review('dashboard', null, heading('Overview'));
  await review('events', '/app/events', heading('Your events'));
  await review('organization', '/app/settings', button('Save profile'));
  await review('wizard-details', '/app/events/new', () => page.getByLabel('Event name').waitFor());
  await page.getByLabel('Event name').fill('Unsaved review draft');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await review('wizard-schedule', null, () => page.getByLabel('Starts at').waitFor());
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await review('wizard-media', null, () =>
    page.getByLabel('Event banner', { exact: true }).waitFor(),
  );
  await review('event-overview', path, heading('Event summary'));
  for (const [name, suffix, ready] of [
    ['event-details', 'details', button('Save changes')],
    ['landing-builder', 'landing', button('Save page')],
    ['form-builder', 'form', button('Save form')],
    ['tickets', 'tickets', button('Add ticket category')],
    ['participants', 'participants', button('Export CSV')],
    ['event-settings', 'settings', heading('Event settings')],
  ])
    await review(name, `${path}/${suffix}`, ready);
  await review('preview', `/app/preview/${event._id}`, () =>
    page.locator('.preview-banner').waitFor(),
  );
  await review('public-event', `/event/${event.slug}`, () =>
    page.locator('.public-landing h1').waitFor(),
  );
  if (registration)
    await review('confirmation', `/ticket/${registration.qrToken}`, heading('You’re on the list.'));
  await review('public-unavailable', '/event/does-not-exist', () =>
    page.getByText('This event is unavailable or not published').waitFor(),
  );
  await review('not-found', '/does-not-exist', () => page.locator('h1').waitFor());
  const credentials = readFileSync('.local/admin-access.txt', 'utf8');
  const email = /Email: (.+)/.exec(credentials)?.[1].trim(),
    password = /Password: (.+)/.exec(credentials)?.[1].trim();
  await page.goto(base + '/admin/login');
  await page.getByLabel('Admin email').fill(email);
  await page.getByLabel('Admin password').fill(password);
  await page.getByRole('button', { name: 'Sign in to administration' }).click();
  await review('admin-overview', null, heading('One view of the whole platform.'));
  for (const [section, title] of [
    ['organizations', 'Organizations'],
    ['events', 'Events'],
    ['audit', 'Audit trail'],
  ])
    await review(`admin-${section}`, `/admin/${section}`, heading(title));
} finally {
  const report = {
    scope:
      'Automated WCAG-tagged desktop axe checks, five viewport widths and local screenshots of each listed screen. Not a manual screen-reader conformance audit.',
    results,
    errors,
  };
  writeFileSync('docs/ui-review.json', JSON.stringify(report, null, 2) + '\n');
  // Only copy synthetic demo screens without bearer tickets into tracked documentation.
  for (const name of [
    'login',
    'dashboard',
    'events',
    'landing-builder',
    'form-builder',
    'participants',
    'admin-overview',
    'admin-organizations',
  ]) {
    try {
      copyFileSync(`${output}/${name}-1440.png`, `docs/screenshots/${name}.png`);
    } catch {
      /* An interrupted review still retains its report. */
    }
  }
  await browser.close();
}
if (errors.length || results.some((result) => result.violations.length || result.overflows.length))
  process.exitCode = 1;
