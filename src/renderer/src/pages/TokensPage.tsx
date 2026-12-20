import { useState } from 'react'
import {
  Check,
  CheckCheck,
  Globe2,
  KeyRound,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Zap
} from 'lucide-react'
import { BOOKING_METHODS } from '@shared/constants'
import type { BookingMethodId } from '@shared/schemas'
import { PageHeader } from '@renderer/components/PageHeader'
import { OriginalLinkButton } from '@renderer/components/OriginalLinkButton'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { Badge } from '@renderer/components/ui/Badge'
import { Button } from '@renderer/components/ui/Button'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { formatTime, pluralize } from '@renderer/lib/format'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

const METHOD_META: Record<
  BookingMethodId,
  { index: string; tone: string; icon: typeof Globe2; note: string }
> = {
  web: {
    index: '01',
    tone: 'web',
    icon: Globe2,
    note: 'Browser-style session path. No Chrome profile, extension or cookie is touched by this rewrite.'
  },
  app: {
    index: '02',
    tone: 'app',
    icon: Smartphone,
    note: 'Mobile-style path. There is no phone app, QR pairing or pairing server in the offline edition.'
  },
  app_premium: {
    index: '03',
    tone: 'premium',
    icon: Sparkles,
    note: 'Premium method preview. The readiness badge is a local label; no paid service is contacted.'
  },
  tls: {
    index: '04',
    tone: 'tls',
    icon: Zap,
    note: 'Direct-path preview. No TLS client, sensor, proxy or remote endpoint is opened.'
  }
}

export function TokensPage(): React.JSX.Element {
  usePageTitle('Bingo · Tokens')
  const tokens = useAppStore((state) => state.data?.tokens ?? [])
  const [checking, setChecking] = useState<BookingMethodId | 'all' | null>(null)

  const readyCount = tokens.filter((token) => token.status === 'ready').length

  const checkOne = async (method: BookingMethodId): Promise<void> => {
    setChecking(method)
    try {
      await window.bingo.tokens.check(method)
      const info = BOOKING_METHODS.find((item) => item.id === method)
      notify(`${info?.name ?? method} local readiness check passed.`)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setChecking(null)
    }
  }

  const checkAll = async (): Promise<void> => {
    setChecking('all')
    try {
      await window.bingo.tokens.checkAll()
      notify('All four offline method checks passed.')
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setChecking(null)
    }
  }

  return (
    <div className="page tokens-page">
      <PageHeader
        icon={KeyRound}
        title="Tokens"
        actions={
          <>
            <Badge tone="green">
              <Check size={12} aria-hidden="true" />
              {readyCount}/{BOOKING_METHODS.length} ready locally
            </Badge>
            <Button variant="secondary" size="sm" onClick={() => void checkAll()} loading={checking === 'all'} disabled={checking !== null}>
              <CheckCheck size={15} />
              Check all
            </Button>
          </>
        }
      />

      <div className="page-scroll">
        <div className="privacy-strip">
          <ShieldCheck size={17} aria-hidden="true" />
          <div>
            <strong>Readiness labels, not live session tokens.</strong>
            <span>
              The original Bingo app can acquire browser or server tokens. This readable rewrite deliberately cannot.
              Each check below confirms only that the offline booking simulation for that method is ready.
            </span>
          </div>
        </div>

        <div className="token-external-panel">
          <div className="token-external-copy">
            <span className="eyebrow">Original help &amp; APK links</span>
            <h3>Open the original token help links</h3>
            <p>
              These buttons open the original destinations in your default browser. The APK is hosted by a third-party
              file service and is neither bundled nor checked by this rewrite; the token cards below remain local-only.
            </p>
          </div>
          <div className="token-external-actions" role="group" aria-label="Original token help and download links">
            <OriginalLinkButton linkKey="whatsappChannel">WhatsApp</OriginalLinkButton>
            <OriginalLinkButton linkKey="telegramChannel">Telegram</OriginalLinkButton>
            <OriginalLinkButton linkKey="liveTokenApk">Download APK</OriginalLinkButton>
          </div>
        </div>

        <div className="live-disabled-strip">
          <span><ShieldCheck size={14} aria-hidden="true" /> Live browser/token adapter (disabled):</span>
          <IntegrationActionButton actionKey="browser.chrome.launch">Launch Chrome</IntegrationActionButton>
          <IntegrationActionButton actionKey="irctc.tokens.capture">Capture live tokens</IntegrationActionButton>
          <IntegrationActionButton actionKey="irctc.phone.pair">Pair phone</IntegrationActionButton>
        </div>

        <div className="tokens-summary-strip">
          <div>
            <span className="tokens-summary-number">{String(readyCount).padStart(2, '0')}</span>
            <span>ready methods</span>
          </div>
          <div>
            <span className="tokens-summary-number">{String(BOOKING_METHODS.length - readyCount).padStart(2, '0')}</span>
            <span>waiting for a local check</span>
          </div>
          <div>
            <span className="tokens-summary-number">0</span>
            <span>network connections made</span>
          </div>
        </div>

        <div className="token-grid">
          {BOOKING_METHODS.map((method) => {
            const meta = METHOD_META[method.id]
            const Icon = meta.icon
            const token = tokens.find((item) => item.method === method.id)
            const ready = token?.status === 'ready'
            const isChecking = checking === method.id
            return (
              <article key={method.id} className={`token-card token-card-${meta.tone}`}>
                <div className="token-card-top">
                  <span className="token-index">{meta.index}</span>
                  <span className="token-icon">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <Badge tone={ready ? 'green' : 'gray'}>{ready ? 'Ready locally' : 'Not checked'}</Badge>
                </div>
                <div className="token-card-body">
                  <span className="token-kicker">Method readiness</span>
                  <h2>{method.name}</h2>
                  <p>{meta.note}</p>
                </div>
                <div className="token-card-foot">
                  <div>
                    <span>Last local check</span>
                    <strong>{formatTime(token?.lastCheckedAt)}</strong>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void checkOne(method.id)}
                    disabled={checking !== null}
                  >
                    {isChecking ? <LoaderCircle size={14} className="spin" /> : <RefreshCw size={14} />}
                    Check locally
                  </Button>
                </div>
              </article>
            )
          })}
        </div>

        <div className="token-help">
          <h3>How the cards work</h3>
          <ol>
            <li><strong>Pick a method in the compact booking window.</strong> Each one follows the same offline simulation.</li>
            <li><strong>“Check locally” only updates a local readiness label.</strong> It never opens a browser, socket, QR code or token store.</li>
            <li><strong>{pluralize(BOOKING_METHODS.length, 'method')} are available in this rewrite.</strong> Premium preview does not unlock or lock any network capability, because none exists.</li>
          </ol>
        </div>

      </div>
    </div>
  )
}
