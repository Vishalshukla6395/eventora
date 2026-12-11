import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { defaultForm, eventInputSchema, newSection } from '@eventora/shared';

test('all core form controls and landing sections render, validate and preserve submitted values', async ({
  page,
  browser,
}) => {
  const suffix = randomBytes(5).toString('hex');
  const csrf = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.csrfToken;
  const headers = { Origin: 'http://127.0.0.1:5174', 'x-csrf-token': csrf };
  const signup = await page.request.post('/api/v1/auth/signup', {
    headers,
    data: {
      name: 'Definition verification studio',
      email: `definitions-${suffix}@example.test`,
      phone: '+919999999999',
      password: randomBytes(24).toString('base64url'),
    },
  });
  expect(signup.status()).toBe(201);
  headers.Authorization = `Bearer ${(await signup.json()).data.accessToken}`;
  const fields = [
    ...defaultForm(),
    { id: 'notes', type: 'textarea', label: 'Participation notes', min: 5, max: 100 },
    { id: 'phone', type: 'phone', label: 'Contact phone' },
    { id: 'age', type: 'number', label: 'Age', min: 18, max: 99 },
    { id: 'course', type: 'select', label: 'Course', options: ['Design', 'Engineering'] },
    { id: 'attendance', type: 'radio', label: 'Attendance', options: ['Morning', 'Afternoon'] },
    { id: 'interests', type: 'checkbox', label: 'Interests', options: ['Research', 'Prototyping'] },
    { id: 'date', type: 'date', label: 'Preferred date' },
  ].map((field) => ({ required: true, ...field }));
  const types = [
    'hero',
    'about',
    'highlights',
    'schedule',
    'speakers',
    'sponsors',
    'venue',
    'faq',
    'contact',
    'registration',
  ];
  const input = eventInputSchema.parse({
    name: `Definition verification ${suffix}`,
    startsAt: '2030-05-20T09:00:00Z',
    endsAt: '2030-05-20T18:00:00Z',
    venue: 'Review studio',
    organizerName: 'Verification studio',
    contactEmail: 'organizer@example.test',
    capacity: 5,
    form: fields,
    landing: {
      template: 'conference',
      accent: '#5345da',
      font: 'sans',
      sections: types.map((type) => newSection(type)),
    },
  });
  const created = await page.request.post('/api/v1/events', { headers, data: input });
  expect(created.status()).toBe(201);
  const event = (await created.json()).data;
  const tickets = await page.request.post(`/api/v1/events/${event._id}/tickets`, {
    headers,
    data: { name: 'General', capacity: 5 },
  });
  expect(tickets.status()).toBe(201);
  const published = await page.request.post(`/api/v1/events/${event._id}/actions`, {
    headers,
    data: { action: 'publish' },
  });
  expect(published.ok()).toBe(true);
  const visitor = await browser.newContext();
  try {
    const publicPage = await visitor.newPage();
    await publicPage.goto(`http://127.0.0.1:5174/event/${event.slug}`);
    for (const type of types) await expect(publicPage.locator(`.landing-${type}`)).toHaveCount(1);
    await publicPage.getByText('Is the event free?', { exact: true }).click();
    await expect(publicPage.locator('details[open]')).toContainText('All tickets are free');
    await publicPage.getByLabel('Full name').fill('Jordan Review');
    await publicPage.getByLabel('Email address').fill('jordan@example.test');
    await publicPage.getByLabel('Participation notes').fill('abc');
    await publicPage.getByLabel('Contact phone').fill('invalid');
    await publicPage.getByLabel('Age', { exact: false }).fill('17');
    await publicPage.getByLabel('Course').selectOption('Design');
    await publicPage.getByLabel('Afternoon', { exact: true }).check();
    await publicPage.getByLabel('Research', { exact: true }).check();
    await publicPage.getByLabel('Prototyping', { exact: true }).check();
    await publicPage.getByLabel('Preferred date').fill('2030-05-20');
    await publicPage.getByRole('button', { name: 'Confirm my registration' }).click();
    await expect(publicPage.getByRole('alert')).toHaveCount(3);
    await expect(publicPage).toHaveURL(/\/event\//);
    await publicPage.getByLabel('Participation notes').fill('Interested in collaborative design');
    await publicPage.getByLabel('Contact phone').fill('+919999999999');
    await publicPage.getByLabel('Age', { exact: false }).fill('24');
    await publicPage.getByRole('button', { name: 'Confirm my registration' }).click();
    await expect(publicPage.getByRole('heading', { name: 'You’re on the list.' })).toBeVisible();
    const response = await page.request.get(`/api/v1/events/${event._id}/participants`, {
      headers,
    });
    expect(response.ok()).toBe(true);
    const participants = (await response.json()).data;
    expect(participants.pagination.total).toBe(1);
    const participant = participants.items[0];
    const values = Object.fromEntries(
      participant.answers.map((answer) => [answer.id, answer.value]),
    );
    expect(values).toMatchObject({
      fullName: 'Jordan Review',
      email: 'jordan@example.test',
      notes: 'Interested in collaborative design',
      phone: '+919999999999',
      age: 24,
      course: 'Design',
      attendance: 'Afternoon',
      interests: ['Research', 'Prototyping'],
      date: '2030-05-20',
    });
  } finally {
    await visitor.close();
  }
});
