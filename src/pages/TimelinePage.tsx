import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { getEvents, getProducts, getReferences } from '@/api/endpoints';
import type { EventItem, SortOrder } from '@/api/types';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { safeExternalUrl } from '@/api/http';
import { formatDate, quoteName } from '@/lib/format';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { ProductRefLink } from '@/components/ui/ProductRefLink';
import { EmptyState, ErrorState, InlineNotice, LoadingState } from '@/components/ui/StateViews';
import { Pagination } from '@/components/ui/Pagination';

interface TimelineFilters {
  dateFrom: string;
  dateTo: string;
  eventType: string;
  productId: string;
  order: SortOrder;
  page: number;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function readTimelineParams(params: URLSearchParams): TimelineFilters {
  const date = (value: string | null): string =>
    value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  const productRaw = params.get('product_id');
  const pageRaw = params.get('page');
  return {
    dateFrom: date(params.get('date_from')),
    dateTo: date(params.get('date_to')),
    eventType: params.get('event_type') ?? '',
    productId: productRaw && /^\d+$/.test(productRaw) ? productRaw : '',
    order: params.get('order') === 'desc' ? 'desc' : 'asc',
    page: pageRaw && /^\d+$/.test(pageRaw) && Number(pageRaw) >= 1 ? Number(pageRaw) : 1,
  };
}

function writeTimelineParams(filters: TimelineFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.dateFrom) params.set('date_from', filters.dateFrom);
  if (filters.dateTo) params.set('date_to', filters.dateTo);
  if (filters.eventType) params.set('event_type', filters.eventType);
  if (filters.productId) params.set('product_id', filters.productId);
  if (filters.order === 'desc') params.set('order', 'desc');
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

function groupByYear(events: EventItem[]): Array<{ year: string; events: EventItem[] }> {
  const groups = new Map<string, EventItem[]>();
  for (const event of events) {
    const year = event.event_date.slice(0, 4);
    const list = groups.get(year);
    if (list) list.push(event);
    else groups.set(year, [event]);
  }
  return [...groups.entries()].map(([year, list]) => ({ year, events: list }));
}

export function TimelinePage() {
  useDocumentTitle('Хронология');
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => readTimelineParams(searchParams), [searchParams]);
  const events = useApi(
    (signal) =>
      getEvents(
        {
          date_from: filters.dateFrom || undefined,
          date_to: filters.dateTo || undefined,
          event_type: filters.eventType || undefined,
          product_id: filters.productId ? Number(filters.productId) : undefined,
          order: filters.order,
          page: filters.page,
          page_size: 20,
        },
        signal,
      ),
    [filters.dateFrom, filters.dateTo, filters.eventType, filters.productId, filters.order, filters.page],
  );
  const eventTypes = useApi((signal) => getReferences('event-types', { page_size: 100 }, signal), []);
  const productOptions = useApi(
    (signal) => getProducts({ page_size: 100, sort: 'name', order: 'asc' }, signal),
    [],
  );

  const [dateFrom, setDateFrom] = useState(filters.dateFrom);
  const [dateTo, setDateTo] = useState(filters.dateTo);
  const [eventType, setEventType] = useState(filters.eventType);
  const [productId, setProductId] = useState(filters.productId);
  const [order, setOrder] = useState<SortOrder>(filters.order);
  const [dateError, setDateError] = useState('');

  useEffect(() => {
    setDateFrom(filters.dateFrom);
    setDateTo(filters.dateTo);
    setEventType(filters.eventType);
    setProductId(filters.productId);
    setOrder(filters.order);
    setDateError('');
  }, [filters.dateFrom, filters.dateTo, filters.eventType, filters.productId, filters.order]);

  useEffect(() => {
    const data = events.data;
    if (!data) return;
    const { total, pages, page } = data.pagination;
    if (total > 0 && page > pages) {
      setSearchParams(writeTimelineParams({ ...filters, page: pages }), { replace: true });
    }
  }, [events.data, filters, setSearchParams]);

  const data = events.data;
  const total = data?.pagination.total ?? 0;
  const currentPage = data?.pagination.page ?? filters.page;
  const from = total === 0 ? 0 : (currentPage - 1) * 20 + 1;
  const to = Math.min(currentPage * 20, total);
  const countText = data
    ? total === 0
      ? 'Событий не найдено'
      : `Показано ${from}–${to} из ${total}`
    : '';
  const groups = useMemo(() => groupByYear(data?.items ?? []), [data]);
  const hasFilters = Boolean(
    filters.dateFrom || filters.dateTo || filters.eventType || filters.productId || filters.order === 'desc',
  );
  const activeDateError = dateError;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (dateFrom && !isValidIsoDate(dateFrom)) {
      setDateError('Укажите дату начала периода в формате ГГГГ-ММ-ДД, например 1961-04-12.');
      return;
    }
    if (dateTo && !isValidIsoDate(dateTo)) {
      setDateError('Укажите дату окончания периода в формате ГГГГ-ММ-ДД, например 1986-02-20.');
      return;
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setDateError('Дата начала периода не может быть позже даты окончания.');
      return;
    }
    setDateError('');
    setSearchParams(
      writeTimelineParams({ dateFrom, dateTo, eventType, productId, order, page: 1 }),
    );
  };

  const reset = () => {
    setDateError('');
    setSearchParams(new URLSearchParams());
  };

  const productList = productOptions.data?.items ?? [];
  const selectedProductMissing =
    productId !== '' && !productList.some((product) => String(product.id) === productId);
  const eventTypeMissing =
    eventType !== '' &&
    eventTypes.data !== null &&
    !eventTypes.data.items.some((type) => type.code === eventType);

  return (
    <div className="page timeline-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Хронология' }]} />
        <header className="timeline-hero">
          <div className="timeline-hero__copy">
            <p className="eyebrow">Хронология</p>
            <h1 className="page-title">Хронология событий</h1>
            <p className="page-lead">
              Ключевые события истории отечественной ракетно-космической техники: первые пуски,
              начало разработки, орбитальные достижения, аварии и завершение эксплуатации.
            </p>
          </div>
        </header>

        <form className="filters-bar card" onSubmit={submit} aria-label="Фильтры хронологии">
          <div className="filters-bar__grid">
            <div className="field">
              <label className="field__label" htmlFor="timeline-date-from">
                Период с
              </label>
              <input
                id="timeline-date-from"
                className="input mono"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                placeholder="ГГГГ-ММ-ДД"
                maxLength={10}
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                aria-invalid={activeDateError ? true : undefined}
                aria-describedby={activeDateError ? 'timeline-date-error' : undefined}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="timeline-date-to">
                Период по
              </label>
              <input
                id="timeline-date-to"
                className="input mono"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                placeholder="ГГГГ-ММ-ДД"
                maxLength={10}
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                aria-invalid={activeDateError ? true : undefined}
                aria-describedby={activeDateError ? 'timeline-date-error' : undefined}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="timeline-type">
                Тип события
              </label>
              <select
                id="timeline-type"
                className="select"
                value={eventType}
                onChange={(event) => setEventType(event.target.value)}
              >
                <option value="">Все типы событий</option>
                {eventTypes.data?.items.map((type) => (
                  <option key={type.code} value={type.code}>
                    {type.name}
                  </option>
                ))}
                {eventTypeMissing ? <option value={eventType}>Тип {eventType}</option> : null}
              </select>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="timeline-product">
                Изделие
              </label>
              <select
                id="timeline-product"
                className="select"
                value={productId}
                onChange={(event) => setProductId(event.target.value)}
              >
                <option value="">Все изделия</option>
                {productList.map((product) => (
                  <option key={product.id} value={String(product.id)}>
                    {product.name}
                  </option>
                ))}
                {selectedProductMissing ? (
                  <option value={productId}>Изделие №{productId}</option>
                ) : null}
              </select>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="timeline-order">
                Порядок
              </label>
              <select
                id="timeline-order"
                className="select"
                value={order}
                onChange={(event) => setOrder(event.target.value as SortOrder)}
              >
                <option value="asc">Сначала ранние</option>
                <option value="desc">Сначала поздние</option>
              </select>
            </div>
            <div className="filters-bar__actions">
              <button type="submit" className="btn btn--primary">
                Применить
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={reset}
                disabled={!hasFilters}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Сбросить
              </button>
            </div>
          </div>
          {activeDateError ? (
            <p className="field__error" id="timeline-date-error" role="alert">
              {activeDateError}
            </p>
          ) : null}
          {eventTypes.error || productOptions.error ? (
            <InlineNotice tone="warning" title="Не удалось загрузить варианты отбора">
              <p>
                {eventTypes.error ? `Типы событий: ${eventTypes.error} ` : ''}
                {productOptions.error ? `Изделия: ${productOptions.error}` : ''}
              </p>
              <div className="button-row">
                {eventTypes.error ? (
                  <button type="button" className="btn btn--sm btn--secondary" onClick={eventTypes.reload}>
                    Повторить загрузку типов
                  </button>
                ) : null}
                {productOptions.error ? (
                  <button type="button" className="btn btn--sm btn--secondary" onClick={productOptions.reload}>
                    Повторить загрузку изделий
                  </button>
                ) : null}
              </div>
            </InlineNotice>
          ) : null}
          {productOptions.data && productOptions.data.pagination.total > productOptions.data.items.length ? (
            <p className="field__hint">
              В списке показаны первые {productOptions.data.items.length} изделий из{' '}
              {productOptions.data.pagination.total}. Уточните отбор по периоду или типу события.
            </p>
          ) : null}
        </form>

        <div className="timeline-toolbar">
          <p className="catalog-count" aria-live="polite">
            {events.loading && !data
              ? 'Загрузка событий…'
              : events.error
                ? 'События недоступны'
                : countText || '—'}
          </p>
          {events.loading && data ? (
            <p className="catalog-updating" role="status">
              Обновление списка…
            </p>
          ) : null}
        </div>

        {events.loading && !data ? <LoadingState label="Загрузка хронологии…" rows={5} /> : null}
        {events.error ? (
          <ErrorState
            title="Не удалось загрузить хронологию"
            message={events.error}
            onRetry={events.reload}
          />
        ) : null}
        {!events.error && data && total === 0 ? (
          <EmptyState
            title={hasFilters ? 'По выбранным условиям событий не найдено' : 'В хронологии пока нет событий'}
            description={
              hasFilters
                ? 'Измените период, тип события или изделие — возможно, для такого сочетания условий событий нет.'
                : 'События появятся в хронологии после публикации связанных карточек и внесения записей редактором.'
            }
            action={
              hasFilters ? (
                <button type="button" className="btn btn--primary" onClick={reset}>
                  Сбросить фильтры
                </button>
              ) : (
                <Link to="/catalog" className="btn btn--secondary">
                  Перейти в каталог
                </Link>
              )
            }
          />
        ) : null}
        {!events.error && data && data.items.length > 0 ? (
          <>
            <div className="timeline">
              {groups.map((group) => (
                <section
                  className="timeline-year"
                  key={group.year}
                  aria-labelledby={`timeline-year-${group.year}`}
                >
                  <h2 className="timeline-year__title" id={`timeline-year-${group.year}`}>
                    {group.year}
                  </h2>
                  <ol className="timeline-list">
                    {group.events.map((event) => {
                      const sourceExternal = safeExternalUrl(event.source?.url);
                      return (
                        <li className="timeline-item" key={event.id}>
                          <span className="timeline-item__dot" aria-hidden="true" />
                          <article className="timeline-card" aria-labelledby={`event-${event.id}-title`}>
                            <div className="timeline-card__media">
                              <MediaFigure
                                image={event.image}
                                variant="thumb"
                                placeholderLabel="Нет фото события"
                              />
                            </div>
                            <div className="timeline-card__body">
                              <div className="timeline-card__head">
                                <time className="mono timeline-card__date" dateTime={event.event_date}>
                                  {formatDate(event.event_date)}
                                </time>
                                <span className="tag">{event.event_type.name}</span>
                              </div>
                              <h3 className="timeline-card__title" id={`event-${event.id}-title`}>
                                {event.title}
                              </h3>
                              {event.description ? (
                                <p className="timeline-card__desc">{event.description}</p>
                              ) : null}
                              <dl className="timeline-card__meta">
                                {event.product ? (
                                  <div>
                                    <dt>Изделие</dt>
                                    <dd>
                                      <ProductRefLink product={event.product} />
                                    </dd>
                                  </div>
                                ) : null}
                                {event.site_name ? (
                                  <div>
                                    <dt>Космодром</dt>
                                    <dd>{event.site_name}</dd>
                                  </div>
                                ) : null}
                                {event.source ? (
                                  <div className="timeline-card__meta-item timeline-card__meta-item--source">
                                    <dt>Источник</dt>
                                    <dd>
                                      <Link
                                        to={`/references/sources/${event.source.id}`}
                                        className="text-link"
                                      >
                                        {event.source.title}
                                      </Link>
                                      {sourceExternal ? (
                                        <a
                                          href={sourceExternal}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="icon-button icon-button--sm timeline-source-link"
                                          aria-label={`Открыть источник ${quoteName(event.source.title)} во внешнем ресурсе (новая вкладка)`}
                                        >
                                          <ExternalLink size={14} aria-hidden="true" />
                                        </a>
                                      ) : null}
                                    </dd>
                                  </div>
                                ) : null}
                              </dl>
                            </div>
                          </article>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
            <Pagination
              page={data.pagination.page}
              pages={data.pagination.pages}
              onPageChange={(page) =>
                setSearchParams(writeTimelineParams({ ...filters, page }))
              }
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
