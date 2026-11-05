export const MISSING = 'нет данных';
export const NOT_APPLICABLE = '—';

const numberFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 });

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return MISSING;
  return numberFormatter.format(value);
}

export function formatWithUnit(value: number | string | null | undefined, unit: string | null = null): string {
  if (value === null || value === undefined || value === '') return MISSING;
  if (typeof value === 'number') return `${formatNumber(value)}${unit ? ` ${unit}` : ''}`;
  return unit ? `${value} ${unit}` : value;
}


export function formatDate(value: string | null | undefined): string {
  return value || MISSING;
}

export function formatYear(value: number | null | undefined): string {
  return value === null || value === undefined ? MISSING : String(value);
}

export function formatLifespan(birth: number | null, death: number | null): string {
  if (birth === null && death === null) return MISSING;
  if (birth !== null && death !== null) return `${birth}–${death}`;
  if (birth !== null) return `род. ${birth}`;
  return `ум. ${death}`;
}

export function formatYearSpan(from: number | null, to: number | null, ongoing = false): string {
  if (from === null && to === null) return MISSING;
  if (from !== null && to !== null) return `${from}–${to}`;
  if (from !== null) return ongoing ? `${from} — н. в.` : `${from}`;
  return `${to}`;
}


export function pluralRu(count: number, forms: [string, string, string]): string {
  const absolute = Math.abs(count);
  const lastTwo = absolute % 100;
  const lastOne = absolute % 10;
  if (lastTwo > 10 && lastTwo < 20) return forms[2];
  if (lastOne === 1) return forms[0];
  if (lastOne >= 2 && lastOne <= 4) return forms[1];
  return forms[2];
}

export function pluralize(count: number, forms: [string, string, string]): string {
  return `${formatNumber(count)} ${pluralRu(count, forms)}`;
}


export const PRODUCT_FORMS: [string, string, string] = ['изделие', 'изделия', 'изделий'];
export const COLLECTION_FORMS: [string, string, string] = ['подборка', 'подборки', 'подборок'];
export const SOURCE_FORMS: [string, string, string] = ['источник', 'источника', 'источников'];
export const EVENT_FORMS: [string, string, string] = ['событие', 'события', 'событий'];
export const PERSON_FORMS: [string, string, string] = ['персоналия', 'персоналии', 'персоналий'];
export const ORGANIZATION_FORMS: [string, string, string] = ['организация', 'организации', 'организаций'];

export function humanizeStatus(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}


export function quoteName(value: string): string {
  const trimmed = value.trim();
  return trimmed.startsWith('«') && trimmed.endsWith('»') ? trimmed : `«${trimmed}»`;
}
