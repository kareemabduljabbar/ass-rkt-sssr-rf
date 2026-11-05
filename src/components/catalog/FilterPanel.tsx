import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { ChevronDown, RotateCcw, Search } from 'lucide-react';
import type { CatalogFacets } from '@/api/types';
import { countActiveCatalogFilters, type CatalogState } from '@/lib/catalog';
import { formatNumber } from '@/lib/format';
import { InlineNotice } from '@/components/ui/StateViews';

interface FilterPanelProps {
  state: CatalogState;
  facets: CatalogFacets | null;
  facetsLoading: boolean;
  facetsError: string | null;
  onRetryFacets: () => void;
  onApply: (patch: Partial<CatalogState>) => void;
  onReset: () => void;
  open: boolean;
  onToggleOpen: () => void;
}

interface ClassOption {
  code: string;
  name: string;
  parent_code: string | null;
  count: number;
}


function flattenClasses(classes: ClassOption[]): Array<ClassOption & { depth: number }> {
  const known = new Set(classes.map((cls) => cls.code));
  const children = new Map<string, ClassOption[]>();
  const roots: ClassOption[] = [];
  for (const cls of classes) {
    if (cls.parent_code && known.has(cls.parent_code)) {
      const list = children.get(cls.parent_code) ?? [];
      list.push(cls);
      children.set(cls.parent_code, list);
    } else {
      roots.push(cls);
    }
  }
  const result: Array<ClassOption & { depth: number }> = [];
  const visited = new Set<string>();
  const visit = (cls: ClassOption, depth: number) => {
    if (visited.has(cls.code)) return;
    visited.add(cls.code);
    result.push({ ...cls, depth });
    for (const child of children.get(cls.code) ?? []) visit(child, depth + 1);
  };
  for (const root of roots) visit(root, 0);
  for (const cls of classes) visit(cls, 0);
  return result;
}

function validateRange(from: string, to: string, integerOnly: boolean, label: string): string {
  for (const [value, name] of [[from, 'Начало'], [to, 'Окончание']] as const) {
    if (!value.trim()) continue;
    const normalized = value.trim().replace(',', '.');
    if (!/^\d+(?:\.\d+)?$/.test(normalized) || (integerOnly && !Number.isInteger(Number(normalized)))) {
      return `${name}: введите ${integerOnly ? 'целое число' : 'число'} не меньше нуля.`;
    }
  }
  if (from.trim() && to.trim() && Number(from.replace(',', '.')) > Number(to.replace(',', '.'))) {
    return `${label}: начало не может быть больше окончания.`;
  }
  return '';
}

export function FilterPanel({
  state,
  facets,
  facetsLoading,
  facetsError,
  onRetryFacets,
  onApply,
  onReset,
  open,
  onToggleOpen,
}: FilterPanelProps) {
  const baseId = useId();
  const activeCount = countActiveCatalogFilters(state);
  const [search, setSearch] = useState(state.q);
  const [periodFrom, setPeriodFrom] = useState(state.periodFrom);
  const [periodTo, setPeriodTo] = useState(state.periodTo);
  const [periodError, setPeriodError] = useState('');
  const [massMin, setMassMin] = useState(state.massMin);
  const [massMax, setMassMax] = useState(state.massMax);
  const [massError, setMassError] = useState('');
  const [additionalOpen, setAdditionalOpen] = useState(
    Boolean(state.country || state.family || state.status),
  );

  useEffect(() => setSearch(state.q), [state.q]);
  useEffect(() => {
    setPeriodFrom(state.periodFrom);
    setPeriodTo(state.periodTo);
    setPeriodError('');
  }, [state.periodFrom, state.periodTo]);
  useEffect(() => {
    setMassMin(state.massMin);
    setMassMax(state.massMax);
    setMassError('');
  }, [state.massMin, state.massMax]);
  useEffect(() => {
    if (state.country || state.family || state.status) setAdditionalOpen(true);
  }, [state.country, state.family, state.status]);

  const classes = useMemo(() => (facets ? flattenClasses(facets.classes) : []), [facets]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onApply({ q: search.trim() });
  };

  const submitPeriod = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const error = validateRange(periodFrom, periodTo, true, 'Период первых пусков');
    setPeriodError(error);
    if (!error) onApply({ periodFrom: periodFrom.trim(), periodTo: periodTo.trim() });
  };

  const submitMass = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const error = validateRange(massMin, massMax, false, 'Стартовая масса');
    setMassError(error);
    if (!error) onApply({ massMin: massMin.trim().replace(',', '.'), massMax: massMax.trim().replace(',', '.') });
  };

  const disabled = !facets;
  const rangeHint =
    facets && facets.ranges.year_min !== null && facets.ranges.year_max !== null
      ? `В каталоге: ${formatNumber(facets.ranges.year_min)}–${formatNumber(facets.ranges.year_max)}`
      : 'Например: с 1957 по 2014';
  const massHint =
    facets && facets.ranges.mass_min !== null && facets.ranges.mass_max !== null
      ? `В каталоге: ${formatNumber(facets.ranges.mass_min)}–${formatNumber(facets.ranges.mass_max)} т`
      : 'Масса указывается в тоннах';

  return (
    <aside className="catalog-sidebar" aria-label="Отбор изделий">
      <button
        type="button"
        className="filter-toggle"
        aria-expanded={open}
        aria-controls="catalog-filters"
        onClick={onToggleOpen}
      >
        <span className="filter-toggle__label">Фильтры</span>
        {activeCount > 0 ? <span className="filter-toggle__count">{activeCount}</span> : null}
        <ChevronDown size={18} aria-hidden="true" className={open ? 'is-open' : undefined} />
      </button>

      <div id="catalog-filters" className={`filter-panel${open ? ' is-open' : ''}`}>
        <div className="filter-panel__head">
          <h2 className="filter-panel__title">Отбор</h2>
          <button
            type="button"
            className="link-button"
            onClick={onReset}
            disabled={activeCount === 0}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Сбросить
          </button>
        </div>
        {activeCount > 0 ? (
          <p className="filter-panel__active">Активных условий: {activeCount}</p>
        ) : null}

        {facetsError ? (
          <InlineNotice
            tone="warning"
            title="Не удалось загрузить варианты отбора"
            action={
              <button type="button" className="btn btn--sm btn--secondary" onClick={onRetryFacets}>
                Повторить
              </button>
            }
          >
            <p>{facetsError}</p>
          </InlineNotice>
        ) : null}
        {facetsLoading && !facets ? (
          <p className="filter-panel__loading" role="status">
            Загрузка справочников отбора…
          </p>
        ) : null}

        <form className="filter-group" onSubmit={submitSearch} role="search" aria-label="Поиск по каталогу">
          <label className="field__label" htmlFor={`${baseId}-search`}>
            Поиск
          </label>
          <div className="filter-search">
            <Search size={16} aria-hidden="true" className="filter-search__icon" />
            <input
              id={`${baseId}-search`}
              className="input filter-search__input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Наименование, индекс, синоним"
              autoComplete="off"
            />
          </div>
          <p className="field__hint">
            Частичное совпадение, без учёта регистра: наименование, индексы разработчика и заказчика,
            синонимы, английские названия.
          </p>
          <button type="submit" className="btn btn--secondary btn--sm filter-group__submit">
            Найти
          </button>
        </form>

        <fieldset className="filter-group" disabled={disabled}>
          <legend className="filter-group__legend">Класс техники</legend>
          <div className="choice-list">
            <label className="choice">
              <input
                type="radio"
                name="catalog-class"
                checked={state.classCode === ''}
                onChange={() => onApply({ classCode: '' })}
              />
              <span className="choice__text">Все классы</span>
            </label>
            {classes.map((cls) => (
              <label
                key={cls.code}
                className={`choice${cls.depth > 0 ? ' choice--child' : ''}`}
              >
                <input
                  type="radio"
                  name="catalog-class"
                  checked={state.classCode === cls.code}
                  onChange={() => onApply({ classCode: cls.code })}
                />
                <span className="choice__text">{cls.name}</span>
                <span className="choice__count" aria-label={`изделий: ${cls.count}`}>
                  {cls.count}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="filter-group">
          <label className="field__label" htmlFor={`${baseId}-purpose`}>
            Назначение
          </label>
          <select
            id={`${baseId}-purpose`}
            className="select"
            value={state.purpose}
            disabled={disabled}
            onChange={(event) => onApply({ purpose: event.target.value })}
          >
            <option value="">Все назначения</option>
            {facets?.purposes.map((item) => (
              <option key={item.value} value={item.value}>
                {item.value} ({item.count})
              </option>
            ))}
          </select>
        </div>

        <form className="filter-group" onSubmit={submitPeriod}>
          <fieldset disabled={disabled}>
            <legend className="filter-group__legend">Период первых пусков</legend>
            <div className="range-grid">
              <div className="field">
                <label className="field__label" htmlFor={`${baseId}-period-from`}>
                  С года
                </label>
                <input
                  id={`${baseId}-period-from`}
                  className="input"
                  type="number"
                  inputMode="numeric"
                  value={periodFrom}
                  onChange={(event) => setPeriodFrom(event.target.value)}
                  placeholder={facets?.ranges.year_min ? String(facets.ranges.year_min) : '1957'}
                  aria-invalid={periodError ? true : undefined}
                  aria-describedby={periodError ? `${baseId}-period-error` : `${baseId}-period-hint`}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor={`${baseId}-period-to`}>
                  По год
                </label>
                <input
                  id={`${baseId}-period-to`}
                  className="input"
                  type="number"
                  inputMode="numeric"
                  value={periodTo}
                  onChange={(event) => setPeriodTo(event.target.value)}
                  placeholder={facets?.ranges.year_max ? String(facets.ranges.year_max) : '2014'}
                  aria-invalid={periodError ? true : undefined}
                  aria-describedby={periodError ? `${baseId}-period-error` : `${baseId}-period-hint`}
                />
              </div>
            </div>
          </fieldset>
          {periodError ? (
            <p className="field__error" id={`${baseId}-period-error`} role="alert">
              {periodError}
            </p>
          ) : (
            <p className="field__hint" id={`${baseId}-period-hint`}>
              {rangeHint}
            </p>
          )}
          <button type="submit" className="btn btn--secondary btn--sm filter-group__submit" disabled={disabled}>
            Применить период
          </button>
        </form>

        <div className="filter-group">
          <label className="field__label" htmlFor={`${baseId}-developer`}>
            Разработчик
          </label>
          <select
            id={`${baseId}-developer`}
            className="select"
            value={state.developer}
            disabled={disabled}
            onChange={(event) => onApply({ developer: event.target.value })}
          >
            <option value="">Все разработчики</option>
            {facets?.developers.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.short_name} ({item.count})
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label className="field__label" htmlFor={`${baseId}-propellant`}>
            Тип топлива
          </label>
          <select
            id={`${baseId}-propellant`}
            className="select"
            value={state.propellant}
            disabled={disabled}
            onChange={(event) => onApply({ propellant: event.target.value })}
          >
            <option value="">Любое топливо</option>
            {facets?.propellants.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.name} ({item.count})
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label className="field__label" htmlFor={`${baseId}-stages`}>
            Число ступеней
          </label>
          <select
            id={`${baseId}-stages`}
            className="select"
            value={state.stages}
            disabled={disabled}
            onChange={(event) => onApply({ stages: event.target.value })}
          >
            <option value="">Любое число ступеней</option>
            {facets?.stages.map((item) => (
              <option key={item.value} value={String(item.value)}>
                {item.value} ({item.count})
              </option>
            ))}
          </select>
        </div>

        <form className="filter-group" onSubmit={submitMass}>
          <fieldset disabled={disabled}>
            <legend className="filter-group__legend">Стартовая масса, т</legend>
            <div className="range-grid">
              <div className="field">
                <label className="field__label" htmlFor={`${baseId}-mass-min`}>
                  От
                </label>
                <input
                  id={`${baseId}-mass-min`}
                  className="input"
                  type="number"
                  inputMode="decimal"
                  value={massMin}
                  onChange={(event) => setMassMin(event.target.value)}
                  placeholder={facets?.ranges.mass_min ? String(facets.ranges.mass_min) : '0'}
                  aria-invalid={massError ? true : undefined}
                  aria-describedby={massError ? `${baseId}-mass-error` : `${baseId}-mass-hint`}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor={`${baseId}-mass-max`}>
                  До
                </label>
                <input
                  id={`${baseId}-mass-max`}
                  className="input"
                  type="number"
                  inputMode="decimal"
                  value={massMax}
                  onChange={(event) => setMassMax(event.target.value)}
                  placeholder={facets?.ranges.mass_max ? String(facets.ranges.mass_max) : '3000'}
                  aria-invalid={massError ? true : undefined}
                  aria-describedby={massError ? `${baseId}-mass-error` : `${baseId}-mass-hint`}
                />
              </div>
            </div>
          </fieldset>
          {massError ? (
            <p className="field__error" id={`${baseId}-mass-error`} role="alert">
              {massError}
            </p>
          ) : (
            <p className="field__hint" id={`${baseId}-mass-hint`}>
              {massHint}
            </p>
          )}
          <button type="submit" className="btn btn--secondary btn--sm filter-group__submit" disabled={disabled}>
            Применить массу
          </button>
        </form>

        <details
          className="filter-group filter-group--details"
          open={additionalOpen}
          onToggle={(event) => setAdditionalOpen(event.currentTarget.open)}
        >
          <summary className="filter-group__summary">Дополнительные условия</summary>
          <div className="filter-group__details-body">
            <div className="filter-group">
              <label className="field__label" htmlFor={`${baseId}-country`}>
                Страна
              </label>
              <select
                id={`${baseId}-country`}
                className="select"
                value={state.country}
                disabled={disabled}
                onChange={(event) => onApply({ country: event.target.value })}
              >
                <option value="">Все страны</option>
                {facets?.countries.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.name} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label className="field__label" htmlFor={`${baseId}-family`}>
                Семейство
              </label>
              <select
                id={`${baseId}-family`}
                className="select"
                value={state.family}
                disabled={disabled}
                onChange={(event) => onApply({ family: event.target.value })}
              >
                <option value="">Все семейства</option>
                {facets?.families.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.name} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label className="field__label" htmlFor={`${baseId}-status`}>
                Статус
              </label>
              <select
                id={`${baseId}-status`}
                className="select"
                value={state.status}
                disabled={disabled}
                onChange={(event) => onApply({ status: event.target.value as CatalogState['status'] })}
              >
                <option value="">Любой статус</option>
                {facets?.statuses.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value.charAt(0).toUpperCase() + item.value.slice(1)} ({item.count})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </details>
      </div>
    </aside>
  );
}
