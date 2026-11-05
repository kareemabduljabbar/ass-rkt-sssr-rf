import { Activity, Archive, Wrench, XCircle } from 'lucide-react';
import { humanizeStatus } from '@/lib/format';

type StatusTone = 'active' | 'development' | 'retired' | 'cancelled' | 'neutral';

const STATUS_MAP: Record<string, { tone: StatusTone; Icon: typeof Activity }> = {
  'эксплуатируется': { tone: 'active', Icon: Activity },
  'в разработке': { tone: 'development', Icon: Wrench },
  'снята с эксплуатации': { tone: 'retired', Icon: Archive },
  'отменена': { tone: 'cancelled', Icon: XCircle },
};


export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const meta = STATUS_MAP[status] ?? { tone: 'neutral' as const, Icon: Activity };
  const { tone, Icon } = meta;
  return (
    <span className={`status-badge status-badge--${tone} ${className}`.trim()}>
      <Icon size={14} aria-hidden="true" />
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
