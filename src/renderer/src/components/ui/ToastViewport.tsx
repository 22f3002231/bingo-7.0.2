import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useUiStore } from '@renderer/stores/useUiStore'

export function ToastViewport(): React.JSX.Element {
  const toasts = useUiStore((state) => state.toasts)
  const dismiss = useUiStore((state) => state.dismiss)

  return (
    <div className="toast-viewport" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertCircle : Info
        return (
          <div key={toast.id} className={`toast toast-${toast.tone}`} role="status">
            <Icon size={17} aria-hidden="true" />
            <span>{toast.message}</span>
            <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(toast.id)}>
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
