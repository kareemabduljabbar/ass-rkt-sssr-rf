import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, GitCompareArrows, Plus, X } from 'lucide-react';
import { getCompare, getProduct } from '@/api/endpoints';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  buildCompareCsv,
  buildCompareRows,
  summarizeCompare,
  type CompareSummaryData,
  type ExtremeValue,
} from '@/lib/compare';
import { downloadTextFile } from '@/lib/download';
import { formatWithUnit, formatYear, MISSING, quoteName } from '@/lib/format';
import { MAX_COMPARE, useCompare } from '@/state/CompareContext';
import { useToast } from '@/state/ToastContext';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { ProductPickerDialog } from '@/components/catalog/ProductPickerDialog';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { EmptyState, ErrorState, InlineNotice, LoadingState, MissingValue } from '@/components/ui/StateViews';

function SummaryCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="summary-card">
      <p className="summary-card__label">{label}</p>
      <p className="summary-card__value">{value}</p>
      <p className="summary-card__detail">{detail}</p>
    </div>
  );
}

function extremeDetail(extreme: ExtremeValue | null, total: number): string {
  if (!extreme) return 'Среди выбранных изделий нет данных для расчёта';
  if (extreme.names.length === total) return 'У всех выбранных изделий';
  return `У изделий: ${extreme.names.join(', ')}`;
}

function propellantDetail(summary: CompareSummaryData): string {
  if (summary.commonPropellants.state === 'no_data') {
    return 'Не у всех выбранных изделий указаны компоненты топлива';
  }
  if (summary.commonPropellants.state === 'differs') {
    return 'Общих компонентов топлива не найдено';
  }
  return 'Общие для всех выбранных изделий';
}

function parseIdsParam(raw: string | null): {
  ids: number[];
  invalid: boolean;
  tooMany: boolean;
} {
  if (raw === null) return { ids: [], invalid: false, tooMany: false };
  const tokens = raw
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean);
  const invalid = tokens.some((token) => !/^\d+$/.test(token));
  const seen = new Set<number>();
  const ids: number[] = [];
  for (const token of tokens) {
    if (!/^\d+$/.test(token)) continue;
    const id = Number(token);
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return { ids, invalid, tooMany: ids.length > MAX_COMPARE };
}

export function ComparePage() {
  useDocumentTitle('Сравнение');
  const [searchParams, setSearchParams] = useSearchParams();
  const rawIds = searchParams.get('ids');
  const { ids, invalid, tooMany } = useMemo(() => parseIdsParam(rawIds), [rawIds]);
  const idsKey = ids.join(',');
  const { items: contextItems, add, remove, clear, replace } = useCompare();
  const { notify } = useToast();
  const [pickerOpen, setPickerOpen] = useState(false);

  const compare = useApi(
    (signal) =>
      !invalid && !tooMany && ids.length >= 2 && ids.length <= MAX_COMPARE
        ? getCompare(ids, signal)
        : Promise.resolve(null),
    [idsKey, invalid, tooMany],
  );
  const single = useApi(
    (signal) =>
      !invalid && !tooMany && ids.length === 1 ? getProduct(ids[0], signal) : Promise.resolve(null),
    [idsKey, invalid, tooMany],
  );


  useEffect(() => {
    if (rawIds === null) return;
    replace(ids.map((id) => ({ id })));
  }, [rawIds, idsKey, ids, replace]);


  useEffect(() => {
    if (rawIds === null && contextItems.length > 0) {
      setSearchParams({ ids: contextItems.map((item) => item.id).join(',') }, { replace: true });
    }
  }, [rawIds, contextItems, setSearchParams]);

  useEffect(() => {
    if (compare.data) replace(compare.data.items.map((item) => ({ id: item.id, name: item.name })));
  }, [compare.data, replace]);

  useEffect(() => {
    if (single.data) replace([{ id: single.data.id, name: single.data.name }]);
  }, [single.data, replace]);

  const nameById = useMemo(() => {
    const names = new Map<number, string>();
    for (const item of contextItems) names.set(item.id, item.name);
    for (const item of compare.data?.items ?? []) names.set(item.id, item.name);
    if (single.data) names.set(single.data.id, single.data.name);
    return names;
  }, [contextItems, compare.data, single.data]);

  const selected = ids.map((id) => ({ id, name: nameById.get(id) ?? `Изделие №${id}` }));
  const compareItems = useMemo(() => compare.data?.items ?? [], [compare.data]);
  const limitReached = ids.length >= MAX_COMPARE;
  const rows = useMemo(() => buildCompareRows(compareItems), [compareItems]);
  const summary = useMemo(() => summarizeCompare(compareItems), [compareItems]);

  const updateIds = (nextIds: number[]) => {
    if (nextIds.length === 0) setSearchParams({}, { replace: true });
    else setSearchParams({ ids: nextIds.join(',') }, { replace: true });
  };

  const removeItem = (id: number) => {
    remove(id);
    updateIds(ids.filter((value) => value !== id));
  };

  const clearAll = () => {
    clear();
    setPickerOpen(false);
    setSearchParams({}, { replace: true });
  };

  const handlePick = (product: { id: number; name: string }) => {
    if (ids.length >= MAX_COMPARE) {
      notify('info', `В сравнении уже ${MAX_COMPARE} изделий. Снимите отметку с одного из них.`);
      return;
    }
    if (ids.includes(product.id)) {
      setPickerOpen(false);
      return;
    }
    add({ id: product.id, name: product.name });
    updateIds([...ids, product.id]);
    setPickerOpen(false);
    notify('success', `Изделие ${quoteName(product.name)} добавлено к сравнению.`);
  };

  const handleExport = () => {
    if (compareItems.length < 2) return;
    downloadTextFile('sravnenie-izdeliy.csv', buildCompareCsv(compareItems));
    notify('success', 'Файл сравнения сформирован. Формат CSV, UTF-8, разделитель «;».');
  };

  const keepFirstFive = () => {
    updateIds(ids.slice(0, MAX_COMPARE));
  };

  const showEmptySelection = !tooMany && !invalid && ids.length < 2;
  const addDisabled = tooMany || invalid || limitReached;

  return (
    <div className="page compare-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Сравнение' }]} />

        <header className="page-head">
          <div className="page-head__main">
            <p className="eyebrow">Сравнение</p>
            <h1 className="page-title">Сравнение изделий</h1>
            <p className="page-lead">
              Сопоставьте от двух до пяти изделий по характеристикам. Различающиеся значения
              выделяются фоном и знаком «≠», совпадающие остаются без выделения.
            </p>
          </div>
          <div className="page-head__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setPickerOpen(true)}
              disabled={addDisabled}
              aria-describedby={limitReached ? 'compare-add-limit' : undefined}
            >
              <Plus size={17} aria-hidden="true" />
              Добавить объект
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleExport}
              disabled={compareItems.length < 2}
            >
              <Download size={17} aria-hidden="true" />
              Экспорт
            </button>
            {selected.length > 0 ? (
              <button type="button" className="btn btn--quiet" onClick={clearAll}>
                Очистить
              </button>
            ) : null}
          </div>
        </header>

        {limitReached && !tooMany ? (
          <p className="compare-limit-note" id="compare-add-limit" role="status">
            Достигнут предел: в сравнении может быть не более {MAX_COMPARE} изделий. Снимите отметку с
            одного из них, чтобы добавить другое.
          </p>
        ) : null}

        {selected.length > 0 ? (
          <section className="compare-selection" aria-label="Выбранные изделия">
            <div className="compare-selection__head">
              <p className="eyebrow">
                Выбрано: {selected.length} из {MAX_COMPARE}
              </p>
              {selected.length < 2 ? (
                <p className="compare-selection__hint">
                  Для сравнения нужно минимум два изделия. Добавьте ещё одно.
                </p>
              ) : null}
            </div>
            <ul className="compare-tray__list">
              {selected.map((item) => (
                <li key={item.id} className="compare-chip">
                  <Link to={`/catalog/${item.id}`} className="compare-chip__link">
                    {item.name}
                  </Link>
                  <button
                    type="button"
                    className="icon-button icon-button--sm"
                    aria-label={`Убрать ${quoteName(item.name)} из сравнения`}
                    onClick={() => removeItem(item.id)}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {invalid ? (
          <ErrorState
            title="Некорректный адрес сравнения"
            message="В параметре ids должны быть перечислены числовые идентификаторы изделий через запятую, например: ?ids=1,3,10."
            action={
              <button type="button" className="btn btn--primary" onClick={clearAll}>
                Открыть пустое сравнение
              </button>
            }
          />
        ) : null}

        {tooMany ? (
          <EmptyState
            title="Слишком много изделий для сравнения"
            description={`Одновременно можно сравнивать не более ${MAX_COMPARE} изделий. Оставьте первые ${MAX_COMPARE} или измените набор вручную.`}
            action={
              <div className="button-row">
                <button type="button" className="btn btn--primary" onClick={keepFirstFive}>
                  Оставить первые {MAX_COMPARE}
                </button>
                <Link to="/catalog" className="btn btn--secondary">
                  Перейти в каталог
                </Link>
              </div>
            }
          />
        ) : null}

        {showEmptySelection ? (
          <>
            {ids.length === 0 ? (
              <EmptyState
                title="Сравнение не сформировано"
                description="Отметьте от двух до пяти изделий в каталоге или добавьте их здесь. Набор сохраняется в адресе страницы и в памяти браузера."
                icon={<GitCompareArrows size={22} />}
                action={
                  <div className="button-row">
                    <button type="button" className="btn btn--primary" onClick={() => setPickerOpen(true)}>
                      <Plus size={17} aria-hidden="true" />
                      Добавить объект
                    </button>
                    <Link to="/catalog" className="btn btn--secondary">
                      Перейти в каталог
                    </Link>
                  </div>
                }
              />
            ) : (
              <div className="compare-single">
                <p className="compare-single__text">
                  Выбрано одно изделие: <strong>{selected[0]?.name}</strong>. Чтобы построить таблицу
                  сравнения, добавьте ещё хотя бы одно изделие.
                </p>
                {single.loading ? <LoadingState label="Загрузка изделия…" rows={2} /> : null}
                {single.error ? (
                  <ErrorState title="Не удалось загрузить изделие" message={single.error} onRetry={single.reload} />
                ) : null}
                <div className="button-row">
                  <button type="button" className="btn btn--primary" onClick={() => setPickerOpen(true)}>
                    <Plus size={17} aria-hidden="true" />
                    Добавить объект
                  </button>
                  <Link to="/catalog" className="btn btn--secondary">
                    Перейти в каталог
                  </Link>
                </div>
              </div>
            )}
          </>
        ) : null}

        {!invalid && !tooMany && ids.length >= 2 ? (
          <>
            {compare.loading && !compare.data ? (
              <LoadingState label="Построение таблицы сравнения…" rows={5} />
            ) : null}
            {compare.error ? (
              <ErrorState
                title="Не удалось построить сравнение"
                message={compare.error}
                onRetry={compare.reload}
                action={
                  <Link to="/catalog" className="btn btn--secondary">
                    Перейти в каталог
                  </Link>
                }
              />
            ) : null}
            {!compare.error && compare.data ? (
              <>
                {compare.loading ? (
                  <p className="catalog-updating" role="status">
                    Обновление таблицы…
                  </p>
                ) : null}

                <section className="compare-summary" aria-labelledby="compare-summary-title">
                  <div className="section-head">
                    <h2 className="section-head__title" id="compare-summary-title">
                      Автоматические итоги
                    </h2>
                  </div>
                  <div className="summary-grid">
                    <SummaryCard
                      label="Наибольшая стартовая масса"
                      value={summary.maxLaunchMass ? formatWithUnit(summary.maxLaunchMass.value, 'т') : MISSING}
                      detail={extremeDetail(summary.maxLaunchMass, compareItems.length)}
                    />
                    <SummaryCard
                      label="Наименьшая стартовая масса"
                      value={summary.minLaunchMass ? formatWithUnit(summary.minLaunchMass.value, 'т') : MISSING}
                      detail={extremeDetail(summary.minLaunchMass, compareItems.length)}
                    />
                    <SummaryCard
                      label="Наибольшая полезная нагрузка на НОО"
                      value={summary.maxPayloadLeo ? formatWithUnit(summary.maxPayloadLeo.value, 'т') : MISSING}
                      detail={extremeDetail(summary.maxPayloadLeo, compareItems.length)}
                    />
                    <SummaryCard
                      label="Совпадающий тип техники"
                      value={summary.commonClass.text}
                      detail={
                        summary.commonClass.matches
                          ? 'У всех выбранных изделий один тип техники'
                          : 'Типы техники различаются'
                      }
                    />
                    <SummaryCard
                      label="Совпадающие компоненты топлива"
                      value={summary.commonPropellants.text}
                      detail={propellantDetail(summary)}
                    />
                  </div>
                </section>

                <section className="compare-table-section" aria-labelledby="compare-table-title">
                  <div className="section-head">
                    <h2 className="section-head__title" id="compare-table-title">
                      Таблица характеристик
                    </h2>
                  </div>

                  <div className="compare-legend" aria-label="Обозначения в таблице">
                    <span className="compare-legend__item">
                      <span className="compare-diff-mark" aria-hidden="true">
                        ≠
                      </span>
                      Различающееся значение — выделено фоном и знаком «≠»
                    </span>
                    <span className="compare-legend__item">
                      <span className="mono">нет данных</span> — значение не заполнено
                    </span>
                    <span className="compare-legend__item">
                      <span className="mono">—</span> — характеристика не применима к изделию
                    </span>
                  </div>

                  {rows.length === 0 ? (
                    <InlineNotice tone="info" title="Характеристики не заполнены">
                      <p>У выбранных изделий пока нет характеристик для сравнения.</p>
                    </InlineNotice>
                  ) : (
                    <div
                      className="compare-table-wrap"
                      role="region"
                      aria-label="Таблица сравнения характеристик"
                      tabIndex={0}
                    >
                      <table className="compare-table">
                        <caption className="visually-hidden">
                          Сравнение характеристик выбранных изделий
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col" className="compare-corner">
                              Характеристика
                            </th>
                            {compareItems.map((item) => (
                              <th scope="col" key={item.id} className="compare-col-head">
                                <div className="compare-col-head__media">
                                  <MediaFigure
                                    image={item.cover}
                                    variant="thumb"
                                    showCaption={false}
                                    placeholderLabel="Нет фото"
                                  />
                                </div>
                                <div className="compare-col-head__main">
                                  <Link to={`/catalog/${item.id}`} className="compare-col-head__name">
                                    {item.name}
                                  </Link>
                                  <button
                                    type="button"
                                    className="icon-button icon-button--sm"
                                    aria-label={`Убрать ${quoteName(item.name)} из сравнения`}
                                    onClick={() => removeItem(item.id)}
                                  >
                                    <X size={14} aria-hidden="true" />
                                  </button>
                                </div>
                                <span className="compare-col-head__meta">
                                  {item.indices.length > 0 ? (
                                    <span className="mono">{item.indices.join(' · ')}</span>
                                  ) : (
                                    <MissingValue />
                                  )}
                                </span>
                                <span className="compare-col-head__meta">
                                  Первый пуск: {item.first_launch_year !== null ? formatYear(item.first_launch_year) : MISSING}
                                </span>
                                <span className="tag">{item.class_name}</span>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, index) => (
                            <Fragment key={row.key}>
                              {index === 0 || rows[index - 1]?.group !== row.group ? (
                                <tr className="compare-group-row">
                                  <th scope="colgroup" colSpan={compareItems.length + 1}>
                                    {row.group}
                                  </th>
                                </tr>
                              ) : null}
                              <tr>
                                <th scope="row" className="compare-row-label">
                                  {row.label}
                                  {row.unit ? <span className="compare-unit">, {row.unit}</span> : null}
                                </th>
                                {row.cells.map((cell, cellIndex) => {
                                  const item = compareItems[cellIndex];
                                  return (
                                    <td
                                      key={item.id}
                                      className={[
                                        'compare-cell',
                                        row.differs ? 'is-diff' : '',
                                        !cell.applicable ? 'is-na' : '',
                                        cell.missing ? 'is-missing' : '',
                                      ]
                                        .filter(Boolean)
                                        .join(' ')}
                                    >
                                      {row.differs ? (
                                        <span className="compare-diff-mark" aria-hidden="true">
                                          ≠
                                        </span>
                                      ) : null}
                                      <span>{cell.text}</span>
                                      {row.differs ? (
                                        <span className="visually-hidden"> — различается</span>
                                      ) : null}
                                    </td>
                                  );
                                })}
                              </tr>
                            </Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            ) : null}
          </>
        ) : null}
      </div>

      <ProductPickerDialog
        open={pickerOpen}
        title="Добавить объект к сравнению"
        description={`Можно выбрать не более ${MAX_COMPARE} изделий. Уже выбранные объекты отмечены и недоступны для повторного добавления.`}
        onClose={() => setPickerOpen(false)}
        onSelect={handlePick}
        excludeIds={ids}
        excludeLabel="Уже в сравнении"
      />
    </div>
  );
}
