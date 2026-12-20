import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { z } from 'zod'
import { AppDataSchema } from '../../shared/schemas'
import type { AppData } from '../../shared/schemas'

const BACKUP_FORMAT = 'bingo-rewrite-backup'
const BACKUP_VERSION = 1
const MIN_PASSWORD_LENGTH = 8
const SCRYPT_OPTIONS = { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }

const BackupDataSchema = AppDataSchema.pick({
  tickets: true,
  profiles: true,
  payments: true,
  proxies: true,
  history: true
})

const EnvelopeSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  kdf: z.literal('scrypt'),
  cipher: z.literal('aes-256-gcm'),
  salt: z.string().min(1),
  iv: z.string().min(1),
  tag: z.string().min(1),
  data: z.string().min(1)
})

export type BackupData = z.infer<typeof BackupDataSchema>

export function backupPayload(data: AppData): BackupData {
  return BackupDataSchema.parse({
    tickets: data.tickets,
    profiles: data.profiles,
    payments: data.payments,
    proxies: data.proxies,
    history: data.history
  })
}

export function encryptBackup(data: AppData, password: string): string {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Use a backup password of at least ${MIN_PASSWORD_LENGTH} characters.`)
  }
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const key = scryptSync(password, salt, 32, SCRYPT_OPTIONS)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const plaintext = Buffer.from(JSON.stringify(backupPayload(data)), 'utf8')
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()

  return JSON.stringify(
    {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      kdf: 'scrypt',
      cipher: 'aes-256-gcm',
      salt: salt.toString('base64'),
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      data: ciphertext.toString('base64')
    },
    null,
    2
  )
}

export function decryptBackup(text: string, password: string): BackupData {
  let envelope: z.infer<typeof EnvelopeSchema>
  try {
    envelope = EnvelopeSchema.parse(JSON.parse(text))
  } catch {
    throw new Error('That file is not a Bingo rewrite backup.')
  }

  let decoded: BackupData
  try {
    const key = scryptSync(
      password,
      Buffer.from(envelope.salt, 'base64'),
      32,
      SCRYPT_OPTIONS
    )
    const decipher = createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(envelope.iv, 'base64')
    )
    decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'))
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(envelope.data, 'base64')),
      decipher.final()
    ])
    decoded = BackupDataSchema.parse(JSON.parse(plaintext.toString('utf8')))
  } catch {
    throw new Error('The password is wrong or this backup file is damaged.')
  }
  assertBackupPayload(decoded)
  return decoded
}

export function backupCounts(payload: BackupData): Record<string, number> {
  return {
    tickets: payload.tickets.length,
    profiles: payload.profiles.length,
    payments: payload.payments.length,
    proxies: payload.proxies.length,
    history: payload.history.length
  }
}

type CoreData = Pick<AppData, 'tickets' | 'profiles' | 'payments' | 'proxies'>

function assertUniqueIds(items: { id: string }[], label: string): void {
  const ids = new Set<string>()
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`${label} contain duplicate ids (${item.id}).`)
    ids.add(item.id)
  }
}

/** Shared semantic checks that go beyond the Zod field shapes. */
export function assertCoreIntegrity(data: CoreData): void {
  assertUniqueIds(data.tickets, 'Tickets')
  assertUniqueIds(data.profiles, 'Profiles')
  assertUniqueIds(data.payments, 'Payment methods')
  assertUniqueIds(data.proxies, 'Proxy routes')

  const usernames = new Set<string>()
  for (const profile of data.profiles) {
    const key = profile.username.toLowerCase()
    if (usernames.has(key)) {
      throw new Error(`The workspace would contain duplicate profile username “${profile.username}”.`)
    }
    usernames.add(key)
  }

  const systemProxies = data.proxies.filter((proxy) => proxy.isSystem)
  if (systemProxies.length !== 1) {
    throw new Error('The workspace must contain exactly one built-in Home IP route.')
  }

  const defaults = data.payments.filter((payment) => payment.isDefault)
  if ((data.payments.length > 0 && defaults.length !== 1) || (data.payments.length === 0 && data.tickets.length > 0)) {
    throw new Error('The workspace needs exactly one default payment method when payments are present.')
  }

  const profileIds = new Set(data.profiles.map((profile) => profile.id))
  const paymentIds = new Set(data.payments.map((payment) => payment.id))
  const proxyIds = new Set(data.proxies.map((proxy) => proxy.id))
  for (const ticket of data.tickets) {
    if (!profileIds.has(ticket.profileId)) throw new Error(`Ticket “${ticket.name}” references a missing profile.`)
    if (!paymentIds.has(ticket.paymentId)) throw new Error(`Ticket “${ticket.name}” references a missing payment method.`)
    if (!proxyIds.has(ticket.proxyId)) throw new Error(`Ticket “${ticket.name}” references a missing proxy route.`)
  }
}

export function assertBackupPayload(payload: BackupData): void {
  if (payload.history.length > 0) assertUniqueIds(payload.history, 'History entries')
  assertCoreIntegrity(payload)
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const map = new Map(current.map((item) => [item.id, item]))
  for (const item of incoming) {
    map.set(item.id, item)
  }
  return [...map.values()]
}

function withSingleDefault<T extends { id: string; isDefault: boolean }>(payments: T[], preferredId?: string): T[] {
  if (payments.length === 0) return payments
  const chosen =
    payments.find((payment) => payment.id === preferredId) ??
    payments.find((payment) => payment.isDefault) ??
    payments[0]
  return payments.map((payment) => ({ ...payment, isDefault: payment.id === chosen?.id }))
}

/**
 * Merge an imported backup into existing workspace data. Imported records win
 * on matching ids. The built-in direct proxy always survives.
 */
export function mergeBackup(current: AppData, incoming: BackupData): AppData {
  assertBackupPayload(incoming)
  const systemProxy = current.proxies.find((proxy) => proxy.isSystem) ?? incoming.proxies.find((proxy) => proxy.isSystem)
  if (!systemProxy) throw new Error('No built-in Home IP route is available to anchor the merge.')
  const incomingProxies = incoming.proxies.filter((proxy) => !proxy.isSystem && proxy.id !== systemProxy.id)
  const currentProxies = current.proxies.filter((proxy) => !proxy.isSystem && proxy.id !== systemProxy.id)
  const payments = withSingleDefault(
    mergeById(current.payments, incoming.payments),
    current.payments.find((payment) => payment.isDefault)?.id
  )
  const merged: AppData = {
    ...current,
    tickets: mergeById(current.tickets, incoming.tickets),
    profiles: mergeById(current.profiles, incoming.profiles),
    payments,
    proxies: [structuredClone(systemProxy), ...mergeById(currentProxies, incomingProxies)],
    history: mergeById(current.history, incoming.history)
  }
  assertBackupPayload(backupPayload(merged))
  return AppDataSchema.parse(merged)
}

export function replaceFromBackup(current: AppData, incoming: BackupData): AppData {
  assertBackupPayload(incoming)
  const directProxy = current.proxies.find((proxy) => proxy.isSystem) ?? incoming.proxies.find((proxy) => proxy.isSystem)
  if (!directProxy) throw new Error('No built-in Home IP route is available for this backup.')
  const proxies = incoming.proxies.filter((proxy) => !proxy.isSystem && proxy.id !== directProxy.id)
  const next = {
    ...current,
    ...incoming,
    payments: withSingleDefault(incoming.payments, incoming.payments.find((payment) => payment.isDefault)?.id),
    proxies: directProxy ? [directProxy, ...proxies] : proxies
  }
  assertBackupPayload(backupPayload(next))
  return AppDataSchema.parse(next)
}
