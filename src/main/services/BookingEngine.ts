import { randomBytes } from 'node:crypto'
import { BOOKING_METHODS, DEMO_CAPTCHA, TRAVEL_CLASSES } from '../../shared/constants'
import type {
  AppData,
  BookingActionResponse,
  BookingMethodId,
  BookingPhase,
  BookingSession,
  FareBreakdown,
  HistoryRecord,
  Payment,
  Ticket
} from '../../shared/schemas'

type TimerHandle = ReturnType<typeof setTimeout>

export interface BookingEngineOptions {
  now?: () => Date
  delayFor?: (kind: 'search' | 'confirm') => number
  onUpdate?: (session: BookingSession) => void
  onBooked?: (record: HistoryRecord) => void
}

interface SessionEntry {
  session: BookingSession
  timer: TimerHandle | null
}

const TERMINAL_PHASES: BookingPhase[] = ['booked', 'cancelled', 'failed']

export function fareForTicket(ticket: Pick<Ticket, 'travelClass' | 'passengers'>): FareBreakdown {
  const classInfo = TRAVEL_CLASSES.find((item) => item.code === ticket.travelClass)
  const basePerPassenger = classInfo?.baseFare ?? 1000
  const passengerCount = ticket.passengers.length
  return {
    basePerPassenger,
    passengerCount,
    total: basePerPassenger * passengerCount,
    currency: 'INR'
  }
}

export function formatInr(amount: number): string {
  return `₹${new Intl.NumberFormat('en-IN').format(amount)}`
}

export function makeDemoPnr(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = randomBytes(6)
  let code = ''
  for (let index = 0; index < 6; index += 1) {
    const byte = bytes[index] ?? 0
    code += alphabet[byte % alphabet.length]
  }
  return `DEMO${code}`
}

/**
 * The compact booking window is driven by this small state machine.
 *
 * It does not automate a browser, contact a train operator, open a socket or
 * produce a valid ticket. Every completion is a practice run with a DEMO PNR.
 */
export class BookingEngine {
  private readonly entries = new Map<string, SessionEntry>()
  private readonly now: () => Date
  private readonly delayFor: (kind: 'search' | 'confirm') => number
  private readonly onUpdate: (session: BookingSession) => void
  private readonly onBooked: (record: HistoryRecord) => void

  constructor(options: BookingEngineOptions = {}) {
    this.now = options.now ?? (() => new Date())
    this.delayFor = options.delayFor ?? (() => 900)
    this.onUpdate = options.onUpdate ?? (() => undefined)
    this.onBooked = options.onBooked ?? (() => undefined)
  }

  get(ticketId: string): BookingSession | null {
    const entry = this.entries.get(ticketId)
    return entry ? structuredClone(entry.session) : null
  }

  start(ticket: Ticket, method: BookingMethodId): BookingActionResponse {
    this.clearTimer(ticket.id)
    const timestamp = this.now().toISOString()
    const session: BookingSession = {
      ticketId: ticket.id,
      phase: 'searching',
      method,
      message: 'DISHA · SEARCHING SIMULATED TRAINS…',
      fare: null,
      error: null,
      pnr: null,
      historyId: null,
      startedAt: timestamp,
      updatedAt: timestamp
    }
    const entry: SessionEntry = { session, timer: null }
    this.entries.set(ticket.id, entry)
    this.emit(entry)
    entry.timer = setTimeout(() => {
      entry.timer = null
      if (entry.session.phase !== 'searching') return
      const fare = fareForTicket(ticket)
      this.transition(entry, 'fare_ready', {
        fare,
        message: `DISHA · SIMULATED FARE READY — ${formatInr(fare.total)} · ${ticket.travelClass} / ${ticket.quota}.`
      })
    }, this.delayFor('search'))
    return { ok: true, session: this.get(ticket.id) ?? undefined }
  }

  confirmFare(ticketId: string): BookingActionResponse {
    const entry = this.entries.get(ticketId)
    if (!entry) return this.fail('Start a run before confirming the fare.')
    if (entry.session.phase !== 'fare_ready') return this.wrongPhase(entry.session, 'fare')
    this.transition(entry, 'captcha', {
      message: `DISHA · PRACTICE CAPTCHA — TYPE ${DEMO_CAPTCHA}, THEN SUBMIT.`
    })
    return this.ok(entry.session)
  }

  submitCaptcha(ticketId: string, text: string): BookingActionResponse {
    const entry = this.entries.get(ticketId)
    if (!entry) return this.fail('Start a run before submitting the practice phrase.')
    if (entry.session.phase !== 'captcha') return this.wrongPhase(entry.session, 'captcha')
    if (text.trim().toUpperCase() !== DEMO_CAPTCHA) {
      return { ok: false, message: `That phrase did not match. Type ${DEMO_CAPTCHA} to continue.` }
    }
    this.transition(entry, 'payment', {
      message: 'DISHA · FARE LOCKED — CHOOSE A PAYMENT METHOD.'
    })
    return this.ok(entry.session)
  }

  choosePayment(
    ticket: Ticket,
    payment: Payment,
    ticketId: string
  ): BookingActionResponse {
    const entry = this.entries.get(ticketId)
    if (!entry) return this.fail('Start a run before choosing a payment method.')
    if (entry.session.phase !== 'payment') return this.wrongPhase(entry.session, 'payment')
    const method = entry.session.method
    const fare = entry.session.fare
    if (!method || !fare) return this.fail('The running session is incomplete. Start again.')

    this.transition(entry, 'processing', {
      message: 'DISHA · CONFIRMING SIMULATED BOOKING…',
      error: null
    })
    this.clearTimer(ticketId)
    entry.timer = setTimeout(() => {
      entry.timer = null
      if (entry.session.phase !== 'processing') return
      const bookedAt = this.now().toISOString()
      const pnr = makeDemoPnr()
      const record: HistoryRecord = {
        id: `history_${pnr}`,
        ticketId: ticket.id,
        ticketName: ticket.name,
        pnr,
        simulated: true,
        from: ticket.from,
        to: ticket.to,
        train: ticket.train,
        travelClass: ticket.travelClass,
        quota: ticket.quota,
        journeyDate: ticket.date,
        passengerNames: ticket.passengers.map((passenger) => passenger.name),
        passengerCount: ticket.passengers.length,
        method,
        gateway: payment.label,
        amount: fare.total,
        bookedAt
      }
      this.onBooked(record)
      this.transition(entry, 'booked', {
        message: 'DISHA · SIMULATION COMPLETE — NOT A REAL TICKET.',
        pnr,
        historyId: record.id
      })
    }, this.delayFor('confirm'))
    return this.ok(entry.session)
  }

  cancel(ticketId: string): BookingActionResponse {
    const entry = this.entries.get(ticketId)
    if (!entry) return this.fail('There is no active run to cancel.')
    if (TERMINAL_PHASES.includes(entry.session.phase)) {
      return { ok: false, message: 'This run has already finished.' }
    }
    this.clearTimer(ticketId)
    this.transition(entry, 'cancelled', {
      message: 'DISHA · RUN CANCELLED.',
      error: null
    })
    return this.ok(entry.session)
  }

  reset(ticketId: string): BookingActionResponse {
    this.clearTimer(ticketId)
    this.entries.delete(ticketId)
    return { ok: true }
  }

  dispose(): void {
    for (const entry of this.entries.values()) {
      if (entry.timer) clearTimeout(entry.timer)
      entry.timer = null
    }
    this.entries.clear()
  }

  private clearTimer(ticketId: string): void {
    const entry = this.entries.get(ticketId)
    if (entry?.timer) clearTimeout(entry.timer)
    if (entry) entry.timer = null
  }

  private transition(
    entry: SessionEntry,
    phase: BookingPhase,
    patch: Partial<Pick<BookingSession, 'message' | 'fare' | 'error' | 'pnr' | 'historyId'>> = {}
  ): void {
    entry.session = {
      ...entry.session,
      ...patch,
      phase,
      updatedAt: this.now().toISOString()
    }
    this.emit(entry)
  }

  private emit(entry: SessionEntry): void {
    this.onUpdate(structuredClone(entry.session))
  }

  private ok(session: BookingSession): BookingActionResponse {
    return { ok: true, session: structuredClone(session) }
  }

  private wrongPhase(session: BookingSession, action: string): BookingActionResponse {
    return { ok: false, message: `Cannot ${action} while the run is ${session.phase.replace('_', ' ')}.`, session: structuredClone(session) }
  }

  private fail(message: string): BookingActionResponse {
    return { ok: false, message }
  }
}

export function bookingMethodLabel(method: BookingMethodId): string {
  return BOOKING_METHODS.find((item) => item.id === method)?.label ?? method
}
