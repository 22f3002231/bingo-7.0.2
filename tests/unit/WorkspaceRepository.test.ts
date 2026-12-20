import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { WorkspaceRepository } from '../../src/main/services/WorkspaceRepository'
import { createSeedData } from '../../src/main/services/seed'
import type { AppData, Ticket, TicketInput } from '../../src/shared/schemas'

const FIXED_NOW = new Date('2026-12-20T06:00:00.000Z')
const tempDirs: string[] = []

function ticketInput(ticket: Ticket, overrides: Partial<TicketInput> = {}): TicketInput {
  return {
    name: ticket.name,
    from: ticket.from,
    to: ticket.to,
    date: ticket.date,
    train: ticket.train,
    travelClass: ticket.travelClass,
    quota: ticket.quota,
    passengers: ticket.passengers,
    mobile: ticket.mobile,
    profileId: ticket.profileId,
    paymentId: ticket.paymentId,
    proxyId: ticket.proxyId,
    method: ticket.method,
    options: ticket.options,
    ...overrides
  }
}

let dir: string
let repo: WorkspaceRepository
let changes: AppData[]

beforeEach(() => {
  const base = resolve(process.cwd(), '.tmp')
  mkdirSync(base, { recursive: true })
  dir = mkdtempSync(join(base, 'repository-'))
  tempDirs.push(dir)
  changes = []
  repo = new WorkspaceRepository(join(dir, 'workspace.json'), {
    now: () => new Date(FIXED_NOW),
    onChanged: (data) => changes.push(data)
  })
})

afterEach(() => {
  for (const item of tempDirs.splice(0)) rmSync(item, { recursive: true, force: true })
})

describe('WorkspaceRepository tickets', () => {
  it('starts with one clearly marked sample ticket', () => {
    const snapshot = repo.snapshot()
    expect(snapshot.tickets).toHaveLength(1)
    expect(snapshot.tickets[0]).toMatchObject({ id: 'ticket_demo_mumbai', isDemo: true, travelClass: '3A' })
    expect(snapshot.history).toHaveLength(0)
    expect(changes).toHaveLength(0)
  })

  it('creates, updates, duplicates and removes tickets', () => {
    const seed = repo.snapshot().tickets[0]!
    const created = repo.createTicket(ticketInput(seed, { name: 'Kolkata weekend', to: { code: 'HWH', name: 'HOWRAH JN' } }))
    expect(created.id).toMatch(/^ticket_/)
    expect(repo.snapshot().tickets).toHaveLength(2)
    expect(changes.length).toBeGreaterThan(0)

    const updated = repo.updateTicket(created.id, ticketInput(seed, { name: 'Kolkata revised', travelClass: '2A' }))
    expect(updated.name).toBe('Kolkata revised')
    expect(updated.travelClass).toBe('2A')
    expect(updated.id).toBe(created.id)

    const duplicate = repo.duplicateTicket(created.id)
    expect(duplicate.id).not.toBe(created.id)
    expect(duplicate.name).toBe('Kolkata revised copy')

    repo.removeTicket(duplicate.id)
    expect(repo.snapshot().tickets).toHaveLength(2)
  })

  it('rejects a past journey date and a same-station journey', () => {
    const seed = repo.snapshot().tickets[0]!
    expect(() => repo.createTicket(ticketInput(seed, { date: '2020-01-01' }))).toThrow(/past/i)
    expect(() =>
      repo.createTicket(ticketInput(seed, { from: seed.from, to: seed.from }))
    ).toThrow(/Destination must differ/i)
    expect(repo.snapshot().tickets).toHaveLength(1)
  })

  it('imports a BT1 code and maps missing local references to the first available item', () => {
    const seed = repo.snapshot().tickets[0]!
    const payload = Buffer.from(
      JSON.stringify({
        ...ticketInput(seed, {
          name: 'Imported from code',
          profileId: 'missing_profile',
          paymentId: 'missing_payment',
          proxyId: 'missing_proxy'
        })
      }),
      'utf8'
    ).toString('base64url')
    const imported = repo.importTicketCode(`BT1.${payload}`)
    expect(imported.name).toBe('Imported from code')
    expect(imported.profileId).toBe('profile_demo')
    expect(imported.paymentId).toBe('payment_demo_upi')
    expect(imported.proxyId).toBe('proxy_direct')
    expect(repo.snapshot().tickets).toHaveLength(2)
    expect(() => repo.importTicketCode('not-a-code')).toThrow(/does not look/i)
  })
})

describe('WorkspaceRepository setup data', () => {
  it('adds unique local profiles and toggles their readiness and active flags', () => {
    repo.createProfile({ name: 'Meera Sharma', username: 'meera_demo' })
    const added = repo.snapshot().profiles.find((profile) => profile.username === 'meera_demo')!
    expect(added.verified).toBe(false)
    expect(added.active).toBe(true)
    expect(() => repo.createProfile({ name: 'Another', username: 'MEERA_DEMO' })).toThrow(/already exists/i)

    repo.verifyProfile(added.id)
    expect(repo.snapshot().profiles.find((profile) => profile.id === added.id)?.verified).toBe(true)
    repo.setProfileActive(added.id, false)
    expect(repo.snapshot().profiles.find((profile) => profile.id === added.id)?.active).toBe(false)
  })

  it('protects referenced profiles, payments and proxies from deletion', () => {
    expect(() => repo.removeProfile('profile_demo')).toThrow(/used by a saved ticket/i)
    expect(() => repo.removePayment('payment_demo_upi')).toThrow(/used by a saved ticket/i)
    expect(() => repo.removeProxy('proxy_direct')).toThrow(/built in/i)

    repo.removeTicket('ticket_demo_mumbai')
    repo.removeProfile('profile_demo')
    repo.removePayment('payment_demo_upi')
    expect(repo.snapshot().profiles).toHaveLength(0)
    expect(repo.snapshot().payments).toHaveLength(0)
  })

  it('manages demo payment methods and keeps a sensible default', () => {
    repo.createPayment({
      label: 'Demo Netbanking',
      kind: 'NETBANKING',
      gateway: 'DEMO_NETBANKING',
      identifier: 'demo-bank'
    })
    const added = repo.snapshot().payments.find((payment) => payment.label === 'Demo Netbanking')!
    expect(added.isDefault).toBe(false)
    repo.setDefaultPayment(added.id)
    expect(repo.snapshot().payments.find((payment) => payment.isDefault)?.id).toBe(added.id)
    repo.removePayment(added.id)
    expect(repo.snapshot().payments.find((payment) => payment.isDefault)?.id).toBe('payment_demo_upi')
  })

  it('adds and checks only syntactically valid proxy routes', () => {
    repo.createProxy({ label: 'Mumbai Demo', protocol: 'HTTP', host: 'mumbai.demo.invalid', port: 8080 })
    const added = repo.snapshot().proxies.find((proxy) => proxy.label === 'Mumbai Demo')!
    expect(added.lastCheckedAt).toBeNull()
    expect(() =>
      repo.createProxy({ label: 'Bad', protocol: 'HTTP', host: 'https://bad.example', port: 8080 })
    ).toThrow(/hostname/i)

    const result = repo.testProxy(added.id)
    expect(result.ok).toBe(true)
    expect(result.message).toMatch(/no network connection was attempted/i)
    expect(repo.snapshot().proxies.find((proxy) => proxy.id === added.id)?.lastCheckedAt).toBe(
      FIXED_NOW.toISOString()
    )
  })

  it('records token checks, settings changes, history and reset', () => {
    repo.checkToken('tls')
    repo.checkAllTokens()
    expect(repo.snapshot().tokens.every((token) => token.status === 'ready')).toBe(true)
    repo.updateSettings({ fastMode: true, premiumPreview: true })
    expect(repo.snapshot().settings).toMatchObject({ fastMode: true, premiumPreview: true })

    const seed = repo.snapshot().tickets[0]!
    const history = {
      id: 'history_demo',
      ticketId: seed.id,
      ticketName: seed.name,
      pnr: 'DEMOABC234',
      simulated: true as const,
      from: seed.from,
      to: seed.to,
      train: seed.train,
      travelClass: seed.travelClass,
      quota: seed.quota,
      journeyDate: seed.date,
      passengerNames: seed.passengers.map((passenger) => passenger.name),
      passengerCount: seed.passengers.length,
      method: seed.method,
      gateway: 'Demo UPI',
      amount: 1245,
      bookedAt: FIXED_NOW.toISOString()
    }
    repo.addHistory(history)
    expect(repo.snapshot().history).toHaveLength(1)
    repo.removeHistory(history.id)
    expect(repo.snapshot().history).toHaveLength(0)
    repo.addHistory(history)
    repo.clearHistory()
    expect(repo.snapshot().history).toHaveLength(0)

    repo.updateSettings({ fastMode: true })
    const reset = repo.reset()
    expect(reset.tickets.map((ticket) => ticket.id)).toEqual(['ticket_demo_mumbai'])
    expect(reset.settings.fastMode).toBe(false)
  })
})
