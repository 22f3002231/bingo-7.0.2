import { useState } from 'react'
import {
  Check,
  Crown,
  Layers3,
  ShieldCheck,
  Sparkles,
  TimerReset,
  Zap
} from 'lucide-react'
import { PageHeader } from '@renderer/components/PageHeader'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { Badge } from '@renderer/components/ui/Badge'
import { Button } from '@renderer/components/ui/Button'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

const FEATURES = [
  {
    icon: Sparkles,
    title: 'App Premium path',
    copy: 'Show the premium method card in the compact booking window. It runs the same local simulation as every other method.'
  },
  {
    icon: Layers3,
    title: 'Multiple booking windows',
    copy: 'Open up to eight compact practice windows at once. Each one is an independent local state machine.'
  },
  {
    icon: TimerReset,
    title: 'Fast simulation',
    copy: 'Shorten the built-in search and confirmation waits from under a second to roughly a tenth of a second.'
  },
  {
    icon: Zap,
    title: 'PNR AI draft helper',
    copy: 'Turn a plain-English trip sentence into a draft with the deterministic local parser. No chat provider is involved.'
  }
]

export function PremiumPage(): React.JSX.Element {
  usePageTitle('Bingo · Premium Pass')
  const data = useAppStore((state) => state.data!)
  const [busy, setBusy] = useState(false)
  const active = data.settings.premiumPreview

  const togglePreview = async (): Promise<void> => {
    setBusy(true)
    try {
      await window.bingo.premium.setPreview(!active)
      notify(
        !active
          ? 'Premium preview is active on this device. No payment was taken.'
          : 'Premium preview turned off. Core features remain available.',
        'info'
      )
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page premium-page">
      <PageHeader
        icon={Crown}
        title="Premium Pass"
        actions={<Badge tone={active ? 'green' : 'amber'}>{active ? 'Preview active' : 'Local preview'}</Badge>}
      />

      <div className="page-scroll">
        <section className={`premium-hero${active ? ' is-active' : ''}`}>
          <div className="premium-hero-copy">
            <span className="premium-eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              Offline rewrite edition
            </span>
            <h2>{active ? 'Premium preview is on.' : 'Try the Premium preview — no payment, no server.'}</h2>
            <p>
              In the original app, this area showed paid daily passes. This rewrite has no billing backend and no paid
              tier. The preview below only turns on the badge and premium styling so you can see the entitlement UI.
              Every core feature is already available without it.
            </p>
            <div className="premium-hero-actions">
              <Button
                variant={active ? 'secondary' : 'primary'}
                loading={busy}
                onClick={() => void togglePreview()}
                className="premium-toggle-btn"
              >
                <Crown size={16} />
                {active ? 'Turn preview off' : 'Start local preview'}
              </Button>
              <IntegrationActionButton
                actionKey="platform.pass.purchase"
                className="btn btn-secondary btn-md premium-live-btn"
              >
                Purchase pass (disabled)
              </IntegrationActionButton>
              <span className="premium-legal">
                <ShieldCheck size={14} aria-hidden="true" /> No checkout, auto-renewal or network call
              </span>
            </div>
          </div>
          <div className="premium-pass-art" aria-hidden="true">
            <span className="premium-pass-orb premium-pass-orb-one" />
            <span className="premium-pass-orb premium-pass-orb-two" />
            <div className="premium-pass-card">
              <div className="premium-pass-card-top">
                <span>BINGO PASS</span>
                <Crown size={22} />
              </div>
              <strong>PREMIUM</strong>
              <div className="premium-pass-card-bottom">
                <span>Local preview</span>
                <span>{active ? 'ACTIVE' : 'STANDBY'}</span>
              </div>
            </div>
          </div>
        </section>

        <div className="premium-status-row">
          <div>
            <span>Current plan</span>
            <strong>{active ? 'Premium preview' : 'Offline workspace'}</strong>
          </div>
          <div>
            <span>Valid until</span>
            <strong>{active ? 'Until you turn it off' : 'No expiry'}</strong>
          </div>
          <div>
            <span>Amount charged</span>
            <strong>₹0 · never</strong>
          </div>
          <div>
            <span>Preview price</span>
            <strong>₹0 · local only</strong>
          </div>
        </div>

        <div className="premium-feature-grid">
          {FEATURES.map((feature) => {
            const Icon = feature.icon
            return (
              <article key={feature.title} className="premium-feature-card">
                <span className="premium-feature-icon">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.copy}</p>
                <span className="premium-feature-check">
                  <Check size={14} aria-hidden="true" />
                  Available without the preview
                </span>
              </article>
            )
          })}
        </div>

        <div className="inline-note premium-footnote">
          The original app’s plans, limits and payment flow are not reproduced here. This page demonstrates the visual
          state only. Nothing on it charges money, starts a trial timer or contacts a payment or account service.
        </div>
      </div>
    </div>
  )
}
