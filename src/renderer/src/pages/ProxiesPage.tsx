import { useState, type FormEvent } from 'react'
import {
  Activity,
  Globe2,
  LockKeyhole,
  Network,
  Plus,
  Route,
  ShieldCheck,
  Trash2
} from 'lucide-react'
import { PROXY_PROTOCOLS } from '@shared/constants'
import { ProxyInputSchema } from '@shared/schemas'
import type { ProxyInput, ProxyProtocol, ProxyRecord } from '@shared/schemas'
import { PageHeader } from '@renderer/components/PageHeader'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { Badge } from '@renderer/components/ui/Badge'
import { Button, IconButton } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/Modal'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { formatTime, pluralize } from '@renderer/lib/format'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

type ProxyForm = {
  label: string
  protocol: Exclude<ProxyProtocol, 'DIRECT'>
  host: string
  port: string
}

const EMPTY_FORM: ProxyForm = { label: '', protocol: 'HTTP', host: '', port: '8080' }

export function ProxiesPage(): React.JSX.Element {
  usePageTitle('Bingo · Proxies')
  const proxies = useAppStore((state) => state.data?.proxies ?? [])
  const [form, setForm] = useState<ProxyForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [checkingId, setCheckingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<ProxyRecord | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  const update = <K extends keyof ProxyForm>(key: K, value: ProxyForm[K]): void => {
    setForm((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => ({ ...previous, [key]: '' }))
    if (formError) setFormError(null)
  }

  const addProxy = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    const candidate = {
      label: form.label.trim(),
      protocol: form.protocol,
      host: form.host.trim(),
      port: form.port.trim() === '' ? 0 : Number(form.port)
    }
    const parsed = ProxyInputSchema.safeParse(candidate)
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        if (!next[key]) next[key] = issue.message
      }
      setErrors(next)
      setFormError('Check the proxy details.')
      return
    }
    setAdding(true)
    try {
      await window.bingo.proxies.create(parsed.data as ProxyInput)
      notify(`Added proxy route “${parsed.data.label}”.`)
      setForm(EMPTY_FORM)
      setErrors({})
      setFormError(null)
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setAdding(false)
    }
  }

  const testProxy = async (proxy: ProxyRecord): Promise<void> => {
    setCheckingId(proxy.id)
    try {
      const result = await window.bingo.proxies.test(proxy.id)
      notify(result.message ?? 'Proxy syntax checked locally.', result.ok ? 'success' : 'error')
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setCheckingId(null)
    }
  }

  const removeProxy = async (): Promise<void> => {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await window.bingo.proxies.remove(deleting.id)
      notify(`Removed proxy route “${deleting.label}”.`)
      setDeleting(null)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="page proxies-page">
      <PageHeader
        icon={Network}
        title="Proxies"
        actions={<Badge tone="purple">{pluralize(proxies.length, 'route')}</Badge>}
      />

      <div className="page-scroll">
        <div className="privacy-strip">
          <ShieldCheck size={17} aria-hidden="true" />
          <div>
            <strong>Proxy routes are stored for the workflow, never dialled.</strong>
            <span>
              Adding a host and pressing “Test” validates syntax on this device. No DNS lookup, proxy handshake or
              outbound connection is attempted. <strong>Home IP</strong> is the built-in direct option.
            </span>
          </div>
        </div>

        <div className="live-disabled-strip">
          <span><ShieldCheck size={14} aria-hidden="true" /> Live network adapter (disabled):</span>
          <IntegrationActionButton actionKey="network.proxy.test_live">Test live</IntegrationActionButton>
          <IntegrationActionButton actionKey="network.proxy.rotate">Rotate proxy</IntegrationActionButton>
          <IntegrationActionButton actionKey="network.proxy.switch_ip">Switch IP</IntegrationActionButton>
          <IntegrationActionButton actionKey="network.tls.request">Send TLS request</IntegrationActionButton>
        </div>

        <form className="entry-card proxy-entry-card" onSubmit={(event) => void addProxy(event)} noValidate>
          <div className="entry-fields proxy-entry-fields">
            <div className={`field${errors.label ? ' has-error' : ''}`}>
              <label className="field-label" htmlFor="proxy-label">NAME</label>
              <input
                id="proxy-label"
                className="control"
                placeholder="e.g. Mumbai-1, Datacenter EU…"
                value={form.label}
                onChange={(event) => update('label', event.target.value)}
                maxLength={40}
                autoComplete="off"
              />
              {errors.label ? <span className="field-error">{errors.label}</span> : null}
            </div>
            <div className="field">
              <label className="field-label" htmlFor="proxy-protocol">PROTOCOL</label>
              <select
                id="proxy-protocol"
                className="control"
                value={form.protocol}
                onChange={(event) => update('protocol', event.target.value as ProxyForm['protocol'])}
              >
                {PROXY_PROTOCOLS.filter((protocol) => protocol !== 'DIRECT').map((protocol) => (
                  <option key={protocol} value={protocol}>{protocol}</option>
                ))}
              </select>
            </div>
            <div className={`field${errors.host ? ' has-error' : ''}`}>
              <label className="field-label" htmlFor="proxy-host">HOST</label>
              <input
                id="proxy-host"
                className="control"
                placeholder="proxy.example.invalid"
                value={form.host}
                onChange={(event) => update('host', event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
              {errors.host ? <span className="field-error">{errors.host}</span> : null}
            </div>
            <div className={`field proxy-port-field${errors.port ? ' has-error' : ''}`}>
              <label className="field-label" htmlFor="proxy-port">PORT</label>
              <input
                id="proxy-port"
                className="control"
                type="number"
                min={1}
                max={65535}
                value={form.port}
                onChange={(event) => update('port', event.target.value)}
              />
              {errors.port ? <span className="field-error">{errors.port}</span> : null}
            </div>
            <Button type="submit" loading={adding} disabled={adding}>
              <Plus size={16} />
              Add proxy
            </Button>
          </div>
          <div className="entry-card-foot">
            <span><LockKeyhole size={13} aria-hidden="true" /> Credentials are not collected in this offline rewrite.</span>
            {formError ? <span className="inline-error" role="alert">{formError}</span> : null}
          </div>
        </form>

        <div className="list-heading">
          <div>
            <h2>All Proxies</h2>
            <Badge tone="purple">{proxies.length}</Badge>
          </div>
          <span>Syntax checks only · no network</span>
        </div>

        <div className="table-shell">
          <table className="data-table management-table">
            <thead>
              <tr>
                <th className="col-index">#</th>
                <th>Name</th>
                <th>Protocol</th>
                <th>Host</th>
                <th>Port</th>
                <th>Last local check</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {proxies.length === 0 ? (
                <tr>
                  <td colSpan={7}><div className="table-empty">No proxies yet. Add one above to begin.</div></td>
                </tr>
              ) : (
                proxies.map((proxy, index) => (
                  <tr key={proxy.id}>
                    <td className="col-index">{index + 1}</td>
                    <td>
                      <div className="identity-cell">
                        <span className="identity-avatar identity-avatar-square">
                          {proxy.protocol === 'DIRECT' ? <Globe2 size={16} /> : <Route size={16} />}
                        </span>
                        <div>
                          <strong>{proxy.label}</strong>
                          {proxy.isSystem ? <span>Built-in direct option</span> : null}
                        </div>
                      </div>
                    </td>
                    <td><Badge tone={proxy.protocol === 'DIRECT' ? 'green' : 'teal'}>{proxy.protocol}</Badge></td>
                    <td className="mono-cell">{proxy.protocol === 'DIRECT' ? 'local' : proxy.host}</td>
                    <td className="mono-cell">{proxy.protocol === 'DIRECT' ? '—' : proxy.port}</td>
                    <td>{proxy.lastCheckedAt ? formatTime(proxy.lastCheckedAt) : 'Not checked yet'}</td>
                    <td className="col-actions">
                      <div className="row-actions">
                        <IconButton
                          size="sm"
                          label={`Check syntax for ${proxy.label}`}
                          onClick={() => void testProxy(proxy)}
                          disabled={checkingId === proxy.id}
                        >
                          <Activity size={15} />
                        </IconButton>
                        {proxy.isSystem ? (
                          <span className="locked-action" title="Home IP is built in and cannot be removed">
                            <LockKeyhole size={14} aria-hidden="true" />
                          </span>
                        ) : (
                          <IconButton
                            size="sm"
                            tone="danger"
                            label={`Delete proxy ${proxy.label}`}
                            onClick={() => setDeleting(proxy)}
                          >
                            <Trash2 size={15} />
                          </IconButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this proxy route?"
        message={deleting ? `“${deleting.label}” will be removed from this workspace. Any saved ticket still using it must be changed first.` : ''}
        confirmLabel="Delete route"
        danger
        busy={deleteBusy}
        onConfirm={() => void removeProxy()}
        onClose={() => { if (!deleteBusy) setDeleting(null) }}
      />
    </div>
  )
}
