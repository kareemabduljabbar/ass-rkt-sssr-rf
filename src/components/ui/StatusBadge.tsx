import { humanizeStatus } from '@/lib/format';

type StatusTone = 'active' | 'development' | 'retired' | 'cancelled' | 'neutral';

const STATUS_MAP: Record<string, StatusTone> = {
  'эксплуатируется': 'active',
  'в разработке': 'development',
  'снята с эксплуатации': 'retired',
  'отменена': 'cancelled',
};


export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const tone = STATUS_MAP[status] ?? ('neutral' as const);
  return (
    <span className={`status-badge status-badge--${tone} ${className}`.trim()}>
      <span className="status-badge__dot" aria-hidden="true" />
      <span>{humanizeStatus(status)}</span>
    </span>
  );
}

const RESULT_TONE: Record<string, string> = {
  'успешный': 'success',
  'частично успешный': 'warning',
  'аварийный': 'danger',
};

export function LaunchResultBadge({ result }: { result: string }) {
  const tone = RESULT_TONE[result] ?? 'neutral';
  const symbol = tone === 'success' ? '✓' : tone === 'warning' ? '!' : tone === 'danger' ? '×' : '·';
  return (
    <span className={`result-badge result-badge--${tone}`}>
      <span className="result-badge__symbol" aria-hidden="true">
        {symbol}
      </span>
      {humanizeStatus(result)}
    </span>
  );
}
