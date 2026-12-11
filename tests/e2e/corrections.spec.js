import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { eventInputSchema } from '@eventora/shared';

test('shared phone validation and optional/removable names work through organizer and visitor screens', async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  page.setDefaultTimeout(15000);
  const suffix = randomBytes(5).toString('hex');
  const email = `corrections-${suffix}@example.test`;
  const password = 'Browser-regression-password-99';
  await page.goto('/signup');
  await page.getByLabel('Organization name').fill('Corrections studio');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: false }).first().fill(password);
  await page.getByLabel('Phone number').fill('abcdefg');
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
  await expect(page.getByText('Enter a valid phone number with 7–15 digits')).toBeVisible();
  await page.getByLabel('Phone number').fill('+1 (202) 555-0123');
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.goto('/app/settings');
  await page.getByLabel('Phone', { exact: false }).fill('-------');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('alert')).toContainText('Enter a valid phone number');
  await page.getByLabel('Phone', { exact: false }).fill('+91 99999 99999');
  const logo = page
    .locator('.image-field')
    .filter({ has: page.getByLabel('Organization logo', { exact: true }) });
  await logo.locator('input[type="file"]').setInputFiles({
    name: 'studio.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOI8LgJAAJ1AXrGrOCkAAAAAElFTkSuQmCC',
      'base64',
    ),
  });
  await expect(page.getByLabel('Organization logo', { exact: true })).toHaveValue(
    /^\/api\/v1\/media\/assets\/[a-f0-9]{64}$/,
  );
  const logoUrl = await page.getByLabel('Organization logo', { exact: true }).inputValue();
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('button', { name: 'Save profile' })).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('Phone', { exact: false })).toHaveValue('+91 99999 99999');
  await expect(page.getByLabel('Organization logo', { exact: true })).toHaveValue(logoUrl);
  await expect
    .poll(() =>
      page
        .getByRole('img', { name: 'Organization logo preview' })
        .evaluate((img) => img.complete && img.naturalWidth > 0),
    )
    .toBe(true);

  const csrf = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.csrfToken;
  const headers = { Origin: 'http://127.0.0.1:5174', 'x-csrf-token': csrf };
  const login = await page.request.post('/api/v1/auth/login', {
    headers,
    data: { email, password },
  });
  headers.Authorization = `Bearer ${(await login.json()).data.accessToken}`;
  const input = eventInputSchema.parse({
    name: `Name customization ${suffix}`,
    venue: 'Studio',
    organizerName: 'Corrections studio',
    contactEmail: email,
    startsAt: '2030-05-20T09:00:00Z',
    endsAt: '2030-05-20T18:00:00Z',
  });
  const created = await page.request.post('/api/v1/events', { headers, data: input });
  expect(created.status()).toBe(201);
  const event = (await created.json()).data;
  const eventPath = `/app/events/${event._id}`;
  await page.goto(`${eventPath}/details`);
  await page.getByLabel('Contact phone').fill('not a phone');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText(/Enter a valid phone number/).first()).toBeVisible();
  await page.getByLabel('Contact phone').fill('+1 (202) 555-0123');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('Contact phone')).toHaveValue('+1 (202) 555-0123');

  await page.getByRole('link', { name: 'Registration form', exact: true }).click();
  await expect(page.getByLabel('Required field')).toBeEnabled();
  await page.getByLabel('Field label').fill('Preferred name');
  await page.getByLabel('Required field').uncheck();
  await page.getByRole('button', { name: 'Save form', exact: true }).click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Field label')).toHaveValue('Preferred name');
  await expect(page.getByLabel('Required field')).not.toBeChecked();
  await page.getByRole('button', { name: 'Email address *', exact: true }).click();
  await expect(page.getByLabel('Required field')).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Remove field', exact: true })).toBeDisabled();
  const ticket = await page.request.post(`/api/v1/events/${event._id}/tickets`, {
    headers,
    data: { name: 'General', capacity: 10 },
  });
  expect(ticket.status()).toBe(201);
  const publish = await page.request.post(`/api/v1/events/${event._id}/actions`, {
    headers,
    data: { action: 'publish' },
  });
  expect(publish.ok()).toBe(true);
  // API fixture setup changes the event revision; load it before editing again.
  await page.reload();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  const visitor = await browser.newContext();
  try {
    const publicPage = await visitor.newPage();
    for (const removeName of [false, true]) {
      if (removeName) {
        await page.getByRole('button', { name: 'Preferred name', exact: true }).click();
        await page.getByRole('button', { name: 'Remove field', exact: true }).click();
        await page
          .getByRole('alertdialog')
          .getByRole('button', { name: 'Remove field', exact: true })
          .click();
        await page.getByRole('button', { name: 'Save form', exact: true }).click();
        await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
      }
      await publicPage.goto(`http://127.0.0.1:5174/event/${event.slug}`);
      if (removeName) await expect(publicPage.getByLabel('Preferred name')).toHaveCount(0);
      else await expect(publicPage.getByLabel('Preferred name')).toBeVisible();
      await publicPage
        .getByLabel('Email address', { exact: false })
        .fill(`visitor-${removeName}-${suffix}@example.test`);
      await publicPage
        .getByRole('button', { name: 'Confirm my registration', exact: true })
        .click();
      await expect(publicPage.getByRole('heading', { name: 'You’re on the list.' })).toBeVisible();
      await expect(publicPage.getByText('Attendee', { exact: true })).toBeVisible();
      await expect(publicPage.locator('.confirmation-qr')).toBeVisible();
    }
    const participants = await page.request.get(`/api/v1/events/${event._id}/participants`, {
      headers,
    });
    expect(participants.ok()).toBe(true);
    expect((await participants.json()).data.pagination.total).toBe(2);
    await page.getByRole('button', { name: 'Add field', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Full name', exact: true }).click();
    await page.getByRole('button', { name: 'Save form', exact: true }).click();
    await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
    const past = await page.request.post('/api/v1/events', {
      headers,
      data: {
        ...input,
        name: `Past event ${suffix}`,
        startsAt: '2020-05-20T09:00:00Z',
        endsAt: '2020-05-20T18:00:00Z',
      },
    });
    expect(past.status()).toBe(201);
    await page.goto('/app');
    const metadata = page
      .locator('.past-event-list a')
      .filter({ hasText: `Past event ${suffix}` })
      .locator('small');
    await expect(metadata).toContainText('· 0 registered');
    await expect(metadata).not.toContainText('?');
  } finally {
    await visitor.close();
  }
});
