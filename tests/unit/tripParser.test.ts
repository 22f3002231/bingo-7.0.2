import { describe, expect, it } from 'vitest'
import {
  parseTripMessage,
  TRIP_EXAMPLES,
  type TripParserContext
} from '../../src/renderer/src/lib/tripParser'

const context: TripParserContext = {
  today: '2026-12-20',
  stations: [
    { code: 'NDLS', name: 'NEW DELHI' },
    { code: 'DLI', name: 'DELHI' },
    { code: 'MMCT', name: 'MUMBAI CENTRAL' },
    { code: 'CSMT', name: 'C SHIVAJI MAH T' },
    { code: 'MAS', name: 'MGR CHENNAI CTL' },
    { code: 'SBC', name: 'KSR BENGALURU' },
    { code: 'HWH', name: 'HOWRAH JN' }
  ],
  trains: [
    { number: '12951', name: 'NDLS TEJAS RAJ' },
    { number: '12007', name: 'MAS SBC SHATABDI' },
    { number: '12301', name: 'HWH RAJDHANI' }
  ]
}

describe('parseTripMessage', () => {
  it('turns the featured example into a complete draft without a network', () => {
    const result = parseTripMessage(TRIP_EXAMPLES[0], context)
    expect(result.missing).toEqual([])
    expect(result.draft).toMatchObject({
      from: { code: 'NDLS', name: 'NEW DELHI' },
      to: { code: 'MMCT', name: 'MUMBAI CENTRAL' },
      date: '2026-12-21',
      travelClass: '3A',
      quota: 'TQ',
      train: { number: '12951', name: 'NDLS TEJAS RAJ' },
      passengers: [{ name: 'Ravi', age: 34 }]
    })
    expect(result.reply).toMatch(/Draft ready/)
    expect(result.reply).toMatch(/NDLS → MMCT/)
  })

  it('prefers the city alias for Delhi, mapping it to NDLS rather than the shorter DLI name', () => {
    const result = parseTripMessage('Book Delhi to Mumbai tomorrow on 12951, 3A, Ravi 34', context)
    expect(result.draft.from?.code).toBe('NDLS')
    expect(result.draft.to?.code).toBe('MMCT')
  })

  it('parses multiple passengers and chair-car general quota', () => {
    const result = parseTripMessage(TRIP_EXAMPLES[1], context)
    expect(result.missing).toEqual([])
    expect(result.draft.from?.code).toBe('MAS')
    expect(result.draft.to?.code).toBe('SBC')
    expect(result.draft.travelClass).toBe('CC')
    expect(result.draft.quota).toBe('GN')
    expect(result.draft.passengers).toEqual([
      { name: 'Ravi', age: 31 },
      { name: 'Meera', age: 29 }
    ])
  })

  it('parses the second route example with 2A default quota', () => {
    const result = parseTripMessage(TRIP_EXAMPLES[2], context)
    expect(result.missing).toEqual([])
    expect(result.draft.from?.code).toBe('HWH')
    expect(result.draft.to?.code).toBe('NDLS')
    expect(result.draft.train?.number).toBe('12301')
    expect(result.draft.travelClass).toBe('2A')
    expect(result.draft.quota).toBe('GN')
    expect(result.draft.passengers[0]).toEqual({ name: 'Ravi', age: 44 })
  })

  it('uses explicit dates in ISO and day-first numeric forms', () => {
    const iso = parseTripMessage('NDLS to MMCT on 2027-01-05 via 12951, Ravi 34', context)
    expect(iso.draft.date).toBe('2027-01-05')
    expect(iso.draft.train?.number).toBe('12951')

    const numeric = parseTripMessage('NDLS to MMCT on 22/12/2026 via 12951, Ravi 34', context)
    expect(numeric.draft.date).toBe('2026-12-22')
  })

  it('reports missing fields instead of inventing a train or passenger', () => {
    const result = parseTripMessage('Delhi to Mumbai tomorrow', context)
    expect(result.draft.from?.code).toBe('NDLS')
    expect(result.draft.to?.code).toBe('MMCT')
    expect(result.draft.date).toBe('2026-12-21')
    expect(result.missing).toEqual(['train number or name', 'passenger name and age'])
    expect(result.reply).toMatch(/Still needed/)
    expect(result.draft.train).toBeNull()
    expect(result.draft.passengers).toEqual([])
  })

  it('assumes tomorrow, 3A and General when class/quota/date are omitted and says so', () => {
    const result = parseTripMessage('NDLS to MMCT on 12951, Ravi 34', context)
    expect(result.draft.date).toBe('2026-12-21')
    expect(result.draft.travelClass).toBe('3A')
    expect(result.draft.quota).toBe('GN')
    expect(result.reply).toContain('assumed tomorrow')
    expect(result.reply).toContain('assumed 3A')
    expect(result.reply).toContain('assumed General quota')
  })

  it('reports an unknown origin without losing the rest of the draft', () => {
    const result = parseTripMessage('Atlantis to Mumbai on 12951, Ravi 34', context)
    expect(result.draft.from).toBeNull()
    expect(result.draft.to?.code).toBe('MMCT')
    expect(result.missing).toEqual(['origin station'])
    expect(result.reply).toContain('Still needed')
  })

  it('answers ordinary chat with parser guidance rather than pretending to be an LLM', () => {
    const result = parseTripMessage('What is the weather in Mumbai?', context)
    expect(result.missing.length).toBeGreaterThan(0)
    expect(result.reply).toMatch(/local trip-draft parser/i)
    expect(result.reply).toMatch(/Try:/)
  })

  it('handles empty input without throwing', () => {
    const result = parseTripMessage('   ', context)
    expect(result.draft.passengers).toEqual([])
    expect(result.reply).toMatch(/Tell me your route/)
  })
})
