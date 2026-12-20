import { describe, expect, it } from 'vitest'
import {
  backupCounts,
  backupPayload,
  decryptBackup,
  encryptBackup,
  mergeBackup,
  replaceFromBackup
} from '../../src/main/services/backup'
import { createSeedData } from '../../src/main/services/seed'

const now = new Date('2026-12-20T06:00:00.000Z')

describe('encrypted backups', () => {
  it('round-trips workspace data without leaving plaintext in the file', () => {
    const data = createSeedData(now)
    const encrypted = encryptBackup(data, 'correct horse battery staple')
    expect(encrypted).toContain('"cipher": "aes-256-gcm"')
    expect(encrypted).not.toContain('Mumbai weekend')
    expect(encrypted).not.toContain('demo@invalid')

    const decoded = decryptBackup(encrypted, 'correct horse battery staple')
    expect(decoded).toEqual(backupPayload(data))
    expect(backupCounts(decoded)).toMatchObject({ tickets: 1, profiles: 1, payments: 1, proxies: 1 })
  })

  it('rejects a wrong password and tampered ciphertext', () => {
    const encrypted = encryptBackup(createSeedData(now), 's3cret-pass')
    expect(() => decryptBackup(encrypted, 'wrong-pass')).toThrow(/password is wrong|could not|damaged/i)

    const envelope = JSON.parse(encrypted) as { data: string }
    envelope.data = `${envelope.data.slice(0, -2)}AA`
    expect(() => decryptBackup(JSON.stringify(envelope), 's3cret-pass')).toThrow()
  })

  it('rejects malformed files and short passwords', () => {
    expect(() => encryptBackup(createSeedData(now), 'short')).toThrow(/at least 8/i)
    expect(() => decryptBackup('{"hello":"world"}', 'password')).toThrow(/not a Bingo/i)
    expect(() => decryptBackup('not-json', 'password')).toThrow(/not a Bingo/i)
  })

  it('merges incoming records by id while protecting the built-in direct proxy', () => {
    const current = createSeedData(now)
    const incoming = createSeedData(now)
    incoming.tickets = [{ ...incoming.tickets[0]!, id: 'ticket_imported', name: 'Imported trip' }]
    incoming.history = [
      {
        id: 'history_imported',
        ticketId: 'ticket_imported',
        ticketName: 'Imported trip',
        pnr: 'DEMOABC234',
        simulated: true,
        from: incoming.tickets[0]!.from,
        to: incoming.tickets[0]!.to,
        train: incoming.tickets[0]!.train,
        travelClass: '3A',
        quota: 'TQ',
        journeyDate: incoming.tickets[0]!.date,
        passengerNames: ['Ravi Kumar'],
        passengerCount: 1,
        method: 'tls',
        gateway: 'Demo UPI',
        amount: 1245,
        bookedAt: now.toISOString()
      }
    ]
    incoming.proxies = [
      { ...incoming.proxies[0]!, label: 'Incoming Home IP', isSystem: true },
      {
        ...incoming.proxies[0]!,
        id: 'proxy_imported',
        label: 'Imported route',
        protocol: 'HTTP',
        host: 'imported.invalid',
        port: 8080,
        isSystem: false
      }
    ]

    const merged = mergeBackup(current, backupPayload(incoming))
    expect(merged.tickets.map((ticket) => ticket.id)).toContain('ticket_imported')
    expect(merged.tickets.map((ticket) => ticket.id)).toContain('ticket_demo_mumbai')
    expect(merged.history[0]?.pnr).toBe('DEMOABC234')
    expect(merged.proxies.filter((proxy) => proxy.isSystem)).toHaveLength(1)
    expect(merged.proxies.find((proxy) => proxy.isSystem)?.label).toBe('Home IP')
    expect(merged.proxies.some((proxy) => proxy.id === 'proxy_imported')).toBe(true)
    expect(new Set(merged.proxies.map((proxy) => proxy.id)).size).toBe(merged.proxies.length)
  })

  it('replaces workspace collections but keeps the built-in direct proxy', () => {
    const current = createSeedData(now)
    const incoming = backupPayload(createSeedData(now))
    incoming.tickets = [{ ...incoming.tickets[0]!, id: 'ticket_only_import', name: 'Only import' }]
    incoming.proxies = [
      { ...incoming.proxies[0]!, label: 'Backup Home IP', isSystem: true },
      {
        ...incoming.proxies[0]!,
        id: 'proxy_imported',
        label: 'Imported route',
        protocol: 'HTTP',
        host: 'imported.invalid',
        port: 8080,
        isSystem: false
      }
    ]
    const replaced = replaceFromBackup(current, incoming)
    expect(replaced.tickets.map((ticket) => ticket.id)).toEqual(['ticket_only_import'])
    expect(replaced.proxies.some((proxy) => proxy.id === 'proxy_direct' && proxy.isSystem)).toBe(true)
    expect(replaced.proxies.some((proxy) => proxy.id === 'proxy_imported')).toBe(true)
    expect(replaced.proxies.find((proxy) => proxy.isSystem)?.label).toBe('Home IP')
    expect(replaced.proxies.filter((proxy) => proxy.isSystem)).toHaveLength(1)
    expect(replaced.settings).toEqual(current.settings)
  })

  it('keeps exactly one system proxy and one default payment for a seed-to-seed merge', () => {
    const merged = mergeBackup(createSeedData(now), backupPayload(createSeedData(now)))
    expect(merged.proxies.filter((proxy) => proxy.isSystem)).toHaveLength(1)
    expect(new Set(merged.proxies.map((proxy) => proxy.id)).size).toBe(merged.proxies.length)
    expect(merged.payments.filter((payment) => payment.isDefault)).toHaveLength(1)
    expect(merged.tickets).toHaveLength(1)
  })

  it('normalizes payment defaults when merging workspaces with different defaults', () => {
    const current = createSeedData(now)
    const incoming = createSeedData(now)
    const second = {
      ...current.payments[0]!,
      id: 'payment_second',
      label: 'Second demo method',
      identifier: 'second@invalid',
      isDefault: false
    }
    current.payments.push(second)
    incoming.payments = [
      { ...incoming.payments[0]!, isDefault: false },
      { ...second, id: 'payment_incoming', label: 'Incoming default', identifier: 'incoming@invalid', isDefault: true }
    ]
    const merged = mergeBackup(current, backupPayload(incoming))
    const defaults = merged.payments.filter((payment) => payment.isDefault)
    expect(defaults).toHaveLength(1)
    expect(defaults[0]?.id).toBe('payment_demo_upi')
    expect(merged.payments.map((payment) => payment.id)).toEqual(
      expect.arrayContaining(['payment_demo_upi', 'payment_second', 'payment_incoming'])
    )
  })

  it('rejects duplicate profile usernames across the merge instead of corrupting the workspace', () => {
    const current = createSeedData(now)
    const incoming = createSeedData(now)
    current.profiles.push({ ...current.profiles[0]!, id: 'profile_other', username: 'newuser' })
    incoming.profiles.push({ ...incoming.profiles[0]!, id: 'profile_incoming', username: 'NEWUSER' })
    expect(() => mergeBackup(current, backupPayload(incoming))).toThrow(/duplicate profile username/i)
    expect(current.profiles.some((profile) => profile.id === 'profile_incoming')).toBe(false)
  })

  it('rejects a backup containing duplicate ids or dangling ticket references', () => {
    const current = createSeedData(now)
    const duplicateProxy = backupPayload(createSeedData(now))
    duplicateProxy.proxies = [duplicateProxy.proxies[0]!, { ...duplicateProxy.proxies[0]! }]
    expect(() => mergeBackup(current, duplicateProxy)).toThrow(/duplicate ids/i)

    const dangling = backupPayload(createSeedData(now))
    dangling.tickets[0]!.profileId = 'missing_profile'
    expect(() => mergeBackup(current, dangling)).toThrow(/missing profile/i)
  })
})
