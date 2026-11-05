
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const baseUrl = (process.env.BASE_URL ?? 'http://127.0.0.1:5173').replace(/\/+$/, '');
const shotSubdir = (process.env.SHOT_SUBDIR ?? '').trim();
const outDir = join(process.cwd(), 'screenshots', shotSubdir);
mkdirSync(outDir, { recursive: true });

const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = candidates.find((candidate) => existsSync(candidate));
if (!executablePath) {
  console.error('Chromium/Chrome не найден. Укажите CHROME_PATH.');
  process.exit(1);
}

const defaultViewports = [
  { name: '1440', width: 1440, height: 1000 },
  { name: '1024', width: 1024, height: 900 },
  { name: '768', width: 768, height: 900 },
  { name: '390', width: 390, height: 844 },
  { name: '360', width: 360, height: 800 },
];

const viewports = process.env.VIEWPORTS
  ? process.env.VIEWPORTS.split(',').map((entry) => {
      const [width, height] = entry.split('x').map(Number);
      return { name: String(width), width, height };
    })
  : defaultViewports;

const routes = [
  { name: 'catalog', path: '/catalog', ready: '.product-table, .state-block' },
  { name: 'product-r7', path: '/catalog/1', ready: '.product-hero' },
  { name: 'compare', path: '/compare?ids=1,3,8', ready: '.compare-table' },
  { name: 'timeline', path: '/timeline', ready: '.timeline-card, .state-block' },
  { name: 'references-orgs', path: '/references/organizations', ready: '.ref-table, .state-block' },
  { name: 'reference-org', path: '/references/organizations/1', ready: '.detail-column' },
  { name: 'reference-person', path: '/references/persons/1', ready: '.detail-column' },
  { name: 'reference-class', path: '/references/equipment-classes/1', ready: '.detail-column' },
  { name: 'login', path: '/login', ready: 'form' },
  { name: 'not-found', path: '/missing-page', ready: '.not-found' },
];

const browser = await chromium.launch({ executablePath, headless: true });
let failures = 0;

for (const viewport of viewports) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });

  for (const route of routes) {
    const before = errors.length;
    await page.goto(`${baseUrl}${route.path}`, { waitUntil: 'networkidle', timeout: 45000 });
    await page
      .waitForSelector(route.ready, { timeout: 15000 })
      .catch(() => errors.push(`timeout: не найден селектор ${route.ready}`));
    await page.evaluate(() => document.fonts.ready);


    await page.evaluate(async () => {
      const root = document.documentElement;
      const previousBehavior = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      const step = Math.max(420, Math.floor(window.innerHeight * 0.8));
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 140));
      }
      window.scrollTo(0, 0);
      await Promise.all(
        Array.from(document.images)
          .filter((image) => !image.complete)
          .map(
            (image) =>
              new Promise((resolve) => {
                image.addEventListener('load', resolve, { once: true });
                image.addEventListener('error', resolve, { once: true });
                setTimeout(resolve, 5000);
              }),
          ),
      );
      root.style.scrollBehavior = previousBehavior;
    });
    await page.waitForTimeout(250);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    const mediaAudit = await page.evaluate(() => {
      const images = Array.from(document.images);
      const figures = Array.from(document.querySelectorAll('figure.media-figure'));
      const figureWithImage = figures.filter((figure) => figure.querySelector('img'));
      return {
        images: images.length,
        withoutAlt: images.filter((image) => !image.getAttribute('alt')?.trim()).length,
        broken: images.filter((image) => image.complete && image.naturalWidth === 0).length,
        withoutCaption: figureWithImage.filter(
          (figure) => !figure.querySelector('figcaption')?.textContent?.trim(),
        ).length,
        withoutCredit: figureWithImage.filter((figure) => {
          const text = figure.querySelector('figcaption')?.textContent ?? '';
          return !text.includes('Автор:') || !text.includes('Лицензия:');
        }).length,
      };
    });
    const screenshot = join(outDir, `${viewport.name}-${route.name}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
    const routeErrors = errors.slice(before);
    const mediaProblems =
      mediaAudit.withoutAlt +
      mediaAudit.broken +
      mediaAudit.withoutCaption +
      mediaAudit.withoutCredit;
    if (overflow > 1) failures += 1;
    if (mediaProblems > 0) failures += 1;
    console.log(
      `${viewport.name}px ${route.path} — overflow ${overflow > 1 ? `${overflow}px` : 'ok'}; ` +
        `изображений: ${mediaAudit.images}; без alt: ${mediaAudit.withoutAlt}; битых: ${mediaAudit.broken}; ` +
        `без подписи: ${mediaAudit.withoutCaption}; без атрибуции: ${mediaAudit.withoutCredit}; ` +
        `ошибок: ${routeErrors.length}; ${screenshot}`,
    );
    for (const error of routeErrors) console.log(`  ${error}`);
  }

  await context.close();
}

await browser.close();

if (failures > 0) {
  console.error(`Обнаружено страниц с горизонтальной прокруткой: ${failures}`);
  process.exitCode = 1;
} else {
  console.log('Горизонтальной прокрутки не обнаружено.');
}
