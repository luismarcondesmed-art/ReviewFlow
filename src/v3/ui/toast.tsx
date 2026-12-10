import { createContext, type ReactNode, use, useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

// "Undo instead of confirm": actions happen at once and a toast offers to revert them for a few seconds.

export interface ToastInput { message: string; undo?: () => void; durationMs?: number }
interface Toast extends ToastInput { id: number }

const ToastContext = createContext<(toast: ToastInput) => void>(() => {});

export const useToast = () => use(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const next = useRef(0);
  const show = useCallback((input: ToastInput) => { next.current += 1; setToast({ ...input, id: next.current }); }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(t => (t?.id === toast.id ? null : t)), toast.durationMs ?? 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div className="rf-toasts" aria-live="polite">
        {toast && (
          <div className="rf-toast" key={toast.id}>
            <span>{toast.message}</span>
            {toast.undo && (
              <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>
                <Icon name="undo" size={16} /> Desfazer
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
