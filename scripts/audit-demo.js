import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'dotenv';
const env = parse(readFileSync('apps/api/.env'));
if (env.SEED_DEMO !== 'true')
  throw new Error('Audit requires a seeded local demonstration workspace.');
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const results = [];
async function audit(name) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const violations = result.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    description: v.description,
    nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
  }));
  results.push({ screen: name, passes: result.passes.length, violations });
  console.info(name, JSON.stringify(violations));
}
try {
  await page.goto('http://127.0.0.1:5173/login');
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
  await audit('login');
  await page.getByLabel('Email address').fill('hello@eventora.demo');
  await page.getByLabel('Password', { exact: false }).first().fill(env.DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Sign in to your workspace' }).click();
  await page.getByRole('heading', { name: 'Overview', exact: true }).waitFor();
  await audit('dashboard');
  await page.getByRole('link', { name: 'Events', exact: true }).click();
  await page.getByRole('heading', { name: 'Design Matters Summit', exact: true }).click();
  await page.getByRole('link', { name: 'Landing page', exact: true }).waitFor();
  const path = new URL(page.url()).pathname;
  for (const [screen, button] of [
    ['landing', 'Save page'],
    ['form', 'Save form'],
    ['tickets', 'Add ticket category'],
    ['participants', 'Export CSV'],
  ]) {
    await page.goto(`http://127.0.0.1:5173${path}/${screen}`);
    await page.getByRole('button', { name: button, exact: true }).waitFor();
    await audit(screen);
  }
  await page.goto('http://127.0.0.1:5173/event/design-matters-summit-demo');
  await page.getByRole('heading', { name: 'Good design starts with a conversation.' }).waitFor();
  await audit('public-event');
  writeFileSync(
    'docs/accessibility-audit.json',
    JSON.stringify(
      {
        scope:
          'Automated WCAG-tagged axe audit of seeded desktop screens; not a full accessibility conformance review.',
        results,
      },
      null,
      2,
    ) + '\n',
  );
  if (results.some((r) => r.violations.some((v) => ['serious', 'critical'].includes(v.impact))))
    process.exitCode = 1;
} finally {
  await browser.close();
}
