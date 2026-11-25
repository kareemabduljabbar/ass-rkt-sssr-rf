import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, NavLink, useParams, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { getReferences } from '@/api/endpoints';
import type {
  EquipmentClassSummary,
  OrganizationSummary,
  PersonSummary,
  SourceSummary,
} from '@/api/types';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  formatLifespan,
  formatYear,
  formatYearSpan,
  pluralize,
  PRODUCT_FORMS,
} from '@/lib/format';
import {
  REFERENCE_TABS,
  isReferenceTabType,
  referenceTab,
  type ReferenceTabType,
} from '@/lib/references';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { MediaAttribution } from '@/components/ui/MediaAttribution';
import { EmptyState, ErrorState, LoadingState, MissingValue } from '@/components/ui/StateViews';
import { Pagination } from '@/components/ui/Pagination';
import { NotFoundPage } from './NotFoundPage';

function flattenEquipmentClasses(
  items: EquipmentClassSummary[],
): Array<{ item: EquipmentClassSummary; depth: number }> {
  const byId = new Map(items.map((item) => [item.id, item]));
  const children = new Map<number, EquipmentClassSummary[]>();
  const roots: EquipmentClassSummary[] = [];
  for (const item of items) {
    if (item.parent_id !== null && byId.has(item.parent_id)) {
      const list = children.get(item.parent_id) ?? [];
      list.push(item);
      children.set(item.parent_id, list);
    } else {
      roots.push(item);
    }
  }
  const order = (a: EquipmentClassSummary, b: EquipmentClassSummary): number =>
    a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'ru');
  roots.sort(order);
  for (const list of children.values()) list.sort(order);
  const result: Array<{ item: EquipmentClassSummary; depth: number }> = [];
  const visited = new Set<number>();
  const visit = (item: EquipmentClassSummary, depth: number) => {
    if (visited.has(item.id)) return;
    visited.add(item.id);
    result.push({ item, depth });
    for (const child of children.get(item.id) ?? []) visit(child, depth + 1);
  };
  for (const root of roots) visit(root, 0);
  for (const item of items) visit(item, 0);
  return result;
}

function OrganizationsTable({ items }: { items: OrganizationSummary[] }) {
  return (
    <div className="table-wrap">
      <table className="data-table responsive-table ref-table">
        <caption className="visually-hidden">Организации ракетно-космической отрасли</caption>
        <thead>
          <tr>
            <th scope="col">Краткое наименование</th>
            <th scope="col">Полное наименование</th>
            <th scope="col">Тип</th>
            <th scope="col">Страна</th>
            <th scope="col">Город</th>
            <th scope="col">Годы</th>
          </tr>
        </thead>
        <tbody>
          {items.map((org) => (
            <tr key={org.id}>
              <th scope="row" data-label="Краткое наименование">
                <div className="ref-cell">
                  <div className="ref-cell__media">
                    <MediaFigure
                      image={org.image}
                      variant="thumb"
                      showCaption={false}
                      placeholderLabel="Нет фото"
                    />
                    <MediaAttribution image={org.image} />
                  </div>
                  <div className="ref-cell__body">
                    <Link to={`/references/organizations/${org.id}`} className="ref-title">
                      {org.short_name}
                    </Link>
                    {org.related_products_count > 0 ? (
                      <span className="row-sub">
                        {pluralize(org.related_products_count, PRODUCT_FORMS)} в каталоге
                      </span>
                    ) : null}
                  </div>
                </div>
              </th>
              <td data-label="Полное наименование">{org.name}</td>
              <td data-label="Тип">{org.org_type}</td>
              <td data-label="Страна">{org.country?.name ?? <MissingValue />}</td>
              <td data-label="Город">{org.city ?? <MissingValue />}</td>
              <td data-label="Годы">
                {formatYearSpan(org.founded_year, org.closed_year, org.is_active)}
                <span className="row-sub">
                  {org.is_active ? 'действует' : 'деятельность прекращена'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PersonsTable({ items }: { items: PersonSummary[] }) {
  return (
    <div className="table-wrap">
      <table className="data-table responsive-table ref-table">
        <caption className="visually-hidden">Персоналии ракетно-космической отрасли</caption>
        <thead>
          <tr>
            <th scope="col">Фамилия, имя, отчество</th>
            <th scope="col">Годы жизни</th>
            <th scope="col">Страна</th>
            <th scope="col">Изделий в каталоге</th>
          </tr>
        </thead>
        <tbody>
          {items.map((person) => (
            <tr key={person.id}>
              <th scope="row" data-label="Фамилия, имя, отчество">
                <div className="ref-cell">
                  <div className="ref-cell__media">
                    <MediaFigure
                      image={person.image}
                      variant="thumb"
                      showCaption={false}
                      placeholderLabel="Нет портрета"
                    />
                    <MediaAttribution image={person.image} />
                  </div>
                  <div className="ref-cell__body">
                    <Link to={`/references/persons/${person.id}`} className="ref-title">
                      {person.full_name}
                    </Link>
                  </div>
                </div>
              </th>
              <td data-label="Годы жизни">{formatLifespan(person.birth_year, person.death_year)}</td>
              <td data-label="Страна">{person.country?.name ?? <MissingValue />}</td>
              <td data-label="Изделий в каталоге">
                {person.related_products_count > 0 ? (
                  pluralize(person.related_products_count, PRODUCT_FORMS)
                ) : (
                  <MissingValue label="нет связанных изделий" />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EquipmentClassesTable({ items }: { items: EquipmentClassSummary[] }) {
  const rows = useMemo(() => flattenEquipmentClasses(items), [items]);
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  return (
    <div className="table-wrap">
      <table className="data-table responsive-table ref-table class-table">
        <caption className="visually-hidden">Иерархический справочник типов техники</caption>
        <thead>
          <tr>
            <th scope="col">Код</th>
            <th scope="col">Класс техники</th>
            <th scope="col">Родительский класс</th>
            <th scope="col">Изделий в каталоге</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ item }) => (
            <tr key={item.id}>
              <td data-label="Код" className="mono">
                {item.code}
              </td>
              <th scope="row" data-label="Класс техники">
                <div className="ref-cell">
                  <div className="ref-cell__media">
                    <MediaFigure
                      image={item.image}
                      variant="thumb"
                      showCaption={false}
                      placeholderLabel="Нет фото"
                    />
                    <MediaAttribution image={item.image} />
                  </div>
                  <div className="ref-cell__body">
                    <Link to={`/references/equipment-classes/${item.id}`} className="ref-title">
                      {item.name}
                    </Link>
                  </div>
                </div>
              </th>
              <td data-label="Родительский класс">
                {item.parent_id !== null && byId.has(item.parent_id) ? (
                  <Link
                    to={`/references/equipment-classes/${item.parent_id}`}
                    className="text-link"
                  >
                    {byId.get(item.parent_id)?.name}
                  </Link>
                ) : (
                  <MissingValue label="корневой класс" />
                )}
              </td>
              <td data-label="Изделий в каталоге">
                {item.product_count > 0 ? (
                  pluralize(item.product_count, PRODUCT_FORMS)
                ) : (
                  <MissingValue label="нет опубликованных изделий" />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SourcesTable({ items }: { items: SourceSummary[] }) {
  return (
    <div className="table-wrap">
      <table className="data-table responsive-table ref-table">
        <caption className="visually-hidden">Источники сведений</caption>
        <thead>
          <tr>
            <th scope="col">Тип</th>
            <th scope="col">Название</th>
            <th scope="col">Автор / организация</th>
            <th scope="col">Год</th>
          </tr>
        </thead>
        <tbody>
          {items.map((source) => (
            <tr key={source.id}>
              <td data-label="Тип">
                <span className="tag">{source.source_type_name}</span>
              </td>
              <th scope="row" data-label="Название">
                <Link to={`/references/sources/${source.id}`} className="ref-title">
                  {source.title}
                </Link>
                {source.publisher ? (
                  <span className="row-sub">{source.publisher}</span>
                ) : null}
              </th>
              <td data-label="Автор / организация">{source.authors ?? <MissingValue />}</td>
              <td data-label="Год">
                {source.year !== null ? formatYear(source.year) : <MissingValue />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReferencesList({ type }: { type: ReferenceTabType }) {
  const tab = referenceTab(type);
  const [searchParams, setSearchParams] = useSearchParams();
  const q = (searchParams.get('q') ?? '').trim();
  const pageRaw = searchParams.get('page');
  const page = pageRaw && /^\d+$/.test(pageRaw) && Number(pageRaw) >= 1 ? Number(pageRaw) : 1;
  const pageSize = type === 'equipment-classes' ? 100 : 10;
  const [search, setSearch] = useState(q);
  useDocumentTitle(`Справочники · ${tab.label}`);

  useEffect(() => setSearch(q), [q]);

  const response = useApi(
    (signal) => getReferences(type, { q: q || undefined, page, page_size: pageSize }, signal),
    [type, q, page, pageSize],
  );
  const data = response.data;

  useEffect(() => {
    if (!data) return;
    const pagination = data.pagination;
    if (pagination.total > 0 && pagination.page > pagination.pages && type !== 'equipment-classes') {
      const next = new URLSearchParams(searchParams);
      next.set('page', String(pagination.pages));
      setSearchParams(next, { replace: true });
    }
  }, [data, searchParams, setSearchParams, type]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = new URLSearchParams();
    if (search.trim()) next.set('q', search.trim());
    setSearchParams(next);
  };

  const clearSearch = () => {
    setSearch('');
    setSearchParams(new URLSearchParams());
  };

  const changePage = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    if (nextPage > 1) next.set('page', String(nextPage));
    else next.delete('page');
    setSearchParams(next);
  };

  const total = data?.pagination.total ?? 0;
  const currentPage = data?.pagination.page ?? page;
  const countText = data
    ? total === 0
      ? 'Ничего не найдено'
      : `Показано ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, total)} из ${total}`
    : '';

  const items = data?.items ?? [];

  return (
    <div className="page references-page">
      <div className="container">
        <Breadcrumbs
          items={[
            { label: 'Каталог', to: '/catalog' },
            { label: 'Справочники' },
            { label: tab.label },
          ]}
        />
        <header className="references-hero">
          <div className="references-hero__copy">
            <h1 className="page-title">Справочники</h1>
            <p className="page-lead">
              Единая структура справочных записей: организации, персоналии, типы техники и источники.
              От каждой записи можно перейти к связанным изделиям и обратно.
            </p>
          </div>
        </header>

        <nav className="ref-tabs" aria-label="Виды справочников">
          <ul>
            {REFERENCE_TABS.map((item) => (
              <li key={item.type}>
                <NavLink
                  to={`/references/${item.type}`}
                  className={({ isActive }) => `ref-tabs__link${isActive ? ' is-active' : ''}`}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <form className="ref-toolbar card" role="search" onSubmit={submit}>
          <div className="field ref-toolbar__field">
            <label className="field__label" htmlFor="reference-search">
              Поиск в разделе «{tab.label}»
            </label>
            <div className="filter-search">
              <Search size={16} aria-hidden="true" className="filter-search__icon" />
              <input
                id="reference-search"
                className="input filter-search__input"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={tab.searchPlaceholder}
                autoComplete="off"
              />
            </div>
          </div>
          <div className="ref-toolbar__actions">
            <button type="submit" className="btn btn--primary">
              <Search size={16} aria-hidden="true" />
              Найти
            </button>
            {q ? (
              <button type="button" className="btn btn--secondary" onClick={clearSearch}>
                Сбросить поиск
              </button>
            ) : null}
          </div>
        </form>

        <div className="references-results" aria-busy={response.loading}>
          <div className="timeline-toolbar">
            <p className="catalog-count" aria-live="polite">
              {response.loading && !data
                ? 'Загрузка записей…'
                : response.error
                  ? 'Справочник недоступен'
                  : countText || '—'}
            </p>
            {response.loading && data ? (
              <p className="catalog-updating" role="status">
                Обновление списка…
              </p>
            ) : null}
          </div>

          {response.loading && !data ? <LoadingState label="Загрузка справочника…" rows={5} /> : null}
          {response.error ? (
            <ErrorState
              title="Не удалось загрузить справочник"
              message={response.error}
              onRetry={response.reload}
            />
          ) : null}

          {!response.error && data && total === 0 ? (
            <EmptyState
              title={q ? 'По запросу ничего не найдено' : 'В разделе пока нет записей'}
              description={
                q
                  ? `В разделе «${tab.label}» нет записей, соответствующих запросу «${q}». Измените запрос или сбросьте поиск.`
                  : 'Записи появятся после наполнения справочника редактором или администратором.'
              }
              action={
                q ? (
                  <button type="button" className="btn btn--primary" onClick={clearSearch}>
                    Сбросить поиск
                  </button>
                ) : undefined
              }
            />
          ) : null}

          {!response.error && data && total > 0 ? (
            <>
              {type === 'organizations' ? (
                <OrganizationsTable items={items as OrganizationSummary[]} />
              ) : null}
              {type === 'persons' ? <PersonsTable items={items as PersonSummary[]} /> : null}
              {type === 'equipment-classes' ? (
                <EquipmentClassesTable items={items as EquipmentClassSummary[]} />
              ) : null}
              {type === 'sources' ? <SourcesTable items={items as SourceSummary[]} /> : null}
              {type !== 'equipment-classes' ? (
                <Pagination
                  page={data.pagination.page}
                  pages={data.pagination.pages}
                  onPageChange={changePage}
                />
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function ReferencesPage() {
  const { type } = useParams<{ type: string }>();
  if (!isReferenceTabType(type)) {
    return (
      <NotFoundPage
        title="Справочник не найден"
        description="В адресе указан неизвестный раздел справочников. Доступны организации, персоналии, типы техники и источники."
      />
    );
  }


  return <ReferencesList key={type} type={type} />;
}
