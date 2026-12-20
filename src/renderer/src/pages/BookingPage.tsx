import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import {
  ArrowRight,
  Ban,
  CircleAlert,
  Globe2,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrainFront,
  X,
  Zap
} from 'lucide-react'
import { BOOKING_METHODS, DEMO_CAPTCHA } from '@shared/constants'
import type { BookingMethodId, BookingSession, Ticket } from '@shared/schemas'
import { BookedCard } from '@renderer/components/BookedCard'
import { Button, IconButton } from '@renderer/components/ui/Button'
import { EmptyState } from '@renderer/components/ui/EmptyState'
import { useClock } from '@renderer/hooks/useClock'
import { usePageTitle } from '@renderer/hooks/usePageTitle'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { formatClock, formatDate, formatInr, pluralize } from '@renderer/lib/format'

const METHOD_ICONS: Record<BookingMethodId, typeof Globe2> = {
  web: Globe2,
  app: Smartphone,
  app_premium: Sparkles,
  tls: Zap
}

const ACTIVE_PHASES = ['searching', 'fare_ready', 'captcha', 'payment', 'processing']

export function BookingPage(): React.JSX.Element {
  const { ticketId = '' } = useParams<{ ticketId: string }>()
  const data = useAppStore((state) => state.data!)
  const now = useClock()
  const ticket = data.tickets.find((item) => item.id === ticketId)
  usePageTitle(ticket?.name ?? 'Bingo · Booking')

  const [session, setSession] = useState<BookingSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionBusy, setActionBusy] = useState(false)
  const [payingBusy, setPayingBusy] = useState(false)
  const [captcha, setCaptcha] = useState('')
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [paymentId, setPaymentId] = useState(ticket?.paymentId ?? data.payments[0]?.id ?? '')
  const [captchaShake, setCaptchaShake] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    window.bingo.booking
      .get(ticketId)
      .then((existing) => {
        if (alive) setSession(existing)
      })
      .catch((error) => notify(errorMessage(error), 'error'))
      .finally(() => {
        if (alive) setLoading(false)
      })
    const unsubscribe = window.bingo.booking.onEvent((next) => {
      if (next === null) {
        setSession(null)
        setCaptcha('')
        setDialogError(null)
        return
      }
      if (next.ticketId === ticketId) setSession(next)
    })
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !document.querySelector('.booking-backdrop')) return
      event.preventDefault()
      void window.bingo.booking
        .cancel(ticketId)
        .then((response) => {
          if (response.session) setSession(response.session)
          if (!response.ok) setDialogError(response.message ?? 'The run could not be cancelled.')
        })
        .catch((error) => setDialogError(errorMessage(error)))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      alive = false
      unsubscribe()
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [ticketId])

  useEffect(() => {
    if (session?.phase === 'captcha') {
      setCaptcha('')
      setDialogError(null)
    }
    if (session?.phase === 'payment') {
      setDialogError(null)
      const preferred = ticket?.paymentId ?? data.payments[0]?.id ?? ''
      if (!data.payments.some((payment) => payment.id === preferred)) {
        setPaymentId(data.payments[0]?.id ?? '')
      } else if (!data.payments.some((payment) => payment.id === paymentId)) {
        setPaymentId(preferred)
      }
    }
    if (session?.phase === 'fare_ready' || session?.phase === 'captcha' || session?.phase === 'payment') {
      const timer = window.setTimeout(() => {
        const dialog = document.querySelector<HTMLElement>('.booking-dialog')
        const preferred =
          dialog?.querySelector<HTMLElement>('[data-autofocus]') ??
          dialog?.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled])') ??
          dialog?.querySelector<HTMLElement>('.dialog-actions .btn-primary')
        preferred?.focus()
      }, 80)
      return () => window.clearTimeout(timer)
    }
    return undefined
    // Only react to entering a new phase; user input inside a dialog must stick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.phase])

  if (!ticket) {
    return (
      <div className="booking-missing">
        <EmptyState
          icon={CircleAlert}
          title="This booking window has no ticket"
          description="The saved ticket may have been deleted. Close this window and open a ticket from the main Bingo window."
          action={<Button onClick={() => void window.bingo.app.closeCurrentWindow()}>Close window</Button>}
        />
      </div>
    )
  }

  const phase = session?.phase ?? 'idle'
  const method = session?.method ?? null
  const methodInfo = BOOKING_METHODS.find((item) => item.id === method)
  const profile = data.profiles.find((item) => item.id === ticket.profileId)
  const payment = data.payments.find((item) => item.id === paymentId) ?? data.payments.find((item) => item.id === ticket.paymentId)
  const proxy = data.proxies.find((item) => item.id === ticket.proxyId)
  const history = session?.historyId ? data.history.find((item) => item.id === session.historyId) : undefined
  const showMethodPicker = phase === 'idle' || phase === 'cancelled' || phase === 'failed'
  const isActive = ACTIVE_PHASES.includes(phase)
  const dialogOpen = phase === 'fare_ready' || phase === 'captcha' || phase === 'payment'
  const statusMessage =
    session?.message ??
    (loading
      ? 'LOADING LOCAL RUN…'
      : 'READY · STANDBY')

  const startRun = async (nextMethod: BookingMethodId): Promise<void> => {
    setActionBusy(true)
    setDialogError(null)
    try {
      const response = await window.bingo.booking.start(ticket.id, nextMethod)
      if (response.session) setSession(response.session)
      if (!response.ok) notify(response.message ?? 'The run could not start.', 'error')
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setActionBusy(false)
    }
  }

  const cancelRun = async (): Promise<void> => {
    setActionBusy(true)
    try {
      const response = await window.bingo.booking.cancel(ticket.id)
      if (response.session) setSession(response.session)
      if (!response.ok) notify(response.message ?? 'The run could not be cancelled.', 'error')
      setDialogError(null)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setActionBusy(false)
    }
  }

  const resetRun = async (): Promise<void> => {
    setActionBusy(true)
    try {
      await window.bingo.booking.reset(ticket.id)
      setSession(null)
      setCaptcha('')
      setDialogError(null)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setActionBusy(false)
    }
  }

  const confirmFare = async (): Promise<void> => {
    setActionBusy(true)
    try {
      const response = await window.bingo.booking.confirmFare(ticket.id)
      if (response.session) setSession(response.session)
      if (!response.ok) setDialogError(response.message ?? 'The fare could not be confirmed.')
    } catch (error) {
      setDialogError(errorMessage(error))
    } finally {
      setActionBusy(false)
    }
  }

  const submitCaptcha = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (!captcha.trim()) {
      setDialogError(`Type ${DEMO_CAPTCHA} to continue.`)
      return
    }
    setActionBusy(true)
    setDialogError(null)
    try {
      const response = await window.bingo.booking.submitCaptcha(ticket.id, captcha)
      if (response.session) setSession(response.session)
      if (!response.ok) {
        setDialogError(response.message ?? 'That phrase did not match.')
        setCaptchaShake((value) => value + 1)
      } else {
        setCaptcha('')
      }
    } catch (error) {
      setDialogError(errorMessage(error))
    } finally {
      setActionBusy(false)
    }
  }

  const completeDemoPayment = async (): Promise<void> => {
    if (!payment) {
      setDialogError('Choose a saved payment method.')
      return
    }
    setPayingBusy(true)
    setDialogError(null)
    try {
      const response = await window.bingo.booking.choosePayment(ticket.id, payment.id)
      if (response.session) setSession(response.session)
      if (!response.ok) setDialogError(response.message ?? 'The demo payment could not be started.')
    } catch (error) {
      setDialogError(errorMessage(error))
    } finally {
      setPayingBusy(false)
    }
  }

  if (phase === 'booked' && session?.pnr) {
    return (
      <BookedCard
        ticket={ticket}
        session={session}
        gateway={history?.gateway ?? payment?.label ?? 'Offline demo'}
        amount={history?.amount ?? session.fare?.total ?? 0}
        busy={actionBusy}
        onNewRun={() => void resetRun()}
        onClose={() => void window.bingo.app.closeCurrentWindow()}
      />
    )
  }

  return (
    <div className={`booking-page phase-${phase}`} data-phase={phase}>
      <div className={`booking-status booking-status-${phase}`} role="status" aria-live="polite" inert={dialogOpen ? true : undefined}>
        {phase === 'searching' || phase === 'processing' ? <LoaderCircle size={13} className="spin" aria-hidden="true" /> : null}
        <span>{statusMessage}</span>
      </div>

      <div className="booking-top" inert={dialogOpen ? true : undefined}>
        <div className="booking-route-line">
          <span className="booking-number">{ticket.train.number}</span>
          <span className="booking-station">{ticket.from.code}</span>
          <ArrowRight size={17} className="booking-arrow" aria-hidden="true" />
          <span className="booking-station">{ticket.to.code}</span>
          <span className="booking-date">{formatDate(ticket.date)}</span>
        </div>
        <div className="booking-control-row">
          <span className="booking-select booking-select-class">{ticket.travelClass}</span>
          <span className="booking-select booking-select-profile" title={profile?.name}>
            {profile?.username ?? 'No profile'}
          </span>
        </div>
        <div className="booking-control-row">
          <span className="booking-select booking-select-payment" title={payment?.label}>
            {payment ? `${payment.gateway} · ${payment.identifier}` : 'No payment method'}
          </span>
          <span className="booking-select booking-select-proxy">{proxy?.label ?? 'Home IP'}</span>
          <span className="booking-select booking-select-quota">{ticket.quota}</span>
        </div>
      </div>

      <div className="booking-method-bar" inert={dialogOpen ? true : undefined}>
        {showMethodPicker ? (
          <div className="method-grid">
            {BOOKING_METHODS.map((item) => {
              const Icon = METHOD_ICONS[item.id]
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`run-method run-method-${item.id}`}
                  onClick={() => void startRun(item.id)}
                  disabled={actionBusy}
                  title={`${item.name} — ${item.description}`}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="active-method-row">
            <div className={`run-active run-method-${method ?? 'tls'}`}>
              {isActive ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : null}
              <span>{methodInfo?.label ?? method?.toUpperCase() ?? 'RUN'}</span>
            </div>
            <Button variant="danger" className="stop-btn" onClick={() => void cancelRun()} disabled={actionBusy}>
              <Ban size={16} />
              Stop
            </Button>
          </div>
        )}
      </div>

      <div className="booking-body" inert={dialogOpen ? true : undefined}>
        {phase === 'idle' && !loading ? (
          <div className="booking-idle-hint">
            <span className="booking-idle-icon">
              <TrainFront size={22} />
            </span>
            <p>Choose a method above to begin a simulated booking run.</p>
            <span>No real train, bank, browser or token service is contacted.</span>
          </div>
        ) : null}

        {phase === 'searching' || phase === 'processing' ? (
          <div className="booking-progress">
            <div className="progress-track" aria-hidden="true">
              <span className="progress-stop is-done" />
              <span className="progress-stop is-current" />
              <span className="progress-stop" />
              <span className="progress-stop" />
            </div>
            <div className="progress-copy">
              {(phase === 'searching' ? 'Searching the local simulation' : 'Finishing the practice booking').toUpperCase()}
            </div>
          </div>
        ) : null}

        {phase === 'cancelled' || phase === 'failed' ? (
          <div className="booking-ended">
            <span className="booking-ended-icon">
              <Ban size={22} />
            </span>
            <h2>{phase === 'cancelled' ? 'Run cancelled' : 'Run stopped unexpectedly'}</h2>
            <p>
              {phase === 'cancelled'
                ? 'Nothing was booked. Pick a method above to start again.'
                : session?.error ?? 'Pick a method above to try again.'}
            </p>
            <Button variant="secondary" size="sm" onClick={() => void resetRun()}>
              <RotateCcw size={14} />
              Reset run
            </Button>
          </div>
        ) : null}
      </div>

      <div className="booking-foot" inert={dialogOpen ? true : undefined}>
        <span className="booking-status-dot">
          <i />
          {phase === 'idle' ? 'Standby' : phase.replace('_', ' ')}
        </span>
        <time>{formatClock(now)}</time>
      </div>
      <div className="simulation-pill" inert={dialogOpen ? true : undefined}>OFFLINE DEMO · SIMULATION</div>

      {phase === 'fare_ready' && session?.fare ? (
        <div className="booking-backdrop">
          <section className="booking-dialog" role="dialog" aria-modal="true" aria-label="Simulated fare found">
            <button type="button" className="dialog-x" aria-label="Cancel run and close dialog" onClick={() => void cancelRun()}>
              <X size={18} />
            </button>
            <span className="dialog-eyebrow">Simulated fare · practice run</span>
            <h2>Fare found</h2>
            <p className="dialog-copy">
              {ticket.train.name} · {ticket.travelClass} / {ticket.quota} · {formatDate(ticket.date)}
            </p>
            <div className="fare-hero">
              <span>{pluralize(session.fare.passengerCount, 'passenger')}</span>
              <strong>{formatInr(session.fare.total)}</strong>
            </div>
            <div className="fare-breakdown">
              <span>Base fare per passenger</span>
              <span>{formatInr(session.fare.basePerPassenger)}</span>
              <span>Passengers</span>
              <span>× {session.fare.passengerCount}</span>
            </div>
            <p className="dialog-note">
              This amount comes from the offline demo fare table. No real availability, fare or reservation is involved.
            </p>
            {dialogError ? <div className="dialog-error" role="alert">{dialogError}</div> : null}
            <div className="dialog-actions">
              <Button variant="secondary" onClick={() => void cancelRun()} disabled={actionBusy}>
                Cancel run
              </Button>
              <Button onClick={() => void confirmFare()} loading={actionBusy} data-autofocus>
                Proceed to practice check
              </Button>
            </div>
          </section>
        </div>
      ) : null}

      {phase === 'captcha' ? (
        <div className="booking-backdrop">
          <section className="booking-dialog booking-dialog-captcha" role="dialog" aria-modal="true" aria-label="Practice captcha">
            <button type="button" className="dialog-x" aria-label="Cancel run and close dialog" onClick={() => void cancelRun()}>
              <X size={18} />
            </button>
            <span className="dialog-eyebrow">Local string check · not a real CAPTCHA</span>
            <h2>Practice captcha</h2>
            <p className="dialog-copy">Type the four letters shown in the image, then submit.</p>
            <div key={captchaShake} className={`captcha-image${captchaShake > 0 ? ' shake' : ''}`} role="img" aria-label="Practice captcha image">
              <svg viewBox="0 0 360 110" preserveAspectRatio="none" aria-hidden="true">
                <path d="M10 20 L90 68 L160 8 L250 72 L340 22" />
                <path d="M5 82 L110 36 L205 96 L285 44 L356 88" />
                <path d="M75 6 L130 102 M220 8 L190 101" />
              </svg>
              <span>{DEMO_CAPTCHA}</span>
            </div>
            <form className="captcha-form" onSubmit={(event) => void submitCaptcha(event)}>
              <label className="sr-only" htmlFor="practice-phrase">Practice phrase</label>
              <input
                id="practice-phrase"
                className="control"
                value={captcha}
                onChange={(event) => {
                  setCaptcha(event.target.value)
                  if (dialogError) setDialogError(null)
                }}
                placeholder={`Type ${DEMO_CAPTCHA}`}
                autoComplete="off"
                spellCheck={false}
                maxLength={12}
                autoFocus
                data-autofocus
              />
              <Button type="submit" loading={actionBusy}>
                Submit
              </Button>
            </form>
            {dialogError ? <div className="dialog-error" role="alert">{dialogError}</div> : null}
            <button type="button" className="dialog-text-button" onClick={() => void cancelRun()} disabled={actionBusy}>
              Cancel run
            </button>
          </section>
        </div>
      ) : null}

      {phase === 'payment' && session?.fare ? (
        <div className="booking-backdrop">
          <section className="booking-dialog" role="dialog" aria-modal="true" aria-label="Choose a demo payment method">
            <button type="button" className="dialog-x" aria-label="Cancel run and close dialog" onClick={() => void cancelRun()}>
              <X size={18} />
            </button>
            <span className="dialog-eyebrow">Offline gateway handoff</span>
            <h2>Choose a demo payment method</h2>
            <p className="dialog-copy">
              Pick a saved label to finish the practice booking. No money is charged, debited or authorised.
            </p>
            <label className="field-label" htmlFor="booking-payment">Payment method for simulation</label>
            <select
              id="booking-payment"
              className="control"
              value={paymentId}
              onChange={(event) => setPaymentId(event.target.value)}
            >
              {data.payments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} · {item.gateway} · {item.identifier}
                </option>
              ))}
            </select>
            <div className="fare-hero fare-hero-compact">
              <span>Simulated total</span>
              <strong>{formatInr(session.fare.total)}</strong>
            </div>
            <p className="dialog-note">
              <ShieldCheck size={14} aria-hidden="true" /> Demo gateway only. No bank, UPI app or payment network will be contacted.
            </p>
            {dialogError ? <div className="dialog-error" role="alert">{dialogError}</div> : null}
            <div className="dialog-actions">
              <Button variant="secondary" onClick={() => void cancelRun()} disabled={payingBusy}>
                Cancel run
              </Button>
              <Button onClick={() => void completeDemoPayment()} loading={payingBusy} disabled={!payment} data-autofocus>
                Complete demo booking
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}
