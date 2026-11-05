import type { ReactNode } from 'react';
import { AlertTriangle, Archive, Info, RotateCw } from 'lucide-react';

interface LoadingStateProps {
  label?: string;
  rows?: number;
}


export function LoadingState({ label = 'Загрузка данных…', rows = 4 }: LoadingStateProps) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <div className="loading-state__rows" aria-hidden="true">
        {Array.from({ length: rows }, (_, index) => (
          <div className="loading-state__row" key={index}>
            <span className="skeleton skeleton--title" />
            <span className="skeleton skeleton--text" />
            <span className="skeleton skeleton--meta" />
          </div>
        ))}
      </div>
      <p className="loading-state__label">{label}</p>
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  action?: ReactNode;
}

export function ErrorState({
  title = 'Не удалось загрузить данные',
  message,
  onRetry,
  retryLabel = 'Повторить запрос',
  action,
}: ErrorStateProps) {
  return (
    <div className="state-block state-block--error" role="alert">
      <span className="state-block__icon" aria-hidden="true">
        <AlertTriangle size={22} />
      </span>
      <div className="state-block__content">
        <h2 className="state-block__title">{title}</h2>
        <p className="state-block__text">{message}</p>
        <div className="state-block__actions">
          {onRetry ? (
            <button type="button" className="btn btn--secondary" onClick={onRetry}>
              <RotateCw size={16} aria-hidden="true" />
              {retryLabel}
            </button>
          ) : null}
          {action}
        </div>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="state-block state-block--empty">
      <span className="state-block__icon" aria-hidden="true">
        {icon ?? <Archive size={22} />}
      </span>
      <div className="state-block__content">
        <h2 className="state-block__title">{title}</h2>
        <p className="state-block__text">{description}</p>
        {action ? <div className="state-block__actions">{action}</div> : null}
      </div>
    </div>
  );
}

type NoticeTone = 'info' | 'warning' | 'error' | 'success';

interface InlineNoticeProps {
  tone?: NoticeTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
}

export function InlineNotice({ tone = 'info', title, children, action }: InlineNoticeProps) {
  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : 'note'}>
      <span className="notice__icon" aria-hidden="true">
        {tone === 'error' || tone === 'warning' ? <AlertTriangle size={18} /> : <Info size={18} />}
      </span>
      <div className="notice__content">
        {title ? <p className="notice__title">{title}</p> : null}
        <div className="notice__text">{children}</div>
      </div>
      {action ? <div className="notice__action">{action}</div> : null}
    </div>
  );
}


export function MissingValue({ label = 'нет данных' }: { label?: string }) {
  return <span className="missing-value">{label}</span>;
}
