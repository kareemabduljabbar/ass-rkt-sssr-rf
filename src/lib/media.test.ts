import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MediaImage } from '@/api/types';
import siteMedia from '@/data/site-media.json';
import { isRenderableMedia, safeAttributionUrl, safeMediaUrl } from './media';

describe('Безопасные URL изображений', () => {
  it('принимает локальные пути и http(s), отклоняет опасные схемы', () => {
    expect(safeMediaUrl('/images/products/r7.jpg')).toBe('/images/products/r7.jpg');
    expect(safeMediaUrl('https://example.org/rocket.jpg')).toBe('https://example.org/rocket.jpg');
    expect(safeMediaUrl('javascript:alert(1)')).toBeNull();
    expect(safeMediaUrl('data:image/svg+xml;base64,AAAA')).toBeNull();
    expect(safeMediaUrl('//evil.example/image.jpg')).toBeNull();
    expect(safeMediaUrl('')).toBeNull();
    expect(safeMediaUrl(null)).toBeNull();
  });

  it('считает изображение пригодным только при безопасном URL и непустом alt', () => {
    const image: MediaImage = {
      url: '/images/products/r7.jpg',
      alt: 'Ракета на старте',
      caption: 'Подпись',
      source: 'Wikimedia Commons',
      author: 'Автор',
      license: 'CC BY-SA 4.0',
    };
    expect(isRenderableMedia(image)).toBe(true);
    expect(isRenderableMedia({ ...image, alt: '   ' })).toBe(false);
    expect(isRenderableMedia({ ...image, url: 'javascript:alert(1)' })).toBe(false);
    expect(isRenderableMedia(null)).toBe(false);
  });

  it('принимает только абсолютные http(s)-ссылки для атрибуции', () => {
    expect(safeAttributionUrl('https://commons.wikimedia.org/wiki/File:Example.jpg')).toContain(
      'commons.wikimedia.org',
    );
    expect(safeAttributionUrl('ftp://example.org/file')).toBeNull();
    expect(safeAttributionUrl('javascript:alert(1)')).toBeNull();
  });
});

describe('Изображения разделов (site-media.json)', () => {
  it('у каждой обложки есть alt, подпись, автор, лицензия и локальный файл', () => {
    const entries = Object.values(siteMedia as Record<string, MediaImage>);
    expect(entries.length).toBeGreaterThanOrEqual(8);
    for (const image of entries) {
      expect(image.url.startsWith('/images/')).toBe(true);
      expect(image.alt.trim().length).toBeGreaterThan(5);
      expect(image.caption.trim().length).toBeGreaterThan(5);
      expect(image.author.trim().length).toBeGreaterThan(1);
      expect(image.source).toBe('Wikimedia Commons');
      expect(image.license).toMatch(/^(Public domain|CC0|CC BY(-SA)? \d\.\d)$/);
      expect(readFileSync(join(process.cwd(), 'public', image.url)).length).toBeGreaterThan(1000);
    }
  });
});
