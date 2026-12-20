import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Database,
  ExternalLink,
  Gauge,
  Info,
  Power,
  RefreshCcw,
  Settings as SettingsIcon,
  ShieldCheck
} from 'lucide-react'
import { PageHeader } from '@renderer/components/PageHeader'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { Badge } from '@renderer/components/ui/Badge'
import { Button } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/Modal'
import { Switch } from '@renderer/components/ui/Switch'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

type ConfirmState = 'reset' | null

export function SettingsPage(): React.JSX.Element {
  usePageTitle('Bingo · Settings')
  const navigate = useNavigate()
  const data = useAppStore((state) => state.data!)
  const info = useAppStore((state) => state.info!)
  const setData = useAppStore((state) => state.setData)
  const [confirm, setConfirm] = useState<ConfirmState>(null)
  const [busy, setBusy] = useState(false)
  const [fastBusy, setFastBusy] = useState(false)

  const setFastMode = async (fastMode: boolean): Promise<void> => {
    setFastBusy(true)
    try {
      await window.bingo.settings.update({ fastMode })
      notify(fastMode ? 'Fast simulation enabled.' : 'Normal simulation timing restored.', 'info')
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setFastBusy(false)
    }
  }

  const openDataFolder = async (): Promise<void> => {
    try {
      await window.bingo.app.openDataFolder()
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  const confirmAction = async (): Promise<void> => {
    if (!confirm) return
    setBusy(true)
    try {
      const next = await window.bingo.data.reset()
      setData(next)
      notify('Workspace reset to the sample data.')
      setConfirm(null)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page settings-page">
      <PageHeader
        icon={SettingsIcon}
        title="Settings"
        actions={<Button variant="secondary" size="sm" onClick={() => navigate('/transfer')}>Export / Import</Button>}
      />

      <div className="page-scroll settings-scroll">
        <div className="settings-grid">
          <section className="settings-card">
            <div className="settings-card-head">
              <span className="settings-icon"><Gauge size={19} /></span>
              <div>
                <h2>Simulation</h2>
                <p>Control how long the local booking rehearsal pauses between stages.</p>
              </div>
            </div>
            <div className="settings-row">
              <div>
                <strong>Fast simulation</strong>
                <span>Normal waits are 850 ms for search and 900 ms for confirmation. Fast mode uses 120 ms for both.</span>
              </div>
              <Switch
                checked={data.settings.fastMode}
                onChange={(checked) => void setFastMode(checked)}
                label="Fast simulation"
                disabled={fastBusy}
              />
            </div>
            <div className="settings-row">
              <div>
                <strong>Booking engine</strong>
                <span>All four methods share one deterministic offline state machine. No network capability exists in the renderer.</span>
              </div>
              <Badge tone="green">Offline</Badge>
            </div>
            <div className="settings-links">
              <button type="button" onClick={() => navigate('/tokens')}>Token centre</button>
              <button type="button" onClick={() => navigate('/integrations')}>Original live tools</button>
              <button type="button" onClick={() => navigate('/vault')}>Vault (disabled)</button>
              <button type="button" onClick={() => navigate('/guide')}>Guide &amp; safety</button>
              <button type="button" onClick={() => navigate('/premium')}>Premium preview</button>
              <button type="button" onClick={() => navigate('/pnr-ai')}>PNR AI parser</button>
              <IntegrationActionButton actionKey="platform.activation.validate" className="settings-link-action">
                Validate with server
              </IntegrationActionButton>
              <IntegrationActionButton actionKey="platform.updates.check" className="settings-link-action">
                Check updates
              </IntegrationActionButton>
              <IntegrationActionButton actionKey="browser.profiles.clean" className="settings-link-action">
                Clean browser profiles
              </IntegrationActionButton>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-head">
              <span className="settings-icon settings-icon-green"><Database size={19} /></span>
              <div>
                <h2>Local workspace</h2>
                <p>Your data lives in a JSON document under Electron’s per-user data folder. No cloud sync exists.</p>
              </div>
            </div>
            <div className="settings-path">
              <span>Data folder</span>
              <code>{info.userDataPath}</code>
            </div>
            <div className="settings-stats">
              <div><strong>{data.tickets.length}</strong><span>tickets</span></div>
              <div><strong>{data.profiles.length}</strong><span>profiles</span></div>
              <div><strong>{data.payments.length}</strong><span>payment labels</span></div>
              <div><strong>{data.proxies.length}</strong><span>IP routes</span></div>
              <div><strong>{data.history.length}</strong><span>history entries</span></div>
            </div>
            <div className="settings-card-foot">
              <Button variant="secondary" size="sm" onClick={() => void openDataFolder()}>
                <ExternalLink size={14} />
                Open data folder
              </Button>
              <Button variant="danger" size="sm" onClick={() => setConfirm('reset')}>
                <RefreshCcw size={14} />
                Reset workspace
              </Button>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-head">
              <span className="settings-icon settings-icon-pink"><Info size={19} /></span>
              <div>
                <h2>About Bingo</h2>
                <p>A free, offline-first Electron + React practice workspace.</p>
              </div>
            </div>
            <dl className="settings-key-values settings-about-list">
              <div><dt>App version</dt><dd>{info.version} · {info.isPackaged ? 'packaged build' : 'development build'}</dd></div>
              <div><dt>Edition</dt><dd>Free product build · no licence key required</dd></div>
              <div><dt>Electron</dt><dd className="mono-cell">{info.electron}</dd></div>
              <div><dt>Chromium</dt><dd className="mono-cell">{info.chrome}</dd></div>
              <div><dt>Node</dt><dd className="mono-cell">{info.node}</dd></div>
              <div><dt>Platform</dt><dd className="mono-cell">{info.platform}</dd></div>
            </dl>
            <div className="settings-about-note">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>
                Offline simulation only. This rewrite does not book real tickets, capture real tokens, operate real
                browsers, contact IRCTC or charge payments.
              </span>
            </div>
            <div className="settings-card-foot">
              <Button variant="dark" size="sm" onClick={() => void window.bingo.app.quit()}>
                <Power size={14} />
                Quit Bingo
              </Button>
              <span className="settings-version">v{info.version}</span>
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title="Reset the local workspace?"
        message="All saved tickets, local profiles, demo payment labels, proxy routes and booking history will be replaced with the original sample workspace. This cannot be undone."
        confirmLabel="Reset workspace"
        danger
        busy={busy}
        onConfirm={() => void confirmAction()}
        onClose={() => { if (!busy) setConfirm(null) }}
      />
    </div>
  )
}
