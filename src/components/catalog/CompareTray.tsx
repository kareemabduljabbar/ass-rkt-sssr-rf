import { Link, useNavigate } from 'react-router-dom';
import { GitCompareArrows, X } from 'lucide-react';
import { pluralRu, quoteName } from '@/lib/format';
import { MAX_COMPARE, useCompare } from '@/state/CompareContext';


export function CompareTray() {
  const { items, count, remove, clear } = useCompare();
  const navigate = useNavigate();

  if (count === 0) return null;
  const full = count >= MAX_COMPARE;
  const ids = items.map((item) => item.id).join(',');

  return (
    <section className="compare-tray" aria-label="Изделия, отмеченные для сравнения">
      <div className="compare-tray__top">
        <div>
          <p className="eyebrow">Сравнение</p>
          <p className="compare-tray__summary">
            Отмечено {count} из {MAX_COMPARE} {pluralRu(count, ['изделие', 'изделия', 'изделий'])}
          </p>
        </div>
        <div className="compare-tray__actions">
          <button type="button" className="link-button" onClick={clear}>
            Очистить
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={count < 2}
            onClick={() => navigate(`/compare?ids=${ids}`)}
          >
            <GitCompareArrows size={16} aria-hidden="true" />
            Сравнить{count >= 2 ? ` (${count})` : ''}
          </button>
        </div>
      </div>
      {count < 2 ? (
        <p className="compare-tray__hint">
          Выберите минимум два изделия, чтобы открыть сравнение. Сейчас отмечено {count}{' '}
          {pluralRu(count, ['изделие', 'изделия', 'изделий'])}.
        </p>
      ) : null}
      {full ? (
        <p className="compare-tray__limit" id="compare-limit-note" role="status">
          Достигнут предел: в сравнении может быть не более {MAX_COMPARE} изделий. Снимите отметку,
          чтобы добавить другое.
        </p>
      ) : null}
      <ul className="compare-tray__list">
        {items.map((item) => (
          <li key={item.id} className="compare-chip">
            <Link to={`/catalog/${item.id}`} className="compare-chip__link">
              {item.name}
            </Link>
            <button
              type="button"
              className="icon-button icon-button--sm"
              aria-label={`Убрать ${quoteName(item.name)} из сравнения`}
              onClick={() => remove(item.id)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
