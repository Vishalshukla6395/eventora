import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

test('complete organizer → builder → public registration → participant export workflow', async ({
  page,
  browser,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const email = `organizer-${randomBytes(5).toString('hex')}@example.com`;
  const password = randomBytes(18).toString('base64url');
  await page.goto('/signup');
  await page.getByLabel('Organization name', { exact: false }).fill('Design Collective');
  await page.getByLabel('Email address', { exact: false }).fill(email);
  await page.getByLabel('Phone number', { exact: false }).fill('+919999999999');
  await page.getByLabel('Password', { exact: false }).first().fill(password);
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Create event', exact: true }).first().click();
  await page.getByLabel('Event name', { exact: false }).fill('Design Together 2030');
  await page
    .getByLabel('Description', { exact: true })
    .fill('A gathering of designers and builders.');
  await page.getByLabel('Venue & address').fill('The Studio, Bengaluru');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Starts at').fill('2030-02-20T09:00');
  await page.getByLabel('Ends at').fill('2030-02-20T17:00');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Overall event capacity').fill('25');
  await page.getByRole('button', { name: 'Create event', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Design Together 2030', exact: true }).first(),
  ).toBeVisible();
  const eventPath = new URL(page.url()).pathname;
  await page.getByRole('link', { name: 'Landing page', exact: true }).click();
  await page.getByRole('button', { name: 'Theme & appearance' }).click();
  await page.getByRole('button', { name: /The Gathering/ }).click();
  await page.getByLabel('Brand accent').fill('#485c40');
  await page.getByRole('button', { name: 'Save page', exact: true }).click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Hero', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('A meeting of curious minds.');
  await page.getByRole('button', { name: 'Save page', exact: true }).click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add section', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Speakers & guests' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Mira Shah');
  await page.getByRole('button', { name: /Move item 7 up/ }).click();
  await page.getByRole('button', { name: 'Save page', exact: true }).click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  const sections = page.locator('.editor-sections .sortable-list .section-list-button');
  const beforeKeyboard = await sections.allTextContents();
  await page.getByRole('button', { name: 'Drag item 1', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.sortable-item.dragging')).toHaveCount(1);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.keyboard.press('ArrowDown');
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.keyboard.press('Space');
  await expect(sections.first()).not.toHaveText(beforeKeyboard[0]);
  const beforePointer = await sections.allTextContents();
  const source = await page.getByRole('button', { name: 'Drag item 1', exact: true }).boundingBox();
  const target = await page.getByRole('button', { name: 'Drag item 3', exact: true }).boundingBox();
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2 + 8);
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 15 });
  await page.mouse.up();
  await expect.poll(() => sections.allTextContents()).not.toEqual(beforePointer);
  const savedOrder = await sections.allTextContents();
  await page.getByRole('button', { name: 'Save page', exact: true }).click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(sections.first()).toHaveText(savedOrder[0]);
  await page.getByRole('link', { name: 'Registration form', exact: true }).click();
  await page.getByRole('button', { name: 'Add field', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Company', exact: true }).click();
  await page.getByLabel('Field label').fill('Your company');
  await page.getByRole('button', { name: 'Save form', exact: true }).click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page.getByRole('button', { name: 'Add ticket category', exact: true }).click();
  await page.getByLabel('Category name', { exact: false }).fill('General admission');
  await page.getByLabel('Number of seats', { exact: false }).fill('25');
  await page.getByRole('button', { name: 'Save ticket category', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'General admission', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Publish event', exact: true }).click();
  const publicLink = page.getByRole('link', { name: 'View event', exact: true });
  await expect(publicLink).toBeVisible();
  const publicUrl = await publicLink.getAttribute('href');
  const visitor = await browser.newContext();
  const publicPage = await visitor.newPage();
  publicPage.on('pageerror', (error) => errors.push(error.message));
  await publicPage.goto(`http://127.0.0.1:5174${publicUrl}`);
  await expect(
    publicPage.getByRole('heading', { name: 'A meeting of curious minds.' }),
  ).toBeVisible();
  await expect(publicPage.locator('.public-landing')).toHaveClass(/template-gathering/);
  await expect(publicPage.getByRole('heading', { name: 'Mira Shah' })).toBeVisible();
  await publicPage.getByLabel('Full name', { exact: false }).fill('Alex Rivera');
  await publicPage.getByLabel('Email address', { exact: false }).fill('alex.visitor@example.com');
  await publicPage.getByLabel('Your company', { exact: false }).fill('Studio Tomorrow');
  await publicPage.getByRole('button', { name: 'Confirm my registration', exact: true }).click();
  await expect(publicPage.getByRole('heading', { name: 'You’re on the list.' })).toBeVisible();
  await expect(
    publicPage.getByText('Email confirmation is currently unavailable.', { exact: false }),
  ).toBeVisible();
  await expect(publicPage.locator('.confirmation-qr')).toBeVisible();
  const downloadPromise = publicPage.waitForEvent('download');
  await publicPage.getByRole('link', { name: 'Download ticket' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^EV-.*\.svg$/);
  await page.goto(`${eventPath}/participants`);
  await expect(page.getByRole('button', { name: 'Alex Rivera', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Alex Rivera', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Studio Tomorrow')).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('searchbox', { name: 'Search participants' }).fill('alex.visitor');
  await expect(page.getByText('1–1 of 1')).toBeVisible();
  const csvPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  expect((await csvPromise).suggestedFilename()).toContain('participants.csv');
  for (const width of [360, 390, 768, 1024, 1440]) {
    await publicPage.setViewportSize({ width, height: 900 });
    await publicPage.goto(`http://127.0.0.1:5174${publicUrl}`);
    await expect(
      publicPage.getByRole('heading', { name: 'A meeting of curious minds.' }),
    ).toBeVisible();
    expect(
      await publicPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${eventPath}/landing`);
    await expect(page.getByRole('button', { name: 'Save page', exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${eventPath}/details`);
  await page.getByLabel('Event name', { exact: false }).fill('Unsaved change');
  await page.getByRole('link', { name: 'Overview', exact: true }).last().click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByLabel('Event name', { exact: false })).toHaveValue('Unsaved change');
  expect(errors).toEqual([]);
  await visitor.close();
});

test('authentication and unavailable public pages remain usable at narrow widths', async ({
  page,
}) => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  await page.goto('/event/not-published');
  await expect(page.getByText('This event is unavailable or not published')).toBeVisible();
});
