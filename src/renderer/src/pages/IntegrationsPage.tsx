import { useState } from 'react'
import {
  ArrowUpRight,
  CheckCircle2,
  LoaderCircle,
  PlugZap,
  Unplug
} from 'lucide-react'
import {
  ORIGINAL_INTEGRATION_GROUPS,
  type OriginalIntegrationAction,
  type OriginalIntegrationGroup,
  type OriginalIntegrationKey
} from '@shared/integrations'
import { PageHeader } from '@renderer/components/PageHeader'
import { Badge } from '@renderer/components/ui/Badge'
import { usePageTitle } from '@renderer/hooks/usePageTitle'
import { useUiStore } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'

interface AttemptResult {
  key: string
  label: string
  group: string
  message: string
  failed: boolean
}

export function IntegrationsPage(): React.JSX.Element {
  usePageTitle('Bingo · Original live tools')
  const notify = useUiStore((state) => state.notify)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [result, setResult] = useState<AttemptResult | null>(null)

  const run = async (group: OriginalIntegrationGroup, action: OriginalIntegrationAction): Promise<void> => {
    setBusyKey(action.id)
    setResult(null)
    try {
      await window.bingo.integrations.invoke(action.id as OriginalIntegrationKey)
      const message = `“${action.label}” completed.`
      setResult({ key: action.id, label: action.label, group: group.title, message, failed: false })
      notify(message, 'success')
    } catch (error) {
      const message = errorMessage(error)
      setResult({ key: action.id, label: action.label, group: group.title, message, failed: true })
      notify(message, 'error')
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <div className="page integrations-page">
      <PageHeader
        icon={PlugZap}
        title="Original Live Tools"
        subtitle="Wired integration seams · upstream gateways commented out"
        actions={<Badge tone="amber">Gateways disabled</Badge>}
      />

      <div className="page-scroll">
        <div className="integration-status-strip">
          <Unplug size={18} aria-hidden="true" />
          <div>
            <strong>Every live action below is wired end-to-end to a disabled gateway stub.</strong>
            <span>
              Clicking a button sends a typed key through the sandboxed preload and IPC. The main-process gateway
              intentionally throws “unavailable — gateway commented out” before any browser, network, account, payment,
              proxy, update, vault or file operation can happen. No credentials are read or stored here.
            </span>
          </div>
        </div>

        {result ? (
          <div
            className={`integration-result ${result.failed ? 'is-error' : 'is-success'}`}
            role="alert"
            aria-live="assertive"
          >
            <span className="integration-result-icon">
              {result.failed ? <Unplug size={20} aria-hidden="true" /> : <CheckCircle2 size={20} aria-hidden="true" />}
            </span>
            <div>
              <span className="eyebrow">
                {result.failed ? 'Gateway unavailable · nothing was attempted' : 'Completed'}
              </span>
              <h2>
                {result.label} — {result.failed ? 'unavailable' : 'completed'}
              </h2>
              <p>{result.message}</p>
              <code>{result.group} · {result.key}</code>
            </div>
          </div>
        ) : null}

        <div className="integration-grid">
          {ORIGINAL_INTEGRATION_GROUPS.map((group, index) => (
            <section
              key={group.id}
              className="integration-card"
              aria-labelledby={`integration-group-${group.id}`}
            >
              <div className="integration-card-head">
                <span className="integration-index">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <h2 id={`integration-group-${group.id}`}>{group.title}</h2>
                  <p>{group.description}</p>
                </div>
                <Badge tone="amber">Commented out</Badge>
              </div>
              <div className="integration-action-grid">
                {group.actions.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    className={`integration-action${result?.key === action.id ? ' is-selected' : ''}`}
                    title={`${action.detail} — gateway is commented out`}
                    disabled={busyKey !== null}
                    onClick={() => void run(group, action)}
                  >
                    {busyKey === action.id ? (
                      <LoaderCircle size={15} className="spin" aria-hidden="true" />
                    ) : (
                      <PlugZap size={15} aria-hidden="true" />
                    )}
                    <span className="integration-action-copy">
                      <strong>{action.label}</strong>
                      <small>{action.detail}</small>
                    </span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>

        <p className="integration-footnote">
          Gateway endpoints are commented out in <code>src/main/integrations/originalIntegrations.ts</code>; the active
          endpoint map is empty. Uncommenting a URL alone does not implement a provider — each integration would also
          need an official, authorised adapter, credential/OTP handling, error mapping and its own safety review. The
          offline simulated booking workflow elsewhere in Bingo remains separate and unchanged.
        </p>
      </div>
    </div>
  )
}
