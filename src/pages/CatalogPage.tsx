import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Boxes,
  Building2,
  FolderOpen,
  GitCompareArrows,
  History,
  Weight,
  X,
} from 'lucide-react';
import { getProductFacets, getProducts } from '@/api/endpoints';
import type { CatalogFacets } from '@/api/types';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  EMPTY_CATALOG_STATE,
  SORT_OPTIONS,
  countActiveCatalogFilters,
  parseSortValue,
  readCatalogParams,
  sortSelectValue,
  toApiQuery,
  writeCatalogParams,
  type CatalogState,
} from '@/lib/catalog';
import { formatNumber, formatYear, humanizeStatus, quoteName } from '@/lib/format';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { CompareTray } from '@/components/catalog/CompareTray';
import { FilterPanel } from '@/components/catalog/FilterPanel';
import { ProductTable } from '@/components/catalog/ProductTable';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Pagination } from '@/components/ui/Pagination';

interface ActiveChip {
  key: string;
  label: string;
  patch: Partial<CatalogState>;
}

function rangeChipLabel(prefix: string, from: string, to: string, unit = ''): string {
  const suffix = unit ? ` ${unit}` : '';
  if (from && to) return `${prefix}: ${from}–${to}${suffix}`;
  if (from) return `${prefix}: от ${from}${suffix}`;
  return `${prefix}: до ${to}${suffix}`;
}

function buildActiveChips(state: CatalogState, facets: CatalogFacets | null): ActiveChip[] {
  const chips: ActiveChip[] = [];
  if (state.q) chips.push({ key: 'q', label: `Поиск: ${quoteName(state.q)}`, patch: { q: '' } });
  if (state.classCode) {
    const cls = facets?.classes.find((item) => item.code === state.classCode);
    chips.push({
      key: 'class',
      label: `Класс: ${cls?.name ?? state.classCode}`,
      patch: { classCode: '' },
    });
  }
  if (state.purpose) chips.push({ key: 'purpose', label: `Назначение: ${state.purpose}`, patch: { purpose: '' } });
  if (state.periodFrom || state.periodTo) {
    chips.push({
      key: 'period',
      label: rangeChipLabel('Первый пуск', state.periodFrom, state.periodTo),
      patch: { periodFrom: '', periodTo: '' },
    });
  }
  if (state.developer) {
    const developer = facets?.developers.find((item) => String(item.id) === state.developer);
    chips.push({
      key: 'developer',
      label: `Разработчик: ${developer?.short_name ?? `№${state.developer}`}`,
      patch: { developer: '' },
    });
  }
  if (state.propellant) {
    const propellant = facets?.propellants.find((item) => String(item.id) === state.propellant);
    chips.push({
      key: 'propellant',
      label: `Топливо: ${propellant?.name ?? `№${state.propellant}`}`,
      patch: { propellant: '' },
    });
  }
  if (state.stages) {
    chips.push({
      key: 'stages',
      label: `Число ступеней: ${state.stages}`,
      patch: { stages: '' },
    });
  }
  if (state.massMin || state.massMax) {
    chips.push({
      key: 'mass',
      label: rangeChipLabel('Стартовая масса', state.massMin, state.massMax, 'т'),
      patch: { massMin: '', massMax: '' },
    });
  }
  if (state.country) {
    const country = facets?.countries.find((item) => String(item.id) === state.country);
    chips.push({
      key: 'country',
      label: `Страна: ${country?.name ?? `№${state.country}`}`,
      patch: { country: '' },
    });
  }
  if (state.family) {
    const family = facets?.families.find((item) => String(item.id) === state.family);
    chips.push({
      key: 'family',
      label: `Семейство: ${family?.name ?? `№${state.family}`}`,
      patch: { family: '' },
    });
  }
  if (state.status) {
    chips.push({
      key: 'status',
      label: `Статус: ${humanizeStatus(state.status)}`,
      patch: { status: '' },
    });
  }
  return chips;
}

export function CatalogPage() {
  useDocumentTitle('Каталог');
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useMemo(() => readCatalogParams(searchParams), [searchParams]);
  const apiQuery = useMemo(() => toApiQuery(state), [state]);
  const products = useApi((signal) => getProducts(apiQuery, signal), [apiQuery]);
  const facets = useApi((signal) => getProductFacets(signal), []);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const fromSearch = searchParams.toString();
  const activeCount = countActiveCatalogFilters(state);

  const applyFilters = useCallback(
    (patch: Partial<CatalogState>) => {
      setSearchParams(writeCatalogParams({ ...state, ...patch, page: 1 }));
    },
    [state, setSearchParams],
  );

  const resetFilters = useCallback(() => {
    setSearchParams(
      writeCatalogParams({ ...EMPTY_CATALOG_STATE, sort: state.sort, order: state.order }),
    );
  }, [state.sort, state.order, setSearchParams]);

  const changePage = useCallback(
    (page: number) => {
      setSearchParams(writeCatalogParams({ ...state, page }));
      resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [state, setSearchParams],
  );


  useEffect(() => {
    const data = products.data;
    if (!data) return;
    const { page, pages, total } = data.pagination;
    if (total > 0 && page > pages) {
      setSearchParams(writeCatalogParams({ ...state, page: pages }), { replace: true });
    }
  }, [products.data, state, setSearchParams]);

  const data = products.data;
  const pagination = data?.pagination;
  const total = pagination?.total ?? 0;
  const outOfRange = Boolean(data && total > 0 && data.items.length === 0);
  const currentPage = pagination?.page ?? state.page;
  const from = total === 0 ? 0 : (currentPage - 1) * (pagination?.page_size ?? 10) + 1;
  const to = pagination ? Math.min(currentPage * pagination.page_size, total) : 0;
  const countText = data
    ? total === 0
      ? 'Ничего не найдено'
      : `Показано ${from}–${to} из ${total}`
    : '';
  const chips = useMemo(() => buildActiveChips(state, facets.data), [state, facets.data]);
  const atRangeOutOfBounds = Boolean(
    products.error === null && data && outOfRange,
  );

  const facts = useMemo(() => {
    const facetData = facets.data;
    if (!facetData) return [];
    const result: Array<{ label: string; value: string; note: string; icon: ReactNode }> = [];
    const { year_min: yearMin, mass_min: massMin, mass_max: massMax } = facetData.ranges;
    if (yearMin !== null) {
      result.push({
        label: 'Первый пуск',
        value: String(yearMin),
        note: 'год первого пуска в каталоге',
        icon: <History size={16} aria-hidden="true" />,
      });
    }
    if (facetData.classes.length > 0) {
      result.push({
        label: 'Классов техники',
        value: String(facetData.classes.length),
        note: 'видов ракетно-космической техники',
        icon: <Boxes size={16} aria-hidden="true" />,
      });
    }
    if (massMin !== null && massMax !== null) {
      result.push({
        label: 'Стартовая масса',
        value: `от ${formatNumber(massMin)} до ${formatNumber(massMax)} т`,
        note: 'диапазон по опубликованным карточкам',
        icon: <Weight size={16} aria-hidden="true" />,
      });
    }
    if (facetData.developers.length > 0) {
      result.push({
        label: 'Разработчиков',
        value: String(facetData.developers.length),
        note: 'организации — создатели техники',
        icon: <Building2 size={16} aria-hidden="true" />,
      });
    }
    return result;
  }, [facets.data]);


  const showcase = useApi(
    (signal) => getProducts({ page_size: 4, sort: 'first_launch_year', order: 'asc' }, signal),
    [],
  );

  return (
    <div className="page catalog-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'АСС «РКТ СССР и РФ»' }, { label: 'Каталог' }]} />
        <header className="catalog-hero">
          <div className="catalog-hero__copy">
            <p className="eyebrow">Каталог</p>
            <h1 className="page-title">Изделия ракетно-космической техники</h1>
            <p className="page-lead">
              Опубликованные карточки отечественной ракетно-космической техники. Поиск по
              наименованию, индексам и синонимам; отбор по классу, назначению, разработчику,
              топливу и характеристикам.
            </p>
            {facts.length > 0 ? (
              <div className="hero-facts" aria-label="Сводные сведения открытого каталога">
                {facts.map((fact) => (
                  <div key={fact.label} className="hero-fact">
                    <span className="hero-fact__icon" aria-hidden="true">
                      {fact.icon}
                    </span>
                    <span className="hero-fact__label">{fact.label}</span>
                    <span className="hero-fact__value">{fact.value}</span>
                    <span className="hero-fact__note">{fact.note}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </header>

        <section className="home-section" aria-label="Разделы системы">
          <div className="home-section__head">
            <h2 className="home-section__title">Разделы системы</h2>
            <p className="home-section__hint">Каталог, хронология, справочники и личный кабинет — в одном месте</p>
          </div>
          <div className="home-sections">
            <Link to="/timeline" className="home-section-card">
              <span className="home-section-card__icon" aria-hidden="true">
                <History size={20} />
              </span>
              <span className="home-section-card__body">
                <span className="home-section-card__title">Хронология</span>
                <span className="home-section-card__desc">
                  Пуски, аварии и достижения по годам, от первого спутника до наших дней
                </span>
              </span>
              <ArrowRight size={16} aria-hidden="true" className="home-section-card__arrow" />
            </Link>
            <Link to="/references" className="home-section-card">
              <span className="home-section-card__icon" aria-hidden="true">
                <BookOpen size={20} />
              </span>
              <span className="home-section-card__body">
                <span className="home-section-card__title">Справочники</span>
                <span className="home-section-card__desc">
                  Конструкторские бюро, персоналии, классы техники и источники сведений
                </span>
              </span>
              <ArrowRight size={16} aria-hidden="true" className="home-section-card__arrow" />
            </Link>
            <Link to="/collections" className="home-section-card">
              <span className="home-section-card__icon" aria-hidden="true">
                <FolderOpen size={20} />
              </span>
              <span className="home-section-card__body">
                <span className="home-section-card__title">Подборки</span>
                <span className="home-section-card__desc">
                  Личные наборы изделий для рассказа, занятия или исследования
                </span>
              </span>
              <ArrowRight size={16} aria-hidden="true" className="home-section-card__arrow" />
            </Link>
            <Link to="/compare" className="home-section-card">
              <span className="home-section-card__icon" aria-hidden="true">
                <GitCompareArrows size={20} />
              </span>
              <span className="home-section-card__body">
                <span className="home-section-card__title">Сравнение</span>
                <span className="home-section-card__desc">
                  Таблица характеристик до пяти изделий бок о бок, лучшее значение — синим
                </span>
              </span>
              <ArrowRight size={16} aria-hidden="true" className="home-section-card__arrow" />
            </Link>
          </div>
        </section>

        <section className="home-section" aria-label="Изделия с самыми ранними пусками">
          <div className="home-section__head">
            <h2 className="home-section__title">Хроника каталога</h2>
            <p className="home-section__hint">Изделия с самыми ранними первыми пусками</p>
          </div>
          {showcase.loading && !showcase.data ? (
            <LoadingState label="Загрузка витрины…" rows={1} />
          ) : null}
          {showcase.data && showcase.data.items.length > 0 ? (
            <ul className="showcase">
              {showcase.data.items.map((product) => (
                <li key={product.id} className="card showcase-card">
                  <div className="showcase-card__media">
                    <MediaFigure
                      image={product.cover}
                      variant="thumb"
                      showCaption={false}
                      placeholderLabel="Нет фото"
                    />
                  </div>
                  <div className="showcase-card__body">
                    <Link to={`/catalog/${product.id}`} className="showcase-card__name">
                      {product.name}
                    </Link>
                    <span className="showcase-card__meta">
                      {product.class_name}
                      {product.first_launch_year !== null
                        ? ` · первый пуск ${formatYear(product.first_launch_year)}`
                        : ''}
                    </span>
                    <StatusBadge status={product.status} />
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <div className="catalog-layout">
          <FilterPanel
            state={state}
            facets={facets.data}
            facetsLoading={facets.loading}
            facetsError={facets.error}
            onRetryFacets={facets.reload}
            onApply={applyFilters}
            onReset={resetFilters}
            open={filtersOpen}
            onToggleOpen={() => setFiltersOpen((value) => !value)}
          />

          <section className="catalog-results" aria-label="Результаты каталога" aria-busy={products.loading}>
            <CompareTray />

            <div className="catalog-toolbar" ref={resultsTopRef}>
              <div className="catalog-toolbar__count">
                <p className="eyebrow">Результаты отбора</p>
                <p className="catalog-count" aria-live="polite">
                  {products.loading && !data
                    ? 'Загрузка списка…'
                    : products.error
                      ? 'Список недоступен'
                      : countText || '—'}
                </p>
                {products.loading && data ? (
                  <p className="catalog-updating" role="status">
                    Обновление результатов…
                  </p>
                ) : null}
              </div>
              <div className="catalog-sort field">
                <label className="field__label" htmlFor="catalog-sort">
                  Сортировка
                </label>
                <select
                  id="catalog-sort"
                  className="select select--compact"
                  value={sortSelectValue(state.sort, state.order)}
                  onChange={(event) => {
                    const { sort, order } = parseSortValue(event.target.value);
                    applyFilters({ sort, order });
                  }}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {chips.length > 0 ? (
              <div className="active-filters" aria-label="Активные условия отбора">
                <span className="active-filters__label">Отбор:</span>
                <ul className="active-filters__list">
                  {chips.map((chip) => (
                    <li key={chip.key}>
                      <button
                        type="button"
                        className="filter-chip"
                        onClick={() => applyFilters(chip.patch)}
                        aria-label={`Убрать условие — ${chip.label}`}
                      >
                        <span>{chip.label}</span>
                        <X size={13} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" className="link-button" onClick={resetFilters}>
                  Сбросить всё
                </button>
              </div>
            ) : null}

            {products.loading && !data ? <LoadingState label="Загрузка каталога…" rows={6} /> : null}

            {products.error ? (
              <ErrorState
                title="Не удалось загрузить каталог"
                message={products.error}
                onRetry={products.reload}
              />
            ) : null}

            {!products.error && data ? (
              atRangeOutOfBounds ? (
                <LoadingState label="Переход к доступной странице…" rows={3} />
              ) : data.items.length === 0 ? (
                activeCount > 0 ? (
                  <EmptyState
                    title="По выбранным условиям ничего не найдено"
                    description="Измените запрос или снимите часть фильтров — возможно, для такого сочетания условий в опубликованном каталоге пока нет карточек."
                    action={
                      <button type="button" className="btn btn--primary" onClick={resetFilters}>
                        Сбросить фильтры
                      </button>
                    }
                  />
                ) : (
                  <EmptyState
                    title="Опубликованных карточек пока нет"
                    description="Каталог наполняется карточками изделий. Карточка появляется в открытом каталоге после публикации и указания хотя бы одного источника."
                  />
                )
              ) : (
                <>
                  <ProductTable
                    products={data.items}
                    fromSearch={fromSearch}
                  />
                  <Pagination
                    page={data.pagination.page}
                    pages={data.pagination.pages}
                    onPageChange={changePage}
                  />
                </>
              )
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
