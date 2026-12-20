import { describe, expect, it } from 'vitest'
import { IsoDateSchema, TicketInputSchema } from '../../src/shared/schemas'
import { createSeedData } from '../../src/main/services/seed'

describe('shared schema guards', () => {
  it('accepts real calendar dates including leap day', () => {
    expect(IsoDateSchema.safeParse('2026-12-31').success).toBe(true)
    expect(IsoDateSchema.safeParse('2024-02-29').success).toBe(true)
    expect(IsoDateSchema.safeParse('2026-02-28').success).toBe(true)
  })

  it('rejects impossible calendar dates that Date.parse would normalize', () => {
    expect(IsoDateSchema.safeParse('2026-02-30').success).toBe(false)
    expect(IsoDateSchema.safeParse('2026-04-31').success).toBe(false)
    expect(IsoDateSchema.safeParse('2026-13-01').success).toBe(false)
    expect(IsoDateSchema.safeParse('2025-02-29').success).toBe(false)
    expect(IsoDateSchema.safeParse('22-12-2026').success).toBe(false)
  })

  it('rejects a ticket with an impossible date even if all other fields are valid', () => {
    const seed = createSeedData(new Date('2026-12-20T06:00:00Z')).tickets[0]!
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, isDemo: _isDemo, ...input } = seed
    expect(TicketInputSchema.safeParse(input).success).toBe(true)
    expect(TicketInputSchema.safeParse({ ...input, date: '2026-02-30' }).success).toBe(false)
  })
})
