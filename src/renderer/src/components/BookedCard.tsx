import {
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  TrainFront,
  X,
  Zap
} from 'lucide-react'
import logo64 from '@assets/images/bingo-logo-64.png'
import type { BookingSession, Ticket } from '@shared/schemas'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { OriginalLinkButton } from './OriginalLinkButton'
import { formatDate, formatInr, pluralize } from '@renderer/lib/format'

interface BookedCardProps {
  ticket: Ticket
  session: BookingSession
  gateway: string
  amount: number
  busy: boolean
  onNewRun: () => void
  onClose: () => void
}

export function BookedCard({
  ticket,
  session,
  gateway,
  amount,
  busy,
  onNewRun,
  onClose
}: BookedCardProps): React.JSX.Element {
  const watermark = Array.from({ length: 44 }, (_, index) => index)

  return (
    <div className="booked-card" role="document" aria-label="Simulated booking success">
      <div className="booked-watermark" aria-hidden="true">
        {watermark.map((index) => (
          <span key={index}>DEMO · NOT A REAL TICKET</span>
        ))}
      </div>

      <header className="booked-header">
        <div className="booked-brand">
          <img src={logo64} alt="" />
          <span>BINGO</span>
        </div>
        <span className="booked-success">
          <CheckCircle2 size={17} aria-hidden="true" />
          SUCCESS
        </span>
        <button type="button" className="booked-close" aria-label="Close booking window" onClick={onClose}>
          <X size={18} />
        </button>
      </header>

      <div className="booked-content">
        <div className="booked-kicker">OFFLINE DEMO · P1</div>
        <div className="booked-route">
          <strong>{ticket.from.code}</strong>
          <span>→</span>
          <strong>{ticket.to.code}</strong>
          <span className="booked-route-divider" />
          <span>{ticket.train.number}</span>
          <Badge tone="teal">{ticket.travelClass}</Badge>
          <Badge tone="teal">{ticket.quota}</Badge>
          <span>{formatDate(ticket.date)}</span>
        </div>

        <div className="booked-pnr-box">
          <div className="booked-pnr-label">DEMO PNR</div>
          <div className="booked-pnr">{session.pnr}</div>
          <div className="booked-pnr-note">Synthetic reference · not valid for travel</div>
        </div>

        <div className="booked-train">
          <TrainFront size={17} aria-hidden="true" />
          <span>{ticket.train.name}</span>
        </div>
        <div className="booked-passengers">
          {ticket.passengers.map((passenger) => passenger.name).join(' · ')} · {pluralize(ticket.passengers.length, 'passenger')}
        </div>
        <div className="booked-checks">
          <span>
            <ShieldCheck size={15} aria-hidden="true" />
            Offline simulation · nothing booked
          </span>
          <span>
            <Zap size={15} aria-hidden="true" />
            {session.method ? session.method.replace('_', ' ').toUpperCase() : 'DEMO'} path
          </span>
          <OriginalLinkButton linkKey="slotIp">SLOT IP</OriginalLinkButton>
        </div>
      </div>

      <footer className="booked-footer">
        <div className="booked-amount">
          <strong>{formatInr(amount)}</strong>
          <span>{gateway}</span>
        </div>
        <div className="booked-footer-badge">SIMULATED</div>
        <div className="booked-actions">
          <Button variant="secondary" size="sm" onClick={onNewRun} disabled={busy}>
            <RotateCcw size={14} />
            New run
          </Button>
          <Button size="sm" onClick={onClose} disabled={busy}>
            Close
          </Button>
        </div>
      </footer>
    </div>
  )
}
