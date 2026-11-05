import { useEffect, useId, useState, type FormEvent } from 'react';
import { ApiError, errorMessage } from '@/api/http';
import { createCollection, updateCollection } from '@/api/endpoints';
import type { CollectionDetail } from '@/api/types';
import { validateCollection, type CollectionFormValues } from '@/lib/validation';
import { quoteName } from '@/lib/format';
import { useToast } from '@/state/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { InlineNotice } from '@/components/ui/StateViews';
import { CollectionFormFields } from './CollectionFormFields';

interface CollectionFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  collectionId?: number;
  initial?: { title: string; description: string | null; is_public: boolean };
  onClose: () => void;
  onSaved: (collection: CollectionDetail) => void;
}

const EMPTY: CollectionFormValues = { title: '', description: '', is_public: false };

export function CollectionFormDialog({
  open,
  mode,
  collectionId,
  initial,
  onClose,
  onSaved,
}: CollectionFormDialogProps) {
  const { notify } = useToast();
  const formId = useId();
  const [values, setValues] = useState<CollectionFormValues>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValues(
      initial
        ? {
            title: initial.title,
            description: initial.description ?? '',
            is_public: initial.is_public,
          }
        : EMPTY,
    );
    setErrors({});
    setNotice('');

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, collectionId]);

  const close = () => {
    if (!busy) onClose();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clientErrors = validateCollection(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;
    if (mode === 'edit' && !collectionId) {
      setNotice('Не указана подборка для изменения.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const input = {
        title: values.title.trim(),
        description: values.description.trim() || null,
        is_public: values.is_public,
      };
      const result =
        mode === 'create'
          ? await createCollection(input)
          : await updateCollection(collectionId as number, input);
      notify(
        'success',
        mode === 'create' ? `Подборка ${quoteName(result.title)} создана.` : 'Изменения подборки сохранены.',
      );
      onSaved(result);
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        setNotice(error.message);
        if (error.fields) setErrors(error.fields);
      } else {
        setNotice(errorMessage(error));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title={mode === 'create' ? 'Новая подборка' : 'Изменить подборку'}
      description={
        mode === 'create'
          ? 'Укажите название и, при необходимости, описание. После создания можно добавить изделия.'
          : 'Изменения сохраняются сразу и доступны только владельцу подборки.'
      }
      onClose={close}
      size="md"
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={close} disabled={busy}>
            Отмена
          </button>
          <button
            type="submit"
            form={formId}
            className="btn btn--primary"
            disabled={busy}
          >
            {busy ? 'Сохранение…' : mode === 'create' ? 'Создать подборку' : 'Сохранить изменения'}
          </button>
        </>
      }
    >
      {notice ? (
        <InlineNotice tone="error" title="Не удалось сохранить подборку">
          <p>{notice}</p>
        </InlineNotice>
      ) : null}
      <form id={formId} onSubmit={(event) => void submit(event)} noValidate>
        <CollectionFormFields
          values={values}
          errors={errors}
          onChange={(patch) => setValues((previous) => ({ ...previous, ...patch }))}
          disabled={busy}
        />
      </form>
    </Modal>
  );
}
