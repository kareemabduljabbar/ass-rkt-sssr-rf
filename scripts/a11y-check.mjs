
import { existsSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const baseUrl = (process.env.BASE_URL ?? 'http://127.0.0.1:5173').replace(/\/+$/, '');
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = candidates.find((candidate) => existsSync(candidate));
if (!executablePath) {
  console.error('Chromium/Chrome не найден. Укажите CHROME_PATH.');
  process.exit(1);
}

const guestRoutes = [
  { path: '/catalog', ready: '.product-table' },
  { path: '/catalog/1', ready: '.product-hero' },
  { path: '/compare?ids=1,3,8', ready: '.compare-table' },
  { path: '/timeline', ready: '.timeline-card' },
  { path: '/references/organizations', ready: '.ref-table' },
  { path: '/references/organizations/1', ready: '.detail-column' },
  { path: '/references/persons/1', ready: '.detail-column' },
  { path: '/references/equipment-classes/1', ready: '.detail-column' },
  { path: '/login', ready: 'form' },
  { path: '/register', ready: 'form' },
  { path: '/collections', ready: '.state-block' },
  { path: '/missing-page', ready: '.not-found' },
];

const browser = await chromium.launch({ executablePath, headless: true });
let violationCount = 0;

async function analyze(page, label) {
  await page.evaluate(axeSource);
  const result = await page.evaluate(async () => {
    const axes = await window.axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      },
      resultTypes: ['violations'],
    });
    return axes.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.slice(0, 5).map((node) => ({
        target: node.target.join(' '),
        summary: node.failureSummary,
      })),
    }));
  });
  if (result.length === 0) {
    console.log(`OK    ${label}`);
    return;
  }
  violationCount += result.length;
  console.log(`FAIL  ${label} — нарушений: ${result.length}`);
  for (const violation of result) {
    console.log(`  [${violation.impact}] ${violation.id}: ${violation.help}`);
    for (const node of violation.nodes) {
      console.log(`    ${node.target}`);
      console.log(`      ${node.summary.split('\n').join(' ')}`);
    }
  }
}

for (const viewport of [
  { name: '1440', width: 1440, height: 1000 },
  { name: '390', width: 390, height: 844 },
]) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    locale: 'ru-RU',
  });
  const page = await context.newPage();
  for (const route of guestRoutes) {
    await page.goto(`${baseUrl}${route.path}`, { waitUntil: 'networkidle' });
    await page.waitForSelector(route.ready, { timeout: 15000 });
    await analyze(page, `${viewport.name}px гость ${route.path}`);
  }


  await page.goto(`${baseUrl}/catalog/1`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'В подборку', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  await analyze(page, `${viewport.name}px гость /catalog/1 — окно входа`);
  await page.keyboard.press('Escape');
  await context.close();
}


{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ru-RU' });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
  await page.locator('.demo-account', { hasText: 'Пользователь' }).click();
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await page.waitForURL(/\/account$/);
  for (const route of [
    { path: '/account', ready: '.account-layout' },
    { path: '/collections', ready: '.collection-card' },
    { path: '/collections/3', ready: '.data-table, .collection-empty' },
    { path: '/favorites', ready: '.favorite-item' },
  ]) {
    await page.goto(`${baseUrl}${route.path}`, { waitUntil: 'networkidle' });
    await page.waitForSelector(route.ready, { timeout: 15000 });
    await analyze(page, `1440px пользователь ${route.path}`);
  }
  await page.goto(`${baseUrl}/catalog/1`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'В подборку', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  await page.locator('.collection-option').first().waitFor();
  await analyze(page, '1440px пользователь /catalog/1 — окно «В подборку»');
  await context.close();
}


{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ru-RU' });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
  await page.locator('.demo-account', { hasText: 'Редактор' }).click();
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await page.waitForURL(/\/account$/);
  await page.goto(`${baseUrl}/service`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.admin-grid');
  await analyze(page, '1440px редактор /service');
  await context.close();
}

await browser.close();

if (violationCount > 0) {
  console.error(`\nНайдено нарушений WCAG A/AA: ${violationCount}`);
  process.exitCode = 1;
} else {
  console.log('\nНарушений WCAG A/AA не найдено.');
}
