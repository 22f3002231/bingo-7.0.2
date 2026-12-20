import { useState, type ReactNode } from 'react'
import { ExternalLink, LoaderCircle } from 'lucide-react'
import {
  getOriginalLink,
  type OriginalExternalLinkKey
} from '@shared/originalLinks'
import { errorMessage } from '@renderer/lib/errors'
import { cx } from '@renderer/lib/cx'
import { notify } from '@renderer/stores/useUiStore'

interface OriginalLinkButtonProps {
  linkKey: OriginalExternalLinkKey
  children?: ReactNode
  className?: string
}

/**
 * Opens an allowlisted original destination in the system browser. No URL is
 * accepted from the DOM: the preload/main pair receives only the fixed key.
 */
export function OriginalLinkButton({ linkKey, children, className }: OriginalLinkButtonProps): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const link = getOriginalLink(linkKey)
  const label = children ?? link?.label ?? linkKey

  const open = async (): Promise<void> => {
    if (!link) {
      notify('That original external link is no longer configured.', 'error')
      return
    }
    setBusy(true)
    try {
      await window.bingo.app.openExternal(linkKey)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (!link) return <></>
  const host = new URL(link.url).hostname
  return (
    <button
      type="button"
      className={cx('original-link-btn', `original-link-${linkKey}`, className)}
      onClick={() => void open()}
      disabled={busy}
      title={`${link.label} — opens ${host} in your default browser`}
      aria-label={`${link.label} — opens ${host} in your default browser`}
    >
      {busy ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : null}
      <span>{label}</span>
      <ExternalLink size={13} aria-hidden="true" />
    </button>
  )
}
