
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const media = JSON.parse(readFileSync(join(process.cwd(), 'mock', 'media.json'), 'utf8'));
const siteMedia = JSON.parse(readFileSync(join(process.cwd(), 'src', 'data', 'site-media.json'), 'utf8'));

const usages = new Map();
function use(url, label) {
  if (!usages.has(url)) usages.set(url, []);
  if (!usages.get(url).includes(label)) usages.get(url).push(label);
}

for (const [id, entry] of Object.entries(media.products)) {
  if (entry.cover) use(entry.cover.url, `изделие ${id} · обложка`);
  entry.gallery.forEach((image, index) => use(image.url, `изделие ${id} · галерея ${index + 1}`));
}
for (const [id, image] of Object.entries(media.persons)) use(image.url, `персоналия ${id}`);
for (const [id, image] of Object.entries(media.organizations)) use(image.url, `организация ${id}`);
for (const [code, image] of Object.entries(media.equipmentClasses)) use(image.url, `класс ${code}`);
for (const [id, image] of Object.entries(media.events)) use(image.url, `событие ${id}`);
for (const [key, image] of Object.entries(media.site)) use(image.url, `раздел · ${key}`);
for (const [key, image] of Object.entries(siteMedia)) use(image.url, `клиентский раздел · ${key}`);

const unique = new Map();
for (const image of usages.keys()) {
  const sample = findImage(image);
  if (sample) unique.set(image, { ...sample, labels: usages.get(image) });
}
function findImage(url) {
  const candidates = [
    ...Object.values(media.products).flatMap((entry) => [
      ...(entry.cover ? [entry.cover] : []),
      ...entry.gallery,
    ]),
    ...Object.values(media.persons),
    ...Object.values(media.organizations),
    ...Object.values(media.equipmentClasses),
    ...Object.values(media.events),
    ...Object.values(media.site),
    ...Object.values(siteMedia),
  ];
  return candidates.find((image) => image.url === url) ?? null;
}

function escape(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
}
function link(url, label) {
  return url ? `[${label}](${url})` : '—';
}

const rows = [...unique.entries()]
  .sort((a, b) => a[0].localeCompare(b[0]))
  .map(([url, image]) => {
    return `| \`${escape(url.replace('/images/', ''))}\` | ${escape(image.alt)} | ${escape(image.author)} | ${escape(image.license)} | ${link(image.source_url, 'Commons')} | ${escape(image.labels.join('; '))} |`;
  })
  .join('\n');

const doc = `# Медиатека и лицензии изображений

Документ описывает происхождение изображений, атрибуцию и ограничения поставки.
Он сформирован скриптом \`scripts/build-media-report.mjs\` из \`mock/media.json\` и
\`src/data/site-media.json\`. Если меняете состав медиатеки, пересоберите данные командой
\`npm run seed:media\` и документ командой \`npm run docs:media\`.

## 1. Статус

- В актуальной SQL-схеме (\`docs/sql/01_schema.sql\`) нет таблиц и полей для изображений.
  Поля \`cover\`, \`gallery\`, \`image\` и объект \`MediaImage\` — **расширение контракта API 1.1**,
  а не существующие поля БД.
- Предлагаемая миграция БД описана в [API_CONTRACT.md](API_CONTRACT.md#12-изображения-расширение-контракта-11).
  Проект DDL лежит в \`docs/sql/12_media_extension.proposed.sql\` и не входит в актуальную
  схему. Файлы изображений хранятся в файловой системе, в БД предполагается хранить путь и
  атрибуцию.
- В mock-режиме данные лежат в \`mock/media.json\` (сущности API) и
  \`src/data/site-media.json\` (обложки разделов). \`mock/seed.json\` и \`docs/sql/04_seed.sql\`
  не изменялись.
- Все 60 файлов скачаны локально в \`public/images/\` с Wikimedia Commons. Хотлинков на
  внешние URL в интерфейсе нет. У каждого объекта \`MediaImage\` заполнены \`url\`, \`alt\`,
  \`caption\`, \`source\`, \`author\`, \`license\`; у большинства также есть \`source_url\`.

## 2. Политика лицензий

Используются только свободные лицензии, разрешающие повторное использование с указанием
авторства: Public domain, CC0, CC BY 2.0/3.0/4.0, CC BY-SA 2.0/3.0/4.0. Файлы с лицензией
\`Fair use\` и несвободные логотипы не включены. Для каждого файла в \`mock/media.json\`
указана ссылка на страницу файла Wikimedia Commons и, где есть, ссылка на текст лицензии.

Авторство и лицензия показываются рядом с каждым изображением в компоненте
\`MediaFigure\` (подпись, автор, источник, лицензия). Фото без доступного свободного
изображения (например, портреты В. П. Мишина и Н. Д. Кузнецова) не подменяются чужими
фотографиями: интерфейс показывает нейтральную иллюстрацию-заглушку.

## 3. Каталог файлов

| Файл | Alt | Автор | Лицензия | Источник | Где используется |
|---|---|---|---|---|---|
${rows}

## 4. Клиентские обложки разделов

Обложки разделов (\`src/data/site-media.json\`) ссылаются на те же локальные файлы и
используются как атмосферные изображения страниц: каталог, хронология, сравнение,
справочники, вход, подборки, служебный раздел, личный кабинет, избранное, 404. Каждая
обложка сопровождается видимой подписью и атрибуцией. Это клиентские медиа-ассеты, а не
сущности БД и не часть REST-контракта.

## 5. Воспроизведение

\`\`\`bash
npm run seed:media   # скачать изображения и пересобрать mock/media.json + site-media.json
npm run docs:media   # пересобрать этот документ
\`\`\`

Для сборки нужен доступ к \`commons.wikimedia.org\`. Скрипт проверяет лицензию по белому
списку, скачивает файлы с задержкой и повторными попытками, а при расхождении ожидаемых
количеств или отсутствии файла завершается с ошибкой.
`;

writeFileSync(join(process.cwd(), 'docs', 'site', 'MEDIA.md'), doc, 'utf8');
console.log(`docs/site/MEDIA.md: уникальных файлов ${unique.size}.`);
