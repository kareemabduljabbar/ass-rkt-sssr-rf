import { Link } from 'react-router-dom';
import type { ProductSummary } from '@/api/types';
import { formatWithUnit, formatYear, quoteName } from '@/lib/format';
import { MAX_COMPARE, useCompare } from '@/state/CompareContext';
import { useToast } from '@/state/ToastContext';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { MissingValue } from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface ProductTableProps {
  products: ProductSummary[];

  fromSearch: string;
}

export function ProductTable({ products, fromSearch }: ProductTableProps) {
  const { has, toggle, count } = useCompare();
  const { notify } = useToast();
  const atLimit = count >= MAX_COMPARE;

  const handleToggle = (product: ProductSummary) => {
    const result = toggle({ id: product.id, name: product.name });
    if (result === 'limit') {
      notify(
        'info',
        `В сравнении уже ${MAX_COMPARE} изделий. Снимите отметку с одного из них, чтобы добавить ${quoteName(product.name)}.`,
      );
    }
  };

  return (
    <div className="product-table-wrap" role="region" aria-label="Результаты каталога" tabIndex={-1}>
      <table className="product-table">
        <caption className="visually-hidden">
          Изделия ракетно-космической техники: наименование, индекс, первый пуск, характеристики и статус
        </caption>
        <thead>
          <tr>
            <th scope="col" className="cell-name">
              Наименование
            </th>
            <th scope="col" className="cell-index">
              Индекс
            </th>
            <th scope="col" className="cell-year">
              Первый пуск
            </th>
            <th scope="col" className="cell-number">
              Стартовая масса
            </th>
            <th scope="col" className="cell-number">
              Нагрузка на НОО
            </th>
            <th scope="col" className="cell-status">
              Статус
            </th>
            <th scope="col" className="cell-compare">
              Сравнение
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const checked = has(product.id);
            return (
              <tr key={product.id}>
                <th scope="row" className="cell-name" data-label="Наименование">
                  <div className="product-cell">
                    <div className="product-cell__media">
                      <MediaFigure
                        image={product.cover}
                        variant="thumb"
                        showCaption={false}
                        placeholderLabel="Нет фото"
                      />
                    </div>
                    <div className="product-cell__body">
                      <Link
                        to={`/catalog/${product.id}`}
                        state={{ from: fromSearch }}
                        className="product-link"
                      >
                        {product.name}
                      </Link>
                      <span className="product-subline">
                        {product.class_name}
                        {product.family_name ? ` · ${product.family_name}` : ''}
                      </span>
                    </div>
                  </div>
                </th>
                <td data-label="Индекс или обозначение" className="cell-index">
                  {product.indices.length > 0 ? (
                    <span className="mono">{product.indices.join(' · ')}</span>
                  ) : (
                    <MissingValue />
                  )}
                </td>
                <td data-label="Первый пуск" className="cell-year">
                  {product.first_launch_year !== null ? (
                    formatYear(product.first_launch_year)
                  ) : (
                    <MissingValue />
                  )}
                </td>
                <td data-label="Стартовая масса" className="cell-number">
                  {product.launch_mass_t !== null ? (
                    formatWithUnit(product.launch_mass_t, 'т')
                  ) : (
                    <MissingValue />
                  )}
                </td>
                <td data-label="Нагрузка на НОО" className="cell-number">
                  {product.payload_leo_t !== null ? (
                    formatWithUnit(product.payload_leo_t, 'т')
                  ) : (
                    <MissingValue />
                  )}
                </td>
                <td data-label="Статус" className="cell-status">
                  <StatusBadge status={product.status} />
                </td>
                <td className="cell-compare" data-label="Сравнение">
                  <label className="compare-check">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggle(product)}
                      aria-label={
                        checked
                          ? `Убрать ${quoteName(product.name)} из сравнения`
                          : `Добавить ${quoteName(product.name)} в сравнение`
                      }
                      aria-describedby={atLimit && !checked ? 'compare-limit-note' : undefined}
                    />
                    <span className="compare-check__text">{checked ? 'В сравнении' : 'Сравнить'}</span>
                  </label>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
