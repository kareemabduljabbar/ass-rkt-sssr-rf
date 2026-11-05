
import { randomBytes } from 'node:crypto';
import type {
  AuthResponse,
  CatalogFacets,
  Characteristic,
  CollectionDetail,
  CollectionItem,
  CollectionSummary,
  CollectionsResponse,
  CompareItem,
  CompareResponse,
  CountryRef,
  EquipmentClassDetail,
  EquipmentClassSummary,
  EventItem,
  EventTypeRef,
  FamilyRef,
  FavoritesResponse,
  LaunchDTO,
  LaunchSiteRef,
  MeResponse,
  OrganizationDetail,
  OrganizationRef,
  OrganizationSummary,
  Paginated,
  PersonDetail,
  PersonSummary,
  ProductCard,
  ProductLinkDTO,
  ProductRef,
  ProductSummary,
  PropellantRef,
  PropellantSummary,
  RoleCode,
  RoleRef,
  ServiceSummary,
  SourceDetail,
  SourceLink,
  SourceSummary,
  SourceTypeRef,
  StageDTO,
  User,
} from '../src/api/types';
import type {
  SeedCollection,
  SeedCollectionItem,
  SeedData,
  SeedLaunch,
  SeedOrganization,
  SeedPerson,
  SeedProduct,
  SeedRole,
  SeedSource,
  SeedStage,
  SeedStageEngine,
  SeedUser,
} from './seed-types';
import { EMPTY_MEDIA, type MediaData } from './media-types';

export const DEMO_PASSWORD = 'demo12345';

export interface MockRequest {
  method: string;

  path: string;
  query: URLSearchParams;
  body: unknown;
  cookies: Record<string, string>;
  authorization?: string;
}

export interface MockResponse {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

interface UserRecord extends SeedUser {
  role_code: RoleCode;
  role_name: string;
  password: string;
}

interface CollectionRecord {
  id: number;
  user_id: number;
  title: string;
  description: string | null;
  is_public: boolean;
  created_at: string;
  items: Array<{ product_id: number; position: number; note: string | null }>;
}

interface FavoriteRecord {
  user_id: number;
  product_id: number;
  added_at: string;
}

const SEED_CREATED_AT = '2025-03-15T10:00:00.000Z';
const SESSION_COOKIE = 'ass_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const MAX_COLLECTION_ITEMS = 50;

const collator = new Intl.Collator('ru', { sensitivity: 'base', numeric: true });

function normalize(value: string): string {
  return value.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}
function contains(haystack: string, needle: string): boolean {
  return normalize(haystack).includes(normalize(needle));
}
function fullName(person: Pick<SeedPerson, 'last_name' | 'first_name' | 'patronymic'>): string {
  return [person.last_name, person.first_name, person.patronymic].filter(Boolean).join(' ');
}
function addMonths(dateString: string | null, months: number): string | null {
  if (!dateString) return null;
  const date = new Date(`${dateString}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}
function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function csvCell(value: string | number | null): string {
  if (value === null || value === undefined) return '';
  const text = String(value).replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return /[;"\n\r]/.test(text) ? `"${text}"` : text;
}
function groupBy<T>(items: T[], key: (item: T) => number): Map<number, T[]> {
  const map = new Map<number, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
}

const ALIAS_PRIORITY: Record<string, number> = {
  'индекс разработчика': 1,
  'индекс заказчика': 2,
  сокращение: 3,
  название: 4,
  'английское название': 5,
};

const CATALOG_SORT_KEYS = new Set([
  'name',
  'first_launch_year',
  'launch_mass_t',
  'payload_leo_t',
  'length_m',
  'stages_count',
]);
const PRODUCT_STATUSES = new Set([
  'в разработке',
  'эксплуатируется',
  'снята с эксплуатации',
  'отменена',
]);

export class MockApi {
  private readonly seed: SeedData;

  private readonly media: MediaData;
  private readonly roleById = new Map<number, SeedRole>();
  private readonly countryById = new Map<number, SeedData['countries'][number]>();
  private readonly classById = new Map<number, SeedData['equipment_classes'][number]>();
  private readonly classByCode = new Map<string, SeedData['equipment_classes'][number]>();
  private readonly orgById = new Map<number, SeedOrganization>();
  private readonly personById = new Map<number, SeedPerson>();
  private readonly familyById = new Map<number, SeedData['families'][number]>();
  private readonly sourceById = new Map<number, SeedSource>();
  private readonly sourceTypeById = new Map<number, SeedData['source_types'][number]>();
  private readonly eventTypeById = new Map<number, SeedData['event_types'][number]>();
  private readonly siteById = new Map<number, SeedData['launch_sites'][number]>();
  private readonly propellantById = new Map<number, SeedData['propellants'][number]>();
  private readonly productById = new Map<number, SeedProduct>();
  private readonly launcherByProduct = new Map<number, SeedData['launchers'][number]>();
  private readonly spacecraftByProduct = new Map<number, SeedData['spacecraft'][number]>();
  private readonly engineByProduct = new Map<number, SeedData['engines'][number]>();
  private readonly upperStageByProduct = new Map<number, SeedData['upper_stages'][number]>();
  private readonly launcherPropellants = new Map<number, SeedData['launcher_propellants']>();
  private readonly enginePropellants = new Map<number, SeedData['engine_propellants']>();
  private readonly stagesByProduct = new Map<number, SeedStage[]>();
  private readonly stageEnginesByStage: Map<number, SeedStageEngine[]>;
  private readonly aliasesByProduct: Map<number, SeedData['product_aliases']>;
  private readonly designersByProduct: Map<number, SeedData['product_designers']>;
  private readonly linksByProduct: Map<number, SeedData['product_links']>;
  private readonly incomingLinksByProduct: Map<number, SeedData['product_links']>;
  private readonly sourcesByProduct: Map<number, SeedData['product_sources']>;
  private readonly launchesByLauncher: Map<number, SeedLaunch[]>;
  private readonly launchesByPayload: Map<number, SeedLaunch[]>;

  private readonly publicProductIds = new Set<number>();
  private readonly classDescendants = new Map<string, Set<string>>();

  private readonly users: UserRecord[] = [];
  private readonly sessions = new Map<string, number>();
  private readonly loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
  private readonly collections: CollectionRecord[] = [];
  private readonly favorites: FavoriteRecord[] = [];
  private nextUserId: number;
  private nextCollectionId: number;

  constructor(seed: SeedData, media: MediaData = EMPTY_MEDIA) {
    this.seed = seed;
    this.media = media;
    this.stageEnginesByStage = groupBy<SeedStageEngine>(this.seed.stage_engines, (x) => x.stage_id);
    this.aliasesByProduct = groupBy(this.seed.product_aliases, (x) => x.product_id);
    this.designersByProduct = groupBy(this.seed.product_designers, (x) => x.product_id);
    this.linksByProduct = groupBy(this.seed.product_links, (x) => x.product_id);
    this.incomingLinksByProduct = groupBy(this.seed.product_links, (x) => x.related_product_id);
    this.sourcesByProduct = groupBy(this.seed.product_sources, (x) => x.product_id);
    this.launchesByLauncher = groupBy<SeedLaunch>(this.seed.launches, (x) => x.launcher_id);
    this.launchesByPayload = groupBy<SeedLaunch>(this.seed.launches, (x) => x.payload_id ?? -1);
    this.indexSeed();
    this.nextUserId = Math.max(0, ...seed.users.map((u) => u.id)) + 1;
    this.nextCollectionId = Math.max(0, ...seed.collections.map((c) => c.id)) + 1;

    const userRole = seed.roles.find((r) => r.code === 'user') ?? seed.roles[0];
    for (const seeded of seed.users) {
      const role = this.roleById.get(seeded.role_id) ?? userRole;
      this.users.push({
        ...seeded,
        role_code: role.code as RoleCode,
        role_name: role.name,
        password: DEMO_PASSWORD,
      });
    }

    this.initCollections(seed.collections, seed.collection_items, seed.favorites);
  }



  private indexSeed(): void {
    const { seed } = this;
    for (const role of seed.roles) this.roleById.set(role.id, role);
    for (const country of seed.countries) this.countryById.set(country.id, country);
    for (const cls of seed.equipment_classes) {
      this.classById.set(cls.id, cls);
      this.classByCode.set(cls.code, cls);
    }
    for (const org of seed.organizations) this.orgById.set(org.id, org);
    for (const person of seed.persons) this.personById.set(person.id, person);
    for (const family of seed.families) this.familyById.set(family.id, family);
    for (const source of seed.sources) this.sourceById.set(source.id, source);
    for (const type of seed.source_types) this.sourceTypeById.set(type.id, type);
    for (const type of seed.event_types) this.eventTypeById.set(type.id, type);
    for (const site of seed.launch_sites) this.siteById.set(site.id, site);
    for (const propellant of seed.propellants) this.propellantById.set(propellant.id, propellant);
    for (const product of seed.products) {
      this.productById.set(product.id, product);
      if (this.isProductPublic(product)) this.publicProductIds.add(product.id);
    }
    for (const row of seed.launchers) this.launcherByProduct.set(row.product_id, row);
    for (const row of seed.spacecraft) this.spacecraftByProduct.set(row.product_id, row);
    for (const row of seed.engines) this.engineByProduct.set(row.product_id, row);
    for (const row of seed.upper_stages) this.upperStageByProduct.set(row.product_id, row);
    for (const row of seed.launcher_propellants) {
      const list = this.launcherPropellants.get(row.product_id ?? -1);
      if (list) list.push(row);
      else this.launcherPropellants.set(row.product_id ?? -1, [row]);
    }
    for (const row of seed.engine_propellants) {
      const list = this.enginePropellants.get(row.engine_product_id ?? -1);
      if (list) list.push(row);
      else this.enginePropellants.set(row.engine_product_id ?? -1, [row]);
    }
    for (const stage of seed.stages) {
      const list = this.stagesByProduct.get(stage.product_id);
      if (list) list.push(stage);
      else this.stagesByProduct.set(stage.product_id, [stage]);
    }
    for (const code of this.classByCode.keys()) {
      this.classDescendants.set(code, this.computeDescendants(code));
    }
  }

  private computeDescendants(code: string): Set<string> {
    const result = new Set<string>([code]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const cls of this.seed.equipment_classes) {
        if (cls.parent_id === null) continue;
        const parent = this.classById.get(cls.parent_id);
        if (parent && result.has(parent.code) && !result.has(cls.code)) {
          result.add(cls.code);
          changed = true;
        }
      }
    }
    return result;
  }

  private initCollections(
    collections: SeedCollection[],
    items: SeedCollectionItem[],
    favorites: SeedData['favorites'],
  ): void {
    const itemsByCollection = groupBy(items, (item) => item.collection_id);
    for (const seeded of collections) {

      const ownItems = (itemsByCollection.get(seeded.id) ?? [])
        .filter((item) => this.publicProductIds.has(item.product_id))
        .sort((a, b) => a.position - b.position)
        .map((item) => ({ product_id: item.product_id, position: item.position, note: item.note }));
      this.collections.push({
        id: seeded.id,
        user_id: seeded.user_id,
        title: seeded.title,
        description: seeded.description,
        is_public: seeded.is_public,
        created_at: SEED_CREATED_AT,
        items: ownItems,
      });
    }
    for (const fav of favorites) {
      if (!this.publicProductIds.has(fav.product_id)) continue;
      this.favorites.push({ ...fav, added_at: SEED_CREATED_AT });
    }
  }



  handle(req: MockRequest): MockResponse {
    try {
      const user = this.authenticate(req);
      return this.route(req, user);
    } catch (error) {
      if (error instanceof HttpError) {
        return {
          status: error.status,
          body: {
            error: {
              code: error.code,
              message: error.message,
              ...(error.fields ? { fields: error.fields } : {}),
            },
          },
          headers: { 'Cache-Control': 'no-store' },
        };
      }
      console.error('[mock-api] Внутренняя ошибка:', error);
      return {
        status: 500,
        body: { error: { code: 'internal_error', message: 'Внутренняя ошибка демонстрационного API.' } },
      };
    }
  }

  private route(req: MockRequest, user: UserRecord | null): MockResponse {
    const raw = req.path.replace(/^\/+|\/+$/g, '');
    let segments: string[];
    try {
      segments = raw ? raw.split('/').map((part) => decodeURIComponent(part)) : [];
    } catch {
      throw new HttpError(400, 'invalid_path', 'Некорректный адрес запроса.');
    }
    const [resource, second, third] = segments;
    const method = req.method.toUpperCase();

    switch (resource) {
      case '':
        return { status: 200, body: { name: 'АСС «РКТ СССР и РФ»', api: 'v1', mode: 'demo' } };
      case 'auth':
        return this.routeAuth(req, user, second, method);
      case 'products':
        return this.routeProducts(req, user, segments, method);
      case 'compare':
        if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
        return { status: 200, body: this.compare(req.query) };
      case 'events':
        if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
        return { status: 200, body: this.events(req.query) };
      case 'references':
        return this.routeReferences(req, second, third, method);
      case 'collections':
        return this.routeCollections(req, user, segments, method);
      case 'favorites':
        return this.routeFavorites(user, second, method);
      case 'service':
        if (second === 'summary' && method === 'GET') {
          return { status: 200, body: this.serviceSummary(user) };
        }
        throw new HttpError(404, 'not_found', 'Ресурс не найден.');
      default:
        throw new HttpError(404, 'not_found', 'Ресурс не найден.');
    }
  }

  private parseId(raw: string | undefined, message: string): number {
    if (!raw || !/^\d+$/.test(raw)) throw new HttpError(404, 'not_found', message);
    const id = Number(raw);
    if (!Number.isSafeInteger(id)) throw new HttpError(404, 'not_found', message);
    return id;
  }

  private bodyObject(body: unknown): Record<string, unknown> {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new HttpError(400, 'invalid_body', 'Ожидается JSON-объект.');
    }
    return body as Record<string, unknown>;
  }

  private intQuery(query: URLSearchParams, name: string): number | null {
    const raw = query.get(name);
    if (raw === null || raw.trim() === '') return null;
    if (!/^-?\d+$/.test(raw.trim())) {
      throw new HttpError(400, 'invalid_query', `Параметр «${name}» должен быть целым числом.`);
    }
    return Number(raw);
  }

  private numberQuery(query: URLSearchParams, name: string): number | null {
    const raw = query.get(name);
    if (raw === null || raw.trim() === '') return null;
    if (!/^-?\d+(?:[.,]\d+)?$/.test(raw.trim())) {
      throw new HttpError(400, 'invalid_query', `Параметр «${name}» должен быть числом.`);
    }
    const value = Number(raw.trim().replace(',', '.'));
    if (!Number.isFinite(value)) {
      throw new HttpError(400, 'invalid_query', `Параметр «${name}» должен быть числом.`);
    }
    return value;
  }

  private pagination(query: URLSearchParams, defaultSize: number): { page: number; page_size: number } {
    const page = this.intQuery(query, 'page') ?? 1;
    let pageSize = this.intQuery(query, 'page_size') ?? defaultSize;
    if (page < 1) throw new HttpError(400, 'invalid_query', 'Номер страницы должен быть не меньше 1.');
    if (pageSize < 1) throw new HttpError(400, 'invalid_query', 'Размер страницы должен быть не меньше 1.');
    if (pageSize > 100) pageSize = 100;
    return { page, page_size: pageSize };
  }

  private paginate<T>(items: T[], page: number, pageSize: number): Paginated<T> {
    const total = items.length;
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;
    return {
      items: items.slice(start, start + pageSize),
      pagination: { page, page_size: pageSize, total, pages },
    };
  }



  private tokenFromRequest(req: MockRequest): string | null {
    const auth = req.authorization;
    if (auth) {
      const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
      if (match) return match[1];
    }
    return req.cookies[SESSION_COOKIE] ?? null;
  }

  private authenticate(req: MockRequest): UserRecord | null {
    const token = this.tokenFromRequest(req);
    if (!token) return null;
    const userId = this.sessions.get(token);
    if (!userId) return null;
    return this.users.find((u) => u.id === userId && u.is_active) ?? null;
  }

  private issueSession(userId: number): { token: string; cookie: string } {
    const token = randomBytes(24).toString('hex');
    this.sessions.set(token, userId);
    return {
      token,
      cookie: `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`,
    };
  }

  private clearCookie(): string {
    return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
  }

  private publicUser(user: UserRecord): User {
    return {
      id: user.id,
      login: user.login,
      email: user.email,
      display_name: user.display_name,
      role: user.role_code,
      role_name: user.role_name,
      is_active: user.is_active,
      created_at: user.created_at,
    };
  }

  private requireUser(user: UserRecord | null): UserRecord {
    if (!user) throw new HttpError(401, 'unauthorized', 'Требуется вход в учётную запись.');
    return user;
  }

  private requireEditor(user: UserRecord | null): UserRecord {
    const current = this.requireUser(user);
    if (current.role_code !== 'editor' && current.role_code !== 'admin') {
      throw new HttpError(403, 'forbidden', 'Недостаточно прав: действие доступно редактору и администратору.');
    }
    return current;
  }

  private routeAuth(req: MockRequest, user: UserRecord | null, action: string | undefined, method: string): MockResponse {
    const body = () => this.bodyObject(req.body);
    switch (action) {
      case 'me': {
        if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
        const response: MeResponse = { user: user ? this.publicUser(user) : null };
        return { status: 200, body: response };
      }
      case 'token':
      case 'login': {
        if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
        const data = body();
        const login = typeof data.login === 'string' ? data.login.trim().toLowerCase() : '';
        const password = typeof data.password === 'string' ? data.password : '';
        if (!login || !password) {
          throw new HttpError(400, 'validation_error', 'Введите логин и пароль.', {
            ...(login ? {} : { login: 'Введите логин.' }),
            ...(password ? {} : { password: 'Введите пароль.' }),
          });
        }
        const record = this.users.find((u) => u.login.toLowerCase() === login);
        if (!record) {
          throw new HttpError(401, 'invalid_credentials', 'Неверный логин или пароль.');
        }
        const attempts = this.loginAttempts.get(login);
        if (attempts && attempts.lockedUntil > Date.now()) {
          throw new HttpError(
            423,
            'account_locked',
            'Учётная запись заблокирована на 15 минут после 5 неудачных попыток входа. Повторите попытку позже.',
          );
        }
        if (record.password !== password) {
          const failed = (attempts?.count ?? 0) + 1;
          if (failed >= 5) {
            this.loginAttempts.set(login, { count: 0, lockedUntil: Date.now() + 15 * 60 * 1000 });
            throw new HttpError(
              423,
              'account_locked',
              'Учётная запись заблокирована на 15 минут после 5 неудачных попыток входа. Повторите попытку позже.',
            );
          }
          this.loginAttempts.set(login, { count: failed, lockedUntil: 0 });
          throw new HttpError(401, 'invalid_credentials', 'Неверный логин или пароль.');
        }
        if (!record.is_active) {
          throw new HttpError(403, 'account_disabled', 'Учётная запись отключена администратором.');
        }
        this.loginAttempts.delete(login);
        const session = this.issueSession(record.id);
        const response: AuthResponse = { token: session.token, user: this.publicUser(record) };
        return { status: 200, body: response, headers: { 'Set-Cookie': session.cookie } };
      }
      case 'register': {
        if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
        const data = body();
        const login = typeof data.login === 'string' ? data.login.trim() : '';
        const email = typeof data.email === 'string' ? data.email.trim() : '';
        const displayName = typeof data.display_name === 'string' ? data.display_name.trim() : '';
        const password = typeof data.password === 'string' ? data.password : '';
        const fields: Record<string, string> = {};
        if (!login) fields.login = 'Укажите логин.';
        else if (!/^[a-z0-9_]{3,64}$/.test(login)) {
          fields.login = 'Логин: от 3 до 64 символов, только латинские строчные буквы, цифры и подчёркивание.';
        } else if (this.users.some((u) => u.login.toLowerCase() === login.toLowerCase())) {
          fields.login = 'Пользователь с таким логином уже существует.';
        }
        if (!email) fields.email = 'Укажите адрес электронной почты.';
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = 'Укажите корректный адрес электронной почты.';
        else if (this.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
          fields.email = 'Пользователь с таким email уже существует.';
        }
        if (!displayName) fields.display_name = 'Укажите отображаемое имя.';
        else if (displayName.length > 120) fields.display_name = 'Отображаемое имя не должно превышать 120 символов.';
        if (password.length < 8) fields.password = 'Пароль должен содержать не менее 8 символов.';
        else if (password.length > 128) fields.password = 'Пароль не должен превышать 128 символов.';
        if (Object.keys(fields).length > 0) {
          throw new HttpError(400, 'validation_error', 'Проверьте правильность заполнения полей.', fields);
        }
        const role = this.seed.roles.find((r) => r.code === 'user') ?? this.seed.roles[0];
        const record: UserRecord = {
          id: this.nextUserId++,
          login,
          email,
          display_name: displayName,
          role_id: role.id,
          is_active: true,
          created_at: new Date().toISOString().slice(0, 10),
          role_code: 'user',
          role_name: role.name,
          password,
        };
        this.users.push(record);
        const session = this.issueSession(record.id);
        const response: AuthResponse = { token: session.token, user: this.publicUser(record) };
        return { status: 201, body: response, headers: { 'Set-Cookie': session.cookie } };
      }
      case 'logout': {
        if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
        const token = this.tokenFromRequest(req);
        if (token) this.sessions.delete(token);
        return { status: 200, body: { ok: true }, headers: { 'Set-Cookie': this.clearCookie() } };
      }
      case 'password': {
        if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
        const current = this.requireUser(user);
        const data = body();
        const currentPassword = typeof data.current_password === 'string' ? data.current_password : '';
        const newPassword = typeof data.new_password === 'string' ? data.new_password : '';
        const fields: Record<string, string> = {};
        if (!currentPassword) fields.current_password = 'Введите текущий пароль.';
        else if (currentPassword !== current.password) fields.current_password = 'Текущий пароль указан неверно.';
        if (newPassword.length < 8) fields.new_password = 'Новый пароль должен содержать не менее 8 символов.';
        else if (newPassword.length > 128) fields.new_password = 'Новый пароль не должен превышать 128 символов.';
        if (Object.keys(fields).length > 0) {
          throw new HttpError(400, 'validation_error', 'Проверьте правильность заполнения полей.', fields);
        }
        current.password = newPassword;
        return { status: 200, body: { ok: true } };
      }
      default:
        throw new HttpError(404, 'not_found', 'Метод аутентификации не найден.');
    }
  }



  private isProductPublic(product: SeedProduct): boolean {
    return product.is_published && product.status !== 'отменена';
  }

  private visibleProduct(product: SeedProduct, user: UserRecord | null): boolean {
    if (this.isProductPublic(product)) return true;
    return user !== null && (user.role_code === 'editor' || user.role_code === 'admin');
  }

  private classFor(product: SeedProduct): { code: string; name: string } {
    const cls = this.classById.get(product.class_id);
    return { code: cls?.code ?? '', name: cls?.name ?? '' };
  }

  private productRef(product: SeedProduct): ProductRef {
    const cls = this.classFor(product);
    return {
      id: product.id,
      name: product.name,
      class_code: cls.code,
      class_name: cls.name,
      cover: this.productCover(product.id),
      is_public: this.isProductPublic(product),
    };
  }

  private productCover(productId: number): ProductCard['cover'] {
    return this.media.products[String(productId)]?.cover ?? null;
  }

  private productGallery(productId: number): ProductCard['gallery'] {
    return this.media.products[String(productId)]?.gallery ?? [];
  }

  private publicProductList(): SeedProduct[] {
    return this.seed.products.filter((p) => this.publicProductIds.has(p.id));
  }

  private indexedAliases(productId: number): string[] {
    const aliases = [...(this.aliasesByProduct.get(productId) ?? [])];
    aliases.sort((a, b) => (ALIAS_PRIORITY[a.alias_type] ?? 99) - (ALIAS_PRIORITY[b.alias_type] ?? 99));
    return aliases
      .filter((a) => a.alias_type !== 'английское название')
      .map((a) => a.alias);
  }

  private productSummary(product: SeedProduct): ProductSummary {
    const cls = this.classFor(product);
    const family = product.family_id !== null ? this.familyById.get(product.family_id) : null;
    const country = this.countryById.get(product.country_id);
    const developer = this.orgById.get(product.developer_org_id);
    const manufacturer = this.orgById.get(product.manufacturer_org_id);
    const launcher = this.launcherByProduct.get(product.id);
    return {
      id: product.id,
      name: product.name,
      class_code: cls.code,
      class_name: cls.name,
      family_name: family?.name ?? null,
      country_name: country?.name ?? null,
      status: product.status as ProductSummary['status'],
      developer_name: developer?.short_name ?? null,
      manufacturer_name: manufacturer?.short_name ?? null,
      indices: this.indexedAliases(product.id),
      first_launch_year: product.first_launch_year,
      launch_mass_t: launcher?.launch_mass_t ?? null,
      payload_leo_t: launcher?.payload_leo_t ?? null,
      is_published: this.isProductPublic(product),
      cover: this.productCover(product.id),
    };
  }

  private propellantLinks(product: SeedProduct): Array<{ propellant_id: number; role: string }> {
    const code = this.classFor(product).code;
    if (code === 'RN') return this.launcherPropellants.get(product.id) ?? [];
    if (code === 'ZHRD') return this.enginePropellants.get(product.id) ?? [];
    return [];
  }

  private propellants(product: SeedProduct): PropellantRef[] {
    return this.propellantLinks(product)
      .map((link) => {
        const propellant = this.propellantById.get(link.propellant_id);
        if (!propellant) return null;
        return {
          name: propellant.name,
          kind: propellant.kind,
          formula: propellant.formula,
          role: link.role,
        };
      })
      .filter((p): p is PropellantRef => p !== null);
  }

  private propellantText(product: SeedProduct): string | null {
    const items = this.propellants(product);
    if (items.length === 0) return null;
    return items.map((p) => `${p.name} — ${p.role}`).join('; ');
  }

  private characteristics(product: SeedProduct): Characteristic[] {
    const code = this.classFor(product).code;

    if (code === 'RN') {
      const data = this.launcherByProduct.get(product.id);
      if (!data) return [];
      const group = 'Ракета-носитель';
      return [
        { key: 'launch_mass_t', group, label: 'Стартовая масса', unit: 'т', value: data.launch_mass_t },
        { key: 'length_m', group, label: 'Длина', unit: 'м', value: data.length_m },
        { key: 'diameter_m', group, label: 'Диаметр', unit: 'м', value: data.diameter_m },
        { key: 'stages_count', group, label: 'Число ступеней', unit: null, value: data.stages_count },
        { key: 'payload_leo_t', group, label: 'Полезная нагрузка на НОО', unit: 'т', value: data.payload_leo_t },
        { key: 'payload_geo_t', group, label: 'Полезная нагрузка на ГСО', unit: 'т', value: data.payload_geo_t },
        { key: 'payload_sso_t', group, label: 'Полезная нагрузка на ССО', unit: 'т', value: data.payload_sso_t },
        { key: 'launcher_propellants', group, label: 'Компоненты топлива', unit: null, value: this.propellantText(product) },
      ];
    }

    if (code === 'KA' || code === 'PK' || code === 'OS') {
      const data = this.spacecraftByProduct.get(product.id);
      if (!data) return [];
      const group = 'Космический аппарат';
      return [
        { key: 'purpose', group, label: 'Назначение', unit: null, value: data.purpose },
        { key: 'orbit_type', group, label: 'Тип орбиты', unit: null, value: data.orbit_type },
        { key: 'mass_dry_kg', group, label: 'Сухая масса', unit: 'кг', value: data.mass_dry_kg },
        { key: 'mass_max_kg', group, label: 'Максимальная масса', unit: 'кг', value: data.mass_max_kg },
        { key: 'crew_capacity', group, label: 'Вместимость экипажа', unit: 'чел.', value: data.crew_capacity },
        { key: 'power_w', group, label: 'Мощность', unit: 'Вт', value: data.power_w },
        { key: 'lifetime_years', group, label: 'Срок службы', unit: 'лет', value: data.lifetime_years },
      ];
    }

    if (code === 'RB') {
      const data = this.upperStageByProduct.get(product.id);
      if (!data) return [];
      const group = 'Разгонный блок';
      const engine = data.engine_product_id !== null ? this.productById.get(data.engine_product_id) : undefined;
      return [
        { key: 'propellant_mass_kg', group, label: 'Масса топлива', unit: 'кг', value: data.propellant_mass_kg },
        { key: 'thrust_kn', group, label: 'Тяга', unit: 'кН', value: data.thrust_kn },
        { key: 'restarts', group, label: 'Число запусков двигателя', unit: null, value: data.restarts },
        { key: 'engine', group, label: 'Связанный двигатель', unit: null, value: engine?.name ?? null },
      ];
    }

    if (code === 'ZHRD') {
      const data = this.engineByProduct.get(product.id);
      if (!data) return [];
      const group = 'Жидкостный ракетный двигатель';
      return [
        { key: 'thrust_vacuum_kn', group, label: 'Тяга в вакууме', unit: 'кН', value: data.thrust_vacuum_kn },
        { key: 'thrust_sea_kn', group, label: 'Тяга на уровне моря', unit: 'кН', value: data.thrust_sea_kn },
        { key: 'isp_vacuum_s', group, label: 'Удельный импульс в вакууме', unit: 'с', value: data.isp_vacuum_s },
        { key: 'isp_sea_s', group, label: 'Удельный импульс на уровне моря', unit: 'с', value: data.isp_sea_s },
        { key: 'chamber_pressure_mpa', group, label: 'Давление в камере', unit: 'МПа', value: data.chamber_pressure_mpa },
        { key: 'engine_mass_kg', group, label: 'Масса двигателя', unit: 'кг', value: data.engine_mass_kg },
        { key: 'engine_propellants', group, label: 'Компоненты топлива', unit: null, value: this.propellantText(product) },
      ];
    }

    return [];
  }

  private stagesFor(product: SeedProduct): StageDTO[] {
    if (this.classFor(product).code !== 'RN') return [];
    return [...(this.stagesByProduct.get(product.id) ?? [])]
      .sort((a, b) => a.stage_no - b.stage_no)
      .map((stage) => ({
        id: stage.id,
        stage_no: stage.stage_no,
        stage_type: stage.stage_type,
        name: stage.name,
        dry_mass_kg: stage.dry_mass_kg,
        propellant_mass_kg: stage.propellant_mass_kg,
        engines: (this.stageEnginesByStage.get(stage.id) ?? []).map((link) => {
          const engine = this.productById.get(link.engine_product_id);
          return {
            product_id: link.engine_product_id,
            name: engine?.name ?? '—',
            count: link.engine_count,
            is_public: engine ? this.isProductPublic(engine) : false,
          };
        }),
      }));
  }

  private enginesFor(product: SeedProduct): ProductCard['engines'] {
    const code = this.classFor(product).code;
    if (code === 'RN') {
      const aggregate = new Map<number, number>();
      for (const stage of this.stagesByProduct.get(product.id) ?? []) {
        for (const link of this.stageEnginesByStage.get(stage.id) ?? []) {
          aggregate.set(link.engine_product_id, (aggregate.get(link.engine_product_id) ?? 0) + link.engine_count);
        }
      }
      return [...aggregate.entries()].map(([engineId, count]) => {
        const engine = this.productById.get(engineId);
        return {
          product_id: engineId,
          name: engine?.name ?? '—',
          count,
          stage_no: null,
          is_public: engine ? this.isProductPublic(engine) : false,
        };
      });
    }
    if (code === 'RB') {
      const data = this.upperStageByProduct.get(product.id);
      if (data?.engine_product_id) {
        const engine = this.productById.get(data.engine_product_id);
        return [
          {
            product_id: data.engine_product_id,
            name: engine?.name ?? '—',
            count: null,
            stage_no: null,
            is_public: engine ? this.isProductPublic(engine) : false,
          },
        ];
      }
    }
    return [];
  }

  private linksFor(product: SeedProduct): ProductLinkDTO[] {
    const related = (id: number): ProductRef | null => {
      const p = this.productById.get(id);
      return p ? this.productRef(p) : null;
    };
    const outgoing: ProductLinkDTO[] = (this.linksByProduct.get(product.id) ?? []).flatMap((link) => {
      const ref = related(link.related_product_id);
      return ref
        ? [{ direction: 'outgoing' as const, relation_type: link.relation_type, product: ref, note: link.note }]
        : [];
    });
    const incoming: ProductLinkDTO[] = (this.incomingLinksByProduct.get(product.id) ?? []).flatMap((link) => {
      const ref = related(link.product_id);
      return ref
        ? [{ direction: 'incoming' as const, relation_type: link.relation_type, product: ref, note: link.note }]
        : [];
    });
    return [...outgoing, ...incoming].sort((a, b) => collator.compare(a.product.name, b.product.name));
  }

  private launchesFor(product: SeedProduct): LaunchDTO[] {
    const rows = new Map<number, { launch: SeedLaunch; role: 'носитель' | 'полезная нагрузка' }>();
    for (const launch of this.launchesByLauncher.get(product.id) ?? []) {
      rows.set(launch.id, { launch, role: 'носитель' });
    }
    for (const launch of this.launchesByPayload.get(product.id) ?? []) {
      rows.set(launch.id, { launch, role: 'полезная нагрузка' });
    }
    return [...rows.values()]
      .sort((a, b) => a.launch.launch_date.localeCompare(b.launch.launch_date) || a.launch.id - b.launch.id)
      .map(({ launch, role }) => {
        const launcher = this.productById.get(launch.launcher_id);
        const payload = launch.payload_id !== null ? this.productById.get(launch.payload_id) : undefined;
        return {
          id: launch.id,
          launch_date: launch.launch_date,
          role,
          launcher: launcher ? this.productRef(launcher) : null,
          payload: payload ? this.productRef(payload) : null,
          payload_designation: launch.payload_designation,
          site_name: this.siteById.get(launch.site_id)?.name ?? null,
          result: launch.result,
          orbit: launch.orbit,
          is_manned: launch.is_manned,
          note: launch.note,
        };
      });
  }

  private sourceSummary(source: SeedSource): SourceSummary {
    const type = this.sourceTypeById.get(source.source_type_id);
    return {
      id: source.id,
      source_type_code: type?.code ?? '',
      source_type_name: type?.name ?? 'Источник',
      title: source.title,
      authors: source.authors,
      publisher: source.publisher,
      year: source.year,
      url: source.url,
      isbn: source.isbn,
      accessed_on: source.accessed_on,
      note: source.note,
    };
  }

  private sourceLinks(product: SeedProduct): { links: SourceLink[]; actualizedOn: string | null } {
    const links = (this.sourcesByProduct.get(product.id) ?? []).flatMap((link) => {
      const source = this.sourceById.get(link.source_id);
      if (!source) return [];
      return [
        {
          source: this.sourceSummary(source),
          page_ref: link.page_ref,
          verified_on: link.verified_on,
          next_check_on: addMonths(link.verified_on, 12),
        },
      ];
    });
    const dates = links.map((l) => l.verified_on).filter((d): d is string => Boolean(d));
    const actualizedOn = dates.length > 0 ? dates.sort().at(-1) ?? null : null;
    return { links, actualizedOn };
  }

  private buildCard(product: SeedProduct): ProductCard {
    const cls = this.classFor(product);
    const family = product.family_id !== null ? this.familyById.get(product.family_id) : null;
    const country = this.countryById.get(product.country_id);
    const orgRef = (id: number): OrganizationRef | null => {
      const org = this.orgById.get(id);
      return org
        ? { id: org.id, name: org.name, short_name: org.short_name, org_type: org.org_type }
        : null;
    };
    const launches = this.launchesFor(product);
    const sources = this.sourceLinks(product);
    return {
      id: product.id,
      name: product.name,
      class: { id: product.class_id, code: cls.code, name: cls.name },
      family: family ? { id: family.id, name: family.name } : null,
      country: country
        ? { id: country.id, code: country.code, name: country.name }
        : { id: 0, code: '', name: 'нет данных' },
      status: product.status as ProductCard['status'],
      developer: orgRef(product.developer_org_id),
      manufacturer: orgRef(product.manufacturer_org_id),
      design_start_year: product.design_start_year,
      first_launch_year: product.first_launch_year,
      service_start_year: product.service_start_year,
      service_end_year: product.service_end_year,
      description: product.description,
      is_published: this.isProductPublic(product),
      actualized_on: sources.actualizedOn,
      aliases: (this.aliasesByProduct.get(product.id) ?? []).map((a) => ({
        alias: a.alias,
        alias_type: a.alias_type,
      })),
      characteristics: this.characteristics(product),
      propellants: this.propellants(product),
      stages: this.stagesFor(product),
      links: this.linksFor(product),
      engines: this.enginesFor(product),
      designers: (this.designersByProduct.get(product.id) ?? []).flatMap((link) => {
        const person = this.personById.get(link.person_id);
        return person
          ? [{
              person_id: person.id,
              full_name: fullName(person),
              role: link.designer_role,
              image: this.media.persons[String(person.id)] ?? null,
            }]
          : [];
      }),
      launches,
      sources: sources.links,
      launches_count: launches.length,
      successful_launches_count: launches.filter((l) => l.result === 'успешный').length,
      cover: this.productCover(product.id),
      gallery: this.productGallery(product.id),
    };
  }

  private routeProducts(req: MockRequest, user: UserRecord | null, segments: string[], method: string): MockResponse {
    return this.routeProductsFixed(req, user, segments, method);
  }

  private catalogQuery(query: URLSearchParams): {
    page: number;
    page_size: number;
    sort: string;
    order: 'asc' | 'desc';
    classCode: string | null;
    q: string | null;
    purpose: string | null;
    periodFrom: number | null;
    periodTo: number | null;
    developer: number | null;
    propellant: number | null;
    stages: number | null;
    massMin: number | null;
    massMax: number | null;
    country: number | null;
    family: number | null;
    status: string | null;
  } {
    const { page, page_size } = this.pagination(query, 10);
    const sort = (query.get('sort') ?? 'name').trim() || 'name';
    const orderRaw = (query.get('order') ?? 'asc').trim();
    if (!CATALOG_SORT_KEYS.has(sort)) {
      throw new HttpError(400, 'invalid_query', 'Неизвестный параметр сортировки.');
    }
    if (orderRaw !== 'asc' && orderRaw !== 'desc') {
      throw new HttpError(400, 'invalid_query', 'Параметр «order» должен принимать значения asc или desc.');
    }
    const periodFrom = this.intQuery(query, 'period_from');
    const periodTo = this.intQuery(query, 'period_to');
    if (periodFrom !== null && periodTo !== null && periodFrom > periodTo) {
      throw new HttpError(400, 'invalid_query', 'Начало периода не может быть позже его окончания.');
    }
    const massMin = this.numberQuery(query, 'mass_min');
    const massMax = this.numberQuery(query, 'mass_max');
    if (massMin !== null && massMax !== null && massMin > massMax) {
      throw new HttpError(400, 'invalid_query', 'Нижняя граница массы не может превышать верхнюю.');
    }
    const statusRaw = query.get('status');
    const status = statusRaw && statusRaw.trim() !== '' ? statusRaw.trim() : null;
    if (status !== null && !PRODUCT_STATUSES.has(status)) {
      throw new HttpError(400, 'invalid_query', 'Неизвестный статус изделия.');
    }
    const q = query.get('q');
    const classRaw = query.get('class');
    const purposeRaw = query.get('purpose');
    return {
      page,
      page_size,
      sort,
      order: orderRaw,
      classCode: classRaw && classRaw.trim() !== '' ? classRaw.trim() : null,
      q: q && q.trim() !== '' ? q.trim() : null,
      purpose: purposeRaw && purposeRaw.trim() !== '' ? purposeRaw.trim() : null,
      periodFrom,
      periodTo,
      developer: this.intQuery(query, 'developer'),
      propellant: this.intQuery(query, 'propellant'),
      stages: this.intQuery(query, 'stages'),
      massMin,
      massMax,
      country: this.intQuery(query, 'country'),
      family: this.intQuery(query, 'family'),
      status,
    };
  }

  private filteredCatalog(query: URLSearchParams): SeedProduct[] {
    const filters = this.catalogQuery(query);
    const publicProducts = this.publicProductList();
    const classCodes = filters.classCode !== null ? this.classDescendants.get(filters.classCode) ?? new Set<string>() : null;
    const result = publicProducts.filter((product) => {
      const cls = this.classFor(product);
      if (classCodes && !(classCodes.size > 0 && classCodes.has(cls.code))) return false;
      if (filters.q) {
        const aliases = (this.aliasesByProduct.get(product.id) ?? []).map((a) => a.alias);
        const haystack = [product.name, ...aliases].join(' ');
        if (!contains(haystack, filters.q)) return false;
      }
      if (filters.purpose) {
        const spacecraft = this.spacecraftByProduct.get(product.id);
        if (!spacecraft || spacecraft.purpose !== filters.purpose) return false;
      }
      if (filters.periodFrom !== null) {
        if (product.first_launch_year === null || product.first_launch_year < filters.periodFrom) return false;
      }
      if (filters.periodTo !== null) {
        if (product.first_launch_year === null || product.first_launch_year > filters.periodTo) return false;
      }
      if (filters.developer !== null && product.developer_org_id !== filters.developer) return false;
      if (filters.country !== null && product.country_id !== filters.country) return false;
      if (filters.family !== null && product.family_id !== filters.family) return false;
      if (filters.status !== null && product.status !== filters.status) return false;
      if (filters.propellant !== null) {
        if (!this.propellantLinks(product).some((link) => link.propellant_id === filters.propellant)) return false;
      }
      const launcher = this.launcherByProduct.get(product.id);
      if (filters.stages !== null) {
        if (!launcher || launcher.stages_count !== filters.stages) return false;
      }
      if (filters.massMin !== null) {
        if (!launcher || launcher.launch_mass_t === null || launcher.launch_mass_t < filters.massMin) return false;
      }
      if (filters.massMax !== null) {
        if (!launcher || launcher.launch_mass_t === null || launcher.launch_mass_t > filters.massMax) return false;
      }
      return true;
    });

    const direction = filters.order === 'asc' ? 1 : -1;
    const numericValue = (product: SeedProduct): number | null => {
      const launcher = this.launcherByProduct.get(product.id);
      switch (filters.sort) {
        case 'first_launch_year':
          return product.first_launch_year;
        case 'launch_mass_t':
          return launcher?.launch_mass_t ?? null;
        case 'payload_leo_t':
          return launcher?.payload_leo_t ?? null;
        case 'length_m':
          return launcher?.length_m ?? null;
        case 'stages_count':
          return launcher?.stages_count ?? null;
        default:
          return null;
      }
    };

    result.sort((a, b) => {
      if (filters.sort === 'name') {
        return collator.compare(a.name, b.name) * direction || collator.compare(a.name, b.name);
      }
      const va = numericValue(a);
      const vb = numericValue(b);
      if (va === null && vb === null) return collator.compare(a.name, b.name);
      if (va === null) return 1;
      if (vb === null) return -1;
      if (va !== vb) return (va - vb) * direction;
      return collator.compare(a.name, b.name);
    });
    return result;
  }

  private routeProductsList(query: URLSearchParams): Paginated<ProductSummary> {
    const { page, page_size } = this.pagination(query, 10);
    const filtered = this.filteredCatalog(query);
    const paginated = this.paginate(filtered, page, page_size);
    return { ...paginated, items: paginated.items.map((p) => this.productSummary(p)) };
  }

  private facets(): CatalogFacets {
    const products = this.publicProductList();
    const classCounts = new Map<string, number>();
    for (const cls of this.seed.equipment_classes) {
      const descendants = this.classDescendants.get(cls.code) ?? new Set([cls.code]);
      const count = products.filter((p) => descendants.has(this.classFor(p).code)).length;
      classCounts.set(cls.code, count);
    }
    const countBy = <T>(list: T[], key: (item: T) => number | null): Map<number, number> => {
      const map = new Map<number, number>();
      for (const item of list) {
        const k = key(item);
        if (k === null) continue;
        map.set(k, (map.get(k) ?? 0) + 1);
      }
      return map;
    };
    const countryCounts = countBy(products, (p) => p.country_id);
    const familyCounts = countBy(products, (p) => p.family_id);
    const developerCounts = countBy(products, (p) => p.developer_org_id);
    const purposeCounts = new Map<string, number>();
    for (const p of products) {
      const spacecraft = this.spacecraftByProduct.get(p.id);
      if (spacecraft?.purpose) purposeCounts.set(spacecraft.purpose, (purposeCounts.get(spacecraft.purpose) ?? 0) + 1);
    }
    const statusCounts = new Map<string, number>();
    for (const p of products) statusCounts.set(p.status, (statusCounts.get(p.status) ?? 0) + 1);
    const propellants = this.seed.propellants
      .map((propellant) => ({
        id: propellant.id,
        name: propellant.name,
        count: products.filter((p) => this.propellantLinks(p).some((l) => l.propellant_id === propellant.id)).length,
      }))
      .filter((p) => p.count > 0);
    const years = products.map((p) => p.first_launch_year).filter((v): v is number => v !== null);
    const masses = products
      .map((p) => this.launcherByProduct.get(p.id)?.launch_mass_t)
      .filter((v): v is number => typeof v === 'number');
    const stages = products
      .map((p) => this.launcherByProduct.get(p.id)?.stages_count)
      .filter((v): v is number => typeof v === 'number');
    const stageCounts = new Map<number, number>();
    for (const value of stages) stageCounts.set(value, (stageCounts.get(value) ?? 0) + 1);
    return {
      classes: this.seed.equipment_classes
        .map((cls) => ({
          code: cls.code,
          name: cls.name,
          parent_code: cls.parent_id !== null ? this.classById.get(cls.parent_id)?.code ?? null : null,
          count: classCounts.get(cls.code) ?? 0,
        }))
        .filter((cls) => cls.count > 0 || this.seed.equipment_classes.some((child) => {
          const parent = child.parent_id !== null ? this.classById.get(child.parent_id) : undefined;
          return parent?.code === cls.code && (classCounts.get(child.code) ?? 0) > 0;
        })),
      countries: this.seed.countries
        .map((c) => ({ id: c.id, name: c.name, count: countryCounts.get(c.id) ?? 0 }))
        .filter((c) => c.count > 0),
      families: this.seed.families
        .map((f) => ({
          id: f.id,
          name: f.name,
          class_code: this.classById.get(f.class_id)?.code ?? '',
          count: familyCounts.get(f.id) ?? 0,
        }))
        .filter((f) => f.count > 0),
      developers: this.seed.organizations
        .map((o) => ({
          id: o.id,
          name: o.name,
          short_name: o.short_name,
          count: developerCounts.get(o.id) ?? 0,
        }))
        .filter((o) => o.count > 0),
      propellants,
      purposes: [...purposeCounts.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => collator.compare(a.value, b.value)),
      statuses: [...statusCounts.entries()].map(([value, count]) => ({
        value: value as ProductSummary['status'],
        count,
      })),
      stages: [...stageCounts.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => a.value - b.value),
      ranges: {
        year_min: years.length ? Math.min(...years) : null,
        year_max: years.length ? Math.max(...years) : null,
        mass_min: masses.length ? Math.min(...masses) : null,
        mass_max: masses.length ? Math.max(...masses) : null,
        stages_min: stages.length ? Math.min(...stages) : null,
        stages_max: stages.length ? Math.max(...stages) : null,
      },
    };
  }

  private routeProductsFixed(req: MockRequest, user: UserRecord | null, segments: string[], method: string): MockResponse {
    const [, second] = segments;
    if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
    if (segments.length === 1) {
      return { status: 200, body: this.routeProductsList(req.query) };
    }
    if (second === 'facets' && segments.length === 2) {
      return { status: 200, body: this.facets() };
    }
    if (segments.length === 2) {
      const id = this.parseId(second, 'Карточка изделия не найдена.');
      const product = this.productById.get(id);
      if (!product || !this.visibleProduct(product, user)) {
        throw new HttpError(404, 'not_found', 'Карточка изделия не найдена.');
      }
      return { status: 200, body: this.buildCard(product) };
    }
    throw new HttpError(404, 'not_found', 'Ресурс не найден.');
  }



  private compare(query: URLSearchParams): CompareResponse {
    const raw = query.get('ids');
    if (!raw || raw.trim() === '') {
      throw new HttpError(400, 'invalid_query', 'Для сравнения нужно выбрать от 2 до 5 изделий.');
    }
    const rawIds = raw.split(',').map((part) => part.trim()).filter(Boolean);
    if (rawIds.some((id) => !/^\d+$/.test(id))) {
      throw new HttpError(400, 'invalid_query', 'Параметр «ids» должен содержать числовые идентификаторы изделий.');
    }
    const ids = [...new Set(rawIds.map(Number))];
    if (ids.length < 2 || ids.length > 5) {
      throw new HttpError(400, 'invalid_query', 'Для сравнения нужно выбрать от 2 до 5 изделий.');
    }
    const items: CompareItem[] = ids.map((id) => {
      const product = this.productById.get(id);
      if (!product || !this.isProductPublic(product)) {
        throw new HttpError(404, 'not_found', 'Одно или несколько изделий не найдены или не опубликованы.');
      }
      const cls = this.classFor(product);
      return {
        id: product.id,
        name: product.name,
        class_code: cls.code,
        class_name: cls.name,
        indices: this.indexedAliases(product.id),
        first_launch_year: product.first_launch_year,
        propellant_names: [...new Set(this.propellants(product).map((p) => p.name))],
        characteristics: this.characteristics(product),
        cover: this.productCover(product.id),
      };
    });
    return { items };
  }



  private events(query: URLSearchParams): Paginated<EventItem> {
    const { page, page_size } = this.pagination(query, 20);
    const dateFrom = query.get('date_from');
    const dateTo = query.get('date_to');
    const typeCode = query.get('event_type');
    const productId = this.intQuery(query, 'product_id');
    const orderRaw = (query.get('order') ?? 'asc').trim();
    if (orderRaw !== 'asc' && orderRaw !== 'desc') {
      throw new HttpError(400, 'invalid_query', 'Параметр «order» должен принимать значения asc или desc.');
    }
    if (dateFrom && !isIsoDate(dateFrom)) {
      throw new HttpError(400, 'invalid_query', 'Параметр «date_from» должен быть датой в формате ГГГГ-ММ-ДД.');
    }
    if (dateTo && !isIsoDate(dateTo)) {
      throw new HttpError(400, 'invalid_query', 'Параметр «date_to» должен быть датой в формате ГГГГ-ММ-ДД.');
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
      throw new HttpError(400, 'invalid_query', 'Начало периода не может быть позже его окончания.');
    }
    if (typeCode && !this.seed.event_types.some((t) => t.code === typeCode)) {
      throw new HttpError(400, 'invalid_query', 'Неизвестный тип события.');
    }
    const filtered = this.seed.events.filter((event) => {
      if (dateFrom && event.event_date < dateFrom) return false;
      if (dateTo && event.event_date > dateTo) return false;
      if (typeCode && this.eventTypeById.get(event.event_type_id)?.code !== typeCode) return false;
      if (productId !== null && event.product_id !== productId) return false;
      return true;
    });
    filtered.sort((a, b) => {
      const cmp = a.event_date.localeCompare(b.event_date) || a.id - b.id;
      return orderRaw === 'asc' ? cmp : -cmp;
    });
    const paged = this.paginate(filtered, page, page_size);
    return {
      ...paged,
      items: paged.items.map((event) => {
        const type = this.eventTypeById.get(event.event_type_id);
        const product = event.product_id !== null ? this.productById.get(event.product_id) : undefined;
        const source = event.source_id !== null ? this.sourceById.get(event.source_id) : undefined;
        return {
          id: event.id,
          event_date: event.event_date,
          event_type: { code: type?.code ?? '', name: type?.name ?? 'Событие' },
          title: event.title,
          description: event.description,
          product: product ? this.productRef(product) : null,
          site_name: event.site_id !== null ? this.siteById.get(event.site_id)?.name ?? null : null,
          source: source ? this.sourceSummary(source) : null,
          image: this.media.events[String(event.id)] ?? null,
        };
      }),
    };
  }



  private routeReferences(req: MockRequest, type: string | undefined, id: string | undefined, method: string): MockResponse {
    if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
    if (!type) throw new HttpError(404, 'not_found', 'Справочник не указан.');
    if (id !== undefined) {
      const numericId = this.parseId(id, 'Запись справочника не найдена.');
      return { status: 200, body: this.referenceDetail(type, numericId) };
    }
    return { status: 200, body: this.referenceList(type, req.query) };
  }

  private referenceList(type: string, query: URLSearchParams): Paginated<unknown> {
    const { page, page_size } = this.pagination(query, 10);
    const q = (query.get('q') ?? '').trim();
    const matches = (values: Array<string | number | null | undefined>): boolean =>
      !q || values.filter((v) => v !== null && v !== undefined).some((v) => contains(String(v), q));

    const paged = <T>(items: T[]): Paginated<unknown> => this.paginate(items, page, page_size);

    switch (type) {
      case 'organizations': {
        const items = [...this.seed.organizations]
          .filter((o) => matches([o.name, o.short_name, o.city, o.org_type, ...o.history.map((h) => h.name)]))
          .sort((a, b) => collator.compare(a.short_name, b.short_name))
          .map((o) => this.organizationSummary(o));
        return paged(items);
      }
      case 'persons': {
        const items = [...this.seed.persons]
          .filter((p) => matches([fullName(p), p.biography]))
          .sort((a, b) => collator.compare(fullName(a), fullName(b)))
          .map((p) => this.personSummary(p));
        return paged(items);
      }
      case 'equipment-classes': {
        const items = [...this.seed.equipment_classes]
          .filter((c) => matches([c.code, c.name]))
          .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || collator.compare(a.name, b.name))
          .map((c) => this.classSummary(c));
        return paged(items);
      }
      case 'sources': {
        const items = [...this.seed.sources]
          .filter((s) => matches([s.title, s.authors, s.publisher, s.isbn, s.year]))
          .sort((a, b) => collator.compare(a.title, b.title))
          .map((s) => this.sourceSummary(s));
        return paged(items);
      }
      case 'countries': {
        const items: CountryRef[] = [...this.seed.countries]
          .filter((c) => matches([c.code, c.name]))
          .sort((a, b) => collator.compare(a.name, b.name))
          .map((c) => ({ id: c.id, code: c.code, name: c.name }));
        return paged(items);
      }
      case 'families': {
        const items: FamilyRef[] = [...this.seed.families]
          .filter((f) => matches([f.name, f.description]))
          .sort((a, b) => collator.compare(a.name, b.name))
          .map((f) => {
            const cls = this.classById.get(f.class_id);
            const country = f.country_id !== null ? this.countryById.get(f.country_id) : undefined;
            return {
              id: f.id,
              name: f.name,
              class: cls ? { id: cls.id, code: cls.code, name: cls.name } : null,
              country: country ? { id: country.id, code: country.code, name: country.name } : null,
              description: f.description,
            };
          });
        return paged(items);
      }
      case 'propellants': {
        const items: PropellantSummary[] = [...this.seed.propellants]
          .filter((p) => matches([p.name, p.kind, p.formula]))
          .sort((a, b) => collator.compare(a.name, b.name))
          .map((p) => ({ id: p.id, name: p.name, kind: p.kind, formula: p.formula }));
        return paged(items);
      }
      case 'launch-sites': {
        const items: LaunchSiteRef[] = [...this.seed.launch_sites]
          .filter((s) => matches([s.name, s.location]))
          .sort((a, b) => collator.compare(a.name, b.name))
          .map((s) => {
            const country = s.country_id !== null ? this.countryById.get(s.country_id) : undefined;
            return {
              id: s.id,
              name: s.name,
              country: country ? { id: country.id, code: country.code, name: country.name } : null,
              location: s.location,
              first_launch_year: s.first_launch_year,
            };
          });
        return paged(items);
      }
      case 'event-types': {
        const items: EventTypeRef[] = [...this.seed.event_types]
          .filter((t) => matches([t.code, t.name]))
          .sort((a, b) => a.id - b.id)
          .map((t) => ({ id: t.id, code: t.code, name: t.name }));
        return paged(items);
      }
      case 'source-types': {
        const items: SourceTypeRef[] = [...this.seed.source_types]
          .filter((t) => matches([t.code, t.name]))
          .sort((a, b) => a.id - b.id)
          .map((t) => ({ id: t.id, code: t.code, name: t.name }));
        return paged(items);
      }
      case 'roles': {
        const items: RoleRef[] = [...this.seed.roles]
          .filter((r) => matches([r.code, r.name, r.description]))
          .sort((a, b) => a.id - b.id)
          .map((r) => ({ id: r.id, code: r.code, name: r.name, description: r.description }));
        return paged(items);
      }
      default:
        throw new HttpError(404, 'not_found', 'Справочник не найден.');
    }
  }

  private referenceDetail(type: string, id: number): unknown {
    switch (type) {
      case 'organizations': {
        const org = this.orgById.get(id);
        if (!org) throw new HttpError(404, 'not_found', 'Организация не найдена.');
        return this.organizationDetail(org);
      }
      case 'persons': {
        const person = this.personById.get(id);
        if (!person) throw new HttpError(404, 'not_found', 'Персоналия не найдена.');
        return this.personDetail(person);
      }
      case 'equipment-classes': {
        const cls = this.classById.get(id);
        if (!cls) throw new HttpError(404, 'not_found', 'Класс техники не найден.');
        return this.classDetail(cls);
      }
      case 'sources': {
        const source = this.sourceById.get(id);
        if (!source) throw new HttpError(404, 'not_found', 'Источник не найден.');
        return this.sourceDetail(source);
      }
      default:
        throw new HttpError(404, 'not_found', 'Детальная страница для этого справочника не предусмотрена.');
    }
  }

  private countryRef(countryId: number | null): CountryRef | null {
    if (countryId === null) return null;
    const country = this.countryById.get(countryId);
    return country ? { id: country.id, code: country.code, name: country.name } : null;
  }

  private relatedPublicProducts(predicate: (product: SeedProduct) => boolean): SeedProduct[] {
    return this.publicProductList()
      .filter(predicate)
      .sort((a, b) => collator.compare(a.name, b.name));
  }

  private organizationSummary(org: SeedOrganization): OrganizationSummary {
    const related = new Set(
      this.relatedPublicProducts(
        (p) => p.developer_org_id === org.id || p.manufacturer_org_id === org.id,
      ).map((p) => p.id),
    );
    return {
      id: org.id,
      name: org.name,
      short_name: org.short_name,
      org_type: org.org_type,
      country: this.countryRef(org.country_id),
      city: org.city,
      founded_year: org.founded_year,
      closed_year: org.closed_year,
      is_active: org.is_active,
      related_products_count: related.size,
      image: this.media.organizations[String(org.id)] ?? null,
    };
  }

  private organizationDetail(org: SeedOrganization): OrganizationDetail {
    const related: Array<{ product: ProductRef; role: string }> = [];
    for (const p of this.relatedPublicProducts((item) => item.developer_org_id === org.id || item.manufacturer_org_id === org.id)) {
      if (p.developer_org_id === org.id) related.push({ product: this.productRef(p), role: 'разработчик' });
      if (p.manufacturer_org_id === org.id) related.push({ product: this.productRef(p), role: 'изготовитель' });
    }
    return {
      ...this.organizationSummary(org),
      name_history: org.history,
      related_products: related,
    };
  }

  private personSummary(person: SeedPerson): PersonSummary {
    return {
        id: person.id,
        full_name: fullName(person),
      last_name: person.last_name,
      first_name: person.first_name,
      patronymic: person.patronymic,
      birth_year: person.birth_year,
      death_year: person.death_year,
        country: this.countryRef(person.country_id),
        related_products_count: this.relatedPublicProducts(
          (p) => (this.designersByProduct.get(p.id) ?? []).some((d) => d.person_id === person.id),
        ).length,
        image: this.media.persons[String(person.id)] ?? null,
      };
  }

  private personDetail(person: SeedPerson): PersonDetail {
    const related = this.relatedPublicProducts(
      (p) => (this.designersByProduct.get(p.id) ?? []).some((d) => d.person_id === person.id),
    ).map((p) => ({
      product: this.productRef(p),
      role: (this.designersByProduct.get(p.id) ?? []).find((d) => d.person_id === person.id)?.designer_role ?? '',
    }));
    return { ...this.personSummary(person), biography: person.biography, related_products: related };
  }

  private classSummary(cls: SeedData['equipment_classes'][number]): EquipmentClassSummary {
    const descendants = this.classDescendants.get(cls.code) ?? new Set([cls.code]);
    const count = this.publicProductList().filter((p) => descendants.has(this.classFor(p).code)).length;
    return {
      id: cls.id,
      code: cls.code,
      name: cls.name,
      parent_id: cls.parent_id,
      sort_order: cls.sort_order ?? 0,
      product_count: count,
      image: this.media.equipmentClasses[cls.code] ?? null,
    };
  }

  private classDetail(cls: SeedData['equipment_classes'][number]): EquipmentClassDetail {
    const descendants = this.classDescendants.get(cls.code) ?? new Set([cls.code]);
    const parent = cls.parent_id !== null ? this.classById.get(cls.parent_id) : undefined;
    return {
      ...this.classSummary(cls),
      parent: parent ? { id: parent.id, code: parent.code, name: parent.name } : null,
      children: this.seed.equipment_classes
        .filter((c) => c.parent_id === cls.id)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((c) => this.classSummary(c)),
      products: this.relatedPublicProducts((p) => descendants.has(this.classFor(p).code)).map((p) => this.productSummary(p)),
    };
  }

  private sourceDetail(source: SeedSource): SourceDetail {
    const related = this.publicProductList()
      .flatMap((p) => {
        const link = (this.sourcesByProduct.get(p.id) ?? []).find((s) => s.source_id === source.id);
        return link
          ? [{
              product: this.productRef(p),
              page_ref: link.page_ref,
              verified_on: link.verified_on,
              next_check_on: addMonths(link.verified_on, 12),
            }]
          : [];
      })
      .sort((a, b) => collator.compare(a.product.name, b.product.name));
    return { ...this.sourceSummary(source), related_products: related };
  }



  private summarizeCollection(collection: CollectionRecord): CollectionSummary {
    return {
      id: collection.id,
      title: collection.title,
      description: collection.description,
      is_public: collection.is_public,
      items_count: collection.items.length,
      created_at: collection.created_at,
    };
  }

  private collectionDetail(collection: CollectionRecord): CollectionDetail {
    const items: CollectionItem[] = collection.items
      .filter((item) => this.publicProductIds.has(item.product_id))
      .sort((a, b) => a.position - b.position)
      .map((item) => {
        const product = this.productById.get(item.product_id)!;
        return { product: this.productSummary(product), position: item.position, note: item.note };
      });
    return { ...this.summarizeCollection(collection), items };
  }

  private ownedCollection(user: UserRecord, rawId: string | undefined): CollectionRecord {
    const id = this.parseId(rawId, 'Подборка не найдена.');
    const collection = this.collections.find((c) => c.id === id);
    if (!collection) throw new HttpError(404, 'not_found', 'Подборка не найдена.');
    if (collection.user_id !== user.id) {
      throw new HttpError(403, 'forbidden', 'Недостаточно прав: доступны только собственные подборки.');
    }
    return collection;
  }

  private routeCollections(req: MockRequest, user: UserRecord | null, segments: string[], method: string): MockResponse {
    const current = this.requireUser(user);
    const [, id, action] = segments;

    if (segments.length === 1) {
      if (method === 'GET') {
        const items: CollectionSummary[] = this.collections
          .filter((c) => c.user_id === current.id)
          .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
          .map((c) => this.summarizeCollection(c));
        const response: CollectionsResponse = { items };
        return { status: 200, body: response };
      }
      if (method === 'POST') {
        const data = this.bodyObject(req.body);
        const title = typeof data.title === 'string' ? data.title.trim() : '';
        const description = typeof data.description === 'string' ? data.description.trim() : '';
        const fields: Record<string, string> = {};
        if (!title) fields.title = 'Укажите название подборки.';
        else if (title.length > 120) fields.title = 'Название подборки не должно превышать 120 символов.';
        else if (this.collections.some((c) => c.user_id === current.id && c.title.toLowerCase() === title.toLowerCase())) {
          fields.title = 'Подборка с таким названием уже существует.';
        }
        if (description.length > 1000) fields.description = 'Описание не должно превышать 1000 символов.';
        if (data.is_public !== undefined && typeof data.is_public !== 'boolean') fields.is_public = 'Некорректное значение признака публичности.';
        if (Object.keys(fields).length > 0) {
          throw new HttpError(400, 'validation_error', 'Проверьте правильность заполнения полей.', fields);
        }
        const collection: CollectionRecord = {
          id: this.nextCollectionId++,
          user_id: current.id,
          title,
          description: description || null,
          is_public: data.is_public === true,
          created_at: new Date().toISOString(),
          items: [],
        };
        this.collections.push(collection);
        return { status: 201, body: this.collectionDetail(collection) };
      }
      throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
    }

    if (segments.length === 2) {
      const collection = this.ownedCollection(current, id);
      if (method === 'GET') return { status: 200, body: this.collectionDetail(collection) };
      if (method === 'PATCH') {
        const data = this.bodyObject(req.body);
        const fields: Record<string, string> = {};
        const nextTitle = data.title !== undefined ? (typeof data.title === 'string' ? data.title.trim() : null) : collection.title;
        if (nextTitle === null) fields.title = 'Название подборки должно быть строкой.';
        else if (!nextTitle) fields.title = 'Укажите название подборки.';
        else if (nextTitle.length > 120) fields.title = 'Название подборки не должно превышать 120 символов.';
        else if (
          nextTitle.toLowerCase() !== collection.title.toLowerCase() &&
          this.collections.some((c) => c.user_id === current.id && c.id !== collection.id && c.title.toLowerCase() === nextTitle.toLowerCase())
        ) {
          fields.title = 'Подборка с таким названием уже существует.';
        }
        let nextDescription = collection.description;
        if (data.description !== undefined) {
          if (data.description !== null && typeof data.description !== 'string') fields.description = 'Описание должно быть строкой.';
          else {
            const value = typeof data.description === 'string' ? data.description.trim() : '';
            if (value.length > 1000) fields.description = 'Описание не должно превышать 1000 символов.';
            nextDescription = value || null;
          }
        }
        let nextPublic = collection.is_public;
        if (data.is_public !== undefined) {
          if (typeof data.is_public !== 'boolean') fields.is_public = 'Некорректное значение признака публичности.';
          else nextPublic = data.is_public;
        }
        if (data.title === undefined && data.description === undefined && data.is_public === undefined) {
          throw new HttpError(400, 'invalid_body', 'Не переданы поля для изменения.');
        }
        if (Object.keys(fields).length > 0) {
          throw new HttpError(400, 'validation_error', 'Проверьте правильность заполнения полей.', fields);
        }
        collection.title = nextTitle as string;
        collection.description = nextDescription;
        collection.is_public = nextPublic;
        return { status: 200, body: this.collectionDetail(collection) };
      }
      if (method === 'DELETE') {
        this.collections.splice(this.collections.indexOf(collection), 1);
        return { status: 204 };
      }
      throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
    }

    if (segments.length === 3 && id) {
      const collection = this.ownedCollection(current, id);
      if (action === 'export' && method === 'GET') {
        const csv = this.collectionCsv(collection);
        return {
          status: 200,
          body: `\uFEFF${csv}`,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="collection-${collection.id}.csv"`,
          },
        };
      }
      if (action === 'items' && method === 'POST') {
        const data = this.bodyObject(req.body);
        const productId = typeof data.product_id === 'number' && Number.isInteger(data.product_id)
          ? data.product_id
          : typeof data.product_id === 'string' && /^\d+$/.test(data.product_id)
            ? Number(data.product_id)
            : null;
        if (productId === null) {
          throw new HttpError(400, 'validation_error', 'Укажите изделие для добавления.', { product_id: 'Некорректный идентификатор изделия.' });
        }
        const product = this.productById.get(productId);
        if (!product || !this.publicProductIds.has(productId)) {
          throw new HttpError(404, 'not_found', 'Изделие не найдено или не опубликовано.');
        }
        if (collection.items.some((item) => item.product_id === productId)) {
          throw new HttpError(409, 'duplicate_item', 'Это изделие уже добавлено в подборку.');
        }
        if (collection.items.length >= MAX_COLLECTION_ITEMS) {
          throw new HttpError(422, 'collection_full', 'В подборке может быть не более 50 изделий.');
        }
        const note = typeof data.note === 'string' ? data.note.trim() : '';
        if (note.length > 500) {
          throw new HttpError(400, 'validation_error', 'Заметка не должна превышать 500 символов.', { note: 'Слишком длинная заметка.' });
        }
        const position = Math.max(0, ...collection.items.map((item) => item.position)) + 1;
        collection.items.push({ product_id: productId, position, note: note || null });
        return { status: 201, body: this.collectionDetail(collection) };
      }
      throw new HttpError(404, 'not_found', 'Ресурс подборки не найден.');
    }

    if (segments.length === 4 && segments[2] === 'items' && method === 'DELETE') {
      const collection = this.ownedCollection(current, id);
      const productId = this.parseId(segments[3], 'Изделие в подборке не найдено.');
      const index = collection.items.findIndex((item) => item.product_id === productId);
      if (index === -1) throw new HttpError(404, 'not_found', 'Изделие не найдено в подборке.');
      collection.items.splice(index, 1);
      collection.items.sort((a, b) => a.position - b.position).forEach((item, i) => {
        item.position = i + 1;
      });
      return { status: 200, body: this.collectionDetail(collection) };
    }

    throw new HttpError(404, 'not_found', 'Ресурс не найден.');
  }

  private collectionCsv(collection: CollectionRecord): string {
    const lines = ['Позиция;Наименование;Класс;Индекс;Год первого пуска;Примечание'];
    for (const item of [...collection.items].sort((a, b) => a.position - b.position)) {
      if (!this.publicProductIds.has(item.product_id)) continue;
      const product = this.productById.get(item.product_id)!;
      const summary = this.productSummary(product);
      lines.push([
        csvCell(item.position),
        csvCell(summary.name),
        csvCell(summary.class_name),
        csvCell(summary.indices.join(', ')),
        csvCell(summary.first_launch_year),
        csvCell(item.note),
      ].join(';'));
    }
    return `${lines.join('\r\n')}\r\n`;
  }



  private routeFavorites(user: UserRecord | null, productRaw: string | undefined, method: string): MockResponse {
    const current = this.requireUser(user);
    if (!productRaw) {
      if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
      const items = this.favorites
        .filter((f) => f.user_id === current.id && this.publicProductIds.has(f.product_id))
        .sort((a, b) => b.added_at.localeCompare(a.added_at) || b.product_id - a.product_id)
        .map((f) => this.productSummary(this.productById.get(f.product_id)!));
      const response: FavoritesResponse = { items };
      return { status: 200, body: response };
    }
    const productId = this.parseId(productRaw, 'Изделие не найдено.');
    const product = this.productById.get(productId);
    if (!product || !this.publicProductIds.has(productId)) {
      throw new HttpError(404, 'not_found', 'Изделие не найдено или не опубликовано.');
    }
    if (method === 'PUT') {
      const existing = this.favorites.find((f) => f.user_id === current.id && f.product_id === productId);
      if (!existing) {
        this.favorites.push({ user_id: current.id, product_id: productId, added_at: new Date().toISOString() });
      }
      return { status: 200, body: { ok: true, is_favorite: true } };
    }
    if (method === 'DELETE') {
      const index = this.favorites.findIndex((f) => f.user_id === current.id && f.product_id === productId);
      if (index !== -1) this.favorites.splice(index, 1);
      return { status: 200, body: { ok: true, is_favorite: false } };
    }
    throw new HttpError(405, 'method_not_allowed', 'Метод не поддерживается.');
  }



  private serviceSummary(user: UserRecord | null): ServiceSummary {
    const current = this.requireEditor(user);
    const products = this.seed.products;
    const completeness = (product: SeedProduct): number => {
      const code = this.classFor(product).code;
      const hasCharacteristics = code === 'RN'
        ? this.launcherByProduct.has(product.id)
        : code === 'ZHRD'
          ? this.engineByProduct.has(product.id)
          : code === 'RB'
            ? this.upperStageByProduct.has(product.id)
            : this.spacecraftByProduct.has(product.id);
      const signs = [
        (product.description?.length ?? 0) > 40,
        product.family_id !== null,
        product.developer_org_id !== null,
        product.manufacturer_org_id !== null,
        product.first_launch_year !== null,
        (this.aliasesByProduct.get(product.id) ?? []).length > 0,
        (this.sourcesByProduct.get(product.id) ?? []).length > 0,
        hasCharacteristics,
      ];
      return signs.filter(Boolean).length;
    };
    const scores = products.map(completeness);
    return {
      cards_total: products.length,
      cards_published: this.publicProductIds.size,
      cards_without_sources: products.filter((p) => (this.sourcesByProduct.get(p.id) ?? []).length === 0).length,
      average_completeness: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0,
      sources_total: this.seed.sources.length,
      events_total: this.seed.events.length,
      organizations_total: this.seed.organizations.length,
      persons_total: this.seed.persons.length,
      collections_total: this.collections.length,
      users_total: current.role_code === 'admin' ? this.users.length : null,
    };
  }
}
