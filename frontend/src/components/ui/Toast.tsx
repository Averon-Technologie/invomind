import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

interface ToastContextValue {
  notifySuccess: (text: string) => void;
  notifyError: (text: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const push = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  const notifySuccess = useCallback((text: string) => push('success', text), [push]);
  const notifyError = useCallback((text: string) => push('error', text), [push]);

  return (
    <ToastContext.Provider value={{ notifySuccess, notifyError }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex max-w-md flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-ink shadow-sm"
          >
            {t.type === 'success' ? (
              <CheckCircle2 size={16} strokeWidth={1.5} className="shrink-0 text-ink-3" />
            ) : (
              <AlertCircle size={16} strokeWidth={1.5} className="shrink-0 text-signal-bad" />
            )}
            <span className="flex-1">{t.text}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="text-ink-3 hover:text-ink"
              aria-label="Dismiss"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
