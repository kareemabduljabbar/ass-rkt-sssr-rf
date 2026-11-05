import type { ApiErrorBody, ApiErrorPayload } from './types';


export const API_BASE_URL = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1').replace(/\/+$/, '');

export const API_MODE: 'mock' | 'api' = import.meta.env.VITE_API_MODE === 'mock' ? 'mock' : 'api';

export const ADMIN_URL = ((import.meta.env.VITE_ADMIN_URL as string | undefined) || '').replace(/\/+$/, '');

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

export interface RequestOptions {
  method?: string;
  body?: unknown;
  query?: QueryParams;
  signal?: AbortSignal;
}

const STATUS_MESSAGES: Record<number, string> = {
  400: 'Некорректный запрос. Проверьте введённые данные.',
  401: 'Требуется вход в учётную запись.',
  403: 'Недостаточно прав для выполнения действия.',
  404: 'Данные не найдены.',
  405: 'Операция не поддерживается сервером.',
  409: 'Операция конфликтует с текущим состоянием данных.',
  413: 'Передано слишком много данных.',
  422: 'Данные не прошли проверку.',
  423: 'Учётная запись временно заблокирована.',
  429: 'Слишком много запросов. Повторите попытку позже.',
  500: 'Ошибка сервера. Повторите попытку позже.',
  502: 'Сервер временно недоступен. Повторите попытку позже.',
  503: 'Сервер временно недоступен. Повторите попытку позже.',
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = payload.code;
    this.fields = payload.fields;
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const item = part.trim();
    if (item.startsWith(prefix)) {
      try {
        return decodeURIComponent(item.slice(prefix.length));
      } catch {
        return item.slice(prefix.length);
      }
    }
  }
  return null;
}

function buildUrl(path: string, query?: QueryParams): URL {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`, window.location.origin);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function parseErrorPayload(value: unknown, status: number): ApiErrorPayload {
  if (typeof value === 'object' && value !== null && 'error' in value) {
    const candidate = (value as Partial<ApiErrorBody>).error;
    if (
      candidate &&
      typeof candidate === 'object' &&
      typeof candidate.message === 'string' &&
      typeof candidate.code === 'string'
    ) {
      return candidate;
    }
  }
  return {
    code: `http_${status}`,
    message: STATUS_MESSAGES[status] ?? 'Не удалось выполнить запрос. Повторите попытку позже.',
  };
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = { Accept: 'application/json' };
  const isBodyMethod = !['GET', 'HEAD'].includes(method);
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (isBodyMethod) {
    const csrf = readCookie('csrftoken');
    if (csrf) headers['X-CSRFToken'] = csrf;
  }
  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      credentials: 'include',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(0, {
      code: 'network_error',
      message: 'Не удалось связаться с сервером. Проверьте подключение к сети и повторите попытку.',
    });
  }
  if (!response.ok) {
    let payload: unknown = null;
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('json')) {
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    }
    throw new ApiError(response.status, parseErrorPayload(payload, response.status));
  }
  return response;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('json')) return (await response.json()) as T;
  return (await response.text()) as T;
}

export async function requestBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  const response = await send(path, options);
  return response.blob();
}


export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Произошла непредвиденная ошибка. Повторите попытку.';
}


export function safeExternalUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}
