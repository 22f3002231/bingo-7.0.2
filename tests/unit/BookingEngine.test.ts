import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BookingEngine, fareForTicket, makeDemoPnr } from '../../src/main/services/BookingEngine'
import { createSeedData } from '../../src/main/services/seed'
import type { BookingSession, HistoryRecord } from '../../src/shared/schemas'

function fixture() {
  const data = createSeedData(new Date('2026-12-20T06:00:00.000Z'))
  const ticket = data.tickets[0]!
  const payment = data.payments[0]!
  const updates: BookingSession[] = []
  const booked: HistoryRecord[] = []
  const engine = new BookingEngine({
    delayFor: () => 1000,
    onUpdate: (session) => updates.push(session),
    onBooked: (record) => booked.push(record)
  })
  return { data, ticket, payment, updates, booked, engine }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-20T06:00:00.000Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('BookingEngine', () => {
  it('completes the guarded rehearsal with a synthetic DEMO PNR', () => {
    const { ticket, payment, updates, booked, engine } = fixture()
    const start = engine.start(ticket, 'tls')
    expect(start.ok).toBe(true)
    expect(start.session?.phase).toBe('searching')
    expect(engine.confirmFare(ticket.id).ok).toBe(false)

    vi.advanceTimersByTime(1000)
    const fare = engine.get(ticket.id)
    expect(fare?.phase).toBe('fare_ready')
    expect(fare?.fare).toEqual({ basePerPassenger: 1245, passengerCount: 1, total: 1245, currency: 'INR' })

    expect(engine.confirmFare(ticket.id).ok).toBe(true)
    expect(engine.get(ticket.id)?.phase).toBe('captcha')

    const wrong = engine.submitCaptcha(ticket.id, 'WRONG')
    expect(wrong.ok).toBe(false)
    expect(wrong.message).toMatch(/did not match/i)
    expect(engine.get(ticket.id)?.phase).toBe('captcha')

    expect(engine.submitCaptcha(ticket.id, ' demo ').ok).toBe(true)
    expect(engine.get(ticket.id)?.phase).toBe('payment')

    const paying = engine.choosePayment(ticket, payment, ticket.id)
    expect(paying.ok).toBe(true)
    expect(paying.session?.phase).toBe('processing')
    expect(booked).toHaveLength(0)

    vi.advanceTimersByTime(1000)
    const done = engine.get(ticket.id)
    expect(done?.phase).toBe('booked')
    expect(done?.pnr).toMatch(/^DEMO[A-Z0-9]{6}$/)
    expect(done?.message).toMatch(/NOT A REAL TICKET/)
    expect(booked).toHaveLength(1)
    expect(booked[0]).toMatchObject({
      ticketId: ticket.id,
      pnr: done?.pnr,
      simulated: true,
      gateway: 'Demo UPI',
      amount: 1245,
      passengerCount: 1
    })
    expect(updates.map((update) => update.phase)).toEqual([
      'searching',
      'fare_ready',
      'captcha',
      'payment',
      'processing',
      'booked'
    ])
  })

  it('cancels an active run and never books after its timer would have fired', () => {
    const { ticket, booked, engine } = fixture()
    engine.start(ticket, 'app')
    const cancelled = engine.cancel(ticket.id)
    expect(cancelled.ok).toBe(true)
    expect(cancelled.session?.phase).toBe('cancelled')
    vi.advanceTimersByTime(5000)
    expect(engine.get(ticket.id)?.phase).toBe('cancelled')
    expect(booked).toHaveLength(0)
    expect(engine.cancel(ticket.id).ok).toBe(false)
  })

  it('cannot choose payment outside the payment checkpoint', () => {
    const { ticket, payment, engine } = fixture()
    expect(engine.choosePayment(ticket, payment, ticket.id).ok).toBe(false)
    engine.start(ticket, 'web')
    expect(engine.choosePayment(ticket, payment, ticket.id).ok).toBe(false)
    expect(engine.get(ticket.id)?.phase).toBe('searching')
  })

  it('resets a finished or active run', () => {
    const { ticket, engine } = fixture()
    engine.start(ticket, 'app_premium')
    expect(engine.reset(ticket.id).ok).toBe(true)
    expect(engine.get(ticket.id)).toBeNull()
    vi.advanceTimersByTime(5000)
    expect(engine.get(ticket.id)).toBeNull()
  })

  it('computes a per-passenger fare and supports multiple passengers', () => {
    const { ticket } = fixture()
    const multi = {
      ...ticket,
      passengers: [
        ticket.passengers[0]!,
        { ...ticket.passengers[0]!, name: 'Meera Sharma', age: 29 }
      ]
    }
    expect(fareForTicket(multi)).toEqual({
      basePerPassenger: 1245,
      passengerCount: 2,
      total: 2490,
      currency: 'INR'
    })
  })

  it('always produces synthetic PNRs with the DEMO prefix', () => {
    for (let index = 0; index < 25; index += 1) {
      expect(makeDemoPnr()).toMatch(/^DEMO[A-Z0-9]{6}$/)
    }
  })
})
