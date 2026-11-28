'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ToastTone = 'info' | 'success' | 'emergency';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 6500);
    },
    [dismissToast],
  );

  const value = useMemo<ToastContextValue>(
    () => ({ pushToast, dismissToast }),
    [pushToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-20 right-4 z-[var(--eh-z-toast)] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 lg:bottom-4"
      >
        {toasts.map((toast) => {
          const tone = toast.tone ?? 'info';
          return (
            <div
              key={toast.id}
              role={tone === 'emergency' ? 'alert' : 'status'}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-panel border p-4 shadow-elevated',
                tone === 'emergency'
                  ? 'border-emergency-red/30 bg-emergency-soft text-navy-brand'
                  : 'border-border-hairline bg-clinical-white text-navy-brand',
              )}
            >
              {tone === 'success' && (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
              )}
              {tone === 'info' && (
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
              )}
              {tone === 'emergency' && (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-emergency-red" aria-hidden="true" />
              )}

              <div className="min-w-0 flex-1">
                <p className="text-body-sm font-semibold">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-caption text-ink-secondary">
                    {toast.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-editorial text-ink-muted hover:bg-ivory-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider.');
  }
  return ctx;
}
