import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';

const password = 'Isolated-browser-test-password-99';
const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n');
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOI8LgJAAJ1AXrGrOCkAAAAAElFTkSuQmCC',
  'base64',
);
test('file registration, gallery, video, private download, admin moderation and audit work end to end', async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const name = `Verified Studio ${randomBytes(3).toString('hex')}`,
    eventName = `Gallery Summit ${randomBytes(3).toString('hex')}`;
  await page.goto('/signup');
  await page.getByLabel('Organization name').fill(name);
  await page
    .getByLabel('Email address')
    .fill(`bonus-${randomBytes(5).toString('hex')}@example.com`);
  await page.getByLabel('Phone number').fill('+919999999999');
  await page.getByLabel('Password', { exact: false }).first().fill(password);
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Create event', exact: true }).first().click();
  await page.getByLabel('Event name').fill(eventName);
  await page.getByLabel('Venue & address').fill('Studio, Bengaluru');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Starts at').fill('2030-05-20T10:00');
  await page.getByLabel('Ends at').fill('2030-05-20T18:00');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  const brandingUrls = [];
  for (const label of ['Event banner', 'Event logo']) {
    const image = page
      .locator('.image-field')
      .filter({ has: page.getByLabel(label, { exact: true }) });
    await image
      .locator('input[type="file"]')
      .setInputFiles({ name: 'branding.png', mimeType: 'image/png', buffer: png });
    await expect(page.getByLabel(label, { exact: true })).toHaveValue(
      /^\/api\/v1\/media\/assets\/[a-f0-9]{64}$/,
    );
    brandingUrls.push(await page.getByLabel(label, { exact: true }).inputValue());
  }
  await page.getByRole('button', { name: 'Add gallery image', exact: true }).click();
  const firstImage = page
    .locator('.image-field')
    .filter({ has: page.getByLabel('Gallery image 1', { exact: true }) });
  await firstImage
    .locator('input[type="file"]')
    .setInputFiles({ name: 'artwork.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByLabel('Gallery image 1', { exact: true })).toHaveValue(
    /^\/api\/v1\/media\/assets\/[a-f0-9]{64}$/,
  );
  const firstUrl = await page.getByLabel('Gallery image 1', { exact: true }).inputValue();
  await page.getByLabel('Image 1 description').fill('A creative workshop');
  await page
    .getByLabel('Promotional video link')
    .fill('https://www.youtube.com/watch?v=eventora-demo');
  await page.getByRole('button', { name: 'Add gallery image', exact: true }).click();
  const secondImage = page
    .locator('.image-field')
    .filter({ has: page.getByLabel('Gallery image 2', { exact: true }) });
  await secondImage
    .locator('input[type="file"]')
    .setInputFiles({ name: 'second.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByLabel('Gallery image 2', { exact: true })).toHaveValue(
    /^\/api\/v1\/media\/assets\/[a-f0-9]{64}$/,
  );
  await page.getByLabel('Image 2 description').fill('The community in conversation');
  await page.getByRole('button', { name: 'Create event', exact: true }).click();
  await expect(page.getByRole('heading', { name: eventName, exact: true })).toBeVisible();
  const eventPath = new URL(page.url()).pathname;
  await page.getByRole('link', { name: 'Registration form', exact: true }).click();
  await page.getByRole('button', { name: 'Add field', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'File upload', exact: true }).click();
  await page.getByLabel('Field label').fill('Membership proof');
  await page.getByLabel('Required field').check();
  await page.getByLabel('Maximum file size (MB)').fill('1');
  await page.getByRole('button', { name: 'Save form', exact: true }).click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page.getByRole('button', { name: 'Add ticket category', exact: true }).click();
  await page.getByLabel('Category name', { exact: false }).fill('Community');
  await page.getByLabel('Number of seats', { exact: false }).fill('20');
  await page.getByRole('button', { name: 'Save ticket category', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Community', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Publish event', exact: true }).click();
  const publicPath = await page
    .getByRole('link', { name: 'View event', exact: true })
    .getAttribute('href');
  const visitor = await browser.newContext();
  const publicPage = await visitor.newPage();
  await publicPage.goto(`http://127.0.0.1:5174${publicPath}`);
  for (const url of brandingUrls) {
    const image = publicPage.locator(`img[src="${url}"]`).first();
    await expect(image).toBeVisible();
    await expect
      .poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);
  }
  await expect(publicPage.getByRole('link', { name: 'Watch the event film' })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=eventora-demo',
  );
  await publicPage.getByRole('button', { name: 'View image: A creative workshop' }).click();
  await expect(publicPage.getByRole('dialog')).toBeVisible();
  const publicImage = publicPage.getByRole('dialog').getByRole('img');
  await expect(publicImage).toHaveAttribute('src', firstUrl);
  await expect
    .poll(() => publicImage.evaluate((img) => img.complete && img.naturalWidth > 0))
    .toBe(true);
  await publicPage.reload();
  await publicPage.getByRole('button', { name: 'View image: A creative workshop' }).click();
  await expect(publicPage.getByRole('dialog').getByRole('img')).toHaveAttribute('src', firstUrl);
  await publicPage.getByRole('button', { name: 'Next image', exact: true }).click();
  await expect(publicPage.getByRole('dialog').getByRole('img')).toHaveAttribute(
    'alt',
    'The community in conversation',
  );
  await publicPage.keyboard.press('Escape');
  await publicPage.getByLabel('Full name', { exact: false }).fill('Casey Visitor');
  await publicPage.getByLabel('Email address', { exact: false }).fill('casey@example.test');
  await publicPage.getByRole('button', { name: 'Confirm my registration', exact: true }).click();
  await expect(publicPage.getByText('Upload a file before continuing')).toBeVisible();
  await publicPage.getByLabel('Membership proof').setInputFiles({
    name: 'unsafe.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\n/JavaScript (blocked)\n%%EOF'),
  });
  await expect(
    publicPage.getByText('The file contents or format are not allowed for this question'),
  ).toBeVisible();
  await publicPage
    .getByLabel('Membership proof')
    .setInputFiles({ name: 'membership.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(publicPage.getByRole('status').filter({ hasText: 'membership.pdf' })).toBeVisible();
  const formAccessibility = await new AxeBuilder({ page: publicPage })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(formAccessibility.violations.map((value) => value.id)).toEqual([]);
  await publicPage.getByRole('button', { name: 'Confirm my registration', exact: true }).click();
  await expect(publicPage.getByRole('heading', { name: 'You’re on the list.' })).toBeVisible();
  const ticketPath = new URL(publicPage.url()).pathname;
  await expect(publicPage.locator('.confirmation-qr')).toBeVisible();
  await page.goto(`${eventPath}/participants`);
  await page.getByRole('button', { name: 'Casey Visitor', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'membership.pdf', exact: true }).click();
  const download = await downloadPromise;
  expect((await readFile(await download.path())).equals(pdf)).toBe(true);
  await page.getByRole('button', { name: 'Close dialog' }).click();
  const adminContext = await browser.newContext(),
    admin = await adminContext.newPage();
  await admin.goto('http://127.0.0.1:5174/admin/login');
  await admin.getByLabel('Admin email').fill('owner@eventora.test');
  await admin.getByLabel('Admin password').fill(password);
  await admin.getByRole('button', { name: 'Sign in to administration' }).click();
  await expect(
    admin.getByRole('heading', { name: 'One view of the whole platform.' }),
  ).toBeVisible();
  await admin.getByRole('link', { name: 'Organizations', exact: true }).click();
  await expect(admin.getByRole('button', { name: 'Next page' })).toBeEnabled();
  await admin.getByRole('button', { name: 'Next page' }).click();
  await expect(admin.getByText('Page 2 of 2')).toBeVisible();
  await admin.getByRole('searchbox').fill(name);
  await expect(admin.getByRole('cell', { name, exact: true })).toBeVisible();
  await expect(admin.locator('.result-count')).toHaveText(/1 records?/);
  await admin
    .getByRole('row')
    .filter({ has: admin.getByRole('cell', { name, exact: true }) })
    .getByRole('button', { name: 'Suspend', exact: true })
    .click();
  await admin.getByLabel('Reason for decision').fill('Verified policy violation review');
  await admin.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(admin.getByRole('button', { name: 'Activate', exact: true })).toBeVisible();
  await publicPage.goto(`http://127.0.0.1:5174${publicPath}`);
  await expect(publicPage.getByText('This event is unavailable or not published')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await admin.getByRole('button', { name: 'Activate', exact: true }).click();
  await admin.getByLabel('Reason for decision').fill('Appeal verified and approved');
  await admin.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(admin.getByRole('button', { name: 'Suspend', exact: true })).toBeVisible();
  await admin.getByRole('link', { name: 'Events', exact: true }).click();
  await admin.getByRole('searchbox').fill(eventName);
  await admin.getByRole('button', { name: 'Take down', exact: true }).click();
  await admin.getByLabel('Reason for decision').fill('Reported event content reviewed');
  await admin.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(admin.getByRole('button', { name: 'Restore', exact: true })).toBeVisible();
  await publicPage.goto(`http://127.0.0.1:5174${ticketPath}`);
  await expect(
    publicPage.getByRole('heading', { name: 'This event is currently unavailable.' }),
  ).toBeVisible();
  await publicPage.goto(`http://127.0.0.1:5174${publicPath}`);
  await publicPage.reload();
  await expect(publicPage.getByText('This event is unavailable or not published')).toBeVisible();
  await admin.getByRole('button', { name: 'Restore', exact: true }).click();
  await admin.getByLabel('Reason for decision').fill('Corrected event content approved');
  await admin.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(admin.getByRole('button', { name: 'Take down', exact: true })).toBeVisible();
  await admin.getByRole('link', { name: 'Audit trail', exact: true }).click();
  await expect(
    admin.getByRole('cell', { name: 'Corrected event content approved', exact: true }),
  ).toBeVisible();
  for (const width of [360, 768, 1440]) {
    await admin.setViewportSize({ width, height: 900 });
    expect(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await admin.setViewportSize({ width: 1440, height: 1000 });
  const accessibility = await new AxeBuilder({ page: admin })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(
    accessibility.violations.map((value) => value.id),
    JSON.stringify(
      accessibility.violations.map((value) => ({
        id: value.id,
        nodes: value.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
      })),
    ),
  ).toEqual([]);
  await adminContext.close();
  await visitor.close();
});

test('auditor sees read-only controls and admin access survives reload', async ({ page }) => {
  await page.goto('/admin/login');
  await page.getByLabel('Admin email').fill('auditor@eventora.test');
  await page.getByLabel('Admin password').fill(password);
  await page.getByRole('button', { name: 'Sign in to administration' }).click();
  await expect(
    page.getByRole('heading', { name: 'One view of the whole platform.' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'One view of the whole platform.' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Organizations', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Read only', exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Suspend', exact: true })).toHaveCount(0);
});
