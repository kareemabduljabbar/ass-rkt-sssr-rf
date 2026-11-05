import { Link } from 'react-router-dom';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';

interface NotFoundPageProps {
  title?: string;
  description?: string;
}

export function NotFoundPage({
  title = 'Страница не найдена',
  description = 'Запрошенный раздел отсутствует или адрес устарел. Проверьте адрес или вернитесь к каталогу.',
}: NotFoundPageProps) {
  useDocumentTitle(title);
  return (
    <div className="page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: title }]} />
        <div className="not-found">
          <p className="not-found__code mono" aria-hidden="true">
            404
          </p>
          <div className="not-found__content">
            <p className="eyebrow">Ошибка навигации</p>
            <h1 className="page-title">{title}</h1>
            <p className="page-lead">{description}</p>
            <div className="button-row">
              <Link to="/catalog" className="btn btn--primary">
                Перейти в каталог
              </Link>
              <Link to="/timeline" className="btn btn--secondary">
                Открыть хронологию
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
