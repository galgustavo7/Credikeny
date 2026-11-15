import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error';
  text: string;
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;

  const isError = toast.type === 'error';
  return (
    <div
      role="status"
      className={`fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-50 max-w-md flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-xl transition-all duration-150 ${
        isError
          ? 'bg-white dark:bg-[#111619] border-red-200 dark:border-red-900/70 text-red-900 dark:text-red-200'
          : 'bg-slate-900 dark:bg-[#111619] border-slate-800 dark:border-cyan-500/30 text-white'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" aria-hidden="true" />
      )}
      <p className="text-sm leading-snug flex-1">{toast.text}</p>
      <button
        type="button"
        onClick={onDismiss}
        className={`p-1 rounded-lg hover:opacity-80 ${isError ? 'text-red-500 dark:text-red-400' : 'text-slate-400'}`}
        aria-label="Cerrar notificación"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
