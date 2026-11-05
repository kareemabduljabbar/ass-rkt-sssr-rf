import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FolderOpen, Globe, Lock, Pencil, Trash2 } from 'lucide-react';
import { errorMessage } from '@/api/http';
import { deleteCollection, getCollectionCsv, getCollections } from '@/api/endpoints';
import type { CollectionSummary } from '@/api/types';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { downloadBlob } from '@/lib/download';
import { formatDate, pluralRu, quoteName } from '@/lib/format';
import { loginHref } from '@/lib/navigation';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { CollectionFormDialog } from '@/components/collections/CollectionFormDialog';
import { ConfirmDialog } from '@/components/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews';
import { LoginRequired } from '@/components/ui/LoginRequired';

const COLLECTION_ITEM_FORMS: [string, string, string] = ['изделие', 'изделия', 'изделий'];

export function CollectionsPage() {
  useDocumentTitle('Подборки');
  const { user, loading: authLoading } = useAuth();
  const { notify } = useToast();
  const collections = useApi(
    (signal) => (user ? getCollections(signal) : Promise.resolve(null)),
    [user?.id],
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CollectionSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CollectionSummary | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const exportCollection = async (collection: CollectionSummary) => {
    setBusyAction(`export:${collection.id}`);
    try {
      const blob = await getCollectionCsv(collection.id);
      downloadBlob(`collection-${collection.id}.csv`, blob);
      notify('success', `Подборка ${quoteName(collection.title)} экспортирована в CSV.`);
    } catch (error) {
      notify('error', errorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyAction('delete');
    try {
      await deleteCollection(deleteTarget.id);
      notify('success', `Подборка ${quoteName(deleteTarget.title)} удалена.`);
      setDeleteTarget(null);
      collections.reload();
    } catch (error) {
      notify('error', errorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const items = collections.data?.items ?? [];
  const pageHead = (
    <header className="page-head">
      <div className="page-head__main">
        <p className="eyebrow">Подборки</p>
        <h1 className="page-title">Подборки</h1>
        <p className="page-lead">
          Личные наборы изделий для рассказа, занятия или исследования. В подборке может быть до 50
          изделий; название уникально среди ваших подборок, а признак публичности сохраняется в её
          карточке.
        </p>
      </div>
      {user ? (
        <div className="page-head__actions">
          <Link to="/favorites" className="btn btn--secondary">
            Избранное
          </Link>
          <button type="button" className="btn btn--primary" onClick={() => setCreateOpen(true)}>
            Создать подборку
          </button>
        </div>
      ) : null}
    </header>
  );

  const dialogs = user ? (
    <>
      <CollectionFormDialog
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onSaved={() => collections.reload()}
      />
      <CollectionFormDialog
        open={editTarget !== null}
        mode="edit"
        collectionId={editTarget?.id}
        initial={
          editTarget
            ? {
                title: editTarget.title,
                description: editTarget.description,
                is_public: editTarget.is_public,
              }
            : undefined
        }
        onClose={() => setEditTarget(null)}
        onSaved={() => collections.reload()}
      />
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Удалить подборку?"
        description={
          deleteTarget
            ? `Подборка ${quoteName(deleteTarget.title)} (${deleteTarget.items_count} ${pluralRu(deleteTarget.items_count, COLLECTION_ITEM_FORMS)}) будет удалена вместе с составом. Изделия останутся в каталоге.`
            : ''
        }
        confirmLabel="Удалить подборку"
        danger
        busy={busyAction === 'delete'}
        onClose={() => {
          if (busyAction !== 'delete') setDeleteTarget(null);
        }}
        onConfirm={() => void confirmDelete()}
      />
    </>
  ) : null;

  return (
    <div className="page collections-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Подборки' }]} />
        {pageHead}

        {authLoading ? <LoadingState label="Проверка учётной записи…" rows={2} /> : null}

        {!authLoading && !user ? (
          <LoginRequired
            title="Войдите, чтобы открыть подборки"
            description="Подборки доступны только зарегистрированным пользователям и видны лишь владельцу. Войдите или зарегистрируйтесь, чтобы создавать личные наборы изделий."
            next="/collections"
          />
        ) : null}

        {!authLoading && user ? (
          <>
            {collections.loading && !collections.data ? (
              <LoadingState label="Загрузка подборок…" rows={3} />
            ) : null}
            {collections.error ? (
              <ErrorState
                title="Не удалось загрузить подборки"
                message={collections.error}
                onRetry={collections.reload}
                action={
                  <Link to={loginHref('/collections')} className="btn btn--secondary">
                    Войти заново
                  </Link>
                }
              />
            ) : null}
            {!collections.error && collections.data && items.length === 0 ? (
              <EmptyState
                title="Подборок пока нет"
                description="Создайте первую подборку, например «Носители семейства Р-7», и добавляйте в неё изделия из каталога."
                icon={<FolderOpen size={22} />}
                action={
                  <button type="button" className="btn btn--primary" onClick={() => setCreateOpen(true)}>
                    Создать подборку
                  </button>
                }
              />
            ) : null}
            {!collections.error && items.length > 0 ? (
              <>
                <div className="timeline-toolbar">
                  <p className="catalog-count">
                    {collections.data ? `Всего подборок: ${collections.data.items.length}` : ''}
                  </p>
                  {collections.loading ? (
                    <p className="catalog-updating" role="status">
                      Обновление списка…
                    </p>
                  ) : null}
                </div>
                <ul className="collection-grid">
                  {items.map((collection) => (
                    <li key={collection.id} className="card collection-card">
                      <div className="collection-card__head">
                        <span
                          className={`visibility-badge visibility-badge--${
                            collection.is_public ? 'public' : 'private'
                          }`}
                        >
                          {collection.is_public ? (
                            <Globe size={14} aria-hidden="true" />
                          ) : (
                            <Lock size={14} aria-hidden="true" />
                          )}
                          {collection.is_public ? 'Публичная' : 'Приватная'}
                        </span>
                        <span className="mono collection-card__count">
                          {collection.items_count} / 50
                        </span>
                      </div>
                      <h2 className="collection-card__title">
                        <Link to={`/collections/${collection.id}`}>{collection.title}</Link>
                      </h2>
                      <p className="collection-card__desc">
                        {collection.description ?? 'Описание не указано.'}
                      </p>
                      <dl className="collection-card__meta">
                        <div>
                          <dt>Создана</dt>
                          <dd>{formatDate(collection.created_at.slice(0, 10))}</dd>
                        </div>
                        <div>
                          <dt>Изделий</dt>
                          <dd>
                            {collection.items_count} из 50
                          </dd>
                        </div>
                      </dl>
                      <div className="collection-card__actions">
                        <Link to={`/collections/${collection.id}`} className="btn btn--secondary btn--sm">
                          Открыть
                        </Link>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => setEditTarget(collection)}
                          disabled={busyAction !== null}
                        >
                          <Pencil size={15} aria-hidden="true" />
                          Изменить
                        </button>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => void exportCollection(collection)}
                          disabled={busyAction !== null}
                        >
                          <Download size={15} aria-hidden="true" />
                          Экспорт CSV
                        </button>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm btn--danger-text"
                          onClick={() => setDeleteTarget(collection)}
                          disabled={busyAction !== null}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          Удалить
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
      {dialogs}
    </div>
  );
}
