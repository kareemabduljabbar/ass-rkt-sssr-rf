
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const baseUrl = (process.env.BASE_URL ?? 'http://127.0.0.1:5173').replace(/\/+$/, '');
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

const browser = await chromium.launch({ executablePath, headless: true });
let passed = 0;
let failed = 0;

async function step(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failed += 1;
    const lines = (error instanceof Error ? error.message : String(error)).split('\n').slice(0, 5);
    console.error(`FAIL  ${name}\n      ${lines.join('\n      ')}`);
  }
}

async function newPage(width = 1440, height = 1000) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'ru-RU',
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  return { context, page };
}

async function loginDemo(page, roleText) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
  await page.locator('.demo-account', { hasText: roleText }).click();
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

async function pickProduct(page, query, productName) {
  const dialog = page.getByRole('dialog').last();
  await dialog.locator('#picker-search-input').fill(query);
  await dialog.getByRole('button', { name: 'Найти', exact: true }).click();
  const row = dialog.locator('.picker-item').filter({ hasText: productName }).first();
  await row.waitFor();
  await row.getByRole('button', { name: 'Выбрать', exact: true }).click();
}


{
  const { context, page } = await newPage();
  await step('Каталог: фильтр по классу, возврат из карточки сохраняет отбор', async () => {
    await page.goto(`${baseUrl}/catalog`, { waitUntil: 'networkidle' });
    await page.locator('.product-table tbody tr').first().waitFor();
    const count = page.locator('.catalog-count');
    if (!(await count.textContent()).includes('из 16')) throw new Error('Ожидалось 16 изделий в каталоге');
    await page.getByRole('radio', { name: /^Ракеты-носители/ }).check();
    await page.waitForURL((url) => url.searchParams.get('class') === 'RN');
    await count.filter({ hasText: 'из 8' }).waitFor();
    await page.locator('.product-table tbody tr').first().waitFor();
    if ((await page.locator('.product-table tbody tr').count()) !== 8) throw new Error('Ожидалось 8 носителей');
    await page.locator('.product-table .product-link').filter({ hasText: 'Р-7' }).first().click();
    await page.waitForURL(/\/catalog\/1$/);
    await page.locator('.product-hero').waitFor();
    await page.getByRole('link', { name: 'К результатам отбора' }).click();
    await page.waitForURL((url) => url.pathname === '/catalog' && url.searchParams.get('class') === 'RN');
    await count.filter({ hasText: 'из 8' }).waitFor();
  });

  await step('Каталог: поиск, сортировка, сброс и состояние пустоты', async () => {
    const searchInput = page.locator('.filter-panel form[role="search"] input[type="search"]');
    await searchInput.fill('Союз');
    await page.locator('.filter-panel form[role="search"] button[type="submit"]').click();
    await page.waitForURL((url) => url.searchParams.get('q') === 'Союз' && url.searchParams.get('class') === 'RN');
    await page.locator('.catalog-count').filter({ hasText: 'из 1' }).waitFor();
    await page.getByRole('button', { name: 'Сбросить всё' }).click();
    await page.waitForURL((url) => !url.searchParams.get('class') && !url.searchParams.get('q'));
    await page.locator('.catalog-count').filter({ hasText: 'из 16' }).waitFor();

    await page.locator('#catalog-sort').selectOption('launch_mass_t:desc');
    await page.waitForURL((url) => url.searchParams.get('sort') === 'launch_mass_t');
    await page.waitForFunction(() => {
      const first = document.querySelector('.product-table tbody tr .product-link');
      return first?.textContent?.trim() === 'Н-1';
    });

    await searchInput.fill('совершенно-несуществующий-запрос');
    await page.locator('.filter-panel form[role="search"] button[type="submit"]').click();
    await page.getByText('По выбранным условиям ничего не найдено').waitFor();
    await page.getByRole('button', { name: 'Сбросить фильтры' }).click();
    await page.locator('.catalog-count').filter({ hasText: 'из 16' }).waitFor();
  });

  await step('Каталог: ошибка загрузки и повтор запроса', async () => {
    await page.route('**/api/v1/products**', (route) => route.abort());
    await page.goto(`${baseUrl}/catalog`, { waitUntil: 'domcontentloaded' });
    await page.getByText('Не удалось загрузить каталог').waitFor();
    await page.unroute('**/api/v1/products**');
    await page.getByRole('button', { name: /Повторить запрос/ }).click();
    await page.locator('.product-table tbody tr').first().waitFor();
    await page.locator('.catalog-count').filter({ hasText: 'из 16' }).waitFor();
  });
  await context.close();
}


{
  const { context, page } = await newPage();
  await step('Карточка: гость получает предложение войти, пользователь входит через демо-аккаунт', async () => {
    await page.goto(`${baseUrl}/catalog/1`, { waitUntil: 'networkidle' });
    await page.locator('.product-hero').waitFor();
    await page.getByRole('button', { name: 'В подборку', exact: true }).click();
    const prompt = page.getByRole('dialog', { name: 'Войдите, чтобы сохранить изделие' });
    await prompt.waitFor();
    await prompt.getByRole('link', { name: 'Войти', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/login' && url.searchParams.get('next') === '/catalog/1');
    await page.locator('.demo-account', { hasText: 'Пользователь' }).click();
    if ((await page.locator('#login-login').inputValue()) !== 'user_smirnov') throw new Error('Демо-аккаунт не заполнил логин');
    if ((await page.locator('#login-password').inputValue()) !== 'demo12345') throw new Error('Демо-аккаунт не заполнил пароль');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await page.waitForURL(/\/catalog\/1$/);
    await page.locator('.user-menu__button').filter({ hasText: 'Смирнов' }).waitFor();
    await page.locator('.user-menu__role').filter({ hasText: 'Пользователь' }).waitFor();
  });

  await step('Карточка: «В подборку» → новая подборка → изделие добавлено', async () => {
    await page.getByRole('button', { name: 'В подборку', exact: true }).click();
    const dialog = page.getByRole('dialog').last();
    await dialog.waitFor();
    await dialog.getByRole('button', { name: /Создать новую подборку/ }).click();
    await dialog.getByLabel(/Название подборки/).fill(`E2E-карточка ${Date.now() % 100000}`);
    await dialog.getByLabel('Описание').fill('Подборка из сквозной проверки карточки');
    await dialog.getByRole('button', { name: 'Создать и добавить', exact: true }).click();
    await page.locator('.toast').filter({ hasText: 'создана, изделие' }).waitFor();
  });

  await step('Карточка: избранное переключается и сохраняется на сервере', async () => {
    const favoriteButton = page.getByRole('button', { name: /В избранном|В избранное/ });
    await favoriteButton.first().waitFor();
    const initiallyFavorite = ((await favoriteButton.first().textContent()) ?? '').includes('В избранном');
    await favoriteButton.first().click();
    await favoriteButton.filter({ hasText: initiallyFavorite ? 'В избранное' : 'В избранном' }).waitFor();
    await favoriteButton.filter({ hasText: initiallyFavorite ? 'В избранное' : 'В избранном' }).click();
    await favoriteButton.filter({ hasText: initiallyFavorite ? 'В избранном' : 'В избранное' }).waitFor();
  });

  await step('Карточка: сравнение и счётчик в меню', async () => {
    const compareButton = page.getByRole('button', { name: /К сравнению|Убрать из сравнения/ });
    await compareButton.filter({ hasText: 'К сравнению' }).click();
    await compareButton.filter({ hasText: 'Убрать из сравнения' }).waitFor();
    const counter = page.locator('.site-nav__link').filter({ hasText: 'Сравнение' }).locator('.site-nav__count');
    if (!(await counter.textContent()).startsWith('1')) throw new Error('Счётчик сравнения не обновился');
  });
  await context.close();
}


{
  const { context, page } = await newPage();
  const uniqueTitle = `E2E-подборка ${Date.now() % 100000}`;
  await step('Подборки: создание, добавление изделия, экспорт, удаление, переименование', async () => {
    await loginDemo(page, 'Пользователь');
    await page.goto(`${baseUrl}/collections`, { waitUntil: 'networkidle' });
    await page.locator('.collection-card').filter({ hasText: 'Пионеры космонавтики' }).waitFor();
    await page.locator('.page-head__actions').getByRole('button', { name: 'Создать подборку' }).click();
    const createDialog = page.getByRole('dialog', { name: 'Новая подборка' });
    await createDialog.waitFor();
    await createDialog.getByLabel(/Название подборки/).fill(uniqueTitle);
    await createDialog.getByLabel('Описание').fill('Сценарий сквозной проверки');
    await createDialog.getByRole('button', { name: 'Создать подборку', exact: true }).click();
    await createDialog.waitFor({ state: 'hidden' });
    const card = page.locator('.collection-card').filter({ hasText: uniqueTitle });
    await card.waitFor();
    await card.getByRole('link', { name: 'Открыть', exact: true }).click();
    await page.waitForURL(/\/collections\/\d+$/);
    await page.getByRole('heading', { level: 1, name: uniqueTitle }).waitFor();

    await page.locator('.page-head__actions').getByRole('button', { name: 'Добавить изделие' }).click();
    await pickProduct(page, 'Р-7', 'Р-7');
    await page.locator('.toast').filter({ hasText: 'добавлено в подборку' }).waitFor();
    await page.locator('.data-table tbody .ref-title').filter({ hasText: 'Р-7' }).waitFor();

    const downloadPromise = page.waitForEvent('download');
    await page.locator('.page-head__actions').getByRole('button', { name: 'Экспорт CSV' }).click();
    const download = await downloadPromise;
    const csv = await readFile(await download.path(), 'utf8');
    if (!csv.includes('Позиция;Наименование;Класс;Индекс;Год первого пуска;Примечание')) {
      throw new Error('В CSV подборки нет строки заголовков');
    }
    if (!csv.includes('Р-7')) throw new Error('В CSV подборки нет добавленного изделия');

    await page.getByRole('button', { name: 'Удалить «Р-7» из подборки' }).click();
    const removeDialog = page.getByRole('dialog', { name: 'Удалить изделие из подборки?' });
    await removeDialog.waitFor();
    await removeDialog.getByRole('button', { name: 'Удалить из подборки', exact: true }).click();
    await page.getByText('В подборке пока нет изделий').waitFor();

    await page.locator('.page-head__actions').getByRole('button', { name: 'Редактировать' }).click();
    const editDialog = page.getByRole('dialog', { name: 'Изменить подборку' });
    await editDialog.waitFor();
    const renamedTitle = `${uniqueTitle} (изм.)`;
    await editDialog.getByLabel(/Название подборки/).fill(renamedTitle);
    await editDialog.getByRole('button', { name: 'Сохранить изменения', exact: true }).click();
    await page.getByRole('heading', { level: 1, name: renamedTitle }).waitFor();

    await page.locator('.page-head__actions').getByRole('button', { name: 'Удалить подборку' }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Удалить подборку?' });
    await deleteDialog.waitFor();
    await deleteDialog.getByRole('button', { name: 'Удалить подборку', exact: true }).click();
    await page.waitForURL(/\/collections$/);
    await page.locator('.collection-card').filter({ hasText: uniqueTitle }).waitFor({ state: 'detached' });
  });

  await step('Подборки: гость видит приглашение войти, пользователь — только свои', async () => {
    await page.context().clearCookies();
    await page.goto(`${baseUrl}/collections`, { waitUntil: 'networkidle' });
    await page.getByText('Войдите, чтобы открыть подборки').waitFor();
    await page.goto(`${baseUrl}/collections/3`, { waitUntil: 'networkidle' });
    await page.getByText('Войдите, чтобы открыть подборку').waitFor();
  });

  await step('Подборки: чужая подборка недоступна (403)', async () => {
    await loginDemo(page, 'Пользователь');
    await page.goto(`${baseUrl}/collections/4`, { waitUntil: 'networkidle' });
    await page.getByText('Не удалось открыть подборку').waitFor();
    await page.getByText(/Недостаточно прав/).first().waitFor();
  });
  await context.close();
}


{
  const { context, page } = await newPage();
  await step('Сравнение: добавление до предела 5, блокировка, удаление, экспорт', async () => {
    await page.goto(`${baseUrl}/catalog/1`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'К сравнению', exact: true }).click();
    await page.goto(`${baseUrl}/compare`, { waitUntil: 'networkidle' });
    await page.waitForURL((url) => url.searchParams.get('ids') === '1');
    await page.getByText('Выбрано одно изделие').waitFor();

    await page.locator('.page-head__actions').getByRole('button', { name: 'Добавить объект' }).click();
    await pickProduct(page, 'Восток', '«Восток»');
    await page.waitForURL((url) => url.searchParams.get('ids') === '1,3');
    await page.locator('.compare-table').waitFor();
    await page.locator('.compare-table').getByRole('button', { name: 'Убрать «Восток» из сравнения' }).click();
    await page.waitForURL((url) => url.searchParams.get('ids') === '1');
    await page.getByText('Выбрано одно изделие').waitFor();

    for (const [query, name] of [
      ['Восток', '«Восток»'],
      ['Союз', '«Союз-2.1б»'],
      ['Протон', '«Протон-К»'],
      ['Ангара', '«Ангара-А5»'],
    ]) {
      await page.locator('.page-head__actions').getByRole('button', { name: 'Добавить объект' }).click();
      await pickProduct(page, query, name);
    }
    await page.waitForURL((url) => (url.searchParams.get('ids') ?? '').split(',').length === 5);
    const addButton = page.locator('.page-head__actions').getByRole('button', { name: 'Добавить объект' });
    if (!(await addButton.isDisabled())) throw new Error('Добавление должно блокироваться при 5 изделиях');
    await page.getByText(/Достигнут предел: в сравнении может быть не более 5 изделий/).waitFor();
    await page.locator('.compare-table').waitFor();

    const downloadPromise = page.waitForEvent('download');
    await page.locator('.page-head__actions').getByRole('button', { name: 'Экспорт', exact: true }).click();
    const download = await downloadPromise;
    const csv = await readFile(await download.path(), 'utf8');
    if (!csv.includes('Раздел;Характеристика;Единица измерения;')) throw new Error('Неверные заголовки CSV сравнения');
    if (!csv.includes('Р-7') || !csv.includes('Стартовая масса')) throw new Error('В CSV сравнения нет данных');

    await page.locator('.compare-selection').getByRole('button', { name: 'Убрать «Протон-К» из сравнения' }).click();
    await page.waitForURL((url) => (url.searchParams.get('ids') ?? '').split(',').length === 4);
    if (await page.locator('.page-head__actions').getByRole('button', { name: 'Добавить объект' }).isDisabled()) {
      throw new Error('После удаления изделия добавление должно разблокироваться');
    }
    await page.locator('.page-head__actions').getByRole('button', { name: 'Очистить', exact: true }).click();
    await page.getByText('Сравнение не сформировано').waitFor();
  });

  await step('Сравнение: границы 2–5, неверный адрес, кнопка «Оставить первые 5»', async () => {
    await page.goto(`${baseUrl}/compare?ids=1`, { waitUntil: 'networkidle' });
    await page.getByText('Выбрано одно изделие').waitFor();
    await page.goto(`${baseUrl}/compare?ids=1,3,8,10,14,35`, { waitUntil: 'networkidle' });
    await page.getByText('Слишком много изделий для сравнения').waitFor();
    await page.getByRole('button', { name: 'Оставить первые 5' }).click();
    await page.waitForURL((url) => url.searchParams.get('ids') === '1,3,8,10,14');
    await page.locator('.compare-table').waitFor();
    await page.goto(`${baseUrl}/compare?ids=abc`, { waitUntil: 'networkidle' });
    await page.getByText('Некорректный адрес сравнения').waitFor();
    await page.getByRole('button', { name: 'Открыть пустое сравнение' }).click();
    await page.getByText('Сравнение не сформировано').waitFor();
  });
  await context.close();
}


{
  const { context, page } = await newPage();
  await step('Хронология: фильтр по типу и периоду, ошибка формата даты', async () => {
    await page.goto(`${baseUrl}/timeline`, { waitUntil: 'networkidle' });
    await page.locator('.timeline-card').first().waitFor();
    await page.getByLabel('Тип события').selectOption('failure');
    await page.getByRole('button', { name: 'Применить', exact: true }).click();
    await page.waitForURL((url) => url.searchParams.get('event_type') === 'failure');
    await page.locator('.timeline-card').filter({ hasText: 'Авария «Луны-25»' }).waitFor();
    if ((await page.locator('.timeline-card').count()) !== 1) throw new Error('Ожидалось одно событие-авария');
    await page.getByRole('button', { name: 'Сбросить', exact: true }).click();
    await page.waitForURL((url) => !url.searchParams.get('event_type'));

    await page.getByLabel('Период с').fill('2020-13-40');
    await page.getByRole('button', { name: 'Применить', exact: true }).click();
    await page.getByText(/в формате ГГГГ-ММ-ДД/).waitFor();
    await page.getByLabel('Период с').fill('1990-01-01');
    await page.getByLabel('Период по').fill('2000-12-31');
    await page.getByRole('button', { name: 'Применить', exact: true }).click();
    await page.waitForURL((url) => url.searchParams.get('date_from') === '1990-01-01');
    await page.locator('.timeline-card').filter({ hasText: 'Начало сборки МКС' }).waitFor();
    if ((await page.locator('.timeline-card').count()) !== 1) throw new Error('Ожидалось одно событие за 1990–2000');
  });

  await step('Справочники: вкладки, поиск, переходы к организациям, персоналиям и классам', async () => {
    await page.goto(`${baseUrl}/references/organizations`, { waitUntil: 'networkidle' });
    await page.locator('.ref-table').waitFor();
    await page.locator('#reference-search').fill('энергомаш');
    await page.locator('.ref-toolbar').getByRole('button', { name: 'Найти', exact: true }).click();
    await page.waitForURL((url) => url.searchParams.get('q') === 'энергомаш');
    await page.locator('.ref-table .ref-title').filter({ hasText: 'НПО «Энергомаш»' }).waitFor();
    if ((await page.locator('.ref-table tbody tr').count()) !== 1) throw new Error('Ожидалась одна организация');
    await page.locator('.ref-table .ref-title').first().click();
    await page.waitForURL(/\/references\/organizations\/\d+$/);
    await page.getByRole('heading', { name: 'Исторические наименования' }).waitFor();

    await page.goto(`${baseUrl}/references/persons`, { waitUntil: 'networkidle' });
    await page.locator('.ref-table .ref-title').filter({ hasText: 'Королёв' }).first().click();
    await page.waitForURL(/\/references\/persons\/\d+$/);
    await page.getByRole('heading', { level: 1 }).filter({ hasText: 'Королёв' }).waitFor();
    await page.getByRole('link', { name: /Р-7/ }).first().waitFor();

    await page.goto(`${baseUrl}/references/equipment-classes`, { waitUntil: 'networkidle' });
    await page.locator('.ref-table .ref-title').filter({ hasText: 'Ракеты-носители' }).click();
    await page.waitForURL(/\/references\/equipment-classes\/\d+$/);
    await page.getByRole('link', { name: 'Р-7' }).waitFor();
    await page.goto(`${baseUrl}/references/sources`, { waitUntil: 'networkidle' });
    await page.locator('.ref-table .ref-title').first().waitFor();
  });
  await context.close();
}


{
  const { context, page } = await newPage();
  await step('Редактор: служебный раздел, кнопка «Редактировать», отсутствие админ-блока', async () => {
    await loginDemo(page, 'Редактор');
    await page.goto(`${baseUrl}/service`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Доступно редактору' }).waitFor();
    if (await page.getByRole('heading', { name: 'Дополнительно администратору' }).count()) {
      throw new Error('Блок администратора не должен показываться редактору');
    }
    await page.locator('.stat-card').filter({ hasText: 'Карточек всего' }).waitFor();
    await page.goto(`${baseUrl}/catalog/1`, { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Редактировать', exact: true }).waitFor();
  });

  await step('Пользователь: служебный раздел закрыт, «Редактировать» отсутствует', async () => {
    const { context: userContext, page: userPage } = await newPage();
    await loginDemo(userPage, 'Пользователь');
    await userPage.goto(`${baseUrl}/service`, { waitUntil: 'networkidle' });
    await userPage.getByText('Недостаточно прав').first().waitFor();
    await userPage.goto(`${baseUrl}/catalog/1`, { waitUntil: 'networkidle' });
    if (await userPage.getByRole('link', { name: 'Редактировать', exact: true }).count()) {
      throw new Error('Кнопка редактирования видна пользователю');
    }
    await userContext.close();
  });

  await step('Администратор: полный служебный раздел со сводкой пользователей', async () => {
    const { context: adminContext, page: adminPage } = await newPage();
    await loginDemo(adminPage, 'Администратор');
    await adminPage.goto(`${baseUrl}/service`, { waitUntil: 'networkidle' });
    await adminPage.getByRole('heading', { name: 'Дополнительно администратору' }).waitFor();
    await adminPage.locator('.stat-card').filter({ hasText: 'Пользователей' }).waitFor();
    await adminPage.goto(`${baseUrl}/catalog/1`, { waitUntil: 'networkidle' });
    await adminPage.getByRole('link', { name: 'Редактировать', exact: true }).click();
    await adminPage.waitForURL((url) => url.pathname === '/service' && url.searchParams.get('product') === '1');
    await adminPage.getByText('Редактирование карточки №1').waitFor();
    await adminContext.close();
  });

  await step('Гость: служебный раздел требует вход', async () => {
    await page.context().clearCookies();
    await page.goto(`${baseUrl}/service`, { waitUntil: 'networkidle' });
    await page.getByText('Войдите, чтобы открыть служебный раздел').waitFor();
  });
  await context.close();
}

{
  const { context, page } = await newPage();
  await step('Регистрация: новая учётная запись, вход, пустые подборки и избранное', async () => {
    const suffix = String(Date.now() % 1000000);
    const loginName = `e2e_${suffix}`;
    await page.goto(`${baseUrl}/register`, { waitUntil: 'networkidle' });
    await page.getByLabel(/Логин/).fill(loginName);
    await page.getByLabel(/Email/).fill(`${loginName}@example.com`);
    await page.getByLabel(/Отображаемое имя/).fill('Пользователь E2E');
    await page.getByLabel(/^Пароль/).fill('password123');
    await page.getByLabel(/Повтор пароля/).fill('password123');
    await page.getByRole('button', { name: 'Зарегистрироваться', exact: true }).click();
    await page.waitForURL(/\/account$/);
    await page.locator('.user-menu__button').filter({ hasText: 'Пользователь E2E' }).waitFor();
    await page.goto(`${baseUrl}/collections`, { waitUntil: 'networkidle' });
    await page.getByText('Подборок пока нет').waitFor();
    await page.goto(`${baseUrl}/favorites`, { waitUntil: 'networkidle' });
    await page.getByText('В избранном пока ничего нет').waitFor();

    await page.locator('.user-menu__button').click();
    await page.getByRole('button', { name: 'Выйти', exact: true }).click();
    await page.waitForURL(/\/catalog$/);
    await page.goto(`${baseUrl}/register`, { waitUntil: 'networkidle' });
    await page.getByLabel(/Логин/).fill(loginName);
    await page.getByLabel(/Email/).fill(`other_${loginName}@example.com`);
    await page.getByLabel(/Отображаемое имя/).fill('Дубль');
    await page.getByLabel(/^Пароль/).fill('password123');
    await page.getByLabel(/Повтор пароля/).fill('password123');
    await page.getByRole('button', { name: 'Зарегистрироваться', exact: true }).click();
    await page.getByText('Пользователь с таким логином уже существует.').waitFor();
  });
  await context.close();
}


{
  const { context, page } = await newPage();
  await step('Вход: после пяти неудачных попыток показывается блокировка', async () => {
    await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
    await page.locator('#login-login').fill('user_orlov');
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      await page.locator('#login-password').fill(`wrong-${attempt}`);
      await page.getByRole('button', { name: 'Войти', exact: true }).click();
      await page.getByText('Неверный логин или пароль.').waitFor();
    }
    await page.locator('#login-password').fill('wrong-5');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await page.getByText(/заблокирована на 15 минут/).first().waitFor();
    await page.locator('#login-password').fill('demo12345');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await page.getByText(/заблокирована на 15 минут/).first().waitFor();
  });
  await context.close();
}


{
  const { context, page } = await newPage(390, 844);
  await step('Мобильный каталог: фильтры раскрываются, применяются и закрываются', async () => {
    await page.goto(`${baseUrl}/catalog`, { waitUntil: 'networkidle' });
    await page.locator('.product-table tbody tr').first().waitFor();
    const toggle = page.locator('.filter-toggle');
    await toggle.waitFor();
    if (await page.locator('.filter-panel').isVisible()) throw new Error('На мобильном панель фильтров должна быть свёрнута');
    await toggle.click();
    await page.locator('.filter-panel.is-open').waitFor();
    await page.getByRole('radio', { name: /^Ракеты-носители/ }).check();
    await page.waitForURL((url) => url.searchParams.get('class') === 'RN');
    await page.locator('.catalog-count').filter({ hasText: 'из 8' }).waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 1) throw new Error(`Горизонтальная прокрутка на мобильном: ${overflow}px`);
  });

  await step('Мобильная карточка: действия доступны и не вызывают прокрутку', async () => {
    await page.goto(`${baseUrl}/catalog/1`, { waitUntil: 'networkidle' });
    await page.locator('.product-hero').waitFor();
    await page.getByRole('button', { name: 'Печать', exact: true }).waitFor();
    await page.locator('.stages-table').waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 1) throw new Error(`Горизонтальная прокрутка на мобильной карточке: ${overflow}px`);
  });
  await context.close();
}


{
  const { context, page } = await newPage();
  await step('Каталог и карточка: обложки и галерея с alt, подписью и лицензией', async () => {
    await page.goto(`${baseUrl}/catalog`, { waitUntil: 'networkidle' });
    await page.locator('.product-table tbody tr').first().waitFor();
    const rowFigure = page.locator('.product-table figure.media-figure').first();
    const rowImage = rowFigure.locator('img');
    await rowImage.waitFor();
    await page.waitForFunction(() => {
      const image = document.querySelector('.product-table figure.media-figure img');
      return Boolean(image && image.complete && image.naturalWidth > 0);
    });
    if (!(await rowImage.getAttribute('alt'))?.trim()) {
      throw new Error('У миниатюры каталога пустой alt');
    }
    const rowCredit = (await rowFigure.locator('figcaption').textContent()) ?? '';
    if (!rowCredit.includes('Автор:') || !rowCredit.includes('Лицензия:')) {
      throw new Error('В миниатюре каталога нет автора или лицензии');
    }

    await page.goto(`${baseUrl}/catalog/1`, { waitUntil: 'networkidle' });
    await page.locator('.product-hero .media-figure__img').waitFor();
    const cover = page.locator('.product-hero .media-figure__img');
    await page.waitForFunction(() => {
      const image = document.querySelector('.product-hero .media-figure__img');
      return Boolean(image && image.complete && image.naturalWidth > 0);
    });
    if (!(await cover.getAttribute('alt'))?.trim()) {
      throw new Error('У обложки карточки пустой alt');
    }
    const galleryFigures = page.locator('.gallery-grid figure.media-figure');
    const galleryCount = await galleryFigures.count();
    if (galleryCount < 3) throw new Error(`В галерее карточки ожидалось не менее 3 изображений, найдено ${galleryCount}`);
    const firstGalleryImage = galleryFigures.first().locator('img');
    await firstGalleryImage.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const image = document.querySelector('.gallery-grid figure.media-figure img');
      return Boolean(image && image.complete && image.naturalWidth > 0);
    });
    const galleryCredit = (await galleryFigures.first().locator('figcaption').textContent()) ?? '';
    if (!galleryCredit.includes('Автор:') || !galleryCredit.includes('Лицензия:')) {
      throw new Error('В галерее карточки нет автора или лицензии');
    }
  });

  await step('Справочники и хронология: портреты, фото и плейсхолдеры без битых картинок', async () => {
    await page.goto(`${baseUrl}/references/persons/1`, { waitUntil: 'networkidle' });
    await page.locator('.ref-detail-head__media .media-figure__img').waitFor();
    await page.waitForFunction(() => {
      const image = document.querySelector('.ref-detail-head__media .media-figure__img');
      return Boolean(image && image.complete && image.naturalWidth > 0);
    });

    await page.goto(`${baseUrl}/references/organizations/4`, { waitUntil: 'networkidle' });
    await page.locator('.ref-detail-head__media .media-placeholder').waitFor();
    if (await page.locator('.ref-detail-head__media img').count()) {
      throw new Error('Для организации без фотографии показана картинка вместо плейсхолдера');
    }

    await page.goto(`${baseUrl}/timeline`, { waitUntil: 'networkidle' });
    const eventImage = page.locator('.timeline-card .media-figure__img').first();
    await eventImage.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const image = document.querySelector('.timeline-card .media-figure__img');
      return Boolean(image && image.complete && image.naturalWidth > 0);
    });

    const broken = await page.evaluate(
      () => Array.from(document.images).filter((image) => image.complete && image.naturalWidth === 0).length,
    );
    if (broken > 0) throw new Error(`Битых изображений на странице: ${broken}`);
  });
  await context.close();
}

await browser.close();

console.log(`\nИтого: успешно ${passed}, ошибок ${failed}.`);
if (failed > 0) process.exitCode = 1;
