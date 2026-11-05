import { ADMIN_URL } from '@/api/http';


export function safeNextPath(value: string | null | undefined, fallback = '/account'): string {
  if (!value) return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  return value;
}

export function loginHref(next?: string): string {
  return next ? `/login?next=${encodeURIComponent(next)}` : '/login';
}

export function registerHref(next?: string): string {
  return next ? `/register?next=${encodeURIComponent(next)}` : '/register';
}


export function productEditUrl(productId: number): string | null {
  if (!ADMIN_URL) return null;
  return `${ADMIN_URL}/product/product/${productId}/change/`;
}

export function adminRootUrl(): string | null {
  return ADMIN_URL || null;
}
