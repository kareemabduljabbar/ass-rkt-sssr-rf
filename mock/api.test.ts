import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type {
  AuthResponse,
  CatalogFacets,
  CollectionDetail,
  CollectionsResponse,
  CompareResponse,
  EventItem,
  FavoritesResponse,
  MeResponse,
  MediaImage,
  OrganizationDetail,
  Paginated,
  PersonDetail,
  ProductCard,
  ProductSummary,
  ServiceSummary,
  SourceDetail,
} from '../src/api/types';
import { MockApi, type MockResponse } from './api';
import type { MediaData } from './media-types';
import type { SeedData } from './seed-types';

const seed = JSON.parse(readFileSync(new URL('./seed.json', import.meta.url), 'utf8')) as SeedData;
const media = JSON.parse(readFileSync(new URL('./media.json', import.meta.url), 'utf8')) as MediaData;

interface CallOptions {
  query?: Record<string, string>;
  body?: unknown;
  token?: string;
}

function call(api: MockApi, method: string, path: string, options: CallOptions = {}): MockResponse {
  return api.handle({
    method,
    path,
    query: new URLSearchParams(options.query ?? {}),
    body: options.body,
    cookies: options.token ? { ass_session: options.token } : {},
  });
}

function ok<T>(response: MockResponse, status = 200): T {
  expect(response.status, JSON.stringify(response.body)).toBe(status);
  return response.body as T;
}

function errorCode(response: MockResponse): string {
  return (response.body as { error: { code: string } }).error.code;
}

function login(api: MockApi, loginName: string, password = 'demo12345'): string {
  const response = call(api, 'POST', '/auth/token', { body: { login: loginName, password } });
  return ok<AuthResponse>(response).token as string;
}

function productList(api: MockApi, query: Record<string, string> = {}): Paginated<ProductSummary> {
  return ok<Paginated<ProductSummary>>(call(api, 'GET', '/products', { query }));
}

describe('Каталог и карточка изделия (mock API)', () => {
  it('публичный каталог отдаёт только опубликованные карточки с пагинацией', () => {
    const api = new MockApi(seed);
    const first = productList(api);
    expect(first.pagination).toEqual({ page: 1, page_size: 10, total: 16, pages: 2 });
    expect(first.items).toHaveLength(10);
    expect(first.items.every((item) => item.is_published)).toBe(true);
    expect(first.items.some((item) => item.name === '«Союз-5»')).toBe(false);

    const second = productList(api, { page: '2' });
    expect(second.items).toHaveLength(6);
    expect(second.pagination.page).toBe(2);
  });

  it('ищет по наименованию, индексам и синонимам без учёта регистра и частично', () => {
    const api = new MockApi(seed);
    expect(productList(api, { q: 'союз' }).items.map((item) => item.name)).toEqual(['«Союз-2.1б»']);
    expect(productList(api, { q: 'soyuz-2.1b' }).items[0]?.name).toBe('«Союз-2.1б»');
    expect(productList(api, { q: '8к72к' }).items[0]?.name).toBe('«Восток»');
    expect(productList(api, { q: 'дос-6' }).items[0]?.name).toBe('«Мир»');
    expect(productList(api, { q: 'совершенно-несуществующий-запрос' }).items).toEqual([]);
  });

  it('поддерживает фильтры по классу (с дочерними), разработчику, топливу, ступеням и массе', () => {
    const api = new MockApi(seed);
    const rockets = productList(api, { class: 'RN', page_size: '100' });
    expect(rockets.pagination.total).toBe(8);
    expect(rockets.items.every((item) => item.class_code === 'RN')).toBe(true);

    const spacecraft = productList(api, { class: 'KA', page_size: '100' });
    expect(spacecraft.pagination.total).toBe(4);
    expect(spacecraft.items.some((item) => item.class_code === 'OS')).toBe(true);

    const developer = productList(api, { developer: '3', page_size: '100' });
    expect(developer.pagination.total).toBe(3);
    expect(developer.items.map((item) => item.name)).toEqual([
      '«Ангара-А5»',
      '«Бриз-М»',
      '«Протон-М»',
    ]);

    expect(productList(api, { propellant: '1', page_size: '100' }).pagination.total).toBe(8);
    expect(productList(api, { stages: '3', page_size: '100' }).pagination.total).toBe(5);
    expect(productList(api, { mass_min: '500', mass_max: '800', page_size: '100' }).pagination.total).toBe(3);
    expect(
      productList(api, { period_from: '1990', period_to: '2015', page_size: '100' }).pagination.total,
    ).toBe(6);
    expect(
      productList(api, { purpose: 'Орбитальная станция', page_size: '100' }).items.map((item) => item.name),
    ).toEqual(['«Мир»']);
  });

  it('сортирует по числовым характеристикам в обе стороны, помещая пропуски в конец', () => {
    const api = new MockApi(seed);
    const desc = productList(api, {
      sort: 'launch_mass_t',
      order: 'desc',
      page_size: '100',
    });
    expect(desc.items[0]?.name).toBe('Н-1');
    expect(desc.items[1]?.name).toBe('«Энергия»');
    const firstMissing = desc.items.findIndex((item) => item.launch_mass_t === null);
    expect(firstMissing).toBeGreaterThan(0);
    expect(desc.items.slice(firstMissing).every((item) => item.launch_mass_t === null)).toBe(true);

    const asc = productList(api, { sort: 'first_launch_year', order: 'asc', page_size: '100' });
    const years = asc.items.map((item) => item.first_launch_year).filter((year): year is number => year !== null);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    expect(asc.items[0]?.first_launch_year).toBe(1957);

    const massAsc = productList(api, { sort: 'launch_mass_t', order: 'asc', page_size: '100' });
    const firstMissingAsc = massAsc.items.findIndex((item) => item.launch_mass_t === null);
    expect(firstMissingAsc).toBeGreaterThan(0);
    expect(massAsc.items.slice(firstMissingAsc).every((item) => item.launch_mass_t === null)).toBe(true);
  });

  it('возвращает ошибки на некорректные параметры', () => {
    const api = new MockApi(seed);
    expect(call(api, 'GET', '/products', { query: { page: 'abc' } }).status).toBe(400);
    expect(call(api, 'GET', '/products', { query: { sort: 'unknown' } }).status).toBe(400);
    expect(call(api, 'GET', '/products', { query: { mass_min: '500', mass_max: '100' } }).status).toBe(400);
    expect(call(api, 'GET', '/products', { query: { mass_min: 'abc' } }).status).toBe(400);
    expect(call(api, 'GET', '/products/9999').status).toBe(404);
  });

  it('отдаёт фасеты отбора по опубликованному каталогу', () => {
    const api = new MockApi(seed);
    const facets = ok<CatalogFacets>(call(api, 'GET', '/products/facets'));
    expect(facets.classes.map((item) => `${item.code}:${item.count}`)).toEqual([
      'RN:8',
      'KA:4',
      'RB:2',
      'ZHRD:2',
      'OS:1',
    ]);
    expect(facets.propellants.find((item) => item.name === 'керосин')?.count).toBe(8);
    expect(facets.ranges).toEqual({
      year_min: 1957,
      year_max: 2014,
      mass_min: 267,
      mass_max: 2750,
      stages_min: 2,
      stages_max: 5,
    });
    expect(facets.stages).toEqual([
      { value: 2, count: 2 },
      { value: 3, count: 5 },
      { value: 5, count: 1 },
    ]);
  });

  it('собирает полную карточку изделия из связанных таблиц', () => {
    const api = new MockApi(seed);
    const card = ok<ProductCard>(call(api, 'GET', '/products/1'));
    expect(card.name).toBe('Р-7');
    expect(card.class.code).toBe('RN');
    expect(card.developer?.short_name).toBe('РКК «Энергия»');
    expect(card.characteristics.find((item) => item.key === 'launch_mass_t')).toMatchObject({
      value: 267,
      unit: 'т',
    });
    expect(card.characteristics.find((item) => item.key === 'payload_sso_t')?.value).toBeNull();
    expect(card.stages).toHaveLength(2);
    expect(card.stages[0]?.engines[0]).toMatchObject({ name: 'РД-107', count: 4, is_public: true });
    expect(card.sources).toHaveLength(3);
    expect(card.actualized_on).toBe('2025-02-10');
    expect(card.sources.find((item) => item.source.title === 'Космонавтика: Энциклопедия')?.next_check_on).toBe(
      '2026-01-15',
    );
    expect(card.launches_count).toBe(2);
    expect(card.successful_launches_count).toBe(2);
    expect(card.links.some((link) => link.product.name === '«Спутник»' && !link.product.is_public)).toBe(true);
    expect(card.aliases.map((alias) => alias.alias)).toContain('8К71');
  });

  it('скрывает неопубликованные карточки от гостя и показывает их редактору', () => {
    const api = new MockApi(seed);
    expect(call(api, 'GET', '/products/9').status).toBe(404);
    const editorToken = login(api, 'editor');
    const hidden = ok<ProductCard>(call(api, 'GET', '/products/9', { token: editorToken }));
    expect(hidden.name).toBe('«Союз-5»');
    expect(hidden.is_published).toBe(false);
  });

  it('исключает отменённые изделия из публичного каталога и карточки', () => {
    const modified = structuredClone(seed);
    const cancelled = modified.products.find((product) => product.id === 1);
    if (!cancelled) throw new Error('В seed нет изделия 1');
    cancelled.status = 'отменена';
    const api = new MockApi(modified);
    const list = productList(api, { page_size: '100' });
    expect(list.pagination.total).toBe(15);
    expect(list.items.some((item) => item.id === 1)).toBe(false);
    expect(call(api, 'GET', '/products/1').status).toBe(404);
    const editorToken = login(api, 'editor');
    expect(call(api, 'GET', '/products/1', { token: editorToken }).status).toBe(200);
  });
});

describe('Сравнение, хронология и справочники (mock API)', () => {
  it('строит сравнение от 2 до 5 изделий и отклоняет недопустимое число', () => {
    const api = new MockApi(seed);
    const comparison = ok<CompareResponse>(call(api, 'GET', '/compare', { query: { ids: '1,3,8' } }));
    expect(comparison.items.map((item) => item.name)).toEqual(['Р-7', '«Восток»', '«Союз-2.1б»']);
    expect(comparison.items[0]?.propellant_names).toEqual(['керосин', 'жидкий кислород']);
    expect(comparison.items[0]?.characteristics.find((item) => item.key === 'launch_mass_t')?.value).toBe(267);
    expect(call(api, 'GET', '/compare', { query: { ids: '1' } }).status).toBe(400);
    expect(call(api, 'GET', '/compare', { query: { ids: '1,3,8,10,14,16' } }).status).toBe(400);
    expect(call(api, 'GET', '/compare', { query: { ids: '1,3,abc' } }).status).toBe(400);
    expect(call(api, 'GET', '/compare', { query: { ids: '1,3,9999' } }).status).toBe(404);
  });

  it('фильтрует хронологию по периоду, типу и изделию, поддерживает порядок', () => {
    const api = new MockApi(seed);
    const all = ok<Paginated<EventItem>>(call(api, 'GET', '/events'));
    expect(all.pagination.total).toBe(9);
    expect(all.items[0]?.event_date).toBe('1957-10-04');

    const failures = ok<Paginated<EventItem>>(call(api, 'GET', '/events', { query: { event_type: 'failure' } }));
    expect(failures.items.map((item) => item.title)).toEqual(['Авария «Луны-25»']);

    const r7 = ok<Paginated<EventItem>>(call(api, 'GET', '/events', { query: { product_id: '1' } }));
    expect(r7.items).toHaveLength(1);
    expect(r7.items[0]?.product?.name).toBe('Р-7');

    const period = ok<Paginated<EventItem>>(
      call(api, 'GET', '/events', { query: { date_from: '1990-01-01', date_to: '2000-12-31' } }),
    );
    expect(period.items.map((item) => item.event_date)).toEqual(['1998-11-20']);

    const desc = ok<Paginated<EventItem>>(call(api, 'GET', '/events', { query: { order: 'desc' } }));
    expect(desc.items[0]?.event_date).toBe('2023-08-11');

    expect(call(api, 'GET', '/events', { query: { date_from: '2023-13-40' } }).status).toBe(400);
    expect(call(api, 'GET', '/events', { query: { event_type: 'unknown' } }).status).toBe(400);
  });

  it('отдаёт справочники с поиском, пагинацией и связанными изделиями', () => {
    const api = new MockApi(seed);
    const orgs = ok<Paginated<OrganizationDetail>>(
      call(api, 'GET', '/references/organizations', { query: { page_size: '100' } }),
    );
    expect(orgs.pagination.total).toBe(15);

    const energy = ok<OrganizationDetail>(call(api, 'GET', '/references/organizations/1'));
    expect(energy.short_name).toBe('РКК «Энергия»');
    expect(energy.name_history).toHaveLength(4);
    expect(energy.related_products.length).toBeGreaterThan(0);
    expect(energy.related_products.every((item) => item.product.is_public)).toBe(true);

    const search = ok<Paginated<OrganizationDetail>>(
      call(api, 'GET', '/references/organizations', { query: { q: 'энергомаш' } }),
    );
    expect(search.pagination.total).toBe(1);
    expect(search.items[0]?.short_name).toBe('НПО «Энергомаш»');

    const classes = ok<Paginated<{ code: string; product_count: number }>>(
      call(api, 'GET', '/references/equipment-classes', { query: { page_size: '100' } }),
    );
    expect(classes.items.find((item) => item.code === 'RN')?.product_count).toBe(8);
    expect(classes.items.find((item) => item.code === 'KA')?.product_count).toBe(4);

    const sources = ok<Paginated<{ title: string }>>(
      call(api, 'GET', '/references/sources', { query: { page_size: '100' } }),
    );
    expect(sources.pagination.total).toBe(11);
    const source = ok<SourceDetail>(call(api, 'GET', '/references/sources/1'));
    expect(source.related_products.length).toBeGreaterThan(0);
    expect(source.related_products[0]?.next_check_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    expect(call(api, 'GET', '/references/unknown').status).toBe(404);
    expect(call(api, 'GET', '/references/persons/999').status).toBe(404);
  });
});

describe('Аутентификация, роли и служебные данные (mock API)', () => {
  it('выдаёт сессию, различает роли и защищает служебную сводку', () => {
    const api = new MockApi(seed);
    expect(call(api, 'GET', '/service/summary').status).toBe(401);
    const userToken = login(api, 'user_smirnov');
    expect(call(api, 'GET', '/service/summary', { token: userToken }).status).toBe(403);
    const me = ok<MeResponse>(call(api, 'GET', '/auth/me', { token: userToken }));
    expect(me.user?.login).toBe('user_smirnov');
    expect(me.user?.role).toBe('user');

    const editorToken = login(api, 'editor');
    const editorSummary = ok<ServiceSummary>(
      call(api, 'GET', '/service/summary', { token: editorToken }),
    );
    expect(editorSummary.cards_total).toBe(48);
    expect(editorSummary.cards_published).toBe(16);
    expect(editorSummary.cards_without_sources).toBe(32);
    expect(editorSummary.average_completeness).toBe(6.8);
    expect(editorSummary.collections_total).toBe(5);
    expect(editorSummary.users_total).toBeNull();

    const adminToken = login(api, 'admin');
    const adminSummary = ok<ServiceSummary>(call(api, 'GET', '/service/summary', { token: adminToken }));
    expect(adminSummary.users_total).toBe(6);
  });

  it('блокирует учётную запись после пяти неудачных попыток на 15 минут', () => {
    const api = new MockApi(seed);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = call(api, 'POST', '/auth/token', {
        body: { login: 'user_orlov', password: 'wrong-password' },
      });
      expect(response.status).toBe(401);
    }
    const fifth = call(api, 'POST', '/auth/token', {
      body: { login: 'user_orlov', password: 'wrong-password' },
    });
    expect(fifth.status).toBe(423);
    expect(errorCode(fifth)).toBe('account_locked');
    const blockedCorrect = call(api, 'POST', '/auth/token', {
      body: { login: 'user_orlov', password: 'demo12345' },
    });
    expect(blockedCorrect.status).toBe(423);
  });

  it('регистрирует пользователя с проверкой уникальности и логина, выдаёт роль user', () => {
    const api = new MockApi(seed);
    const created = ok<AuthResponse>(
      call(api, 'POST', '/auth/register', {
        body: {
          login: 'new_user',
          email: 'new@example.com',
          display_name: 'Новый пользователь',
          password: 'password123',
        },
      }),
      201,
    );
    expect(created.user.role).toBe('user');
    expect(created.token).toBeTruthy();
    const me = ok<MeResponse>(call(api, 'GET', '/auth/me', { token: created.token }));
    expect(me.user?.login).toBe('new_user');

    const duplicate = call(api, 'POST', '/auth/register', {
      body: {
        login: 'new_user',
        email: 'another@example.com',
        display_name: 'Другой',
        password: 'password123',
      },
    });
    expect(duplicate.status).toBe(400);
    expect(errorCode(duplicate)).toBe('validation_error');
    expect((duplicate.body as { error: { fields?: Record<string, string> } }).error.fields?.login).toBeTruthy();

    const badLogin = call(api, 'POST', '/auth/register', {
      body: {
        login: 'BadLogin',
        email: 'bad@example.com',
        display_name: 'Плохой логин',
        password: 'password123',
      },
    });
    expect(badLogin.status).toBe(400);
  });

  it('меняет пароль и проверяет текущий пароль', () => {
    const api = new MockApi(seed);
    const token = login(api, 'user_smirnov');
    const wrong = call(api, 'POST', '/auth/password', {
      token,
      body: { current_password: 'wrong', new_password: 'newpassword1' },
    });
    expect(wrong.status).toBe(400);
    const changed = call(api, 'POST', '/auth/password', {
      token,
      body: { current_password: 'demo12345', new_password: 'newpassword1' },
    });
    expect(changed.status).toBe(200);
    expect(call(api, 'POST', '/auth/token', { body: { login: 'user_smirnov', password: 'demo12345' } }).status).toBe(401);
    expect(
      call(api, 'POST', '/auth/token', { body: { login: 'user_smirnov', password: 'newpassword1' } }).status,
    ).toBe(200);
  });

  it('разграничивает доступ к подборкам, поддерживает CRUD, лимит дублей и экспорт CSV', () => {
    const api = new MockApi(seed);
    const token = login(api, 'user_smirnov');
    const initial = ok<CollectionsResponse>(call(api, 'GET', '/collections', { token }));
    expect(initial.items).toHaveLength(1);
    expect(initial.items[0]?.title).toBe('Пионеры космонавтики');
    expect(initial.items[0]?.items_count).toBe(2);

    const created = ok<CollectionDetail>(
      call(api, 'POST', '/collections', {
        token,
        body: { title: 'Новая подборка', description: 'Проверка', is_public: false },
      }),
      201,
    );
    expect(created.title).toBe('Новая подборка');

    const duplicateTitle = call(api, 'POST', '/collections', {
      token,
      body: { title: 'новая подборка' },
    });
    expect(duplicateTitle.status).toBe(400);
    expect(
      (duplicateTitle.body as { error: { fields?: Record<string, string> } }).error.fields?.title,
    ).toBeTruthy();

    const withItem = ok<CollectionDetail>(
      call(api, 'POST', `/collections/${created.id}/items`, { token, body: { product_id: 1 } }),
      201,
    );
    expect(withItem.items).toHaveLength(1);
    expect(withItem.items[0]?.product.name).toBe('Р-7');

    const duplicateItem = call(api, 'POST', `/collections/${created.id}/items`, {
      token,
      body: { product_id: 1 },
    });
    expect(duplicateItem.status).toBe(409);
    expect(errorCode(duplicateItem)).toBe('duplicate_item');

    const hiddenProduct = call(api, 'POST', `/collections/${created.id}/items`, {
      token,
      body: { product_id: 9 },
    });
    expect(hiddenProduct.status).toBe(404);

    const otherToken = login(api, 'user_kuznecova');
    expect(call(api, 'GET', `/collections/${created.id}`, { token: otherToken }).status).toBe(403);

    const updated = ok<CollectionDetail>(
      call(api, 'PATCH', `/collections/${created.id}`, {
        token,
        body: { title: 'Переименованная подборка', is_public: true },
      }),
    );
    expect(updated.title).toBe('Переименованная подборка');
    expect(updated.is_public).toBe(true);

    const csv = call(api, 'GET', `/collections/${created.id}/export`, { token });
    expect(csv.status).toBe(200);
    expect(csv.headers?.['Content-Type']).toContain('text/csv');
    expect(String(csv.body).startsWith('\uFEFF')).toBe(true);
    expect(String(csv.body)).toContain('Позиция;Наименование;Класс;Индекс;Год первого пуска;Примечание');
    expect(String(csv.body)).toContain('Р-7');

    const removed = ok<CollectionDetail>(
      call(api, 'DELETE', `/collections/${created.id}/items/1`, { token }),
    );
    expect(removed.items).toHaveLength(0);

    expect(call(api, 'DELETE', `/collections/${created.id}`, { token }).status).toBe(204);
    expect(call(api, 'GET', `/collections/${created.id}`, { token }).status).toBe(404);
  });

  it('ведёт избранное пользователя и требует вход', () => {
    const api = new MockApi(seed);
    expect(call(api, 'GET', '/favorites').status).toBe(401);
    const token = login(api, 'user_smirnov');
    const initial = ok<FavoritesResponse>(call(api, 'GET', '/favorites', { token }));
    expect(initial.items.map((item) => item.name)).toContain('Р-7');
    expect(initial.items).toHaveLength(2);

    expect(call(api, 'PUT', '/favorites/3', { token }).status).toBe(200);
    expect(call(api, 'PUT', '/favorites/3', { token }).status).toBe(200);
    expect(ok<FavoritesResponse>(call(api, 'GET', '/favorites', { token })).items).toHaveLength(3);

    expect(call(api, 'DELETE', '/favorites/3', { token }).status).toBe(200);
    expect(ok<FavoritesResponse>(call(api, 'GET', '/favorites', { token })).items).toHaveLength(2);
    expect(call(api, 'PUT', '/favorites/9', { token }).status).toBe(404);
  });
});

describe('Изображения (расширение контракта, mock-данные)', () => {
  it('отдаёт обложки опубликованным изделиям и галерею карточки', () => {
    const api = new MockApi(seed, media);
    const list = productList(api, { page_size: '100' });
    expect(list.items).toHaveLength(16);
    for (const item of list.items) {
      expect(item.cover, item.name).not.toBeNull();
      expect(item.cover?.url.startsWith('/images/')).toBe(true);
      expect(item.cover?.alt.length).toBeGreaterThan(5);
      expect(item.cover?.caption.length).toBeGreaterThan(5);
      expect(item.cover?.author.length).toBeGreaterThan(1);
      expect(item.cover?.source).toBe('Wikimedia Commons');
      expect(item.cover?.license).toBeTruthy();
    }

    const card = ok<ProductCard>(call(api, 'GET', '/products/1'));
    expect(card.cover).not.toBeNull();
    expect(card.gallery.length).toBeGreaterThan(0);
    expect(card.gallery.every((image) => image.url !== card.cover?.url)).toBe(true);
    expect(card.gallery.every((image) => image.alt && image.caption && image.author && image.license)).toBe(true);
    expect(card.cover).toMatchObject({
      source: 'Wikimedia Commons',
      url: '/images/products/r7-launch.jpg',
    });

    const comparison = ok<CompareResponse>(call(api, 'GET', '/compare', { query: { ids: '1,3,8' } }));
    expect(comparison.items.every((item) => item.cover !== null)).toBe(true);
  });

  it('отдаёт изображения справочников, событий и связанных ссылок', () => {
    const api = new MockApi(seed, media);
    const organizations = ok<Paginated<OrganizationDetail>>(
      call(api, 'GET', '/references/organizations', { query: { page_size: '100' } }),
    );
    expect(organizations.items.filter((item) => item.image !== null).length).toBeGreaterThan(0);
    expect(organizations.items.find((item) => item.id === 1)?.image).not.toBeNull();
    expect(organizations.items.find((item) => item.id === 4)?.image).toBeNull();

    const person = ok<PersonDetail>(call(api, 'GET', '/references/persons/1'));
    expect(person.image?.caption).toContain('Королёв');
    const persons = ok<Paginated<PersonDetail>>(
      call(api, 'GET', '/references/persons', { query: { page_size: '100' } }),
    );
    expect(persons.items.some((item) => item.image === null)).toBe(true);

    const events = ok<Paginated<EventItem>>(
      call(api, 'GET', '/events', { query: { page_size: '100' } }),
    );
    expect(events.items).toHaveLength(9);
    expect(events.items.every((item) => item.image !== null)).toBe(true);

    const card = ok<ProductCard>(call(api, 'GET', '/products/1'));
    expect(card.links.some((link) => link.product.cover !== null)).toBe(true);
    expect(card.designers[0]?.image).not.toBeNull();
  });

  it('все файлы существуют локально, а метаданные изображений заполнены', () => {
    const entries = [
      ...Object.values(media.products).flatMap((entry) => [
        ...(entry.cover ? [entry.cover] : []),
        ...entry.gallery,
      ]),
      ...Object.values(media.persons),
      ...Object.values(media.organizations),
      ...Object.values(media.equipmentClasses),
      ...Object.values(media.events),
      ...Object.values(media.site),
    ] as MediaImage[];
    expect(entries.length).toBeGreaterThan(50);
    for (const image of entries) {
      expect(image.url.startsWith('/images/'), image.url).toBe(true);
      expect(actionable(image.alt), `${image.url}: alt`).toBe(true);
      expect(actionable(image.caption), `${image.url}: caption`).toBe(true);
      expect(actionable(image.author), `${image.url}: author`).toBe(true);
      expect(image.source).toBe('Wikimedia Commons');
      expect(image.license, image.url).toMatch(/^(Public domain|CC0|CC BY(-SA)? \d\.\d)$/);
      expect(existsSync(join(process.cwd(), 'public', image.url)), image.url).toBe(true);
    }
  });
});

function actionable(value: string): boolean {
  return value.trim().length > 1;
}
