import { describe, expect, it } from 'vitest';
import {
  formatLifespan,
  formatNumber,
  formatWithUnit,
  formatYearSpan,
  MISSING,
  pluralRu,
  pluralize,
  quoteName,
} from './format';

describe('Форматирование значений', () => {
  it('склоняет русские существительные по числу', () => {
    const forms: [string, string, string] = ['изделие', 'изделия', 'изделий'];
    expect(pluralRu(1, forms)).toBe('изделие');
    expect(pluralRu(2, forms)).toBe('изделия');
    expect(pluralRu(5, forms)).toBe('изделий');
    expect(pluralRu(11, forms)).toBe('изделий');
    expect(pluralRu(21, forms)).toBe('изделие');
    expect(pluralRu(22, forms)).toBe('изделия');
    expect(pluralRu(112, forms)).toBe('изделий');
    expect(pluralize(16, forms).replace(/\u00a0/g, ' ')).toBe('16 изделий');
  });

  it('форматирует числа и единицы измерения по-русски', () => {
    expect(formatNumber(267)).toBe('267');
    expect(formatNumber(1234.5).replace(/\u00a0/g, ' ')).toBe('1 234,5');
    expect(formatNumber(null)).toBe(MISSING);
    expect(formatWithUnit(267, 'т')).toBe('267 т');
    expect(formatWithUnit(8.2, 'т')).toBe('8,2 т');
    expect(formatWithUnit('керосин', null)).toBe('керосин');
    expect(formatWithUnit(null, 'кг')).toBe(MISSING);
    expect(formatWithUnit('', null)).toBe(MISSING);
  });

  it('показывает годы жизни и годы существования с явными пропусками', () => {
    expect(formatLifespan(1907, 1966)).toBe('1907–1966');
    expect(formatLifespan(1924, null)).toBe('род. 1924');
    expect(formatLifespan(null, null)).toBe(MISSING);
    expect(formatYearSpan(1946, null, true)).toBe('1946 — н. в.');
    expect(formatYearSpan(1965, 1991)).toBe('1965–1991');
    expect(formatYearSpan(null, null)).toBe(MISSING);
  });

  it('не удваивает кавычки в названиях', () => {
    expect(quoteName('Р-7')).toBe('«Р-7»');
    expect(quoteName('«Восток»')).toBe('«Восток»');
    expect(quoteName('  «Мир»  ')).toBe('«Мир»');
  });
});
