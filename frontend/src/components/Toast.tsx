import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;
        const styles =
          toast.type === 'success'
            ? 'border-emerald-200 bg-white text-emerald-800 dark:border-emerald-900/70 dark:bg-slate-900 dark:text-emerald-300'
            : toast.type === 'error'
              ? 'border-red-200 bg-white text-red-800 dark:border-red-900/70 dark:bg-slate-900 dark:text-red-300'
              : 'border-blue-200 bg-white text-blue-800 dark:border-blue-900/70 dark:bg-slate-900 dark:text-sky-300';
        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg ${styles}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
