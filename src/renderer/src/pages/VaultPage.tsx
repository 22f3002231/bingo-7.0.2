import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  LockKeyhole,
  ShieldCheck,
  Unplug
} from 'lucide-react'
import { PageHeader } from '@renderer/components/PageHeader'
import { Badge } from '@renderer/components/ui/Badge'
import { Button } from '@renderer/components/ui/Button'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

export function VaultPage(): React.JSX.Element {
  usePageTitle('Bingo · Vault')
  const navigate = useNavigate()

  return (
    <div className="page vault-page">
      <PageHeader
        icon={LockKeyhole}
        title="Vault"
        subtitle="Original vault adapter · disabled gateway"
        actions={<Badge tone="amber">Gateway commented out</Badge>}
      />
      <div className="page-scroll">
        <div className="integration-status-strip">
          <Unplug size={18} aria-hidden="true" />
          <div>
            <strong>The original vault is wired here as disabled actions.</strong>
            <span>
              Create, unlock and reset call the same typed IPC gateway as Original Live Tools. The upstream is commented
              out, so each action throws before creating, reading, decrypting or deleting any vault file. No real
              credential is requested or stored on this page.
            </span>
          </div>
        </div>

        <div className="guide-grid">
          <section className="guide-card">
            <span className="eyebrow">Wired actions</span>
            <h2>Vault controls</h2>
            <p>
              These controls are intentionally non-working. They show the explicit gateway error when clicked and fall
              back to nothing.
            </p>
            <div className="guide-actions">
              <IntegrationActionButton actionKey="vault.create">Create vault</IntegrationActionButton>
              <IntegrationActionButton actionKey="vault.unlock">Unlock vault</IntegrationActionButton>
              <IntegrationActionButton actionKey="vault.reset">Reset vault</IntegrationActionButton>
            </div>
          </section>

          <section className="guide-card">
            <span className="eyebrow">Working local alternative</span>
            <h2>Encrypted local backup</h2>
            <p>
              The working Export / Import screen uses a separate, documented format: AES-256-GCM with scrypt, an
              8-character minimum password, and explicit merge/replace checks. It is not the original vault.
            </p>
            <div className="guide-actions">
              <Button variant="secondary" size="sm" onClick={() => navigate('/transfer')}>
                Open Export / Import
                <ArrowRight size={14} />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/integrations')}>
                All live tools
              </Button>
            </div>
          </section>

          <section className="guide-card">
            <span className="eyebrow">Intentionally omitted</span>
            <h2>Session recording</h2>
            <p>
              Session recording actions were removed from this rewrite at your request. There is no start/upload
              control, no hidden recording, and no remote upload endpoint in the live-tools catalogue.
            </p>
          </section>

          <section className="guide-card">
            <span className="eyebrow">Boundary</span>
            <h2>No silent fallback</h2>
            <p>
              If a vault action fails, Bingo reports the commented-out gateway and does not create a local vault,
              decrypt anything or silently substitute another provider. That is deliberate, not a missing error path.
            </p>
            <div className="guide-actions">
              <ShieldCheck size={16} aria-hidden="true" />
              <span className="field-hint">No network, file-vault or credential-handling code executes.</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
