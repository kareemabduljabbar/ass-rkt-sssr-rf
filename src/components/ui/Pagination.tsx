import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  pages: number;
  onPageChange: (page: number) => void;
}

type PageToken = number | 'start-ellipsis' | 'end-ellipsis';

function paginationRange(page: number, pages: number): PageToken[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  const result: PageToken[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pages - 1, page + 1);
  if (start > 2) result.push('start-ellipsis');
  for (let current = start; current <= end; current += 1) result.push(current);
  if (end < pages - 1) result.push('end-ellipsis');
  result.push(pages);
  return result;
}

export function Pagination({ page, pages, onPageChange }: PaginationProps) {
  if (pages <= 1) return null;
  const tokens = paginationRange(page, pages);
  return (
    <nav className="pagination" aria-label="Постраничный вывод">
      <button
        type="button"
        className="pagination__button pagination__button--arrow"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        <span>Назад</span>
      </button>
      <ul className="pagination__pages">
        {tokens.map((token) =>
          typeof token === 'number' ? (
            <li key={token}>
              <button
                type="button"
                className={`pagination__button${token === page ? ' is-current' : ''}`}
                onClick={() => onPageChange(token)}
                aria-current={token === page ? 'page' : undefined}
                aria-label={`Страница ${token}`}
              >
                {token}
              </button>
            </li>
          ) : (
            <li key={token} className="pagination__ellipsis" aria-hidden="true">
              …
            </li>
          ),
        )}
      </ul>
      <button
        type="button"
        className="pagination__button pagination__button--arrow"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= pages}
      >
        <span>Вперёд</span>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
