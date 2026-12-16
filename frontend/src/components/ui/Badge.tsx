import type { ReactNode } from 'react';
import { humanize } from '../../utils/format';

type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

// Status is shown as neutral text with a small dot. Success, warning and danger get colour.
const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-line-strong',
  info: 'bg-ink-3',
  success: 'bg-signal-ok',
  warning: 'bg-signal-warn',
  danger: 'bg-signal-bad',
};

export function statusTone(status: string): BadgeTone {
  const s = status.toLowerCase();
  if (['approved', 'erp_synced', 'passed', 'synced', 'completed', 'ok', 'no_duplicate', 'low'].includes(s)) {
    return 'success';
  }
  if (['failed', 'not_configured', 'validation_failed', 'rejected', 'confirmed_duplicate', 'critical', 'high', 'error'].includes(s)) {
    return 'danger';
  }
  if (
    [
      'pending',
      'pending_review',
      'in_review',
      'changes_requested',
      'corrections_requested',
      'passed_with_warnings',
      'possible_duplicate',
      'manual_investigation',
      'duplicate_flagged',
      'medium',
      'degraded',
    ].includes(s)
  ) {
    return 'warning';
  }
  if (['queued', 'ocr_processing', 'running', 'extracted', 'validated'].includes(s)) {
    return 'info';
  }
  return 'neutral';
}

export function Badge({
  children,
  tone,
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  const resolved = tone ?? (typeof children === 'string' ? statusTone(children) : 'neutral');
  const label =
    typeof children === 'string' && /^[a-z0-9_ -]+$/.test(children) ? humanize(children) : children;
  return (
    <span className={`inline-flex items-center gap-2 text-xs text-ink-2 ${className}`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASSES[resolved]}`} aria-hidden="true" />
      {label}
    </span>
  );
}
