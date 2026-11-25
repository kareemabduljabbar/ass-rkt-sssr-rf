import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Globe, ListChecks, Lock, Plus, Trash2 } from 'lucide-react';
import { errorMessage } from '@/api/http';
import {
  addCollectionItem,
  deleteCollection,
  getCollection,
  getCollectionCsv,
  removeCollectionItem,
} from '@/api/endpoints';
import type { ProductSummary } from '@/api/types';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { downloadBlob } from '@/lib/download';
import { formatDate, pluralRu, quoteName } from '@/lib/format';
import { loginHref } from '@/lib/navigation';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { CollectionFormDialog } from '@/components/collections/CollectionFormDialog';
import { ProductPickerDialog } from '@/components/catalog/ProductPickerDialog';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { MediaAttribution } from '@/components/ui/MediaAttribution';
import { ConfirmDialog } from '@/components/ui/Modal';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { LoginRequired } from '@/components/ui/LoginRequired';
import { NotFoundPage } from './NotFoundPage';

const ITEM_FORMS: [string, string, string] = ['изделие', 'изделия', 'изделий'];

function CollectionDetailContent({ id }: { id: number }) {
  const navigate = useNavigate();
  const { notify } = useToast();
  const collection = useApi((signal) => getCollection(id, signal), [id]);
  const data = collection.data;
  useDocumentTitle(data?.title ?? 'Подборка');

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [removing, setRemoving] = useState<ProductSummary | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  if (collection.loading && !data) {
    return (
      <div className="page collections-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Подборки', to: '/collections' }, { label: 'Подборка' }]} />
          <LoadingState label="Загрузка подборки…" rows={4} />
        </div>
      </div>
    );
  }

  if (collection.error || !data) {
    return (
      <div className="page collections-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Подборки', to: '/collections' }, { label: 'Подборка' }]} />
          <ErrorState
            title="Не удалось открыть подборку"
            message={
              collection.error ??
              'Подборка не найдена или недоступна. Возможно, она удалена или принадлежит другому пользователю.'
            }
            onRetry={collection.reload}
            action={
              <>
                <Link to="/collections" className="btn btn--secondary">
                  К списку подборок
                </Link>
                <Link to={loginHref(`/collections/${id}`)} className="btn btn--quiet">
                  Войти заново
                </Link>
              </>
            }
          />
        </div>
      </div>
    );
  }

  const full = data.items_count >= 50;

  const exportCsv = async () => {
    setBusy('export');
    try {
      const blob = await getCollectionCsv(id);
      downloadBlob(`collection-${id}.csv`, blob);
      notify('success', `Подборка ${quoteName(data.title)} экспортирована в CSV.`);
    } catch (error) {
      notify('error', errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const handlePick = async (product: ProductSummary) => {
    if (full) {
      notify('error', 'В подборке может быть не более 50 изделий. Удалите одно из них, чтобы добавить новое.');
      return;
    }
    setAdding(true);
    try {
      await addCollectionItem(id, product.id);
      notify('success', `Изделие ${quoteName(product.name)} добавлено в подборку.`);
      setPickerOpen(false);
      collection.reload();
    } catch (error) {
      notify('error', errorMessage(error));
    } finally {
      setAdding(false);
    }
  };

  const confirmRemove = async () => {
    if (!removing) return;
    setBusy('remove');
    try {
      await removeCollectionItem(id, removing.id);
      notify('success', `Изделие ${quoteName(removing.name)} удалено из подборки.`);
      setRemoving(null);
      collection.reload();
    } catch (error) {
      notify('error', errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = async () => {
    setBusy('delete');
    try {
      await deleteCollection(id);
      notify('success', `Подборка ${quoteName(data.title)} удалена.`);
      navigate('/collections', { replace: true });
    } catch (error) {
      notify('error', errorMessage(error));
      setBusy(null);
      setDeleteOpen(false);
    }
  };

  return (
    <div className="page collections-page">
      <div className="container">
        <Breadcrumbs
          items={[
            { label: 'Подборки', to: '/collections' },
            { label: data.title },
          ]}
        />
        <Link to="/collections" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          К списку подборок
        </Link>

        {collection.loading ? (
          <p className="catalog-updating" role="status">
            Обновление подборки…
          </p>
        ) : null}

        <header className="page-head">
          <div className="page-head__main">
            <p className="eyebrow">
              Подборка · {data.is_public ? 'публичная' : 'приватная'}
            </p>
            <h1 className="page-title">{data.title}</h1>
            <p className="page-lead">{data.description ?? 'Описание не указано.'}</p>
            <div className="collection-detail__meta">
              <span
                className={`visibility-badge visibility-badge--${
                  data.is_public ? 'public' : 'private'
                }`}
              >
                {data.is_public ? (
                  <Globe size={14} aria-hidden="true" />
                ) : (
                  <Lock size={14} aria-hidden="true" />
                )}
                {data.is_public ? 'Публичная' : 'Приватная'}
              </span>
              <span>
                {data.items_count} из 50 {pluralRu(data.items_count, ITEM_FORMS)}
              </span>
              <span>Создана {formatDate(data.created_at.slice(0, 10))}</span>
            </div>
          </div>
          <div className="page-head__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setPickerOpen(true)}
              disabled={full || busy !== null}
              aria-describedby={full ? 'collection-limit-note' : undefined}
            >
              <Plus size={17} aria-hidden="true" />
              Добавить изделие
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setEditOpen(true)}
              disabled={busy !== null}
            >
              Редактировать
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => void exportCsv()}
              disabled={busy !== null}
            >
              <Download size={16} aria-hidden="true" />
              Экспорт CSV
            </button>
            <button
              type="button"
              className="btn btn--quiet btn--danger-text"
              onClick={() => setDeleteOpen(true)}
              disabled={busy !== null}
            >
              <Trash2 size={16} aria-hidden="true" />
              Удалить подборку
            </button>
          </div>
        </header>

        {full ? (
          <p className="compare-limit-note" id="collection-limit-note" role="status">
            Достигнут предел: в подборке может быть не более 50 изделий. Удалите одно из изделий,
            чтобы добавить новое.
          </p>
        ) : null}

        <section className="card product-section" aria-labelledby="collection-items-title">
          <div className="section-head">
            <span className="section-head__icon" aria-hidden="true">
              <ListChecks size={17} />
            </span>
            <h2 className="section-head__title" id="collection-items-title">
              Состав подборки{data.items.length > 0 ? ` · ${data.items.length}` : ''}
            </h2>
          </div>
          {data.items.length === 0 ? (
            <div className="collection-empty">
              <p className="muted">
                В подборке пока нет изделий. Добавьте опубликованные карточки из каталога — до 50
                изделий.
              </p>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setPickerOpen(true)}
                disabled={full}
              >
                <Plus size={17} aria-hidden="true" />
                Добавить изделие
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table responsive-table">
                <caption className="visually-hidden">Изделия в составе подборки</caption>
                <thead>
                  <tr>
                    <th scope="col">№</th>
                    <th scope="col">Изделие</th>
                    <th scope="col">Класс</th>
                    <th scope="col">Примечание</th>
                    <th scope="col">Действие</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.product.id}>
                      <td data-label="№" className="mono">
                        {item.position}
                      </td>
                      <th scope="row" data-label="Изделие">
                        <div className="ref-cell">
                          <div className="ref-cell__media">
                            <MediaFigure
                              image={item.product.cover}
                              variant="thumb"
                              showCaption={false}
                              placeholderLabel="Нет фото"
                            />
                            <MediaAttribution image={item.product.cover} />
                          </div>
                          <div className="ref-cell__body">
                            <Link to={`/catalog/${item.product.id}`} className="ref-title">
                              {item.product.name}
                            </Link>
                            {item.product.indices.length > 0 ? (
                              <span className="row-sub mono">{item.product.indices.join(' · ')}</span>
                            ) : null}
                          </div>
                        </div>
                      </th>
                      <td data-label="Класс">{item.product.class_name}</td>
                      <td data-label="Примечание">{item.note ?? 'нет данных'}</td>
                      <td data-label="Действие">
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm btn--danger-text"
                          onClick={() => setRemoving(item.product)}
                          disabled={busy !== null}
                          aria-label={`Удалить ${quoteName(item.product.name)} из подборки`}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          Удалить
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <CollectionFormDialog
        open={editOpen}
        mode="edit"
        collectionId={id}
        initial={{
          title: data.title,
          description: data.description,
          is_public: data.is_public,
        }}
        onClose={() => setEditOpen(false)}
        onSaved={() => collection.reload()}
      />

      <ProductPickerDialog
        open={pickerOpen}
        title="Добавить изделие в подборку"
        description={`В подборке уже ${data.items_count} из 50 изделий. Выбрать можно только опубликованную карточку, которой ещё нет в подборке.`}
        onClose={() => {
          if (!adding) setPickerOpen(false);
        }}
        onSelect={(product) => void handlePick(product)}
        excludeIds={data.items.map((item) => item.product.id)}
        excludeLabel="Уже в подборке"
        busy={adding}
      />

      <ConfirmDialog
        open={removing !== null}
        title="Удалить изделие из подборки?"
        description={
          removing
            ? `Изделие ${quoteName(removing.name)} будет удалено из подборки. Сама карточка в каталоге сохранится.`
            : ''
        }
        confirmLabel="Удалить из подборки"
        danger
        busy={busy === 'remove'}
        onClose={() => {
          if (busy !== 'remove') setRemoving(null);
        }}
        onConfirm={() => void confirmRemove()}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Удалить подборку?"
        description={`Подборка ${quoteName(data.title)} (${data.items_count} ${pluralRu(data.items_count, ITEM_FORMS)}) будет удалена вместе с составом. Изделия останутся в каталоге. Действие необратимо.`}
        confirmLabel="Удалить подборку"
        danger
        busy={busy === 'delete'}
        onClose={() => {
          if (busy !== 'delete') setDeleteOpen(false);
        }}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}

export function CollectionDetailPage() {
  const { id: idParam } = useParams<{ id: string }>();
  const { user, loading } = useAuth();
  const id = idParam && /^\d+$/.test(idParam) ? Number(idParam) : null;

  if (id === null) {
    return (
      <NotFoundPage
        title="Подборка не найдена"
        description="Идентификатор подборки в адресе некорректен. Откройте список подборок и выберите нужную."
      />
    );
  }

  if (loading) {
    return (
      <div className="page collections-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Подборки', to: '/collections' }, { label: 'Подборка' }]} />
          <LoadingState label="Проверка учётной записи…" rows={2} />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page collections-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Подборки', to: '/collections' }, { label: 'Подборка' }]} />
          <h1 className="page-title">Подборка</h1>
          <LoginRequired
            title="Войдите, чтобы открыть подборку"
            description="Подборки доступны только владельцу учётной записи. Войдите, чтобы продолжить работу с личными наборами изделий."
            next={`/collections/${id}`}
          />
        </div>
      </div>
    );
  }

  return <CollectionDetailContent id={id} />;
}
