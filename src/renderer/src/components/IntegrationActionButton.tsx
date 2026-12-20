import { useState, type ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'
import {
  getOriginalIntegrationAction,
  type OriginalIntegrationKey
} from '@shared/integrations'
import { errorMessage } from '@renderer/lib/errors'
import { notify } from '@renderer/stores/useUiStore'

interface IntegrationActionButtonProps {
  actionKey: OriginalIntegrationKey
  children?: ReactNode
  className?: string
}

/**
 * Contextual button for an original live action. It calls the same typed,
 * validated IPC path as Original Live Tools, whose gateway is disabled.
 * The rejected call is shown as an error toast; nothing external is attempted.
 */
export function IntegrationActionButton({
  actionKey,
  children,
  className = 'btn btn-secondary btn-sm'
}: IntegrationActionButtonProps): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const found = getOriginalIntegrationAction(actionKey)
  const label = children ?? found?.action.label ?? actionKey

  const run = async (): Promise<void> => {
    setBusy(true)
    try {
      await window.bingo.integrations.invoke(actionKey)
      notify(`“${found?.action.label ?? actionKey}” completed.`, 'success')
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      title={`${found?.action.detail ?? 'Original live action'} — upstream gateway is commented out`}
      onClick={() => void run()}
    >
      {busy ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : null}
      {label}
    </button>
  )
}
