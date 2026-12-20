import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { AlertTriangle, X } from 'lucide-react'
import { Toolbar } from './Toolbar'
import { useAppStore } from '@renderer/stores/useAppStore'

export function AppShell(): React.JSX.Element {
  const info = useAppStore((state) => state.info)
  const [dismissedRecovery, setDismissedRecovery] = useState(false)
  const showRecovery = Boolean(info?.storeRecovered && !dismissedRecovery)

  return (
    <div className="app-shell">
      <Toolbar />
      {showRecovery ? (
        <div className="recovery-banner" role="alert">
          <AlertTriangle size={17} aria-hidden="true" />
          <div>
            <strong>Your workspace file could not be read, so Bingo opened a fresh sample workspace.</strong>
            <span>
              Nothing was deleted. The unreadable original was preserved at{' '}
              <code>{info?.corruptBackupPath ?? 'a .corrupt backup next to workspace.json'}</code>. You can inspect or
              restore it from that file before continuing.
            </span>
          </div>
          <button type="button" aria-label="Dismiss workspace recovery notice" onClick={() => setDismissedRecovery(true)}>
            <X size={16} />
          </button>
        </div>
      ) : null}
      <main className="workspace">
        <Outlet />
      </main>
    </div>
  )
}
