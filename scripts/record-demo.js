import { chromium, expect } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { randomBytes } from 'node:crypto';

const config = parse(readFileSync('apps/api/.env'));
if (
  config.SEED_DEMO !== 'true' ||
  !new URL(config.MONGODB_URI).pathname.endsWith('_demo') ||
  config.SMTP_HOST ||
  !['127.0.0.1', 'localhost'].includes(new URL(config.WEB_URL).hostname)
)
  throw new Error('Recording requires the local demo database with external SMTP disabled.');
const output = '.local/demo-video',
  base = new URL(config.WEB_URL).origin;
mkdirSync(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  recordVideo: { dir: output, size: { width: 1440, height: 1000 } },
  reducedMotion: 'reduce',
});
const page = await context.newPage(),
  video = page.video(),
  started = Date.now();
const errors = [];
let completed = false;
page.on('pageerror', (error) => errors.push(error.message));
const email = `walkthrough-${randomBytes(5).toString('hex')}@demo.invalid`,
  password = randomBytes(24).toString('base64url');
const eventName = 'The Creative Exchange';
async function caption(title, text, seconds = 12) {
  await page.evaluate(
    ({ title, text }) => {
      let panel = document.querySelector('#walkthrough-caption');
      if (!panel) {
        panel = document.createElement('aside');
        panel.id = 'walkthrough-caption';
        panel.setAttribute('aria-hidden', 'true');
        panel.style.cssText =
          'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);width:min(1000px,90vw);padding:16px 24px;background:#171425f2;color:#fff;border:1px solid #ffffff30;border-radius:12px;z-index:99999;box-shadow:0 12px 40px #17142530;pointer-events:none;font:14px/1.5 system-ui';
        document.body.append(panel);
      }
      panel.replaceChildren();
      const heading = document.createElement('strong');
      heading.textContent = title;
      heading.style.cssText = 'display:block;color:#d4cdff;margin-bottom:4px';
      const body = document.createElement('span');
      body.textContent = text;
      panel.append(heading, body);
    },
    { title, text },
  );
  console.info(title);
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  await page.evaluate(() => document.querySelector('#walkthrough-caption')?.remove());
}
const button = (name) => page.getByRole('button', { name, exact: true });
const link = (name) => page.getByRole('link', { name, exact: true });
try {
  await page.goto(base + '/signup');
  await caption(
    '01 / Organization signup',
    'Each organization receives an isolated workspace. Logo and description are available during signup and in profile settings.',
  );
  await page.getByLabel('Organization name').fill('Creative Exchange Studio');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Phone number').fill('+919999999999');
  await page.getByLabel('Password', { exact: false }).first().fill(password);
  await button('Create workspace').click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await caption(
    '02 / Your organization workspace',
    'Counts, upcoming and past events, recent registrations and the activity chart come from the database. This new workspace starts empty.',
  );
  await link('Create event').first().click();
  await page.getByLabel('Event name').fill(eventName);
  await page
    .getByLabel('Description', { exact: true })
    .fill('A day of practical ideas, thoughtful conversations and creative connections.');
  await page.getByLabel('Venue & address').fill('The Exchange Studio, Bengaluru');
  await caption(
    '03 / A guided event setup',
    'The three-step wizard separates essentials, schedule and media. Events can be saved as drafts before they are ready to publish.',
  );
  await button('Continue').click();
  const starts = new Date(Date.now() + 14 * 86400000);
  starts.setUTCHours(9, 0, 0, 0);
  const ends = new Date(starts.getTime() + 8 * 3600000);
  await page.getByLabel('Starts at').fill(starts.toISOString().slice(0, 16));
  await page.getByLabel('Ends at').fill(ends.toISOString().slice(0, 16));
  await caption(
    '04 / Schedule and organizer',
    'Time is stored in UTC with an event display timezone. Organizer details and contact information are validated before publication.',
  );
  await button('Continue').click();
  await page.getByLabel('Overall event capacity').fill('80');
  await caption(
    '05 / Media and event capacity',
    'Add a banner, logo, gallery and promotional video link. Cloudinary uploads require provider credentials; HTTPS image URLs are also supported.',
  );
  await button('Create event').click();
  await expect(page.getByRole('heading', { name: eventName, exact: true })).toBeVisible();
  const eventPath = new URL(page.url()).pathname;
  await link('Landing page').click();
  await button('Theme & appearance').click();
  await page.getByRole('button', { name: /The Gathering/ }).click();
  await page.getByLabel('Brand accent').fill('#485c40');
  await button('Save page').click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await caption(
    '06 / A page with your identity',
    'Choose Conference or Gathering, adjust colors and typography, and preview the same renderer used by the public event page.',
  );
  await button('Hero').click();
  await page.getByLabel('Title', { exact: true }).fill('Good ideas deserve good company.');
  await button('Save page').click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await button('Add section').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Speakers & guests' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Mira Shah');
  await page.getByLabel('Role', { exact: true }).fill('Design director');
  await page.getByRole('button', { name: 'Move item 7 up' }).click();
  await button('Save page').click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await caption(
    '07 / Flexible sections',
    'Ten section types support event content, schedules, speakers, sponsors, venue, FAQs and contacts. Drag, use the keyboard, or move sections with the arrow controls.',
  );
  await link('Registration form').click();
  await button('Add field').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Company', exact: true }).click();
  await page.getByLabel('Required field').check();
  await page.getByLabel('Min length').fill('2');
  await button('Save form').click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await caption(
    '08 / Questions that fit the event',
    'Build typed questions, set mandatory fields and configure options or length/number ranges. The browser and API validate against the stored form definition.',
  );
  await button('Add field').click();
  await page.getByRole('dialog').getByRole('button', { name: 'File upload', exact: true }).click();
  await page.getByLabel('Field label').fill('Portfolio document');
  await button('Save form').click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await caption(
    '09 / Private file questions',
    'File fields support PDF and common image formats with per-field size limits. Submitted attachments stay private to the owning workspace.',
  );
  await link('Tickets').click();
  for (const [name, count] of [
    ['General admission', '60'],
    ['Student pass', '20'],
  ]) {
    await button('Add ticket category').click();
    await page.getByLabel('Category name', { exact: false }).fill(name);
    await page.getByLabel('Number of seats', { exact: false }).fill(count);
    await button('Save ticket category').click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  await caption(
    '10 / Free tickets, real limits',
    'Both ticket categories are free. Category capacity and the overall event limit are enforced together in a MongoDB transaction. Opening and closing dates are available below.',
  );
  await button('Publish event').click();
  await expect(link('View event')).toBeVisible();
  const publicPath = await link('View event').getAttribute('href');
  await caption(
    '11 / Publish and share',
    'Publishing checks the essential details, form and tickets. The public URL works without an organizer login. Unpublishing and registration closure are separate controls.',
  );
  await context.clearCookies();
  await page.goto(base + publicPath);
  await expect(
    page.getByRole('heading', { name: 'Good ideas deserve good company.' }),
  ).toBeVisible();
  await caption(
    '12 / The visitor experience',
    'The public page preserves the chosen theme and sections. Visitors can see remaining seats, choose a category and register without creating an account.',
  );
  await page.getByLabel('Full name', { exact: false }).fill('Alex Rivera');
  await page
    .getByLabel('Email address', { exact: false })
    .fill(`visitor-${randomBytes(4).toString('hex')}@demo.invalid`);
  await page.getByLabel('Company', { exact: false }).fill('Studio Tomorrow');
  await page.getByLabel('Portfolio document').setInputFiles({
    name: 'portfolio.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n'),
  });
  await expect(page.getByRole('status').filter({ hasText: 'portfolio.pdf' })).toBeVisible();
  await page.getByLabel('Company', { exact: false }).scrollIntoViewIfNeeded();
  await caption(
    '13 / Validate and submit',
    'Required questions, custom rules and file validation apply on both client and server. Upload references are bound to this browser, event and field.',
  );
  await button('Confirm my registration').click();
  await expect(page.getByRole('heading', { name: 'You’re on the list.' })).toBeVisible();
  const downloaded = page.waitForEvent('download');
  await link('Download ticket').click();
  await (await downloaded).saveAs(`${output}/sample-ticket.svg`);
  await caption(
    '14 / Confirmation and QR ticket',
    'The registration ID, chosen category and downloadable QR ticket are saved. External SMTP is disabled for this recording, so the screen accurately reports unavailable email delivery.',
  );
  await page.goto(base + '/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: false }).first().fill(password);
  await button('Sign in to your workspace').click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.goto(base + eventPath + '/participants');
  await page.getByRole('button', { name: 'Alex Rivera', exact: true }).click();
  await caption(
    '15 / Complete participant details',
    'Historical question labels and answers remain intact after form edits. Attachments download only through an authenticated, tenant-scoped endpoint.',
  );
  await button('Close dialog').click();
  const csv = page.waitForEvent('download');
  await button('Export CSV').click();
  await (await csv).saveAs(`${output}/participants.csv`);
  await caption(
    '16 / Search, filter and export',
    'Search by name, email or phone; filter category and registration dates. CSV streams all matching rows independently of the current page and protects spreadsheet formula cells.',
  );
  await page.goto(base + eventPath);
  await expect(page.getByRole('heading', { name: 'Ticket breakdown' })).toBeVisible();
  await caption(
    '17 / Event analytics',
    'The overview now shows one actual registration, remaining seats, ticket allocation and a 30-day activity chart. No dashboard metrics are fabricated.',
  );
  completed = true;
  console.info('Core walkthrough recorded.');
} finally {
  await context.close();
  await video.saveAs('.local/eventora-demo.webm');
  await browser.close();
  const report = {
    recordedAt: new Date().toISOString(),
    status: completed ? 'complete' : 'interrupted',
    durationSeconds: Math.round((Date.now() - started) / 1000),
    format: 'WebM, 1440x1000, captioned, no audio',
    path: '.local/eventora-demo.webm',
    externalSMTP: 'disabled',
    browserErrors: errors,
  };
  writeFileSync('docs/demo-recording.json', JSON.stringify(report, null, 2) + '\n');
}
if (errors.length)
  throw new Error('The recording contained browser errors. See docs/demo-recording.json.');
