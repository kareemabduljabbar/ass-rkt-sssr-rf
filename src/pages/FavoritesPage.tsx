import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, StarOff } from 'lucide-react';
import { errorMessage } from '@/api/http';
import { getFavorites, removeFavorite } from '@/api/endpoints';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatYear, quoteName } from '@/lib/format';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { MediaAttribution } from '@/components/ui/MediaAttribution';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoginRequired } from '@/components/ui/LoginRequired';

export function FavoritesPage() {
  useDocumentTitle('Избранное');
  const { user, loading: authLoading } = useAuth();
  const { notify } = useToast();
  const favorites = useApi(
    (signal) => (user ? getFavorites(signal) : Promise.resolve(null)),
    [user?.id],
  );
  const [removingId, setRemovingId] = useState<number | null>(null);

  const remove = async (productId: number, name: string) => {
    setRemovingId(productId);
    try {
      await removeFavorite(productId);
      notify('success', `Изделие ${quoteName(name)} удалено из избранного.`);
      favorites.reload();
    } catch (error) {
      notify('error', errorMessage(error));
    } finally {
      setRemovingId(null);
    }
  };

  const items = favorites.data?.items ?? [];

  return (
    <div className="page favorites-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Избранное' }]} />
        <header className="page-head">
          <div className="page-head__main">
            <h1 className="page-title">Избранное</h1>
            <p className="page-lead">
              Быстрый список изделий, отмеченных звёздочкой на карточке. Список привязан к вашей
              учётной записи и доступен только вам.
            </p>
          </div>
          {user ? (
            <div className="page-head__actions">
              <Link to="/catalog" className="btn btn--secondary">
                Перейти в каталог
              </Link>
            </div>
          ) : null}
        </header>

        {authLoading ? <LoadingState label="Проверка учётной записи…" rows={2} /> : null}

        {!authLoading && !user ? (
          <LoginRequired
            title="Войдите, чтобы открыть избранное"
            description="Список избранных изделий доступен только владельцу учётной записи. Войдите или зарегистрируйтесь, чтобы сохранять интересные карточки."
            next="/favorites"
          />
        ) : null}

        {!authLoading && user ? (
          <>
            {favorites.loading && !favorites.data ? (
              <LoadingState label="Загрузка избранного…" rows={3} />
            ) : null}
            {favorites.error ? (
              <ErrorState
                title="Не удалось загрузить избранное"
                message={favorites.error}
                onRetry={favorites.reload}
              />
            ) : null}
            {!favorites.error && favorites.data && items.length === 0 ? (
              <EmptyState
                title="В избранном пока ничего нет"
                description="Откройте карточку изделия в каталоге и нажмите «В избранное» — оно появится в этом списке."
                icon={<Star size={22} />}
                action={
                  <Link to="/catalog" className="btn btn--primary">
                    Перейти в каталог
                  </Link>
                }
              />
            ) : null}
            {!favorites.error && items.length > 0 ? (
              <>
                <div className="timeline-toolbar">
                  <p className="catalog-count">
                    В избранном: {items.length}
                  </p>
                  {favorites.loading ? (
                    <p className="catalog-updating" role="status">
                      Обновление списка…
                    </p>
                  ) : null}
                </div>
                <ul className="favorite-list">
                  {items.map((product) => (
                    <li key={product.id} className="card favorite-item">
                      <div className="favorite-item__main">
                        <div className="favorite-item__media">
                          <MediaFigure
                            image={product.cover}
                            variant="thumb"
                            showCaption={false}
                            placeholderLabel="Нет фото"
                          />
                          <MediaAttribution image={product.cover} />
                        </div>
                        <div className="favorite-item__content">
                          <div className="favorite-item__title-row">
                            <h2 className="favorite-item__title">
                              <Link to={`/catalog/${product.id}`}>{product.name}</Link>
                            </h2>
                            <StatusBadge status={product.status} />
                          </div>
                          <p className="favorite-item__meta">
                            {product.class_name}
                            {product.family_name ? ` · ${product.family_name}` : ''}
                            {product.first_launch_year !== null
                              ? ` · первый пуск ${formatYear(product.first_launch_year)}`
                              : ''}
                          </p>
                          {product.indices.length > 0 ? (
                            <p className="mono favorite-item__indices">
                              {product.indices.join(' · ')}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="favorite-item__actions">
                        <Link to={`/catalog/${product.id}`} className="btn btn--secondary btn--sm">
                          Открыть карточку
                        </Link>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm btn--danger-text"
                          onClick={() => void remove(product.id, product.name)}
                          disabled={removingId !== null}
                          aria-label={`Убрать ${quoteName(product.name)} из избранного`}
                        >
                          <StarOff size={15} aria-hidden="true" />
                          {removingId === product.id ? 'Удаление…' : 'Убрать'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
