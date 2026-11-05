import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { getProducts } from '@/api/endpoints';
import type { ProductSummary } from '@/api/types';
import { useApi } from '@/hooks/useApi';
import { formatYear, quoteName } from '@/lib/format';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface ProductPickerDialogProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  onSelect: (product: ProductSummary) => void;

  excludeIds?: number[];
  excludeLabel?: string;
  busy?: boolean;
}


export function ProductPickerDialog({
  open,
  title,
  description,
  onClose,
  onSelect,
  excludeIds = [],
  excludeLabel = 'Уже добавлено',
  busy = false,
}: ProductPickerDialogProps) {
  const [search, setSearch] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [page, setPage] = useState(1);
  const excluded = useMemo(() => new Set(excludeIds), [excludeIds]);

  useEffect(() => {
    if (open) {
      setSearch('');
      setSubmittedQuery('');
      setPage(1);
    }
  }, [open]);

  const products = useApi(
    (signal) =>
      open
        ? getProducts(
            {
              q: submittedQuery || undefined,
              page,
              page_size: 8,
              sort: 'name',
              order: 'asc',
            },
            signal,
          )
        : Promise.resolve(null),
    [open, submittedQuery, page],
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmittedQuery(search.trim());
    setPage(1);
  };

  const data = products.data;

  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={onClose}
      size="lg"
      busy={busy}
      footer={
        <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy}>
          Закрыть
        </button>
      }
    >
      <form className="picker-search" role="search" onSubmit={submit}>
        <label className="field__label" htmlFor="picker-search-input">
          Поиск по каталогу
        </label>
        <div className="picker-search__row">
          <div className="picker-search__field">
            <Search size={16} aria-hidden="true" />
            <input
              id="picker-search-input"
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Наименование, индекс, синоним"
              autoComplete="off"
            />
          </div>
          <button type="submit" className="btn btn--secondary">
            Найти
          </button>
        </div>
      </form>

      <div className="picker-results" aria-busy={products.loading}>
        {products.loading && !data ? <LoadingState label="Загрузка изделий…" rows={3} /> : null}
        {products.error ? (
          <ErrorState
            title="Не удалось загрузить изделия"
            message={products.error}
            onRetry={products.reload}
          />
        ) : null}
        {!products.error && data && data.items.length === 0 ? (
          <div className="picker-empty">
            <Search size={20} aria-hidden="true" />
            <p>
              {submittedQuery
                ? `По запросу ${quoteName(submittedQuery)} ничего не найдено. Измените запрос.`
                : 'В опубликованном каталоге пока нет изделий.'}
            </p>
          </div>
        ) : null}
        {!products.error && data && data.items.length > 0 ? (
          <>
            <p className="picker-count" aria-live="polite">
              Найдено изделий: {data.pagination.total}
            </p>
            <ul className="picker-list">
              {data.items.map((product) => {
                const isExcluded = excluded.has(product.id);
                return (
                  <li key={product.id}>
                    <div className="picker-item">
                      <div className="picker-item__media">
                        <MediaFigure
                          image={product.cover}
                          variant="thumb"
                          showCaption={false}
                          placeholderLabel="Нет фото"
                        />
                      </div>
                      <div className="picker-item__main">
                        <div className="picker-item__title-row">
                          <span className="picker-item__name">{product.name}</span>
                          <StatusBadge status={product.status} />
                        </div>
                        <p className="picker-item__meta">
                          {product.class_name}
                          {product.family_name ? ` · ${product.family_name}` : ''}
                          {product.first_launch_year !== null
                            ? ` · первый пуск ${formatYear(product.first_launch_year)}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        disabled={isExcluded || busy}
                        onClick={() => onSelect(product)}
                      >
                        {isExcluded ? (
                          excludeLabel
                        ) : (
                          <>
                            <Plus size={15} aria-hidden="true" />
                            Выбрать
                          </>
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination
              page={data.pagination.page}
              pages={data.pagination.pages}
              onPageChange={setPage}
            />
          </>
        ) : null}
      </div>
    </Modal>
  );
}
