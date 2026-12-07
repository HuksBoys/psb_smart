import { useSpk } from '../context/SpkContext';
import { Icon } from './Icon';

export function ToastStack() {
  const { toasts, dismissToast, navigate } = useSpk();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifikasi sistem"
      className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const iconName =
          toast.tone === 'success'
            ? 'check_circle'
            : toast.tone === 'warning'
            ? 'warning'
            : toast.tone === 'error'
            ? 'error'
            : 'info';

        const iconColor =
          toast.tone === 'success'
            ? 'text-primary'
            : toast.tone === 'warning'
            ? 'text-tertiary'
            : toast.tone === 'error'
            ? 'text-on-error-container'
            : 'text-on-secondary-container';

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 rounded-xl bg-surface-container-low border border-outline-variant px-4 py-3 shadow-lg text-on-surface"
          >
            <Icon name={iconName} filled className={`text-[18px] mt-0.5 shrink-0 ${iconColor}`} />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <p className="font-body text-body-sm text-on-surface leading-relaxed">
                {toast.message}
              </p>
              {toast.actionLabel && toast.actionRoute && (
                <button
                  type="button"
                  onClick={() => {
                    navigate(toast.actionRoute!);
                    dismissToast(toast.id);
                  }}
                  className="self-start font-label text-label-md text-primary hover:underline"
                >
                  {toast.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="text-on-surface-variant hover:text-on-surface p-0.5 rounded-md transition-colors"
            >
              <Icon name="close" className="text-[16px]" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
