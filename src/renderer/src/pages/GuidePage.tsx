import { useNavigate } from 'react-router-dom'
import { ArrowRight, BookOpen, ExternalLink, ShieldCheck } from 'lucide-react'
import { PageHeader } from '@renderer/components/PageHeader'
import { Badge } from '@renderer/components/ui/Badge'
import { Button } from '@renderer/components/ui/Button'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

export function GuidePage(): React.JSX.Element {
  usePageTitle('Bingo · Guide & safety')
  const navigate = useNavigate()

  return (
    <div className="page guide-page">
      <PageHeader
        icon={BookOpen}
        title="Guide & Safety"
        subtitle="Clean-room setup guide · vendor account/IP-rotation instructions not copied"
        actions={<Badge tone="teal">Safe local guide</Badge>}
      />
      <div className="page-scroll">
        <div className="privacy-strip">
          <ShieldCheck size={17} aria-hidden="true" />
          <div>
            <strong>This is a clean-room, offline guide.</strong>
            <span>
              The original vendor-only login/instructions pages are not copied here. This page keeps the useful setup
              guidance, points to the safe simulator, and explains which live adapters are intentionally disabled.
            </span>
          </div>
        </div>

        <div className="guide-grid">
          <section className="guide-card">
            <span className="eyebrow">Step 1</span>
            <h2>Use the offline workspace</h2>
            <p>
              Create a ticket draft, choose a saved local profile, a demo payment label and an IP label, then open the
              compact booking window. The booking engine is a practice state machine and never contacts a train,
              payment or account service.
            </p>
            <ul>
              <li>Ticket drafts, profiles and history stay in local JSON.</li>
              <li>Every generated PNR starts with <code>DEMO</code> and is not valid for travel.</li>
              <li>Encrypted backups are available under Export / Import.</li>
            </ul>
            <div className="guide-actions">
              <Button size="sm" onClick={() => navigate('/tickets')}>
                Open Tickets
                <ArrowRight size={14} />
              </Button>
              <Button variant="secondary" size="sm" onClick={() => navigate('/tickets/new')}>
                New ticket
              </Button>
            </div>
          </section>

          <section className="guide-card">
            <span className="eyebrow">Step 2</span>
            <h2>Original links &amp; live tools</h2>
            <p>
              The original community/training/support links are live and open in your default browser. The live
              browser, IRCTC, booking, payment, proxy, remote-AI, activation, updater and vault actions are present in
              Original Live Tools, but their upstream gateways are commented out.
            </p>
            <div className="guide-actions">
              <Button variant="secondary" size="sm" onClick={() => navigate('/news')}>
                News &amp; community links
                <ExternalLink size={13} />
              </Button>
              <Button variant="secondary" size="sm" onClick={() => navigate('/integrations')}>
                Original Live Tools
              </Button>
            </div>
          </section>

          <section className="guide-card">
            <span className="eyebrow">Safety</span>
            <h2>Account &amp; browser boundaries</h2>
            <ul>
              <li>Never paste a real password, OTP, UPI PIN, CVV or bank secret into this rewrite.</li>
              <li>Live login, OTP, CAPTCHA/OCR, token capture, phone pairing and browser launch are disabled.</li>
              <li>Proxy testing/rotation, IP switching, TLS, payments, refunds and parallel live slots are disabled.</li>
              <li>No hidden request, browser process, payment call or credential read occurs on button click.</li>
            </ul>
          </section>

          <section className="guide-card">
            <span className="eyebrow">Not copied</span>
            <h2>Vendor-only instruction pages</h2>
            <p>
              The original multi-account/IP-rotation instruction content is not reproduced. The equivalent live
              actions in Original Live Tools stay behind the disabled gateway, and this rewrite does not bypass
              account, booking or service controls. Use only accounts and methods you are authorised to use.
            </p>
            <div className="guide-actions">
              <IntegrationActionButton actionKey="irctc.login">Try live IRCTC login (disabled)</IntegrationActionButton>
              <IntegrationActionButton actionKey="parallel.slots.launch">Launch live slots (disabled)</IntegrationActionButton>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
