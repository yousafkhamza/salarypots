import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { ToastContext, type ToastOptions } from './toast-context';

interface ActiveToast extends ToastOptions {
  id: number;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback((options: ToastOptions) => {
    if (timer.current) clearTimeout(timer.current);
    counter.current += 1;
    setToast({ ...options, id: counter.current });
    timer.current = setTimeout(() => setToast(null), options.durationMs ?? (options.action ? 6000 : 3200));
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4" aria-live="polite" role="status">
        {toast && (
          <div key={toast.id} className="anim-toast pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-lg">
            {toast.tone === 'success' && <Icon name="check" size={18} className="shrink-0 text-brand-200" />}
            {toast.tone === 'error' && <Icon name="alert" size={18} className="shrink-0 text-red-300" />}
            <p className="flex-1 text-[15px]">{toast.message}</p>
            {toast.action && (
              <button
                type="button"
                className="min-h-11 rounded-lg px-3 text-[15px] font-semibold text-brand-200 hover:bg-white/10"
                onClick={() => {
                  toast.action?.onClick();
                  dismiss();
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
