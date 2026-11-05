import { describe, expect, it } from 'vitest';
import {
  EMPTY_CATALOG_STATE,
  countActiveCatalogFilters,
  parseSortValue,
  readCatalogParams,
  sortSelectValue,
  toApiQuery,
  writeCatalogParams,
  type CatalogState,
} from './catalog';

describe('Состояние каталога в адресе страницы', () => {
  it('читает фильтры, сортировку и страницу из параметров', () => {
    const state = readCatalogParams(
      new URLSearchParams(
        'q=союз&class=RN&period_from=1957&period_to=2014&developer=1&propellant=1&stages=3&mass_min=100.5&mass_max=500&sort=launch_mass_t&order=desc&page=2',
      ),
    );
    expect(state).toMatchObject({
      q: 'союз',
      classCode: 'RN',
      periodFrom: '1957',
      periodTo: '2014',
      developer: '1',
      propellant: '1',
      stages: '3',
      massMin: '100.5',
      massMax: '500',
      sort: 'launch_mass_t',
      order: 'desc',
      page: 2,
    });
    expect(countActiveCatalogFilters(state)).toBe(9);
  });

  it('отбрасывает некорректные значения и подставляет значения по умолчанию', () => {
    const state = readCatalogParams(
      new URLSearchParams('class=<script>&page=-2&sort=nope&order=sideways&mass_min=abc&status=неизвестно'),
    );
    expect(state).toEqual(EMPTY_CATALOG_STATE);
  });

  it('не записывает в адрес значения по умолчанию', () => {
    const defaults = writeCatalogParams(EMPTY_CATALOG_STATE);
    expect(defaults.toString()).toBe('');

    const state: CatalogState = {
      ...EMPTY_CATALOG_STATE,
      q: 'Р-7',
      classCode: 'RN',
      sort: 'first_launch_year',
      order: 'desc',
      page: 3,
    };
    const params = writeCatalogParams(state);
    expect(params.get('q')).toBe('Р-7');
    expect(params.get('class')).toBe('RN');
    expect(params.get('sort')).toBe('first_launch_year');
    expect(params.get('order')).toBe('desc');
    expect(params.get('page')).toBe('3');
    expect(params.has('purpose')).toBe(false);
  });

  it('преобразует состояние в параметры API и обратно для селекта сортировки', () => {
    const query = toApiQuery({
      ...EMPTY_CATALOG_STATE,
      q: ' Союз ',
      classCode: 'RN',
      periodFrom: '1957',
      periodTo: '2014',
      developer: '1',
      propellant: '2',
      stages: '3',
      massMin: '100.5',
      massMax: '500',
      status: 'эксплуатируется',
      sort: 'launch_mass_t',
      order: 'desc',
      page: 2,
    });
    expect(query).toEqual({
      q: 'Союз',
      class: 'RN',
      period_from: 1957,
      period_to: 2014,
      developer: 1,
      propellant: 2,
      stages: 3,
      mass_min: 100.5,
      mass_max: 500,
      status: 'эксплуатируется',
      sort: 'launch_mass_t',
      order: 'desc',
      page: 2,
      page_size: 10,
    });
    expect(parseSortValue(sortSelectValue('launch_mass_t', 'desc'))).toEqual({
      sort: 'launch_mass_t',
      order: 'desc',
    });
    expect(parseSortValue('unknown:sideways')).toEqual({ sort: 'name', order: 'asc' });
  });
});
