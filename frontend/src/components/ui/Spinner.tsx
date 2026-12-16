import { Loader2 } from 'lucide-react';

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-2">
      <Loader2 size={16} strokeWidth={1.5} className="animate-spin text-ink-3" />
      <span>{label}</span>
    </div>
  );
}
