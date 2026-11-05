import { useId } from 'react';
import type { CollectionFormValues } from '@/lib/validation';

interface CollectionFormFieldsProps {
  values: CollectionFormValues;
  errors: Record<string, string>;
  onChange: (next: Partial<CollectionFormValues>) => void;
  disabled?: boolean;
  idPrefix?: string;
}

export function CollectionFormFields({
  values,
  errors,
  onChange,
  disabled = false,
  idPrefix,
}: CollectionFormFieldsProps) {
  const generatedId = useId();
  const prefix = idPrefix ?? generatedId;
  const titleId = `${prefix}-title`;
  const titleErrorId = `${titleId}-error`;
  const descriptionId = `${prefix}-description`;
  const descriptionErrorId = `${descriptionId}-error`;
  return (
    <div className="form-grid">
      <div className="field">
        <label className="field__label" htmlFor={titleId}>
          Название подборки <span className="required-mark" aria-hidden="true">*</span>
        </label>
        <input
          id={titleId}
          className="input"
          type="text"
          value={values.title}
          onChange={(event) => onChange({ title: event.target.value })}
          maxLength={120}
          required
          disabled={disabled}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? titleErrorId : undefined}
          placeholder="Например: Носители семейства «Союз»"
        />
        {errors.title ? (
          <p className="field__error" id={titleErrorId} role="alert">
            {errors.title}
          </p>
        ) : (
          <p className="field__hint">До 120 символов. Название уникально среди ваших подборок.</p>
        )}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={descriptionId}>
          Описание
        </label>
        <textarea
          id={descriptionId}
          className="input textarea"
          rows={3}
          value={values.description}
          onChange={(event) => onChange({ description: event.target.value })}
          disabled={disabled}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? descriptionErrorId : undefined}
          placeholder="Назначение подборки, период, тема рассказа"
        />
        {errors.description ? (
          <p className="field__error" id={descriptionErrorId} role="alert">
            {errors.description}
          </p>
        ) : (
          <p className="field__hint">До 1000 символов. Необязательное поле.</p>
        )}
      </div>

      <div className="field">
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={values.is_public}
            onChange={(event) => onChange({ is_public: event.target.checked })}
            disabled={disabled}
          />
          <span>Публичная подборка</span>
        </label>
        <p className="field__hint">
          Признак публичности сохраняется в карточке подборки. Изменять подборку может только её
          владелец.
        </p>
      </div>
    </div>
  );
}
