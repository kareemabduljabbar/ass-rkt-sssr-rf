import type { CatalogQuery, CatalogSortKey, ProductStatusCode, SortOrder } from '@/api/types';

export const PAGE_SIZE = 10;
export const DEFAULT_SORT: CatalogSortKey = 'name';
export const DEFAULT_ORDER: SortOrder = 'asc';

export const SORT_KEYS: CatalogSortKey[] = [
  'name',
  'first_launch_year',
  'launch_mass_t',
  'payload_leo_t',
  'length_m',
  'stages_count',
];

export const STATUS_VALUES: ProductStatusCode[] = [
  'в разработке',
  'эксплуатируется',
  'снята с эксплуатации',
  'отменена',
];

export interface CatalogState {
  q: string;
  classCode: string;
  purpose: string;
  periodFrom: string;
  periodTo: string;
  developer: string;
  propellant: string;
  stages: string;
  massMin: string;
  massMax: string;
  country: string;
  family: string;
  status: ProductStatusCode | '';
  sort: CatalogSortKey;
  order: SortOrder;
  page: number;
}

export const EMPTY_CATALOG_STATE: CatalogState = {
  q: '',
  classCode: '',
  purpose: '',
  periodFrom: '',
  periodTo: '',
  developer: '',
  propellant: '',
  stages: '',
  massMin: '',
  massMax: '',
  country: '',
  family: '',
  status: '',
  sort: DEFAULT_SORT,
  order: DEFAULT_ORDER,
  page: 1,
};

function cleanInteger(value: string | null): string {
  if (!value) return '';
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? trimmed : '';
}

function cleanNumber(value: string | null): string {
  if (!value) return '';
  const trimmed = value.trim().replace(',', '.');
  return /^\d+(?:\.\d+)?$/.test(trimmed) ? trimmed : '';
}

function cleanCode(value: string | null): string {
  if (!value) return '';
  const trimmed = value.trim();
  return /^[A-Za-z0-9_-]{1,16}$/.test(trimmed) ? trimmed : '';
}


export function readCatalogParams(params: URLSearchParams): CatalogState {
  const sortRaw = params.get('sort');
  const sort = sortRaw && (SORT_KEYS as string[]).includes(sortRaw) ? (sortRaw as CatalogSortKey) : DEFAULT_SORT;
  const orderRaw = params.get('order');
  const order: SortOrder = orderRaw === 'desc' ? 'desc' : orderRaw === 'asc' ? 'asc' : DEFAULT_ORDER;
  const pageRaw = params.get('page');
  const page = pageRaw && /^\d+$/.test(pageRaw) && Number(pageRaw) >= 1 ? Number(pageRaw) : 1;
  const statusRaw = params.get('status');
  const status = statusRaw && (STATUS_VALUES as string[]).includes(statusRaw) ? (statusRaw as ProductStatusCode) : '';
  return {
    q: (params.get('q') ?? '').trim(),
    classCode: cleanCode(params.get('class')),
    purpose: (params.get('purpose') ?? '').trim(),
    periodFrom: cleanInteger(params.get('period_from')),
    periodTo: cleanInteger(params.get('period_to')),
    developer: cleanInteger(params.get('developer')),
    propellant: cleanInteger(params.get('propellant')),
    stages: cleanInteger(params.get('stages')),
    massMin: cleanNumber(params.get('mass_min')),
    massMax: cleanNumber(params.get('mass_max')),
    country: cleanInteger(params.get('country')),
    family: cleanInteger(params.get('family')),
    status,
    sort,
    order,
    page,
  };
}


export function writeCatalogParams(state: CatalogState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.classCode) params.set('class', state.classCode);
  if (state.purpose) params.set('purpose', state.purpose);
  if (state.periodFrom) params.set('period_from', state.periodFrom);
  if (state.periodTo) params.set('period_to', state.periodTo);
  if (state.developer) params.set('developer', state.developer);
  if (state.propellant) params.set('propellant', state.propellant);
  if (state.stages) params.set('stages', state.stages);
  if (state.massMin) params.set('mass_min', state.massMin);
  if (state.massMax) params.set('mass_max', state.massMax);
  if (state.country) params.set('country', state.country);
  if (state.family) params.set('family', state.family);
  if (state.status) params.set('status', state.status);
  if (state.sort !== DEFAULT_SORT) params.set('sort', state.sort);
  if (state.order !== DEFAULT_ORDER) params.set('order', state.order);
  if (state.page > 1) params.set('page', String(state.page));
  return params;
}

export function catalogSearchString(state: CatalogState): string {
  const search = writeCatalogParams(state).toString();
  return search ? `?${search}` : '';
}

export function toApiQuery(state: CatalogState): CatalogQuery {
  const query: CatalogQuery = {
    sort: state.sort,
    order: state.order,
    page: state.page,
    page_size: PAGE_SIZE,
  };
  if (state.q.trim()) query.q = state.q.trim();
  if (state.classCode) query.class = state.classCode;
  if (state.purpose) query.purpose = state.purpose;
  if (state.periodFrom) query.period_from = Number(state.periodFrom);
  if (state.periodTo) query.period_to = Number(state.periodTo);
  if (state.developer) query.developer = Number(state.developer);
  if (state.propellant) query.propellant = Number(state.propellant);
  if (state.stages) query.stages = Number(state.stages);
  if (state.massMin) query.mass_min = Number(state.massMin);
  if (state.massMax) query.mass_max = Number(state.massMax);
  if (state.country) query.country = Number(state.country);
  if (state.family) query.family = Number(state.family);
  if (state.status) query.status = state.status;
  return query;
}


export function countActiveCatalogFilters(state: CatalogState): number {
  return [
    state.q,
    state.classCode,
    state.purpose,
    state.periodFrom,
    state.periodTo,
    state.developer,
    state.propellant,
    state.stages,
    state.massMin,
    state.massMax,
    state.country,
    state.family,
    state.status,
  ].filter((value) => Boolean(value)).length;
}

export interface SortOption {
  value: string;
  label: string;
}

export const SORT_OPTIONS: SortOption[] = [
  { value: 'name:asc', label: 'Наименование (А–Я)' },
  { value: 'name:desc', label: 'Наименование (Я–А)' },
  { value: 'first_launch_year:asc', label: 'Первый пуск — сначала ранние' },
  { value: 'first_launch_year:desc', label: 'Первый пуск — сначала поздние' },
  { value: 'launch_mass_t:asc', label: 'Стартовая масса — по возрастанию' },
  { value: 'launch_mass_t:desc', label: 'Стартовая масса — по убыванию' },
  { value: 'payload_leo_t:asc', label: 'Нагрузка на НОО — по возрастанию' },
  { value: 'payload_leo_t:desc', label: 'Нагрузка на НОО — по убыванию' },
  { value: 'length_m:asc', label: 'Длина — по возрастанию' },
  { value: 'length_m:desc', label: 'Длина — по убыванию' },
  { value: 'stages_count:asc', label: 'Число ступеней — по возрастанию' },
  { value: 'stages_count:desc', label: 'Число ступеней — по убыванию' },
];

export function sortSelectValue(sort: CatalogSortKey, order: SortOrder): string {
  return `${sort}:${order}`;
}

export function parseSortValue(value: string): { sort: CatalogSortKey; order: SortOrder } {
  const [sortRaw, orderRaw] = value.split(':');
  const sort = (SORT_KEYS as string[]).includes(sortRaw) ? (sortRaw as CatalogSortKey) : DEFAULT_SORT;
  const order: SortOrder = orderRaw === 'desc' ? 'desc' : DEFAULT_ORDER;
  return { sort, order };
}

