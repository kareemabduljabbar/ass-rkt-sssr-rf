import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderPlus, Plus } from 'lucide-react';
import { ApiError, errorMessage } from '@/api/http';
import { addCollectionItem, createCollection, getCollections } from '@/api/endpoints';
import { useApi } from '@/hooks/useApi';
import { loginHref } from '@/lib/navigation';
import { quoteName } from '@/lib/format';
import { validateCollection, type CollectionFormValues } from '@/lib/validation';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { ErrorState, InlineNotice, LoadingState } from '@/components/ui/StateViews';
import { CollectionFormFields } from './CollectionFormFields';

interface CollectionPickerDialogProps {
  open: boolean;
  product: { id: number; name: string } | null;
  onClose: () => void;
}

const EMPTY_VALUES: CollectionFormValues = { title: '', description: '', is_public: false };


export function CollectionPickerDialog({ open, product, onClose }: CollectionPickerDialogProps) {
  const { user } = useAuth();
  const { notify } = useToast();
  const collections = useApi(
    (signal) => (open && user ? getCollections(signal) : Promise.resolve(null)),
    [open, user?.id],
  );
  const [mode, setMode] = useState<'choose' | 'create'>('choose');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [values, setValues] = useState<CollectionFormValues>(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const next = product ? `/catalog/${product.id}` : undefined;

  useEffect(() => {
    if (!open) return;
    setMode('choose');
    setSelectedId(null);
    setValues(EMPTY_VALUES);
    setFieldErrors({});
    setNotice('');
  }, [open, product?.id]);

  const list = useMemo(() => collections.data?.items ?? [], [collections.data]);

  useEffect(() => {
    if (!open || !collections.data) return;
    if (list.length === 0) {
      setMode('create');
      return;
    }
    if (selectedId === null) {
      const firstAvailable = list.find((item) => item.items_count < 50);
      if (firstAvailable) setSelectedId(firstAvailable.id);
    }
  }, [open, collections.data, list, selectedId]);

  const close = () => {
    if (!busy) onClose();
  };

  const handleError = (error: unknown, fallback: string) => {
    if (error instanceof ApiError) {
      setNotice(error.message);
      if (error.fields) setFieldErrors(error.fields);
    } else {
      setNotice(errorMessage(error) || fallback);
    }
  };

  const addToExisting = async () => {
    if (!product) return;
    if (selectedId === null) {
      setNotice('Выберите подборку из списка.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      await addCollectionItem(selectedId, product.id);
      const title = list.find((item) => item.id === selectedId)?.title;
      notify('success', `Изделие ${quoteName(product.name)} добавлено в подборку${title ? ` ${quoteName(title)}` : ''}.`);
      onClose();
    } catch (error) {
      handleError(error, 'Не удалось добавить изделие в подборку.');
    } finally {
      setBusy(false);
    }
  };

  const createAndAdd = async () => {
    if (!product) return;
    const errors = validateCollection(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    setNotice('');
    try {
      const created = await createCollection({
        title: values.title.trim(),
        description: values.description.trim() || null,
        is_public: values.is_public,
      });
      await addCollectionItem(created.id, product.id);
      notify('success', `Подборка ${quoteName(created.title)} создана, изделие ${quoteName(product.name)} добавлено.`);
      onClose();
    } catch (error) {
      handleError(error, 'Не удалось создать подборку.');
    } finally {
      setBusy(false);
    }
  };

  const isCreate = mode === 'create';

  return (
    <Modal
      open={open}
      title={isCreate ? 'Новая подборка' : 'Добавить в подборку'}
      description={product ? `Изделие ${quoteName(product.name)}` : undefined}
      onClose={close}
      size="md"
      busy={busy}
      footer={
        isCreate ? (
          <>
            {list.length > 0 ? (
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() => {
                  setMode('choose');
                  setFieldErrors({});
                  setNotice('');
                }}
                disabled={busy}
              >
                Назад к списку
              </button>
            ) : null}
            <button type="button" className="btn btn--secondary" onClick={close} disabled={busy}>
              Отмена
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void createAndAdd()}
              disabled={busy || !product}
            >
              <FolderPlus size={16} aria-hidden="true" />
              {busy ? 'Сохранение…' : 'Создать и добавить'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn--secondary" onClick={close} disabled={busy}>
              Отмена
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void addToExisting()}
              disabled={busy || selectedId === null}
            >
              {busy ? 'Сохранение…' : 'Добавить'}
            </button>
          </>
        )
      }
    >
      {!user ? (
        <InlineNotice tone="warning" title="Требуется вход">
          <p>
            Сессия завершена. <Link to={loginHref(next)}>Войдите</Link>, чтобы добавить изделие в
            подборку.
          </p>
        </InlineNotice>
      ) : (
        <>
          {notice ? (
            <InlineNotice tone="error" title="Не удалось выполнить действие">
              <p>{notice}</p>
            </InlineNotice>
          ) : null}

          {isCreate ? (
            <CollectionFormFields
              values={values}
              errors={fieldErrors}
              onChange={(patch) => setValues((previous) => ({ ...previous, ...patch }))}
              disabled={busy}
            />
          ) : (
            <>
              {collections.loading && !collections.data ? (
                <LoadingState label="Загрузка ваших подборок…" rows={2} />
              ) : null}
              {collections.error ? (
                <ErrorState
                  title="Не удалось загрузить подборки"
                  message={collections.error}
                  onRetry={collections.reload}
                />
              ) : null}
              {collections.data ? (
                <>
                  <ul className="collection-options">
                    {list.map((collection) => {
                      const full = collection.items_count >= 50;
                      return (
                        <li key={collection.id}>
                          <label className={`collection-option${full ? ' is-disabled' : ''}`}>
                            <input
                              type="radio"
                              name="collection-pick"
                              checked={selectedId === collection.id}
                              disabled={full || busy}
                              onChange={() => setSelectedId(collection.id)}
                            />
                            <span className="collection-option__body">
                              <span className="collection-option__title">{collection.title}</span>
                              <span className="collection-option__meta">
                                {collection.items_count} из 50 изделий ·{' '}
                                {collection.is_public ? 'публичная' : 'приватная'}
                                {full ? ' · достигнут предел' : ''}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => {
                      setMode('create');
                      setFieldErrors({});
                      setNotice('');
                    }}
                    disabled={busy}
                  >
                    <Plus size={15} aria-hidden="true" />
                    Создать новую подборку
                  </button>
                </>
              ) : null}
            </>
          )}
        </>
      )}
    </Modal>
  );
}
